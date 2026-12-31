import {NextResponse} from "next/server";
import {acceptLicensingAgreement, hasAcceptedLicensingAgreement} from "@/lib/commerce/agreement-acceptance";
import {commerceError, requireSeller} from "@/lib/commerce/gate";
import {licenseBillingNow} from "@/lib/drm/manager";
import {jsonError} from "@/lib/drm/manager";

export async function GET() {
  const gate = await requireSeller();
  if (gate.error) return gate.error;
  try {
    if (!(await licenseBillingNow(gate.user!.id))) {
      return jsonError(403, "premium_required", "Premium is required to create or change a license");
    }
    return NextResponse.json({success: true, data: {accepted: await hasAcceptedLicensingAgreement(gate.user!.id)}});
  } catch (err) {
    return commerceError(err);
  }
}

export async function POST() {
  const gate = await requireSeller();
  if (gate.error) return gate.error;
  try {
    if (!(await licenseBillingNow(gate.user!.id))) {
      return jsonError(403, "premium_required", "Premium is required to create or change a license");
    }
    await acceptLicensingAgreement(gate.user!.id);
    return NextResponse.json({success: true, data: {accepted: true}});
  } catch (err) {
    return commerceError(err);
  }
}
