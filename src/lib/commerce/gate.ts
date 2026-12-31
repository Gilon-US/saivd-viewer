import {NextResponse} from "next/server";
import {licenseCommerceEnabled} from "@/lib/commerce/flag";
import {jsonError, signedInUser} from "@/lib/drm/manager";
import {requireStaff} from "@/utils/auth-roles";

export function commerceOff() {
  return jsonError(404, "commerce_off", "License commerce is off");
}

export async function requireSeller() {
  if (!licenseCommerceEnabled()) return {error: commerceOff(), user: null};
  const user = await signedInUser();
  if (!user) return {error: jsonError(401, "unauthorized", "Authentication required"), user: null};
  return {error: null, user};
}

export async function requireOps() {
  if (!licenseCommerceEnabled()) return {error: commerceOff(), user: null};
  const gate = await requireStaff();
  if (gate.error || !gate.user?.id) {
    return {
      error: NextResponse.json(
        {success: false, error: {code: gate.error?.status === 401 ? "unauthorized" : "forbidden", message: gate.error?.message ?? "Forbidden"}},
        {status: gate.error?.status ?? 403},
      ),
      user: null,
    };
  }
  return {error: null, user: gate.user};
}

export function commerceError(err: unknown) {
  const message = err instanceof Error ? err.message : "Request failed";
  const code = err instanceof Error ? (err as Error & {code?: string}).code : undefined;
  if (code === "inversion_warning") return jsonError(409, "inversion_warning", message);
  if (code === "bank_required" || message.includes("bank account")) return jsonError(403, "bank_required", message);
  if (code === "agreement_required" || message.includes("agreement")) return jsonError(403, "agreement_required", message);
  if (message.includes("Premium")) return jsonError(403, "premium_required", message);
  if (message.includes("not found") || message.includes("Work not found")) return jsonError(404, "not_found", message);
  if (message.includes("commerce is off")) return commerceOff();
  return jsonError(400, "validation_error", message);
}
