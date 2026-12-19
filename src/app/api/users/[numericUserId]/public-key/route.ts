import {NextRequest, NextResponse} from "next/server";

const SAIVD_API_ORIGIN = (process.env.NEXT_PUBLIC_SAIVD_API_URL ?? "https://saivd.netlify.app").replace(/\/+$/, "");

/**
 * GET /api/users/[numericUserId]/public-key
 * Same-origin proxy to the creator app. Viewer verification looks up creator keys here.
 */
export async function GET(_request: NextRequest, context: {params: Promise<{numericUserId: string}>}) {
  const {numericUserId} = await context.params;
  const upstream = `${SAIVD_API_ORIGIN}/api/users/${encodeURIComponent(numericUserId)}/public-key`;
  const res = await fetch(upstream, {cache: "no-store", headers: {Accept: "application/json"}});
  const body = await res.text();
  return new NextResponse(body, {
    status: res.status,
    headers: {
      "Content-Type": res.headers.get("Content-Type") ?? "application/json",
      "Cache-Control": "public, max-age=300",
    },
  });
}
