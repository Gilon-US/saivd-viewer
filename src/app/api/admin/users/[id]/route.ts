import {NextRequest, NextResponse} from "next/server";
import {requireAdminUser} from "@/utils/admin";
import {requireRole} from "@/utils/auth-roles";
import {createServiceRoleClient} from "@/utils/supabase/admin";
import {isBootstrapSuperuserEmail} from "@/lib/bootstrap-superuser";
import {writeAudit} from "@/utils/audit";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const isValidUUID = (id: string) => UUID_RE.test(id);

const URL_KEYS = [
  "avatar_url",
  "twitter_url",
  "instagram_url",
  "facebook_url",
  "youtube_url",
  "tiktok_url",
  "website_url",
] as const;

const COLUMNS = `id, numeric_user_id, email, display_name, ${URL_KEYS.join(", ")}, role`;
const COLUMNS_LEGACY = "id, email, display_name, role";

function isMissingOptionalColumn(error: {message?: string} | null): boolean {
  const message = (error?.message ?? "").toLowerCase();
  const missing = message.includes("does not exist") || message.includes("schema cache");
  if (!missing) return false;
  return message.includes("numeric_user_id") || URL_KEYS.some((key) => message.includes(key));
}

function withLegacyFields<T extends Record<string, unknown>>(row: T) {
  return {
    ...row,
    numeric_user_id: null,
    avatar_url: null,
    twitter_url: null,
    instagram_url: null,
    facebook_url: null,
    youtube_url: null,
    tiktok_url: null,
    website_url: null,
  };
}

export async function GET(_req: NextRequest, ctx: {params: Promise<{id: string}>}) {
  const {id} = await ctx.params;
  if (!isValidUUID(id)) return NextResponse.json({success: false, error: "Invalid user ID"}, {status: 400});

  const {error} = await requireAdminUser();
  if (error) return NextResponse.json({success: false, error: error.message}, {status: error.status});

  const svc = createServiceRoleClient();
  const full = await svc.from("profiles").select(COLUMNS).eq("id", id).single();
  if (!full.error && full.data) return NextResponse.json({success: true, data: full.data});

  if (isMissingOptionalColumn(full.error)) {
    const legacy = await svc.from("profiles").select(COLUMNS_LEGACY).eq("id", id).single();
    if (legacy.error || !legacy.data) {
      return NextResponse.json({success: false, error: "User not found"}, {status: 404});
    }
    return NextResponse.json({success: true, data: withLegacyFields(legacy.data)});
  }

  return NextResponse.json({success: false, error: "User not found"}, {status: 404});
}

