import type { PriceSeries } from "./types";

const UA = {
  "User-Agent": "Mozilla/5.0 (compatible; Compound30/1.0)",
  Accept: "application/json",
};

const BATCH = 15;
const CONCURRENCY = 6;

type SparkPayload = Record<
  string,
  {
    timestamp?: number[];
    close?: Array<number | null>;
    symbol?: string;
  }
>;

async function getJson(url: string, timeoutMs = 20000): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: UA, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function toSeries(payload: SparkPayload[string]): PriceSeries | null {
  const ts = payload.timestamp ?? [];
  const close = payload.close ?? [];
  const series: PriceSeries = [];
  const n = Math.min(ts.length, close.length);
  for (let i = 0; i < n; i += 1) {
    const p = close[i];
    if (p == null || p <= 0) continue;
    series.push({ t: ts[i], p });
  }
  return series.length >= 3 ? series : null;
}

async function spark(symbols: string[]): Promise<SparkPayload> {
  const url =
    "https://query1.finance.yahoo.com/v8/finance/spark?symbols=" +
    encodeURIComponent(symbols.join(",")) +
    "&range=max&interval=1mo";
  const data = (await getJson(url)) as SparkPayload;
  return data && typeof data === "object" ? data : {};
}

async function sparkBatch(symbols: string[]): Promise<SparkPayload> {
  try {
    return await spark(symbols);
  } catch {
    const out: SparkPayload = {};
    for (const symbol of symbols) {
      try {
        Object.assign(out, await spark([symbol]));
      } catch {
        // skip
      }
    }
    return out;
  }
}

async function mapPool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i;
      i += 1;
      results[idx] = await fn(items[idx]);
    }
  }
  const n = Math.min(limit, items.length);
  await Promise.all(Array.from({ length: n }, () => worker()));
  return results;
}

export async function fetchPriceSeries(
  yahoos: string[],
): Promise<{ series: Map<string, PriceSeries>; failed: string[] }> {
  const batches: string[][] = [];
  for (let i = 0; i < yahoos.length; i += BATCH) {
    batches.push(yahoos.slice(i, i + BATCH));
  }
  const series = new Map<string, PriceSeries>();
  const failed: string[] = [];

  await mapPool(batches, CONCURRENCY, async (batch) => {
    const data = await sparkBatch(batch);
    for (const symbol of batch) {
      const row = data[symbol];
      const parsed = row ? toSeries(row) : null;
      if (parsed) series.set(symbol, parsed);
      else failed.push(symbol);
    }
  });

  return { series, failed };
}

export async function fetchSp500Text(): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch(
      "https://raw.githubusercontent.com/datasets/s-and-p-500-companies/master/data/constituents.csv",
      { headers: UA, signal: ctrl.signal },
    );
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
