// Refresh-path tests: fallback policy, daily-stale schedule, and a live Yahoo fetch.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  adoptLiveSnapshot,
  adoptRefreshError,
  LIVE_TOO_FEW,
  MIN_LIVE_PRICED,
} from "../src/lib/market/refresh-policy.ts";
import { isDailyStale, nyDayLabel, nextDailyRefreshMs } from "../src/lib/market/schedule.ts";

const board = (pricedCount, computedAt = "2026-12-04T21:10:00.000Z") => ({
  computedAt,
  universeSize: 500,
  pricedCount,
  failed: [],
  threshold: 0.3,
  periods: [],
  stocks: [],
  top: {},
  benchmark: null,
  source: "seed",
});

test("live snapshot is kept when enough names are priced", () => {
  const live = { ...board(400), source: "live", computedAt: "2026-12-06T20:00:00.000Z" };
  const out = adoptLiveSnapshot(live, board(300));
  assert.equal(out.source, "live");
  assert.equal(out.pricedCount, 400);
  assert.equal(out.error, undefined);
});

test("falls back to the last good board when live prices are too thin", () => {
  const fallback = board(500);
  const out = adoptLiveSnapshot({ ...board(MIN_LIVE_PRICED - 1), source: "live" }, fallback);
  assert.equal(out.source, "seed");
  assert.equal(out.pricedCount, 500);
  assert.equal(out.error, LIVE_TOO_FEW);
});

test("refresh exceptions keep the last good board and surface an error", () => {
  const fallback = board(500);
  const out = adoptRefreshError(fallback, new Error("HTTP 429"));
  assert.equal(out.pricedCount, 500);
  assert.equal(out.error, "HTTP 429");
  assert.equal(adoptRefreshError(fallback, "nope").error, "Refresh failed");
});

test("a snapshot from before the last 4:05pm ET cutoff is stale", () => {
  // Friday Dec 4, 2026 3:00pm ET: cutoff is Thursday 4:05pm, so a Thursday 3:00pm board is stale.
  const fridayAfternoon = Date.parse("2026-12-04T20:00:00.000Z"); // 3:00pm ET
  assert.equal(isDailyStale("2026-12-03T20:00:00.000Z", fridayAfternoon), true);
  // A Thursday 4:10pm board is still fresh Friday before the close.
  assert.equal(isDailyStale("2026-12-03T21:10:00.000Z", fridayAfternoon), false);
  // Saturday Dec 5 10am ET: cutoff is Friday 4:05pm, so a Friday 4:10pm snapshot is fresh.
  const saturdayMorning = Date.parse("2026-12-05T15:00:00.000Z");
  assert.equal(isDailyStale("2026-12-04T21:10:00.000Z", saturdayMorning), false);
  assert.equal(isDailyStale("2026-12-04T20:00:00.000Z", saturdayMorning), true);
});

test("nyDayLabel renders the snapshot day in America/New_York", () => {
  assert.equal(nyDayLabel("2026-12-04T21:10:00.000Z"), "Dec 4, 2026");
});

test("next daily refresh is at least 5 seconds out", () => {
  assert.ok(nextDailyRefreshMs(Date.now()) >= 5000);
});

test("Yahoo spark returns current monthly closes with no API key", async () => {
  const url =
    "https://query1.finance.yahoo.com/v8/finance/spark?symbols=SPY,AAPL,NVDA&range=max&interval=1mo";
  const res = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; Compound30/1.0)",
      Accept: "application/json",
    },
  });
  assert.equal(res.ok, true, `Yahoo HTTP ${res.status}`);
  const data = await res.json();
  const fridayClose = Date.parse("2026-12-04T21:00:00.000Z"); // 4:00pm ET Dec 4
  const weekAgo = fridayClose - 7 * 24 * 3600 * 1000;
  for (const symbol of ["SPY", "AAPL", "NVDA"]) {
    const row = data[symbol];
    assert.ok(row, `${symbol} missing from spark payload`);
    const ts = row.timestamp ?? [];
    const close = row.close ?? [];
    assert.ok(ts.length >= 3 && close.length >= 3, `${symbol} too short`);
    const lastT = ts[ts.length - 1] * 1000;
    const lastP = close[close.length - 1];
    assert.ok(lastP > 0, `${symbol} last price`);
    assert.ok(
      lastT >= weekAgo,
      `${symbol} last bar ${new Date(lastT).toISOString()} is older than a week`,
    );
    // On Sunday Dec 6, 2026 the latest regular close is Friday Dec 4.
    assert.ok(
      lastT >= fridayClose - 24 * 3600 * 1000,
      `${symbol} last bar ${new Date(lastT).toISOString()} is before Friday Dec 4, 2026`,
    );
  }
});
