import type Stripe from "stripe";
import {activateSale, extendSaleLicenseYear} from "@/lib/commerce/activate";
import {writeSaleLedger} from "@/lib/commerce/ledger";
import {commerceDb, loadSettings} from "@/lib/commerce/store";
import {getStripe} from "@/lib/billing/stripe";

function metadataOf(obj: Record<string, unknown>): Record<string, string> {
  return obj.metadata && typeof obj.metadata === "object" ? (obj.metadata as Record<string, string>) : {};
}

async function alreadyProcessed(event: Stripe.Event): Promise<boolean> {
  const svc = commerceDb();
  const inserted = await svc.from("license_billing_events").insert({
    stripe_event_id: event.id,
    event_type: event.type,
    payload_json: event as unknown as Record<string, unknown>,
  });
  if (inserted.error?.code === "23505") return true;
  return false;
}

async function finish(eventId: string, outcome: string) {
  await commerceDb()
    .from("license_billing_events")
    .update({outcome, processed_at: new Date().toISOString()})
    .eq("stripe_event_id", eventId);
}

async function stripeFeeFromPaymentIntent(paymentIntentId: string | null): Promise<number> {
  if (!paymentIntentId) return 0;
  const stripe = getStripe();
  const intent = await stripe.paymentIntents.retrieve(paymentIntentId, {expand: ["latest_charge.balance_transaction"]});
  const charge = intent.latest_charge;
  if (!charge || typeof charge === "string") return 0;
  const txn = charge.balance_transaction;
  if (!txn || typeof txn === "string") return 0;
  return Math.abs(txn.fee || 0);
}

function idOf(value: unknown): string | null {
  if (typeof value === "string" && value) return value;
  if (value && typeof value === "object" && "id" in value && typeof (value as {id?: unknown}).id === "string") {
    return (value as {id: string}).id;
  }
  return null;
}

function invoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const parent = invoice.parent?.subscription_details?.subscription;
  const legacy = (invoice as Stripe.Invoice & {subscription?: unknown}).subscription;
  return idOf(parent) || idOf(legacy);
}

function invoiceTaxCents(invoice: Stripe.Invoice): number {
  const taxes = invoice.total_taxes || [];
  return taxes.reduce((sum, row) => sum + (row.amount || 0), 0);
}

async function paymentIntentFromInvoice(invoice: Stripe.Invoice): Promise<string | null> {
  const listed = invoice.payments?.data || [];
  for (const row of listed) {
    const pi = idOf(row.payment?.payment_intent);
    if (pi) return pi;
  }
  const stripe = getStripe();
  const payments = await stripe.invoicePayments.list({invoice: invoice.id, limit: 5});
  for (const row of payments.data) {
    const pi = idOf(row.payment?.payment_intent);
    if (pi) return pi;
  }
  return null;
}

async function markPaidAndActivate(saleId: string, opts: {sessionId?: string | null; paymentIntentId?: string | null; subscriptionId?: string | null; taxCents: number; country?: string | null; feeCents: number}) {
  const svc = commerceDb();
  const {data: sale} = await svc.from("license_sales").select("*").eq("id", saleId).maybeSingle();
  if (!sale) throw new Error("Sale not found");
  if ((sale.status === "paid" || sale.status === "free") && sale.drm_license_id) return sale;
  const settings = await loadSettings();
  const country = (opts.country || "").toUpperCase();
  if (country && country !== settings.buyer_country) {
    await svc.from("license_sales").update({status: "mismatch", buyer_country: country}).eq("id", saleId);
    throw new Error("Buyer country is outside the allowed checkout country");
  }
  if (sale.status !== "paid" && sale.status !== "free") {
    await svc
      .from("license_sales")
      .update({
        status: "paid",
        paid_at: new Date().toISOString(),
        tax_cents: opts.taxCents,
        stripe_fee_cents: opts.feeCents,
        stripe_checkout_session_id: opts.sessionId ?? sale.stripe_checkout_session_id,
        stripe_payment_intent_id: opts.paymentIntentId ?? sale.stripe_payment_intent_id,
        stripe_subscription_id: opts.subscriptionId ?? sale.stripe_subscription_id,
        buyer_country: country || sale.buyer_country,
      })
      .eq("id", saleId);
    await writeSaleLedger({
      saleId,
      ownerId: sale.owner_id,
      entryType: "sale",
      licenseCents: sale.price_cents,
      taxCents: opts.taxCents,
      stripeFeeCents: opts.feeCents,
    });
  }
  return activateSale(saleId);
}

function missingCommerceTable(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return /license_|settlement_|seller_rate_|does not exist|schema cache/i.test(message);
}

export async function handleLicenseStripeEvent(event: Stripe.Event): Promise<{handled: boolean; outcome?: string}> {
  try {
    return await handleLicenseStripeEventInner(event);
  } catch (err) {
    const obj = event.data.object as unknown as Record<string, unknown>;
    if (missingCommerceTable(err) && metadataOf(obj).saivdProduct !== "license") return {handled: false};
    throw err;
  }
}

