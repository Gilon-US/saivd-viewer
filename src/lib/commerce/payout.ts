import {decryptText, encryptText} from "@/lib/commerce/crypto";
import {commerceDb, loadSettings} from "@/lib/commerce/store";

export type BankDetails = {accountName: string; routingNumber: string; accountNumber: string};

function last4(value: string) {
  return value.replace(/\s+/g, "").slice(-4);
}

function clean(details: BankDetails): BankDetails {
  const accountName = details.accountName.trim();
  const routingNumber = details.routingNumber.replace(/\D/g, "");
  const accountNumber = details.accountNumber.replace(/\D/g, "");
  if (accountName.length < 2) throw new Error("Enter the account name");
  if (!/^\d{9}$/.test(routingNumber)) throw new Error("Routing number must be 9 digits");
  if (accountNumber.length < 4 || accountNumber.length > 17) throw new Error("Enter a valid account number");
  return {accountName, routingNumber, accountNumber};
}

export async function readPayoutProfile(ownerId: string, reveal = false) {
  const {data} = await commerceDb().from("seller_payout_profiles").select("*").eq("owner_id", ownerId).maybeSingle();
  if (!data) return null;
  const pendingReady = data.pending_effective_at && new Date(data.pending_effective_at).getTime() <= Date.now();
  if (pendingReady && data.pending_details_enc) {
    await commerceDb()
      .from("seller_payout_profiles")
      .update({
        details_enc: data.pending_details_enc,
        pending_details_enc: null,
        pending_effective_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("owner_id", ownerId);
    data.details_enc = data.pending_details_enc;
    data.pending_details_enc = null;
    data.pending_effective_at = null;
  }
  const current = data.details_enc ? (JSON.parse(decryptText(data.details_enc)) as BankDetails) : null;
  return {
    accountName: data.account_name_enc ? decryptText(data.account_name_enc) : current?.accountName ?? null,
    routingLast4: data.routing_last4,
    accountLast4: data.account_last4,
    screeningStatus: data.screening_status,
    pendingEffectiveAt: data.pending_effective_at,
    details: reveal ? current : undefined,
  };
}

export async function savePayoutProfile(ownerId: string, raw: BankDetails) {
  const details = clean(raw);
  const settings = await loadSettings();
  const svc = commerceDb();
  const {data: existing} = await svc.from("seller_payout_profiles").select("owner_id, details_enc").eq("owner_id", ownerId).maybeSingle();
  const enc = encryptText(JSON.stringify(details));
  const nameEnc = encryptText(details.accountName);
  if (!existing?.details_enc) {
    const {error} = await svc.from("seller_payout_profiles").upsert({
      owner_id: ownerId,
      account_name_enc: nameEnc,
      routing_last4: last4(details.routingNumber),
      account_last4: last4(details.accountNumber),
      details_enc: enc,
      pending_details_enc: null,
      pending_effective_at: null,
      screening_status: "pending",
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error(error.message);
    return readPayoutProfile(ownerId);
  }
  const effective = new Date(Date.now() + settings.bank_change_cooloff_hours * 60 * 60 * 1000).toISOString();
  const {error} = await svc
    .from("seller_payout_profiles")
    .update({
      pending_details_enc: enc,
      pending_effective_at: effective,
      screening_status: "pending",
      updated_at: new Date().toISOString(),
    })
    .eq("owner_id", ownerId);
  if (error) throw new Error(error.message);
  return readPayoutProfile(ownerId);
}

export async function setScreening(ownerId: string, status: "pending" | "clear" | "hold") {
  const {error} = await commerceDb()
    .from("seller_payout_profiles")
    .update({screening_status: status, updated_at: new Date().toISOString()})
    .eq("owner_id", ownerId);
  if (error) throw new Error(error.message);
}
