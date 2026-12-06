#!/usr/bin/env python3
"""Rebuild src/data/seed-snapshot.json from Yahoo spark monthly closes."""

from __future__ import annotations

import json
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SP500 = json.loads((ROOT / "src/data/sp500.json").read_text())
OUT = ROOT / "src/data/seed-snapshot.json"

EXTRAS = [
    ("APP", "AppLovin", "Information Technology"),
    ("ARM", "Arm Holdings", "Information Technology"),
    ("HOOD", "Robinhood Markets", "Financials"),
    ("COIN", "Coinbase Global", "Financials"),
    ("MSTR", "Strategy", "Information Technology"),
    ("CRWD", "CrowdStrike", "Information Technology"),
    ("NET", "Cloudflare", "Information Technology"),
    ("DDOG", "Datadog", "Information Technology"),
    ("SNOW", "Snowflake", "Information Technology"),
    ("TEAM", "Atlassian", "Information Technology"),
    ("DASH", "DoorDash", "Consumer Discretionary"),
    ("RBLX", "Roblox", "Communication Services"),
    ("SHOP", "Shopify", "Information Technology"),
    ("MELI", "MercadoLibre", "Consumer Discretionary"),
    ("SE", "Sea Limited", "Consumer Discretionary"),
    ("NU", "Nu Holdings", "Financials"),
    ("GRAB", "Grab Holdings", "Industrials"),
    ("TSM", "Taiwan Semiconductor", "Information Technology"),
    ("ASML", "ASML Holding", "Information Technology"),
    ("NVO", "Novo Nordisk", "Health Care"),
    ("SAP", "SAP", "Information Technology"),
    ("BABA", "Alibaba", "Consumer Discretionary"),
    ("PDD", "PDD Holdings", "Consumer Discretionary"),
    ("JD", "JD.com", "Consumer Discretionary"),
    ("IONQ", "IonQ", "Information Technology"),
    ("RKLB", "Rocket Lab", "Industrials"),
    ("ASTS", "AST SpaceMobile", "Communication Services"),
    ("JOBY", "Joby Aviation", "Industrials"),
    ("SOFI", "SoFi Technologies", "Financials"),
    ("AFRM", "Affirm Holdings", "Financials"),
    ("UPST", "Upstart Holdings", "Financials"),
    ("HIMS", "Hims & Hers Health", "Health Care"),
    ("DUOL", "Duolingo", "Consumer Discretionary"),
    ("CELH", "Celsius Holdings", "Consumer Staples"),
    ("VRT", "Vertiv Holdings", "Industrials"),
    ("AXON", "Axon Enterprise", "Industrials"),
    ("FIX", "Comfort Systems USA", "Industrials"),
    ("STRL", "Sterling Infrastructure", "Industrials"),
    ("EME", "EMCOR Group", "Industrials"),
    ("WING", "Wingstop", "Consumer Discretionary"),
    ("CEG", "Constellation Energy", "Utilities"),
    ("GEV", "GE Vernova", "Industrials"),
    ("FSLR", "First Solar", "Information Technology"),
    ("ENPH", "Enphase Energy", "Information Technology"),
    ("RIVN", "Rivian Automotive", "Consumer Discretionary"),
    ("LCID", "Lucid Group", "Consumer Discretionary"),
    ("NIO", "NIO", "Consumer Discretionary"),
    ("U", "Unity Software", "Information Technology"),
    ("PATH", "UiPath", "Information Technology"),
    ("ZS", "Zscaler", "Information Technology"),
    ("OKTA", "Okta", "Information Technology"),
    ("MDB", "MongoDB", "Information Technology"),
    ("CFLT", "Confluent", "Information Technology"),
    ("TOST", "Toast", "Financials"),
    ("ONON", "On Holding", "Consumer Discretionary"),
    ("BE", "Bloom Energy", "Industrials"),
    ("SMR", "NuScale Power", "Industrials"),
    ("OKLO", "Oklo", "Utilities"),
    ("VST", "Vistra", "Utilities"),
    ("ALAB", "Astera Labs", "Information Technology"),
    ("AVAV", "AeroVironment", "Industrials"),
    ("KTOS", "Kratos Defense", "Industrials"),
    ("NBIS", "Nebius Group", "Information Technology"),
    ("IREN", "IREN", "Information Technology"),
    ("CLS", "Celestica", "Information Technology"),
    ("CRWV", "CoreWeave", "Information Technology"),
    ("CRDO", "Credo Technology", "Information Technology"),
    ("PLTR", "Palantir Technologies", "Information Technology"),
    ("SMCI", "Super Micro Computer", "Information Technology"),
    ("UBER", "Uber Technologies", "Industrials"),
    ("ABNB", "Airbnb", "Consumer Discretionary"),
    ("XYZ", "Block", "Financials"),
    ("DKNG", "DraftKings", "Consumer Discretionary"),
    ("CVNA", "Carvana", "Consumer Discretionary"),
    ("TTD", "The Trade Desk", "Communication Services"),
    ("BROS", "Dutch Bros", "Consumer Discretionary"),
    ("CAVA", "CAVA Group", "Consumer Discretionary"),
    ("CRS", "Carpenter Technology", "Materials"),
    ("FOUR", "Shift4 Payments", "Financials"),
    ("FTAI", "FTAI Aviation", "Industrials"),
    ("GTLB", "GitLab", "Information Technology"),
    ("MOD", "Modine Manufacturing", "Industrials"),
    ("MP", "MP Materials", "Materials"),
    ("OSCR", "Oscar Health", "Health Care"),
    ("POWL", "Powell Industries", "Industrials"),
    ("ROKU", "Roku", "Communication Services"),
    ("S", "SentinelOne", "Information Technology"),
    ("TEM", "Tempus AI", "Health Care"),
    ("TPC", "Tutor Perini", "Industrials"),
    ("TLN", "Talen Energy", "Utilities"),
    ("BTC", "Bitcoin", "Digital Assets"),
    ("ETH", "Ethereum", "Digital Assets"),
    ("LTC", "Litecoin", "Digital Assets"),
]
CRYPTO_SYMS = {"BTC", "ETH", "LTC"}

