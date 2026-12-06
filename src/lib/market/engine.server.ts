import seedJson from "@/data/seed-snapshot.json";
import { BENCHMARK, MIN_REFRESH_MS } from "./constants";
import { buildSnapshot, toClientSnapshot } from "./compute";
import type { Snapshot } from "./types";
import { mergeUniverse, parseConstituentsCsv } from "./universe";
import { fetchPriceSeries, fetchSp500Text } from "./yahoo";
import { adoptLiveSnapshot, adoptRefreshError } from "./refresh-policy";

const seed: Snapshot = toClientSnapshot({
  ...(seedJson as Omit<Snapshot, "source">),
  benchmark: (seedJson as { benchmark?: Snapshot["benchmark"] }).benchmark ?? null,
  source: "seed",
});

let memory: { snapshot: Snapshot; at: number } | null = null;
let lastRefreshAt = 0;
let inFlight: Promise<Snapshot> | null = null;

function pickFresh(a: Snapshot | null, b: Snapshot): Snapshot {
  if (!a) return b;
  const at = Date.parse(a.computedAt);
  const bt = Date.parse(b.computedAt);
  if (Number.isFinite(at) && Number.isFinite(bt) && at >= bt) return a;
  return b;
}

export async function getSnapshot() {
  return pickFresh(memory?.snapshot ?? null, seed);
}

async function computeLive(): Promise<Snapshot> {
  const csv = await fetchSp500Text();
  const liveSp = csv ? parseConstituentsCsv(csv) : null;
  const universe = mergeUniverse(liveSp);
  const yahoos = [...new Set([...universe.map((u) => u.yahoo), BENCHMARK.yahoo])];
  const { series, failed } = await fetchPriceSeries(yahoos);
  const snapshot = adoptLiveSnapshot(
    buildSnapshot(universe, series, failed, "live"),
    pickFresh(memory?.snapshot ?? null, seed),
  );
  if (snapshot.error) return snapshot;
  memory = { snapshot, at: Date.now() };
  lastRefreshAt = Date.now();
  return snapshot;
}

export async function refreshSnapshot() {
  if (inFlight) return inFlight;
  if (Date.now() - lastRefreshAt < MIN_REFRESH_MS && memory) {
    return memory.snapshot;
  }
  inFlight = computeLive().finally(() => {
    inFlight = null;
  });
  try {
    return await inFlight;
  } catch (err) {
    return adoptRefreshError(pickFresh(memory?.snapshot ?? null, seed), err);
  }
}
