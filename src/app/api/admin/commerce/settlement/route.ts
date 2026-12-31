import {NextRequest, NextResponse} from "next/server";
import {approveSettlement, buildSettlementPeriod, listSettlement, markLinePaid, utcPeriodId} from "@/lib/commerce/settlement";
import {commerceError, requireOps} from "@/lib/commerce/gate";
import {commerceDb, loadSettings} from "@/lib/commerce/store";
import {setScreening} from "@/lib/commerce/payout";

export async function GET(request: NextRequest) {
  const gate = await requireOps();
  if (gate.error) return gate.error;
  try {
    const periodId = request.nextUrl.searchParams.get("period") || utcPeriodId();
    const [settlement, settings, {data: sellers}] = await Promise.all([
      listSettlement(periodId),
      loadSettings(),
      commerceDb().from("seller_rate_cards").select("owner_id, saivd_fee_bps"),
    ]);
    return NextResponse.json({success: true, data: {...settlement, settings, sellers: sellers || []}});
  } catch (err) {
    return commerceError(err);
  }
}

export async function POST(request: NextRequest) {
  const gate = await requireOps();
  if (gate.error) return gate.error;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body?.action) return NextResponse.json({success: false, error: {code: "validation_error", message: "action required"}}, {status: 400});
  try {
    if (body.action === "build") {
      return NextResponse.json({success: true, data: await buildSettlementPeriod(typeof body.periodId === "string" ? body.periodId : utcPeriodId())});
    }
    if (body.action === "approve") {
      return NextResponse.json({success: true, data: await approveSettlement(String(body.periodId), gate.user!.id)});
    }
    if (body.action === "mark_paid") {
      return NextResponse.json({
        success: true,
        data: await markLinePaid(String(body.lineId), gate.user!.id, String(body.bankReference || "")),
      });
    }
    if (body.action === "screen") {
      const status = body.status === "clear" || body.status === "hold" || body.status === "pending" ? body.status : null;
      if (!status || typeof body.ownerId !== "string") throw new Error("Owner and screening status required");
      await setScreening(body.ownerId, status);
      return NextResponse.json({success: true});
    }
    if (body.action === "fee") {
      if (typeof body.ownerId !== "string") throw new Error("Owner required");
      const bps = body.saivdFeeBps == null || body.saivdFeeBps === "" ? null : Number(body.saivdFeeBps);
      if (bps != null && (!Number.isInteger(bps) || bps < 0 || bps > 10000)) throw new Error("Fee must be 0 to 10000 basis points");
      const {error} = await commerceDb().from("seller_rate_cards").upsert({owner_id: body.ownerId, saivd_fee_bps: bps, updated_at: new Date().toISOString()});
      if (error) throw new Error(error.message);
      return NextResponse.json({success: true});
    }
    throw new Error("Unknown action");
  } catch (err) {
    return commerceError(err);
  }
}
