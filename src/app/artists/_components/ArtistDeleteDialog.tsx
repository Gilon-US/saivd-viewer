"use client";

import {AlertTriangleIcon, XIcon} from "lucide-react";
import {displayFileName} from "@/lib/utils";
import {OutlineButton} from "./ArtistButton";

type ArtistDeleteDialogProps = {
  isOpen: boolean;
  filename: string;
  mediaKind: "video" | "image";
  isDeleting?: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

/**
 * Delete confirm for the artist Library. Warns that every share link stops working.
 * Uses the same delete handlers as the shared grids (wired by the parent).
 */
export function ArtistDeleteDialog({
  isOpen,
  filename,
  mediaKind,
  isDeleting = false,
  onClose,
  onConfirm,
}: ArtistDeleteDialogProps) {
  if (!isOpen) return null;

  const kindLabel = mediaKind === "image" ? "image" : "clip";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="artist-delete-title"
        className="w-full max-w-md rounded-(--saivd-radius-md) border border-(--saivd-gray-100) bg-(--saivd-white) shadow-lg"
      >
        <div className="flex items-center justify-between border-b border-(--saivd-gray-100) px-4 py-3">
          <h2 id="artist-delete-title" className="text-lg font-semibold text-red-600">
            Delete {kindLabel}
          </h2>
          <button
            type="button"
            className="inline-flex size-9 items-center justify-center rounded-(--saivd-radius-sm) text-(--saivd-slate-600) hover:bg-(--saivd-steel-deep)/5"
            onClick={onClose}
            disabled={isDeleting}
            aria-label="Close"
          >
            <XIcon className="size-5" aria-hidden />
          </button>
        </div>
        <div className="flex gap-3 p-5">
          <AlertTriangleIcon className="mt-0.5 size-6 shrink-0 text-red-500" aria-hidden />
          <div className="min-w-0 space-y-2">
            <p className="font-medium text-(--saivd-steel-deep)">
              Delete &ldquo;{displayFileName(filename)}&rdquo; from your viewer?
            </p>
            <p className="text-sm text-(--saivd-slate-600)">
              Every link to this {kindLabel} stops working. This cannot be undone.
            </p>
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-(--saivd-gray-100) px-4 py-3">
          <OutlineButton onClick={onClose} disabled={isDeleting}>
            Keep it
          </OutlineButton>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="inline-flex min-h-11 items-center justify-center rounded-(--saivd-radius-md) bg-red-600 px-5 text-base font-semibold text-white hover:bg-red-700 disabled:opacity-50"
          >
            {isDeleting ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}
