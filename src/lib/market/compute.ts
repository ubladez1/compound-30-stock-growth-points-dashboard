import { BENCHMARK, PERIODS, SEC_YEAR, THRESHOLD, TOP_N } from "./constants";
import type {
  BasketVsSpy,
  Benchmark,
  BoardId,
  PeriodId,
  PeriodMetrics,
  PriceSeries,
  SectorShare,
  Snapshot,
  StockRow,
  UniverseName,
} from "./types";

export function cagr(start: number, end: number, years: number): number | null {
  if (start <= 0 || end <= 0 || years <= 0) return null;
  return (end / start) ** (1 / years) - 1;
}

function priceAtOrBefore(series: PriceSeries, target: number): { t: number; p: number } | null {
  if (series.length === 0 || series[0].t > target) return null;
  let chosen = series[0];
  for (const pt of series) {
    if (pt.t <= target) chosen = pt;
    else break;
  }
  return chosen;
}

function round(n: number, d: number): number {
  const m = 10 ** d;
  return Math.round(n * m) / m;
}

export function maxDrawdown(series: PriceSeries): number | null {
  if (series.length < 2) return null;
  let peak = series[0].p;
  let worst = 0;
  for (const pt of series) {
    if (pt.p > peak) peak = pt.p;
    const dd = 1 - pt.p / peak;
    if (dd > worst) worst = dd;
  }
  return round(worst, 4);
}

function spyCagrBetween(spy: PriceSeries, startT: number, endT: number, years: number): number | null {
  const start = priceAtOrBefore(spy, startT);
  const end = priceAtOrBefore(spy, endT);
  if (!start || !end) return null;
  return cagr(start.p, end.p, years);
}

function compactPeriod(p: PeriodMetrics | null): PeriodMetrics | null {
  if (!p) return null;
  return {
    cagr: round(p.cagr, 6),
    total: round(p.total, 6),
    years: round(p.years, 2),
    startPrice: round(p.startPrice, 4),
    points: p.points,
    qualifies: p.qualifies,
    spyCagr: p.spyCagr == null ? null : round(p.spyCagr, 6),
    excess: p.excess == null ? null : round(p.excess, 6),
  };
}

export function compactStock(stock: StockRow): StockRow {
  return {
    symbol: stock.symbol,
    yahoo: stock.yahoo,
    name: stock.name,
    sector: stock.sector,
    kind: stock.kind === "crypto" ? "crypto" : "equity",
    price: round(stock.price, 4),
    yearsListed: round(stock.yearsListed, 2),
    firstTs: stock.firstTs,
    lastTs: stock.lastTs,
    maxDrawdown: stock.maxDrawdown == null ? null : round(stock.maxDrawdown, 4),
    y1: compactPeriod(stock.y1),
    y3: compactPeriod(stock.y3),
    y5: compactPeriod(stock.y5),
    y10: compactPeriod(stock.y10),
    all: compactPeriod(stock.all),
    totalPoints: round(stock.totalPoints, 4),
  };
}

function compactBenchmark(row: Benchmark): Benchmark {
  return {
    symbol: row.symbol,
    name: row.name,
    price: round(row.price, 4),
    yearsListed: round(row.yearsListed, 2),
    maxDrawdown: row.maxDrawdown == null ? null : round(row.maxDrawdown, 4),
    y1: compactPeriod(row.y1),
    y3: compactPeriod(row.y3),
    y5: compactPeriod(row.y5),
    y10: compactPeriod(row.y10),
    all: compactPeriod(row.all),
  };
}

export function toClientSnapshot(snapshot: Snapshot): Snapshot {
  return {
    computedAt: snapshot.computedAt,
    universeSize: snapshot.universeSize,
    pricedCount: snapshot.pricedCount,
    failed: snapshot.failed,
    threshold: snapshot.threshold,
    periods: PERIODS,
    stocks: snapshot.stocks.map(compactStock),
    top: snapshot.top,
    benchmark: snapshot.benchmark ? compactBenchmark(snapshot.benchmark) : null,
    source: snapshot.source,
    error: snapshot.error,
  };
}

export function metricsFor(
  series: PriceSeries,
  spy: PriceSeries | null = null,
): Omit<StockRow, "symbol" | "yahoo" | "name" | "sector" | "kind"> | null {
  if (series.length < 3) return null;
  const last = series[series.length - 1];
  const first = series[0];
  const yearsListed = (last.t - first.t) / SEC_YEAR;
  const periods: Record<PeriodId, PeriodMetrics | null> = {
    y1: null,
    y3: null,
    y5: null,
    y10: null,
    all: null,
  };

  for (const per of PERIODS) {
    let startT: number;
    let startP: number;
    let years: number;
    if (per.years == null) {
      startT = first.t;
      startP = first.p;
      years = yearsListed;
    } else {
      const hit = priceAtOrBefore(series, last.t - Math.round(per.years * SEC_YEAR));
      if (!hit) {
        periods[per.id] = null;
        continue;
      }
      startT = hit.t;
      startP = hit.p;
      years = (last.t - startT) / SEC_YEAR;
    }
    if (years < per.minYears) {
      periods[per.id] = null;
      continue;
    }
    const g = cagr(startP, last.p, years);
    if (g == null) {
      periods[per.id] = null;
      continue;
    }
    const qualifies = g > THRESHOLD;
    const spyCagr = spy ? spyCagrBetween(spy, startT, last.t, years) : null;
    periods[per.id] = {
      cagr: g,
      total: last.p / startP - 1,
      years: round(years, 2),
      startPrice: startP,
      points: qualifies ? per.points : 0,
      qualifies,
      spyCagr,
      excess: spyCagr == null ? null : g - spyCagr,
    };
  }

  const totalPoints =
    Math.round(
      (PERIODS.reduce((sum, per) => sum + (periods[per.id]?.points ?? 0), 0) + 1e-12) * 10000,
    ) / 10000;

  return {
    price: round(last.p, 4),
    yearsListed: round(yearsListed, 2),
    firstTs: first.t,
    lastTs: last.t,
    maxDrawdown: maxDrawdown(series),
    ...periods,
    totalPoints,
  };
}

