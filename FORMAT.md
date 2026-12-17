# AnimeVocab word list specification

This file is the complete specification for the text files AnimeVocab imports.
It is written so that a person **or an AI assistant** can produce correct files
from it with no other information. If you are an AI reading this because a
user asked you to generate vocabulary lists: **Part 1 is your contract. Follow
it literally. Part 2 is the reference the contract is built on.**

---

# Part 1 – Contract for AI assistants generating lists

## 1.1 What you must deliver

For one anime season you deliver:

1. **One season file** containing the words that recur across the season
   (names of core concepts, recurring phrases, things the characters say in
   most episodes).
2. **One episode file per episode** containing the words a learner needs for
   that specific episode.

### File names

Every file name carries the show and the season, so files from different
shows and seasons can sit in one folder without mixing up:

```
<Show>_S<season>_season_common.txt
<Show>_S<season>_ep01.txt
<Show>_S<season>_ep02.txt
```

- `<Show>` is the show's name exactly as the user wrote it (Japanese or
  English), with spaces replaced by `_` and nothing else changed. Do not
  translate or romanise it unless the user asked.
- `S<season>` is a capital `S` and the season number without padding:
  `S1`, `S2`, `S12`.
- The episode number is two digits, zero-padded: `ep01` … `ep09`, `ep10`,
  `ep24`. Always the `ep` prefix, never `episode`, `e` or a bare number.
- The season file always ends in `_season_common.txt`.

Examples: `領民0人スタートの辺境領主様_S1_ep01.txt`,
`Frieren_S2_season_common.txt`, `Dungeon_Meshi_S1_ep12.txt`.

Deliver **every** episode the user asked for. If the user says "season 1, 12
episodes", you deliver 13 files: the season file and `_S1_ep01.txt` through
`_S1_ep12.txt`. Do not stop early, do not offer to "continue in another
message" unless the output genuinely exceeds your limit, and if it does, say
exactly which files are complete and which are not.

Present each file as its own fenced code block, preceded by its file name on
a line of its own, like this:

````
Frieren_S1_season_common.txt
```
@title Season 1 common words
魔法	まほう	magic
…
```

Frieren_S1_ep01.txt
```
@episode 1
@title The Journey's End
魔王	まおう	demon king
…
```
````

(The `…` above is only to shorten this example. You never write `…`.)

## 1.2 Exact line format you must use

Every word line has **exactly three or four fields separated by a single TAB
character (U+0009)**:

```
word<TAB>reading<TAB>meaning
word<TAB>reading<TAB>meaning<TAB>notes
```

| Field | Rule |
|---|---|
| **word** | The word as it is written in Japanese subtitles. Kanji with okurigana where kanji is normal (`守る`, not `まもる`). Katakana loanwords stay katakana (`パーティー`). Dictionary form for verbs and adjectives (`倒す`, not `倒した`). |
| **reading** | Full reading in **hiragana only** (katakana words: repeat the word in katakana). Never romaji. Never empty. Never kanji. For a word that is already all kana, the reading is the word itself. |
| **meaning** | Concise English. One to three senses separated by `; `. Match the sense used in the show. Verbs start with "to". |
| **notes** (optional) | Short context: a collocation from the show, nuance, usage note. Omit the field entirely if you have nothing useful. Never write filler like "common word". |

Header lines:

- Season file: first line `@title <name>`.
- Episode file: first line `@episode <N>` (plain integer, no zero padding
  needed here), second line `@title <episode title>` if you know it, otherwise
  omit `@title`.

Comment lines start with `#`. Use them only for section labels if they help
the user; never for notes to yourself, apologies, or placeholders.

## 1.3 Shortcuts that are forbidden

Each of these breaks the import or produces a bad deck. Do not do any of them.

