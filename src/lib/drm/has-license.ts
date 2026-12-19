import {createServiceRoleClient} from "@/utils/supabase/admin";

export const LICENSE_REQUIRED = "This work is available only through a license link.";

/** True when the work has any license, including revoked or expired ones. */
export async function workHasLicense(kind: "video" | "image", workId: string): Promise<boolean> {
  const svc = createServiceRoleClient();
  const column = kind === "video" ? "video_id" : "image_id";
  const {data, error} = await svc.from("drm_licenses").select("id").eq(column, workId).limit(1);
  if (error) return true;
  return Boolean(data && data.length > 0);
}