function cagrOf(stock: StockRow, id: PeriodId): number {
  return stock[id]?.cagr ?? Number.NEGATIVE_INFINITY;
}

export function benchmarkFrom(series: PriceSeries | undefined | null): Benchmark | null {
  if (!series) return null;
  const metrics = metricsFor(series);
  if (!metrics) return null;
  return {
    symbol: BENCHMARK.symbol,
    name: BENCHMARK.name,
    price: metrics.price,
    yearsListed: metrics.yearsListed,
    maxDrawdown: metrics.maxDrawdown,
    y1: metrics.y1,
    y3: metrics.y3,
    y5: metrics.y5,
    y10: metrics.y10,
    all: metrics.all,
  };
}

export function rankTop(stocks: StockRow[]): Snapshot["top"] {
  const top: Snapshot["top"] = {
    y1: [],
    y3: [],
    y5: [],
    y10: [],
    all: [],
    points: [],
  };

  for (const per of PERIODS) {
    top[per.id] = stocks
      .filter((s) => s[per.id] != null)
      .sort((a, b) => cagrOf(b, per.id) - cagrOf(a, per.id))
      .slice(0, TOP_N)
      .map((s) => s.symbol);
  }

  const byPoints = [...stocks].sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    for (const per of PERIODS) {
      const diff = cagrOf(b, per.id) - cagrOf(a, per.id);
      if (diff !== 0) return diff;
    }
    return a.symbol.localeCompare(b.symbol);
  });
  const withPoints = byPoints.filter((s) => s.totalPoints > 0);
  top.points = (withPoints.length >= TOP_N ? withPoints : byPoints)
    .slice(0, TOP_N)
    .map((s) => s.symbol);
  return top;
}

export function buildSnapshot(
  universe: UniverseName[],
  seriesByYahoo: Map<string, PriceSeries>,
  failed: string[],
  source: Snapshot["source"],
): Snapshot {
  const spy = seriesByYahoo.get(BENCHMARK.yahoo) ?? null;
  const stocks: StockRow[] = [];
  for (const name of universe) {
    const series = seriesByYahoo.get(name.yahoo);
    if (!series) continue;
    const metrics = metricsFor(series, spy);
    if (!metrics) continue;
    stocks.push({ ...name, ...metrics });
  }

  return {
    computedAt: new Date().toISOString(),
    universeSize: universe.length,
    pricedCount: stocks.length,
    failed: [...new Set(failed.filter((y) => y !== BENCHMARK.yahoo))].sort(),
    threshold: THRESHOLD,
    periods: PERIODS,
    stocks,
    top: rankTop(stocks),
    benchmark: benchmarkFrom(spy),
    source,
  };
}

export function indexStocks(stocks: StockRow[]): Map<string, StockRow> {
  return new Map(stocks.map((s) => [s.symbol, s]));
}

export function qualifierCount(stocks: StockRow[], id: PeriodId): number {
  return stocks.reduce((n, s) => n + (s[id]?.qualifies ? 1 : 0), 0);
}

export function sectorMix(rows: StockRow[]): SectorShare[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    counts.set(row.sector, (counts.get(row.sector) ?? 0) + 1);
  }
  const n = rows.length || 1;
  return [...counts.entries()]
    .map(([sector, count]) => ({ sector, count, share: count / n }))
    .sort((a, b) => b.count - a.count || a.sector.localeCompare(b.sector));
}

export function basketVsSpy(
  rows: StockRow[],
  board: BoardId,
  benchmark: Benchmark | null,
): BasketVsSpy | null {
  if (board === "points" || board === "all") return null;
  const spy = benchmark?.[board] ?? null;
  const samples: { total: number; years: number }[] = [];
  for (const row of rows) {
    const m = row[board];
    if (!m) continue;
    samples.push({ total: m.total, years: m.years });
  }
  if (samples.length < 5) return null;
  const n = samples.length;
  const total = samples.reduce((sum, x) => sum + x.total, 0) / n;
  const years = samples.reduce((sum, x) => sum + x.years, 0) / n;
  if (years <= 0 || total <= -1) return null;
  const grown = 1 + total;
  const cagr = grown ** (1 / years) - 1;
  const spyTotal = spy?.total ?? null;
  const spyCagr = spy?.cagr ?? null;
  const excessTotal = spyTotal == null ? null : total - spyTotal;
  const excessCagr = spyCagr == null ? null : cagr - spyCagr;
  return {
    count: n,
    years,
    total,
    cagr,
    spyTotal,
    spyCagr,
    excessTotal,
    excessCagr,
    beat: excessTotal == null ? null : excessTotal > 0,
  };
}
