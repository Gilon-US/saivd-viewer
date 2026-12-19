"use client";

import {useState} from "react";
import {VideoPlayer} from "@/components/video/VideoPlayer";
import {visitorMessage} from "@/lib/drm/messages";

export function LibraryVideo({token, itemId, title, description, preview}: {token: string; itemId: string; title: string; description: string; preview?: string | null}) {
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [verification, setVerification] = useState<"verifying" | "verified" | "failed" | null>(null);

  async function openView() {
    setMessage(null);
    const response = await fetch(`/api/public/library/${encodeURIComponent(token)}/open`, {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({itemId}),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || !body.mediaUrl) {
      setMessage(body?.error?.message || visitorMessage("not_found"));
      return;
    }
    setMediaUrl(body.mediaUrl);
    setVerification("verifying");
  }

  return (
    <section className="flex w-full max-w-full flex-col gap-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {preview ? <img src={preview} alt="" className="max-h-48 w-full object-contain" /> : null}
      {description ? <p className="text-sm text-gray-300">{description}</p> : null}
      {message ? <p>{message}</p> : null}
      {!mediaUrl ? (
        <button type="button" className="w-fit rounded bg-white px-4 py-2 text-black" onClick={() => void openView()}>
          Play
        </button>
      ) : (
        <div className="relative min-h-[240px] w-full">
          <VideoPlayer
            videoUrl={mediaUrl}
            isOpen
            embedded
            enableFrameAnalysis
            verificationStatus={verification}
            onClose={() => undefined}
            onVerificationComplete={(status) => setVerification(status)}
          />
        </div>
      )}
    </section>
  );
}
