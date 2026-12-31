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
    return NextResponse.json({success: false, error: {code: "not_found", message: "No media is waiting"}}, {status: 404});
  }
  const quota = await postCreatorAction({creatorId, action: "quota", batchId: batch.id});
  if (!quota.response.ok) {
    return NextResponse.json(
      {success: false, error: quota.body?.error || {code: "storage_limit", message: "Storage limit reached"}},
      {status: quota.response.status},
    );
  }
  const locked = await postCreatorAction({creatorId, action: "lock", batchId: batch.id});
  if (!locked.response.ok) {
    return NextResponse.json(
      {success: false, error: {code: "conflict", message: locked.body?.error?.message || "Could not approve the transfer"}},
      {status: locked.response.status},
    );
  }
  return NextResponse.json({success: true, data: {batch: {id: batch.id, status: "copying"}}});
}
