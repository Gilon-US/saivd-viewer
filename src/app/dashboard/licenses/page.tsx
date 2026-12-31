import {Suspense} from "react";
import {SellerLicensesPanel} from "@/components/commerce/SellerLicensesPanel";

export default function DashboardLicensesPage() {
  return (
    <Suspense fallback={<p>Loading license pricing…</p>}>
      <SellerLicensesPanel basePath="/dashboard" />
    </Suspense>
  );
}
