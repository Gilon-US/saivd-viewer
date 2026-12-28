import {NextRequest, NextResponse} from "next/server";
import {readPayoutProfile, savePayoutProfile} from "@/lib/commerce/payout";
import {commerceError, requireSeller} from "@/lib/commerce/gate";

export async function GET() {
  const gate = await requireSeller();
  if (gate.error) return gate.error;
  try {
    return NextResponse.json({success: true, data: await readPayoutProfile(gate.user!.id, false)});
  } catch (err) {
    return commerceError(err);
  }
}

export async function PUT(request: NextRequest) {
  const gate = await requireSeller();
  if (gate.error) return gate.error;
  const body = (await request.json().catch(() => null)) as {accountName?: string; routingNumber?: string; accountNumber?: string} | null;
  if (!body) return NextResponse.json({success: false, error: {code: "validation_error", message: "Invalid body"}}, {status: 400});
  try {
    const data = await savePayoutProfile(gate.user!.id, {
      accountName: body.accountName || "",
      routingNumber: body.routingNumber || "",
      accountNumber: body.accountNumber || "",
    });
    return NextResponse.json({success: true, data});
  } catch (err) {
    return commerceError(err);
  }
}
