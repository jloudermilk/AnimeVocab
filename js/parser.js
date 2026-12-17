// Parses plain-text word lists.
//
// Accepted line formats (first match wins):
//   word<TAB>reading<TAB>meaning<TAB>notes
//   word | reading | meaning | notes
//   word ; reading ; meaning ; notes
//   word<TAB>meaning              (2 fields: second is a reading only if it is pure kana)
//   word                          (bare word, fill in later)
// Lines starting with # or // are comments. Blank lines are ignored.
// Header lines start with @, e.g. "@episode 3" or "@title The Beginning".
const Parser = (() => {
  const KANA_ONLY = /^[぀-ゟ゠-ヿー　\s]+$/;

  function splitFields(line) {
    if (line.includes('\t')) return line.split('\t');
    if (line.includes('|')) return line.split('|');
    if (line.includes(';')) return line.split(';');
    return [line];
  }

  function parseList(text) {
    const meta = {};
    const words = [];
    const lines = String(text).split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.replace(/^﻿/, '').trim();
      if (!line || line.startsWith('#') || line.startsWith('//')) continue;
      if (line.startsWith('@')) {
        const m = line.match(/^@(\w+)\s*[:=]?\s*(.*)$/);
        if (m) meta[m[1].toLowerCase()] = m[2].trim();
        continue;
      }
      const parts = splitFields(line).map((s) => s.trim());
      const word = parts[0];
      if (!word) continue;
      let reading = '', meaning = '', notes = '';
      if (parts.length === 2) {
        if (KANA_ONLY.test(parts[1])) reading = parts[1];
        else meaning = parts[1];
      } else if (parts.length >= 3) {
        reading = parts[1];
        meaning = parts[2];
        notes = parts.slice(3).join(' ').trim();
      }
      words.push({ word, reading, meaning, notes });
    }
    return { meta, words };
  }

  // "ep03.txt", "Episode_12.txt", "S1E07 - title.txt", "7.txt" -> 3, 12, 7, 7
  function episodeNumberFromName(name) {
    const base = String(name).replace(/\.[^.]+$/, '');
    let m = base.match(/(?:ep(?:isode)?|e)[\s_-]*(\d+)/i);
    if (!m) m = base.match(/(\d+)/);
    return m ? parseInt(m[1], 10) : null;
  }

  // Key used to merge the same word across the season list and episode lists.
  function cardKey(w) {
    return (w.word + '\u0001' + (w.reading || '')).toLowerCase();
  }

  return { parseList, episodeNumberFromName, cardKey };
})();
