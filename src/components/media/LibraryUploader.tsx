"use client";

import {useEffect, useState} from "react";
import FileUploader from "@/components/FileUploader";
import {Button} from "@/components/ui/button";
import {Card, CardContent} from "@/components/ui/card";
import {Progress} from "@/components/ui/progress";
import {Alert, AlertDescription} from "@/components/ui/alert";
import {LoadingSpinner} from "@/components/ui/loading-spinner";
import {useImageUpload} from "@/hooks/useImageUpload";
import {useVideoUpload} from "@/hooks/useVideoUpload";
import {sameLibraryFilename, type LibraryName} from "@/lib/library-duplicates";
import {DuplicateNamePrompt, fileWithName} from "@/components/media/DuplicateNamePrompt";
import {libraryFileError, libraryKindForFile, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, type LibraryKind, type LibrarySizeLimits} from "@/lib/library-file";
import {isSaivdFile, openSaivdFile} from "@/lib/open-saivd-file";
import {displayFileName} from "@/lib/display-file-name";

export type LibraryUploadResult = {
  kind: LibraryKind;
  filename: string;
};

type LibraryUploaderProps = {
  onUploadComplete?: (result: LibraryUploadResult) => void;
  className?: string;
};

export function LibraryUploader({onUploadComplete, className = ""}: LibraryUploaderProps) {
  const [selected, setSelected] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [decrypting, setDecrypting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [duplicate, setDuplicate] = useState(false);
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const [libraryNames, setLibraryNames] = useState<LibraryName[]>([]);
  const [sizeLimits, setSizeLimits] = useState<LibrarySizeLimits>({
    maxImageBytes: MAX_IMAGE_BYTES,
    maxVideoBytes: MAX_VIDEO_BYTES,
  });
  const {uploadImage} = useImageUpload();
  const {uploadVideo, cancelUpload, uploads} = useVideoUpload();

  const kind: LibraryKind | null = selected ? libraryKindForFile(selected) : null;

  useEffect(() => {
    void fetch("/api/upload/limits", {credentials: "include"})
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!response.ok || !body?.success) return;
        const video = body.data?.video;
        const image = body.data?.image;
        setSizeLimits({
          maxVideoBytes: video?.maxSizeBytes,
          maxImageBytes: image?.maxSizeBytes,
          minImageBytes: image?.minSizeBytes,
          allowedVideoTypes: video?.allowedTypes,
          allowedImageTypes: image?.allowedTypes,
        });
      })
      .catch(() => {});
  }, []);

  const currentUpload = selected
    ? Object.values(uploads).find(
        (upload) =>
          upload.file.name === selected.name &&
          upload.file.size === selected.size &&
          upload.file.lastModified === selected.lastModified,
      )
    : null;
  const uploadingVideo = currentUpload?.uploading ?? false;
  const uploading = uploadingImage || uploadingVideo;

  useEffect(() => {
    if (!selected) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selected);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selected]);

  useEffect(() => {
    if (!selected || !kind) {
      setDuplicate(false);
      setCheckingDuplicate(false);
      return;
    }

    let cancelled = false;
    setCheckingDuplicate(true);
    setDuplicate(false);
    const endpoint = kind === "image" ? "/api/images/dedup-index" : "/api/videos/dedup-index";

    void fetch(endpoint, {credentials: "include"})
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!response.ok || !body?.success) return [] as LibraryName[];
        const rows = (kind === "image" ? body.data?.images : body.data?.videos) ?? [];
        return rows as LibraryName[];
      })
      .then((names) => {
        if (cancelled) return;
        setLibraryNames(names);
        if (sameLibraryFilename(selected.name, names)) setDuplicate(true);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCheckingDuplicate(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selected, kind]);

  const handleFilesSelected = (files: File[]) => {
    const picked = files.length > 0 ? files[0] : null;
    if (!picked) {
      setSelected(null);
      setError(null);
      return;
    }

    setSelected(null);
    setError(null);

    if (!isSaivdFile(picked)) {
      setError("Please upload a .saivd file.");
      return;
    }

    setDecrypting(true);
    void openSaivdFile(picked)
      .then((opened) => {
        const problem = libraryFileError(opened, sizeLimits);
        if (problem) {
          setError(problem);
          return;
        }
        setSelected(opened);
      })
      .catch((openError: unknown) => {
        setError(openError instanceof Error ? openError.message : "Could not open this protected file");
      })
      .finally(() => {
        setDecrypting(false);
      });
  };

  const uploadNamed = async (file: File, fileKind: LibraryKind) => {
    setError(null);
    try {
      if (fileKind === "image") {
        setUploadingImage(true);
        await uploadImage(file);
      } else {
        await uploadVideo(file);
      }
      onUploadComplete?.({kind: fileKind, filename: file.name});
    } catch (err: unknown) {
      if (err instanceof Error && err.name !== "AbortError") {
        setError(err.message || "An error occurred during upload");
      }
    } finally {
      setUploadingImage(false);
    }
  };

  const handleUpload = () => {
    if (!selected || !kind || uploading || checkingDuplicate || duplicate) return;
    void uploadNamed(selected, kind);
  };

  const handleUseName = (nextName: string) => {
    if (!selected || !kind || uploading || checkingDuplicate) return;
    if (!nextName.trim() || sameLibraryFilename(nextName, libraryNames)) return;
    const renamed = fileWithName(selected, nextName);
    setSelected(renamed);
    void uploadNamed(renamed, kind);
  };

  const handleClear = () => {
    if (uploadingVideo && currentUpload) cancelUpload(currentUpload.id);
    setSelected(null);
  };

  return (
    <div className={`space-y-6 ${className}`}>
      <FileUploader
        accept={{
          "application/octet-stream": [".saivd"],
        }}
        maxSize={sizeLimits.maxVideoBytes ?? MAX_VIDEO_BYTES}
        invalidTypeMessage="Please upload a .saivd file."
        onFilesSelected={handleFilesSelected}
      />

      {decrypting && (
        <div className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-300">
          <LoadingSpinner size="sm" />
          Decrypting protected file…
        </div>
      )}

      {previewUrl && selected && kind === "image" && (
        <Card>
          <CardContent className="p-4">
            <h3 className="font-medium mb-2">Image preview</h3>
            <p className="mb-2 text-sm text-gray-500">This will be saved in My Images.</p>
            <div className="relative overflow-hidden rounded-md bg-gray-100 dark:bg-gray-800">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewUrl} alt={displayFileName(selected.name)} className="max-h-80 w-full object-contain" />
            </div>
            <div className="mt-2 text-sm text-gray-500">
              {displayFileName(selected.name)} ({(selected.size / (1024 * 1024)).toFixed(2)} MB)
            </div>
          </CardContent>
        </Card>
      )}

      {previewUrl && selected && kind === "video" && (
        <Card>
          <CardContent className="p-4">
            <h3 className="font-medium mb-2">Video preview</h3>
            <p className="mb-2 text-sm text-gray-500">This will be saved in My Videos.</p>
            <div className="aspect-video relative overflow-hidden rounded-md bg-gray-100 dark:bg-gray-800">
              <video controls className="w-full h-full object-contain" src={previewUrl}>
                Your browser does not support the video tag.
              </video>
            </div>
            <div className="mt-2 text-sm text-gray-500">
              {displayFileName(selected.name)} ({(selected.size / (1024 * 1024)).toFixed(2)} MB)
            </div>
          </CardContent>
        </Card>
      )}

      {selected && kind && (
        <div className="flex justify-end space-x-2">
          <Button variant="outline" onClick={handleClear} disabled={uploading}>
            {uploadingVideo ? "Cancel Upload" : "Clear"}
          </Button>
          <Button onClick={() => void handleUpload()} disabled={uploading || checkingDuplicate || duplicate}>
            {uploading ? (
              <>
                <LoadingSpinner size="sm" className="mr-2" />
                Uploading...
              </>
            ) : kind === "image" ? (
              "Upload Image"
            ) : (
              "Upload Video"
            )}
          </Button>
        </div>
      )}

      {uploadingVideo && currentUpload && (
        <Card>
          <CardContent className="p-4 space-y-4">
            <div className="flex items-center gap-3">
              <LoadingSpinner size="sm" />
              <div className="flex-1">
                <div className="flex items-center justify-between mb-2">
                  <p className="font-medium">Uploading video...</p>
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-400">{currentUpload.progress}%</p>
                </div>
                <p className="text-sm text-gray-500 truncate">{displayFileName(currentUpload.file.name)}</p>
              </div>
            </div>
            <Progress value={currentUpload.progress} className="h-2" />
          </CardContent>
        </Card>
      )}

      {duplicate && selected && kind && (
        <DuplicateNamePrompt
          kind={kind}
          filename={selected.name}
          existing={libraryNames}
          disabled={uploading}
          onUseName={handleUseName}
          onCancel={handleClear}
        />
      )}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
