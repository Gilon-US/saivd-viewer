import {NextResponse} from "next/server";
import {commerceDb} from "@/lib/commerce/store";
import {commerceError, requireSeller} from "@/lib/commerce/gate";

export async function GET() {
  const gate = await requireSeller();
  if (gate.error) return gate.error;
  try {
    const svc = commerceDb();
    const [{data: ledger}, {data: sales}] = await Promise.all([
      svc.from("license_ledger").select("*").eq("owner_id", gate.user!.id).order("created_at", {ascending: false}).limit(200),
      svc.from("license_sales").select("id, buyer_email, price_cents, status, created_at, paid_at, license_token").eq("owner_id", gate.user!.id).order("created_at", {ascending: false}).limit(200),
    ]);
    return NextResponse.json({success: true, data: {ledger: ledger || [], sales: sales || []}});
  } catch (err) {
    return commerceError(err);
  }
}