export async function PUT(request: NextRequest, ctx: {params: Promise<{id: string}>}) {
  const {id} = await ctx.params;
  if (!isValidUUID(id)) return NextResponse.json({success: false, error: "Invalid user ID"}, {status: 400});

  const body = (await request.json()) as Record<string, unknown>;
  const displayName = body.display_name;
  if (
    displayName !== undefined &&
    displayName !== null &&
    (typeof displayName !== "string" || displayName.length < 2 || displayName.length > 50)
  ) {
    return NextResponse.json({success: false, error: "Display name must be 2–50 chars"}, {status: 400});
  }

  const urlRegex = /^(https?:\/\/)[^\s]+$/i;
  const updatePayload: Record<string, unknown> = {updated_at: new Date().toISOString()};
  if (displayName !== undefined) updatePayload.display_name = displayName;

  for (const key of URL_KEYS) {
    if (!(key in body)) continue;
    const value = body[key];
    if (value === null || value === "") {
      updatePayload[key] = null;
      continue;
    }
    if (typeof value !== "string" || value.length > 2048 || !urlRegex.test(value)) {
      return NextResponse.json({success: false, error: `Invalid URL for ${key}`}, {status: 400});
    }
    updatePayload[key] = value;
  }

  const {supabase, error: gateErr} = await requireAdminUser();
  if (gateErr) return NextResponse.json({success: false, error: gateErr.message}, {status: gateErr.status});

  const {
    data: {user},
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({success: false, error: "Auth required"}, {status: 401});

  const svc = createServiceRoleClient();
  const beforeFull = await svc.from("profiles").select(COLUMNS).eq("id", id).single();
  let before = beforeFull.data;
  let beforeErr = beforeFull.error;
  if (isMissingOptionalColumn(beforeErr)) {
    const legacy = await svc.from("profiles").select(COLUMNS_LEGACY).eq("id", id).single();
    before = legacy.data ? withLegacyFields(legacy.data) : null;
    beforeErr = legacy.error;
  }
  if (beforeErr || !before) return NextResponse.json({success: false, error: "User not found"}, {status: 404});

  const wrote = await svc.from("profiles").update(updatePayload).eq("id", id).select(`${COLUMNS}, updated_at`).single();
  let after = wrote.data;
  let updErr = wrote.error;

  if (isMissingOptionalColumn(updErr)) {
    const requestedUrl = URL_KEYS.some((key) => typeof updatePayload[key] === "string" && updatePayload[key]);
    if (requestedUrl) {
      return NextResponse.json(
        {success: false, error: "Avatar and social URL columns are not on this database yet"},
        {status: 503}
      );
    }
    for (const key of URL_KEYS) delete updatePayload[key];
    const legacyWrite = await svc
      .from("profiles")
      .update(updatePayload)
      .eq("id", id)
      .select(`${COLUMNS_LEGACY}, updated_at`)
      .single();
    after = legacyWrite.data ? {...withLegacyFields(legacyWrite.data), updated_at: legacyWrite.data.updated_at} : null;
    updErr = legacyWrite.error;
  }

  if (updErr || !after) return NextResponse.json({success: false, error: "Failed to update"}, {status: 500});

  try {
    await writeAudit({
      actorId: user.id,
      action: "edit_user_profile",
      targetId: id,
      before: {
        display_name: before.display_name,
        avatar_url: before.avatar_url,
        twitter_url: before.twitter_url,
        instagram_url: before.instagram_url,
        facebook_url: before.facebook_url,
        youtube_url: before.youtube_url,
        tiktok_url: before.tiktok_url,
        website_url: before.website_url,
      },
      after: {
        display_name: after.display_name,
        avatar_url: after.avatar_url,
        twitter_url: after.twitter_url,
        instagram_url: after.instagram_url,
        facebook_url: after.facebook_url,
        youtube_url: after.youtube_url,
        tiktok_url: after.tiktok_url,
        website_url: after.website_url,
      },
      request,
    });
  } catch (e) {
    console.error("audit failed (profile saved):", e);
  }

  return NextResponse.json({success: true, data: after});
}

export async function DELETE(request: NextRequest, ctx: {params: Promise<{id: string}>}) {
  const {id} = await ctx.params;
  if (!isValidUUID(id)) return NextResponse.json({success: false, error: "Invalid user ID"}, {status: 400});

  const {user, error} = await requireRole(["superuser"]);
  if (error) return NextResponse.json({success: false, error: error.message}, {status: error.status});
  if (id === user.id) return NextResponse.json({success: false, error: "Cannot delete yourself"}, {status: 400});

  const svc = createServiceRoleClient();
  const {data: target} = await svc.from("profiles").select("id, email, display_name, role").eq("id", id).single();
  if (!target) return NextResponse.json({success: false, error: "User not found"}, {status: 404});
  if (isBootstrapSuperuserEmail(target.email)) {
    return NextResponse.json({success: false, error: "Cannot delete the platform superuser"}, {status: 403});
  }

  const {error: delErr} = await svc.auth.admin.deleteUser(id);
  if (delErr) return NextResponse.json({success: false, error: "Failed to delete user"}, {status: 500});

  try {
    await writeAudit({
      actorId: user.id,
      action: "delete_user",
      targetId: id,
      before: {email: target.email, display_name: target.display_name, role: target.role},
      after: null,
      request,
    });
  } catch (e) {
    console.error("audit failed (user deleted):", e);
  }

  return NextResponse.json({success: true});
}
