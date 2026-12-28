import {licenseCommerceEnabled, licenseStripeTaxEnabled} from "@/lib/commerce/flag";
import {activateSale} from "@/lib/commerce/activate";
import {offerByToken, type OfferSnapshot} from "@/lib/commerce/offers";
import {newId} from "@/lib/commerce/crypto";
import {commerceDb, loadSettings} from "@/lib/commerce/store";
import {getStripe, stripeConfigured} from "@/lib/billing/stripe";
import {SAIVD_APP_ID} from "@/lib/billing/constants";
import {displayFileName} from "@/lib/display-file-name";

function appUrl() {
  const base = (process.env.NEXT_PUBLIC_APP_URL || process.env.PUBLIC_APP_URL || "").replace(/\/$/, "");
  if (!base) throw new Error("Viewer address is not configured");
  return base;
}

export async function publicOffer(token: string) {
  const offer = await offerByToken(token);
  if (!offer || offer.status !== "live") return null;
  return {
    token,
    status: offer.status,
    snapshot: offer.snapshot as OfferSnapshot,
    priceCents: offer.price_cents,
    commerceEnabled: licenseCommerceEnabled(),
  };
}

export async function startCheckout(opts: {token: string; email: string; acceptUnlimited?: boolean}) {
  const email = opts.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email");
  const offer = await offerByToken(opts.token);
  if (!offer || offer.status !== "live") throw new Error("Offer not found");
  const snapshot = offer.snapshot as OfferSnapshot;
  if (snapshot.billingInterval === "year" && opts.acceptUnlimited !== true) {
    throw new Error("Unlimited is billed yearly with a two-year minimum. Confirm to continue.");
  }
  const settings = await loadSettings();
  const saleId = newId();
  const svc = commerceDb();

  if (offer.price_cents === 0) {
    const {error} = await svc.from("license_sales").insert({
      id: saleId,
      offer_id: offer.id,
      owner_id: offer.owner_id,
      buyer_email: email,
      buyer_country: settings.buyer_country,
      snapshot,
      price_cents: 0,
      status: "free",
      paid_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    const sale = await activateSale(saleId);
    return {kind: "free" as const, saleId, licenseToken: sale.license_token, licensePath: sale.license_token ? `/l/${sale.license_token}` : null};
  }

  if (!licenseCommerceEnabled()) throw new Error("License commerce is off");
  if (!stripeConfigured()) throw new Error("Stripe is not configured");

  const {error} = await svc.from("license_sales").insert({
    id: saleId,
    offer_id: offer.id,
    owner_id: offer.owner_id,
    buyer_email: email,
    snapshot,
    price_cents: offer.price_cents,
    status: "pending",
  });
  if (error) throw new Error(error.message);

  const stripe = getStripe();
  const metadata = {
    saivdApp: SAIVD_APP_ID,
    saivdProduct: "license",
    saivdSaleId: saleId,
    saivdOfferId: offer.id,
    saivdOwnerId: offer.owner_id,
  };
  const recurring = snapshot.billingInterval === "year";
  const session = await stripe.checkout.sessions.create({
    mode: recurring ? "subscription" : "payment",
    customer_email: email,
    billing_address_collection: "required",
    automatic_tax: {enabled: licenseStripeTaxEnabled()},
    success_url: `${appUrl()}/buy/${opts.token}/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${appUrl()}/buy/${opts.token}`,
    metadata,
    payment_intent_data: recurring ? undefined : {metadata},
    subscription_data: recurring ? {metadata} : undefined,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: offer.price_cents,
          product_data: {name: `${displayFileName(snapshot.workTitle) || snapshot.workTitle} — ${snapshot.label}`},
          ...(recurring ? {recurring: {interval: "year" as const}} : {}),
        },
      },
    ],
  });
  await svc.from("license_sales").update({stripe_checkout_session_id: session.id}).eq("id", saleId);
  if (!session.url) throw new Error("Checkout could not start");
  return {kind: "stripe" as const, saleId, url: session.url};
}

export async function saleByCheckoutSession(sessionId: string) {
  const {data} = await commerceDb().from("license_sales").select("*").eq("stripe_checkout_session_id", sessionId).maybeSingle();
  return data;
}
