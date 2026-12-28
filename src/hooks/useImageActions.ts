"use client";

import {useCallback, useState} from "react";
import type {ImageRecord} from "@/hooks/useImages";
import {useToast} from "@/hooks/useToast";
import {workIsLicensed} from "@/hooks/useLicenses";
import {displayFileName} from "@/lib/display-file-name";

/**
 * Everything an image library does besides rendering: lightbox, share link, embed code, delete.
 * Shared by the viewer UI (/dashboard) and the artist UI (/artists).
 */
export function useImageActions({
  onRefresh,
  onDelete,
}: {
  onRefresh: () => void;
  onDelete: (id: string) => Promise<void>;
}) {
  const {toast} = useToast();
  const [deleteDialog, setDeleteDialog] = useState<{
    isOpen: boolean;
    image: ImageRecord | null;
    isDeleting: boolean;
  }>({isOpen: false, image: null, isDeleting: false});

  const [lightbox, setLightbox] = useState<ImageRecord | null>(null);

  const handleCopyLink = useCallback(
    async (image: ImageRecord) => {
      if (await workIsLicensed("image", image.id)) {
        toast({title: "Shared by license", description: "This work is shared by license.", variant: "success"});
        return;
      }
      const origin =
        typeof window !== "undefined" && window.location?.origin ? window.location.origin : "";
      const copyUrl = `${origin}/i/${image.id}`;
      try {
        await navigator.clipboard.writeText(copyUrl);
        toast({title: "Link copied", description: copyUrl, variant: "success"});
      } catch (err) {
        toast({
          title: "Couldn't copy link",
          description: err instanceof Error ? err.message : "Copy failed",
          variant: "error",
        });
      }
    },
    [toast],
  );

  const handleCopyEmbed = useCallback(
    async (imageId: string) => {
      if (await workIsLicensed("image", imageId)) {
        toast({title: "Shared by license", description: "This work is shared by license.", variant: "success"});
        return;
      }
      const origin =
        typeof window !== "undefined" && window.location?.origin ? window.location.origin : "";
      const embedUrl = `${origin}/embed/i/${imageId}`;
      const snippet =
        `<div style="width:100%;max-width:100%;margin:0 auto;">\n` +
        `  <iframe src="${embedUrl}"\n` +
        `          style="width:100%;aspect-ratio:1/1;border:0;display:block;"\n` +
        `          loading="lazy"\n` +
        `          referrerpolicy="strict-origin-when-cross-origin"\n` +
        `          title="SAIVD verified image"></iframe>\n` +
        `</div>`;
      try {
        await navigator.clipboard.writeText(snippet);
        toast({title: "Embed code copied", description: "Paste it into your site's HTML.", variant: "success"});
      } catch (err) {
        toast({
          title: "Couldn't copy embed code",
          description: err instanceof Error ? err.message : "Copy failed",
          variant: "error",
        });
      }
    },
    [toast],
  );

  const handleDeleteConfirm = async () => {
    if (!deleteDialog.image) return;
    setDeleteDialog((prev) => ({...prev, isDeleting: true}));
    try {
      await onDelete(deleteDialog.image.id);
      toast({title: "Image deleted", description: `"${displayFileName(deleteDialog.image.filename)}" has been deleted.`});
      setDeleteDialog({isOpen: false, image: null, isDeleting: false});
      onRefresh();
    } catch (e) {
      toast({
        title: "Delete failed",
        description: e instanceof Error ? e.message : "Failed to delete image",
        variant: "error",
      });
      setDeleteDialog((prev) => ({...prev, isDeleting: false}));
    }
  };

  const handleDeleteClick = (image: ImageRecord) => setDeleteDialog({isOpen: true, image, isDeleting: false});
  const handleDeleteCancel = () => setDeleteDialog({isOpen: false, image: null, isDeleting: false});

  return {
    deleteDialog,
    lightbox,
    setLightbox,
    handleCopyLink,
    handleCopyEmbed,
    handleDeleteClick,
    handleDeleteCancel,
    handleDeleteConfirm,
  };
}
