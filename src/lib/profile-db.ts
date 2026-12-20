import {DEFAULT_QR_OVERLAY_POSITION} from "@/lib/presentation-qr/position";
import {createServiceRoleClient} from "@/utils/supabase/admin";

export const PROFILE_COLUMNS_WITH_QR =
  "id, email, display_name, qr_overlay_position, role, plan, plan_ends_at, created_at, updated_at";

export const PROFILE_COLUMNS_LEGACY = "id, email, display_name, role, plan, plan_ends_at, created_at, updated_at";
const PROFILE_COLUMNS_WITH_QR_NO_PLAN =
  "id, email, display_name, qr_overlay_position, role, created_at, updated_at";
const PROFILE_COLUMNS_LEGACY_NO_PLAN = "id, email, display_name, role, created_at, updated_at";

export type ProfileRow = {
  id: string;
  email: string;
  display_name: string | null;
  qr_overlay_position: string;
  role: string;
  plan: string | null;
  plan_ends_at: string | null;
  created_at: string;
  updated_at: string;
};

function isMissingQrOverlayColumn(error: {message?: string} | null): boolean {
  const message = error?.message ?? "";
  return message.includes("qr_overlay_position") && message.includes("does not exist");
}

function isMissingPlanColumn(error: {message?: string} | null): boolean {
  const message = (error?.message ?? "").toLowerCase();
  return message.includes("plan") && (message.includes("does not exist") || message.includes("schema cache"));
}

function withStandardPlan(row: Record<string, unknown>): ProfileRow {
  return {
    ...(row as ProfileRow),
    plan: typeof row.plan === "string" ? row.plan : "standard",
    plan_ends_at: typeof row.plan_ends_at === "string" ? row.plan_ends_at : null,
  };
}

export async function fetchProfileForUser(userId: string) {
  const supabase = createServiceRoleClient();
  const withQr = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS_WITH_QR)
    .eq("id", userId)
    .single();

  if (!withQr.error && withQr.data) {
    return {data: withQr.data as ProfileRow, error: null};
  }

  if (isMissingPlanColumn(withQr.error)) {
    const withoutPlan = await supabase
      .from("profiles")
      .select(PROFILE_COLUMNS_WITH_QR_NO_PLAN)
      .eq("id", userId)
      .single();
    if (!withoutPlan.error && withoutPlan.data) {
      return {data: withStandardPlan(withoutPlan.data as unknown as Record<string, unknown>), error: null};
    }
    if (!isMissingQrOverlayColumn(withoutPlan.error)) {
      return {data: null, error: withoutPlan.error ?? withQr.error};
    }
  }

  if (!isMissingQrOverlayColumn(withQr.error) && !isMissingPlanColumn(withQr.error)) {
    return {data: withQr.data as ProfileRow | null, error: withQr.error};
  }

  const legacy = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS_LEGACY)
    .eq("id", userId)
    .single();

  if (!legacy.error && legacy.data) {
    return {
      data: {
        ...legacy.data,
        qr_overlay_position: DEFAULT_QR_OVERLAY_POSITION,
      } as ProfileRow,
      error: null,
    };
  }

  if (isMissingPlanColumn(legacy.error) || isMissingPlanColumn(withQr.error)) {
    const legacyWithoutPlan = await supabase
      .from("profiles")
      .select(PROFILE_COLUMNS_LEGACY_NO_PLAN)
      .eq("id", userId)
      .single();
    if (legacyWithoutPlan.error || !legacyWithoutPlan.data) {
      return {data: null, error: legacyWithoutPlan.error ?? legacy.error ?? withQr.error};
    }
    return {
      data: withStandardPlan({
        ...(legacyWithoutPlan.data as unknown as Record<string, unknown>),
        qr_overlay_position: DEFAULT_QR_OVERLAY_POSITION,
      }),
      error: null,
    };
  }

  return {data: null, error: legacy.error ?? withQr.error};
}

export async function updateProfileForUser(userId: string, updates: Record<string, unknown>) {
  const supabase = createServiceRoleClient();
  const attempt = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", userId)
    .select(PROFILE_COLUMNS_WITH_QR)
    .single();

  if (!attempt.error && attempt.data) {
    return {data: attempt.data as ProfileRow, error: null, qrColumnMissing: false};
  }

  if (!isMissingQrOverlayColumn(attempt.error) || updates.qr_overlay_position === undefined) {
    return {data: attempt.data as ProfileRow | null, error: attempt.error, qrColumnMissing: false};
  }

  const {qr_overlay_position: _qr, ...legacyUpdates} = updates;
  void _qr;

  if (Object.keys(legacyUpdates).length <= 1) {
    return {
      data: null,
      error: {
        message:
          "QR overlay preference is unavailable until migration 20260529100000_profiles_qr_overlay_position is applied.",
      },
      qrColumnMissing: true,
    };
  }

  const legacyAttempt = await supabase
    .from("profiles")
    .update(legacyUpdates)
    .eq("id", userId)
    .select(PROFILE_COLUMNS_LEGACY)
    .single();

  if (legacyAttempt.error || !legacyAttempt.data) {
    return {data: null, error: legacyAttempt.error ?? attempt.error, qrColumnMissing: true};
  }

  return {
    data: {
      ...legacyAttempt.data,
      qr_overlay_position: DEFAULT_QR_OVERLAY_POSITION,
    } as ProfileRow,
    error: null,
    qrColumnMissing: true,
  };
}
