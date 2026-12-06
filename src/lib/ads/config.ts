const CLIENT_RE = /^ca-pub-\d{10,20}$/;
const KEY = "compound30:adsense";
const EVENT = "compound30:adsense";

export type AdsenseSettings = {
  client: string;
  bannerSlot: string;
  inlineSlot: string;
};

const EMPTY: AdsenseSettings = { client: "", bannerSlot: "", inlineSlot: "" };

export function normalizeClient(raw: string): string {
  let value = raw.trim();
  if (/^pub-\d{10,20}$/.test(value)) value = `ca-${value}`;
  return CLIENT_RE.test(value) ? value : "";
}

function fromEnv(): AdsenseSettings {
  const env = import.meta.env as Record<string, string | undefined>;
  return {
    client: normalizeClient(String(env.VITE_ADSENSE_CLIENT ?? "")),
    bannerSlot: String(env.VITE_ADSENSE_SLOT_BANNER ?? "").trim(),
    inlineSlot: String(env.VITE_ADSENSE_SLOT_INLINE ?? "").trim(),
  };
}

export function loadLocalAdsense(): AdsenseSettings {
  if (typeof window === "undefined") return EMPTY;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Partial<AdsenseSettings>;
    return {
      client: normalizeClient(String(parsed.client ?? "")),
      bannerSlot: String(parsed.bannerSlot ?? "").trim(),
      inlineSlot: String(parsed.inlineSlot ?? "").trim(),
    };
  } catch {
    return EMPTY;
  }
}

export function saveLocalAdsense(next: AdsenseSettings) {
  if (typeof window === "undefined") return;
  const clean: AdsenseSettings = {
    client: normalizeClient(next.client),
    bannerSlot: next.bannerSlot.trim(),
    inlineSlot: next.inlineSlot.trim(),
  };
  if (!clean.client) window.localStorage.removeItem(KEY);
  else window.localStorage.setItem(KEY, JSON.stringify(clean));
  applyAdsenseMeta(clean.client);
  window.dispatchEvent(new Event(EVENT));
}

export function resolvedAdsense(): AdsenseSettings {
  const env = fromEnv();
  if (env.client) return env;
  return loadLocalAdsense();
}

export function adsenseClient(): string {
  return resolvedAdsense().client;
}

export function adsenseSlot(which: "banner" | "inline"): string {
  const s = resolvedAdsense();
  return which === "banner" ? s.bannerSlot : s.inlineSlot;
}

export function adsenseReady(): boolean {
  return adsenseClient().length > 0;
}

export function adsenseIsBakedIn(): boolean {
  return fromEnv().client.length > 0;
}

export function subscribeAdsense(fn: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT, fn);
  window.addEventListener("storage", fn);
  return () => {
    window.removeEventListener(EVENT, fn);
    window.removeEventListener("storage", fn);
  };
}

export function applyAdsenseMeta(client: string) {
  if (typeof document === "undefined") return;
  const name = "google-adsense-account";
  let el = document.querySelector(`meta[name="${name}"]`);
  if (!client) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute("name", name);
    document.head.appendChild(el);
  }
  el.setAttribute("content", client);
}

let loading: Promise<void> | null = null;
let loadedClient = "";

export function loadAdsense(client: string): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  applyAdsenseMeta(client);
  if (document.querySelector(`script[data-adsense="${client}"]`)) return Promise.resolve();
  if (loading && loadedClient === client) return loading;
  loadedClient = client;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
    script.crossOrigin = "anonymous";
    script.dataset.adsense = client;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      loadedClient = "";
      reject(new Error("AdSense script blocked"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

declare global {
  interface Window {
    adsbygoogle: Record<string, unknown>[];
  }
}
