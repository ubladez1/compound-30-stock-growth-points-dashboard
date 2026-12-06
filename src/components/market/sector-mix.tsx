import type { SectorShare } from "@/lib/market/types";

export function SectorMix({ items }: { items: SectorShare[] }) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="text-xs uppercase tracking-wider text-subtle">Sectors</p>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs tabular-nums text-muted">
        {items.map((item) => (
          <li key={item.sector}>
            {item.sector} {item.count}
          </li>
        ))}
      </ul>
    </div>
  );
}
