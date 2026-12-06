#!/usr/bin/env python3
"""Patch seed-snapshot.json with SPY excess, leader drawdowns, and Litecoin."""

from __future__ import annotations

import json
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src/data/seed-snapshot.json"

UA = {
    "User-Agent": "Mozilla/5.0 (compatible; Compound30/1.0; +https://grok.com)",
    "Accept": "application/json",
}
SEC_YEAR = 365.25 * 24 * 3600
THRESHOLD = 0.30
PERIODS = [
    {"id": "y1", "label": "1 Year", "years": 1.0, "minYears": 0.85, "points": 0.01},
    {"id": "y3", "label": "3 Year", "years": 3.0, "minYears": 2.70, "points": 0.03},
    {"id": "y5", "label": "5 Year", "years": 5.0, "minYears": 4.50, "points": 0.05},
    {"id": "y10", "label": "10 Year", "years": 10.0, "minYears": 9.00, "points": 0.10},
    {"id": "all", "label": "All Time", "years": None, "minYears": 10.0, "points": 0.15},
]


def http_json(url: str, timeout: int = 25):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.load(resp)


def spark_batch(yahoos: list[str]) -> dict:
    url = (
        "https://query1.finance.yahoo.com/v8/finance/spark"
        f"?symbols={','.join(yahoos)}&range=max&interval=1mo"
    )
    try:
        return http_json(url)
    except Exception:
        out = {}
        for y in yahoos:
            try:
                time.sleep(0.05)
                out.update(
                    http_json(
                        "https://query1.finance.yahoo.com/v8/finance/spark"
                        f"?symbols={y}&range=max&interval=1mo"
                    )
                )
            except Exception:
                continue
        return out


def clean_series(ts, close):
    return [(int(t), float(p)) for t, p in zip(ts, close) if p is not None and p > 0]


def price_at_or_before(pairs, target: int):
    if not pairs or pairs[0][0] > target:
        return None
    chosen = pairs[0]
    for item in pairs:
        if item[0] <= target:
            chosen = item
        else:
            break
    return chosen


def cagr(start: float, end: float, years: float):
    if start <= 0 or end <= 0 or years <= 0:
        return None
    return (end / start) ** (1.0 / years) - 1.0


def max_drawdown(pairs):
    if len(pairs) < 2:
        return None
    peak = pairs[0][1]
    worst = 0.0
    for _, p in pairs:
        if p > peak:
            peak = p
        dd = 1.0 - p / peak
        if dd > worst:
            worst = dd
    return round(worst, 4)


def spy_cagr(spy, start_t, end_t, years):
    a = price_at_or_before(spy, start_t)
    b = price_at_or_before(spy, end_t)
    if not a or not b:
        return None
    return cagr(a[1], b[1], years)


def metrics_for(pairs, spy=None):
    if len(pairs) < 3:
        return None
    t_end, p_end = pairs[-1]
    t0, p0 = pairs[0]
    years_listed = (t_end - t0) / SEC_YEAR
    out = {
        "price": round(p_end, 4),
        "yearsListed": round(years_listed, 2),
        "firstTs": t0,
        "lastTs": t_end,
        "maxDrawdown": max_drawdown(pairs),
    }
    for per in PERIODS:
        if per["years"] is None:
            t_start, p_start = t0, p0
            years = years_listed
        else:
            hit = price_at_or_before(pairs, t_end - int(per["years"] * SEC_YEAR))
            if hit is None:
                out[per["id"]] = None
                continue
            t_start, p_start = hit
            years = (t_end - t_start) / SEC_YEAR
        if years < per["minYears"]:
            out[per["id"]] = None
            continue
        g = cagr(p_start, p_end, years)
        if g is None:
            out[per["id"]] = None
            continue
        sc = spy_cagr(spy, t_start, t_end, years) if spy else None
        pts = per["points"] if g > THRESHOLD else 0.0
        out[per["id"]] = {
            "cagr": g,
            "total": p_end / p_start - 1.0,
            "years": round(years, 2),
            "startPrice": p_start,
            "points": pts,
            "qualifies": g > THRESHOLD,
            "spyCagr": sc,
            "excess": None if sc is None else g - sc,
        }
    out["totalPoints"] = round(sum((out[p["id"]] or {}).get("points", 0.0) for p in PERIODS) + 1e-12, 4)
    return out


def series_from(payload: dict, yahoo: str):
    row = payload.get(yahoo) or {}
    return clean_series(row.get("timestamp") or [], row.get("close") or [])


def cagr_of(stock, pid):
    m = stock.get(pid)
    return m["cagr"] if m else float("-inf")


def rank_top(stocks, top_n: int = 30):
    top = {}
    for per in PERIODS:
        pid = per["id"]
        top[pid] = [s["symbol"] for s in sorted((s for s in stocks if s.get(pid)), key=lambda s: -cagr_of(s, pid))[:top_n]]
    by_points = sorted(stocks, key=lambda s: (-s["totalPoints"], *(-cagr_of(s, p["id"]) for p in PERIODS), s["symbol"]))
    with_points = [s for s in by_points if s["totalPoints"] > 0]
    top["points"] = [s["symbol"] for s in (with_points if len(with_points) >= top_n else by_points)[:top_n]]
    return top


def main() -> None:
    """Re-derive vs-SPY excess and max drawdown for every row in the existing seed,
    add Litecoin if it is missing, and rebuild the boards + SPY benchmark.

    scripts/fetch-seed-snapshot.py already produces all of this from scratch; this
    script is the lighter "patch an existing seed" path Grok used in the sandbox.
    """
    seed = json.loads(OUT.read_text())
    stocks = seed["stocks"]
    if not any(s["symbol"] == "LTC" for s in stocks):
        stocks.append({"symbol": "LTC", "yahoo": "LTC-USD", "name": "Litecoin", "sector": "Digital Assets", "kind": "crypto"})
    yahoos = sorted({s["yahoo"] for s in stocks} | {"SPY"})
    batches = [yahoos[i : i + 15] for i in range(0, len(yahoos), 15)]
    payload: dict = {}
    with ThreadPoolExecutor(max_workers=5) as ex:
        for fut in as_completed([ex.submit(spark_batch, b) for b in batches]):
            payload.update(fut.result() or {})
    spy = series_from(payload, "SPY")
    if not spy:
        raise SystemExit("SPY history unavailable; seed left unchanged")
    kept = []
    for s in stocks:
        pairs = series_from(payload, s["yahoo"])
        m = metrics_for(pairs, spy) if pairs else None
        if m:
            kept.append({k: s[k] for k in ("symbol", "yahoo", "name", "sector") if k in s} | {"kind": s.get("kind", "equity")} | m)
        elif "price" in s:
            kept.append(s)
    bm = metrics_for(spy)
    seed["stocks"] = kept
    seed["pricedCount"] = len(kept)
    seed["top"] = rank_top(kept)
    seed["benchmark"] = {"symbol": "SPY", "name": "S&P 500", "price": bm["price"], "yearsListed": bm["yearsListed"],
                         "maxDrawdown": bm["maxDrawdown"], **{p["id"]: bm[p["id"]] for p in PERIODS}}
    seed["computedAt"] = time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime())
    OUT.write_text(json.dumps(seed, separators=(",", ":")) + "\n")
    print(f"enriched {len(kept)} rows")


if __name__ == "__main__":
    main()
