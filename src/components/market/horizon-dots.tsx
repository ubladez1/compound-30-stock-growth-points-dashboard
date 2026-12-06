import { PERIODS } from "@/lib/market/constants";
import type { StockRow } from "@/lib/market/types";
import { cn } from "@/lib/utils";

/** One label per horizon, green when that horizon clears the 30% bar. */
export function HorizonDots({ stock }: { stock: StockRow }) {
  return (
    <div className="flex gap-1">
      {PERIODS.map((p) => {
        const on = Boolean(stock[p.id]?.qualifies);
        return (
          <span
            key={p.id}
            className={cn("text-xs tabular-nums tracking-wide", on ? "text-up" : "text-subtle")}
          >
            {p.shortLabel}
          </span>
        );
      })}
    </div>
  );
}
