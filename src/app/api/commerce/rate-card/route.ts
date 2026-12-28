import {NextRequest, NextResponse} from "next/server";
import {listSellerCard, resetSellerCard, saveSellerItem} from "@/lib/commerce/catalog";
import {staleOffersAfterPriceChange} from "@/lib/commerce/offers";
import {commerceError, requireSeller} from "@/lib/commerce/gate";
import {licenseBillingNow} from "@/lib/drm/manager";
import {mediaCategoryForWork} from "@/lib/commerce/defaults";
import {workForOwner} from "@/lib/commerce/store";

export async function GET(request: NextRequest) {
  const gate = await requireSeller();
  if (gate.error) return gate.error;
  try {
    const videoId = request.nextUrl.searchParams.get("videoId");
    const imageId = request.nextUrl.searchParams.get("imageId");
    const items = await listSellerCard(gate.user!.id, videoId, imageId);
    const work = videoId || imageId ? await workForOwner(gate.user!.id, videoId, imageId) : null;
    return NextResponse.json({
      success: true,
      data: items,
      premium: await licenseBillingNow(gate.user!.id),
      workCategory: work ? mediaCategoryForWork(work.kind, work.duration) : null,
    });
  } catch (err) {
    return commerceError(err);
  }
}

export async function PUT(request: NextRequest) {
  const gate = await requireSeller();
  if (gate.error) return gate.error;
  if (!(await licenseBillingNow(gate.user!.id))) {
    return NextResponse.json({success: false, error: {code: "premium_required", message: "Premium is required to create or change a license"}}, {status: 403});
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({success: false, error: {code: "validation_error", message: "Invalid body"}}, {status: 400});
  try {
    if (body.reset === true) {
      await resetSellerCard(gate.user!.id);
      return NextResponse.json({success: true, data: await listSellerCard(gate.user!.id)});
    }
    await saveSellerItem(gate.user!.id, body);
    const stale = await staleOffersAfterPriceChange(
      gate.user!.id,
      String(body.tier),
      String(body.mediaCategory || "image"),
      Number(body.priceCents),
    );
    return NextResponse.json({success: true, data: {saved: true, staleOffers: stale}});
  } catch (err) {
    return commerceError(err);
  }
}
