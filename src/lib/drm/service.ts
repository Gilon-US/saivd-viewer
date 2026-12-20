import {createHash, createHmac, randomUUID, timingSafeEqual} from "node:crypto";
import {createClient} from "@supabase/supabase-js";

/** Self-contained so the stage test can load this file outside Next. */
export function requireLinkSecret(): string {
  const secret = process.env.DRM_LINK_SECRET ?? "";
  if (secret.length < 32) {
    throw new Error("DRM_LINK_SECRET is missing or shorter than 32 characters");
  }
  return secret;
}

export function linkToken(licenseId: string): string {
  return createHmac("sha256", requireLinkSecret()).update(`license:${licenseId}`).digest("base64url");
}

export function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

const VIEW_MS = 30 * 60 * 1000;

export function issueViewTicket(licenseId: string, startedAt: Date = new Date()): string {
  const exp = startedAt.getTime() + VIEW_MS;
  const payload = Buffer.from(JSON.stringify({licenseId, exp}), "utf8").toString("base64url");
  const signature = createHmac("sha256", requireLinkSecret()).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyViewTicket(ticket: string, licenseId: string, now: Date = new Date()): boolean {
  const secret = requireLinkSecret();
  const parts = ticket.split(".");
  if (parts.length !== 2) return false;
  const [payload, signature] = parts;
  const expected = createHmac("sha256", secret).update(payload).digest("base64url");
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  try {
    const body = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {licenseId?: string; exp?: number};
    if (body.licenseId !== licenseId) return false;
    if (typeof body.exp !== "number" || body.exp <= now.getTime()) return false;
    return true;
  } catch {
    return false;
  }
}

const COUNTRY_MAX_AGE_SEC = 120;

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Signed country from the edge function. Valid for 2 minutes. */
export function signedVisitorCountry(headers: Headers, now: Date = new Date()): string | null {
  const country = (headers.get("x-saivd-country") ?? "").toUpperCase();
  const raw = headers.get("x-saivd-country-sig") ?? "";
  const dot = raw.indexOf(".");
  if (!/^[A-Z]{2}$/.test(country) || dot < 1) return null;
  const unix = Number(raw.slice(0, dot));
  const signature = raw.slice(dot + 1);
  if (!Number.isInteger(unix) || !signature) return null;
  if (Math.abs(Math.floor(now.getTime() / 1000) - unix) > COUNTRY_MAX_AGE_SEC) return null;
  let secret = "";
  try {
    secret = requireLinkSecret();
  } catch {
    return null;
  }
  const expected = createHmac("sha256", secret).update(`${country}.${unix}`).digest("base64url");
  return safeEqual(signature, expected) ? country : null;
}

/** Country comes from the signed edge header. Locally, x-test-country only when the switch is on and Supabase is on this computer.
 * The edge function still needs a Netlify preview. */
export function visitorCountry(headers: Headers): string | null {
  const signed = signedVisitorCountry(headers);
  if (signed) return signed;
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const local = /localhost|127\.0\.0\.1/.test(supabase);
  if (process.env.DRM_TEST_COUNTRY === "1" && local) {
    const test = headers.get("x-test-country") ?? "";
    return /^[A-Za-z]{2}$/.test(test) ? test.toUpperCase() : null;
  }
  return null;
}

export function mediaLifetimeSeconds(kind: string, duration: number | null | undefined): number {
  if (kind === "image") return 10 * 60;
  if (duration == null || !Number.isFinite(duration) || duration <= 0) return 4 * 60 * 60;
  const seconds = Math.ceil(duration * 1.25 + 15 * 60);
  return Math.min(12 * 60 * 60, Math.max(30 * 60, seconds));
}

function serviceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase service role is not configured");
  return createClient(url, key, {auth: {autoRefreshToken: false, persistSession: false}});
}

export async function createLicense(input: {
  ownerId: string;
  videoId?: string;
  imageId?: string;
  label?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  maxViews?: number | null;
  countryMode?: string | null;
  countries?: string[] | null;
}) {
  requireLinkSecret();
  const id = randomUUID();
  const token = linkToken(id);
  const svc = serviceClient();
  const {data, error} = await svc
    .from("drm_licenses")
    .insert({
      id,
      owner_id: input.ownerId,
      video_id: input.videoId ?? null,
      image_id: input.imageId ?? null,
      token_hash: tokenHash(token),
      label: input.label ?? null,
      starts_at: input.startsAt ?? null,
      ends_at: input.endsAt ?? null,
      max_views: input.maxViews ?? null,
      country_mode: input.countryMode ?? null,
      countries: input.countries ?? [],
    })
    .select("id, video_id, image_id, label, starts_at, ends_at, max_views, views_used, country_mode, countries, revoked_at, created_at")
    .single();
  if (error || !data) {
    const err = new Error(error?.message || "Failed to create license");
    (err as Error & {code?: string}).code = error?.message;
    throw err;
  }
  return {...data, token};
}

export async function openLicense(token: string, opts: {country?: string | null; ticket?: string | null} = {}) {
  requireLinkSecret();
  const svc = serviceClient();
  const hash = tokenHash(token);
  const {data: license} = await svc.from("drm_licenses").select("id").eq("token_hash", hash).maybeSingle();
  const sameView = Boolean(license?.id && opts.ticket && verifyViewTicket(opts.ticket, license.id));
  const {data, error} = await svc.rpc("drm_open_license", {
    p_token_hash: hash,
    p_country: opts.country ?? null,
    p_same_view: sameView,
  });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || row.status !== "ok") {
    return {status: row?.status ?? "not_found", counted: false};
  }
  const ticket = sameView && opts.ticket ? opts.ticket : issueViewTicket(row.license_id, new Date());
  return {...row, ticket};
}
