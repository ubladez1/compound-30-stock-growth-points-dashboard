import { BOARD_LABEL } from "./constants";
import { formatCumulative, formatDrawdown, formatPct, formatPoints, formatPrice, formatYears } from "./format";
import type { BoardId, StockRow } from "./types";

function metric(stock: StockRow, board: BoardId) {
  if (board === "points") return stock.y1;
  return stock[board];
}

export function downloadBoardCsv(board: BoardId, rows: StockRow[]) {
  const header = [
    "Rank",
    "Symbol",
    "Name",
    "Kind",
    "Sector",
    "Price",
    "CAGR",
    "Cumulative",
    "Vs SPY",
    "Drawdown",
    "Points",
    "Listed",
  ];
  const lines = [header.join(",")];
  rows.forEach((stock, i) => {
    const m = metric(stock, board);
    const cells = [
      i + 1,
      stock.symbol,
      csvEscape(stock.name),
      stock.kind,
      csvEscape(stock.sector),
      formatPrice(stock.price),
      board === "points" ? formatPoints(stock.totalPoints) : m ? formatPct(m.cagr) : "",
      board === "points" ? formatPct(stock.y1?.cagr) : m ? formatCumulative(m.total) : "",
      m ? formatPct(m.excess) : "",
      formatDrawdown(stock.maxDrawdown),
      formatPoints(stock.totalPoints),
      formatYears(stock.yearsListed),
    ];
    lines.push(cells.join(","));
  });
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `compound-30-${BOARD_LABEL[board].toLowerCase().replaceAll(" ", "-")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}
