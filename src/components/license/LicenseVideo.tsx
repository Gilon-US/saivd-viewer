"use client";

import {useEffect, useRef, useState} from "react";
import {VideoPlayer} from "@/components/video/VideoPlayer";
import {visitorMessage} from "@/lib/drm/messages";

const KEY = (token: string) => `drm-ticket:${token}`;

function readTicket(token: string): string | null {
  try {
    return localStorage.getItem(KEY(token));
  } catch {
    return null;
  }
}

function saveTicket(token: string, ticket: string) {
  try {
    localStorage.setItem(KEY(token), ticket);
  } catch {
    /* private mode */
  }
}

export function LicenseVideo({
  token,
  title,
  description,
  displayAspect,
  embedded,
}: {
  token: string;
  title: string;
  description: string;
  displayAspect: number | null;
  embedded?: boolean;
}) {
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [verification, setVerification] = useState<"verifying" | "verified" | "failed" | null>(null);
  const resumeAt = useRef(0);
  const retriedRef = useRef(false);

  async function openView(again: boolean) {
    setBusy(true);
    setMessage(null);
    try {
      const ticket = readTicket(token);
      const response = await fetch(`/api/public/licenses/${encodeURIComponent(token)}/open`, {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(ticket ? {ticket} : {}),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body.mediaUrl) {
        setMessage(body?.error?.message || visitorMessage(body?.error?.code || "not_found"));
        setMediaUrl(null);
        return;
      }
      if (body.ticket) saveTicket(token, body.ticket);
      setMediaUrl(body.mediaUrl);
      setVerification("verifying");
      if (again) retriedRef.current = true;
    } catch {
      setMessage(visitorMessage("not_found"));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!mediaUrl) return;
    const onError = (event: Event) => {
      const video = event.target;
      if (!(video instanceof HTMLVideoElement) || retriedRef.current) return;
      retriedRef.current = true;
      resumeAt.current = video.currentTime || 0;
      void openView(true);
    };
    const onReady = (event: Event) => {
      const video = event.target;
      if (!(video instanceof HTMLVideoElement) || resumeAt.current <= 0) return;
      video.currentTime = resumeAt.current;
      void video.play().catch(() => undefined);
    };
    document.addEventListener("error", onError, true);
    document.addEventListener("loadedmetadata", onReady, true);
    return () => {
      document.removeEventListener("error", onError, true);
      document.removeEventListener("loadedmetadata", onReady, true);
    };
  }, [mediaUrl]);

  return (
    <main className={embedded ? "flex h-screen flex-col bg-black text-white" : "mx-auto flex min-h-screen max-w-3xl flex-col gap-4 bg-black p-6 text-white"}>
      <h1 className="text-2xl font-semibold">{title}</h1>
      {description ? <p className="text-sm text-gray-300">{description}</p> : null}
      {message ? <p>{message}</p> : null}
      {!mediaUrl && !message ? (
        <button type="button" className="w-fit rounded bg-white px-4 py-2 text-black" disabled={busy} onClick={() => openView(false)}>
          Play
        </button>
      ) : null}
      {mediaUrl ? (
        <div className="relative min-h-[240px] flex-1">
          <VideoPlayer
            videoUrl={mediaUrl}
            isOpen
            embedded
            enableFrameAnalysis
            verificationStatus={verification}
            displayAspectRatio={displayAspect}
            onClose={() => undefined}
            onVerificationComplete={(status) => setVerification(status)}
          />
        </div>
      ) : null}
    </main>
  );
}
