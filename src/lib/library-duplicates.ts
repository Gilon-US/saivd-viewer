export type ImageFingerprint = {
  filename: string;
  file_size?: number | string | null;
};

export type VideoFingerprint = {
  filename: string;
};

export type LibraryName = {
  filename: string;
};

/** Same filename within one library, ignoring case and surrounding spaces. */
export function sameLibraryFilename(filename: string, existing: LibraryName[]): boolean {
  const name = filename.trim().toLowerCase();
  if (!name) return false;
  return existing.some((row) => row.filename.trim().toLowerCase() === name);
}

export function sameLibraryImage(filename: string, existing: LibraryName[]): boolean {
  return sameLibraryFilename(filename, existing);
}

export function sameLibraryVideo(filename: string, existing: LibraryName[]): boolean {
  return sameLibraryFilename(filename, existing);
}

export function duplicateLibraryMessage(kind: "image" | "video", filename: string): string {
  const library = kind === "image" ? "My Images" : "My Videos";
  return `You already have a file named "${filename}" in ${library}. Enter a different name, or cancel.`;
}
