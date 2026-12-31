import {NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {copyIncomingItem, fetchIncomingBatch, linkedCreatorIdForUser, postCreatorAction} from "@/lib/gallery-incoming";

export const maxDuration = 60;

export async function POST() {
  const supabase = await createClient();
  const {
    data: {user},
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({success: false, error: {code: "unauthorized", message: "Authentication required"}}, {status: 401});
  }
  const creatorId = await linkedCreatorIdForUser(user.id);
  if (!creatorId) {
    return NextResponse.json({success: false, error: {code: "forbidden", message: "This account is not a linked gallery"}}, {status: 403});
  }
  const batch = await fetchIncomingBatch(creatorId);
  if (!batch || batch.status !== "copying") {
    return NextResponse.json({success: false, error: {code: "conflict", message: "Approve the waiting media first"}}, {status: 409});
  }
  const next = batch.items.find((item) => item.status === "waiting" || item.status === "failed");
  if (!next) {
    return NextResponse.json({success: true, data: {done: true, batch}});
  }
  try {
    const result = await copyIncomingItem(user.id, creatorId, batch.id, next);
    const refreshed = await fetchIncomingBatch(creatorId);
    return NextResponse.json({
      success: true,
      data: {
        done: !refreshed || refreshed.status === "done",
        item: {id: next.id, filename: next.filename, status: result.status},
        batch: refreshed,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Copy failed";
    await postCreatorAction({creatorId, action: "failed", batchId: batch.id, itemId: next.id, error: message});
    return NextResponse.json({success: false, error: {code: "server_error", message}}, {status: 500});
  }
}
