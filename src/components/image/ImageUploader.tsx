"use client";

import {useEffect, useState} from "react";
import FileUploader from "@/components/FileUploader";
import {Button} from "@/components/ui/button";
import {Card, CardContent} from "@/components/ui/card";
import {Alert, AlertDescription} from "@/components/ui/alert";
import {LoadingSpinner} from "@/components/ui/loading-spinner";
import {useImageUpload} from "@/hooks/useImageUpload";
import {sameLibraryFilename, type LibraryName} from "@/lib/library-duplicates";
import {DuplicateNamePrompt, fileWithName} from "@/components/media/DuplicateNamePrompt";
import {MAX_IMAGE_BYTES} from "@/lib/library-file";
import {isImageFile, isSaivdFile, openSaivdFile} from "@/lib/open-saivd-file";
import {displayFileName} from "@/lib/display-file-name";

type ImageUploaderProps = {
  onUploadComplete?: () => void;
  className?: string;
};

export function ImageUploader({onUploadComplete, className = ""}: ImageUploaderProps) {
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [decrypting, setDecrypting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [duplicate, setDuplicate] = useState(false);
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const [libraryNames, setLibraryNames] = useState<LibraryName[]>([]);
  const {uploadImage} = useImageUpload();

  useEffect(() => {
    if (!selectedImage) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedImage);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedImage]);

  useEffect(() => {
    if (!selectedImage) {
      setDuplicate(false);
      setCheckingDuplicate(false);
      return;
    }

    let cancelled = false;
    setCheckingDuplicate(true);
    setDuplicate(false);

    void fetch("/api/images/dedup-index", {credentials: "include"})
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!response.ok || !body?.success) return [] as LibraryName[];
        const images = (body.data?.images ?? []) as LibraryName[];
        return images;
      })
      .then((names) => {
        if (cancelled) return;
        setLibraryNames(names);
        if (sameLibraryFilename(selectedImage.name, names)) setDuplicate(true);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCheckingDuplicate(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedImage]);

  const handleFilesSelected = (files: File[]) => {
    const picked = files.length > 0 ? files[0] : null;
    if (!picked) {
      setSelectedImage(null);
      setError(null);
      return;
    }
    if (!isSaivdFile(picked)) {
      setSelectedImage(null);
      setError("Please upload a .saivd file.");
      return;
    }

    setSelectedImage(null);
    setError(null);
    setDecrypting(true);
    void openSaivdFile(picked)
      .then((opened) => {
        if (!isImageFile(opened)) {
          setError("This is a protected video. Upload it from My Videos.");
          return;
        }
        setSelectedImage(opened);
      })
      .catch((openError: unknown) => {
        setError(openError instanceof Error ? openError.message : "Could not open this protected file");
      })
      .finally(() => {
        setDecrypting(false);
      });
  };

  const uploadNamed = async (file: File) => {
    setError(null);
    setUploading(true);
    try {
      await uploadImage(file);
      onUploadComplete?.();
    } catch (err: unknown) {
      if (err instanceof Error && err.name !== "AbortError") {
        setError(err.message || "An error occurred during upload");
      }
    } finally {
      setUploading(false);
    }
  };

  const handleUpload = () => {
    if (!selectedImage || uploading || checkingDuplicate || duplicate) return;
    void uploadNamed(selectedImage);
  };

  const handleUseName = (nextName: string) => {
    if (!selectedImage || uploading || checkingDuplicate) return;
    if (!nextName.trim() || sameLibraryFilename(nextName, libraryNames)) return;
    const renamed = fileWithName(selectedImage, nextName);
    setSelectedImage(renamed);
    void uploadNamed(renamed);
  };

  return (
    <div className={`space-y-6 ${className}`}>
      <FileUploader
        accept={{
          "application/octet-stream": [".saivd"],
        }}
        maxSize={MAX_IMAGE_BYTES}
        invalidTypeMessage="Please upload a .saivd file."
        onFilesSelected={handleFilesSelected}
      />

      {decrypting && (
        <div className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-300">
          <LoadingSpinner size="sm" />
          Decrypting protected file…
        </div>
      )}

      {previewUrl && selectedImage && (
        <Card>
          <CardContent className="p-4">
            <h3 className="font-medium mb-2">Image preview</h3>
            <div className="relative overflow-hidden rounded-md bg-gray-100 dark:bg-gray-800">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewUrl} alt={displayFileName(selectedImage.name)} className="max-h-80 w-full object-contain" />
            </div>
            <div className="mt-2 text-sm text-gray-500">
              {displayFileName(selectedImage.name)} ({(selectedImage.size / (1024 * 1024)).toFixed(2)} MB)
            </div>
          </CardContent>
        </Card>
      )}

      {selectedImage && (
        <div className="flex justify-end space-x-2">
          <Button variant="outline" onClick={() => setSelectedImage(null)} disabled={uploading}>
            Clear
          </Button>
          <Button onClick={() => void handleUpload()} disabled={uploading || checkingDuplicate || duplicate}>
            {uploading ? (
              <>
                <LoadingSpinner size="sm" className="mr-2" />
                Uploading...
              </>
            ) : (
              "Upload Image"
            )}
          </Button>
        </div>
      )}

      {duplicate && selectedImage && (
        <DuplicateNamePrompt
          kind="image"
          filename={selectedImage.name}
          existing={libraryNames}
          disabled={uploading}
          onUseName={handleUseName}
          onCancel={() => setSelectedImage(null)}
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
