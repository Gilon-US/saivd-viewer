import {NextResponse} from "next/server";
import {getPasswordPolicyError} from "@/lib/password-policy";
import {requireAdminUser} from "@/utils/admin";
import {requireStaff} from "@/utils/auth-roles";
import {writeAudit} from "@/utils/audit";
import {createServiceRoleClient} from "@/utils/supabase/admin";

function isDuplicateUserError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("already") ||
    lower.includes("registered") ||
    lower.includes("exists") ||
    lower.includes("duplicate")
  );
}

function passwordPolicyMessage(password: string): string | null {
  const error = getPasswordPolicyError(password);
  if (error === "Password must meet all requirements below") {
    return "Password must be at least 8 characters and include upper and lower case, a number, and a special character";
  }
  return error;
}

const CREATABLE_ROLES = ["user", "artist", "artist_admin", "admin", "network"] as const;
type CreatableRole = (typeof CREATABLE_ROLES)[number];

function isCreatableRole(value: unknown): value is CreatableRole {
  return typeof value === "string" && (CREATABLE_ROLES as readonly string[]).includes(value);
}

const USER_COLUMNS = "id, numeric_user_id, display_name, email, avatar_url, role, plan, plan_ends_at";
const USER_COLUMNS_NO_PLAN = "id, numeric_user_id, display_name, email, avatar_url, role";
const USER_COLUMNS_LEGACY = "id, display_name, email, role";

function isMissingColumn(error: {message?: string} | null, column: string): boolean {
  const message = (error?.message ?? "").toLowerCase();
  const missing = message.includes("does not exist") || message.includes("schema cache");
  return missing && message.includes(column);
}

function isMissingOptionalColumn(error: {message?: string} | null): boolean {
  return isMissingColumn(error, "numeric_user_id") || isMissingColumn(error, "avatar_url");
}

function isMissingPlanColumn(error: {message?: string} | null): boolean {
  return isMissingColumn(error, "plan");
}

