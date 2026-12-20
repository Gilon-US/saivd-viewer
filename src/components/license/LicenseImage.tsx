"use client";

import {useEffect, useRef, useState} from "react";
import {verifyImageWatermarkRunner} from "@/lib/image-watermark-verification-runner";
import {decide, type Verdict} from "@/lib/media-verification-core";
import {creatorExists, creatorExistsSync} from "@/lib/creator-exists";
import {verificationBlockMessage} from "@/lib/verification-messages";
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

export function LicenseImage({token, title, description}: {token: string; title: string; description: string}) {
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "verifying" | "verified" | "failed">("loading");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [imgReady, setImgReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const ticket = readTicket(token);
        const response = await fetch(`/api/public/licenses/${encodeURIComponent(token)}/open`, {
          method: "POST",
          headers: {"Content-Type": "application/json"},
          body: JSON.stringify(ticket ? {ticket} : {}),
        });
        const body = await response.json().catch(() => ({}));
        if (cancelled) return;
        if (!response.ok || !body.mediaUrl) {
          setMessage(body?.error?.message || visitorMessage(body?.error?.code || "not_found"));
          setStatus("failed");
          return;
        }
        if (body.ticket) saveTicket(token, body.ticket);
        setMediaUrl(body.mediaUrl);
        setStatus("verifying");
      } catch {
        if (!cancelled) {
          setMessage(visitorMessage("not_found"));
          setStatus("failed");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (!mediaUrl || status !== "verifying" || !imgReady || !imgRef.current) return;
    let cancelled = false;
    (async () => {
      try {
        const result = await verifyImageWatermarkRunner({
          imageId: "license",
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
          if (cancelled) return;
          setVerdict(next);
          setStatus(next.verified ? "verified" : "failed");
        } else {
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
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-4 bg-black p-6 text-white">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {description ? <p className="text-sm text-gray-300">{description}</p> : null}
      {message ? <p>{message}</p> : null}
      {status === "verifying" ? <p>Verifying…</p> : null}
      {status === "failed" && !message ? <p>{verificationBlockMessage(verdict?.reason, null)}</p> : null}
      {mediaUrl ? (
        <div className="relative inline-block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={mediaUrl}
            alt="Verified image"
            crossOrigin="anonymous"
            onLoad={() => setImgReady(true)}
            onError={() => {
              setVerdict({verified: false, reason: "not_authentic", creatorNumericId: null});
              setStatus("failed");
            }}
            className="block max-h-[70vh] max-w-full"
            style={{visibility: covered ? "hidden" : "visible"}}
          />
          {covered ? <div className="absolute inset-0 bg-black" aria-hidden /> : null}
        </div>
      ) : null}
    </main>
  );
}
