import { useEffect, useMemo, useState } from "react";
import { Download, LoaderCircle, RefreshCw, Search, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adsenseIsBakedIn } from "@/lib/ads/config";
import {
  BOARD_LABEL,
  BOARD_ORDER,
  PERIODS,
  SEASONED_YEARS,
  THRESHOLD,
  TOP_N,
} from "@/lib/market/constants";
import { basketVsSpy, indexStocks, sectorMix } from "@/lib/market/compute";
import { downloadBoardCsv } from "@/lib/market/export-csv";
import {
  formatAgo,
  formatCumulative,
  formatDrawdown,
  formatPct,
  formatPoints,
  formatPrice,
  formatYears,
} from "@/lib/market/format";
import { refreshMarketSnapshot } from "@/lib/market/api";
import { isDailyStale, nextDailyRefreshMs, nyDayLabel } from "@/lib/market/schedule";
import { loadWatch, toggleWatch } from "@/lib/market/watchlist";
import type {
  AssetFilter,
  BoardId,
  PeriodMetrics,
  SectorShare,
  Snapshot,
  StockRow,
} from "@/lib/market/types";
import { cn } from "@/lib/utils";
import { AdsenseConnect } from "./adsense-connect";
import { BasketStrip } from "./basket-strip";
import { SpyMark } from "./benchmark-strip";
import { HorizonDots } from "./horizon-dots";
import { SectorMix } from "./sector-mix";
import { SponsorSlot } from "./sponsor-slot";
import { StockDetail } from "./stock-detail";

type Props = { initial: Snapshot };
type ReturnMode = "cagr" | "cumulative";

/** The Score board shows the 1-year metric in its secondary columns. */
function metric(stock: StockRow, board: BoardId): PeriodMetrics | null {
  return board === "points" ? stock.y1 : stock[board];
}

function sortValue(stock: StockRow, board: BoardId, mode: ReturnMode): number {
  if (board === "points") return stock.totalPoints;
  const m = stock[board];
  if (!m) return -Infinity;
  return mode === "cumulative" ? m.total : m.cagr;
}

function kindOf(stock: StockRow): "equity" | "crypto" {
  return stock.kind === "crypto" ? "crypto" : "equity";
}

