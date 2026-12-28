import {NextResponse} from "next/server";
import {licenseCommerceEnabled} from "@/lib/commerce/flag";
import {DEFAULT_SETTINGS} from "@/lib/commerce/defaults";
import {loadSettings} from "@/lib/commerce/store";

export async function GET() {
  const enabled = licenseCommerceEnabled();
  const settings = enabled ? await loadSettings().catch(() => DEFAULT_SETTINGS) : DEFAULT_SETTINGS;
  return NextResponse.json({
    success: true,
    data: {
      enabled,
      paidFloorCents: settings?.paid_floor_cents ?? 299,
      buyerCountry: settings?.buyer_country ?? "US",
    },
  });
}
