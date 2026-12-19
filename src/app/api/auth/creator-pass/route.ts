import {NextRequest, NextResponse} from "next/server";
import {createServiceRoleClient} from "@/utils/supabase/admin";
import {readCreatorPass, sealPassCookie} from "@/lib/drm/creator-pass";

export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const pass = typeof form?.get("pass") === "string" ? String(form.get("pass")) : "";
  const claims = readCreatorPass(pass);
  if (!claims) {
    return NextResponse.json({success: false, error: {code: "invalid_pass", message: "This gallery pass was refused"}}, {status: 403});
  }
  const svc = createServiceRoleClient();
  const {error} = await svc.from("used_passes").insert({jti: claims.jti, expires_at: new Date(claims.exp * 1000).toISOString()});
  if (error) {
    return NextResponse.json({success: false, error: {code: "pass_reused", message: "This gallery pass was already used"}}, {status: 403});
  }
  const response = NextResponse.redirect(new URL("/open-gallery", request.url), 303);
  const viewerAddress = process.env.NEXT_PUBLIC_APP_URL || "";
  response.cookies.set("drm_gallery_pass", sealPassCookie(claims), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 120,
    secure: viewerAddress.startsWith("https://"),
  });
  return response;
}
