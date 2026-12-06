const NY = "America/New_York";
const REFRESH_HOUR = 16;
const REFRESH_MINUTE = 5;

function nyParts(ms: number): Record<string, string> {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: NY,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const bag: Record<string, string> = {};
  for (const part of fmt.formatToParts(new Date(ms))) {
    if (part.type !== "literal") bag[part.type] = part.value;
  }
  return bag;
}

function utcFromNy(year: number, month: number, day: number, hour: number, minute: number): number {
  const desired = Date.UTC(year, month - 1, day, hour, minute, 0);
  const guess = desired;
  const bag = nyParts(guess);
  const asUtc = Date.UTC(
    Number(bag.year),
    Number(bag.month) - 1,
    Number(bag.day),
    Number(bag.hour),
    Number(bag.minute),
    0,
  );
  return guess + (desired - asUtc);
}

function addNyDays(year: number, month: number, day: number, days: number): { y: number; m: number; d: number } {
  const utc = Date.UTC(year, month - 1, day) + days * 86400000;
  const dt = new Date(utc);
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

export function nyDateKey(ms = Date.now()): string {
  const p = nyParts(ms);
  return `${p.year}-${p.month}-${p.day}`;
}

function lastCloseCutoff(now: number): number {
  const p = nyParts(now);
  const y = Number(p.year);
  const m = Number(p.month);
  const d = Number(p.day);
  const hour = Number(p.hour);
  const minute = Number(p.minute);
  const pastTodayClose = hour > REFRESH_HOUR || (hour === REFRESH_HOUR && minute >= REFRESH_MINUTE);
  const date = pastTodayClose ? { y, m, d } : addNyDays(y, m, d, -1);
  return utcFromNy(date.y, date.m, date.d, REFRESH_HOUR, REFRESH_MINUTE);
}

export function isDailyStale(iso: string, now = Date.now()): boolean {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return true;
  return then < lastCloseCutoff(now);
}

export function nextDailyRefreshMs(now = Date.now()): number {
  const p = nyParts(now);
  const y = Number(p.year);
  const m = Number(p.month);
  const d = Number(p.day);
  const hour = Number(p.hour);
  const minute = Number(p.minute);
  const rolled = hour > REFRESH_HOUR || (hour === REFRESH_HOUR && minute >= REFRESH_MINUTE);
  const date = rolled ? addNyDays(y, m, d, 1) : { y, m, d };
  const next = utcFromNy(date.y, date.m, date.d, REFRESH_HOUR, REFRESH_MINUTE);
  return Math.max(5_000, next - now);
}

export function formatNextRefresh(now = Date.now()): string {
  const at = new Date(now + nextDailyRefreshMs(now));
  return at.toLocaleString("en-US", {
    timeZone: NY,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

export function nyDayLabel(iso: string): string {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return "unknown";
  return new Date(then).toLocaleDateString("en-US", {
    timeZone: NY,
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
