const KEY = "compound30:watch";

export function loadWatch(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string" && item.length > 0);
  } catch {
    return [];
  }
}

export function saveWatch(symbols: string[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify([...new Set(symbols)]));
}

export function toggleWatch(symbol: string, current: string[]): string[] {
  const next = current.includes(symbol) ? current.filter((s) => s !== symbol) : [...current, symbol];
  saveWatch(next);
  return next;
}
