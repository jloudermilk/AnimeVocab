// Persistence: everything lives in one localStorage key as JSON.
//
// db = {
//   version: 1,
//   currentShow: showId | null,
//   shows: {
//     [showId]: {
//       id, name, createdAt,
//       season: { title, order: [cardKey...] } | null,
//       episodes: { [n]: { n, title, order: [cardKey...] } },
//       cards: { [cardKey]: { key, word, reading, meaning, notes, sources: [..], srs: {...}, added } },
//       settings: { newPerDay, direction },
//       history: { [yyyy-mm-dd]: { reviews, new } },
//     }
//   }
// }
const Store = (() => {
  const KEY = 'animevocab.v1';
  let db = null;

  function load() {
    if (db) return db;
    try {
      const raw = localStorage.getItem(KEY);
      db = raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.error('Failed to read saved data', e);
      db = null;
    }
    if (!db || db.version !== 1) db = { version: 1, currentShow: null, shows: {} };
    return db;
  }

  function save() {
    localStorage.setItem(KEY, JSON.stringify(db));
  }

  function todayKey(now = Date.now()) {
    const d = new Date(now);
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function uid() {
    return Math.random().toString(36).slice(2, 10);
  }

  function createShow(name) {
    load();
    const id = uid();
    db.shows[id] = {
      id, name, createdAt: Date.now(),
      season: null, episodes: {}, cards: {},
      settings: { newPerDay: 20, direction: 'jp-en' },
      history: {},
    };
    db.currentShow = id;
    save();
    return db.shows[id];
  }

  function deleteShow(id) {
    load();
    delete db.shows[id];
    if (db.currentShow === id) db.currentShow = Object.keys(db.shows)[0] || null;
    save();
  }

  function currentShow() {
    load();
    return db.currentShow ? db.shows[db.currentShow] || null : null;
  }

  function setCurrentShow(id) { load(); db.currentShow = id; save(); }
  function listShows() { load(); return Object.values(db.shows).sort((a, b) => a.createdAt - b.createdAt); }

  // Merge parsed words into a show. Existing cards keep their SRS progress; fields are
  // filled in where the existing card was missing them. Returns the ordered key list.
  function mergeWords(show, words, sourceTag) {
    const order = [];
    for (const w of words) {
      const key = Parser.cardKey(w);
      let card = show.cards[key];
      if (!card) {
        card = { key, word: w.word, reading: w.reading, meaning: w.meaning, notes: w.notes, sources: [], srs: SRS.newState(), added: Date.now() };
        show.cards[key] = card;
      } else {
        if (!card.reading && w.reading) card.reading = w.reading;
        if (!card.meaning && w.meaning) card.meaning = w.meaning;
        if (!card.notes && w.notes) card.notes = w.notes;
      }
      if (!card.sources.includes(sourceTag)) card.sources.push(sourceTag);
      if (!order.includes(key)) order.push(key);
    }
    return order;
  }

  function importSeason(show, parsed, title) {
    // Remove the old season tag first so words dropped from the file leave the deck.
    for (const c of Object.values(show.cards)) c.sources = c.sources.filter((s) => s !== 'season');
    const order = mergeWords(show, parsed.words, 'season');
    show.season = { title: title || parsed.meta.title || 'Season common words', order };
    pruneOrphans(show);
    save();
  }

  function importEpisode(show, parsed, n, title) {
    const tag = 'ep:' + n;
    for (const c of Object.values(show.cards)) c.sources = c.sources.filter((s) => s !== tag);
    const order = mergeWords(show, parsed.words, tag);
    show.episodes[n] = { n, title: title || parsed.meta.title || '', order };
    pruneOrphans(show);
    save();
  }

  function removeEpisode(show, n) {
    const tag = 'ep:' + n;
    delete show.episodes[n];
    for (const c of Object.values(show.cards)) c.sources = c.sources.filter((s) => s !== tag);
    pruneOrphans(show);
    save();
  }

  function removeSeason(show) {
    show.season = null;
    for (const c of Object.values(show.cards)) c.sources = c.sources.filter((s) => s !== 'season');
    pruneOrphans(show);
    save();
  }

  // Cards with no remaining source and no progress are dropped; studied ones are kept.
  function pruneOrphans(show) {
    for (const [k, c] of Object.entries(show.cards)) {
      if (c.sources.length === 0 && c.srs.state === 'new') delete show.cards[k];
    }
  }

  function deckKeys(show, deckId) {
    if (deckId === 'all') return Object.keys(show.cards);
    if (deckId === 'season') return show.season ? show.season.order.filter((k) => show.cards[k]) : [];
    if (deckId.startsWith('ep:')) {
      const ep = show.episodes[deckId.slice(3)];
      return ep ? ep.order.filter((k) => show.cards[k]) : [];
    }
    return [];
  }

  function recordReview(show, wasNew, now = Date.now()) {
    const k = todayKey(now);
    const h = show.history[k] || (show.history[k] = { reviews: 0, new: 0 });
    h.reviews += 1;
    if (wasNew) h.new += 1;
  }

  function exportJSON() { load(); return JSON.stringify(db, null, 2); }

  function importJSON(text) {
    const data = JSON.parse(text);
    if (!data || data.version !== 1 || typeof data.shows !== 'object') throw new Error('Not an AnimeVocab backup file');
    db = data;
    save();
  }

  function resetProgress(show) {
    for (const c of Object.values(show.cards)) c.srs = SRS.newState();
    show.history = {};
    save();
  }

  return {
    load, save, todayKey, createShow, deleteShow, currentShow, setCurrentShow, listShows,
    importSeason, importEpisode, removeEpisode, removeSeason, deckKeys, recordReview,
    exportJSON, importJSON, resetProgress,
  };
})();
