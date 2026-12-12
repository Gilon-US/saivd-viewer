"use client";

import {useEffect, useRef, useState, type RefObject} from "react";
import {imageViewProxyUrl} from "@/lib/image-verification-url";
import {getVerifyMode} from "@/lib/image-verify-mode";
import {
  verifyImageWatermarkRunner,
} from "@/lib/image-watermark-verification-runner";
import {
  type ImageVerificationFailReason,
  type ImageVerificationResult,
} from "@/lib/image-watermark-verification";
import {decide, type Verdict} from "@/lib/media-verification-core";
import {creatorExists, creatorExistsSync} from "@/lib/creator-exists";

export type ImageVerificationStatus = "idle" | "verifying" | "verified" | "failed";

async function verdictFromImageResult(verification: ImageVerificationResult): Promise<Verdict> {
  if (verification.ok) {
    await creatorExists(verification.numericUserId);
    return decide(
      {version: "image", creatorId: verification.numericUserId, signatureOk: true},
      {existingCreatorIds: creatorExistsSync, keyAvailable: true},
    );
  }
  if (verification.reason === "fetch_failed") {
    return {verified: false, reason: "service_unavailable", creatorNumericId: null};
  }
  if (verification.reason === "invalid_signature") {
    return {verified: false, reason: "modified_copy", creatorNumericId: null};
  }
  return {verified: false, reason: "not_authentic", creatorNumericId: null};
}

type UseImageWatermarkVerificationOptions = {
  enabled?: boolean;
  imgRef?: RefObject<HTMLImageElement | null>;
  /** Set true from the <img> onLoad handler before verification can use the img path. */
  imgReady?: boolean;
  fetchCredentials?: RequestCredentials;
  /** When set (e.g. presigned URL from grid), used instead of /api/images/{id}/view. */
  viewUrl?: string | null;
};

export function useImageWatermarkVerification(
  imageId: string | null | undefined,
  options?: UseImageWatermarkVerificationOptions,
) {
  const enabled = options?.enabled ?? true;
  const imgRef = options?.imgRef;
  const imgReady = options?.imgReady ?? false;
  const verifyUrl =
    options?.viewUrl?.trim() ??
    (imageId?.trim() ? imageViewProxyUrl(imageId.trim()) : null);
  const fetchCredentials =
    options?.fetchCredentials ??
    (verifyUrl?.startsWith("http") ? "omit" : "include");

  const [state, setState] = useState<ImageVerificationStatus>("idle");
  const [result, setResult] = useState<ImageVerificationResult | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const cancelRef = useRef<{cancelled: boolean}>({cancelled: false});

  useEffect(() => {
    cancelRef.current.cancelled = true;
    cancelRef.current = {cancelled: false};
    const tag = cancelRef.current;

    if (!enabled || !verifyUrl || !imageId?.trim()) {
      setState("idle");
      setResult(null);
      setVerdict(null);
      return;
    }

    const needsImg = getVerifyMode() !== "blob";
    if (needsImg && !imgReady) {
      setState("verifying");
      setResult(null);
      setVerdict(null);
      return;
    }

    const controller = new AbortController();
    setState("verifying");
    setResult(null);
    setVerdict(null);

    (async () => {
      try {
        const verification = await verifyImageWatermarkRunner({
          imageId: imageId.trim(),
          img: imgRef?.current ?? null,
          viewUrl: verifyUrl,
          fetchCredentials,
          signal: controller.signal,
        });
        if (tag.cancelled) return;
        const v = await verdictFromImageResult(verification);
        if (tag.cancelled) return;
        setResult(verification);
        setVerdict(v);
        setState(v.verified ? "verified" : "failed");
      } catch (e) {
        if (tag.cancelled) return;
        setResult({
          ok: false,
          reason: "malformed",
          detail: e instanceof Error ? e.message : String(e),
        });
        setVerdict({verified: false, reason: "not_authentic", creatorNumericId: null});
        setState("failed");
      }
    })();

    return () => {
      tag.cancelled = true;
      controller.abort();
    };
  }, [verifyUrl, enabled, imageId, imgReady, imgRef, fetchCredentials]);

  const verifiedUserId =
    verdict?.verified && verdict.creatorNumericId != null ? verdict.creatorNumericId : null;
  const failReason: ImageVerificationFailReason | null =
    result && !result.ok ? result.reason : null;

  return {
    verifiedUserId,
    isVerificationFailed: state === "failed",
    verificationStatus: state,
    failReason,
    result,
    verdict,
  };
}
