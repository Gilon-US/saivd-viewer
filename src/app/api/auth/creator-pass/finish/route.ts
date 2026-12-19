import {randomBytes} from "node:crypto";
import {NextRequest, NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {createServiceRoleClient} from "@/utils/supabase/admin";
import {openPassCookie, placeholderEmail} from "@/lib/drm/creator-pass";

const STAFF = new Set(["admin", "superuser", "artist_admin"]);

async function signInEmail(email: string) {
  const admin = createServiceRoleClient();
  const link = await admin.auth.admin.generateLink({type: "magiclink", email});
  const tokenHash = link.data?.properties?.hashed_token;
  if (link.error || !tokenHash) throw new Error("Could not sign in");
  const supabase = await createClient();
  const verified = await supabase.auth.verifyOtp({type: "email", token_hash: tokenHash});
  if (verified.error) throw new Error("Could not sign in");
}

export async function POST(request: NextRequest) {
  const claims = openPassCookie(request.cookies.get("drm_gallery_pass")?.value);
  if (!claims) return NextResponse.json({success: false, error: {code: "invalid_pass", message: "This gallery pass was refused"}}, {status: 403});
  const svc = createServiceRoleClient();
  const existing = await svc.from("creator_links").select("user_id").eq("creator_id", claims.sub).maybeSingle();
  let userId = existing.data?.user_id as string | undefined;
  if (userId) {
    const profile = await svc.from("profiles").select("role, email").eq("id", userId).maybeSingle();
    if (profile.data?.role && STAFF.has(profile.data.role)) {
      return NextResponse.json({success: false, error: {code: "forbidden", message: "A staff account cannot be opened with a pass"}}, {status: 403});
    }
  } else {
    const email = placeholderEmail(claims.sub);
    const created = await svc.auth.admin.createUser({
      email,
      password: randomBytes(24).toString("base64url"),
      email_confirm: true,
      user_metadata: {display_name: claims.name},
    });
    if (created.error || !created.data.user) {
      for (let attempt = 0; attempt < 8 && !userId; attempt += 1) {
        const again = await svc.from("creator_links").select("user_id").eq("creator_id", claims.sub).maybeSingle();
        userId = again.data?.user_id;
        if (!userId) await new Promise((resolve) => setTimeout(resolve, 150));
      }
      if (!userId) return NextResponse.json({success: false, error: {code: "server_error", message: "Could not open the gallery"}}, {status: 500});
    } else {
      userId = created.data.user.id;
      await svc.from("profiles").upsert({
        id: userId,
        email,
        display_name: claims.name,
        role: "user",
        plan: claims.plan === "premium" ? "premium" : "standard",
        plan_ends_at: claims.plan === "premium" ? claims.planEndsAt : null,
      });
      const linked = await svc.from("creator_links").insert({creator_id: claims.sub, user_id: userId});
      if (linked.error) {
        const winner = await svc.from("creator_links").select("user_id").eq("creator_id", claims.sub).maybeSingle();
        await svc.auth.admin.deleteUser(userId);
        userId = winner.data?.user_id;
        if (!userId) return NextResponse.json({success: false, error: {code: "server_error", message: "Could not open the gallery"}}, {status: 500});
      }
    }
  }
  await svc.from("profiles").update({
    display_name: claims.name,
    plan: claims.plan === "premium" ? "premium" : "standard",
    plan_ends_at: claims.plan === "premium" ? claims.planEndsAt : null,
  }).eq("id", userId);
  const profile = await svc.from("profiles").select("email").eq("id", userId).maybeSingle();
  const email = profile.data?.email;
  if (!email) return NextResponse.json({success: false, error: {code: "server_error", message: "Could not sign in"}}, {status: 500});
  try {
    await signInEmail(email);
  } catch {
    return NextResponse.json({success: false, error: {code: "server_error", message: "Could not sign in"}}, {status: 500});
  }
  const response = NextResponse.json({success: true, data: {ok: true}});
  response.cookies.set("drm_gallery_pass", "", {httpOnly: true, path: "/", maxAge: 0});
  return response;
}
