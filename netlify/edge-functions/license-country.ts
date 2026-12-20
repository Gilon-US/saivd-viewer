/** Signs the visitor country for license open requests. Incoming country headers are discarded. */

type EdgeContext = {
  geo?: {country?: {code?: string}};
  next: (request?: Request) => Promise<Response> | Response;
};

function linkSecret(): string {
  const runtime = globalThis as {Netlify?: {env?: {get?: (name: string) => string | undefined}}; process?: {env?: Record<string, string | undefined>}};
  return runtime.Netlify?.env?.get?.("DRM_LINK_SECRET") || runtime.process?.env?.DRM_LINK_SECRET || "";
}

function base64url(bytes: ArrayBuffer): string {
  const raw = String.fromCharCode(...new Uint8Array(bytes));
  return btoa(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function signCountry(secret: string, country: string, unix: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), {name: "HMAC", hash: "SHA-256"}, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${country}.${unix}`));
  return `${unix}.${base64url(mac)}`;
}

export async function stampCountry(request: Request, context: EdgeContext): Promise<Request> {
  const headers = new Headers(request.headers);
  headers.delete("x-saivd-country");
  headers.delete("x-saivd-country-sig");
  const code = (context.geo?.country?.code || "").toUpperCase();
  const secret = linkSecret();
  if (/^[A-Z]{2}$/.test(code) && secret.length >= 32) {
    const unix = Math.floor(Date.now() / 1000);
    headers.set("x-saivd-country", code);
    headers.set("x-saivd-country-sig", await signCountry(secret, code, unix));
  }
  return new Request(request, {headers});
}

export default async function licenseCountry(request: Request, context: EdgeContext) {
  const stamped = await stampCountry(request, context);
  return context.next(stamped);
}
