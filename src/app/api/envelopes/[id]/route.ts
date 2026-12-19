import {NextRequest, NextResponse} from "next/server";
import {envelopeMeta, loadEnvelopeRecord, unwrapContentKey} from "@/lib/saivd-envelope-server";
import {createClient} from "@/utils/supabase/server";

export const runtime = "nodejs";

const ENVELOPE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_request: NextRequest, context: {params: Promise<{id: string}>}) {
  try {
    const {id} = await context.params;
    if (!ENVELOPE_ID.test(id)) {
      return NextResponse.json(
        {success: false, error: {code: "invalid_data", message: "Unsupported envelope"}},
        {status: 400},
      );
    }

    const supabase = await createClient();
    const {data: authData} = await supabase.auth.getUser();
    if (!authData.user) {
      return NextResponse.json(
        {success: false, error: {code: "unauthorized", message: "Authentication required"}},
        {status: 401},
      );
    }

    const record = await loadEnvelopeRecord(id);
    const contentKey = await unwrapContentKey(record);
    const meta = envelopeMeta(record);

    return NextResponse.json(
      {
        success: true,
        data: {
          contentKey: Buffer.from(contentKey).toString("base64"),
          assetType: record.assetType === "image" ? "image" : "video",
          assetId: meta.assetId,
          version: meta.version,
          filename: meta.filename,
          title: typeof record.title === "string" ? record.title : null,
          description: typeof record.description === "string" ? record.description : null,
          sha256: record.sha256,
        },
      },
      {headers: {"Cache-Control": "no-store"}},
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const name = error instanceof Error ? error.name : "";
    const status = typeof error === "object" && error && "$metadata" in error
      ? (error as {$metadata?: {httpStatusCode?: number}}).$metadata?.httpStatusCode
      : undefined;
    if (status === 404 || name === "NoSuchKey" || name === "NotFound" || message === "Envelope record is missing") {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "not_found",
            message: "This protected file cannot be opened. Download a fresh blurred copy from the creator app.",
          },
        },
        {status: 404},
      );
    }
    console.error("Envelope open failed", error instanceof Error ? error.name : "error");
    return NextResponse.json(
      {success: false, error: {code: "server_error", message: "Could not open this protected file"}},
      {status: 500},
    );
  }
}