function withStandardPlan<T extends Record<string, unknown>>(row: T) {
  return {...row, plan: "standard", plan_ends_at: null};
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const page = Math.max(parseInt(url.searchParams.get("page") || "1", 10) || 1, 1);
    const limit = Math.min(
      Math.max(parseInt(url.searchParams.get("limit") || "20", 10) || 20, 1),
      100
    );

    const {error: gateErr} = await requireAdminUser();
    if (gateErr)
      return NextResponse.json({success: false, error: gateErr.message}, {status: gateErr.status});

    const from = (page - 1) * limit;
    const to = from + limit - 1;
    const supabase = createServiceRoleClient();

    const listed = await supabase
      .from("profiles")
      .select(USER_COLUMNS, {count: "exact"})
      .range(from, to)
      .order("numeric_user_id", {ascending: true});

    let data = listed.data;
    let error = listed.error;
    let count = listed.count;

    if (isMissingPlanColumn(error)) {
      const withoutPlan = await supabase
        .from("profiles")
        .select(USER_COLUMNS_NO_PLAN, {count: "exact"})
        .range(from, to)
        .order("numeric_user_id", {ascending: true});
      data = (withoutPlan.data ?? []).map((row) => withStandardPlan(row as Record<string, unknown>)) as typeof data;
      error = withoutPlan.error;
      count = withoutPlan.count;
    }

    if (isMissingOptionalColumn(error) || isMissingPlanColumn(error)) {
      const legacy = await supabase
        .from("profiles")
        .select(USER_COLUMNS_LEGACY, {count: "exact"})
        .range(from, to)
        .order("email", {ascending: true});
      data = (legacy.data ?? []).map((row) =>
        withStandardPlan({...(row as Record<string, unknown>), numeric_user_id: null, avatar_url: null}),
      ) as typeof data;
      error = legacy.error;
      count = legacy.count;
    }

    if (error) {
      console.error("GET /api/admin/users:", error);
      return NextResponse.json({success: false, error: "Failed to fetch users"}, {status: 500});
    }

    return NextResponse.json({
      success: true,
      data: (data || []).map((row) =>
        typeof row.email === "string" && row.email.endsWith("@accounts.saivd.invalid")
          ? {...row, email: "Linked creator account"}
          : row,
      ),
      pagination: {
        page,
        limit,
        total: count ?? 0,
        totalPages: count ? Math.ceil(count / limit) : 0,
      },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({success: false, error: "Server error"}, {status: 500});
  }
}

// Staff creates a confirmed account. Only a superuser may assign Admin. Admin is capped at 3.
export async function POST(request: Request) {
  try {
    const gate = await requireStaff();
    if (gate.error) {
      return NextResponse.json({success: false, error: gate.error.message}, {status: gate.error.status});
    }

    const body = await request.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const displayName = typeof body?.display_name === "string" ? body.display_name.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    const requestedRole = body?.role == null || body.role === "" ? "user" : body.role;

    if (!email || !/\S+@\S+\.\S+/.test(email)) {
      return NextResponse.json({success: false, error: "Invalid email address"}, {status: 400});
    }
    if (displayName && (displayName.length < 2 || displayName.length > 50)) {
      return NextResponse.json(
        {success: false, error: "Display name must be between 2 and 50 characters"},
        {status: 400}
      );
    }
    const passwordError = passwordPolicyMessage(password);
    if (passwordError) {
      return NextResponse.json({success: false, error: passwordError}, {status: 400});
    }
    if (!isCreatableRole(requestedRole)) {
      return NextResponse.json({success: false, error: "Invalid role"}, {status: 400});
    }

    const svc = createServiceRoleClient();
    if (requestedRole === "admin") {
      const {count, error: countErr} = await svc
        .from("profiles")
        .select("id", {count: "exact", head: true})
        .eq("role", "admin");
      if (countErr) {
        console.error("POST /api/admin/users admin count:", countErr);
        return NextResponse.json({success: false, error: "Failed to create user"}, {status: 500});
      }
      if ((count ?? 0) >= 3) {
        return NextResponse.json({success: false, error: "admin cap reached (3)"}, {status: 409});
      }
    }

    const {data, error} = await svc.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error || !data.user) {
      if (error && isDuplicateUserError(error.message)) {
        return NextResponse.json({success: false, error: "This email is already registered"}, {status: 409});
      }
      console.error("POST /api/admin/users createUser:", error);
      return NextResponse.json({success: false, error: "Failed to create user"}, {status: 500});
    }

    if (displayName) {
      const {error: nameErr} = await svc
        .from("profiles")
        .update({display_name: displayName, updated_at: new Date().toISOString()})
        .eq("id", data.user.id);
      if (nameErr) console.error("POST /api/admin/users display_name:", nameErr);
    }

    if (requestedRole !== "user") {
      const {error: roleErr} = await svc
        .from("profiles")
        .update({role: requestedRole, updated_at: new Date().toISOString()})
        .eq("id", data.user.id);
      if (roleErr) {
        console.error("POST /api/admin/users role:", roleErr);
        await svc.auth.admin.deleteUser(data.user.id);
        return NextResponse.json({success: false, error: "Failed to set role"}, {status: 500});
      }
    }

    const read = await svc
      .from("profiles")
      .select(USER_COLUMNS)
      .eq("id", data.user.id)
      .maybeSingle();
    let profile = read.data;
    let profileErr = read.error;
    if (isMissingPlanColumn(profileErr)) {
      const withoutPlan = await svc
        .from("profiles")
        .select(USER_COLUMNS_NO_PLAN)
        .eq("id", data.user.id)
        .maybeSingle();
      profile = withoutPlan.data
        ? (withStandardPlan(withoutPlan.data as Record<string, unknown>) as typeof profile)
        : null;
      profileErr = withoutPlan.error;
    }
    if (isMissingOptionalColumn(profileErr) || isMissingPlanColumn(profileErr)) {
      const legacy = await svc
        .from("profiles")
        .select(USER_COLUMNS_LEGACY)
        .eq("id", data.user.id)
        .maybeSingle();
      profile = legacy.data
        ? (withStandardPlan({
            ...(legacy.data as Record<string, unknown>),
            numeric_user_id: null,
            avatar_url: null,
          }) as typeof profile)
        : null;
      profileErr = legacy.error;
    }
    if (profileErr) console.error("POST /api/admin/users profile read:", profileErr);

    try {
      await writeAudit({
        actorId: gate.user.id,
        action: "create_user",
        targetId: data.user.id,
        after: {email, role: requestedRole, display_name: displayName || null},
        request,
      });
    } catch (e) {
      console.warn("POST /api/admin/users audit failed:", e);
    }

    return NextResponse.json({
      success: true,
      data: profile ?? {
        id: data.user.id,
        numeric_user_id: null,
        display_name: displayName || email.split("@")[0],
        email,
        role: requestedRole,
      },
    });
  } catch (err) {
    console.error("Unexpected error in POST /api/admin/users:", err);
    return NextResponse.json({success: false, error: "Server error"}, {status: 500});
  }
}