| Forbidden | Why |
|---|---|
| `…`, `...`, `etc.`, `and so on`, `(more words here)`, `[add remaining]`, `// TODO` | Placeholder lines become garbage cards or hide missing work. Write every word out. |
| Fewer than three fields on a word line | A two-field line is ambiguous (the app has to guess whether field 2 is a reading or a meaning). A one-field line makes a card with no answer. |
| Spaces or commas instead of TAB between fields | Spaces are not a separator; the whole line becomes the "word". Commas are not a separator either. |
| Romaji in the reading field (`mahou`) | Readings must be kana. |
| Kanji in the reading field | Defeats the purpose of the reading. |
| Empty reading for a kanji word | The learner cannot pronounce it. |
| Markdown inside the file: tables, bullets (`- `, `* `), numbering (`1.`), bold, code fences inside the content | The parser sees these as part of the word. |
| Column headers like `word	reading	meaning` as the first data line | It becomes a card. |
| Putting several episodes in one file, or several files in one code block | Each file is imported separately. |
| Skipping episodes, merging two episodes, or delivering fewer files than asked | The user asked for a complete season. |
| Duplicating a word within the same file | Wasted lines; the parser keeps only the first. |
| Giving the same word a different reading in different files (`魔王	まおう` in one, `魔王	まお` in another) | They become two separate cards. Keep readings consistent across all files. |
| Translating into another language than the one the user asked for | Default is English. |
| Padding the list with trivial words to hit a count (`は`, `を`, `です`, `はい`) | Particles and copulas are not vocabulary. |
| Inventing words the show does not use, or proper nouns the user did not ask for | Lists must reflect the show. If you are unsure a word appears, prefer a word you are sure about. |
| Writing an explanation instead of a file ("Here is how you could make this list…") | The deliverable is the files. |

## 1.4 Selection: no word count, no cap

There is **no target size and no upper limit** for any file. The length of
a list is whatever the episode or season actually calls for. Do not aim for
a round number, do not stop at a count, and do not pad or trim to make the
files look uniform. Twelve episode files that all have exactly the same
number of words is a sign the lists were cut to a number instead of built
from the dialogue.

- **Season file:** every word that recurs across the season and every core
  noun of the setting (jobs, magic terms, titles, factions, places that come
  up again and again). If that is 40 words, deliver 40; if it is 200,
  deliver 200.
- **Episode file:** every word a learner meets in that episode that is worth
  a card and is **not** already in the season file, ordered roughly by when
  it first appears. Include the words that are spoken several times in the
  episode before the ones that appear once; a word said five times matters
  more than a rare word said once. If a season word is also central to the
  episode it may be repeated; the app merges it into one card.

Prefer: content words (nouns, verbs, adjectives, adverbs), set phrases that
appear as-is in subtitles, and words that carry the plot. Avoid: particles,
pronouns, numbers, and greetings every beginner knows, unless the user asked
for a beginner-level list. Avoid filling a list with only rare, literary or
one-off words: those belong in the list, but not instead of the everyday
words the episode actually leans on.

If the user gives a number, treat it as a minimum, not a cap: deliver at
least that many and keep going while there are words worth adding.

## 1.5 Self-check you must run before answering

After writing the files, check all of these and state the results in one
short paragraph after the files:

1. Number of files delivered equals the number requested (season + every
   episode), and every file name follows `<Show>_S<season>_ep01.txt` /
   `<Show>_S<season>_season_common.txt`.
2. Every word line has 3 or 4 TAB-separated fields. Report any line that does
   not and fix it.
3. Every reading is hiragana or katakana only.
4. No placeholder text (`…`, `etc.`, `TODO`, `[`, `]`) anywhere in any file.
5. No duplicate word+reading within a file.
6. Every word that appears in more than one file has the same reading in each.
7. Word count of each file, listed as `Frieren_S1_season_common.txt: 84,
   Frieren_S1_ep01.txt: 37, …`.

If any check fails, fix the files and run the checks again before answering.
Do not report a check as passed without having done it.

## 1.6 Minimal complete example (format reference, counts are too small)

````
Frieren_S1_season_common.txt
```
@title Season 1 common words
魔法	まほう	magic
勇者	ゆうしゃ	hero	勇者パーティー = the hero's party
魔王	まおう	demon king
魔族	まぞく	demons (as a race)
仲間	なかま	companion; party member
守る	まもる	to protect
大丈夫	だいじょうぶ	okay; all right
なるほど	なるほど	I see; that makes sense
パーティー	パーティー	party (group of adventurers)
```

Frieren_S1_ep01.txt
```
@episode 1
@title The Journey's End
英雄	えいゆう	hero (great person)
平和	へいわ	peace
王都	おうと	royal capital
寿命	じゅみょう	lifespan
葬送	そうそう	sending off the dead; funeral	the show's title word
後悔	こうかい	regret
もっと	もっと	more
知る	しる	to know; to get to know	「もっと知ろうと思った」
```
````

