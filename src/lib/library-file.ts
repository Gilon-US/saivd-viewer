export const MAX_IMAGE_BYTES = 500 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 5000 * 1024 * 1024;

function limitLabel(bytes: number): string {
  if (bytes > 0 && bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024)).toLocaleString("en-US")}KB`;
  }
  return `${(bytes / (1024 * 1024)).toLocaleString("en-US")}MB`;
}

export type LibraryKind = "image" | "video";

export type LibrarySizeLimits = {
  maxImageBytes?: number;
  maxVideoBytes?: number;
  minImageBytes?: number;
  allowedImageTypes?: string[];
  allowedVideoTypes?: string[];
};

export function libraryKindForFile(file: File): LibraryKind {
  return file.type.startsWith("image/") ? "image" : "video";
}

function typeAllowed(type: string, allowed: string[]): boolean {
  const normalized = type === "image/jpg" ? "image/jpeg" : type;
  return allowed.includes(type) || allowed.includes(normalized);
}

/** Size and type rule for the library that will store this file. */
export function libraryFileError(file: File, limits?: LibrarySizeLimits): string | null {
  const kind = libraryKindForFile(file);
  const maxImage = limits?.maxImageBytes ?? MAX_IMAGE_BYTES;
  const maxVideo = limits?.maxVideoBytes ?? MAX_VIDEO_BYTES;
  const minImage = limits?.minImageBytes ?? 0;

  if (kind === "image") {
    if (limits?.allowedImageTypes && !typeAllowed(file.type, limits.allowedImageTypes)) {
      return "This image type is not allowed.";
    }
    if (minImage > 0 && file.size < minImage) {
      return `File is too small. Minimum size is ${limitLabel(minImage)}.`;
    }
    if (file.size > maxImage) {
      return `File is too large. Maximum size is ${limitLabel(maxImage)}.`;
    }
    return null;
  }

  if (limits?.allowedVideoTypes && !typeAllowed(file.type, limits.allowedVideoTypes)) {
    return "This video type is not allowed.";
  }
  if (file.size > maxVideo) {
    return `File is too large. Maximum size is ${limitLabel(maxVideo)}.`;
  }
  return null;
}
