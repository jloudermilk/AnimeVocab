#!/usr/bin/env python3
"""Scan data/<show>/ folders and write data/index.json for the app's Library panel.

Layout:
  data/<slug>/ep01.txt ...           any *.txt with "ep" + digits in its name (a show/season
                                     prefix like Show_S1_ep01.txt is fine); number from
                                     "@episode N" or the name
  data/<slug>/season_common.txt      otherwise, any *.txt whose name contains "season" or "common"
  data/<slug>/show.json (optional)   {"name": "Display name"}

Run from anywhere:  python tools/build_index.py
"""
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"


def episode_number(text, name):
    for line in text.splitlines()[:20]:
        m = re.match(r"^﻿?@episode\s*[:=]?\s*(\d+)", line.strip(), re.I)
        if m:
            return int(m.group(1))
    base = re.sub(r"\.[^.]+$", "", name)
    m = re.search(r"(?:ep(?:isode)?|e)[\s_-]*(\d+)", base, re.I) or re.search(r"(\d+)", base)
    return int(m.group(1)) if m else None


def title_of(text):
    for line in text.splitlines()[:20]:
        m = re.match(r"^﻿?@title\s*[:=]?\s*(.*)$", line.strip(), re.I)
        if m:
            return m.group(1).strip()
    return ""


def word_count(text):
    n = 0
    for line in text.splitlines():
        s = line.strip().lstrip("﻿")
        if s and not s.startswith(("#", "//", "@")):
            n += 1
    return n


def build():
    shows = []
    problems = []
    for folder in sorted(p for p in DATA.iterdir() if p.is_dir()):
        slug = folder.name
        name = slug.replace("-", " ").replace("_", " ").title()
        meta = folder / "show.json"
        if meta.exists():
            try:
                name = json.loads(meta.read_text(encoding="utf-8-sig")).get("name") or name
            except Exception as e:  # noqa: BLE001
                problems.append(f"{slug}/show.json: {e}")
        season = None
        episodes = []
        for f in sorted(folder.glob("*.txt")):
            text = f.read_text(encoding="utf-8-sig")
            entry = {"file": f.name, "title": title_of(text), "words": word_count(text)}
            is_episode = episode_number(text, f.name) is not None and re.search(r"(?:^|[\s_-])(?:ep(?:isode)?)[\s_-]*\d+", f.name, re.I)
            if not is_episode and re.search(r"season|common", f.name, re.I):
                if season:
                    problems.append(f"{slug}: more than one season file ({season['file']}, {f.name})")
                season = entry
            else:
                n = episode_number(text, f.name)
                if n is None:
                    problems.append(f"{slug}/{f.name}: no episode number in header or file name, skipped")
                    continue
                if any(e["n"] == n for e in episodes):
                    problems.append(f"{slug}/{f.name}: episode {n} already defined, skipped")
                    continue
                entry["n"] = n
                episodes.append(entry)
        episodes.sort(key=lambda e: e["n"])
        if not season and not episodes:
            continue
        shows.append({"id": slug, "name": name, "season": season, "episodes": episodes})
    index = {
        "generated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "shows": shows,
    }
    (DATA / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return index, problems


if __name__ == "__main__":
    index, problems = build()
    for s in index["shows"]:
        eps = len(s["episodes"])
        sw = s["season"]["words"] if s["season"] else 0
        print(f"{s['id']}: {s['name']} - season {sw} words, {eps} episode file(s)")
    for p in problems:
        print("WARNING:", p, file=sys.stderr)
    print(f"wrote data/index.json ({len(index['shows'])} show(s))")
    sys.exit(1 if problems and "--strict" in sys.argv else 0)