export function CompoundApp({ initial }: Props) {
  const [snapshot, setSnapshot] = useState<Snapshot>(initial);
  const [board, setBoard] = useState<BoardId>("y1");
  const [query, setQuery] = useState("");
  const [asset, setAsset] = useState<AssetFilter>("all");
  const [mode, setMode] = useState<ReturnMode>("cagr");
  const [seasoned, setSeasoned] = useState(false);
  const [selected, setSelected] = useState<StockRow | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [watch, setWatch] = useState<string[]>([]);
  const [adsOpen, setAdsOpen] = useState(false);

  const bySymbol = useMemo(() => indexStocks(snapshot.stocks), [snapshot.stocks]);
  const watched = useMemo(() => new Set(watch), [watch]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let pool = snapshot.stocks;
    if (asset === "watch") pool = pool.filter((s) => watched.has(s.symbol));
    else if (asset !== "all") pool = pool.filter((s) => kindOf(s) === asset);
    if (seasoned) pool = pool.filter((s) => s.yearsListed >= SEASONED_YEARS);

    const rank = (list: StockRow[]) =>
      [...list]
        .filter((s) => board === "points" || s[board] != null)
        .sort((a, b) => sortValue(b, board, mode) - sortValue(a, board, mode))
        .slice(0, TOP_N);

    if (q) {
      return rank(
        pool.filter(
          (s) =>
            s.symbol.toLowerCase().includes(q) ||
            s.name.toLowerCase().includes(q) ||
            s.sector.toLowerCase().includes(q),
        ),
      );
    }
    // The server precomputes the default boards; use them when no filter changes the ranking.
    if (asset === "all" && !seasoned && (board === "points" || mode === "cagr")) {
      const ids = (board === "points" ? snapshot.top.points : snapshot.top[board]) ?? [];
      return ids.map((id) => bySymbol.get(id)).filter((s): s is StockRow => Boolean(s));
    }
    return rank(pool);
  }, [snapshot, board, query, asset, bySymbol, watched, mode, seasoned]);

  const mix = useMemo(() => sectorMix(rows), [rows]);
  const searching = query.trim().length > 0;
  const basket = useMemo(
    () => (searching ? null : basketVsSpy(rows, board, snapshot.benchmark)),
    [searching, rows, board, snapshot.benchmark],
  );

  async function refresh() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const next = await refreshMarketSnapshot();
      setSnapshot(next);
    } finally {
      setRefreshing(false);
    }
  }

  function onToggleWatch(symbol: string) {
    setWatch((current) => toggleWatch(symbol, current));
  }

  useEffect(() => {
    setWatch(loadWatch());
  }, []);

  // Refresh once if the baked snapshot is from before today's close, then every trading day.
  useEffect(() => {
    let cancelled = false;
    let timer = 0;
    const arm = () => {
      timer = window.setTimeout(() => {
        void (async () => {
          await refresh();
          if (!cancelled) arm();
        })();
      }, nextDailyRefreshMs());
    };
    if (isDailyStale(snapshot.computedAt)) void refresh();
    arm();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const spy = board === "points" || !snapshot.benchmark ? null : snapshot.benchmark[board];
  const spyCagr = spy?.cagr ?? null;
  const spyTotal = spy?.total ?? null;

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 pb-16 pt-8 sm:px-6 sm:pt-10">
      <header className="enter flex items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="font-display text-4xl leading-none tracking-tight text-fg sm:text-5xl">
            Compound 30
          </h1>
          <p className="mt-2 text-sm text-muted">
            {nyDayLabel(snapshot.computedAt)}
            <span className="text-subtle"> · {formatAgo(snapshot.computedAt)}</span>
          </p>
        </div>
        <Button
          variant="ghost"
          onClick={() => void refresh()}
          disabled={refreshing}
          className="shrink-0"
        >
          {refreshing ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}
          <span className="hidden sm:inline">{refreshing ? "Updating" : "Refresh"}</span>
        </Button>
      </header>

      <div className="enter mt-6 flex flex-col gap-6" style={{ animationDelay: "80ms" }}>
        <SponsorSlot size="banner" onConnect={() => setAdsOpen(true)} />
        {snapshot.error ? <p className="text-sm text-down">{snapshot.error}</p> : null}

        <BoardTabs value={board} onChange={setBoard} />

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <AssetSwitch value={asset} onChange={setAsset} watchCount={watch.length} />
          <SeasonedToggle value={seasoned} onChange={setSeasoned} />
          {board === "points" ? null : <ReturnSwitch value={mode} onChange={setMode} />}
          <div className="flex min-w-0 flex-1 basis-full items-center gap-1 sm:basis-auto sm:justify-end">
            <div className="relative min-w-0 flex-1 sm:max-w-56">
              <Search className="pointer-events-none absolute left-0 top-1/2 size-4 -translate-y-1/2 text-subtle" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                aria-label="Search"
                className="rounded-none border-0 border-b border-border bg-transparent pl-7 shadow-none focus-visible:ring-0"
              />
            </div>
            <Button
              variant="ghost"
              onClick={() => downloadBoardCsv(board, rows)}
              disabled={rows.length === 0}
              className="shrink-0"
            >
              <Download />
              CSV
            </Button>
          </div>
        </div>

        <section>
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3">
            <h2 className="font-display text-2xl tracking-tight">
              {searching ? "Search" : asset === "watch" ? "Watchlist" : BOARD_LABEL[board]}
              {seasoned && !searching ? (
                <span className="ml-2 font-sans text-sm font-medium text-muted">3y+</span>
              ) : null}
            </h2>
            <p className="text-xs tabular-nums text-subtle">
              {searching ? (
                `${rows.length} of ${snapshot.pricedCount}`
              ) : (
                <SpyMark
                  cagr={spyCagr}
                  total={spyTotal}
                  mode={board === "points" ? "cagr" : mode}
                />
              )}
            </p>
          </div>
          <Leaderboard
            board={board}
            mode={mode}
            rows={rows}
            mix={mix}
            watched={watched}
            emptyWatch={asset === "watch" && !searching && watch.length === 0}
            onSelect={setSelected}
            onToggleWatch={onToggleWatch}
          />
          {basket ? (
            <div className="pt-6">
              <BasketStrip basket={basket} mode={mode} horizon={BOARD_LABEL[board]} />
            </div>
          ) : null}
        </section>

        <SponsorSlot size="inline" onConnect={() => setAdsOpen(true)} />
      </div>

      <footer className="mt-12 flex items-center justify-between text-xs text-subtle">
        <span>Not investment advice.</span>
        {adsenseIsBakedIn() ? null : (
          <button
            type="button"
            onClick={() => setAdsOpen(true)}
            className="h-11 text-xs text-subtle transition-colors duration-[var(--motion-quick)] hover:text-muted"
          >
            Ads
          </button>
        )}
      </footer>

      <AdsenseConnect open={adsOpen} onOpenChange={setAdsOpen} />
      <StockDetail
        stock={selected}
        watched={selected ? watched.has(selected.symbol) : false}
        onToggleWatch={onToggleWatch}
        onOpenChange={(open) => !open && setSelected(null)}
      />
    </div>
  );
}

