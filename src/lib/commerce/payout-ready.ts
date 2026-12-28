import {readPayoutProfile} from "@/lib/commerce/payout";

export async function payoutBankReady(ownerId: string) {
  try {
    const payout = await readPayoutProfile(ownerId, false);
    return Boolean(payout?.accountLast4 && payout?.routingLast4);
  } catch {
    return false;
  }
}

export async function requirePayoutBank(ownerId: string) {
  if (!(await payoutBankReady(ownerId))) {
    const err = new Error("A bank account is required before a licensed link or embedded code can be activated") as Error & {code?: string};
    err.code = "bank_required";
    throw err;
  }
}
