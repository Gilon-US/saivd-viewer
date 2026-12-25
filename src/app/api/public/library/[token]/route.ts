import {NextRequest} from "next/server";
import {findLibraryByToken} from "@/lib/drm/library";
import {requireLinkSecret} from "@/lib/drm/secret";
import {listPublicLibrary} from "@/lib/drm/public-library";
import {publicJson, publicOptions, publicRefusal} from "@/lib/drm/public-response";

export async function OPTIONS() {
  return publicOptions();
}

export async function GET(_request: NextRequest, context: {params: Promise<{token: string}>}) {
  try {
    requireLinkSecret();
  } catch {
    return publicRefusal("not_found");
  }
  const {token} = await context.params;
  const library = await findLibraryByToken(token);
  if (!library || !library.is_public) return publicRefusal("not_found");
  return publicJson({success: true, data: await listPublicLibrary(library)});
}
