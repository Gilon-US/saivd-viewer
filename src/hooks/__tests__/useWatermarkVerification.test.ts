import {act, renderHook, waitFor} from "@testing-library/react";
import {
  KEYFRAME_VERIFY_DEADLINE_MS,
  useWatermarkVerification,
  type VerificationDebugEvent,
} from "../useWatermarkVerification";
import {
  getFrameYFromWasm,
  getFrameYuvFromWasm,
  getWasmVideoTrackInfo,
  prewarmWasmVerificationSession,
  scheduleDisposeWasmVerificationSession,
} from "../../lib/wasm-watermark-verification-client";
import {isV3Reading, readFrameV3, verifyV3Signature, type V3FrameReading} from "../../lib/watermark-v3";
import {
  decodeAndVerifyFrameFromLuma,
  decodeNumericUserIdDiagnosticsFromLuma,
  importPublicKeyFromPem,
} from "../../lib/watermark-verification";
import {clearCreatorExistsCache} from "../../lib/creator-exists";

jest.mock("../../lib/wasm-watermark-verification-client", () => ({
  getFrameYFromWasm: jest.fn(),
  getFrameYuvFromWasm: jest.fn(),
  getWasmVideoTrackInfo: jest.fn(),
  disposeWasmVerificationSession: jest.fn(),
  prewarmWasmVerificationSession: jest.fn(),
  scheduleDisposeWasmVerificationSession: jest.fn(),
}));

jest.mock("../../lib/watermark-v3", () => ({
  isV3Reading: jest.fn(),
  readFrameV3: jest.fn(),
  verifyV3Signature: jest.fn(),
}));

jest.mock("../../lib/watermark-verification", () => ({
  decodeAndVerifyFrameFromLuma: jest.fn(),
  decodeNumericUserIdDiagnosticsFromLuma: jest.fn(),
  importPublicKeyFromPem: jest.fn(),
}));

const mockedGetFrameYFromWasm = getFrameYFromWasm as jest.MockedFunction<typeof getFrameYFromWasm>;
const mockedGetFrameYuvFromWasm = getFrameYuvFromWasm as jest.MockedFunction<typeof getFrameYuvFromWasm>;
const mockedGetWasmVideoTrackInfo = getWasmVideoTrackInfo as jest.MockedFunction<typeof getWasmVideoTrackInfo>;
const mockedReadFrameV3 = readFrameV3 as jest.MockedFunction<typeof readFrameV3>;
const mockedIsV3Reading = isV3Reading as jest.MockedFunction<typeof isV3Reading>;
const mockedVerifyV3Signature = verifyV3Signature as jest.MockedFunction<typeof verifyV3Signature>;
const mockedPrewarmWasmVerificationSession =
  prewarmWasmVerificationSession as jest.MockedFunction<typeof prewarmWasmVerificationSession>;
const mockedScheduleDisposeWasmVerificationSession =
  scheduleDisposeWasmVerificationSession as jest.MockedFunction<typeof scheduleDisposeWasmVerificationSession>;

const mockedDecodeAndVerifyFrameFromLuma = decodeAndVerifyFrameFromLuma as jest.MockedFunction<
  typeof decodeAndVerifyFrameFromLuma
>;
const mockedDecodeNumericUserIdDiagnosticsFromLuma = decodeNumericUserIdDiagnosticsFromLuma as jest.MockedFunction<
  typeof decodeNumericUserIdDiagnosticsFromLuma
>;
const mockedImportPublicKeyFromPem = importPublicKeyFromPem as jest.MockedFunction<
  typeof importPublicKeyFromPem
>;

/** Test frames carry their sample index in width so mocks can tell keyframes apart. */
function yuvFrame(frameIndex: number) {
  return {y: new Uint8Array(16), u: new Uint8Array(4), v: new Uint8Array(4), width: 1000 + frameIndex, height: 4};
}

