import {NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";

/** Filename for every video this user has saved. */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: {user},
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        {success: false, error: {code: "unauthorized", message: "Authentication required"}},
        {status: 401},
      );
    }

    const {data, error} = await supabase
      .from("videos")
      .select("filename")
      .eq("user_id", user.id)
      .limit(10000);

    if (error) {
      console.error("[videos/dedup-index] query failed:", error);
      return NextResponse.json(
        {success: false, error: {code: "database_error", message: "Failed to load video index"}},
        {status: 500},
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        videos: (data ?? []).map((row) => ({filename: row.filename})),
      },
    });
  } catch (err) {
    console.error("[videos/dedup-index] unexpected error:", err);
    return NextResponse.json(
      {success: false, error: {code: "server_error", message: "Server error"}},
      {status: 500},
    );
  }
}
