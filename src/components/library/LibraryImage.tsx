"use client";

import {useEffect, useRef, useState} from "react";
import {verifyImageWatermarkRunner} from "@/lib/image-watermark-verification-runner";
import {decide, type Verdict} from "@/lib/media-verification-core";
import {creatorExists, creatorExistsSync} from "@/lib/creator-exists";
import {verificationBlockMessage} from "@/lib/verification-messages";
import {visitorMessage} from "@/lib/drm/messages";
import {PresentationQrFlipButton} from "@/components/presentation/PresentationQrFlipButton";
import {useCreatorQrOverlayPosition} from "@/hooks/useCreatorQrOverlayPosition";

export function LibraryImage({token, itemId, title, description, preview}: {token?: string; itemId: string; title: string; description: string; preview?: string | null}) {
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [imageId, setImageId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "verifying" | "verified" | "failed">("idle");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [verifiedUserId, setVerifiedUserId] = useState<number | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [imgReady, setImgReady] = useState(false);
  const {position: qrOverlayPosition, logoUrl: creatorLogoUrl} = useCreatorQrOverlayPosition(verifiedUserId);

  async function openView() {
    setStatus("verifying");
    setMessage(null);
    setVerifiedUserId(null);
    setImgReady(false);
    const response = await fetch(token ? `/api/public/library/${encodeURIComponent(token)}/open` : "/api/public/library/open", {
      method: "POST",
      credentials: "include",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({itemId}),
    });
    const body = await response.json().catch(() => ({}));
    const openedImageId = typeof body.imageId === "string" ? body.imageId : typeof body?.data?.imageId === "string" ? body.data.imageId : null;
    if (!response.ok || !body.mediaUrl || !openedImageId) {
      setMessage(body?.error?.message || visitorMessage("not_found"));
      setStatus("failed");
      return;
    }
    setMediaUrl(body.mediaUrl);
    setImageId(openedImageId);
  }

  function closeView() {
    setMediaUrl(null);
    setImageId(null);
    setVerifiedUserId(null);
    setVerdict(null);
    setImgReady(false);
    setMessage(null);
    setStatus("idle");
  }

  useEffect(() => {
    if (!mediaUrl || status !== "verifying" || !imgReady || !imgRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        const result = await verifyImageWatermarkRunner({
          imageId: imageId || "library",
          img: imgRef.current,
          viewUrl: mediaUrl,
          fetchCredentials: "omit",
        });
        if (cancelled) return;
        if (result.ok) {
          await creatorExists(result.numericUserId);
          const next = decide(
            {version: "image", creatorId: result.numericUserId, signatureOk: true},
            {existingCreatorIds: creatorExistsSync, keyAvailable: true},
          );
          if (!cancelled) {
            setVerdict(next);
            setVerifiedUserId(next.verified && next.creatorNumericId != null ? next.creatorNumericId : null);
            setStatus(next.verified ? "verified" : "failed");
          }
        } else if (!cancelled) {
          setVerdict({verified: false, reason: "not_authentic", creatorNumericId: null});
          setVerifiedUserId(null);
          setStatus("failed");
        }
      } catch {
        if (!cancelled) {
          setVerdict({verified: false, reason: "not_authentic", creatorNumericId: null});
          setVerifiedUserId(null);
          setStatus("failed");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mediaUrl, status, imgReady, imageId]);

  const covered = status !== "verified";

  return (
    <section className="flex min-w-0 w-full max-w-full flex-col gap-3">
      <h2 className="break-words text-xl font-semibold">{title}</h2>
      {preview ? (
        <div className="w-fit max-w-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="" className="block max-w-full object-contain" style={{maxHeight: "6rem"}} />
        </div>
      ) : null}
      {description ? <p className="text-sm text-gray-300">{description}</p> : null}
      {message ? <p>{message}</p> : null}
      {status === "idle" ? (
        <button type="button" className="w-fit rounded bg-white px-4 py-2 text-black" onClick={() => void openView()}>
          Open image
        </button>
      ) : null}
      {status === "verifying" ? <p>Verifying…</p> : null}
      {status === "failed" && !message ? <p>{verificationBlockMessage(verdict?.reason, null)}</p> : null}
      {mediaUrl ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
          <div className="relative inline-block w-fit max-w-[90vw]">
            <button
              type="button"
              aria-label="Close image"
              onClick={closeView}
              className="absolute left-2 top-2 z-30 rounded bg-black/70 px-2 py-1 text-2xl leading-none text-white">
              ×
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={imgRef}
              src={mediaUrl}
              alt="Verified image"
              crossOrigin="anonymous"
              onLoad={() => setImgReady(true)}
              onError={() => setStatus("failed")}
              className="block max-h-[90vh] max-w-[90vw]"
              style={{visibility: covered ? "hidden" : "visible"}}
            />
            {covered ? <div className="absolute inset-0 bg-black" aria-hidden /> : null}
            {status === "verified" && verifiedUserId !== null && imageId ? (
              <PresentationQrFlipButton
                numericUserId={verifiedUserId}
                mediaKind="image"
                mediaId={imageId}
                enabled
                position={qrOverlayPosition}
                logoUrl={creatorLogoUrl}
              />
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
