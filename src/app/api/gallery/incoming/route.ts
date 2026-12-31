import {NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {fetchIncomingBatch, linkedCreatorIdForUser} from "@/lib/gallery-incoming";

export async function GET() {
  const supabase = await createClient();
  const {
    data: {user},
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({success: false, error: {code: "unauthorized", message: "Authentication required"}}, {status: 401});
  }
  const creatorId = await linkedCreatorIdForUser(user.id);
  if (!creatorId) {
    return NextResponse.json({success: true, data: {batch: null}});
  }
  try {
    const batch = await fetchIncomingBatch(creatorId);
    return NextResponse.json({success: true, data: {batch}});
  } catch (error) {
    return NextResponse.json(
      {success: false, error: {code: "server_error", message: error instanceof Error ? error.message : "Could not read waiting media"}},
      {status: 503},
    );
  }
}
