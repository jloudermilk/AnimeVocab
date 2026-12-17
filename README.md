# AnimeVocab

A small Anki-style flashcard web app for learning the vocabulary of an anime
season. Feed it one text file of words that recur across the whole season,
plus one text file per episode, then review with spaced repetition.

No build step, no server-side code. Everything is plain HTML/CSS/JS and all
progress is stored in your browser's `localStorage`.

## Run it

Any static file server works. With Python:

```powershell
python -m http.server 8765
```

then open <http://localhost:8765/>. (Opening `index.html` directly from disk
also works in most browsers.)

## GitHub Pages

The repo ships a workflow (`.github/workflows/pages.yml`) that publishes the
app on every push to `main`. One-time setup after the first push (the
workflow's token is not allowed to enable Pages by itself):

1. On GitHub open **Settings > Pages**.
2. Under **Build and deployment > Source** choose **GitHub Actions**.
3. Re-run the failed *Deploy to GitHub Pages* run from the Actions tab, or
   push to `main` again. The site appears at
   `https://<user>.github.io/<repo>/`.

All paths in the app are relative, so it works at any sub-path. Progress is
still stored in the browser, per device; use Settings > Download backup to
move it.

## Word list format

One word per line. Fields are separated by a TAB, `|` or `;`:

```
# comments start with #
@title Season 1 common words     (optional)
@episode 3                        (optional, episode files only)

魔法	まほう	magic
勇者	ゆうしゃ	hero	optional notes go in a 4th field
ありがとう	thank you            (2 fields: kana-only 2nd field = reading, else meaning)
なるほど                           (bare word, fill in later from Browse > Edit)
```

See `data/sample-show/` for a season list and two episode lists, and
[FORMAT.md](FORMAT.md) for the full rules (separators, headers, how 1–4 fields
are interpreted, file naming, duplicates).

### Season vs episode lists

* **Season common words** – one file. Import on the Import page (left box).
* **Per-episode lists** – one file per episode. Drop several at once; the
  episode number is taken from an `@episode N` header, else from the file name
  (`ep03.txt`, `Episode 12.txt`, `S1E07.txt`), else you are asked.

A word that appears in both the season list and an episode list becomes a
single card tagged with both sources, so studying it in one deck advances it
everywhere.

Re-importing a file replaces that list's membership but keeps review progress
for words still present.

## Keeping lists in the repo

You can commit your word lists instead of uploading them by hand each time:

```
data/
  my-show/
    show.json            optional: { "name": "My Show (Season 1)" }
    season_common.txt    any name containing "season" or "common"
    ep01.txt
    ep02.txt
```

`data/index.json` is generated from those folders by `python
tools/build_index.py`, and the Pages workflow regenerates it on every deploy,
so committing the `.txt` files is enough. The Import page then shows a
**Library** panel listing every show in `data/`; one click creates (or
refreshes) the show in your browser from those files. Run the script
locally before testing with the local server.

## Studying

Decks: *Everything*, the season list, and one deck per episode. Each shows
new cards available today, cards in learning, and reviews due.

Ratings follow Anki: **Again / Hard / Good / Easy** (keys `1`–`4`, `Space`
to flip, `Space` again = Good). The scheduler is an SM-2 variant with
learning steps of 1 and 10 minutes, a 1-day graduating interval, 4-day easy
interval, 10-minute relearning step on lapses, and ease that moves ±0.15/−0.2
with a floor of 1.3.

Settings: new cards per day, card direction (Japanese→meaning,
meaning→Japanese, or mixed), JSON backup/restore, reset progress.

## Layout

```
index.html        page shell
css/style.css
js/parser.js      text list parser, episode number detection
js/srs.js         scheduler (pure functions)
js/store.js       localStorage model, import/merge logic
js/app.js         views and event handling
data/             word lists kept in the repo (+ generated index.json)
tools/build_index.py  regenerates data/index.json
```
