"use client";

import {useEffect, useState} from "react";

export function LibraryToggle({kind, workId}: {kind: "video" | "image"; workId: string}) {
  const [itemId, setItemId] = useState<string | null>(null);

  async function load() {
    try {
      const response = await fetch("/api/library", {credentials: "include"});
      const body = response && typeof response.json === "function" ? await response.json().catch(() => ({})) : {};
      const items = body?.data?.items || [];
      const found = items.find((item: {id?: string; videoId?: string; imageId?: string}) =>
        kind === "video" ? item.videoId === workId : item.imageId === workId,
      );
      setItemId(found?.id || null);
    } catch {
      setItemId(null);
    }
  }

  useEffect(() => {
    void load();
  }, [kind, workId]);

  return (
    <button
      type="button"
      className="rounded border px-2 py-1 text-xs"
      onClick={async () => {
        try {
          if (itemId) {
            await fetch(`/api/library/items/${itemId}`, {method: "DELETE", credentials: "include"});
          } else {
            await fetch("/api/library/items", {
              method: "POST",
              credentials: "include",
              headers: {"Content-Type": "application/json"},
              body: JSON.stringify(kind === "video" ? {videoId: workId} : {imageId: workId}),
            });
          }
        } catch {
          return;
        }
        await load();
      }}>
      In public library
    </button>
  );
}
