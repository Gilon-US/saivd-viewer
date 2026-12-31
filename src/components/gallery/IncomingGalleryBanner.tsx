"use client";

import {useCallback, useEffect, useState} from "react";
import {Button} from "@/components/ui/button";
import {displayFileName} from "@/lib/display-file-name";

type IncomingItem = {
  id: string;
  filename: string;
  status: string;
};

type IncomingBatch = {
  id: string;
  status: string;
  items: IncomingItem[];
};

export function IncomingGalleryBanner({onCopied}: {onCopied?: () => void}) {
  const [batch, setBatch] = useState<IncomingBatch | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const response = await fetch("/api/gallery/incoming", {credentials: "include"});
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      setBatch(null);
      return;
    }
    setBatch(body?.data?.batch ?? null);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function decline() {
    setBusy(true);
    setMessage(null);
    const response = await fetch("/api/gallery/incoming/decline", {method: "POST", credentials: "include"});
    setBusy(false);
    if (!response.ok) {
      setMessage("The waiting media could not be declined");
      return;
    }
    setBatch(null);
  }

  async function approve() {
    setBusy(true);
    setMessage("Copying watermarked media…");
    const approved = await fetch("/api/gallery/incoming/approve", {method: "POST", credentials: "include"});
    const approvedBody = await approved.json().catch(() => ({}));
    if (!approved.ok) {
      setBusy(false);
      setMessage(approvedBody?.error?.message || "The waiting media could not be approved");
      return;
    }
    while (true) {
      const next = await fetch("/api/gallery/incoming/copy-next", {method: "POST", credentials: "include"});
      const body = await next.json().catch(() => ({}));
      if (!next.ok) {
        setBusy(false);
        setMessage(body?.error?.message || "A gallery copy failed. You can approve again to retry.");
        await load();
        return;
      }
      onCopied?.();
      if (body?.data?.done) break;
    }
    setBusy(false);
    setBatch(null);
    setMessage("The watermarked media is now in this gallery.");
  }

  if (!batch && !message) return null;

  const waitingCount = batch?.items.filter((item) => item.status === "waiting" || item.status === "failed").length ?? 0;

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
      {batch ? (
        <>
          <p className="font-medium">
            {waitingCount} watermarked {waitingCount === 1 ? "item is" : "items are"} waiting for this gallery.
          </p>
          <ul className="mt-2 list-disc pl-5">
            {batch.items.slice(0, 8).map((item) => (
              <li key={item.id}>{displayFileName(item.filename)}</li>
            ))}
          </ul>
          {batch.items.length > 8 ? <p className="mt-1">and {batch.items.length - 8} more</p> : null}
          <div className="mt-3 flex gap-2">
            <Button type="button" size="sm" onClick={() => void approve()} disabled={busy}>
              {busy ? "Copying…" : "Approve and copy"}
            </Button>
            {batch.status === "waiting" ? (
              <Button type="button" size="sm" variant="outline" onClick={() => void decline()} disabled={busy}>
                Decline
              </Button>
            ) : null}
          </div>
        </>
      ) : null}
      {message ? <p className={batch ? "mt-2" : ""}>{message}</p> : null}
    </div>
  );
}
