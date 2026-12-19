"use client";

import {useState, type CSSProperties, type SyntheticEvent} from "react";

export const DEFAULT_THUMB_ASPECT = 16 / 9;

/** Positive finite aspect (width / height), otherwise the fallback. */
export function positiveAspect(
  value: number | null | undefined,
  fallback = DEFAULT_THUMB_ASPECT,
): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
}

/** Stored pixel aspect, or null when the record has no usable size. */
export function knownAspectFromDimensions(
  width: number | null | undefined,
  height: number | null | undefined,
): number | null {
  if (
    width != null &&
    height != null &&
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    width > 0 &&
    height > 0
  ) {
    return width / height;
  }
  return null;
}

/** Stored display aspect, or null when the record has none. */
export function knownAspect(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

export function thumbAspectStyle(aspect: number): CSSProperties {
  return {["--library-thumb-ar" as string]: String(positiveAspect(aspect))};
}

/** Use stored dimensions when present; otherwise adopt the loaded preview size. */
export function useThumbAspect(knownAspectValue: number | null | undefined) {
  const known = knownAspect(knownAspectValue);
  const [measured, setMeasured] = useState<number | null>(null);
  const aspect = known ?? measured ?? DEFAULT_THUMB_ASPECT;
  const onImgLoad = (e: SyntheticEvent<HTMLImageElement>) => {
    if (known != null) return;
    const img = e.currentTarget;
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      setMeasured(img.naturalWidth / img.naturalHeight);
    }
  };
  return {aspect, onImgLoad, style: thumbAspectStyle(aspect)};
}
