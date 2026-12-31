import {NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {fetchIncomingBatch, linkedCreatorIdForUser, postCreatorAction} from "@/lib/gallery-incoming";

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
  if (!batch) {
    return NextResponse.json({success: true, data: {ok: true}});
  }
  const result = await postCreatorAction({creatorId, action: "decline", batchId: batch.id});
  if (!result.response.ok) {
    return NextResponse.json(
      {success: false, error: {code: "conflict", message: result.body?.error?.message || "Could not decline the transfer"}},
      {status: result.response.status},
    );
  }
  return NextResponse.json({success: true, data: {ok: true}});
}
