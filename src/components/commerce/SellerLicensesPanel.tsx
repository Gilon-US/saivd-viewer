"use client";

import {useCallback, useEffect, useMemo, useState} from "react";
import {useSearchParams} from "next/navigation";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {compareLicenseTiers} from "@/lib/commerce/defaults";
import {formatGroupedNumber, formatUsd, parseGroupedNumber, parseUsdToCents} from "@/lib/commerce/money";

type RateItem = {
  tier: string;
  mediaCategory: string;
  label: string;
  maxViews: number | null;
  validityHours: number | null;
  priceCents: number;
  billingInterval: string;
};

type OfferRow = {
  id: string;
  status: string;
  price_cents: number;
  link: string;
  snapshot: {label?: string; workTitle?: string};
};

function dollars(cents: number) {
  return formatUsd(cents).slice(1);
}

export function SellerLicensesPanel({basePath = "/dashboard"}: {basePath?: string}) {
  const search = useSearchParams();
  const videoId = search.get("videoId");
  const imageId = search.get("imageId");
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [premium, setPremium] = useState<boolean | null>(null);
  const [items, setItems] = useState<RateItem[]>([]);
  const [offers, setOffers] = useState<OfferRow[]>([]);
  const [category, setCategory] = useState("image");
  const [workCategory, setWorkCategory] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [payout, setPayout] = useState({accountName: "", routingNumber: "", accountNumber: ""});
  const [payoutView, setPayoutView] = useState<{accountLast4?: string; routingLast4?: string; pendingEffectiveAt?: string | null} | null>(null);

  const load = useCallback(async () => {
    const status = await fetch("/api/commerce/status").then((r) => r.json());
    setEnabled(Boolean(status.data?.enabled));
    if (!status.data?.enabled) return;
    const qs = videoId ? `?videoId=${videoId}` : imageId ? `?imageId=${imageId}` : "";
    const [card, offerRes, pay, ledger] = await Promise.all([
      fetch(`/api/commerce/rate-card${qs}`).then((r) => r.json()),
      fetch("/api/commerce/offers").then((r) => r.json()),
      fetch("/api/commerce/payout").then((r) => r.json()),
      fetch("/api/commerce/ledger").then((r) => r.json()),
    ]);
    if (!card.success) throw new Error(card.error?.message || "Could not load rate card");
    setItems(card.data || []);
    setPremium(Boolean(card.premium));
    if (card.workCategory === "image" || card.workCategory === "short_video" || card.workCategory === "film") {
      setWorkCategory(card.workCategory);
      setCategory(card.workCategory);
    } else {
      setWorkCategory(null);
    }
    setOffers(offerRes.data || []);
    setPayoutView(pay.data || null);
    if (ledger.data?.sales) {
      /* ledger loaded for later display */
    }
  }, [videoId, imageId]);

  useEffect(() => {
    load().catch((err) => {
      setError(err instanceof Error ? err.message : "Could not load licenses");
      setEnabled((current) => current ?? false);
      setPremium((current) => current ?? false);
    });
  }, [load]);

  const shown = useMemo(
    () => items.filter((row) => row.mediaCategory === category).sort((a, b) => compareLicenseTiers(a.tier, b.tier)),
    [items, category],
  );

  async function saveRow(row: RateItem) {
    setError(null);
    setNotice(null);
    const res = await fetch("/api/commerce/rate-card", {
      method: "PUT",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({
        tier: row.tier,
        mediaCategory: row.mediaCategory,
        priceCents: row.priceCents,
        maxViews: row.maxViews,
        validityHours: row.validityHours,
        videoId,
        imageId,
      }),
    });
    const body = await res.json();
    if (!body.success) {
      setError(body.error?.message || "Could not save");
      return;
    }
    if (body.data?.staleOffers?.length) {
      setNotice(`${body.data.staleOffers.length} live offer(s) still show the old price. Expire them if you want the new price on new buyers.`);
    } else {
      setNotice("Rate card saved.");
    }
  }

  async function createOffer(row: RateItem, confirmInversion = false) {
    setError(null);
    const res = await fetch("/api/commerce/offers", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({
        tier: row.tier,
        videoId,
        imageId,
        priceCents: row.priceCents,
        confirmInversion,
      }),
    });
    const body = await res.json();
    if (body.error?.code === "inversion_warning") {
      if (window.confirm(`${body.error.message} Create the offer anyway?`)) return createOffer(row, true);
      return;
    }
    if (!body.success) {
      setError(body.error?.message || "Could not create offer");
      return;
    }
    setNotice(`Offer link: ${body.data.link}`);
    await load();
  }

  async function expire(id: string) {
    await fetch("/api/commerce/offers", {method: "PATCH", headers: {"Content-Type": "application/json"}, body: JSON.stringify({id})});
    await load();
  }

  async function savePayout() {
    setError(null);
    const res = await fetch("/api/commerce/payout", {
      method: "PUT",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(payout),
    });
    const body = await res.json();
    if (!body.success) {
      setError(body.error?.message || "Could not save bank details");
      return;
    }
    setPayoutView(body.data);
    setNotice("Payout profile saved. Bank changes wait through the cooloff before the next wire.");
  }

  const agreementButton = (
    <a
      className="inline-flex"
      href="/api/public/legal/licensing-agreement"
      target="_blank"
      rel="noreferrer"
    >
      <Button type="button" variant="outline">View licensing and billing agreement</Button>
    </a>
  );

  if (enabled === null || (enabled && premium === null && !error)) {
    return <p>Loading license pricing…</p>;
  }

  if (error && premium !== true) {
    return (
      <div className="mx-auto max-w-3xl space-y-3">
        <h1 className="text-3xl font-bold">Licenses</h1>
        <p className="text-sm text-red-600">{error}</p>
        {agreementButton}
      </div>
    );
  }

  if (enabled === false) {
    return (
      <div className="mx-auto max-w-3xl space-y-3">
        <h1 className="text-3xl font-bold">License pricing</h1>
        <p className="text-gray-600 dark:text-gray-300">Paid licensing is off. Existing unpaid license links still work.</p>
        {agreementButton}
      </div>
    );
  }

  if (enabled && premium === false) {
    return (
      <div className="mx-auto max-w-3xl space-y-3">
        <h1 className="text-3xl font-bold">Licenses</h1>
        <p className="text-gray-600 dark:text-gray-300">
          Pricing and billing services are for paying customers. You can still limit access to a work from Licenses, without a pricing model.
        </p>
        {agreementButton}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <h1 className="text-3xl font-bold">License pricing</h1>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
          Start from the SAIVD rate card, then edit prices, views, and validity. Paid offers must be Free or at least $0.99. Buyers pay in USD.
        </p>
        {videoId || imageId ? <p className="mt-2 text-sm">Editing prices for this work. Create an offer from a tier to get a buy link.</p> : <p className="mt-2 text-sm">Account default rate card. Open a work and use Licenses to create a buy link for that file.</p>}
        <div className="mt-3">{agreementButton}</div>
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {notice ? <p className="text-sm text-green-700">{notice}</p> : null}
      {!premium ? <p className="text-sm text-amber-700">Premium is required to change prices or create offers.</p> : null}

      <div className="flex flex-wrap gap-2">
        {["image", "short_video", "film"].map((value) => (
          <Button
            key={value}
            type="button"
            variant={category === value ? "default" : "outline"}
            disabled={Boolean(workCategory) && workCategory !== value}
            onClick={() => setCategory(value)}
          >
            {value === "short_video" ? "Short video" : value === "film" ? "Film" : "Image"}
          </Button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-md border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-gray-50 text-left dark:bg-gray-800">
              <th className="p-2">Tier</th>
              <th className="p-2">Price USD</th>
              <th className="p-2">Views</th>
              <th className="p-2">Hours</th>
              <th className="p-2"></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={`${row.tier}-${row.mediaCategory}`} className="border-b">
                <td className="p-2">
                  {row.label}
                  {row.billingInterval === "year" ? <div className="text-xs text-gray-500">Yearly, two-year minimum</div> : null}
                </td>
                <td className="p-2">
                  <Input
                    value={dollars(row.priceCents)}
                    onChange={(e) => {
                      const cents = parseUsdToCents(e.target.value);
                      setItems((all) => all.map((item) => (item.tier === row.tier && item.mediaCategory === row.mediaCategory ? {...item, priceCents: cents} : item)));
                    }}
                  />
                </td>
                <td className="p-2">
                  <Input
                    value={row.maxViews == null ? "" : formatGroupedNumber(row.maxViews)}
                    placeholder="Unlimited"
                    onChange={(e) => {
                      const value = e.target.value === "" ? null : parseGroupedNumber(e.target.value);
                      setItems((all) => all.map((item) => (item.tier === row.tier && item.mediaCategory === row.mediaCategory ? {...item, maxViews: value} : item)));
                    }}
                  />
                </td>
                <td className="p-2">
                  <Input
                    value={row.validityHours == null ? "" : formatGroupedNumber(row.validityHours)}
                    placeholder="Unlimited"
                    onChange={(e) => {
                      const value = e.target.value === "" ? null : parseGroupedNumber(e.target.value);
                      setItems((all) => all.map((item) => (item.tier === row.tier && item.mediaCategory === row.mediaCategory ? {...item, validityHours: value} : item)));
                    }}
                  />
                </td>
                <td className="p-2 space-x-2 whitespace-nowrap">
                  <Button type="button" size="sm" variant="outline" disabled={!premium} onClick={() => saveRow(row)}>
                    Save
                  </Button>
                  {videoId || imageId ? (
                    <Button type="button" size="sm" disabled={!premium} onClick={() => createOffer(row)}>
                      Create offer
                    </Button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Live offers</h2>
        {offers.length === 0 ? <p className="text-sm text-gray-500">No offers yet.</p> : null}
        <ul className="space-y-2">
          {offers.map((offer) => (
            <li key={offer.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm">
              <div>
                <div>
                  {offer.snapshot?.workTitle || "Work"} — {offer.snapshot?.label || "License"} · ${dollars(offer.price_cents)} · {offer.status}
                </div>
                <a className="break-all text-blue-700 underline" href={offer.link}>
                  {offer.link}
                </a>
              </div>
              {offer.status === "live" ? (
                <Button type="button" size="sm" variant="outline" onClick={() => expire(offer.id)}>
                  Expire
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Payout bank details</h2>
        <p className="text-sm text-gray-600 dark:text-gray-300">SAIVD pays monthly by bank transfer after the fee and hold. Enter the account that should receive wires.</p>
        {payoutView?.accountLast4 ? (
          <p className="text-sm">
            On file: routing ending {payoutView.routingLast4}, account ending {payoutView.accountLast4}
            {payoutView.pendingEffectiveAt ? ` · change takes effect ${new Date(payoutView.pendingEffectiveAt).toUTCString()}` : ""}
          </p>
        ) : null}
        <div className="grid gap-2 md:grid-cols-3">
          <Input placeholder="Account name" value={payout.accountName} onChange={(e) => setPayout({...payout, accountName: e.target.value})} />
          <Input placeholder="Routing number" value={payout.routingNumber} onChange={(e) => setPayout({...payout, routingNumber: e.target.value})} />
          <Input placeholder="Account number" value={payout.accountNumber} onChange={(e) => setPayout({...payout, accountNumber: e.target.value})} />
        </div>
        <Button type="button" onClick={savePayout}>
          Save payout profile
        </Button>
      </section>
      <p className="text-xs text-gray-500">Library: {basePath}/videos</p>
    </div>
  );
}
