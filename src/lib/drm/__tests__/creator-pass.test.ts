import {generateKeyPairSync, sign} from "node:crypto";
import {readCreatorPass} from "../creator-pass";

const pair = generateKeyPairSync("ed25519");
const publicPem = pair.publicKey.export({type: "spki", format: "pem"}).toString();

function makePass(claims: Record<string, unknown>) {
  const payload = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  const signature = sign(null, Buffer.from(payload), pair.privateKey).toString("base64url");
  return `${payload}.${signature}`;
}

describe("creator pass", () => {
  const previous = {
    key: process.env.DRM_PASS_PUBLIC_KEY,
    app: process.env.NEXT_PUBLIC_APP_URL,
    creator: process.env.NEXT_PUBLIC_SAIVD_API_URL,
  };

  beforeEach(() => {
    process.env.DRM_PASS_PUBLIC_KEY = publicPem;
    process.env.NEXT_PUBLIC_APP_URL = "http://127.0.0.1:3101";
    process.env.NEXT_PUBLIC_SAIVD_API_URL = "http://localhost:3100";
  });

  afterEach(() => {
    process.env.DRM_PASS_PUBLIC_KEY = previous.key;
    process.env.NEXT_PUBLIC_APP_URL = previous.app;
    process.env.NEXT_PUBLIC_SAIVD_API_URL = previous.creator;
  });

  it("accepts a current pass for this Viewer", () => {
    const now = Math.floor(Date.now() / 1000);
    const claims = readCreatorPass(
      makePass({
        iss: "http://localhost:3100",
        aud: "http://127.0.0.1:3101",
        sub: "11111111-1111-4111-8111-111111111111",
        name: "Gallery Creator",
        plan: "premium",
        planEndsAt: "2027-12-19T00:00:00.000Z",
        jti: "pass-1",
        iat: now,
        exp: now + 120,
      }),
    );
    expect(claims?.name).toBe("Gallery Creator");
  });

  it("refuses the wrong audience, issuer, expiry and signature", () => {
    const now = Math.floor(Date.now() / 1000);
    const base = {
      iss: "http://localhost:3100",
      aud: "http://127.0.0.1:3101",
      sub: "11111111-1111-4111-8111-111111111111",
      name: "Gallery Creator",
      plan: "premium",
      planEndsAt: "2027-12-19T00:00:00.000Z",
      jti: "pass-2",
      iat: now,
      exp: now + 120,
    };
    expect(readCreatorPass(makePass({...base, aud: "http://localhost:3101"}))).toBeNull();
    expect(readCreatorPass(makePass({...base, iss: "http://example.test"}))).toBeNull();
    expect(readCreatorPass(makePass({...base, exp: now - 5}))).toBeNull();
    const good = makePass(base);
    expect(readCreatorPass(good.slice(0, -2) + "aa")).toBeNull();
  });
});