function v3Reading(userId: number, signatureByte: number | null): V3FrameReading {
  return {
    layout: {} as V3FrameReading["layout"],
    userId,
    userIdY: userId,
    userIdUv: userId,
    signature: signatureByte === null ? null : new Uint8Array(256).fill(signatureByte),
    codewords: new Uint8Array(288),
  };
}

/** Every frame a keyframe (every-frame watermarking, N=1): 60 frames at 30 fps. */
const DENSE_KEYFRAMES = Array.from({length: 60}, (_, i) => ({index: i, time: i / 30}));

/** Minimal HTMLVideoElement stand-in with requestVideoFrameCallback. */
function fakeVideo() {
  let frameCallback: ((now: number, meta: {mediaTime: number}) => void) | null = null;
  const video = {
    paused: false,
    ended: false,
    seeking: false,
    readyState: 4,
    currentTime: 0,
    pause: jest.fn(),
    play: jest.fn().mockResolvedValue(undefined),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    requestVideoFrameCallback: jest.fn((cb: (now: number, meta: {mediaTime: number}) => void) => {
      frameCallback = cb;
      return 1;
    }),
    cancelVideoFrameCallback: jest.fn(),
  };
  return {
    video,
    ref: {current: video as unknown as HTMLVideoElement} as React.RefObject<HTMLVideoElement | null>,
    present(mediaTime: number) {
      act(() => frameCallback?.(0, {mediaTime}));
    },
  };
}

