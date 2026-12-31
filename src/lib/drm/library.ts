import {createServiceRoleClient} from "@/utils/supabase/admin";
import {
  libraryLink,
  libraryMacMatches,
  libraryTokenHash,
  parseLibraryPublicToken,
} from "@/lib/drm/library-token";
import {tokenHash} from "@/lib/drm/link-token";

type LibraryRow = {id: string; title: string | null; is_public: boolean; link_version: number};

const LIBRARY_SELECT = "id, title, is_public, link_version";

export async function findLibraryById(libraryId: string): Promise<LibraryRow | null> {
  const svc = createServiceRoleClient();
  const found = await svc.from("drm_libraries").select(LIBRARY_SELECT).eq("id", libraryId).maybeSingle();
  return found.data ?? null;
}

/** Find a library by the presented public token. Legacy hash lookup stays for existing links. */
export async function findLibraryByToken(token: string): Promise<LibraryRow | null> {
  const svc = createServiceRoleClient();
  const presented = parseLibraryPublicToken(token);
  if (presented) {
    const byId = await svc.from("drm_libraries").select(LIBRARY_SELECT).eq("id", presented.libraryId).maybeSingle();
    if (!byId.data) return null;
    return libraryMacMatches(byId.data.id, byId.data.link_version, presented.mac) ? byId.data : null;
  }
  const byHash = await svc.from("drm_libraries").select(LIBRARY_SELECT).eq("token_hash", tokenHash(token)).maybeSingle();
  return byHash.data ?? null;
}

export async function ensureLibrary(ownerId: string) {
  const svc = createServiceRoleClient();
  const existing = await svc.from("drm_libraries").select("id, title, is_public, link_version").eq("owner_id", ownerId).maybeSingle();
  if (existing.data) return existing.data;
  const id = crypto.randomUUID();
  const inserted = await svc
    .from("drm_libraries")
    .insert({id, owner_id: ownerId, title: null, is_public: false, link_version: 1, token_hash: libraryTokenHash(id, 1)})
    .select("id, title, is_public, link_version")
    .maybeSingle();
  if (inserted.data) return inserted.data;
  const again = await svc.from("drm_libraries").select("id, title, is_public, link_version").eq("owner_id", ownerId).maybeSingle();
  return again.data;
}

export async function presentLibrary(ownerId: string) {
  const library = await ensureLibrary(ownerId);
  if (!library) return null;
  const svc = createServiceRoleClient();
  const items = await svc.from("drm_library_items").select("id, video_id, image_id").eq("library_id", library.id).order("created_at");
  return {
    id: library.id,
    title: library.title,
    isPublic: library.is_public,
    link: libraryLink(library.id, library.link_version),
    items: (items.data || []).map((item) => ({id: item.id, videoId: item.video_id, imageId: item.image_id})),
  };
}
