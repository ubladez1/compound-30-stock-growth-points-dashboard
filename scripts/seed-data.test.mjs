// Sanity checks for the baked data the board renders before any live refresh.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => JSON.parse(readFileSync(new URL(`../src/data/${p}`, import.meta.url), "utf8"));
const seed = read("seed-snapshot.json");
const sp500 = read("sp500.json");

test("sp500.json lists ~500 constituents with symbol, name, sector", () => {
  assert.ok(sp500.length >= 490 && sp500.length <= 510, `got ${sp500.length}`);
  for (const row of sp500) {
    assert.ok(row.symbol && row.name && row.sector, JSON.stringify(row));
  }
});

test("seed snapshot has priced rows, five horizons and 30-name boards", () => {
  assert.ok(seed.pricedCount >= 400, `priced ${seed.pricedCount}`);
  assert.equal(seed.stocks.length, seed.pricedCount);
  assert.deepEqual(seed.periods.map((p) => p.id), ["y1", "y3", "y5", "y10", "all"]);
  for (const id of ["y1", "y3", "y5", "y10", "all", "points"]) {
    assert.ok(seed.top[id].length > 0 && seed.top[id].length <= 30, `${id}: ${seed.top[id].length}`);
  }
  assert.equal(seed.benchmark?.symbol, "SPY");
});

test("points follow the 30% rule and never exceed 0.34", () => {
  for (const s of seed.stocks) {
    let pts = 0;
    for (const p of seed.periods) {
      const m = s[p.id];
      if (!m) continue;
      assert.equal(m.qualifies, m.cagr > 0.3, `${s.symbol} ${p.id}`);
      assert.equal(m.points, m.qualifies ? p.points : 0, `${s.symbol} ${p.id}`);
      pts += m.points;
    }
    assert.ok(Math.abs(pts - s.totalPoints) < 1e-6, `${s.symbol} total`);
    assert.ok(s.totalPoints <= 0.34 + 1e-9);
  }
});

test("crypto rows are tagged", () => {
  for (const sym of ["BTC", "ETH", "LTC"]) {
    const row = seed.stocks.find((s) => s.symbol === sym);
    assert.ok(row, `${sym} missing`);
    assert.equal(row.kind, "crypto");
  }
});

test("every seeded symbol comes from sp500.json or the EXTRAS list", () => {
  const universe = readFileSync(new URL("../src/lib/market/universe.ts", import.meta.url), "utf8");
  const extras = new Set([...universe.matchAll(/extra\("([A-Z.]+)"/g)].map((m) => m[1]));
  const known = new Set([...sp500.map((r) => r.symbol), ...extras]);
  const unknown = [...seed.stocks.map((s) => s.symbol), ...seed.failed].filter((s) => !known.has(s));
  assert.deepEqual(unknown, []);
  assert.equal(seed.universeSize, seed.pricedCount + seed.failed.length);
});