async function flushAsync() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("useWatermarkVerification (viewer)", () => {
  const videoRef = {current: null} as React.RefObject<HTMLVideoElement | null>;
  const origFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    clearCreatorExistsCache();
    mockedGetFrameYFromWasm.mockResolvedValue({
      yPlane: new Uint8Array(16),
      width: 4,
      height: 4,
    });
    sessionStorage.clear(); // public-key cache
    // Default: plain frames with no v3 U/V block, so the legacy v2 path runs.
    mockedGetFrameYuvFromWasm.mockImplementation(async (_url, frameIndex) => yuvFrame(frameIndex));
    mockedGetWasmVideoTrackInfo.mockResolvedValue({
      nbSamples: 300,
      width: 4,
      height: 4,
      keyframes: [],
    });
    mockedReadFrameV3.mockReturnValue(null);
    mockedIsV3Reading.mockImplementation((r) => !!r && r.userIdUv !== null);
    mockedVerifyV3Signature.mockResolvedValue(true);
    mockedPrewarmWasmVerificationSession.mockResolvedValue();
    mockedScheduleDisposeWasmVerificationSession.mockImplementation(() => {});
    mockedDecodeNumericUserIdDiagnosticsFromLuma.mockReturnValue({
      numericUserId: 123456789,
      bestScore: 0,
      bestShift: 0,
      repsUsed: 7,
      rightSideLength: 120,
      validDigits: true,
    });
    mockedImportPublicKeyFromPem.mockResolvedValue({} as CryptoKey);
    mockedDecodeAndVerifyFrameFromLuma.mockResolvedValue({
      verified: false,
      numericUserId: 123456789,
    });
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        data: {public_key_pem: "-----BEGIN PUBLIC KEY-----\nTEST\n-----END PUBLIC KEY-----"},
      }),
    }) as jest.Mock;
  });

  afterAll(() => {
    global.fetch = origFetch;
  });

  it("verifies when frame0 decode returns a numeric user id", async () => {
    const onVerificationComplete = jest.fn();
    const {result} = renderHook(() =>
      useWatermarkVerification(videoRef, "https://example.com/video.mp4", {
        enabled: true,
        onVerificationComplete,
      })
    );
    await flushAsync();
    expect(result.current.status).toBe("verified");
    expect(result.current.verifiedUserId).toBe("123456789");
    expect(onVerificationComplete).toHaveBeenCalledWith("verified", "123456789");
    expect(mockedPrewarmWasmVerificationSession).toHaveBeenCalled();
  });

  it("fails when frame0 decode does not produce a numeric user id", async () => {
    mockedDecodeNumericUserIdDiagnosticsFromLuma
      .mockReturnValueOnce({
        numericUserId: 444444444,
        bestScore: 1,
        bestShift: 0,
        repsUsed: 4,
        rightSideLength: 60,
        validDigits: true,
      })
      .mockReturnValueOnce({
        numericUserId: null,
        bestScore: Number.POSITIVE_INFINITY,
        bestShift: 0,
        repsUsed: 0,
        rightSideLength: 0,
        validDigits: false,
      })
      .mockReturnValueOnce({
        numericUserId: null,
        bestScore: Number.POSITIVE_INFINITY,
        bestShift: 0,
        repsUsed: 0,
        rightSideLength: 0,
        validDigits: false,
      });
    const onVerificationComplete = jest.fn();
    const {result} = renderHook(() =>
      useWatermarkVerification(videoRef, "https://example.com/video.mp4", {
        enabled: true,
        onVerificationComplete,
      })
    );
    await flushAsync();
    expect(result.current.status).toBe("failed");
    expect(result.current.verifiedUserId).toBeNull();
    expect(onVerificationComplete).toHaveBeenCalledWith("failed", null);
  });

  describe("watermark format v2 keyframes (user-id consistency only)", () => {
    const diag = (numericUserId: number | null) => ({
      numericUserId,
      bestScore: 0,
      bestShift: 0,
      repsUsed: 7,
      rightSideLength: 120,
      validDigits: numericUserId !== null,
    });

    beforeEach(() => {
      mockedGetWasmVideoTrackInfo.mockResolvedValue({
        nbSamples: 300,
        width: 4,
        height: 4,
        keyframes: [
          {index: 0, time: 0},
          {index: 15, time: 0.5},
          {index: 30, time: 1.0},
        ],
      });
      mockedGetFrameYFromWasm.mockImplementation(async (_url, frameIndex) => ({
        yPlane: new Uint8Array(16),
        width: 1000 + frameIndex,
        height: 4,
      }));
    });

    it("keeps playing when every keyframe carries the bootstrap user id, without v2 RSA", async () => {
      const {ref, video} = fakeVideo();
      const {result} = renderHook(() => useWatermarkVerification(ref, "https://example.com/v2.mp4", {enabled: true}));
      await waitFor(() => expect(mockedGetFrameYFromWasm).toHaveBeenCalledWith("https://example.com/v2.mp4", 30));
      await flushAsync();
      expect(result.current.watermarkFormat).toBe("v2");
      expect(result.current.status).toBe("verified");
      expect(video.pause).not.toHaveBeenCalled();
      // v2 RSA is never used for a decision
      expect(mockedDecodeAndVerifyFrameFromLuma).not.toHaveBeenCalled();
    });

    it("still checks every keyframe (no window sampling for v2)", async () => {
      mockedGetWasmVideoTrackInfo.mockResolvedValue({
        nbSamples: 60,
        width: 4,
        height: 4,
        keyframes: DENSE_KEYFRAMES,
      });
      const {ref} = fakeVideo();
      const {result} = renderHook(() => useWatermarkVerification(ref, "https://example.com/v2-dense.mp4", {enabled: true}));
      await waitFor(() => expect(mockedGetFrameYFromWasm).toHaveBeenCalledWith("https://example.com/v2-dense.mp4", 59));
      await flushAsync();
      const checked = mockedGetFrameYFromWasm.mock.calls.map(([, i]) => i);
      expect(checked).toEqual(Array.from({length: 59}, (_, i) => i + 1));
      expect(result.current.status).toBe("verified");
    });
  });

  describe("watermark format v3", () => {
    const KEYFRAMES = [
      {index: 0, time: 0},
      {index: 15, time: 0.5},
      {index: 30, time: 1.0},
    ];

    beforeEach(() => {
      mockedGetWasmVideoTrackInfo.mockResolvedValue({nbSamples: 300, width: 1000, height: 4, keyframes: KEYFRAMES});
      // Every frame is v3 with user 123456789; the signature byte encodes the sample index.
      mockedReadFrameV3.mockImplementation((frame) => v3Reading(123456789, frame.width - 1000));
    });

    it("fails when the bootstrap signature does not verify (decide)", async () => {
      mockedVerifyV3Signature.mockResolvedValue(false);
      const onVerificationComplete = jest.fn();
      const {result} = renderHook(() =>
        useWatermarkVerification(videoRef, "https://example.com/v3.mp4", {enabled: true, onVerificationComplete})
      );
      await waitFor(() => expect(result.current.status).toBe("failed"));
      expect(result.current.verdict?.reason).toBe("modified_copy");
      expect(onVerificationComplete).toHaveBeenCalledWith("failed", null);
      expect(mockedGetFrameYuvFromWasm).toHaveBeenCalledWith("https://example.com/v3.mp4", 0);
      expect(mockedDecodeNumericUserIdDiagnosticsFromLuma).not.toHaveBeenCalled();
    });

    it("verifies later keyframes with the frame count as the signed id", async () => {
      const {ref, video} = fakeVideo();
      const {result} = renderHook(() => useWatermarkVerification(ref, "https://example.com/v3.mp4", {enabled: true}));
      await waitFor(() => expect(mockedGetFrameYuvFromWasm).toHaveBeenCalledWith("https://example.com/v3.mp4", 30));
      await flushAsync();
      expect(result.current.status).toBe("verified");
      expect(video.pause).not.toHaveBeenCalled();
      expect(mockedVerifyV3Signature).toHaveBeenCalledWith(expect.anything(), expect.any(Uint8Array), 300, 123456789);
    });

    it("blocks playback when a later keyframe's signature fails", async () => {
      mockedVerifyV3Signature.mockImplementation(async (_k, sig) => sig[0] !== 15);
      const {ref, video} = fakeVideo();
      const onVerificationComplete = jest.fn();
      const {result} = renderHook(() =>
        useWatermarkVerification(ref, "https://example.com/v3.mp4", {enabled: true, onVerificationComplete})
      );
      await waitFor(() => expect(result.current.status).toBe("failed"));
      expect(video.pause).toHaveBeenCalled();
      // The completion callback fires once per video (existing behavior): "verified" at bootstrap.
      expect(onVerificationComplete).toHaveBeenCalledTimes(1);
      // the public key is refreshed once (cache cleared, refetched with bypassCache) before blocking
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });

    it("blocks playback when a keyframe's signature is unreadable (RS uncorrectable)", async () => {
      mockedReadFrameV3.mockImplementation((frame) =>
        v3Reading(123456789, frame.width === 1015 ? null : frame.width - 1000)
      );
      const {ref} = fakeVideo();
      const {result} = renderHook(() => useWatermarkVerification(ref, "https://example.com/v3.mp4", {enabled: true}));
      await waitFor(() => expect(result.current.status).toBe("failed"));
    });

    it("blocks playback when a keyframe carries a different user id", async () => {
      mockedReadFrameV3.mockImplementation((frame) =>
        v3Reading(frame.width === 1030 ? 987654321 : 123456789, frame.width - 1000)
      );
      const {ref} = fakeVideo();
      const {result} = renderHook(() => useWatermarkVerification(ref, "https://example.com/v3.mp4", {enabled: true}));
      await waitFor(() => expect(result.current.status).toBe("failed"));
    });

    it("keeps verifying after a decode error (retry; no fail)", async () => {
      mockedGetFrameYuvFromWasm.mockImplementation(async (_url, frameIndex) => {
        if (frameIndex === 15) throw new Error("range fetch failed");
        return yuvFrame(frameIndex);
      });
      const {ref, video} = fakeVideo();
      const {result} = renderHook(() => useWatermarkVerification(ref, "https://example.com/v3.mp4", {enabled: true}));
      await waitFor(() => expect(mockedGetFrameYuvFromWasm).toHaveBeenCalledWith("https://example.com/v3.mp4", 30));
      await flushAsync();
      expect(result.current.status).toBe("verified");
      expect(video.pause).not.toHaveBeenCalled();
    });

    it("Stage 5b (a): V3 recovers after undecodable keyframes then verifies", async () => {
      let decodeFailsLeft = 3;
      mockedGetFrameYuvFromWasm.mockImplementation(async (_url, frameIndex) => {
        if (frameIndex === 0) return yuvFrame(frameIndex);
        if (decodeFailsLeft > 0) {
          decodeFailsLeft -= 1;
          return null as never;
        }
        return yuvFrame(frameIndex);
      });
      const {ref, video} = fakeVideo();
      const {result} = renderHook(() => useWatermarkVerification(ref, "https://example.com/v3-retry.mp4", {enabled: true}));
      await waitFor(() => expect(result.current.status).toBe("verified"), {timeout: 8000});
      await waitFor(() => expect(mockedGetFrameYuvFromWasm.mock.calls.length).toBeGreaterThan(3), {timeout: 8000});
      expect(result.current.status).toBe("verified");
      expect(video.pause).not.toHaveBeenCalled();
    });

    it("Stage 5b (b): a decoded keyframe with a bad signature blocks (modified_copy)", async () => {
      mockedVerifyV3Signature
        .mockResolvedValueOnce(true)
        .mockResolvedValue(false);
      const {ref, video} = fakeVideo();
      const {result} = renderHook(() => useWatermarkVerification(ref, "https://example.com/v3-tampered.mp4", {enabled: true}));
      await waitFor(() => expect(result.current.status).toBe("failed"));
      expect(result.current.verdict?.reason).toBe("modified_copy");
      expect(video.pause).toHaveBeenCalled();
    });

    it("Stage 5b (c): decode errors for 30s of playback → Checking… then verifies", async () => {
      jest.useFakeTimers();
      try {
        let allowDecode = false;
        mockedGetFrameYuvFromWasm.mockImplementation(async (_url, frameIndex) => {
          if (frameIndex === 0) return yuvFrame(frameIndex);
          return (allowDecode ? yuvFrame(frameIndex) : null) as never;
        });
        const {ref, video, present} = fakeVideo();
        const {result} = renderHook(() => useWatermarkVerification(ref, "https://example.com/v3-stall.mp4", {enabled: true}));
        for (let i = 0; i < 30 && result.current.status !== "verified"; i++) await flushAsync();
        expect(result.current.status).toBe("verified");
        present(1);
        await act(async () => {
          for (let i = 0; i < 140; i++) {
            jest.advanceTimersByTime(250);
            await Promise.resolve();
          }
        });
        expect(result.current.checkingPause).toBe(true);
        expect(result.current.status).toBe("verified");
        expect(video.pause).toHaveBeenCalled();
        allowDecode = true;
        await act(async () => {
          for (let i = 0; i < 40; i++) {
            jest.advanceTimersByTime(250);
            await Promise.resolve();
          }
        });
        expect(result.current.checkingPause).toBe(false);
        expect(result.current.status).toBe("verified");
      } finally {
        jest.useRealTimers();
      }
    });

    it("Stage 5b (d): an overdue keyframe pauses with Checking… and never fails", async () => {
      jest.useFakeTimers();
      try {
        mockedGetFrameYuvFromWasm.mockImplementation((_url, frameIndex) =>
          frameIndex === 0 ? Promise.resolve(yuvFrame(frameIndex)) : new Promise(() => {})
        );
        const {ref, video, present} = fakeVideo();
        const {result} = renderHook(() => useWatermarkVerification(ref, "https://example.com/v3-overdue.mp4", {enabled: true}));
        for (let i = 0; i < 30 && result.current.status !== "verified"; i++) await flushAsync();
        expect(result.current.status).toBe("verified");
        present(0.6);
        await act(async () => {
          jest.advanceTimersByTime(KEYFRAME_VERIFY_DEADLINE_MS + 1000);
        });
        expect(result.current.status).toBe("verified");
        expect(result.current.checkingPause).toBe(true);
        expect(video.pause).toHaveBeenCalled();
      } finally {
        jest.useRealTimers();
      }
    });

    it("checks one keyframe per 0.5 s window when every frame is a keyframe (N=1)", async () => {
      mockedGetWasmVideoTrackInfo.mockResolvedValue({nbSamples: 60, width: 1000, height: 4, keyframes: DENSE_KEYFRAMES});
      const {ref, video} = fakeVideo();
      const events: VerificationDebugEvent[] = [];
      const {result} = renderHook(() =>
        useWatermarkVerification(ref, "https://example.com/v3-dense.mp4", {
          enabled: true,
          onDebugEvent: (e) => events.push(e),
        })
      );
      // frames 1..59 at 30 fps span windows 0..3 (t < 2 s): 4 checks, after the frame-0 bootstrap decode
      await waitFor(() => expect(events.filter((e) => e.type === "keyframe")).toHaveLength(4));
      for (let i = 0; i < 5; i++) await flushAsync();
      const ongoing = mockedGetFrameYuvFromWasm.mock.calls.map(([, i]) => i).filter((i) => i !== 0);
      expect(ongoing).toHaveLength(4);
      expect(ongoing.map((i) => Math.floor(i / 15))).toEqual([0, 1, 2, 3]); // one per window, in order
      expect(events.find((e) => e.type === "queue_started")).toMatchObject({keyframes: 4, totalKeyframes: 59});
      expect(result.current.status).toBe("verified");
      expect(video.pause).not.toHaveBeenCalled();
    });

    it("applies the deadline to sampled keyframes only", async () => {
      jest.useFakeTimers();
      try {
        mockedGetWasmVideoTrackInfo.mockResolvedValue({
          nbSamples: 60,
          width: 1000,
          height: 4,
          keyframes: DENSE_KEYFRAMES,
        });
        const {ref, present} = fakeVideo();
        const {result} = renderHook(() =>
          useWatermarkVerification(ref, "https://example.com/v3-dense-deadline.mp4", {enabled: true})
        );
        for (let i = 0; i < 40 && mockedGetFrameYuvFromWasm.mock.calls.length < 5; i++) await flushAsync();
        expect(result.current.status).toBe("verified");
        present(1.9); // the playhead passed 56 keyframes; only the 4 sampled ones are tracked, all verified
        await act(async () => {
          jest.advanceTimersByTime(KEYFRAME_VERIFY_DEADLINE_MS * 2);
        });
        expect(result.current.status).toBe("verified");
      } finally {
        jest.useRealTimers();
      }
    });

    it("does not count paused time toward the deadline", async () => {
      jest.useFakeTimers();
      try {
        mockedGetFrameYuvFromWasm.mockImplementation((_url, frameIndex) =>
          frameIndex === 15 ? new Promise(() => {}) : Promise.resolve(yuvFrame(frameIndex))
        );
        const {ref, present, video} = fakeVideo();
        const {result} = renderHook(() => useWatermarkVerification(ref, "https://example.com/v3.mp4", {enabled: true}));
        for (let i = 0; i < 20 && result.current.status !== "verified"; i++) await flushAsync();
        await flushAsync();
        present(0.6);
        video.paused = true;
        await act(async () => {
          jest.advanceTimersByTime(KEYFRAME_VERIFY_DEADLINE_MS * 3);
        });
        expect(result.current.status).toBe("verified");
      } finally {
        jest.useRealTimers();
      }
    });
  });
});
