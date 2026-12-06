import { useEffect, useRef, useState } from "react";
import { loadAdsense, resolvedAdsense, subscribeAdsense } from "@/lib/ads/config";
import { cn } from "@/lib/utils";

type Props = {
  size: "banner" | "inline";
  onConnect?: () => void;
};

export function SponsorSlot({ size, onConnect }: Props) {
  const [settings, setSettings] = useState(() => resolvedAdsense());
  const client = settings.client;
  const slot = size === "banner" ? settings.bannerSlot : settings.inlineSlot;
  const insRef = useRef<HTMLModElement>(null);
  const [filled, setFilled] = useState(false);
  const minH = size === "banner" ? 90 : 100;

  useEffect(() => {
    const sync = () => setSettings(resolvedAdsense());
    sync();
    return subscribeAdsense(sync);
  }, []);

  useEffect(() => {
    if (!client) {
      setFilled(false);
      return;
    }
    let cancelled = false;
    const ins = insRef.current;
    void loadAdsense(client)
      .then(() => {
        if (cancelled || !ins) return;
        try {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
        } catch {
          if (!cancelled) setFilled(false);
        }
      })
      .catch(() => {
        if (!cancelled) setFilled(false);
      });
    const timer = window.setTimeout(() => {
      const ok = Boolean(
        ins && (ins.clientHeight > 24 || ins.getAttribute("data-adsbygoogle-status") === "done"),
      );
      if (!cancelled) setFilled(ok);
    }, 3500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [client, slot, size]);

  return (
    <aside
      aria-label="Advertisement"
      className="relative overflow-hidden border border-border"
      style={{ minHeight: minH }}
    >
      {client ? (
        <ins
          ref={insRef}
          className="adsbygoogle block w-full"
          style={{ display: "block", minHeight: minH }}
          data-ad-client={client}
          data-ad-slot={slot || undefined}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      ) : null}
      {!filled ? (
        <div
          className={cn(
            "grid place-items-center",
            client ? "pointer-events-none absolute inset-0" : "",
          )}
          style={{ minHeight: minH }}
        >
          {onConnect && !client ? (
            <button
              type="button"
              onClick={onConnect}
              className="h-11 px-3 text-xs text-subtle transition-colors duration-[var(--motion-quick)] hover:text-muted"
            >
              Ad
            </button>
          ) : (
            <span className="text-xs text-subtle">Ad</span>
          )}
        </div>
      ) : null}
    </aside>
  );
}
