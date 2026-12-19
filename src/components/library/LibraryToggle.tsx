"use client";

import {useContext, useState} from "react";
import {Button} from "@/components/ui/button";
import {ProfileContext} from "@/contexts/ProfileContext";
import {isPremiumActive} from "@/lib/plan";
import {useLibraryData} from "@/components/library/LibraryData";

export function LibraryToggle({kind, workId}: {kind: "video" | "image"; workId: string}) {
  const profile = useContext(ProfileContext)?.profile ?? null;
  const premium = isPremiumActive(profile);
  const shared = useLibraryData();
  const [message, setMessage] = useState<string | null>(null);
  const found = shared?.items.find((item) => (kind === "video" ? item.videoId === workId : item.imageId === workId));

  if (!premium) return null;

  return (
    <div className="mt-1">
      <p className="text-xs text-gray-600">{found ? "In public library" : "Not in public library"}</p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={async () => {
          setMessage(null);
          try {
            const response = found
              ? await fetch(`/api/library/items/${found.id}`, {method: "DELETE", credentials: "include"})
              : await fetch("/api/library/items", {
                  method: "POST",
                  credentials: "include",
                  headers: {"Content-Type": "application/json"},
                  body: JSON.stringify(kind === "video" ? {videoId: workId} : {imageId: workId}),
                });
            const body = await response.json().catch(() => ({}));
            if (!response.ok) {
              setMessage(body?.error?.message || "The library could not be changed");
              return;
            }
            await shared?.reload();
          } catch {
            setMessage("The library could not be changed");
          }
        }}>
        {found ? "Remove from public library" : "Add to public library"}
      </Button>
      {message ? <p className="text-xs text-red-700">{message}</p> : null}
    </div>
  );
}
