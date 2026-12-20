import {NextRequest} from "next/server";
import {generatePresignedVideoUrl} from "@/lib/wasabi-urls";
import {resolveWatermarkedStorageKey} from "@/lib/video-playback-url";
import {openLicense, visitorCountry, mediaLifetimeSeconds} from "@/lib/drm/service";
import {publicJson, publicOptions, publicRefusal} from "@/lib/drm/public-response";

export async function OPTIONS() {
  return publicOptions();
}

export async function POST(request: NextRequest, context: {params: Promise<{token: string}>}) {
  const {token} = await context.params;
  const body = (await request.json().catch(() => ({}))) as {ticket?: string};
  let opened;
  try {
    opened = await openLicense(token, {
      country: visitorCountry(request.headers),
      ticket: typeof body.ticket === "string" ? body.ticket : null,
    });
  } catch {
    return publicRefusal("not_found");
  }
  if (!opened || opened.status !== "ok") return publicRefusal(opened?.status || "not_found");
  const kind = opened.kind === "image" ? "image" : "video";
  const key = resolveWatermarkedStorageKey({
    original_url: opened.storage_ref ?? null,
    processed_url: opened.storage_ref ?? null,
  });
  if (!key) return publicRefusal("not_found");
  const lifetime = mediaLifetimeSeconds(kind, opened.duration == null ? null : Number(opened.duration));
  let mediaUrl: string;
  try {
    mediaUrl = await generatePresignedVideoUrl(key, lifetime);
  } catch {
    return publicRefusal("not_found");
  }
  return publicJson({
    mediaUrl,
    mediaUrlExpiresAt: new Date(Date.now() + lifetime * 1000).toISOString(),
    ticket: opened.ticket,
  });
}
