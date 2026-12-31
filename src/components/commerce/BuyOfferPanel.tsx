"use client";

import {FormEvent, useEffect, useState} from "react";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {formatGroupedNumber, formatUsd} from "@/lib/commerce/money";
import {displayFileName} from "@/lib/display-file-name";

type Offer = {
  token: string;
  commerceEnabled: boolean;
  priceCents: number;
  snapshot: {
    label: string;
    workTitle: string;
    maxViews: number | null;
    validityHours: number | null;
    billingInterval: string;
    twoYearTotalCents: number | null;
    priceCents: number;
  };
};

function go(url: string) {
  if (window.top && window.top !== window.self) {
    window.top.location.href = url;
    return;
  }
  window.location.href = url;
}

export function BuyOfferPanel({token}: {token: string}) {
  const [offer, setOffer] = useState<Offer | null>(null);
  const [email, setEmail] = useState("");
  const [acceptUnlimited, setAcceptUnlimited] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/public/commerce/offers/${token}`)
      .then((res) => res.json())
      .then((body) => {
        if (!body.success) throw new Error(body.error?.message || "Offer not found");
        setOffer(body.data);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Offer not found"));
  }, [token]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/public/commerce/checkout", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({token, email, acceptUnlimited}),
      });
      const body = await res.json();
      if (!body.success) throw new Error(body.error?.message || "Checkout could not start");
      if (body.data.kind === "free" && body.data.licensePath) {
        go(body.data.licensePath);
        return;
      }
      if (body.data.url) {
        go(body.data.url);
        return;
      }
      throw new Error("Checkout could not start");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout could not start");
      setBusy(false);
    }
  }

  if (error && !offer) return <p className="p-6">{error}</p>;
  if (!offer) return <p className="p-6">Loading offer…</p>;
  const snap = offer.snapshot;
  const paid = offer.priceCents > 0;
  return (
    <main className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-2xl font-bold">{displayFileName(snap.workTitle) || snap.workTitle}</h1>
      <p className="text-sm text-gray-600">
        {snap.label}
        {snap.maxViews != null ? ` · ${formatGroupedNumber(snap.maxViews)} views` : " · unlimited views"}
        {snap.validityHours != null ? ` · ${formatGroupedNumber(snap.validityHours)} hours` : ""}
      </p>
      <p className="text-xl font-semibold">{formatUsd(offer.priceCents)} USD{snap.billingInterval === "year" ? " / year" : ""}</p>
      {snap.billingInterval === "year" ? (
        <p className="text-sm">
          Unlimited is billed yearly with a two-year minimum
          {snap.twoYearTotalCents != null ? ` (${formatUsd(snap.twoYearTotalCents)} over two years)` : ""}. Access lasts while the subscription stays paid.
        </p>
      ) : null}
      {paid && !offer.commerceEnabled ? <p className="text-sm">Paid checkout is currently unavailable. Unpaid license links still work.</p> : null}
      <form className="space-y-3" onSubmit={onSubmit}>
        <Input type="email" required placeholder="Email for your license" value={email} onChange={(e) => setEmail(e.target.value)} />
        {snap.billingInterval === "year" ? (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={acceptUnlimited} onChange={(e) => setAcceptUnlimited(e.target.checked)} />
            I understand Unlimited renews yearly and has a two-year minimum.
          </label>
        ) : null}
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <Button type="submit" disabled={busy || (paid && !offer.commerceEnabled) || (snap.billingInterval === "year" && !acceptUnlimited)}>
          {paid ? "Pay with Stripe" : "Get free license"}
        </Button>
      </form>
      <p className="text-xs text-gray-500">Checkout is limited to buyers in the United States. Tax is excluded from the license price.</p>
    </main>
  );
}
