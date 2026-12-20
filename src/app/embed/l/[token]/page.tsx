import {licensePageInfo} from "@/lib/drm/license-info";
import {LicenseVideo} from "@/components/license/LicenseVideo";
import {LicenseImage} from "@/components/license/LicenseImage";
import {visitorMessage} from "@/lib/drm/messages";

export const dynamic = "force-dynamic";

export default async function LicenseEmbedPage({params}: {params: Promise<{token: string}>}) {
  const {token} = await params;
  const info = await licensePageInfo(token).catch(() => null);
  if (!info) {
    return (
      <main className="p-4">
        <p>{visitorMessage("not_found")}</p>
      </main>
    );
  }
  if (info.kind === "image") return <LicenseImage token={token} title={info.title} description={info.description} />;
  return <LicenseVideo token={token} videoId={info.videoId} title={info.title} description={info.description} displayAspect={info.displayAspect} embedded />;
}
