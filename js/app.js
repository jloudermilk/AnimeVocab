// UI controller. Views: decks, study, import, browse, settings.
const App = (() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let view = 'decks';
  let show = null;
  let session = null; // { deckId, card, flipped, front, counts:{reviews}, lastCard }
  let browseFilter = { deck: 'all', q: '', state: '' };
  let toastTimer = null;
  let library = null; // null = not requested yet; { loading } | { error } | { shows: [...] }

  // ---------- boot ----------
  function init() {
    Store.load();
    show = Store.currentShow();
    if (!show) view = 'import';
    document.addEventListener('click', onClick);
    document.addEventListener('change', onChange);
    document.addEventListener('input', onInput);
    document.addEventListener('keydown', onKey);
    document.addEventListener('dragover', (e) => { if (e.target.closest('.drop')) { e.preventDefault(); e.target.closest('.drop').classList.add('over'); } });
    document.addEventListener('dragleave', (e) => { const d = e.target.closest('.drop'); if (d) d.classList.remove('over'); });
    document.addEventListener('drop', onDrop);
    render();
  }

  function toast(msg, ms = 2500) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  // ---------- rendering ----------
  function render() {
    renderTopbar();
    const main = $('#main');
    if (!show && view !== 'import') view = 'import';
    switch (view) {
      case 'decks': main.innerHTML = renderDecks(); break;
      case 'study': main.innerHTML = renderStudy(); break;
      case 'import': main.innerHTML = renderImport(); break;
      case 'browse': main.innerHTML = renderBrowse(); break;
      case 'settings': main.innerHTML = renderSettings(); break;
    }
    document.querySelectorAll('nav button').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  }

  function renderTopbar() {
    const shows = Store.listShows();
    const sel = $('#show-select');
    sel.innerHTML = shows.map((s) => `<option value="${s.id}" ${show && s.id === show.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('') + '<option value="__new">+ New show…</option>';
    sel.style.display = shows.length ? '' : 'none';
  }

  function deckList() {
    const decks = [];
    if (!show) return decks;
    decks.push({ id: 'all', name: 'Everything' });
    if (show.season) decks.push({ id: 'season', name: show.season.title || 'Season common words' });
    Object.keys(show.episodes).map(Number).sort((a, b) => a - b).forEach((n) => {
      const ep = show.episodes[n];
      decks.push({ id: 'ep:' + n, name: 'Episode ' + n + (ep.title ? ' – ' + ep.title : '') });
    });
    return decks;
  }

  function deckStats(deckId) {
    const now = Date.now();
    const keys = Store.deckKeys(show, deckId);
    const st = { total: keys.length, new: 0, learning: 0, review: 0, due: 0 };
    for (const k of keys) {
      const s = show.cards[k].srs;
      if (s.state === 'new') st.new++;
      else if (s.state === 'review') st.review++;
      else st.learning++;
      if (SRS.isDue(s, now)) st.due++;
    }
    st.newAllowed = Math.min(st.new, newAllowedToday());
    return st;
  }

  function newAllowedToday() {
    const h = show.history[Store.todayKey()] || { new: 0 };
    return Math.max(0, (show.settings.newPerDay | 0) - h.new);
  }

  function renderDecks() {
    const decks = deckList();
    const h = show.history[Store.todayKey()] || { reviews: 0, new: 0 };
    if (decks.length <= 1 && !Object.keys(show.cards).length) {
      return `<section class="card-panel empty">
        <h2>${esc(show.name)} has no words yet</h2>
        <p>Import a season word list and per-episode lists to get started.</p>
        <button class="primary" data-action="nav" data-view="import">Import word lists</button>
      </section>`;
    }
    const rows = decks.map((d) => {
      const s = deckStats(d.id);
      const studyable = s.due + s.newAllowed > 0;
      return `<tr>
        <td class="deck-name">${esc(d.name)}</td>
        <td class="num c-new">${s.newAllowed}<span class="sub">/${s.new}</span></td>
        <td class="num c-learn">${s.learning}</td>
        <td class="num c-due">${s.due}</td>
        <td class="num muted">${s.total}</td>
        <td class="actions">
          <button class="primary small" data-action="study" data-deck="${d.id}" ${studyable ? '' : 'disabled'}>Study</button>
          ${d.id !== 'all' ? `<button class="small ghost" data-action="remove-deck" data-deck="${d.id}" title="Remove this list">✕</button>` : ''}
        </td>
      </tr>`;
    }).join('');
    return `<section class="card-panel">
      <div class="row between"><h2>${esc(show.name)}</h2>
        <span class="muted">Today: ${h.reviews} reviews · ${h.new} new</span></div>
      <table class="decks">
        <thead><tr><th>Deck</th><th class="num" title="New cards available today / total new">New</th><th class="num">Learning</th><th class="num">Due</th><th class="num">Total</th><th></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p class="hint">Words appearing in several lists share one card, so progress carries across decks. Press <kbd>Space</kbd> to flip and <kbd>1</kbd>–<kbd>4</kbd> to rate while studying.</p>
    </section>`;
  }

  // ---------- study ----------
  function startStudy(deckId) {
    session = { deckId, card: null, flipped: false, front: 'jp', reviews: 0, lastKey: null };
    view = 'study';
    nextCard();
    render();
  }

  function pickFront(card) {
    const dir = show.settings.direction || 'jp-en';
    if (dir === 'mixed') return Math.random() < 0.5 ? 'jp' : 'en';
    return dir === 'en-jp' ? 'en' : 'jp';
  }

  function nextCard() {
    const now = Date.now();
    const keys = Store.deckKeys(show, session.deckId);
    const cards = keys.map((k) => show.cards[k]);
    let due = cards.filter((c) => SRS.isDue(c.srs, now));
    // Avoid showing the same card back-to-back when something else is waiting.
    if (due.length > 1 && session.lastKey) {
      const others = due.filter((c) => c.key !== session.lastKey);
      if (others.length) due = others;
    }
    due.sort((a, b) => a.srs.due - b.srs.due);
    let card = due[0] || null;
    session.ahead = false;
    if (!card && newAllowedToday() > 0) card = cards.find((c) => c.srs.state === 'new') || null;
    if (!card) {
      // Learning cards that come back within 20 minutes: show them early so the session can finish.
      const soon = cards.filter((c) => (c.srs.state === 'learning' || c.srs.state === 'relearning') && c.srs.due - now <= 20 * SRS.MIN)
        .sort((a, b) => a.srs.due - b.srs.due);
      if (soon.length) { card = soon[0]; session.ahead = true; }
    }
    session.card = card;
    session.flipped = false;
    session.front = card ? pickFront(card) : 'jp';
    session.pendingLearning = cards.filter((c) => c.srs.state === 'learning' || c.srs.state === 'relearning').length;
  }

  function rate(rating) {
    const card = session.card;
    if (!card || !session.flipped) return;
    const wasNew = card.srs.state === 'new';
    card.srs = SRS.schedule(card.srs, rating);
    Store.recordReview(show, wasNew);
    Store.save();
    session.reviews++;
    session.lastKey = card.key;
    nextCard();
    render();
  }

  function sourceChips(card) {
    return card.sources.map((s) => `<span class="chip">${s === 'season' ? 'Season' : 'Ep ' + s.slice(3)}</span>`).join('');
  }

  function renderStudy() {
    const d = deckList().find((x) => x.id === session.deckId);
    const st = deckStats(session.deckId);
    const head = `<div class="row between study-head">
      <button class="ghost" data-action="nav" data-view="decks">← Decks</button>
      <span class="deck-title">${esc(d ? d.name : '')}</span>
      <span class="counts"><span class="c-new" title="New left today">${st.newAllowed}</span> · <span class="c-learn" title="Learning">${st.learning}</span> · <span class="c-due" title="Due">${st.due}</span></span>
    </div>`;
    const card = session.card;
    if (!card) {
      const wait = session.pendingLearning ? `<p class="muted">${session.pendingLearning} card${session.pendingLearning === 1 ? ' is' : 's are'} still in learning and will come back later today.</p>` : '';
      return `<section class="card-panel">${head}
        <div class="done"><h2>🎉 Done for now</h2>
        <p>${session.reviews} card${session.reviews === 1 ? '' : 's'} reviewed this session.</p>${wait}
        <button class="primary" data-action="nav" data-view="decks">Back to decks</button></div></section>`;
    }
    const jpSide = `<div class="word">${esc(card.word)}</div>${card.reading && card.reading !== card.word ? `<div class="reading">${esc(card.reading)}</div>` : ''}`;
    const enSide = `<div class="meaning">${esc(card.meaning) || '<span class="muted">(no meaning entered)</span>'}</div>`;
    const front = session.front === 'jp' ? `<div class="word">${esc(card.word)}</div>` : enSide;
    const back = session.front === 'jp' ? enSide : jpSide;
    const notes = card.notes ? `<div class="notes">${esc(card.notes)}</div>` : '';
    const stateLabel = { new: 'New', learning: 'Learning', relearning: 'Relearning', review: 'Review' }[card.srs.state];
    const body = session.flipped
      ? `<div class="face front small-front">${session.front === 'jp' ? `<div class="word">${esc(card.word)}</div>${card.reading && card.reading !== card.word ? `<div class="reading">${esc(card.reading)}</div>` : ''}` : enSide}</div>
         <hr><div class="face back">${back}${notes}</div>`
      : `<div class="face front">${front}</div>`;
    const buttons = session.flipped
      ? `<div class="rate">
          <button data-action="rate" data-rating="1" class="again"><span>Again</span><small>${SRS.previewLabel(card.srs, 1)}</small></button>
          <button data-action="rate" data-rating="2" class="hard"><span>Hard</span><small>${SRS.previewLabel(card.srs, 2)}</small></button>
          <button data-action="rate" data-rating="3" class="good"><span>Good</span><small>${SRS.previewLabel(card.srs, 3)}</small></button>
          <button data-action="rate" data-rating="4" class="easy"><span>Easy</span><small>${SRS.previewLabel(card.srs, 4)}</small></button>
        </div>`
      : `<div class="rate"><button class="primary wide" data-action="flip">Show answer <kbd>Space</kbd></button></div>`;
    return `<section class="card-panel study">${head}
      <div class="flashcard ${card.srs.state}" data-action="flip">
        <div class="meta"><span class="state ${card.srs.state}">${stateLabel}${session.ahead ? ' (early)' : ''}</span>${sourceChips(card)}</div>
        ${body}
      </div>
      ${buttons}
      <div class="row between tiny muted"><span>${session.reviews} done this session</span><button class="ghost small" data-action="edit-card" data-key="${esc(card.key)}">Edit card</button></div>
    </section>`;
  }

  // ---------- library (word lists committed to the repo under data/) ----------
  function loadLibrary() {
    if (library) return;
    library = { loading: true };
    fetch('data/index.json', { cache: 'no-cache' })
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then((d) => { library = { shows: Array.isArray(d.shows) ? d.shows : [] }; })
      .catch((e) => { library = { error: e.message, shows: [] }; })
      .then(() => { if (view === 'import') render(); });
  }

  function renderLibrary() {
    if (!library || library.loading) {
      loadLibrary();
      return `<div class="library"><h3>Library</h3><p class="muted tiny">Looking for word lists in the repo…</p></div>`;
    }
    if (library.error) {
      return `<div class="library"><h3>Library</h3><p class="muted tiny">No repo word lists available (data/index.json: ${esc(library.error)}). Lists in <code>data/</code> appear here when the app is served from the repo.</p></div>`;
    }
    if (!library.shows.length) {
      return `<div class="library"><h3>Library</h3><p class="muted tiny">No shows in <code>data/</code> yet. Add a folder with word lists and run <code>tools/build_index.py</code>.</p></div>`;
    }
    const mine = Store.listShows();
    const rows = library.shows.map((s) => {
      const existing = mine.find((x) => x.source === s.id);
      const epWords = s.episodes.reduce((a, e) => a + (e.words || 0), 0);
      const parts = [];
      parts.push(s.season ? `${s.season.words} season words` : 'no season list');
      parts.push(`${s.episodes.length} episode${s.episodes.length === 1 ? '' : 's'} (${epWords} words)`);
      return `<div class="lib-row">
        <div><strong>${esc(s.name)}</strong><div class="tiny muted">${parts.join(' · ')}${existing ? ` · loaded as “${esc(existing.name)}”` : ''}</div></div>
        <button class="${existing ? '' : 'primary'} small" data-action="lib-load" data-show="${esc(s.id)}" title="${existing ? 'Re-import the files; review progress is kept' : 'Create this show from the repo files'}">${existing ? 'Refresh' : 'Load'}</button>
      </div>`;
    }).join('');
    return `<div class="library"><h3>Library</h3><p class="muted tiny">Word lists stored in the repo's <code>data/</code> folder.</p>${rows}</div>`;
  }

  async function loadFromLibrary(id) {
    const s = library && library.shows ? library.shows.find((x) => x.id === id) : null;
    if (!s) return;
    const base = 'data/' + encodeURIComponent(id) + '/';
    const fetchText = async (file) => {
      const r = await fetch(base + encodeURIComponent(file), { cache: 'no-cache' });
      if (!r.ok) throw new Error(file + ': HTTP ' + r.status);
      return r.text();
    };
    try {
      // Fetch everything first so a missing file leaves the current data untouched.
      const seasonText = s.season ? await fetchText(s.season.file) : null;
      const epTexts = [];
      for (const ep of s.episodes) epTexts.push([ep, await fetchText(ep.file)]);
      let target = Store.listShows().find((x) => x.source === id);
      if (!target) { target = Store.createShow(s.name); target.source = id; }
      if (seasonText !== null) Store.importSeason(target, Parser.parseList(seasonText), s.season.title);
      for (const [ep, text] of epTexts) {
        const parsed = Parser.parseList(text);
        Store.importEpisode(target, parsed, ep.n, ep.title || parsed.meta.title || '');
      }
      Store.setCurrentShow(target.id);
      show = target;
      session = null;
      toast(`Loaded ${s.name}: ${Object.keys(target.cards).length} cards`);
      view = 'decks';
    } catch (e) {
      toast('Load failed: ' + e.message, 5000);
    }
    render();
  }

  // ---------- import ----------
  function renderImport() {
    const nameBox = show ? '' : `<div class="field"><label>Show name</label><input id="show-name" placeholder="e.g. Frieren Season 1"><button class="primary" data-action="create-show">Create</button>
      <p class="hint">Create a show first, then import its word lists.</p></div>`;
    if (!show) return `<section class="card-panel"><h2>Welcome to AnimeVocab</h2>${renderLibrary()}<h3>Or start from your own files</h3>${nameBox}${formatHelp()}</section>`;
    const epList = Object.keys(show.episodes).map(Number).sort((a, b) => a - b).map((n) => `<li>Episode ${n}${show.episodes[n].title ? ' – ' + esc(show.episodes[n].title) : ''} <span class="muted">(${show.episodes[n].order.length} words)</span></li>`).join('');
    return `<section class="card-panel">
      ${renderLibrary()}
      <h2>Import files into ${esc(show.name)}</h2>
      <div class="import-grid">
        <div class="drop" data-kind="season">
          <h3>Season common words</h3>
          <p class="muted">One file with the words that recur across the whole season.</p>
          <input type="file" id="file-season" accept=".txt,.tsv,.csv,text/plain">
          <p class="muted tiny">${show.season ? `Current: ${esc(show.season.title)} (${show.season.order.length} words)` : 'Nothing imported yet'}</p>
        </div>
        <div class="drop" data-kind="episode">
          <h3>Per-episode lists</h3>
          <p class="muted">One file per episode. The number comes from the file name (ep03.txt, Episode 12.txt) or an <code>@episode 3</code> header.</p>
          <input type="file" id="file-episodes" multiple accept=".txt,.tsv,.csv,text/plain">
          ${epList ? `<ul class="tiny">${epList}</ul>` : '<p class="muted tiny">No episodes yet</p>'}
        </div>
      </div>
      <details class="paste"><summary>Or paste a list</summary>
        <textarea id="paste-text" rows="8" placeholder="魔法	まほう	magic&#10;勇者	ゆうしゃ	hero"></textarea>
        <div class="row">
          <button data-action="paste-season">Import as season list</button>
          <span>or episode #<input id="paste-ep" type="number" min="1" style="width:4em"> <button data-action="paste-episode">Import as episode</button></span>
        </div>
      </details>
      ${formatHelp()}
    </section>`;
  }

  function formatHelp() {
    return `<details class="help"><summary>Text file format</summary>
<pre># Lines starting with # are comments. Fields are separated by TAB, | or ;
@title Season 1 common words      (optional header)
@episode 3                        (optional, episode files only)

魔法	まほう	magic
勇者	ゆうしゃ	hero	also 勇者パーティー = hero's party
葬送	そうそう	funeral; sending off the dead
ありがとう	thank you            (2 fields: reading or meaning, auto-detected)
なるほど                           (word only, fill in later)</pre>
<p class="hint">Words that appear in both the season list and an episode list become one shared card. Full rules: <a href="https://github.com/jloudermilk/AnimeVocab/blob/main/FORMAT.md" target="_blank" rel="noopener">format guide</a>.</p></details>`;
  }

  async function handleFiles(kind, files) {
    if (!show) { toast('Create a show first'); return; }
    let imported = 0;
    for (const f of files) {
      const text = await f.text();
      const parsed = Parser.parseList(text);
      if (!parsed.words.length) { toast(`${f.name}: no words found`); continue; }
      if (kind === 'season') {
        Store.importSeason(show, parsed, parsed.meta.title || f.name.replace(/\.[^.]+$/, ''));
        imported++;
      } else {
        let n = parsed.meta.episode ? parseInt(parsed.meta.episode, 10) : Parser.episodeNumberFromName(f.name);
        if (!n || isNaN(n)) {
          const ans = prompt(`Which episode number is "${f.name}"?`);
          n = parseInt(ans, 10);
          if (!n || isNaN(n)) { toast(`Skipped ${f.name}`); continue; }
        }
        Store.importEpisode(show, parsed, n, parsed.meta.title || '');
        imported++;
      }
    }
    if (imported) toast(`Imported ${imported} file${imported === 1 ? '' : 's'}`);
    render();
  }

  function onDrop(e) {
    const d = e.target.closest('.drop');
    if (!d) return;
    e.preventDefault();
    d.classList.remove('over');
    handleFiles(d.dataset.kind, Array.from(e.dataTransfer.files));
  }

  // ---------- browse ----------
  function renderBrowse() {
    const decks = deckList();
    const now = Date.now();
    const q = browseFilter.q.toLowerCase();
    let keys = Store.deckKeys(show, browseFilter.deck);
    let cards = keys.map((k) => show.cards[k]).filter((c) => {
      if (browseFilter.state && c.srs.state !== browseFilter.state) return false;
      if (!q) return true;
      return [c.word, c.reading, c.meaning, c.notes].some((s) => (s || '').toLowerCase().includes(q));
    });
    const rows = cards.map((c) => {
      const s = c.srs;
      const due = s.state === 'new' ? '–' : (s.due <= now ? 'now' : SRS.formatDelta(s.due - now));
      return `<tr data-key="${esc(c.key)}">
        <td class="jp">${esc(c.word)}</td><td class="jp">${esc(c.reading)}</td><td>${esc(c.meaning)}${c.notes ? `<div class="tiny muted">${esc(c.notes)}</div>` : ''}</td>
        <td>${sourceChips(c)}</td>
        <td><span class="state ${s.state}">${s.state}</span></td>
        <td class="num">${due}</td>
        <td class="num muted">${s.state === 'review' ? s.interval + 'd' : ''}</td>
        <td class="actions"><button class="small ghost" data-action="edit-card" data-key="${esc(c.key)}">Edit</button><button class="small ghost" data-action="reset-card" data-key="${esc(c.key)}" title="Forget progress">↺</button><button class="small ghost" data-action="delete-card" data-key="${esc(c.key)}" title="Delete card">✕</button></td>
      </tr>`;
    }).join('');
    return `<section class="card-panel">
      <div class="row wrap">
        <select id="browse-deck">${decks.map((d) => `<option value="${d.id}" ${d.id === browseFilter.deck ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select>
        <select id="browse-state"><option value="">Any state</option>${['new', 'learning', 'relearning', 'review'].map((s) => `<option value="${s}" ${s === browseFilter.state ? 'selected' : ''}>${s}</option>`).join('')}</select>
        <input id="browse-q" placeholder="Search…" value="${esc(browseFilter.q)}">
        <span class="muted">${cards.length} card${cards.length === 1 ? '' : 's'}</span>
      </div>
      <div class="table-wrap"><table class="browse">
        <thead><tr><th>Word</th><th>Reading</th><th>Meaning</th><th>In</th><th>State</th><th class="num">Due</th><th class="num">Ivl</th><th></th></tr></thead>
        <tbody>${rows || '<tr><td colspan="8" class="muted">No cards</td></tr>'}</tbody>
      </table></div>
    </section>`;
  }

  function editCard(key) {
    const c = show.cards[key];
    if (!c) return;
    const reading = prompt(`Reading for ${c.word}`, c.reading);
    if (reading === null) return;
    const meaning = prompt(`Meaning for ${c.word}`, c.meaning);
    if (meaning === null) return;
    const notes = prompt(`Notes for ${c.word}`, c.notes || '');
    if (notes === null) return;
    c.reading = reading.trim(); c.meaning = meaning.trim(); c.notes = notes.trim();
    Store.save();
    render();
  }

  // ---------- settings ----------
  function renderSettings() {
    const s = show.settings;
    const hist = Object.entries(show.history).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 14);
    const total = Object.values(show.cards).length;
    const byState = { new: 0, learning: 0, relearning: 0, review: 0 };
    for (const c of Object.values(show.cards)) byState[c.srs.state]++;
    return `<section class="card-panel">
      <h2>Settings – ${esc(show.name)}</h2>
      <div class="field"><label>New cards per day</label><input id="set-newperday" type="number" min="0" max="999" value="${s.newPerDay}"></div>
      <div class="field"><label>Card direction</label>
        <select id="set-direction">
          <option value="jp-en" ${s.direction === 'jp-en' ? 'selected' : ''}>Japanese → meaning</option>
          <option value="en-jp" ${s.direction === 'en-jp' ? 'selected' : ''}>Meaning → Japanese</option>
          <option value="mixed" ${s.direction === 'mixed' ? 'selected' : ''}>Mixed</option>
        </select></div>
      <div class="field"><label>Rename show</label><input id="set-name" value="${esc(show.name)}"></div>
      <h3>Stats</h3>
      <p>${total} cards: <span class="c-new">${byState.new} new</span>, <span class="c-learn">${byState.learning + byState.relearning} learning</span>, <span class="c-due">${byState.review} review</span></p>
      ${hist.length ? `<table class="hist"><thead><tr><th>Day</th><th class="num">Reviews</th><th class="num">New</th></tr></thead><tbody>${hist.map(([d, h]) => `<tr><td>${d}</td><td class="num">${h.reviews}</td><td class="num">${h.new}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No reviews yet.</p>'}
      <h3>Backup</h3>
      <div class="row wrap">
        <button data-action="export">Download backup (all shows)</button>
        <label class="button">Restore backup <input type="file" id="file-restore" accept=".json,application/json" hidden></label>
      </div>
      <h3>Danger zone</h3>
      <div class="row wrap">
        <button class="danger" data-action="reset-progress">Reset all progress</button>
        <button class="danger" data-action="delete-show">Delete this show</button>
      </div>
    </section>`;
  }

  function download(name, text) {
    const blob = new Blob([text], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // ---------- events ----------
  function onClick(e) {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const a = el.dataset.action;
    if (a === 'nav') { view = el.dataset.view; render(); }
    else if (a === 'study') startStudy(el.dataset.deck);
    else if (a === 'lib-load') { el.disabled = true; el.textContent = 'Loading…'; loadFromLibrary(el.dataset.show); }
    else if (a === 'flip') { if (session && !session.flipped) { session.flipped = true; render(); } }
    else if (a === 'rate') rate(parseInt(el.dataset.rating, 10));
    else if (a === 'create-show') {
      const name = ($('#show-name').value || '').trim();
      if (!name) { toast('Enter a show name'); return; }
      show = Store.createShow(name);
      render();
    }
    else if (a === 'remove-deck') {
      const id = el.dataset.deck;
      const d = deckList().find((x) => x.id === id);
      if (!confirm(`Remove "${d.name}" from ${show.name}? Cards also in other lists are kept.`)) return;
      if (id === 'season') Store.removeSeason(show); else Store.removeEpisode(show, id.slice(3));
      render();
    }
    else if (a === 'paste-season' || a === 'paste-episode') {
      const parsed = Parser.parseList($('#paste-text').value);
      if (!parsed.words.length) { toast('No words found in the pasted text'); return; }
      if (a === 'paste-season') Store.importSeason(show, parsed, parsed.meta.title || 'Season common words');
      else {
        const n = parseInt($('#paste-ep').value || parsed.meta.episode, 10);
        if (!n) { toast('Enter an episode number'); return; }
        Store.importEpisode(show, parsed, n, parsed.meta.title || '');
      }
      toast(`Imported ${parsed.words.length} words`);
      $('#paste-text').value = '';
      render();
    }
    else if (a === 'edit-card') editCard(el.dataset.key);
    else if (a === 'reset-card') { show.cards[el.dataset.key].srs = SRS.newState(); Store.save(); render(); }
    else if (a === 'delete-card') {
      const c = show.cards[el.dataset.key];
      if (!confirm(`Delete "${c.word}"?`)) return;
      delete show.cards[el.dataset.key]; Store.save(); render();
    }
    else if (a === 'export') download('animevocab-backup-' + Store.todayKey() + '.json', Store.exportJSON());
    else if (a === 'reset-progress') { if (confirm('Forget all review progress for this show?')) { Store.resetProgress(show); toast('Progress reset'); render(); } }
    else if (a === 'delete-show') {
      if (!confirm(`Delete "${show.name}" and all its cards? This cannot be undone.`)) return;
      Store.deleteShow(show.id); show = Store.currentShow(); view = show ? 'decks' : 'import'; render();
    }
  }

  function onChange(e) {
    const t = e.target;
    if (t.id === 'show-select') {
      if (t.value === '__new') {
        const name = prompt('Show name');
        if (name && name.trim()) show = Store.createShow(name.trim());
        view = show ? 'import' : view;
      } else { Store.setCurrentShow(t.value); show = Store.currentShow(); view = 'decks'; }
      session = null; render();
    }
    else if (t.id === 'file-season') { handleFiles('season', Array.from(t.files)); t.value = ''; }
    else if (t.id === 'file-episodes') { handleFiles('episode', Array.from(t.files)); t.value = ''; }
    else if (t.id === 'file-restore') {
      const f = t.files[0]; if (!f) return;
      f.text().then((txt) => {
        if (!confirm('Replace ALL current data with this backup?')) return;
        Store.importJSON(txt); show = Store.currentShow(); view = 'decks'; toast('Backup restored'); render();
      }).catch((err) => toast('Restore failed: ' + err.message, 5000));
      t.value = '';
    }
    else if (t.id === 'browse-deck') { browseFilter.deck = t.value; render(); }
    else if (t.id === 'browse-state') { browseFilter.state = t.value; render(); }
    else if (t.id === 'set-newperday') { show.settings.newPerDay = Math.max(0, parseInt(t.value, 10) || 0); Store.save(); }
    else if (t.id === 'set-direction') { show.settings.direction = t.value; Store.save(); }
    else if (t.id === 'set-name') { const v = t.value.trim(); if (v) { show.name = v; Store.save(); renderTopbar(); } }
  }

  function onInput(e) {
    if (e.target.id === 'browse-q') {
      browseFilter.q = e.target.value;
      const pos = e.target.selectionStart;
      render();
      const q = $('#browse-q'); q.focus(); q.setSelectionRange(pos, pos);
    }
  }

  function onKey(e) {
    if (view !== 'study' || !session || !session.card) return;
    if (e.target.matches('input, textarea, select')) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!session.flipped) { session.flipped = true; render(); } else rate(3);
    } else if (['1', '2', '3', '4'].includes(e.key) && session.flipped) {
      rate(parseInt(e.key, 10));
    }
  }

  return { init, nav: (v) => { view = v; render(); } };
})();

document.addEventListener('DOMContentLoaded', App.init);
