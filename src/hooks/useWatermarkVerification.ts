"use client";

import {useEffect, useRef, useState} from "react";
import {
  decodeNumericUserIdDiagnosticsFromLuma,
  importPublicKeyFromPem
} from "@/lib/watermark-verification";
import {
  disposeWasmVerificationSession,
  getFrameYFromWasm,
  getFrameYuvFromWasm,
  getWasmVideoTrackInfo,
  prewarmWasmVerificationSession,
  scheduleDisposeWasmVerificationSession,
  WASM_SESSION_KEEPALIVE_MS,
  type WasmKeyframe,
} from "@/lib/wasm-watermark-verification-client";
import {acceptV3Reading, type AcceptedV3} from "@/lib/v3-recognition";
import {readFrameV3, verifyV3Signature, type V3FrameReading} from "@/lib/watermark-v3";
import {sampleKeyframesPerWindow} from "@/lib/keyframe-sampling";
import {isParallelKeyFetchEnabled} from "@/lib/video-perf-flags";
import {flushVideoBeacon, markVideo, type VideoVerifyPhase} from "@/lib/perf/video-verify-marks";
import {decide, v2Running, type Verdict} from "@/lib/media-verification-core";
import {creatorExists, creatorExistsSync, markCreatorExists} from "@/lib/creator-exists";
import {decodeLegacyUserIdFromLuma} from "@/lib/watermark-legacy";

export type WatermarkVerificationStatus = "idle" | "verifying" | "verified" | "failed";
/** Watermark format detected for the current video: v3 / v2 / legacy. */
export type WatermarkFormat = "v2" | "v3" | "legacy";

/**
 * Ongoing (post-bootstrap) verification policy. Keyframes are the watermarked frames (backend forces an
 * IDR on every watermarked frame), so the queue reads keyframes from the MP4 sample table.
 */
/** A keyframe the playhead has reached must be verified within this much wall-clock playing time. */
export const KEYFRAME_VERIFY_DEADLINE_MS = 6000;
/** Soft pause if no keyframe could be checked for this long while playing (Stage 5b). */
export const CHECKING_STALL_MS = 30_000;
/** Decode-error retry backoff (Stage 5b). */
export const DECODE_RETRY_BACKOFF_MS = [1000, 2000, 4000] as const;
/** How far ahead of the playhead (media seconds) the queue verifies keyframes. */
export const KEYFRAME_VERIFY_LOOKAHEAD_S = 4;
/** Tolerance between MP4 sample times and presented media times. */
const KEYFRAME_TIME_EPSILON_S = 0.05;
const QUEUE_IDLE_POLL_MS = 200;
const DEADLINE_TICK_MS = 250;

type KeyframeCheckResult = "verified" | "failed" | "error";
export type VerificationProgressPhase =
  | "prewarm"
  | "session_init"
  | "moov_parse"
  | "ffmpeg_load"
  | "frame_decode"
  | "key_fetch"
  | "rsa_verify"
  | "finalizing";
export type VerificationProgress = {
  phase: VerificationProgressPhase;
  detail?: string;
  ts: number;
};

/** Diagnostic events for the /testing page (timings, per-keyframe results). Not used in normal playback. */
export type VerificationDebugEvent =
  | {
      type: "bootstrap";
      format: WatermarkFormat;
      userId: number;
      frameIndex: number;
      /** Bootstrap-frame RSA result for diagnostics only (not a decide input). null = not checked. */
      bootstrapRsa: boolean | null;
      elapsedMs: number;
    }
  | {type: "bootstrap_failed"; reason: string; elapsedMs: number}
  | {
      type: "queue_started";
      format: WatermarkFormat;
      frameCount: number;
      /** Keyframes the queue will check (v3: one per ~0.5 s window; v2: all). */
      keyframes: number;
      /** All keyframes after frame 0. */
      totalKeyframes: number;
    }
  | {
      type: "keyframe";
      format: WatermarkFormat;
      index: number;
      time: number;
      result: "verified" | "skipped" | "failed";
      reason: string;
      checkMs: number;
      mediaTime: number;
    }
  | {type: "seek"; mediaTime: number; floorTime: number}
  | {type: "failed"; reason: string; detail?: Record<string, unknown>};

type UseWatermarkVerificationOptions = {
  enabled: boolean;
  videoId?: string | null;
  onVerificationComplete?: (status: "verified" | "failed", userId: string | null) => void;
  onVerificationProgress?: (progress: VerificationProgress) => void;
  /** Diagnostics hook for the /testing page. */
  onDebugEvent?: (event: VerificationDebugEvent) => void;
  /**
   * Testing only: use this PEM instead of fetching the creator's key from the SAIVD API
   * (for files signed with a test key). Never set in normal playback.
   */
  publicKeyPemOverride?: string | null;
};

const SESSION_KEEPALIVE_TTL_MS = WASM_SESSION_KEEPALIVE_MS;

/** sessionStorage cache of creator public keys to avoid refetching across video plays.
 *  Keys are public-by-design; sessionStorage scope is per-tab and clears on close.
 *  Cache poisoning requires XSS, in which case verification is already trivially
 *  bypassable via direct DOM manipulation — the cache is not the weakest link.
 *  TTL bounds the impact of legitimate key rotation; clearCachedPem() lets callers
 *  invalidate on signature-verify failure and retry once. */
const PUBLIC_KEY_CACHE_PREFIX = "saivd-pubkey-v1:";
const PUBLIC_KEY_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

type CachedKey = {pem: string; fetchedAt: number};

function isLikelyValidPem(pem: unknown): pem is string {
  return (
    typeof pem === "string" &&
    pem.includes("-----BEGIN PUBLIC KEY-----") &&
    pem.includes("-----END PUBLIC KEY-----") &&
    pem.length < 4096 // sanity bound — RSA-4096 PEMs are ~800 bytes
  );
}

