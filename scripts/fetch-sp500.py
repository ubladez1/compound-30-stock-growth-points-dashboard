#!/usr/bin/env python3
"""Rebuild src/data/sp500.json ({symbol, name, sector}[]) from Wikipedia's S&P 500 list.

Falls back to the datasets/s-and-p-500-companies CSV on GitHub (the same file the
live refresh in src/lib/market/yahoo.ts reads). Standard library only.
"""
from __future__ import annotations

import csv
import html
import io
import json
import re
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src/data/sp500.json"
UA = {"User-Agent": "Mozilla/5.0 (compatible; Compound30/1.0)"}
WIKI = "https://en.wikipedia.org/wiki/List_of_S%26P_500_companies"
CSV = "https://raw.githubusercontent.com/datasets/s-and-p-500-companies/master/data/constituents.csv"


def get(url: str) -> str:
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        return r.read().decode("utf-8")


def text(cell: str) -> str:
    return html.unescape(re.sub(r"<[^>]+>", "", cell)).strip()


def from_wikipedia() -> list[dict]:
    page = get(WIKI)
    table = re.search(r'<table[^>]*id="constituents".*?</table>', page, re.S)
    if not table:
        raise ValueError("constituents table not found")
    rows = []
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", table.group(0), re.S)[1:]:
        cells = re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)
        if len(cells) < 3:
            continue
        rows.append({"symbol": text(cells[0]), "name": text(cells[1]), "sector": text(cells[2])})
    return rows


def from_csv() -> list[dict]:
    reader = csv.DictReader(io.StringIO(get(CSV)))
    return [{"symbol": r["Symbol"].strip(), "name": r["Security"].strip(), "sector": r["GICS Sector"].strip()} for r in reader]


def main() -> None:
    try:
        rows, src = from_wikipedia(), "Wikipedia"
        if len(rows) < 400:
            raise ValueError(f"only {len(rows)} rows parsed")
    except Exception as err:  # network/markup change: use the CSV mirror
        print(f"wikipedia failed ({err}); using CSV")
        rows, src = from_csv(), "datasets CSV"
    if len(rows) < 400:
        raise SystemExit(f"only {len(rows)} rows from {src}; refusing to overwrite")
    rows.sort(key=lambda r: r["symbol"])
    OUT.write_text(json.dumps(rows, indent=1) + "\n")
    print(f"wrote {OUT.relative_to(ROOT)}: {len(rows)} constituents from {src}")


if __name__ == "__main__":
    main()
