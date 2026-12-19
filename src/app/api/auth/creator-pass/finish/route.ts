import {randomBytes} from "node:crypto";
import {NextRequest, NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {createServiceRoleClient} from "@/utils/supabase/admin";
import {openPassCookie, placeholderEmail, type CreatorPass} from "@/lib/drm/creator-pass";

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

function clearPass(response: NextResponse) {
  response.cookies.set("drm_gallery_pass", "", {httpOnly: true, path: "/", maxAge: 0});
  return response;
}

async function ensureGalleryUser(claims: CreatorPass) {
  const svc = createServiceRoleClient();
  const existing = await svc.from("creator_links").select("user_id").eq("creator_id", claims.sub).maybeSingle();
  let userId = existing.data?.user_id as string | undefined;
  if (userId) {
    const profile = await svc.from("profiles").select("role").eq("id", userId).maybeSingle();
    if (profile.data?.role && STAFF.has(profile.data.role)) return {error: "staff" as const};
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
      if (!userId) return {error: "server" as const};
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
        if (!userId) return {error: "server" as const};
      }
    }
  }
  await svc
    .from("profiles")
    .update({
      display_name: claims.name,
      plan: claims.plan === "premium" ? "premium" : "standard",
      plan_ends_at: claims.plan === "premium" ? claims.planEndsAt : null,
    })
    .eq("id", userId);
  const profile = await svc.from("profiles").select("email, role").eq("id", userId).maybeSingle();
  if (profile.data?.role && STAFF.has(profile.data.role)) return {error: "staff" as const};
  if (!profile.data?.email) return {error: "server" as const};
  return {userId, email: profile.data.email as string};
}

export async function POST(request: NextRequest) {
  const claims = openPassCookie(request.cookies.get("drm_gallery_pass")?.value);
  if (!claims) return NextResponse.json({success: false, error: {code: "invalid_pass", message: "This gallery pass was refused"}}, {status: 403});
  const body = (await request.json().catch(() => ({}))) as {action?: string};
  const action = body.action || "";
  const supabase = await createClient();
  const {
    data: {user},
  } = await supabase.auth.getUser();
  const svc = createServiceRoleClient();

  if (user) {
    const current = await svc.from("profiles").select("role, display_name, email").eq("id", user.id).maybeSingle();
    if (current.data?.role && STAFF.has(current.data.role)) {
      return clearPass(NextResponse.json({success: false, error: {code: "forbidden", message: "A staff account cannot be opened with a pass"}}, {status: 403}));
    }
    const linked = await svc.from("creator_links").select("user_id").eq("creator_id", claims.sub).maybeSingle();
    if (linked.data?.user_id !== user.id) {
      if (action === "cancel") {
        return clearPass(NextResponse.json({success: true, data: {cancelled: true}}));
      }
      if (action !== "switch" && action !== "link") {
        const mine = await svc.from("creator_links").select("creator_id").eq("user_id", user.id).maybeSingle();
        const canLink = !mine.data && !linked.data?.user_id;
        return NextResponse.json({
          success: true,
          data: {
            needsChoice: true,
            currentName: current.data?.display_name || "Signed-in account",
            creatorName: claims.name,
            canLink,
          },
        });
      }
      if (action === "link") {
        const mine = await svc.from("creator_links").select("creator_id").eq("user_id", user.id).maybeSingle();
        if (mine.data || linked.data?.user_id) {
          return NextResponse.json({success: false, error: {code: "forbidden", message: "This account cannot be linked"}}, {status: 403});
        }
        const inserted = await svc.from("creator_links").insert({creator_id: claims.sub, user_id: user.id});
        if (inserted.error) {
          return NextResponse.json({success: false, error: {code: "forbidden", message: "This account cannot be linked"}}, {status: 403});
        }
        await svc
          .from("profiles")
          .update({
            plan: claims.plan === "premium" ? "premium" : "standard",
            plan_ends_at: claims.plan === "premium" ? claims.planEndsAt : null,
          })
          .eq("id", user.id);
        return clearPass(NextResponse.json({success: true, data: {ok: true}}));
      }
    }
  }

  const gallery = await ensureGalleryUser(claims);
  if ("error" in gallery) {
    const status = gallery.error === "staff" ? 403 : 500;
    return clearPass(NextResponse.json({success: false, error: {code: gallery.error === "staff" ? "forbidden" : "server_error", message: "This gallery pass was refused"}}, {status}));
  }
  try {
    await signInEmail(gallery.email);
  } catch {
    return NextResponse.json({success: false, error: {code: "server_error", message: "Could not sign in"}}, {status: 500});
  }
  return clearPass(NextResponse.json({success: true, data: {ok: true}}));
}
