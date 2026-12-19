import {licensePageInfo} from "@/lib/drm/license-info";
import {LicenseVideo} from "@/components/license/LicenseVideo";
import {visitorMessage} from "@/lib/drm/messages";

export const dynamic = "force-dynamic";

export default async function LicenseEmbedPage({params}: {params: Promise<{token: string}>}) {
  const {token} = await params;
  const info = await licensePageInfo(token).catch(() => null);
  if (!info || info.kind !== "video") {
    return (
      <main className="p-4">
        <p>{visitorMessage("not_found")}</p>
      </main>
    );
  }
  return <LicenseVideo token={token} title={info.title} description={info.description} displayAspect={info.displayAspect} embedded />;
}
