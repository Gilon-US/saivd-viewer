import {NextRequest, NextResponse} from "next/server";
import {currentAgreementKey, DRAFT_AGREEMENT_FILE, readCurrentAgreement, readDraftAgreement} from "@/lib/commerce/agreement";

const AGREEMENT_FILENAME = "saivd-licensing-billing-agreement.pdf";

function pdfResponse(bytes: Buffer, download: boolean, source: "custom" | "draft") {
  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${AGREEMENT_FILENAME}"`,
      "Cache-Control": "no-store",
      "X-SAIVD-Agreement-Source": source,
    },
  });
}

export async function GET(request: NextRequest) {
  const download = request.nextUrl.searchParams.get("download") === "1";
  try {
    const key = await currentAgreementKey();
    if (key) {
      const current = await readCurrentAgreement();
      if (current.source === "custom") {
        return pdfResponse(current.bytes, download, "custom");
      }
    }
  } catch {
    /* serve the bundled draft */
  }
  if (download) {
    const bytes = await readDraftAgreement();
    return pdfResponse(bytes, true, "draft");
  }
  return NextResponse.redirect(new URL(`/legal/${DRAFT_AGREEMENT_FILE}`, request.url));
}
