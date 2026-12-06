"use client";

import {useCallback, useEffect, useState} from "react";
import {Alert, AlertDescription} from "@/components/ui/alert";
import {Button} from "@/components/ui/button";
import {Card, CardContent, CardHeader, CardTitle} from "@/components/ui/card";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {LoadingSpinner} from "@/components/ui/loading-spinner";
import {useAuth} from "@/contexts/AuthContext";
import {useProfile} from "@/contexts/ProfileContext";
import {ALL_IMAGE_TYPES, ALL_VIDEO_TYPES} from "@/lib/upload-type-options";
import {isStaffProfile} from "@/lib/app-role";

type SettingRow = {key: string; value: string | null; updated_at: string | null};

export default function GeneralSettingsPage() {
  const {user} = useAuth();
  const {profile, loading: profileLoading, initialized} = useProfile();
  const isStaff = isStaffProfile(profile, user?.email);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [maxVideoMb, setMaxVideoMb] = useState("5000");
  const [videoTypes, setVideoTypes] = useState<Set<string>>(new Set(ALL_VIDEO_TYPES.map((item) => item.mime)));
  const [maxImageMb, setMaxImageMb] = useState("500");
  const [minImageKb, setMinImageKb] = useState("0");
  const [imageTypes, setImageTypes] = useState<Set<string>>(new Set(["image/jpeg", "image/png", "image/webp"]));
  const [savingVideo, setSavingVideo] = useState(false);
  const [savingImage, setSavingImage] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [videoSaved, setVideoSaved] = useState(false);
  const [imageSaved, setImageSaved] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await fetch("/api/admin/settings", {credentials: "include"});
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.success) {
        throw new Error(body?.error?.message ?? "Failed to load settings");
      }
      const rows = (body.data ?? []) as SettingRow[];
      const value = (key: string) => rows.find((row) => row.key === key)?.value ?? "";
      if (value("max_video_size_mb")) setMaxVideoMb(value("max_video_size_mb"));
      if (value("allowed_video_types")) {
        setVideoTypes(new Set(value("allowed_video_types").split(",").map((item) => item.trim()).filter(Boolean)));
      }
      if (value("max_image_size_mb")) setMaxImageMb(value("max_image_size_mb"));
      if (value("min_image_size_kb") !== "") setMinImageKb(value("min_image_size_kb"));
      if (value("allowed_image_types")) {
        setImageTypes(new Set(value("allowed_image_types").split(",").map((item) => item.trim()).filter(Boolean)));
      }
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Failed to load settings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!initialized || profileLoading) return;
    if (isStaff) void load();
    else setLoading(false);
  }, [initialized, profileLoading, isStaff, load]);

  const toggle = (mime: string, current: Set<string>, setCurrent: (next: Set<string>) => void) => {
    const next = new Set(current);
    if (next.has(mime)) {
      if (next.size === 1) return;
      next.delete(mime);
    } else {
      next.add(mime);
    }
    setCurrent(next);
  };

  const save = async (updates: {key: string; value: string}[], which: "video" | "image") => {
    const setSaving = which === "video" ? setSavingVideo : setSavingImage;
    const setError = which === "video" ? setVideoError : setImageError;
    const setSaved = which === "video" ? setVideoSaved : setImageSaved;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: {"Content-Type": "application/json"},
        credentials: "include",
        body: JSON.stringify(updates),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.success) {
        throw new Error(body?.error?.message ?? "Failed to save");
      }
      setSaved(true);
      await load();
      setTimeout(() => setSaved(false), 3000);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  if (!initialized || profileLoading || loading) {
    return (
      <div className="flex justify-center py-12">
        <LoadingSpinner />
      </div>
    );
  }

  if (!isStaff) {
    return (
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Access denied</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Only admin and superuser accounts can manage application settings.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-2xl font-semibold mb-1">General</h2>
        <p className="text-gray-600 dark:text-gray-300 text-sm">
          Upload limits for protected .saivd files. A change applies to the next upload.
        </p>
      </div>

      {loadError && (
        <Alert variant="destructive">
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Video upload</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-1">
            <Label htmlFor="max_video_size_mb">Max video upload size</Label>
            <div className="flex items-center gap-3">
              <Input
                id="max_video_size_mb"
                type="number"
                min={1}
                value={maxVideoMb}
                onChange={(event) => setMaxVideoMb(event.target.value)}
                className="w-36"
                disabled={savingVideo}
              />
              <span className="text-sm text-gray-500">MB</span>
            </div>
          </div>
          <TypeChoices
            label="Allowed video types"
            options={ALL_VIDEO_TYPES}
            selected={videoTypes}
            disabled={savingVideo}
            onToggle={(mime) => toggle(mime, videoTypes, setVideoTypes)}
          />
          {videoError && (
            <Alert variant="destructive">
              <AlertDescription>{videoError}</AlertDescription>
            </Alert>
          )}
          {videoSaved && (
            <Alert>
              <AlertDescription>Video upload settings saved.</AlertDescription>
            </Alert>
          )}
          <Button
            onClick={() =>
              void save(
                [
                  {key: "max_video_size_mb", value: maxVideoMb},
                  {key: "allowed_video_types", value: Array.from(videoTypes).join(",")},
                ],
                "video",
              )
            }
            disabled={savingVideo}>
            {savingVideo ? "Saving…" : "Save video settings"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Image upload</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-1">
            <Label htmlFor="max_image_size_mb">Max image upload size</Label>
            <div className="flex items-center gap-3">
              <Input
                id="max_image_size_mb"
                type="number"
                min={1}
                value={maxImageMb}
                onChange={(event) => setMaxImageMb(event.target.value)}
                className="w-36"
                disabled={savingImage}
              />
              <span className="text-sm text-gray-500">MB</span>
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="min_image_size_kb">Min image upload size</Label>
            <div className="flex items-center gap-3">
              <Input
                id="min_image_size_kb"
                type="number"
                min={0}
                value={minImageKb}
                onChange={(event) => setMinImageKb(event.target.value)}
                className="w-36"
                disabled={savingImage}
              />
              <span className="text-sm text-gray-500">KB (0 turns the minimum off)</span>
            </div>
          </div>
          <TypeChoices
            label="Allowed image types"
            options={ALL_IMAGE_TYPES}
            selected={imageTypes}
            disabled={savingImage}
            onToggle={(mime) => toggle(mime, imageTypes, setImageTypes)}
          />
          {imageError && (
            <Alert variant="destructive">
              <AlertDescription>{imageError}</AlertDescription>
            </Alert>
          )}
          {imageSaved && (
            <Alert>
              <AlertDescription>Image upload settings saved.</AlertDescription>
            </Alert>
          )}
          <Button
            onClick={() =>
              void save(
                [
                  {key: "max_image_size_mb", value: maxImageMb},
                  {key: "min_image_size_kb", value: minImageKb},
                  {key: "allowed_image_types", value: Array.from(imageTypes).join(",")},
                ],
                "image",
              )
            }
            disabled={savingImage}>
            {savingImage ? "Saving…" : "Save image settings"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function TypeChoices({
  label,
  options,
  selected,
  disabled,
  onToggle,
}: {
  label: string;
  options: {mime: string; label: string; ext: string}[];
  selected: Set<string>;
  disabled: boolean;
  onToggle: (mime: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {options.map((option) => {
          const checked = selected.has(option.mime);
          const isLast = checked && selected.size === 1;
          return (
            <label
              key={option.mime}
              className={`flex items-center gap-2 px-3 py-2 rounded-md border text-sm cursor-pointer select-none ${
                checked
                  ? "border-gray-900 bg-gray-900 text-white dark:border-gray-100 dark:bg-gray-100 dark:text-gray-900"
                  : "border-gray-200 dark:border-gray-700"
              } ${disabled || isLast ? "opacity-60" : ""}`}>
              <input
                type="checkbox"
                className="sr-only"
                checked={checked}
                disabled={disabled || isLast}
                onChange={() => onToggle(option.mime)}
              />
              {option.label}
              <span className="text-xs opacity-70">{option.ext}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}
