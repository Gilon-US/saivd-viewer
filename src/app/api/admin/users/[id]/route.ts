import {NextRequest, NextResponse} from "next/server";
import {requireAdminUser} from "@/utils/admin";
import {requireRole} from "@/utils/auth-roles";
import {createServiceRoleClient} from "@/utils/supabase/admin";
import {isBootstrapSuperuserEmail} from "@/lib/bootstrap-superuser";
import {getAccountEmailChangeBlocker, normalizeAccountEmail, parseAccountEmail} from "@/lib/server-user-role";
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

const COLUMNS = `id, numeric_user_id, email, display_name, ${URL_KEYS.join(", ")}, role, plan, plan_ends_at`;
const COLUMNS_NO_PLAN = `id, numeric_user_id, email, display_name, ${URL_KEYS.join(", ")}, role`;
const COLUMNS_LEGACY = "id, email, display_name, role";

function isMissingColumn(error: {message?: string} | null, column: string): boolean {
  const message = (error?.message ?? "").toLowerCase();
  const missing = message.includes("does not exist") || message.includes("schema cache");
  return missing && message.includes(column);
}

function isMissingOptionalColumn(error: {message?: string} | null): boolean {
  return isMissingColumn(error, "numeric_user_id") || URL_KEYS.some((key) => isMissingColumn(error, key));
}

function isMissingPlanColumn(error: {message?: string} | null): boolean {
  return isMissingColumn(error, "plan");
}

type ProfileDetail = {
  id: string;
  numeric_user_id: number | null;
  email: string;
  display_name: string | null;
  avatar_url: string | null;
  twitter_url: string | null;
  instagram_url: string | null;
  facebook_url: string | null;
  youtube_url: string | null;
  tiktok_url: string | null;
  website_url: string | null;
  role: string;
  plan?: string | null;
  plan_ends_at?: string | null;
  updated_at?: string;
};

function textField(row: Record<string, unknown>, key: string): string | null {
  return typeof row[key] === "string" ? row[key] : null;
}

function asProfileDetail(row: unknown): ProfileDetail {
  const value = row && typeof row === "object" ? (row as Record<string, unknown>) : {};
  return {
    id: textField(value, "id") ?? "",
    numeric_user_id: typeof value.numeric_user_id === "number" ? value.numeric_user_id : null,
    email: textField(value, "email") ?? "",
    display_name: textField(value, "display_name"),
    avatar_url: textField(value, "avatar_url"),
    twitter_url: textField(value, "twitter_url"),
    instagram_url: textField(value, "instagram_url"),
    facebook_url: textField(value, "facebook_url"),
    youtube_url: textField(value, "youtube_url"),
    tiktok_url: textField(value, "tiktok_url"),
    website_url: textField(value, "website_url"),
    role: textField(value, "role") ?? "user",
    plan: textField(value, "plan"),
    plan_ends_at: textField(value, "plan_ends_at"),
    updated_at: textField(value, "updated_at") ?? undefined,
  };
}

export async function GET(_req: NextRequest, ctx: {params: Promise<{id: string}>}) {
  const {id} = await ctx.params;
  if (!isValidUUID(id)) return NextResponse.json({success: false, error: "Invalid user ID"}, {status: 400});

  const {error} = await requireAdminUser();
  if (error) return NextResponse.json({success: false, error: error.message}, {status: error.status});

  const svc = createServiceRoleClient();
  const authUser = await svc.auth.admin.getUserById(id);
  const shown = (email: string | null | undefined) =>
    email && email.endsWith("@accounts.saivd.invalid") ? "Linked creator account" : email;
  const withLogin = (row: ProfileDetail) => ({
    ...row,
    email: shown(row.email) || row.email,
    login_email: shown(authUser.data.user?.email ?? row.email),
  });
  const full = await svc.from("profiles").select(COLUMNS).eq("id", id).single();
  if (!full.error && full.data) {
    const storage = await svc
      .from("profiles")
      .select("storage_plan, storage_plan_source, storage_cap_bytes, pending_storage_plan")
      .eq("id", id)
      .maybeSingle();
    return NextResponse.json({success: true, data: {...withLogin(asProfileDetail(full.data)), ...(storage.data ?? {})}});
  }

  if (isMissingPlanColumn(full.error)) {
    const withoutPlan = await svc.from("profiles").select(COLUMNS_NO_PLAN).eq("id", id).single();
    if (!withoutPlan.error && withoutPlan.data) {
      return NextResponse.json({
        success: true,
        data: withLogin(asProfileDetail({...(withoutPlan.data as unknown as Record<string, unknown>), plan: "standard", plan_ends_at: null})),
      });
    }
  }

  if (isMissingOptionalColumn(full.error) || isMissingPlanColumn(full.error)) {
    const legacy = await svc.from("profiles").select(COLUMNS_LEGACY).eq("id", id).single();
    if (legacy.error || !legacy.data) {
      return NextResponse.json({success: false, error: "User not found"}, {status: 404});
    }
    return NextResponse.json({
      success: true,
      data: withLogin(asProfileDetail({...(legacy.data as unknown as Record<string, unknown>), plan: "standard", plan_ends_at: null})),
    });
  }

  return NextResponse.json({success: false, error: "User not found"}, {status: 404});
}

