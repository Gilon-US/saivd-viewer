"use client";

import {useEffect, useState} from "react";
import {VideoPlayer} from "@/components/video/VideoPlayer";
import {visitorMessage} from "@/lib/drm/messages";

function aspectValue(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

function LibraryPreview({src, displayAspect}: {src: string; displayAspect: number | null}) {
  const [naturalAspect, setNaturalAspect] = useState<number | null>(null);
  const aspect = displayAspect ?? naturalAspect;

  return (
    <div
      className="relative overflow-hidden bg-black"
      style={
        aspect
          ? {
              aspectRatio: String(aspect),
              width: `min(100%, calc(6rem * ${aspect}))`,
              maxHeight: "6rem",
            }
          : {maxHeight: "6rem", width: "fit-content", maxWidth: "100%"}
      }>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        className={aspect ? "h-full w-full" : "max-h-24 max-w-full"}
        style={{objectFit: displayAspect ? "fill" : "contain"}}
        onLoad={(event) => {
          const img = event.currentTarget;
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            setNaturalAspect(img.naturalWidth / img.naturalHeight);
          }
        }}
      />
    </div>
  );
}

export function LibraryVideo({
  token,
  itemId,
  title,
  description,
  preview,
  displayAspect,
}: {
  token?: string;
  itemId: string;
  title: string;
  description: string;
  preview?: string | null;
  displayAspect?: number | null;
}) {
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [videoId, setVideoId] = useState<string | null>(null);
  const [playbackAspect, setPlaybackAspect] = useState<number | null>(aspectValue(displayAspect));
  const [message, setMessage] = useState<string | null>(null);
  const [verification, setVerification] = useState<"verifying" | "verified" | "failed" | null>(null);
  const [verifiedUserId, setVerifiedUserId] = useState<string | null>(null);
  const [codedAspect, setCodedAspect] = useState<number | null>(null);
  const frameAspect = aspectValue(playbackAspect) ?? aspectValue(displayAspect);
  const screenAspect = frameAspect ?? codedAspect;

  useEffect(() => {
    if (!mediaUrl || frameAspect) {
      setCodedAspect(null);
      return;
    }
    const onMeta = (event: Event) => {
      const video = event.target;
      if (!(video instanceof HTMLVideoElement) || video.videoWidth <= 0 || video.videoHeight <= 0) return;
      setCodedAspect(video.videoWidth / video.videoHeight);
    };
    document.addEventListener("loadedmetadata", onMeta, true);
    return () => document.removeEventListener("loadedmetadata", onMeta, true);
  }, [mediaUrl, frameAspect]);

  async function openView() {
    setMessage(null);
    const response = await fetch(token ? `/api/public/library/${encodeURIComponent(token)}/open` : "/api/public/library/open", {
      method: "POST",
      credentials: "include",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({itemId}),
    });
    const body = await response.json().catch(() => ({}));
    const openedVideoId = typeof body.videoId === "string" ? body.videoId : typeof body?.data?.videoId === "string" ? body.data.videoId : null;
    if (!response.ok || !body.mediaUrl || !openedVideoId) {
      setMessage(body?.error?.message || visitorMessage("not_found"));
      return;
    }
    setMediaUrl(body.mediaUrl);
    setVideoId(openedVideoId);
    setPlaybackAspect(aspectValue(body.displayAspect) ?? aspectValue(body?.data?.displayAspect) ?? aspectValue(displayAspect));
    setVerifiedUserId(null);
    setVerification("verifying");
  }

  function closeView() {
    setMediaUrl(null);
    setVideoId(null);
    setVerifiedUserId(null);
    setVerification(null);
    setPlaybackAspect(aspectValue(displayAspect));
  }

  return (
    <section className="flex min-w-0 w-full max-w-full flex-col gap-3">
      <h2 className="break-words text-xl font-semibold">{title}</h2>
      {preview ? <LibraryPreview src={preview} displayAspect={frameAspect} /> : null}
      {description ? <p className="text-sm text-gray-300">{description}</p> : null}
      {message ? <p>{message}</p> : null}
      {!mediaUrl ? (
        <button type="button" className="w-fit rounded bg-white px-4 py-2 text-black" onClick={() => void openView()}>
          Play
        </button>
      ) : (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
          <div
            className="relative"
            style={
              screenAspect
                ? {
                    aspectRatio: String(screenAspect),
                    width: `min(90vw, calc(90vh * ${screenAspect}))`,
                    maxHeight: "90vh",
                  }
                : {width: "min(90vw, 960px)", height: "min(90vh, 540px)"}
            }>
            <button
              type="button"
              aria-label="Close video player"
              onClick={closeView}
              className="absolute left-2 top-2 z-30 rounded bg-black/70 px-2 py-1 text-2xl leading-none text-white">
              ×
            </button>
            <VideoPlayer
              videoUrl={mediaUrl}
              videoId={videoId}
              isOpen
              embedded
              enableFrameAnalysis
              verificationStatus={verification}
              verifiedUserId={verifiedUserId}
              displayAspectRatio={frameAspect}
              onClose={closeView}
              onVerificationComplete={(status, userId) => {
                setVerification(status);
                setVerifiedUserId(userId);
              }}
            />
          </div>
        </div>
      )}
    </section>
  );
}
