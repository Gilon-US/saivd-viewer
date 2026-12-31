import {NextRequest} from "next/server";
import {findLibraryById} from "@/lib/drm/library";
import {LIBRARY_SESSION_COOKIE, openLibrarySession} from "@/lib/drm/library-session";
import {requireLinkSecret} from "@/lib/drm/secret";
import {openPublicLibraryItem} from "@/lib/drm/public-library";
import {publicJson, publicOptions, publicRefusal} from "@/lib/drm/public-response";

export async function OPTIONS() {
  return publicOptions();
}

export async function POST(request: NextRequest) {
  try {
    requireLinkSecret();
  } catch {
    return publicRefusal("not_found");
  }
  const session = openLibrarySession(request.cookies.get(LIBRARY_SESSION_COOKIE)?.value);
  if (!session) return publicRefusal("not_found");
  const body = (await request.json().catch(() => ({}))) as {itemId?: unknown};
  const itemId = typeof body.itemId === "string" ? body.itemId : "";
  if (!itemId) return publicRefusal("not_found");
  const library = await findLibraryById(session.libraryId);
  if (!library || !library.is_public || library.link_version !== session.version) return publicRefusal("not_found");
  try {
    const opened = await openPublicLibraryItem(library, itemId);
    if (!opened) return publicRefusal("not_found");
    return publicJson({
      success: true,
      ...opened,
      data: opened,
    });
  } catch {
    return publicRefusal("not_found");
  }
}
