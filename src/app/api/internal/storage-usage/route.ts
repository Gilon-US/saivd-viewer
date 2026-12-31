import {NextRequest, NextResponse} from "next/server";
import {createAdminClient} from "@/utils/supabase/admin";
import {measureLocalStorageBytes} from "@/lib/billing/usage";

export async function POST(request: NextRequest) {
  const secret = process.env.BILLING_INTERNAL_SECRET || "";
  const auth = request.headers.get("authorization") || "";
  if (!secret || auth != `Bearer ${secret}`) {
    return NextResponse.json({success: false, error: {code: "unauthorized", message: "Unauthorized"}}, {status: 401});
  }
  const body = await request.json().catch(() => null);
  const creatorId = typeof body?.creatorId === "string" ? body.creatorId.trim() : "";
  if (!creatorId) {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "creatorId required"}}, {status: 400});
  }
  const svc = createAdminClient();
  const link = await svc.from("creator_links").select("user_id").eq("creator_id", creatorId).maybeSingle();
  if (!link.data?.user_id) {
    return NextResponse.json({success: true, data: {bytes: 0}});
  }
  const bytes = await measureLocalStorageBytes(link.data.user_id);
  return NextResponse.json({success: true, data: {bytes}});
}
