"use client";

import {useEffect, useRef, useState} from "react";
import {verifyImageWatermarkRunner} from "@/lib/image-watermark-verification-runner";
import {decide, type Verdict} from "@/lib/media-verification-core";
import {creatorExists, creatorExistsSync} from "@/lib/creator-exists";
import {verificationBlockMessage} from "@/lib/verification-messages";
import {visitorMessage} from "@/lib/drm/messages";

export function LibraryImage({token, itemId, title, description}: {token: string; itemId: string; title: string; description: string}) {
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "verifying" | "verified" | "failed">("idle");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [imgReady, setImgReady] = useState(false);

  async function openView() {
    setStatus("verifying");
    const response = await fetch(`/api/public/library/${encodeURIComponent(token)}/open`, {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({itemId}),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || !body.mediaUrl) {
      setMessage(body?.error?.message || visitorMessage("not_found"));
      setStatus("failed");
      return;
    }
    setMediaUrl(body.mediaUrl);
  }

  useEffect(() => {
    if (!mediaUrl || status !== "verifying" || !imgReady || !imgRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        const result = await verifyImageWatermarkRunner({
          imageId: "library",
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
            setStatus(next.verified ? "verified" : "failed");
          }
        } else if (!cancelled) {
          setVerdict({verified: false, reason: "not_authentic", creatorNumericId: null});
          setStatus("failed");
        }
      } catch {
        if (!cancelled) {
          setVerdict({verified: false, reason: "not_authentic", creatorNumericId: null});
          setStatus("failed");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mediaUrl, status, imgReady]);

  const covered = status !== "verified";

  return (
    <section className="flex w-full max-w-full flex-col gap-3">
      <h2 className="text-xl font-semibold">{title}</h2>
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
        <div className="relative inline-block max-w-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={mediaUrl}
            alt="Verified image"
            crossOrigin="anonymous"
            onLoad={() => setImgReady(true)}
            onError={() => setStatus("failed")}
            className="block max-h-[70vh] max-w-full"
            style={{visibility: covered ? "hidden" : "visible"}}
          />
          {covered ? <div className="absolute inset-0 bg-black" aria-hidden /> : null}
        </div>
      ) : null}
    </section>
  );
}
