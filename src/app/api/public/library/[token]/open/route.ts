import {NextRequest} from "next/server";
import {findLibraryByToken} from "@/lib/drm/library";
import {requireLinkSecret} from "@/lib/drm/secret";
import {openPublicLibraryItem} from "@/lib/drm/public-library";
import {publicJson, publicOptions, publicRefusal} from "@/lib/drm/public-response";

export async function OPTIONS() {
  return publicOptions();
}

export async function POST(request: NextRequest, context: {params: Promise<{token: string}>}) {
  try {
    requireLinkSecret();
  } catch {
    return publicRefusal("not_found");
  }
  const {token} = await context.params;
  const body = (await request.json().catch(() => ({}))) as {itemId?: unknown};
  const itemId = typeof body.itemId === "string" ? body.itemId : "";
  if (!itemId) return publicRefusal("not_found");
  const library = await findLibraryByToken(token);
  if (!library || !library.is_public) return publicRefusal("not_found");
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
