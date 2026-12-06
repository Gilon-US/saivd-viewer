import {decryptEnvelope, encryptEnvelopeBytes, readEnvelopeId} from "../saivd-envelope";

const meta = {
  assetId: "11111111-1111-1111-1111-111111111111",
  version: "watermarked" as const,
  filename: "clip.mp4",
};

describe("viewer saivd envelope", () => {
  it("reads the envelope id and recovers the video bytes", async () => {
    const plain = new TextEncoder().encode("viewer-video-bytes");
    const packed = await encryptEnvelopeBytes(plain, meta);

    expect(readEnvelopeId(packed.file)).toBe(packed.envelopeId);
    const opened = await decryptEnvelope(packed.file, packed.contentKey, meta);
    expect(Buffer.from(opened).toString()).toBe("viewer-video-bytes");
  });

  it("rejects a file whose authenticated filename does not match", async () => {
    const plain = new TextEncoder().encode("viewer-video-bytes");
    const packed = await encryptEnvelopeBytes(plain, meta);

    await expect(decryptEnvelope(packed.file, packed.contentKey, {...meta, filename: "other.mp4"})).rejects.toThrow();
  });
});