UA = {
    "User-Agent": "Mozilla/5.0 (compatible; Compound30/1.0)",
    "Accept": "application/json",
}
SPARK = "https://query1.finance.yahoo.com/v8/finance/spark"
BENCHMARK = {"symbol": "SPY", "yahoo": "SPY", "name": "S&P 500"}
BATCH = 15
WORKERS = 5
SEC_YEAR = 365.25 * 24 * 3600
THRESHOLD = 0.30
TOP_N = 30
# Must match src/lib/market/constants.ts
PERIODS = [
    {"id": "y1", "label": "1 Year", "shortLabel": "1Y", "years": 1.0, "minYears": 0.85, "points": 0.01},
    {"id": "y3", "label": "3 Year", "shortLabel": "3Y", "years": 3.0, "minYears": 2.70, "points": 0.03},
    {"id": "y5", "label": "5 Year", "shortLabel": "5Y", "years": 5.0, "minYears": 4.50, "points": 0.05},
    {"id": "y10", "label": "10 Year", "shortLabel": "10Y", "years": 10.0, "minYears": 9.00, "points": 0.10},
    {"id": "all", "label": "All Time", "shortLabel": "All", "years": None, "minYears": 10.0, "points": 0.15},
]


def yahoo_symbol(sym: str) -> str:
    special = {"BTC": "BTC-USD", "ETH": "ETH-USD", "LTC": "LTC-USD"}
    return special.get(sym, sym.replace(".", "-"))


def http_json(url: str, timeout: int = 25):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.load(resp)


def spark(yahoos: list[str]) -> dict:
    url = f"{SPARK}?symbols={','.join(yahoos)}&range=max&interval=1mo"
    try:
        return http_json(url)
    except (urllib.error.URLError, TimeoutError, ValueError):
        out: dict = {}
        for y in yahoos:
            try:
                time.sleep(0.05)
                out.update(http_json(f"{SPARK}?symbols={y}&range=max&interval=1mo", timeout=20))
            except (urllib.error.URLError, TimeoutError, ValueError):
                continue
        return out


def clean_series(ts, close):
    return [(int(t), float(p)) for t, p in zip(ts or [], close or []) if p is not None and p > 0]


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
        peak = max(peak, p)
        worst = max(worst, 1.0 - p / peak)
    return round(worst, 4)


