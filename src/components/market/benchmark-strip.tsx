import { formatCumulative, formatPct } from "@/lib/market/format";

export function SpyMark({
  cagr,
  total,
  mode = "cagr",
}: {
  cagr: number | null | undefined;
  total?: number | null | undefined;
  mode?: "cagr" | "cumulative";
}) {
  if (mode === "cumulative") {
    if (total == null) return null;
    return <span className="tabular-nums">S&P {formatCumulative(total)}</span>;
  }
  if (cagr == null) return null;
  return <span className="tabular-nums">S&P {formatPct(cagr)}</span>;
}
