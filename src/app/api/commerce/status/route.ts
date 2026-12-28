import {NextResponse} from "next/server";
import {licenseCommerceEnabled} from "@/lib/commerce/flag";
import {DEFAULT_SETTINGS} from "@/lib/commerce/defaults";
import {loadSettings} from "@/lib/commerce/store";
import {signedInUser, licenseBillingNow} from "@/lib/drm/manager";
import {hasAcceptedLicensingAgreement} from "@/lib/commerce/agreement-acceptance";
import {payoutBankReady} from "@/lib/commerce/payout-ready";

export async function GET() {
  const enabled = licenseCommerceEnabled();
  const settings = enabled ? await loadSettings().catch(() => DEFAULT_SETTINGS) : DEFAULT_SETTINGS;
  const user = await signedInUser();
  const billing = Boolean(enabled && user && (await licenseBillingNow(user.id)));
  return NextResponse.json({
    success: true,
    data: {
      enabled,
      billing,
      agreementAccepted: billing && user ? await hasAcceptedLicensingAgreement(user.id) : false,
      bankReady: billing && user ? await payoutBankReady(user.id) : false,
      paidFloorCents: settings?.paid_floor_cents ?? 99,
      buyerCountry: settings?.buyer_country ?? "US",
    },
  });
}
