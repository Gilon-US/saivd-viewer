import {NextRequest, NextResponse} from "next/server";
import {startCheckout, saleByCheckoutSession} from "@/lib/commerce/checkout";
import {activateSale} from "@/lib/commerce/activate";
import {commerceDb} from "@/lib/commerce/store";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {token?: string; email?: string; acceptUnlimited?: boolean} | null;
  if (!body?.token || !body.email) {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "Offer and email are required"}}, {status: 400});
  }
  try {
    const data = await startCheckout({token: body.token, email: body.email, acceptUnlimited: body.acceptUnlimited === true});
    return NextResponse.json({success: true, data});
  } catch (err) {
    const message = err instanceof Error ? err.message : "Checkout could not start";
    const status = message.includes("commerce is off") ? 404 : 400;
    return NextResponse.json({success: false, error: {code: "validation_error", message}}, {status});
  }
}

export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("session_id");
  if (!sessionId) return NextResponse.json({success: false, error: {code: "validation_error", message: "session_id required"}}, {status: 400});
  const sale = await saleByCheckoutSession(sessionId);
  if (!sale) return NextResponse.json({success: false, error: {code: "not_found", message: "Sale not found"}}, {status: 404});
  if ((sale.status === "paid" || sale.status === "free") && !sale.license_token) {
    try {
      const activated = await activateSale(sale.id);
      return NextResponse.json({success: true, data: {status: activated.status, licensePath: activated.license_token ? `/l/${activated.license_token}` : null}});
    } catch {
      /* webhook may still be in flight */
    }
  }
  const {data: fresh} = await commerceDb().from("license_sales").select("status, license_token").eq("id", sale.id).maybeSingle();
  return NextResponse.json({
    success: true,
    data: {status: fresh?.status || sale.status, licensePath: fresh?.license_token ? `/l/${fresh.license_token}` : null},
  });
}
