import {NextRequest, NextResponse} from "next/server";
import {currentAgreementKey, DRAFT_AGREEMENT_FILE, readCurrentAgreement} from "@/lib/commerce/agreement";

export async function GET(request: NextRequest) {
  try {
    const key = await currentAgreementKey();
    if (key) {
      const current = await readCurrentAgreement();
      if (current.source === "custom") {
        return new NextResponse(new Uint8Array(current.bytes), {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": 'inline; filename="saivd-licensing-billing-agreement.pdf"',
            "Cache-Control": "no-store",
            "X-SAIVD-Agreement-Source": "custom",
          },
        });
      }
    }
  } catch {
    /* serve the bundled draft */
  }
  return NextResponse.redirect(new URL(`/legal/${DRAFT_AGREEMENT_FILE}`, request.url));
}