function BoardTabs({ value, onChange }: { value: BoardId; onChange: (board: BoardId) => void }) {
  return (
    <div
      role="tablist"
      aria-label="Time horizon"
      className="flex w-full gap-0 overflow-x-auto border-b border-border"
    >
      {BOARD_ORDER.map((id) => {
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(id)}
            className={cn(
              "h-11 shrink-0 border-b-2 px-3.5 text-sm font-medium transition-colors duration-[var(--motion-quick)] ease-[var(--ease-out)]",
              active ? "-mb-px border-fg text-fg" : "border-transparent text-muted hover:text-fg",
            )}
          >
            {id === "points" ? "Score" : PERIODS.find((p) => p.id === id)?.shortLabel}
          </button>
        );
      })}
    </div>
  );
}

function AssetSwitch({
  value,
  onChange,
  watchCount,
}: {
  value: AssetFilter;
  onChange: (value: AssetFilter) => void;
  watchCount: number;
}) {
  const options: { id: AssetFilter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "equity", label: "Stocks" },
    { id: "crypto", label: "Crypto" },
    { id: "watch", label: watchCount ? `Watch ${watchCount}` : "Watch" },
  ];
  return (
    <div role="group" aria-label="Asset class" className="flex shrink-0 gap-1">
      {options.map((option) => {
        const active = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.id)}
            className={cn(
              "h-11 shrink-0 px-2.5 text-sm font-medium transition-colors duration-[var(--motion-quick)]",
              active ? "text-fg" : "text-muted hover:text-fg",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function SeasonedToggle({
  value,
  onChange,
}: {
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={value}
      aria-label="Only names listed 3 years or more"
      title="Hides names with under 3 years of price history — spinoffs and recent listings."
      onClick={() => onChange(!value)}
      className={cn(
        "h-11 shrink-0 px-2.5 text-sm font-medium transition-colors duration-[var(--motion-quick)]",
        value ? "text-fg" : "text-muted hover:text-fg",
      )}
    >
      Listed 3y+
    </button>
  );
}

function ReturnSwitch({
  value,
  onChange,
}: {
  value: ReturnMode;
  onChange: (value: ReturnMode) => void;
}) {
  const options: { id: ReturnMode; label: string }[] = [
    { id: "cagr", label: "CAGR" },
    { id: "cumulative", label: "Cumulative" },
  ];
  return (
    <div
      role="group"
      aria-label="Return measure"
      className="flex w-full shrink-0 flex-nowrap gap-1 sm:w-auto"
    >
      {options.map((option) => {
        const active = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.id)}
            className={cn(
              "h-11 shrink-0 px-2.5 text-sm font-medium transition-colors duration-[var(--motion-quick)]",
              active ? "text-fg" : "text-muted hover:text-fg",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function Leaderboard({
  board,
  mode,
  rows,
  mix,
  watched,
  emptyWatch,
  onSelect,
  onToggleWatch,
}: {
  board: BoardId;
  mode: ReturnMode;
  rows: StockRow[];
  mix: SectorShare[];
  watched: Set<string>;
  emptyWatch: boolean;
  onSelect: (stock: StockRow) => void;
  onToggleWatch: (symbol: string) => void;
}) {
  if (emptyWatch)
    return <p className="py-16 text-center text-sm text-muted">Star a name to watch it.</p>;
  if (rows.length === 0)
    return <p className="py-16 text-center text-sm text-muted">Nothing matches.</p>;

  const isPoints = board === "points";
  const cumulative = !isPoints && mode === "cumulative";

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wider text-subtle">
            <th className="pb-2 pr-3 font-medium">Name</th>
            <th className="pb-2 px-3 font-medium">
              {isPoints ? "Score" : cumulative ? "Cumul." : "CAGR"}
            </th>
            <th className="hidden pb-2 px-3 font-medium sm:table-cell">
              {isPoints ? "1Y" : "vs S&P"}
            </th>
            <th className="hidden pb-2 px-3 font-medium md:table-cell">
              {isPoints ? "Horizons" : cumulative ? "CAGR" : "Cumul."}
            </th>
            <th className="hidden pb-2 px-3 font-medium md:table-cell">Price</th>
            <th className="hidden pb-2 px-3 font-medium lg:table-cell">
              {isPoints ? "Listed" : "Drawdown"}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((stock, index) => {
            const m = metric(stock, board);
            const isWatched = watched.has(stock.symbol);
            const primary = isPoints
              ? formatPoints(stock.totalPoints)
              : m
                ? cumulative
                  ? formatCumulative(m.total)
                  : formatPct(m.cagr)
                : "—";
            const secondary =
              isPoints || !m ? null : cumulative ? formatPct(m.cagr) : formatCumulative(m.total);
            return (
              <tr
                key={stock.symbol}
                tabIndex={0}
                onClick={() => onSelect(stock)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(stock);
                  }
                }}
                className="cursor-pointer border-t border-border text-fg transition-colors duration-[var(--motion-quick)] hover:bg-surface/60 focus-visible:bg-surface focus-visible:outline-none"
              >
                <td className="py-3 pr-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={
                        isWatched
                          ? `Remove ${stock.symbol} from watchlist`
                          : `Add ${stock.symbol} to watchlist`
                      }
                      aria-pressed={isWatched}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleWatch(stock.symbol);
                      }}
                      className="relative grid size-8 shrink-0 place-items-center rounded-md text-subtle hover:text-fg after:absolute after:left-1/2 after:top-1/2 after:size-11 after:-translate-x-1/2 after:-translate-y-1/2"
                    >
                      <Star className={cn("size-3.5", isWatched && "fill-accent text-accent")} />
                    </button>
                    <span className="w-5 shrink-0 text-right tabular-nums text-subtle">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium tracking-wide">{stock.symbol}</span>
                        {kindOf(stock) === "crypto" ? (
                          <span className="text-xs text-subtle">Crypto</span>
                        ) : null}
                      </div>
                      <div className="max-w-44 truncate text-xs text-muted">{stock.name}</div>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-3">
                  <div className="flex flex-col">
                    <span
                      className={cn(
                        "tabular-nums font-medium",
                        isPoints
                          ? "text-fg"
                          : (m?.cagr ?? 0) > THRESHOLD
                            ? "text-up"
                            : (m?.cagr ?? 0) < 0
                              ? "text-down"
                              : "text-fg",
                      )}
                    >
                      {primary}
                    </span>
                    {secondary ? (
                      <span className="text-xs tabular-nums text-muted md:hidden">{secondary}</span>
                    ) : null}
                  </div>
                </td>
                <td
                  className={cn(
                    "hidden px-3 py-3 tabular-nums sm:table-cell",
                    isPoints
                      ? "text-muted"
                      : m?.excess == null
                        ? "text-subtle"
                        : m.excess >= 0
                          ? "text-up"
                          : "text-down",
                  )}
                >
                  {formatPct(isPoints ? stock.y1?.cagr : m?.excess)}
                </td>
                <td className="hidden px-3 py-3 md:table-cell">
                  {isPoints ? (
                    <HorizonDots stock={stock} />
                  ) : (
                    <span className="tabular-nums text-muted">{secondary ?? "—"}</span>
                  )}
                </td>
                <td className="hidden px-3 py-3 tabular-nums text-muted md:table-cell">
                  {formatPrice(stock.price)}
                </td>
                <td className="hidden px-3 py-3 tabular-nums text-muted lg:table-cell">
                  {isPoints ? formatYears(stock.yearsListed) : formatDrawdown(stock.maxDrawdown)}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={6} className="border-t border-border pt-4">
              <SectorMix items={mix} />
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
