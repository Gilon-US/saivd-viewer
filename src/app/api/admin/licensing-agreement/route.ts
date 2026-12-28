import {NextRequest, NextResponse} from "next/server";
import {requireStaff} from "@/utils/auth-roles";
import {currentAgreementKey, storeAgreementPdf} from "@/lib/commerce/agreement";

export async function GET() {
  const {error} = await requireStaff();
  if (error) {
    return NextResponse.json({success: false, error: {code: "unauthorized", message: "Staff access required"}}, {status: 403});
  }
  const key = await currentAgreementKey();
  return NextResponse.json({
    success: true,
    data: {
      source: key ? "custom" : "draft",
      href: "/api/public/legal/licensing-agreement",
    },
  });
}

export async function POST(request: NextRequest) {
  const gate = await requireStaff();
  if (gate.error || !gate.user?.id) {
    return NextResponse.json({success: false, error: {code: "unauthorized", message: "Staff access required"}}, {status: 403});
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "Choose a PDF file"}}, {status: 400});
  }
  if (file.type && file.type !== "application/pdf") {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "The agreement must be a PDF"}}, {status: 400});
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length < 5 || bytes.subarray(0, 4).toString() !== "%PDF") {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "The agreement must be a PDF"}}, {status: 400});
  }
  if (bytes.length > 8 * 1024 * 1024) {
    return NextResponse.json({success: false, error: {code: "validation_error", message: "The agreement PDF must be 8 MB or smaller"}}, {status: 400});
  }
  try {
    await storeAgreementPdf(bytes, gate.user.id);
    return NextResponse.json({success: true, data: {source: "custom", href: "/api/public/legal/licensing-agreement"}});
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not save the agreement";
    return NextResponse.json({success: false, error: {code: "server_error", message}}, {status: 500});
  }
}