export async function PUT(request: NextRequest, ctx: {params: Promise<{id: string}>}) {
  const {id} = await ctx.params;
  if (!isValidUUID(id)) return NextResponse.json({success: false, error: "Invalid user ID"}, {status: 400});

  const body = (await request.json()) as Record<string, unknown>;
  const parsedLogin = parseAccountEmail(body.login_email);
  if (!parsedLogin.ok) return NextResponse.json({success: false, error: parsedLogin.error}, {status: 400});
  const parsedProfileEmail = parseAccountEmail(body.email);
  if (!parsedProfileEmail.ok) return NextResponse.json({success: false, error: parsedProfileEmail.error}, {status: 400});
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
  let before: ProfileDetail | null = !beforeFull.error && beforeFull.data ? asProfileDetail(beforeFull.data) : null;
  if (!before && isMissingOptionalColumn(beforeFull.error)) {
    const legacy = await svc.from("profiles").select(COLUMNS_LEGACY).eq("id", id).single();
    before = !legacy.error && legacy.data ? asProfileDetail(legacy.data) : null;
  }
  if (!before) return NextResponse.json({success: false, error: "User not found"}, {status: 404});

  const {data: actorProfile} = await svc.from("profiles").select("role").eq("id", user.id).maybeSingle();
  const authTarget = await svc.auth.admin.getUserById(id);
  const currentLogin = authTarget.data.user?.email ?? before.email ?? "";
  const currentProfileEmail = normalizeAccountEmail(before.email ?? "");
  const nextLogin = parsedLogin.email !== null && parsedLogin.email !== normalizeAccountEmail(currentLogin) ? parsedLogin.email : null;
  const nextProfileEmail =
    parsedProfileEmail.email !== null && parsedProfileEmail.email !== currentProfileEmail ? parsedProfileEmail.email : null;
  const emailBlock = getAccountEmailChangeBlocker({
    actorRole: actorProfile?.role,
    actorEmail: user.email,
    actorUserId: user.id,
    targetId: id,
    targetRole: before.role,
    targetLoginEmail: currentLogin,
    nextLoginEmail: nextLogin,
    nextProfileEmail,
  });
  if (emailBlock) return NextResponse.json({success: false, error: emailBlock}, {status: 403});

  if (nextLogin) {
    const {error: loginErr} = await svc.auth.admin.updateUserById(id, {email: nextLogin, email_confirm: true});
    if (loginErr) {
      const message = loginErr.message?.toLowerCase() ?? "";
      const duplicate = message.includes("already") || message.includes("registered") || message.includes("exists");
      return NextResponse.json(
        {success: false, error: duplicate ? "This login email is already registered" : "Failed to update login email"},
        {status: duplicate ? 409 : 500}
      );
    }
  }
  if (nextProfileEmail) updatePayload.email = nextProfileEmail;

  const wrote = await svc.from("profiles").update(updatePayload).eq("id", id).select(`${COLUMNS}, updated_at`).single();
  let after: ProfileDetail | null = !wrote.error && wrote.data ? asProfileDetail(wrote.data) : null;
  let updErr = wrote.error;

  if (!after && isMissingOptionalColumn(updErr)) {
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
    after = !legacyWrite.error && legacyWrite.data ? asProfileDetail(legacyWrite.data) : null;
    updErr = legacyWrite.error;
  }

  if (updErr || !after) {
    return NextResponse.json(
      {success: false, error: nextLogin ? "Login email was updated, but the profile was not" : "Failed to update"},
      {status: 500}
    );
  }

  try {
    await writeAudit({
      actorId: user.id,
      action: "edit_user_profile",
      targetId: id,
      before: {
        login_email: currentLogin,
        email: before.email,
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
        login_email: nextLogin ?? currentLogin,
        email: after.email,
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

  return NextResponse.json({success: true, data: {...after, login_email: nextLogin ?? currentLogin}});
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

  try {
    const {cancelStripeForUser} = await import("@/lib/billing/change-plan");
    await cancelStripeForUser(id);
  } catch (stripeErr) {
    console.error("Stripe cancel failed before user deletion:", stripeErr);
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
