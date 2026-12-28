"use client";

import {useEffect, useState} from "react";
import {createPortal} from "react-dom";
import {Button} from "@/components/ui/button";

export function LicenseAgreementDialog({
  open,
  onClose,
  onAccepted,
}: {
  open: boolean;
  onClose: () => void;
  onAccepted: () => void;
}) {
  const [viewed, setViewed] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setViewed(false);
    setAccepted(false);
    setMessage(null);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function accept() {
    if (!viewed || !accepted) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/commerce/agreement", {method: "POST"});
      const body = await res.json().catch(() => ({}));
      if (!body.success) throw new Error(body.error?.message || "Could not save agreement acceptance");
      onAccepted();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not save agreement acceptance");
    } finally {
      setBusy(false);
    }
  }

  return createPortal(
    <div className="pointer-events-auto fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3">
      <div role="dialog" aria-modal="true" aria-label="Licensing and billing agreement" className="pointer-events-auto w-full max-w-md rounded-lg bg-white p-4 text-black shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Licenses</h2>
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
        <p className="mb-3 text-sm">View the licensing and billing agreement, then accept the terms to continue.</p>
        {message ? <p className="mb-3 text-sm text-red-700">{message}</p> : null}
        <a
          className="mb-3 inline-flex"
          href="/api/public/legal/licensing-agreement"
          target="_blank"
          rel="noreferrer"
          onClick={() => setViewed(true)}>
          <Button type="button" variant="outline">
            View licensing and billing agreement
          </Button>
        </a>
        <label className="mb-4 flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={accepted}
            disabled={!viewed}
            onChange={(event) => setAccepted(event.target.checked)}
          />
          I have read and accept the licensing and billing agreement.
        </label>
        <Button type="button" disabled={busy || !viewed || !accepted} onClick={() => void accept()}>
          Accept terms
        </Button>
      </div>
    </div>,
    document.body,
  );
}
