import {NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {
  getAllowedImageTypes,
  getAllowedVideoTypes,
  getMaxImageSizeMb,
  getMaxVideoSizeMb,
  getMinImageSizeKb,
} from "@/lib/app-settings";

/** Limits the signed-in upload dialog uses. */
export async function GET() {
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

  const [maxVideoSizeMb, allowedVideoTypes, maxImageSizeMb, minImageSizeKb, allowedImageTypes] = await Promise.all([
    getMaxVideoSizeMb(),
    getAllowedVideoTypes(),
    getMaxImageSizeMb(),
    getMinImageSizeKb(),
    getAllowedImageTypes(),
  ]);

  return NextResponse.json({
    success: true,
    data: {
      video: {
        maxSizeMb: maxVideoSizeMb,
        maxSizeBytes: maxVideoSizeMb * 1024 * 1024,
        allowedTypes: allowedVideoTypes,
      },
      image: {
        maxSizeMb: maxImageSizeMb,
        maxSizeBytes: maxImageSizeMb * 1024 * 1024,
        minSizeKb: minImageSizeKb,
        minSizeBytes: minImageSizeKb * 1024,
        allowedTypes: allowedImageTypes,
      },
    },
  });
}
