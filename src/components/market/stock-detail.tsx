import { Star } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PERIODS, THRESHOLD } from "@/lib/market/constants";
import {
  formatCumulative,
  formatDrawdown,
  formatPct,
  formatPoints,
  formatPrice,
  formatStake,
  formatYears,
} from "@/lib/market/format";
import type { StockRow } from "@/lib/market/types";
import { cn } from "@/lib/utils";
import { HorizonDots } from "./horizon-dots";

type Props = {
  stock: StockRow | null;
  watched: boolean;
  onToggleWatch: (symbol: string) => void;
  onOpenChange: (open: boolean) => void;
};

export function StockDetail({ stock, watched, onToggleWatch, onOpenChange }: Props) {
  return (
    <Dialog open={Boolean(stock)} onOpenChange={onOpenChange}>
      <DialogContent>
        {stock ? (
          <DetailBody stock={stock} watched={watched} onToggleWatch={onToggleWatch} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function DetailBody({
  stock,
  watched,
  onToggleWatch,
}: {
  stock: StockRow;
  watched: boolean;
  onToggleWatch: (symbol: string) => void;
}) {
  const crypto = stock.kind === "crypto";
  const all = stock.all;

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex flex-wrap items-baseline gap-3">
          <span>{stock.symbol}</span>
          <span className="font-sans text-base font-medium text-muted">{stock.name}</span>
        </DialogTitle>
        <DialogDescription>
          {crypto ? "Crypto" : stock.sector} · {formatYears(stock.yearsListed)} ·{" "}
          {formatPrice(stock.price)}
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-wrap items-end justify-between gap-4 border-y border-border py-4">
        <div>
          <p className="text-xs text-subtle">Score</p>
          <p className="mt-1 font-display text-3xl tabular-nums leading-none">
            {formatPoints(stock.totalPoints)}
          </p>
        </div>
        <div>
          <p className="text-xs text-subtle">$1 became</p>
          <p className="mt-1 font-display text-3xl tabular-nums leading-none">
            {all ? formatStake(all.total) : "—"}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-subtle">Drawdown</p>
          <p className="mt-1 font-display text-3xl tabular-nums leading-none text-down">
            {formatDrawdown(stock.maxDrawdown)}
          </p>
        </div>
        <HorizonDots stock={stock} />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-md text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wider text-subtle">
              <th className="py-2 font-medium">Horizon</th>
              <th className="py-2 font-medium">CAGR</th>
              <th className="py-2 font-medium">vs S&P</th>
              <th className="py-2 font-medium">Cumulative</th>
              <th className="py-2 font-medium">Pts</th>
            </tr>
          </thead>
          <tbody>
            {PERIODS.map((p) => {
              const m = stock[p.id];
              return (
                <tr key={p.id} className="border-t border-border">
                  <td className="py-2.5">{p.label}</td>
                  <td
                    className={cn(
                      "py-2.5 tabular-nums",
                      !m
                        ? "text-subtle"
                        : m.cagr > THRESHOLD
                          ? "text-up"
                          : m.cagr < 0
                            ? "text-down"
                            : "text-fg",
                    )}
                  >
                    {m ? formatPct(m.cagr) : "—"}
                  </td>
                  <td
                    className={cn(
                      "py-2.5 tabular-nums",
                      !m || m.excess == null
                        ? "text-subtle"
                        : m.excess >= 0
                          ? "text-up"
                          : "text-down",
                    )}
                  >
                    {m ? formatPct(m.excess) : "—"}
                  </td>
                  <td className="py-2.5 tabular-nums text-muted">
                    {m ? (
                      <span className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2">
                        <span>{formatCumulative(m.total)}</span>
                        <span className="text-xs text-subtle">$1→{formatStake(m.total)}</span>
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td
                    className={cn("py-2.5 tabular-nums", m?.qualifies ? "text-fg" : "text-subtle")}
                  >
                    {m ? formatPoints(m.points) : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <a
          href={`https://finance.yahoo.com/quote/${encodeURIComponent(stock.yahoo)}`}
          target="_blank"
          rel="noreferrer"
          className="text-sm text-muted underline-offset-4 transition-colors duration-[var(--motion-quick)] hover:text-fg hover:underline"
        >
          History
        </a>
        <button
          type="button"
          aria-pressed={watched}
          onClick={() => onToggleWatch(stock.symbol)}
          className="inline-flex h-11 items-center gap-2 rounded-md px-3 text-sm text-muted transition-colors duration-[var(--motion-quick)] hover:bg-surface-2 hover:text-fg"
        >
          <Star className={cn("size-4", watched ? "fill-accent text-accent" : "")} />
          {watched ? "Watching" : "Watch"}
        </button>
      </div>
    </>
  );
}