def metrics_for(pairs, spy=None):
    """Same math as metricsFor() in src/lib/market/compute.ts."""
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
    total_points = 0.0
    for per in PERIODS:
        if per["years"] is None:
            t_start, p_start, years = t0, p0, years_listed
        else:
            hit = price_at_or_before(pairs, t_end - round(per["years"] * SEC_YEAR))
            if hit is None:
                out[per["id"]] = None
                continue
            t_start, p_start = hit
            years = (t_end - t_start) / SEC_YEAR
        g = cagr(p_start, p_end, years) if years >= per["minYears"] else None
        if g is None:
            out[per["id"]] = None
            continue
        sc = None
        if spy:
            a, b = price_at_or_before(spy, t_start), price_at_or_before(spy, t_end)
            sc = cagr(a[1], b[1], years) if a and b else None
        qualifies = g > THRESHOLD
        pts = per["points"] if qualifies else 0.0
        total_points += pts
        out[per["id"]] = {
            "cagr": round(g, 6),
            "total": round(p_end / p_start - 1.0, 6),
            "years": round(years, 2),
            "startPrice": round(p_start, 4),
            "points": pts,
            "qualifies": qualifies,
            "spyCagr": None if sc is None else round(sc, 6),
            "excess": None if sc is None else round(g - sc, 6),
        }
    out["totalPoints"] = round(total_points + 1e-12, 4)
    return out


def build_universe():
    by: dict[str, dict] = {}
    for r in SP500:
        by[r["symbol"]] = {**r, "yahoo": yahoo_symbol(r["symbol"]), "kind": "equity"}
    for sym, name, sector in EXTRAS:
        if sym in by:
            continue
        by[sym] = {
            "symbol": sym,
            "name": name,
            "sector": sector,
            "yahoo": yahoo_symbol(sym),
            "kind": "crypto" if sym in CRYPTO_SYMS else "equity",
        }
    return list(by.values())


def cagr_of(stock, pid):
    m = stock.get(pid)
    return m["cagr"] if m else float("-inf")


def rank_top(stocks):
    top = {}
    for per in PERIODS:
        pid = per["id"]
        top[pid] = [s["symbol"] for s in sorted((s for s in stocks if s.get(pid)), key=lambda s: -cagr_of(s, pid))[:TOP_N]]

    def points_key(s):
        return (-s["totalPoints"], *(-cagr_of(s, p["id"]) for p in PERIODS), s["symbol"])

    by_points = sorted(stocks, key=points_key)
    with_points = [s for s in by_points if s["totalPoints"] > 0]
    top["points"] = [s["symbol"] for s in (with_points if len(with_points) >= TOP_N else by_points)[:TOP_N]]
    return top


def main() -> None:
    universe = build_universe()
    yahoos = sorted({u["yahoo"] for u in universe} | {BENCHMARK["yahoo"]})
    batches = [yahoos[i : i + BATCH] for i in range(0, len(yahoos), BATCH)]
    raw: dict[str, list] = {}
    with ThreadPoolExecutor(max_workers=WORKERS) as ex:
        futs = {ex.submit(spark, b): b for b in batches}
        for fut in as_completed(futs):
            data = fut.result() or {}
            for y in futs[fut]:
                row = data.get(y) or {}
                pairs = clean_series(row.get("timestamp"), row.get("close"))
                if len(pairs) >= 3:
                    raw[y] = pairs
    spy = raw.get(BENCHMARK["yahoo"])
    stocks, failed = [], []
    for meta in universe:
        pairs = raw.get(meta["yahoo"])
        m = metrics_for(pairs, spy) if pairs else None
        if not m:
            failed.append(meta["yahoo"])
            continue
        stocks.append({
            "symbol": meta["symbol"],
            "yahoo": meta["yahoo"],
            "name": meta["name"],
            "sector": meta["sector"],
            "kind": meta.get("kind", "equity"),
            **m,
        })
    bench = None
    if spy:
        bm = metrics_for(spy)
        bench = {"symbol": BENCHMARK["symbol"], "name": BENCHMARK["name"], "price": bm["price"],
                 "yearsListed": bm["yearsListed"], "maxDrawdown": bm["maxDrawdown"],
                 **{p["id"]: bm[p["id"]] for p in PERIODS}}
    snapshot = {
        "computedAt": time.strftime("%Y-%m-%dT%H:%M:%S.000Z", time.gmtime()),
        "universeSize": len(universe),
        "pricedCount": len(stocks),
        "failed": sorted(set(failed)),
        "threshold": THRESHOLD,
        "periods": PERIODS,
        "stocks": stocks,
        "top": rank_top(stocks),
        "benchmark": bench,
    }
    OUT.write_text(json.dumps(snapshot, separators=(",", ":")) + "\n")
    print(f"wrote {OUT.relative_to(ROOT)}: {len(stocks)}/{len(universe)} priced, {len(failed)} failed, SPY={'yes' if bench else 'no'}")


if __name__ == "__main__":
    main()
