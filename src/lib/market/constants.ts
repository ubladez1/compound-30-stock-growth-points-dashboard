import type { BoardId, PeriodDef, PeriodId } from "./types";

export const THRESHOLD = 0.3;
export const SEC_YEAR = 365.25 * 24 * 3600;
export const TOP_N = 30;

export const PERIODS: PeriodDef[] = [
  { id: "y1", label: "1 Year", shortLabel: "1Y", years: 1, minYears: 0.85, points: 0.01 },
  { id: "y3", label: "3 Year", shortLabel: "3Y", years: 3, minYears: 2.7, points: 0.03 },
  { id: "y5", label: "5 Year", shortLabel: "5Y", years: 5, minYears: 4.5, points: 0.05 },
  { id: "y10", label: "10 Year", shortLabel: "10Y", years: 10, minYears: 9, points: 0.1 },
  { id: "all", label: "All Time", shortLabel: "All", years: null, minYears: 10, points: 0.15 },
];

export const BOARD_ORDER: BoardId[] = ["y1", "y3", "y5", "y10", "all", "points"];

export const BOARD_LABEL: Record<BoardId, string> = {
  y1: "1 Year",
  y3: "3 Year",
  y5: "5 Year",
  y10: "10 Year",
  all: "All Time",
  points: "Scoreboard",
};

export const MAX_POINTS = PERIODS.reduce((sum, p) => sum + p.points, 0);

export const MIN_REFRESH_MS = 15 * 60 * 1000;

export const SEASONED_YEARS = 3;

export const BENCHMARK = {
  symbol: "SPY",
  yahoo: "SPY",
  name: "S&P 500",
} as const;

export function isPeriodId(id: string): id is PeriodId {
  return PERIODS.some((p) => p.id === id);
}
