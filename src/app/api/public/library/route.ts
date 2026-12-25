import {NextRequest} from "next/server";
import {findLibraryById} from "@/lib/drm/library";
import {LIBRARY_SESSION_COOKIE, openLibrarySession} from "@/lib/drm/library-session";
import {requireLinkSecret} from "@/lib/drm/secret";
import {listPublicLibrary} from "@/lib/drm/public-library";
import {publicJson, publicOptions, publicRefusal} from "@/lib/drm/public-response";

export async function OPTIONS() {
  return publicOptions();
}

export async function GET(request: NextRequest) {
  try {
    requireLinkSecret();
  } catch {
    return publicRefusal("not_found");
  }
  const session = openLibrarySession(request.cookies.get(LIBRARY_SESSION_COOKIE)?.value);
  if (!session) return publicRefusal("not_found");
  const library = await findLibraryById(session.libraryId);
  if (!library || !library.is_public || library.link_version !== session.version) return publicRefusal("not_found");
  return publicJson({success: true, data: await listPublicLibrary(library)});
}
