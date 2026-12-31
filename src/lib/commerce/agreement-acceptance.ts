import {commerceDb} from "@/lib/commerce/store";

export function agreementAcceptanceKey(userId: string) {
  return `licensing_agreement_accepted:${userId}`;
}

export async function hasAcceptedLicensingAgreement(userId: string) {
  const {data} = await commerceDb().from("app_settings").select("value").eq("key", agreementAcceptanceKey(userId)).maybeSingle();
  return typeof data?.value === "string" && data.value.trim().length > 0;
}

export async function acceptLicensingAgreement(userId: string) {
  const {error} = await commerceDb().from("app_settings").upsert({
    key: agreementAcceptanceKey(userId),
    value: new Date().toISOString(),
    description: "When this seller accepted the licensing and billing agreement",
    updated_at: new Date().toISOString(),
    updated_by: userId,
  });
  if (error) throw new Error(error.message);
}
