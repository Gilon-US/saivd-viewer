import {createServiceRoleClient} from "@/utils/supabase/admin";
import {libraryLink, libraryTokenHash} from "@/lib/drm/library-token";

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