function readCachedPem(numericUserId: number): string | null {
  try {
    const raw = sessionStorage.getItem(`${PUBLIC_KEY_CACHE_PREFIX}${numericUserId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedKey;
    if (!parsed || typeof parsed.fetchedAt !== "number") return null;
    if (Date.now() - parsed.fetchedAt > PUBLIC_KEY_CACHE_TTL_MS) return null;
    if (!isLikelyValidPem(parsed.pem)) return null;
    return parsed.pem;
  } catch {
    return null;
  }
}

function writeCachedPem(numericUserId: number, pem: string): void {
  if (!isLikelyValidPem(pem)) return;
  try {
    const value: CachedKey = {pem, fetchedAt: Date.now()};
    sessionStorage.setItem(`${PUBLIC_KEY_CACHE_PREFIX}${numericUserId}`, JSON.stringify(value));
  } catch {
    /* sessionStorage may be unavailable in sandboxed embed contexts; silently skip */
  }
}

/** Invalidate a cached public key. Call this after RSA verify fails to handle
 *  legitimate key rotation and to recover from any cache poisoning, then retry
 *  the fetch with bypassCache:true once before declaring the video unverified. */
export function clearCachedPublicKey(numericUserId: number): void {
  try {
    sessionStorage.removeItem(`${PUBLIC_KEY_CACHE_PREFIX}${numericUserId}`);
  } catch {
    /* ignore */
  }
}

/**
 * Fetch public key PEM from external SAIVD API by numeric_user_id.
 * Returns from sessionStorage cache when available and valid; otherwise fetches
 * fresh and writes the cache.
 */
async function fetchPublicKeyPemFromSaivd(
  numericUserId: number,
  options: {bypassCache?: boolean} = {}
): Promise<string> {
  if (!options.bypassCache) {
    const cached = readCachedPem(numericUserId);
    if (cached) return cached;
  }

  const SAIVD_API_ORIGIN =
    process.env.NEXT_PUBLIC_SAIVD_API_URL ?? "https://saivd.netlify.app";
  const res = await fetch(`${SAIVD_API_ORIGIN}/api/users/${numericUserId}/public-key`, {
    credentials: "omit",
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.error?.message ?? `Failed to fetch public key: ${res.status}`);
  }
  const data = await res.json();
  if (!data.success || !data.data?.public_key_pem) {
    throw new Error("Invalid public key response");
  }
  if (!isLikelyValidPem(data.data.public_key_pem)) {
    throw new Error("Invalid public key format");
  }
  writeCachedPem(numericUserId, data.data.public_key_pem);
  return data.data.public_key_pem;
}

/**
 * Frame 0 is the only frame with right-side data that can be read without the RSA key. We extract
 * the user ID from frame 0 (no key) via WebCodecs (demux → decode → Y plane). Canvas path is
 * disabled; verification fails if WebCodecs/WASM demuxer is unavailable.
 */
export function useWatermarkVerification(
  videoRef: React.RefObject<HTMLVideoElement | null>,
  videoUrl: string | null,
  options: UseWatermarkVerificationOptions
) {
  const {enabled, videoId, onVerificationComplete, onVerificationProgress, onDebugEvent, publicKeyPemOverride} =
    options;
  const onDebugEventRef = useRef<typeof onDebugEvent>(onDebugEvent);
  onDebugEventRef.current = onDebugEvent;
  const publicKeyPemOverrideRef = useRef<string | null>(publicKeyPemOverride ?? null);
  publicKeyPemOverrideRef.current = publicKeyPemOverride ?? null;
  const emitDebug = (event: VerificationDebugEvent) => onDebugEventRef.current?.(event);
  /** The creator's PEM: the testing override when set, else the SAIVD API (cached). */
  const getPublicKeyPem = (numericUserId: number, opts: {bypassCache?: boolean} = {}): Promise<string> =>
    publicKeyPemOverrideRef.current
      ? Promise.resolve(publicKeyPemOverrideRef.current)
      : fetchPublicKeyPemFromSaivd(numericUserId, opts);
  const [status, setStatus] = useState<WatermarkVerificationStatus>("idle");
  const [verifiedUserId, setVerifiedUserId] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [checkingPause, setCheckingPause] = useState(false);
  const publicKeyRef = useRef<CryptoKey | null>(null);
  const callbackFiredRef = useRef(false);
  const verifiedFrameIndicesRef = useRef<Set<number>>(new Set());
  const onVerificationCompleteRef = useRef<typeof onVerificationComplete>(onVerificationComplete);
  const verificationSessionKeyRef = useRef<string | null>(null);
  const verificationStartedRef = useRef(false);
  const prewarmStartedRef = useRef(false);
  const onVerificationProgressRef = useRef<typeof onVerificationProgress>(onVerificationProgress);
  const lastProgressRef = useRef<{phase: VerificationProgressPhase; detail?: string} | null>(null);
  const [watermarkFormat, setWatermarkFormat] = useState<WatermarkFormat | null>(null);
  const watermarkFormatRef = useRef<WatermarkFormat | null>(null);
  /** User id decoded at bootstrap (v3 creator / v2–legacy seed). */
  const bootstrapUserIdRef = useRef<number | null>(null);
  /** Clear-cache-and-refetch of the public key is allowed once per video (key rotation / stale cache). */
  const keyRefreshUsedRef = useRef(false);
  const v2IdsRef = useRef<(number | null)[]>([]);
  const v3SigOkRef = useRef<boolean[]>([]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const debugLog = (...args: any[]) => {
    console.log("[WatermarkVerify]", ...args);
  };

  useEffect(() => {
    onVerificationCompleteRef.current = onVerificationComplete;
  }, [onVerificationComplete]);
  useEffect(() => {
    onVerificationProgressRef.current = onVerificationProgress;
  }, [onVerificationProgress]);

  const emitProgress = (phase: VerificationProgressPhase, detail?: string) => {
    if (
      lastProgressRef.current &&
      lastProgressRef.current.phase === phase &&
      lastProgressRef.current.detail === detail
    ) {
      return;
    }
    lastProgressRef.current = {phase, detail};
    if (videoId && phase !== "prewarm") {
      markVideo(videoId, phase as VideoVerifyPhase);
    }
    onVerificationProgressRef.current?.({phase, detail, ts: Date.now()});
  };

  useEffect(() => {
    if (!enabled || !videoUrl) return;
    if (prewarmStartedRef.current && verificationSessionKeyRef.current === videoUrl) return;
    prewarmStartedRef.current = true;
    verificationSessionKeyRef.current = videoUrl;
    const t0 = performance.now();
    emitProgress("prewarm", "Warming verification engine");
    void prewarmWasmVerificationSession(videoUrl).finally(() => {
      console.log("[Frame0Decode] Prewarm complete", {
        prewarmMs: Math.round(performance.now() - t0),
      });
    });
  }, [enabled, videoUrl]);

  useEffect(() => {
    debugLog("Effect start", {enabled, hasVideoUrl: !!videoUrl});
    if (!videoUrl) {
      setStatus("idle");
      setVerifiedUserId(null);
      setVerdict(null);
      setCheckingPause(false);
      callbackFiredRef.current = false;
      verificationStartedRef.current = false;
      verificationSessionKeyRef.current = null;
      publicKeyRef.current = null;
      prewarmStartedRef.current = false;
      verifiedFrameIndicesRef.current = new Set();
      lastProgressRef.current = null;
      watermarkFormatRef.current = null;
      setWatermarkFormat(null);
      bootstrapUserIdRef.current = null;
      keyRefreshUsedRef.current = false;
      v2IdsRef.current = [];
      v3SigOkRef.current = [];
      scheduleDisposeWasmVerificationSession(SESSION_KEEPALIVE_TTL_MS);
      return;
    }
    if (!enabled) {
      // Keep warmed session alive while player remains open and URL is stable.
      return;
    }

    const sessionKey = videoUrl;
    if (verificationSessionKeyRef.current !== sessionKey) {
      verificationSessionKeyRef.current = sessionKey;
      verificationStartedRef.current = false;
      callbackFiredRef.current = false;
      verifiedFrameIndicesRef.current = new Set();
      watermarkFormatRef.current = null;
      setWatermarkFormat(null);
      bootstrapUserIdRef.current = null;
      keyRefreshUsedRef.current = false;
      v2IdsRef.current = [];
      v3SigOkRef.current = [];
      setVerdict(null);
    }
    if (verificationStartedRef.current) {
      debugLog("Skipping duplicate bootstrap verification in same session", {sessionKey});
      return;
    }
    verificationStartedRef.current = true;

    const verifyStartTime = performance.now();
    console.log("[Frame0Decode] Verification starting immediately (no video element wait)", {
      t: Math.round(verifyStartTime),
    });

    setStatus("verifying");
    let mounted = true;

    const runVerification = async () => {
      const decodeStart = performance.now();
      emitProgress("session_init", "Preparing secure verification");
      emitProgress("moov_parse", "Reading video structure");
      emitProgress("ffmpeg_load", "Loading verification engine");
      const frameIndexes = [0, 1, 2];
      const candidates: Array<{
        frameIndex: number;
        numericUserId: number;
        bestScore: number;
        repsUsed: number;
        yPlane: Uint8Array;
        width: number;
        height: number;
      }> = [];
      let strongFrame0Candidate: (typeof candidates)[number] | null = null;
      let parallelKeyPromise: Promise<string> | null = null;
      let parallelKeyUserId: number | null = null;
      let v3Bootstrap: {frameIndex: number; reading: AcceptedV3} | null = null;
      const trackInfo = await getWasmVideoTrackInfo(videoUrl);
      const frameCountForV3 = trackInfo?.nbSamples ?? 0;

      for (const frameIndex of frameIndexes) {
        emitProgress("frame_decode", `Checking watermark on frame ${frameIndex}`);
        const frameStart = performance.now();
        let wasmY: { yPlane: Uint8Array; width: number; height: number } | null = null;
        let v3Reading: V3FrameReading | null = null;
        try {
          // Y, U and V: the U/V user-ID block tells v3 from v2; v2 uses only the Y plane below.
          const yuv = await getFrameYuvFromWasm(videoUrl, frameIndex);
          if (yuv) {
            wasmY = {yPlane: yuv.y, width: yuv.width, height: yuv.height};
            v3Reading = readFrameV3(yuv);
          }
        } catch (e) {
          debugLog("WASM frame capture failed", {frameIndex, error: e});
        }
        if (!mounted) return;
        if (!wasmY) {
          console.log("[Frame0Decode] Bootstrap frame decode result", {
            frameIndex,
            elapsedMs: Math.round(performance.now() - frameStart),
            captured: false,
          });
          continue;
        }

        const acceptedV3 =
          frameCountForV3 > 0
            ? await acceptV3Reading(v3Reading, frameCountForV3, async (userId) =>
                importPublicKeyFromPem(await getPublicKeyPem(userId)),
              )
            : null;
        if (acceptedV3) {
          console.log("[Frame0Decode] Bootstrap v3 frame", {
            frameIndex,
            elapsedMs: Math.round(performance.now() - frameStart),
            userIdUv: acceptedV3.userIdUv,
            userIdY: acceptedV3.userIdY,
            creatorId: acceptedV3.creatorId,
            signatureReadable: acceptedV3.signature !== null,
          });
          v3Bootstrap = {frameIndex, reading: acceptedV3};
          break;
        }

        const diagnostics = decodeNumericUserIdDiagnosticsFromLuma(
          wasmY.yPlane,
          wasmY.width,
          wasmY.height
        );
        console.log("[Frame0Decode] Bootstrap frame decode result", {
          frameIndex,
          elapsedMs: Math.round(performance.now() - frameStart),
          numericUserId: diagnostics.numericUserId,
          bestScore: diagnostics.bestScore,
          repsUsed: diagnostics.repsUsed,
          validDigits: diagnostics.validDigits,
          rightSideLength: diagnostics.rightSideLength,
        });

        if (
          diagnostics.numericUserId !== null &&
          diagnostics.numericUserId > 0 &&
          diagnostics.validDigits
        ) {
          const candidate = {
            frameIndex,
            numericUserId: diagnostics.numericUserId,
            bestScore: diagnostics.bestScore,
            repsUsed: diagnostics.repsUsed,
            yPlane: wasmY.yPlane,
            width: wasmY.width,
            height: wasmY.height,
          };
          candidates.push(candidate);
          if (
            isParallelKeyFetchEnabled() &&
            !parallelKeyPromise &&
            diagnostics.numericUserId !== null
          ) {
            parallelKeyUserId = diagnostics.numericUserId;
            parallelKeyPromise = getPublicKeyPem(diagnostics.numericUserId);
          }
          if (frameIndex === 0 && diagnostics.bestScore === 0 && diagnostics.repsUsed >= 4) {
            strongFrame0Candidate = candidate;
            console.log("[Frame0Decode] Strong frame0 candidate short-circuit", {
              frameIndex,
              numericUserId: diagnostics.numericUserId,
              bestScore: diagnostics.bestScore,
              repsUsed: diagnostics.repsUsed,
            });
            break;
          }
        }
      }

      if (v3Bootstrap) {
        await finishV3Bootstrap(v3Bootstrap.frameIndex, v3Bootstrap.reading, decodeStart);
        return;
      }

      const votes = new Map<number, number>();
      for (const candidate of candidates) {
        votes.set(candidate.numericUserId, (votes.get(candidate.numericUserId) ?? 0) + 1);
      }
      let selected: (typeof candidates)[number] | null = null;
      let maxVotes = 0;
      for (const candidate of candidates) {
        const voteCount = votes.get(candidate.numericUserId) ?? 0;
        if (
          !selected ||
          voteCount > maxVotes ||
          (voteCount === maxVotes && candidate.bestScore < selected.bestScore)
        ) {
          selected = candidate;
          maxVotes = voteCount;
        }
      }

      const passesConsensus =
        !!selected &&
        (maxVotes >= 2 || (maxVotes === 1 && selected.bestScore === 0 && selected.repsUsed >= 4));
      const shouldShortCircuit = !!strongFrame0Candidate;
      if (shouldShortCircuit) {
        selected = strongFrame0Candidate;
      }

      console.log("[Frame0Decode] Bootstrap consensus summary", {
        candidates: candidates.map((c) => ({
          frameIndex: c.frameIndex,
          numericUserId: c.numericUserId,
          bestScore: c.bestScore,
          repsUsed: c.repsUsed,
          votes: votes.get(c.numericUserId) ?? 0,
        })),
        selectedNumericUserId: selected?.numericUserId ?? null,
        selectedFrameIndex: selected?.frameIndex ?? null,
        selectedVotes: selected ? votes.get(selected.numericUserId) ?? 0 : 0,
        pass: shouldShortCircuit ? true : passesConsensus,
        shortCircuitedOnFrame0: shouldShortCircuit,
      });

      if ((!passesConsensus && !shouldShortCircuit) || !selected) {
        debugLog("Bootstrap consensus failed: WASM verification path only", {
          candidateCount: candidates.length,
        });
        console.log(
          "[WatermarkVerify] Bootstrap decode failed. Ensure WASM worker/ffmpeg can load (see [WatermarkVerify] logs). Video URL snippet:",
          videoUrl?.slice(-80)
        );
        console.log("[Frame0Decode] Verification finished", { status: "failed", elapsedMs: Math.round(performance.now() - verifyStartTime) });
        if (videoId) {
          markVideo(videoId, "verify_end");
          flushVideoBeacon(videoId, {outcome: "failed", elapsedMs: Math.round(performance.now() - verifyStartTime)});
        }
        if (mounted) {
          setVerdict({verified: false, reason: "not_authentic", creatorNumericId: null});
          setStatus("failed");
          emitDebug({
            type: "bootstrap_failed",
            reason: candidates.length === 0 ? "no_watermark_read_on_frames_0_2" : "user_id_consensus_failed",
            elapsedMs: Math.round(performance.now() - verifyStartTime),
          });
        }
        if (mounted && !callbackFiredRef.current && onVerificationCompleteRef.current) {
          callbackFiredRef.current = true;
          onVerificationCompleteRef.current("failed", null);
        }
        return;
      }

      // v2 RSA is never a decide input. Existence + majority only; try legacy if v2 id is unknown.
      let format: WatermarkFormat = "v2";
      let numericUserId = selected.numericUserId;
      // Warm creator-exists via the same key path (override-aware).
      let exists = false;
      try {
        if (parallelKeyPromise && parallelKeyUserId === numericUserId) {
          await parallelKeyPromise;
        } else {
          await getPublicKeyPem(numericUserId);
        }
        exists = true;
        markCreatorExists(numericUserId, true);
      } catch {
        exists = await creatorExists(numericUserId);
      }
      if (!exists) {
        const legacyIds: (number | null)[] = candidates.map((c) =>
          decodeLegacyUserIdFromLuma(c.yPlane, c.width, c.height),
        );
        if (legacyIds.length === 0) {
          legacyIds.push(decodeLegacyUserIdFromLuma(selected.yPlane, selected.width, selected.height));
        }
        const legacyLeader = legacyIds.find((id) => id != null && id > 0) ?? null;
        if (legacyLeader != null && (await creatorExists(legacyLeader))) {
          format = "legacy";
          numericUserId = legacyLeader;
          v2IdsRef.current = legacyIds;
        } else {
          if (mounted) {
            setVerdict({verified: false, reason: "not_authentic", creatorNumericId: null});
            setStatus("failed");
            emitDebug({
              type: "bootstrap_failed",
              reason: "no_existing_creator_id",
              elapsedMs: Math.round(performance.now() - verifyStartTime),
            });
            if (!callbackFiredRef.current && onVerificationCompleteRef.current) {
              callbackFiredRef.current = true;
              onVerificationCompleteRef.current("failed", null);
            }
          }
          return;
        }
      } else {
        v2IdsRef.current = candidates.map((c) => c.numericUserId);
      }

      console.log("[Frame0Decode] Decode phase timing", {
        frameDecodeMs: Math.round(performance.now() - decodeStart),
        format,
      });
      if (!mounted) return;
      emitProgress("finalizing", "Final checks");
      const elapsed = Math.round(performance.now() - verifyStartTime);
      console.log("[Frame0Decode] Verification finished", {status: "verified", elapsedMs: elapsed, format});
      if (videoId) {
        markVideo(videoId, "verify_end");
        flushVideoBeacon(videoId, {outcome: "verified", elapsedMs: elapsed});
      }
      verifiedFrameIndicesRef.current = new Set([0]);
      watermarkFormatRef.current = format;
      setWatermarkFormat(format);
      bootstrapUserIdRef.current = numericUserId;
      const tentative = decide(
        {version: format, ids: v2IdsRef.current},
        {existingCreatorIds: creatorExistsSync, keyAvailable: false},
      );
      setVerdict(tentative);
      setVerifiedUserId(String(numericUserId));
      setStatus("verified");
      emitDebug({
        type: "bootstrap",
        format: format === "legacy" ? "v2" : format,
        userId: numericUserId,
        frameIndex: selected.frameIndex,
        bootstrapRsa: null,
        elapsedMs: elapsed,
      });
      debugLog("Bootstrap Y path (no RSA decision)", {numericUserId, format});
      if (!callbackFiredRef.current && onVerificationCompleteRef.current) {
        callbackFiredRef.current = true;
        onVerificationCompleteRef.current("verified", String(numericUserId));
      }
    };

    /**
     * v3 bootstrap: Fix B creator id; bootstrap signature enforced via decide (bootstrapRsa is debug-only).
     */
    const finishV3Bootstrap = async (
      frameIndex: number,
      reading: AcceptedV3,
      decodeStart: number
    ) => {
      const numericUserId = reading.creatorId;
      if (
        reading.userIdUv !== null &&
        reading.userIdY !== null &&
        reading.userIdY !== reading.userIdUv
      ) {
        console.warn("[WatermarkVerify] v3 user id mismatch: Y payload differs from U/V block (U/V trusted)", {
          frameIndex,
          userIdUv: reading.userIdUv,
          userIdY: reading.userIdY,
        });
      }
      console.log("[Frame0Decode] Decode phase timing", {
        frameDecodeMs: Math.round(performance.now() - decodeStart),
        format: "v3",
      });

      const keyFetchStart = performance.now();
      emitProgress("key_fetch", "Retrieving signer key");
      let key: CryptoKey | null = null;
      let keyAvailable = false;
      try {
        key = await importPublicKeyFromPem(await getPublicKeyPem(numericUserId));
        keyAvailable = true;
        markCreatorExists(numericUserId, true);
      } catch (e) {
        debugLog("Fetch/import public key failed at v3 bootstrap", e);
      }
      console.log("[Frame0Decode] Key fetch timing", {
        keyFetchMs: Math.round(performance.now() - keyFetchStart),
      });
      if (!mounted) return;
      publicKeyRef.current = key;

      let bootstrapRsa: boolean | null = null;
      let sigOk = false;
      if (key && reading.signature) {
        emitProgress("rsa_verify", "Validating authenticity signature");
        try {
          const info = await getWasmVideoTrackInfo(videoUrl);
          sigOk = info
            ? await verifyV3Signature(key, reading.signature, info.nbSamples, numericUserId)
            : false;
          bootstrapRsa = sigOk;
          debugLog("Bootstrap v3 RSA result", {sigOk, frameIndex, frameCount: info?.nbSamples ?? null});
        } catch (e) {
          debugLog("Bootstrap v3 RSA threw", e);
          bootstrapRsa = false;
          sigOk = false;
        }
      }
      v3SigOkRef.current = [sigOk];
      const v = decide(
        {version: "v3", creatorId: numericUserId, signatureOk: v3SigOkRef.current},
        {existingCreatorIds: creatorExistsSync, keyAvailable},
      );
      if (!v.verified) {
        if (videoId) {
          markVideo(videoId, "verify_end");
          flushVideoBeacon(videoId, {outcome: "failed", elapsedMs: Math.round(performance.now() - verifyStartTime)});
        }
        setVerdict(v);
        setStatus("failed");
        emitDebug({
          type: "bootstrap_failed",
          reason: v.reason,
          elapsedMs: Math.round(performance.now() - verifyStartTime),
        });
        if (!callbackFiredRef.current && onVerificationCompleteRef.current) {
          callbackFiredRef.current = true;
          onVerificationCompleteRef.current("failed", null);
        }
        return;
      }

      emitProgress("finalizing", "Final checks");
      const elapsed = Math.round(performance.now() - verifyStartTime);
      console.log("[Frame0Decode] Verification finished", {status: "verified", elapsedMs: elapsed, format: "v3"});
      if (videoId) {
        markVideo(videoId, "verify_end");
        flushVideoBeacon(videoId, {outcome: "verified", elapsedMs: elapsed});
      }
      verifiedFrameIndicesRef.current = new Set([0]);
      watermarkFormatRef.current = "v3";
      setWatermarkFormat("v3");
      bootstrapUserIdRef.current = numericUserId;
      setVerdict(v);
      setVerifiedUserId(String(numericUserId));
      setStatus("verified");
      emitDebug({type: "bootstrap", format: "v3", userId: numericUserId, frameIndex, bootstrapRsa, elapsedMs: elapsed});
      if (!callbackFiredRef.current && onVerificationCompleteRef.current) {
        callbackFiredRef.current = true;
        onVerificationCompleteRef.current("verified", String(numericUserId));
      }
    };

    runVerification();

    return () => {
      mounted = false;
    };
  }, [enabled, videoUrl]);

  /**
   * Ongoing verification (Stage 5b):
   * - v3: signatures / id changes / key unavailable can fail; decode errors retry with backoff.
   * - v2/legacy: majority rule; undecodable frames retry (never fail on decode/overdue).
   * - Overdue / 30s stall → soft "Checking…" pause, never a fail verdict.
   */
  useEffect(() => {
    if (!enabled || status !== "verified" || !videoUrl) return;
    const video = videoRef.current;
    if (!video) return;
    const format = watermarkFormatRef.current;
    const expectedUserId = bootstrapUserIdRef.current;
    if (!format || expectedUserId === null) return;

    type RvfcVideo = HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: (now: number, meta: {mediaTime: number}) => void) => number;
      cancelVideoFrameCallback?: (handle: number) => void;
    };
    const rvfcVideo = video as RvfcVideo;
    const hasRvfc = typeof rvfcVideo.requestVideoFrameCallback === "function";

    let stopped = false;
    let keyframes: WasmKeyframe[] = [];
    let frameCount = 0;
    let mediaTime = 0;
    let floorTime = 0;
    let seekPending = false;
    let rvfcHandle: number | null = null;
    const overdueMs = new Map<number, number>();
    const done = verifiedFrameIndicesRef.current;
    const retryAttemptByIndex = new Map<number, number>();
    const retryNotBefore = new Map<number, number>();
    let consecutiveDecodeErrors = 0;
    let lastSuccessfulCheckAt = performance.now();
    let checkingPauseActive = false;
    let resumePlayAfterChecking = false;
    let playingAccumMs = 0;

    const pauseSoft = (reason: string) => {
      debugLog("playback: soft pause (Checking…)", {
        reason,
        currentTime: video.currentTime,
        readyState: video.readyState,
      });
      video.pause();
    };

    const enterCheckingPause = (reason: string) => {
      if (stopped || checkingPauseActive) return;
      checkingPauseActive = true;
      resumePlayAfterChecking = !video.paused && !video.ended;
      setCheckingPause(true);
      pauseSoft(reason);
    };

    const leaveCheckingPause = () => {
      if (!checkingPauseActive) return;
      checkingPauseActive = false;
      setCheckingPause(false);
      if (resumePlayAfterChecking && !stopped) {
        void video.play().catch(() => {
          /* user gesture / autoplay */
        });
      }
      resumePlayAfterChecking = false;
    };

    const fail = (reason: string, detail?: Record<string, unknown>, v?: Verdict) => {
      if (stopped) return;
      stopped = true;
      checkingPauseActive = false;
      setCheckingPause(false);
      console.warn("[WatermarkVerify] Ongoing verification failed", {reason, format, ...detail});
      emitDebug({type: "failed", reason, detail});
      if (v) setVerdict(v);
      else {
        setVerdict({
          verified: false,
          reason: reason === "public_key_unavailable" ? "service_unavailable" : "modified_copy",
          creatorNumericId: expectedUserId,
        });
      }
      setStatus("failed");
      pauseSoft(reason);
      if (!callbackFiredRef.current && onVerificationCompleteRef.current) {
        callbackFiredRef.current = true;
        onVerificationCompleteRef.current("failed", null);
      }
    };

    const ensureKey = async (): Promise<CryptoKey | null> => {
      if (publicKeyRef.current) return publicKeyRef.current;
      try {
        const key = await importPublicKeyFromPem(await getPublicKeyPem(expectedUserId));
        publicKeyRef.current = key;
        return key;
      } catch (e) {
        debugLog("Public key fetch failed during ongoing verification", e);
        return null;
      }
    };

    /** Once per video: drop the cached key and refetch it (key rotation / stale cache) before failing. */
    const refreshKey = async (): Promise<CryptoKey | null> => {
      if (keyRefreshUsedRef.current) return null;
      keyRefreshUsedRef.current = true;
      clearCachedPublicKey(expectedUserId);
      try {
        const key = await importPublicKeyFromPem(
          await getPublicKeyPem(expectedUserId, {bypassCache: true})
        );
        publicKeyRef.current = key;
        return key;
      } catch {
        return null;
      }
    };

    const withDecodeTimeout = async <T,>(work: Promise<T | null>): Promise<T | null> => {
      const budget = 12_000;
      try {
        return await Promise.race([
          work,
          new Promise<null>((_, reject) =>
            setTimeout(() => reject(new Error(`Frame decode timeout (${budget}ms)`)), budget)
          ),
        ]);
      } catch (e) {
        if (e instanceof Error && e.message.includes("timeout")) {
          await disposeWasmVerificationSession();
        }
        return null;
      }
    };

    type CheckOutcome = {result: KeyframeCheckResult; reason: string};

    const scheduleDecodeRetry = async (index: number, reason: string) => {
      consecutiveDecodeErrors += 1;
      if (consecutiveDecodeErrors >= 2) {
        debugLog("Resetting WASM session after consecutive decode errors", {consecutiveDecodeErrors, reason});
        await disposeWasmVerificationSession();
        consecutiveDecodeErrors = 0;
      }
      const attempt = retryAttemptByIndex.get(index) ?? 0;
      const backoff = DECODE_RETRY_BACKOFF_MS[Math.min(attempt, DECODE_RETRY_BACKOFF_MS.length - 1)];
      retryAttemptByIndex.set(index, attempt + 1);
      retryNotBefore.set(index, performance.now() + backoff);
      debugLog("Keyframe decode deferred for retry", {index, reason, backoffMs: backoff, attempt: attempt + 1});
    };

    const noteSuccessfulCheck = (index: number) => {
      consecutiveDecodeErrors = 0;
      retryAttemptByIndex.delete(index);
      retryNotBefore.delete(index);
      overdueMs.delete(index);
      lastSuccessfulCheckAt = performance.now();
      playingAccumMs = 0;
      leaveCheckingPause();
    };

    const checkKeyframeV3 = async (index: number): Promise<CheckOutcome> => {
      const frame = await withDecodeTimeout(getFrameYuvFromWasm(videoUrl, index));
      if (!frame) return {result: "error", reason: "frame_decode_failed"};
      const reading = readFrameV3(frame);
      if (!reading) return {result: "failed", reason: "frame_too_small_for_v3"};
      if (reading.signature === null) return {result: "failed", reason: "signature_unreadable"};
      if (reading.userId === null) return {result: "failed", reason: "user_id_unreadable"};
      if (reading.userId !== expectedUserId) return {result: "failed", reason: "user_id_changed"};
      const key = await ensureKey();
      if (!key) return {result: "failed", reason: "public_key_unavailable"};
      if (await verifyV3Signature(key, reading.signature, frameCount, reading.userId)) {
        return {result: "verified", reason: "ok"};
      }
      const fresh = await refreshKey();
      if (fresh && (await verifyV3Signature(fresh, reading.signature, frameCount, reading.userId))) {
        return {result: "verified", reason: "ok_after_key_refresh"};
      }
      return {result: "failed", reason: "signature_mismatch"};
    };

    type V2Read =
      | {kind: "decoded"; id: number | null}
      | {kind: "undecodable"};

    const readKeyframeV2OrLegacy = async (index: number): Promise<V2Read> => {
      const wasmFrame = await withDecodeTimeout(getFrameYFromWasm(videoUrl, index));
      if (!wasmFrame) return {kind: "undecodable"};
      if (format === "legacy") {
        return {kind: "decoded", id: decodeLegacyUserIdFromLuma(wasmFrame.yPlane, wasmFrame.width, wasmFrame.height)};
      }
      const {numericUserId} = decodeNumericUserIdDiagnosticsFromLuma(
        wasmFrame.yPlane,
        wasmFrame.width,
        wasmFrame.height,
      );
      return {kind: "decoded", id: numericUserId};
    };

    const applyV3Outcome = async (kf: WasmKeyframe, outcome: CheckOutcome, checkMs: number) => {
      debugLog("playback: keyframe check", {
        format,
        index: kf.index,
        time: kf.time,
        result: outcome.result,
        reason: outcome.reason,
        checkMs,
        mediaTime,
      });
      const report = (result: "verified" | "skipped" | "failed") =>
        emitDebug({
          type: "keyframe",
          format: "v3",
          index: kf.index,
          time: kf.time,
          result,
          reason: outcome.reason,
          checkMs,
          mediaTime,
        });
      if (outcome.result === "verified") {
        v3SigOkRef.current = [...v3SigOkRef.current, true];
        done.add(kf.index);
        noteSuccessfulCheck(kf.index);
        const v = decide(
          {version: "v3", creatorId: expectedUserId, signatureOk: v3SigOkRef.current},
          {existingCreatorIds: creatorExistsSync, keyAvailable: true},
        );
        setVerdict(v);
        report("verified");
        return;
      }
      if (outcome.result === "error") {
        // Decode/timeout: not a check result — retry (Stage 5b).
        await scheduleDecodeRetry(kf.index, outcome.reason);
        return;
      }
      // Authenticity failure (signature / id / key).
      v3SigOkRef.current = [...v3SigOkRef.current, false];
      const v = decide(
        {version: "v3", creatorId: expectedUserId, signatureOk: v3SigOkRef.current},
        {
          existingCreatorIds: creatorExistsSync,
          keyAvailable: outcome.reason !== "public_key_unavailable",
        },
      );
      report("failed");
      fail(outcome.reason, {index: kf.index}, v);
    };

    const applyV2OrLegacyRead = async (kf: WasmKeyframe, read: V2Read, checkMs: number) => {
      if (read.kind === "undecodable") {
        debugLog("playback: keyframe undecodable (retry)", {format, index: kf.index, checkMs});
        await scheduleDecodeRetry(kf.index, "frame_decode_failed");
        return;
      }
      const id = read.id;
      if (id != null) await creatorExists(id);
      v2IdsRef.current = [...v2IdsRef.current, id];
      const running = v2Running(v2IdsRef.current, creatorExistsSync);
      emitDebug({
        type: "keyframe",
        format: format === "legacy" ? "v2" : format,
        index: kf.index,
        time: kf.time,
        result: running.block ? "failed" : "verified",
        reason: running.block ? "v2_running_majority" : "ok",
        checkMs,
        mediaTime,
      });
      debugLog("playback: keyframe check", {
        format,
        index: kf.index,
        time: kf.time,
        id,
        checkMs,
        mediaTime,
        running,
      });
      done.add(kf.index);
      noteSuccessfulCheck(kf.index);
      if (running.block) {
        const v = decide(
          {version: format === "legacy" ? "legacy" : "v2", ids: v2IdsRef.current},
          {existingCreatorIds: creatorExistsSync, keyAvailable: false},
        );
        fail("v2_running_majority", {index: kf.index, share: running.share}, v);
        return;
      }
      setVerdict(
        decide(
          {version: format === "legacy" ? "legacy" : "v2", ids: v2IdsRef.current},
          {existingCreatorIds: creatorExistsSync, keyAvailable: false},
        ),
      );
    };

    const nextTarget = (): WasmKeyframe | null => {
      const now = performance.now();
      for (const kf of keyframes) {
        if (kf.time < floorTime - KEYFRAME_TIME_EPSILON_S || done.has(kf.index)) continue;
        const notBefore = retryNotBefore.get(kf.index) ?? 0;
        if (now < notBefore) continue;
        return kf.time <= mediaTime + KEYFRAME_VERIFY_LOOKAHEAD_S ? kf : null;
      }
      return null;
    };

    const keyframeFloorFor = (t: number): number => {
      let floor = 0;
      for (const kf of keyframes) {
        if (kf.time <= t + KEYFRAME_TIME_EPSILON_S) floor = kf.time;
        else break;
      }
      return floor;
    };

    const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

    const runQueue = async () => {
      let info: Awaited<ReturnType<typeof getWasmVideoTrackInfo>> = null;
      try {
        info = await getWasmVideoTrackInfo(videoUrl);
      } catch {
        info = null;
      }
      if (stopped) return;
      if (!info) {
        fail("track_info_unavailable");
        return;
      }
      frameCount = info.nbSamples;
      const allKeyframes = info.keyframes.filter((kf) => kf.index !== 0).sort((a, b) => a.time - b.time);
      keyframes = format === "v3" ? sampleKeyframesPerWindow(allKeyframes) : allKeyframes;
      debugLog("Keyframe queue started", {
        format,
        frameCount,
        keyframes: keyframes.length,
        totalKeyframes: allKeyframes.length,
      });
      emitDebug({
        type: "queue_started",
        format: format === "legacy" ? "v2" : format,
        frameCount,
        keyframes: keyframes.length,
        totalKeyframes: allKeyframes.length,
      });
      if (keyframes.length === 0) {
        if (format === "v2" || format === "legacy") {
          const v = decide(
            {version: format, ids: v2IdsRef.current},
            {existingCreatorIds: creatorExistsSync, keyAvailable: false},
          );
          setVerdict(v);
          if (!v.verified) fail("v2_end_majority", {ids: v2IdsRef.current.length}, v);
        }
        return;
      }
      while (!stopped) {
        const allDone = keyframes.every((k) => done.has(k.index));
        if (allDone) {
          if (format === "v2" || format === "legacy") {
            const v = decide(
              {version: format, ids: v2IdsRef.current},
              {existingCreatorIds: creatorExistsSync, keyAvailable: false},
            );
            setVerdict(v);
            if (!v.verified) {
              fail("v2_end_majority", {ids: v2IdsRef.current.length}, v);
            }
          }
          leaveCheckingPause();
          return;
        }
        const kf = seekPending ? null : nextTarget();
        if (!kf) {
          await sleep(QUEUE_IDLE_POLL_MS);
          continue;
        }
        const checkStart = performance.now();
        if (format === "v3") {
          const outcome = await checkKeyframeV3(kf.index);
          if (stopped) return;
          await applyV3Outcome(kf, outcome, Math.round(performance.now() - checkStart));
        } else {
          const read = await readKeyframeV2OrLegacy(kf.index);
          if (stopped) return;
          await applyV2OrLegacyRead(kf, read, Math.round(performance.now() - checkStart));
        }
      }
    };

    const onFrame = (_now: number, meta: {mediaTime: number}) => {
      mediaTime = meta.mediaTime;
      if (seekPending) {
        floorTime = keyframeFloorFor(mediaTime);
        overdueMs.clear();
        seekPending = false;
        debugLog("playback: seek settled", {mediaTime, floorTime});
        emitDebug({type: "seek", mediaTime, floorTime});
      }
      if (!stopped && rvfcVideo.requestVideoFrameCallback) {
        rvfcHandle = rvfcVideo.requestVideoFrameCallback(onFrame);
      }
    };
    const onSeeking = () => {
      seekPending = true;
      overdueMs.clear();
    };
    const onSeeked = () => {
      if (hasRvfc) return;
      mediaTime = video.currentTime;
      floorTime = keyframeFloorFor(mediaTime);
      seekPending = false;
      emitDebug({type: "seek", mediaTime, floorTime});
    };
    let lastTick = performance.now();
    const deadlineTimer = window.setInterval(() => {
      const now = performance.now();
      const elapsed = now - lastTick;
      lastTick = now;
      if (stopped) return;
      if (!hasRvfc && !video.seeking) mediaTime = video.currentTime;
      const playing = !video.paused && !video.ended && !video.seeking && video.readyState >= 3;
      if (!playing || seekPending) return;
      playingAccumMs += elapsed;
      // Soft pause if no successful check for CHECKING_STALL_MS of playback time.
      if (playingAccumMs >= CHECKING_STALL_MS) {
        const pending = keyframes.some(
          (kf) =>
            kf.time <= mediaTime + KEYFRAME_TIME_EPSILON_S &&
            kf.time >= floorTime - KEYFRAME_TIME_EPSILON_S &&
            !done.has(kf.index),
        );
        if (pending) enterCheckingPause("checking_stall");
      }
      for (const kf of keyframes) {
        if (kf.time > mediaTime + KEYFRAME_TIME_EPSILON_S) break;
        if (kf.time < floorTime - KEYFRAME_TIME_EPSILON_S || done.has(kf.index)) continue;
        const spent = (overdueMs.get(kf.index) ?? 0) + elapsed;
        overdueMs.set(kf.index, spent);
        if (spent >= KEYFRAME_VERIFY_DEADLINE_MS) {
          // Stage 5b: overdue pauses with Checking…; never fails.
          enterCheckingPause("verification_deadline_soft");
        }
      }
    }, DEADLINE_TICK_MS);

    if (hasRvfc && rvfcVideo.requestVideoFrameCallback) {
      rvfcHandle = rvfcVideo.requestVideoFrameCallback(onFrame);
    }
    video.addEventListener("seeking", onSeeking);
    video.addEventListener("seeked", onSeeked);
    void runQueue();

    return () => {
      stopped = true;
      window.clearInterval(deadlineTimer);
      if (rvfcHandle !== null) rvfcVideo.cancelVideoFrameCallback?.(rvfcHandle);
      video.removeEventListener("seeking", onSeeking);
      video.removeEventListener("seeked", onSeeked);
    };
  }, [enabled, status, videoRef, videoUrl]);

  return {status, verifiedUserId, watermarkFormat, verdict, checkingPause};
}
