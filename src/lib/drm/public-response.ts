import {NextResponse} from "next/server";
import {visitorMessage} from "@/lib/drm/messages";

export function publicHeaders(extra?: Record<string, string>) {
  return {
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Test-Country",
    ...extra,
  };
}

export function publicJson(body: unknown, status = 200) {
  return NextResponse.json(body, {status, headers: publicHeaders()});
}

export function publicRefusal(code: string) {
  const status = code === "not_found" ? 404 : 403;
  return publicJson({success: false, error: {code, message: visitorMessage(code)}}, status);
}

export function publicOptions() {
  return new NextResponse(null, {status: 204, headers: publicHeaders()});
}
