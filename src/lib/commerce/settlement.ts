import {licenseCommerceEnabled} from "@/lib/commerce/flag";
import {readPayoutProfile} from "@/lib/commerce/payout";
import {commerceDb, loadSettings} from "@/lib/commerce/store";

export function utcPeriodId(date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function periodBounds(periodId: string) {
  const [year, month] = periodId.split("-").map(Number);
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 1));
  return {start, end};
}

export async function buildSettlementPeriod(periodId = utcPeriodId()) {
  if (!licenseCommerceEnabled()) throw new Error("License commerce is off");
  const settings = await loadSettings();
  const {start, end} = periodBounds(periodId);
  const holdUntil = new Date(end.getTime() + settings.hold_days * 24 * 60 * 60 * 1000).toISOString();
  const svc = commerceDb();
  await svc.from("settlement_periods").upsert({id: periodId, status: "in_review", hold_until: holdUntil});
  const {data: rows} = await svc
    .from("license_ledger")
    .select("owner_id, seller_cents, reserve_cents, created_at")
    .gte("created_at", start.toISOString())
    .lt("created_at", end.toISOString());
  const totals = new Map<string, {seller: number; reserve: number}>();
  for (const row of rows || []) {
    const current = totals.get(row.owner_id) || {seller: 0, reserve: 0};
    current.seller += Number(row.seller_cents) || 0;
    current.reserve += Number(row.reserve_cents) || 0;
    totals.set(row.owner_id, current);
  }
  for (const [ownerId, total] of totals) {
    const payable = Math.max(0, total.seller - total.reserve);
    const status = payable < settings.payout_floor_cents ? "rolled" : "pending";
    await svc.from("settlement_lines").upsert(
      {
        period_id: periodId,
        owner_id: ownerId,
        seller_cents: total.seller,
        reserve_cents: total.reserve,
        payable_cents: payable,
        status,
      },
      {onConflict: "period_id,owner_id"},
    );
  }
  return listSettlement(periodId);
}

export async function listSettlement(periodId: string) {
  const svc = commerceDb();
  const {data: period} = await svc.from("settlement_periods").select("*").eq("id", periodId).maybeSingle();
  const {data: lines} = await svc.from("settlement_lines").select("*").eq("period_id", periodId).order("payable_cents", {ascending: false});
  const detailed = [];
  for (const line of lines || []) {
    detailed.push({...line, payout: await readPayoutProfile(line.owner_id, true)});
  }
  return {period, lines: detailed};
}

export async function approveSettlement(periodId: string, staffId: string) {
  if (!licenseCommerceEnabled()) throw new Error("License commerce is off");
  const svc = commerceDb();
  const {data: period} = await svc.from("settlement_periods").select("*").eq("id", periodId).maybeSingle();
  if (!period) throw new Error("Settlement period not found");
  if (period.hold_until && new Date(period.hold_until).getTime() > Date.now()) {
    throw new Error("The 14-day hold has not ended");
  }
  await svc
    .from("settlement_periods")
    .update({status: "approved", approved_by: staffId, approved_at: new Date().toISOString()})
    .eq("id", periodId);
  await svc.from("settlement_lines").update({status: "approved"}).eq("period_id", periodId).eq("status", "pending");
  return listSettlement(periodId);
}

export async function markLinePaid(lineId: string, staffId: string, bankReference: string) {
  if (!licenseCommerceEnabled()) throw new Error("License commerce is off");
  const reference = bankReference.trim();
  if (reference.length < 3) throw new Error("Enter the bank transfer reference");
  const svc = commerceDb();
  const {data: line} = await svc.from("settlement_lines").select("*").eq("id", lineId).maybeSingle();
  if (!line) throw new Error("Settlement line not found");
  const {data: period} = await svc.from("settlement_periods").select("*").eq("id", line.period_id).maybeSingle();
  if (!period || period.status !== "approved") throw new Error("Approve the period before marking a wire paid");
  if (period.approved_by && period.approved_by === staffId) {
    throw new Error("A second staff member must mark the wire paid");
  }
  const payout = await readPayoutProfile(line.owner_id, true);
  if (!payout?.details) throw new Error("Seller bank details are missing");
  if (payout.screeningStatus !== "clear") throw new Error("Seller payout screening is not clear");
  if (payout.pendingEffectiveAt) throw new Error("Seller bank details are still in the change cooloff");
  const {error} = await svc
    .from("settlement_lines")
    .update({status: "paid", bank_reference: reference, paid_by: staffId, paid_at: new Date().toISOString()})
    .eq("id", lineId)
    .eq("status", "approved");
  if (error) throw new Error(error.message);
  return listSettlement(line.period_id);
}