Self-check: 2 files as requested (example). All lines have 3–4 TAB fields.
Readings kana-only. No placeholders. No duplicates. Shared words: none.
Counts: Frieren_S1_season_common.txt: 9, Frieren_S1_ep01.txt: 8.

---

# Part 2 – Full format reference

Everything the parser accepts, including looser forms a human might type by
hand. An AI should stay within Part 1, which is a strict subset of this.

## 2.1 File rules

- **Encoding:** UTF-8. A leading BOM is ignored. CRLF and LF line endings both
  work.
- **Extension:** `.txt`, `.tsv` or `.csv`. The extension does not affect
  parsing.
- **Blank lines** are ignored.
- **Comments:** a line whose first non-space character is `#` or `//` is
  skipped. There are no end-of-line comments.
- Leading and trailing whitespace of each field is trimmed.

## 2.2 Header lines

A line starting with `@` sets metadata instead of adding a word.

| Header | Used for | Accepted spellings |
|---|---|---|
| `@title` | deck name shown in the app | `@title X`, `@title: X`, `@title=X` |
| `@episode` | episode number (episode files only) | `@episode 3`, `@episode: 3`, `@episode=3` |

Other `@name` headers are stored but unused.

## 2.3 Field separators

The separator for a line is the first of these found on it, checked in order:

1. TAB
2. `|`
3. `;`

So `;` is safe inside a meaning when the line uses TAB or `|`, but on a line
that has no TAB and no `|`, a `;` splits fields. Commas never split fields.

## 2.4 Field count interpretation

| Fields | Interpreted as |
|---|---|
| 1 | word only (reading and meaning empty; edit later in *Browse > Edit*) |
| 2 | word + **reading** if field 2 is kana only, otherwise word + **meaning** |
| 3 | word, reading, meaning |
| 4+ | word, reading, meaning, notes (fields 5+ are appended to notes) |

"Kana only" = hiragana, katakana, `ー`, `・`, spaces.

An empty middle field is allowed: `ありがとう		thank you` is word + empty
reading + meaning. The app hides the reading on the card when it is empty or
identical to the word.

## 2.5 Episode numbers and file names

A file whose name contains `ep` + digits (`ep01`, `Episode 3`) is an episode
file; otherwise a name containing `season` or `common` is the season file.
The episode check comes first, so a show name that contains the word
"Season" does not turn an episode file into a season file.

An episode file's number is found in this order:

1. `@episode N` header in the file
2. the file name: `ep`, `episode` or `e` followed by digits (case-insensitive,
   optional space, `_` or `-` between), else the first run of digits anywhere
3. a prompt in the app

| File name | Episode |
|---|---|
| `ep01.txt` | 1 |
| `Episode 12.txt` | 12 |
| `S1E07.txt` | 7 |
| `e3_words.txt` | 3 |
| `07.txt` | 7 |
| `frieren-season1-ep04.txt` | 4 |
| `領民0人スタートの辺境領主様_S1_ep07.txt` | 7 |
| `Frieren_S1_season_common.txt` | season list, not an episode |
| `notes.txt` | none, the app asks |

Importing a file for an episode number that already exists replaces that
episode's list. Words no longer in the file leave that deck; their review
progress survives if they are still in another list or have been studied.

## 2.6 Duplicates and merging

Two lines are the same card when **word** and **reading** match
(case-insensitive). Within a file and across files, the first occurrence wins
and later ones only fill in fields the first left empty. That is how a word in
both the season list and an episode list becomes one card tagged with both.

A different reading makes a different card, so keep readings consistent.

## 2.7 Not supported

Tags per word, example-sentence cards, cloze deletions, images, audio, pitch
accent. Put sentences and nuance in the notes field.

---

# Part 3 – Prompt to paste into an AI

Copy the block below, fill in the show, and attach or paste this whole
FORMAT.md file with it.

```
Generate AnimeVocab word lists for <SHOW NAME>, season <N>, episodes 1 to <M>.
Follow the attached FORMAT.md exactly, Part 1 in particular: one season file
plus one file per episode, every file complete, three or four TAB-separated
fields per line, hiragana readings, no placeholders, no skipped episodes.
There is no word count: include every word worth a card, frequent ones first.
Run the Part 1.5 self-check and report its results after the files.
```
