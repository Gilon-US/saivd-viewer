import {NextRequest, NextResponse} from "next/server";
import {createOffer, expireOffer, listOffers} from "@/lib/commerce/offers";
import {commerceError, requireSeller} from "@/lib/commerce/gate";

export async function GET() {
  const gate = await requireSeller();
  if (gate.error) return gate.error;
  try {
    return NextResponse.json({success: true, data: await listOffers(gate.user!.id)});
  } catch (err) {
    return commerceError(err);
  }
}

export async function POST(request: NextRequest) {
  const gate = await requireSeller();
  if (gate.error) return gate.error;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({success: false, error: {code: "validation_error", message: "Invalid body"}}, {status: 400});
  try {
    return NextResponse.json({success: true, data: await createOffer(gate.user!.id, body)});
  } catch (err) {
    return commerceError(err);
  }
}

export async function PATCH(request: NextRequest) {
  const gate = await requireSeller();
  if (gate.error) return gate.error;
  const body = (await request.json().catch(() => null)) as {id?: string} | null;
  if (!body?.id) return NextResponse.json({success: false, error: {code: "validation_error", message: "Offer id required"}}, {status: 400});
  try {
    await expireOffer(gate.user!.id, body.id);
    return NextResponse.json({success: true});
  } catch (err) {
    return commerceError(err);
  }
}
