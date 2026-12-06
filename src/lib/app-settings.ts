import {createServiceRoleClient} from "@/utils/supabase/admin";
import {ALL_IMAGE_TYPES, ALL_VIDEO_TYPES} from "@/lib/upload-type-options";

export {ALL_IMAGE_TYPES, ALL_VIDEO_TYPES};

/** Fallbacks used when the settings row is missing. */
const DEFAULTS: Record<string, string> = {
  max_video_size_mb: "5000",
  allowed_video_types: "video/mp4,video/quicktime,video/x-msvideo,video/webm",
  max_image_size_mb: "500",
  min_image_size_kb: "0",
  allowed_image_types: "image/jpeg,image/png,image/webp",
};

export type SettingType = "integer" | "csv";

export type SettingDef = {
  key: string;
  label: string;
  description: string;
  type: SettingType;
};

export const SETTING_DEFS: SettingDef[] = [
  {
    key: "max_video_size_mb",
    label: "Max video upload size (MB)",
    description: "Maximum file size allowed for a single video upload, in megabytes.",
    type: "integer",
  },
  {
    key: "allowed_video_types",
    label: "Allowed video types",
    description: "Video types accepted after a .saivd file is opened. At least one must be selected.",
    type: "csv",
  },
  {
    key: "max_image_size_mb",
    label: "Max image upload size (MB)",
    description: "Maximum file size allowed for a single image upload, in megabytes.",
    type: "integer",
  },
  {
    key: "min_image_size_kb",
    label: "Min image upload size (KB)",
    description: "Minimum file size for a single image upload, in kilobytes. 0 disables the minimum.",
    type: "integer",
  },
  {
    key: "allowed_image_types",
    label: "Allowed image types",
    description: "Image types accepted after a .saivd file is opened. At least one must be selected.",
    type: "csv",
  },
];

export function getSettingDefault(key: string): string {
  return DEFAULTS[key] ?? "";
}

export function validateSettingValue(key: string, value: string): string | null {
  const def = SETTING_DEFS.find((item) => item.key === key);
  if (!def) return `Unknown setting key: ${key}`;

  const trimmed = value.trim();
  if (trimmed === "") return `Value for ${key} must be a non-empty string`;

  if (def.type === "integer") {
    const n = parseInt(trimmed, 10);
    if (key === "min_image_size_kb") {
      if (isNaN(n) || n < 0) return `${def.label} must be zero or a positive integer`;
    } else if (isNaN(n) || n <= 0) {
      return `${def.label} must be a positive integer`;
    }
  }

  if (def.type === "csv") {
    const parts = trimmed.split(",").map((part) => part.trim()).filter(Boolean);
    if (parts.length === 0) return `${def.label} must include at least one type`;
    const known = new Set(
      (key === "allowed_video_types" ? ALL_VIDEO_TYPES : ALL_IMAGE_TYPES).map((item) => item.mime),
    );
    const unknown = parts.filter((part) => !known.has(part));
    if (unknown.length > 0) return `Unknown type: ${unknown.join(", ")}`;
  }

  return null;
}

export async function getSetting(key: string): Promise<string> {
  try {
    const client = createServiceRoleClient();
    const {data} = await client.from("app_settings").select("value").eq("key", key).maybeSingle();
    if (data?.value !== undefined && data.value !== null && data.value !== "") return data.value;
  } catch {
    // fall through to default
  }
  return DEFAULTS[key] ?? "";
}

export async function getMaxVideoSizeMb(): Promise<number> {
  const mb = parseInt(await getSetting("max_video_size_mb"), 10);
  return isNaN(mb) || mb <= 0 ? 5000 : mb;
}

export async function getMaxVideoSizeBytes(): Promise<number> {
  return (await getMaxVideoSizeMb()) * 1024 * 1024;
}

export async function getMaxImageSizeMb(): Promise<number> {
  const mb = parseInt(await getSetting("max_image_size_mb"), 10);
  return isNaN(mb) || mb <= 0 ? 500 : mb;
}

export async function getMaxImageSizeBytes(): Promise<number> {
  return (await getMaxImageSizeMb()) * 1024 * 1024;
}

export async function getMinImageSizeKb(): Promise<number> {
  const kb = parseInt(await getSetting("min_image_size_kb"), 10);
  return isNaN(kb) || kb < 0 ? 0 : kb;
}

export async function getMinImageSizeBytes(): Promise<number> {
  return (await getMinImageSizeKb()) * 1024;
}

export async function getAllowedVideoTypes(): Promise<string[]> {
  const raw = await getSetting("allowed_video_types");
  const types = raw.split(",").map((item) => item.trim()).filter(Boolean);
  return types.length > 0 ? types : DEFAULTS.allowed_video_types.split(",");
}

export async function getAllowedImageTypes(): Promise<string[]> {
  const raw = await getSetting("allowed_image_types");
  const types = raw.split(",").map((item) => item.trim()).filter(Boolean);
  return types.length > 0 ? types : DEFAULTS.allowed_image_types.split(",");
}
