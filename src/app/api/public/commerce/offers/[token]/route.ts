import {NextRequest, NextResponse} from "next/server";
import {publicOffer} from "@/lib/commerce/checkout";

export async function GET(_request: NextRequest, {params}: {params: Promise<{token: string}>}) {
  const {token} = await params;
  try {
    const offer = await publicOffer(token);
    if (!offer) return NextResponse.json({success: false, error: {code: "not_found", message: "Offer not found"}}, {status: 404});
    return NextResponse.json({success: true, data: offer});
  } catch {
    return NextResponse.json({success: false, error: {code: "not_found", message: "Offer not found"}}, {status: 404});
  }
}
