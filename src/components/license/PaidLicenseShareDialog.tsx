"use client";

import {useEffect, useMemo, useState} from "react";
import {createPortal} from "react-dom";
import {Button} from "@/components/ui/button";
import {BankDetailsFields} from "@/components/commerce/BankDetailsFields";
import {bankFieldsReady} from "@/lib/commerce/bank-format";
import {compareLicenseTiers} from "@/lib/commerce/defaults";
import {formatUsd} from "@/lib/commerce/money";
import {offerEmbedSnippet} from "@/lib/commerce/offer-embed";

type RateItem = {
  tier: string;
  mediaCategory: string;
  label: string;
  priceCents: number;
  billingInterval: string;
};

type OfferRow = {
  status?: string;
  tier?: string;
  video_id?: string | null;
  image_id?: string | null;
  link?: string;
};

type ShareKind = "link" | "embed";

export function PaidLicenseShareDialog({
  open,
  title,
  kind,
  workId,
  bankReady,
  onBankSaved,
  onClose,
}: {
  open: boolean;
  title: string;
  kind: "video" | "image";
  workId: string;
  bankReady: boolean;
  onBankSaved: () => void;
  onClose: () => void;
}) {
  const [items, setItems] = useState<RateItem[]>([]);
  const [tier, setTier] = useState("");
  const [shareKind, setShareKind] = useState<ShareKind>("link");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [hasBank, setHasBank] = useState(bankReady);
  const [payout, setPayout] = useState({accountName: "", routingNumber: "", accountNumber: ""});

  const workQuery = kind === "video" ? `videoId=${encodeURIComponent(workId)}` : `imageId=${encodeURIComponent(workId)}`;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    setMessage(null);
    setShareKind("link");
    setHasBank(bankReady);
    fetch(`/api/commerce/rate-card?${workQuery}`)
      .then((res) => res.json())
      .then((body) => {
        if (!body.success) throw new Error(body.error?.message || "Could not load licenses");
        const category = body.workCategory === "image" || body.workCategory === "short_video" || body.workCategory === "film" ? body.workCategory : kind === "image" ? "image" : "film";
        const rows = ((body.data || []) as RateItem[])
          .filter((row) => row.mediaCategory === category)
          .sort((a, b) => compareLicenseTiers(a.tier, b.tier));
        setItems(rows);
        setTier(rows[0]?.tier || "");
      })
      .catch((err) => {
        setItems([]);
        setTier("");
        setMessage(err instanceof Error ? err.message : "Could not load licenses");
      });
  }, [open, workQuery, kind, bankReady]);

  const selected = useMemo(() => items.find((row) => row.tier === tier) || null, [items, tier]);

  if (!open) return null;

  async function offerLink(confirmInversion = false): Promise<string> {
    const statusRes = await fetch("/api/commerce/status");
    const statusBody = await statusRes.json().catch(() => ({}));
    if (!statusBody.data?.agreementAccepted) throw new Error("View and accept the licensing and billing agreement first");
    if (!statusBody.data?.bankReady) throw new Error("A bank account is required before a licensed link or embedded code can be activated");
    const offersRes = await fetch("/api/commerce/offers");
    const offersBody = await offersRes.json().catch(() => ({}));
    const live = ((offersBody.data || []) as OfferRow[]).find((row) => {
      if (row.status !== "live" || row.tier !== tier || !row.link) return false;
      return kind === "video" ? row.video_id === workId : row.image_id === workId;
    });
    if (live?.link) return live.link;
    const created = await fetch("/api/commerce/offers", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({
        tier,
        confirmInversion,
        ...(kind === "video" ? {videoId: workId} : {imageId: workId}),
      }),
    });
    const body = await created.json().catch(() => ({}));
    if (body.error?.code === "inversion_warning") {
      if (window.confirm(`${body.error.message} Create the offer anyway?`)) return offerLink(true);
      throw new Error("Offer was not created");
    }
    if (!body.success || !body.data?.link) throw new Error(body.error?.message || "Could not create offer");
    return body.data.link as string;
  }

  async function saveBank() {
    if (!bankFieldsReady(payout)) {
      setMessage("Complete the bank fields in the required format, then save the bank account.");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/commerce/payout", {
        method: "PUT",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(payout),
      });
      const body = await res.json().catch(() => ({}));
      if (!body.success) throw new Error(body.error?.message || "Could not save bank details");
      setHasBank(true);
      onBankSaved();
      setMessage("Bank account saved.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not save bank details");
    } finally {
      setBusy(false);
    }
  }

  async function copyShare() {
    if (!tier) return;
    if (!hasBank) {
      setMessage("A bank account is required before a licensed link or embedded code can be activated.");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const link = await offerLink();
      await navigator.clipboard.writeText(shareKind === "embed" ? offerEmbedSnippet(link) : link);
      setMessage(shareKind === "embed" ? "Embedded code copied." : "Link copied.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not copy");
    } finally {
      setBusy(false);
    }
  }

  return createPortal(
    <div className="pointer-events-auto fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3">
      <div role="dialog" aria-modal="true" aria-label={`Licenses for ${title}`} className="pointer-events-auto w-full max-w-md rounded-lg bg-white p-4 text-black shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Licenses</h2>
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
        {message ? <p className="mb-3 text-sm text-gray-700">{message}</p> : null}
        {!hasBank ? (
          <div className="mb-4 grid gap-2 text-sm">
            <p>A bank account is required to receive license payments before a link or embedded code can be activated.</p>
            <BankDetailsFields value={payout} onChange={setPayout} />
            <Button type="button" disabled={busy} onClick={() => void saveBank()}>
              Save bank account
            </Button>
          </div>
        ) : null}
        <label className="mb-3 block text-sm">
          License required
          <select
            className="mt-1 w-full rounded-md border bg-white px-3 py-2 text-sm"
            value={tier}
            onChange={(event) => setTier(event.target.value)}
            aria-label="License required">
            {items.map((row) => (
              <option key={row.tier} value={row.tier}>
                {row.label} · {formatUsd(row.priceCents)}
                {row.billingInterval === "year" ? " / year" : ""}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="mb-4 text-sm">
          <legend>Share as</legend>
          <label className="mt-1 flex items-center gap-2">
            <input type="radio" name="paid-license-share" checked={shareKind === "link"} onChange={() => setShareKind("link")} />
            Link
          </label>
          <label className="mt-1 flex items-center gap-2">
            <input type="radio" name="paid-license-share" checked={shareKind === "embed"} onChange={() => setShareKind("embed")} />
            Embedded code
          </label>
        </fieldset>
        {!hasBank ? (
          <p className="mb-2 text-sm text-gray-700">Copy stays inactive until a bank account is saved in the required format.</p>
        ) : null}
        <Button type="button" disabled={busy || !selected || !hasBank} onClick={() => void copyShare()}>
          Copy
        </Button>
      </div>
    </div>,
    document.body,
  );
}
