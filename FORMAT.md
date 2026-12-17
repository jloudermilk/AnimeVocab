# Word list format guide

AnimeVocab reads plain text files. You need two kinds:

| Kind | How many | What goes in it |
|---|---|---|
| **Season list** | one per show | words that recur across the whole season |
| **Episode list** | one per episode | words worth learning for that episode |

Both kinds use exactly the same line format. The only difference is where you
import them (left box vs right box on the Import page) and that episode files
need an episode number.

## Quick example

`season_common.txt`

```
# Frieren season 1 – common words
@title Season 1 common words

魔法	まほう	magic
勇者	ゆうしゃ	hero	勇者パーティー = hero's party
魔王	まおう	demon king
大丈夫	だいじょうぶ	okay; all right
なるほど	I see; that makes sense
```

`ep01.txt`

```
@episode 1
@title The Journey's End

魔王	まおう	demon king
寿命	じゅみょう	lifespan
葬送	そうそう	sending off the dead; funeral
もっと	more
```

Note that 魔王 is in both. That is fine and intended: it becomes **one** card
tagged *Season* and *Ep 1*, and reviewing it in either deck advances it in both.

## File rules

- **Encoding:** UTF-8. A leading BOM is ignored. Windows (CRLF) and Unix (LF)
  line endings both work.
- **Extension:** `.txt`, `.tsv` or `.csv`. The extension does not change how
  the file is parsed.
- **Blank lines** are ignored anywhere.
- **Comments:** a line whose first non-space character is `#` or `//` is
  skipped. There are no end-of-line comments; put remarks in the notes field.
- **Whitespace** around each field is trimmed.

## Header lines

A line starting with `@` sets metadata instead of adding a word. Put headers
at the top, though they are accepted anywhere.

| Header | Used for | Example |
|---|---|---|
| `@title` | deck name shown in the app | `@title Season 1 common words` |
| `@episode` | episode number (episode files only) | `@episode 3` |

Formats accepted: `@episode 3`, `@episode: 3`, `@episode=3`. Any other `@name`
is stored but currently unused.

## Word lines

One word per line. Fields are separated by one of these, chosen by the first
one found on the line (checked in this order):

1. a **TAB** character
2. a **pipe** `|`
3. a **semicolon** `;`

Use TAB if you can (what a spreadsheet gives you when you copy cells). Use `|`
if your editor converts tabs to spaces. Only pick `;` if the meanings never
contain one, since `;` inside a meaning would be treated as a separator.
Plain commas are **not** separators, so `a, b, c` inside a meaning is safe.

Fields, in order:

| # | Field | Required | Shown |
|---|---|---|---|
| 1 | **word** – as written in the subtitles (kanji, kana or katakana) | yes | card front (JP→meaning) or back |
| 2 | **reading** – kana | no | under the word, on the back |
| 3 | **meaning** – English | no | card back (or front in meaning→JP mode) |
| 4 | **notes** – anything else | no | small text under the meaning |

Extra fields past the fourth are appended to the notes.

### How many fields you give changes the meaning

| Fields | Interpreted as | Example |
|---|---|---|
| 1 | word only; fill reading/meaning later from *Browse > Edit* | `なるほど` |
| 2 | word + **reading** if the 2nd field is kana only, otherwise word + **meaning** | `約束	やくそく` → reading; `もっと	more` → meaning |
| 3 | word, reading, meaning | `旅	たび	journey` |
| 4+ | word, reading, meaning, notes | `剣	けん	sword	also 聖剣 = holy sword` |

"Kana only" means hiragana, katakana, the long-vowel mark `ー` and spaces.

If a word has no separate reading (it is already written in kana), leave the
reading empty with three fields (`ありがとう		thank you`) or just use two
fields (`ありがとう	thank you`); the reading is not shown when it would repeat
the word.

### Multiple meanings and alternative readings

Put several meanings in one field, separated with `;` only if you are using
TAB or `|` as the field separator, or with `,` or ` / `:

```
守る	まもる	to protect; to keep (a promise)
本当	ほんとう	really / truth
```

Write a second reading inside the reading field: `明日	あした・あす	tomorrow`.

### Comments and blank lines in context

```
# ---- things people say ----
大丈夫	だいじょうぶ	okay; all right
本当	ほんとう	really; truth

// ---- places ----
村	むら	village
森	もり	forest
```

## Episode numbers and file names

An episode file needs a number. It is found in this order:

1. an `@episode N` header in the file
2. digits in the file name, trying `ep`, `episode` or `e` followed by digits
   first, then the first digit run anywhere
3. a prompt in the app asking you for it

File names that work without a header:

| File name | Episode |
|---|---|
| `ep01.txt` | 1 |
| `Episode 12.txt` | 12 |
| `S1E07.txt` | 7 |
| `e3_words.txt` | 3 |
| `07.txt` | 7 |
| `frieren-season1-ep04.txt` | 4 (the `ep04` match wins over the `1` in `season1`) |

Name files with zero-padded numbers (`ep01`, `ep02` … `ep12`) so they sort in
order in your file manager. The app itself sorts episodes numerically.

Importing a file for an episode number that already exists **replaces** that
episode's list. Words removed from the file leave the deck, but their review
progress is kept if they are still in another list or have been studied.

## Duplicates and merging

Two lines are the same card when they have the same **word** and the same
**reading** (case-insensitive). The first occurrence wins; later ones only fill
in fields the first left empty. This applies within a file and across the
season and episode lists.

So:

```
魔王	まおう	demon king        (season list)
魔王	まおう                   (episode list)   -> same card, meaning kept
魔王		demon king          (episode list)   -> DIFFERENT card (reading differs)
```

Keep readings consistent between files, or leave them out everywhere for a
given word, to avoid accidental duplicate cards.

## Things that are not supported (yet)

- Tags or categories per word (the deck membership is the only grouping).
- Example sentences as separate cards. Put a sentence in the notes field.
- Images, audio or pitch accent.
- Cloze deletions.

## Checklist before importing

- [ ] saved as UTF-8
- [ ] one word per line, fields separated by TAB (or `|`)
- [ ] episode files either have `@episode N` or a number in the file name
- [ ] no `;` inside meanings if `;` is your separator
- [ ] readings spelled the same way in every file
