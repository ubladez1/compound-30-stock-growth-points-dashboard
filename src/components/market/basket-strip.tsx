import { formatCumulative, formatPct, formatPp } from "@/lib/market/format";
import type { BasketVsSpy } from "@/lib/market/types";
import { cn } from "@/lib/utils";

type Mode = "cagr" | "cumulative";

export function BasketStrip({
  basket,
  mode,
  horizon,
}: {
  basket: BasketVsSpy;
  mode: Mode;
  horizon: string;
}) {
  const value = mode === "cumulative" ? formatCumulative(basket.total) : formatPct(basket.cagr);
  const spy = mode === "cumulative" ? formatCumulative(basket.spyTotal) : formatPct(basket.spyCagr);
  const spread = mode === "cumulative" ? formatPp(basket.excessTotal) : formatPp(basket.excessCagr);
  const beat = basket.beat;

  return (
    <div className="border-y border-border py-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <p className="text-xs text-subtle">This {basket.count}</p>
          <p
            className={cn(
              "mt-1 font-display text-3xl tabular-nums leading-none",
              beat ? "text-up" : beat === false ? "text-down" : "text-fg",
            )}
          >
            {value}
          </p>
        </div>
        <div>
          <p className="text-xs text-subtle">S&P</p>
          <p className="mt-1 font-display text-3xl tabular-nums leading-none">{spy}</p>
        </div>
        <div className="sm:text-right">
          <p className="text-xs text-subtle">{beat ? "Beat by" : beat === false ? "Trailed by" : "Spread"}</p>
          <p
            className={cn(
              "mt-1 font-display text-3xl tabular-nums leading-none",
              beat ? "text-up" : beat === false ? "text-down" : "text-fg",
            )}
          >
            {spread}
          </p>
        </div>
      </div>
      <p className="mt-3 text-xs text-subtle">
        Equal-weight these names, {horizon.toLowerCase()}. Not a rebalanced fund.
      </p>
    </div>
  );
}
