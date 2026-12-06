import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  adsenseIsBakedIn,
  loadLocalAdsense,
  normalizeClient,
  saveLocalAdsense,
} from "@/lib/ads/config";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Lets the site owner paste an AdSense publisher ID and slot IDs, stored in this
 * browser only. When VITE_ADSENSE_CLIENT is set at build time the IDs are baked
 * in and this form is replaced by a note.
 */
export function AdsenseConnect({ open, onOpenChange }: Props) {
  const baked = adsenseIsBakedIn();
  const [client, setClient] = useState("");
  const [bannerSlot, setBannerSlot] = useState("");
  const [inlineSlot, setInlineSlot] = useState("");
  const [error, setError] = useState("");
  const existing = loadLocalAdsense();

  useEffect(() => {
    if (!open) return;
    const saved = loadLocalAdsense();
    setClient(saved.client);
    setBannerSlot(saved.bannerSlot);
    setInlineSlot(saved.inlineSlot);
    setError("");
  }, [open]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next = { client, bannerSlot, inlineSlot };
    if (!normalizeClient(client)) {
      setError("Use a publisher ID like ca-pub-1234567890123456.");
      return;
    }
    saveLocalAdsense(next);
    setError("");
    onOpenChange(false);
  }

  function disconnect() {
    saveLocalAdsense({ client: "", bannerSlot: "", inlineSlot: "" });
    setClient("");
    setBannerSlot("");
    setInlineSlot("");
    setError("");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>AdSense</DialogTitle>
        </DialogHeader>
        {baked ? (
          <p className="text-sm text-muted">Ads are already connected on this site.</p>
        ) : (
          <form onSubmit={onSubmit} className="space-y-3">
            <label className="block space-y-1.5">
              <span className="text-xs text-subtle">Publisher ID</span>
              <Input
                value={client}
                onChange={(e) => setClient(e.target.value)}
                placeholder="ca-pub-1234567890123456"
                autoComplete="off"
                spellCheck={false}
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-xs text-subtle">Banner slot</span>
                <Input
                  value={bannerSlot}
                  onChange={(e) => setBannerSlot(e.target.value)}
                  placeholder="Optional"
                  autoComplete="off"
                  spellCheck={false}
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs text-subtle">Inline slot</span>
                <Input
                  value={inlineSlot}
                  onChange={(e) => setInlineSlot(e.target.value)}
                  placeholder="Optional"
                  autoComplete="off"
                  spellCheck={false}
                />
              </label>
            </div>
            {error ? <p className="text-sm text-down">{error}</p> : null}
            <p className="text-xs text-subtle">
              Two units: a banner under the title and an inline slot under the board. Slot IDs come
              from AdSense → Ads → By ad unit.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="submit">Connect</Button>
              {existing.client ? (
                <Button type="button" variant="ghost" onClick={disconnect}>
                  Disconnect
                </Button>
              ) : null}
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