async function handleLicenseStripeEventInner(event: Stripe.Event): Promise<{handled: boolean; outcome?: string}> {
  const obj = event.data.object as unknown as Record<string, unknown>;
  const metadata = metadataOf(obj);
  const licenseEvent =
    metadata.saivdProduct === "license" ||
    event.type === "charge.refunded" ||
    event.type === "charge.dispute.created" ||
    event.type === "invoice.paid";

  if (event.type === "checkout.session.completed") {
    if (metadata.saivdProduct !== "license") return {handled: false};
    if (await alreadyProcessed(event)) return {handled: true, outcome: "duplicate"};
    const session = event.data.object as Stripe.Checkout.Session;
    const saleId = session.metadata?.saivdSaleId;
    if (!saleId) {
      await finish(event.id, "missing_sale");
      return {handled: true, outcome: "missing_sale"};
    }
    let paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null;
    let taxCents = session.total_details?.amount_tax ?? 0;
    if (!paymentIntentId && session.invoice) {
      const invoiceId = idOf(session.invoice);
      if (invoiceId) {
        const invoice = await getStripe().invoices.retrieve(invoiceId, {expand: ["payments"]});
        paymentIntentId = await paymentIntentFromInvoice(invoice);
        taxCents = invoiceTaxCents(invoice) || taxCents;
      }
    }
    const feeCents = await stripeFeeFromPaymentIntent(paymentIntentId);
    const country = session.customer_details?.address?.country ?? null;
    await markPaidAndActivate(saleId, {
      sessionId: session.id,
      paymentIntentId,
      subscriptionId: typeof session.subscription === "string" ? session.subscription : session.subscription?.id ?? null,
      taxCents,
      country,
      feeCents,
    });
    await finish(event.id, "activated");
    return {handled: true, outcome: "activated"};
  }

  if (event.type === "invoice.paid") {
    const invoice = event.data.object as Stripe.Invoice;
    const subId = invoiceSubscriptionId(invoice);
    const subMeta = invoice.parent?.subscription_details?.metadata || {};
    if (!subId && subMeta.saivdProduct !== "license") return {handled: false};
    let sale = subId
      ? (await commerceDb().from("license_sales").select("*").eq("stripe_subscription_id", subId).maybeSingle()).data
      : null;
    if (!sale && subMeta.saivdSaleId) {
      sale = (await commerceDb().from("license_sales").select("*").eq("id", subMeta.saivdSaleId).maybeSingle()).data;
    }
    if (!sale) return {handled: subMeta.saivdProduct === "license"};
    if (await alreadyProcessed(event)) return {handled: true, outcome: "duplicate"};
    const paymentIntentId = await paymentIntentFromInvoice(invoice);
    const feeCents = await stripeFeeFromPaymentIntent(paymentIntentId);
    if (invoice.billing_reason === "subscription_create") {
      await markPaidAndActivate(sale.id, {
        paymentIntentId,
        subscriptionId: subId,
        taxCents: invoiceTaxCents(invoice),
        feeCents,
      });
      await finish(event.id, "initial_invoice");
      return {handled: true, outcome: "initial_invoice"};
    }
    await writeSaleLedger({
      saleId: sale.id,
      ownerId: sale.owner_id,
      entryType: "renewal",
      licenseCents: sale.price_cents,
      taxCents: invoiceTaxCents(invoice),
      stripeFeeCents: feeCents,
    });
    await extendSaleLicenseYear(sale.id);
    await finish(event.id, "renewed");
    return {handled: true, outcome: "renewed"};
  }

  if (event.type === "charge.refunded" || event.type === "charge.dispute.created") {
    const charge = event.data.object as Stripe.Charge | Stripe.Dispute;
    const paymentIntentId =
      "payment_intent" in charge
        ? typeof charge.payment_intent === "string"
          ? charge.payment_intent
          : charge.payment_intent?.id
        : null;
    if (!paymentIntentId) return {handled: false};
    const {data: sale} = await commerceDb().from("license_sales").select("*").eq("stripe_payment_intent_id", paymentIntentId).maybeSingle();
    if (!sale) return {handled: false};
    if (await alreadyProcessed(event)) return {handled: true, outcome: "duplicate"};
    const refund = event.type === "charge.refunded";
    await commerceDb().from("license_sales").update({status: refund ? "refunded" : "disputed"}).eq("id", sale.id);
    await writeSaleLedger({
      saleId: sale.id,
      ownerId: sale.owner_id,
      entryType: refund ? "refund" : "dispute",
      licenseCents: sale.price_cents,
      taxCents: sale.tax_cents || 0,
      stripeFeeCents: sale.stripe_fee_cents || 0,
    });
    await finish(event.id, refund ? "refunded" : "disputed");
    return {handled: true, outcome: refund ? "refunded" : "disputed"};
  }

  if (licenseEvent && metadata.saivdProduct === "license") {
    if (await alreadyProcessed(event)) return {handled: true, outcome: "duplicate"};
    await finish(event.id, "ignored_type");
    return {handled: true, outcome: "ignored_type"};
  }
  return {handled: false};
}
