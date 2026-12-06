const pctFmt = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
  signDisplay: "exceptZero",
});

const pctWhole = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 0,
  signDisplay: "exceptZero",
});

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
});

const usdCompact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
  notation: "compact",
});

const multipleFmt = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
});

export function formatPct(n: number | null | undefined, whole = false): string {
  if (n == null || Number.isNaN(n)) return "—";
  const abs = Math.abs(n);
  if (abs >= 10) return pctWhole.format(n);
  if (whole && abs >= 1) return pctWhole.format(n);
  return pctFmt.format(n);
}

export function formatCumulative(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "—";
  const multiple = 1 + n;
  if (multiple >= 10) return `×${multipleFmt.format(multiple)}`;
  return formatPct(n, true);
}

export function formatStake(total: number | null | undefined, stake = 1): string {
  if (total == null || Number.isNaN(total)) return "—";
  return formatPrice(stake * (1 + total));
}

export function formatPp(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "—";
  return `${formatPct(n).replace("%", "")}pp`;
}

export function formatDrawdown(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return "—";
  return formatPct(-Math.abs(n));
}

export function formatPoints(n: number): string {
  return n.toFixed(2);
}

export function formatPrice(n: number): string {
  if (n >= 10000) return usdCompact.format(n);
  return usd.format(n);
}

export function formatYears(n: number): string {
  if (n < 1) return `${Math.round(n * 12)} mo`;
  return `${n.toFixed(n >= 10 ? 0 : 1)}y`;
}

export function formatAgo(iso: string): string {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return "unknown";
  const sec = Math.max(0, Math.round((Date.now() - then) / 1000));
  if (sec < 60) return "just now";
  const min = Math.round(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 36) return `${hr}h ago`;
  const day = Math.round(hr / 24);
  return `${day}d ago`;
}

export function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}
