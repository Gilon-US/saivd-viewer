import {NextRequest} from "next/server";
import {findLibraryByToken} from "@/lib/drm/library";
import {
  LIBRARY_SESSION_COOKIE,
  LIBRARY_SESSION_MAX_AGE_SECONDS,
  librarySessionCookie,
  sealLibrarySession,
} from "@/lib/drm/library-session";
import {requireLinkSecret} from "@/lib/drm/secret";
import {publicJson, publicOptions, publicRefusal} from "@/lib/drm/public-response";

function requestIsHttps(request: NextRequest) {
  const proto = request.headers.get("x-forwarded-proto") || request.nextUrl.protocol.replace(":", "") || "http";
  return proto === "https";
}

export async function OPTIONS() {
  return publicOptions();
}

export async function POST(request: NextRequest) {
  try {
    requireLinkSecret();
  } catch {
    return publicRefusal("not_found");
  }
  const body = (await request.json().catch(() => ({}))) as {token?: unknown};
  const token = typeof body.token === "string" ? body.token : "";
  if (!token) return publicRefusal("not_found");
  const library = await findLibraryByToken(token);
  if (!library || !library.is_public) return publicRefusal("not_found");

  const response = publicJson({success: true});
  response.cookies.set(
    LIBRARY_SESSION_COOKIE,
    sealLibrarySession({
      libraryId: library.id,
      version: library.link_version,
      exp: Date.now() + LIBRARY_SESSION_MAX_AGE_SECONDS * 1000,
    }),
    librarySessionCookie(requestIsHttps(request)),
  );
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
