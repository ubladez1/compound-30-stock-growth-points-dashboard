export type PeriodId = "y1" | "y3" | "y5" | "y10" | "all";
export type BoardId = PeriodId | "points";
export type AssetKind = "equity" | "crypto";
export type AssetFilter = "all" | AssetKind | "watch";

export type PeriodDef = {
  id: PeriodId;
  label: string;
  shortLabel: string;
  years: number | null;
  minYears: number;
  points: number;
};

export type PeriodMetrics = {
  cagr: number;
  total: number;
  years: number;
  startPrice: number;
  points: number;
  qualifies: boolean;
  spyCagr: number | null;
  excess: number | null;
};

export type StockRow = {
  symbol: string;
  yahoo: string;
  name: string;
  sector: string;
  kind: AssetKind;
  price: number;
  yearsListed: number;
  firstTs: number;
  lastTs: number;
  maxDrawdown: number | null;
  y1: PeriodMetrics | null;
  y3: PeriodMetrics | null;
  y5: PeriodMetrics | null;
  y10: PeriodMetrics | null;
  all: PeriodMetrics | null;
  totalPoints: number;
};

export type Benchmark = {
  symbol: string;
  name: string;
  price: number;
  yearsListed: number;
  maxDrawdown: number | null;
  y1: PeriodMetrics | null;
  y3: PeriodMetrics | null;
  y5: PeriodMetrics | null;
  y10: PeriodMetrics | null;
  all: PeriodMetrics | null;
};

export type Snapshot = {
  computedAt: string;
  universeSize: number;
  pricedCount: number;
  failed: string[];
  threshold: number;
  periods: PeriodDef[];
  stocks: StockRow[];
  top: Record<BoardId, string[]>;
  benchmark: Benchmark | null;
  source: "cache" | "seed" | "live";
  error?: string;
};

export type PriceSeries = { t: number; p: number }[];

export type UniverseName = {
  symbol: string;
  yahoo: string;
  name: string;
  sector: string;
  kind: AssetKind;
};

export type SectorShare = {
  sector: string;
  count: number;
  share: number;
};

export type BasketVsSpy = {
  count: number;
  years: number;
  total: number;
  cagr: number;
  spyTotal: number | null;
  spyCagr: number | null;
  excessTotal: number | null;
  excessCagr: number | null;
  beat: boolean | null;
};
