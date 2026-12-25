"use client";

import {useEffect, useState} from "react";
import {Button} from "@/components/ui/button";

function galleryPath(link: string): string {
  try {
    return new URL(link).pathname;
  } catch {
    return link;
  }
}

/** Opens the public library for a session started from the creator screen. */
export function OpenGalleryLink() {
  const [galleryHref, setGalleryHref] = useState("");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch("/api/library", {credentials: "include"});
        const body = await response.json().catch(() => ({}));
        const link = typeof body?.data?.link === "string" ? body.data.link : "";
        if (!cancelled && response.ok && link) setGalleryHref(galleryPath(link));
      } catch {
        // Leave the control hidden when the library link is unavailable.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!galleryHref) return null;

  return (
    <Button asChild size="sm">
      <a href={galleryHref} target="_blank" rel="noopener noreferrer">
        Open public gallery
      </a>
    </Button>
  );
}
