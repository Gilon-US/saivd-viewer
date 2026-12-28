'use client';

import { useState, useEffect } from 'react';
import FileUploader from '@/components/FileUploader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { useVideoUpload, UploadResult } from '@/hooks/useVideoUpload';
import { sameLibraryFilename, type LibraryName } from '@/lib/library-duplicates';
import { DuplicateNamePrompt, fileWithName } from '@/components/media/DuplicateNamePrompt';
import { MAX_VIDEO_BYTES } from '@/lib/library-file';
import { isImageFile, isSaivdFile, openSaivdFile } from '@/lib/open-saivd-file';
import { displayFileName } from '@/lib/display-file-name';

type VideoUploaderProps = {
  onUploadComplete?: (result: UploadResult) => void;
  className?: string;
  maxSize?: number;
};

export function VideoUploader({ 
  onUploadComplete, 
  className = '',
  maxSize = MAX_VIDEO_BYTES,
}: VideoUploaderProps) {
  const [selectedVideo, setSelectedVideo] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [decrypting, setDecrypting] = useState(false);
  const [duplicate, setDuplicate] = useState(false);
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const [libraryNames, setLibraryNames] = useState<LibraryName[]>([]);
  
  const { uploadVideo, cancelUpload, uploads } = useVideoUpload();
  
  // Generate video thumbnail when a video is selected
  useEffect(() => {
    if (!selectedVideo) {
      setVideoPreviewUrl(null);
      return;
    }
    
    // Create a preview URL for the video
    const url = URL.createObjectURL(selectedVideo);
    setVideoPreviewUrl(url);
    
    // Clean up the URL when component unmounts or video changes
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selectedVideo]);

  useEffect(() => {
    if (!selectedVideo) {
      setDuplicate(false);
      setCheckingDuplicate(false);
      return;
    }

    let cancelled = false;
    setCheckingDuplicate(true);
    setDuplicate(false);

    void fetch('/api/videos/dedup-index', {credentials: 'include'})
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!response.ok || !body?.success) return [] as LibraryName[];
        const videos = (body.data?.videos ?? []) as LibraryName[];
        return videos;
      })
      .then((names) => {
        if (cancelled) return;
        setLibraryNames(names);
        if (sameLibraryFilename(selectedVideo.name, names)) setDuplicate(true);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCheckingDuplicate(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedVideo]);
  
  const handleFilesSelected = (files: File[]) => {
    const picked = files.length > 0 ? files[0] : null;
    if (!picked) {
      setSelectedVideo(null);
      setError(null);
      return;
    }
    if (!isSaivdFile(picked)) {
      setSelectedVideo(null);
      setError('Please upload a .saivd file.');
      return;
    }

    setSelectedVideo(null);
    setError(null);
    setDecrypting(true);
    void openSaivdFile(picked)
      .then((opened) => {
        if (isImageFile(opened)) {
          setError('This is a protected image. Upload it from My Images.');
          return;
        }
        setSelectedVideo(opened);
      })
      .catch((openError: unknown) => {
        setError(openError instanceof Error ? openError.message : 'Could not open this protected file');
      })
      .finally(() => {
        setDecrypting(false);
      });
  };
  
  const reportUploadError = (err: unknown) => {
    if (err instanceof Error && err.name !== 'AbortError') {
      setError(err.message || 'An error occurred during upload');
    } else if (typeof err === 'object' && err !== null && 'message' in err) {
      setError((err as { message: string }).message || 'An error occurred during upload');
    } else {
      setError('An unknown error occurred during upload');
    }
  };

  const uploadNamed = async (file: File) => {
    try {
      setError(null);
      const result = await uploadVideo(file);
      if (onUploadComplete) {
        onUploadComplete(result);
      }
    } catch (err: unknown) {
      reportUploadError(err);
    }
  };

  const handleUpload = () => {
    if (!selectedVideo || isUploading || checkingDuplicate || duplicate) return;
    void uploadNamed(selectedVideo);
  };

  const handleUseName = (nextName: string) => {
    if (!selectedVideo || isUploading || checkingDuplicate) return;
    if (!nextName.trim() || sameLibraryFilename(nextName, libraryNames)) return;
    const renamed = fileWithName(selectedVideo, nextName);
    setSelectedVideo(renamed);
    void uploadNamed(renamed);
  };
  
  const handleCancel = () => {
    if (currentUpload) {
      cancelUpload(currentUpload.id);
    }
  };
  
  // Find the upload that matches the selected file
  const currentUpload = selectedVideo
    ? Object.values(uploads).find(
        (upload) => upload.file.name === selectedVideo.name &&
        upload.file.size === selectedVideo.size &&
        upload.file.lastModified === selectedVideo.lastModified
      )
    : null;
  const isUploading = currentUpload?.uploading ?? false;
  
  return (
    <div className={`space-y-6 ${className}`}>
      <FileUploader
        accept={{
          'application/octet-stream': ['.saivd'],
        }}
        invalidTypeMessage="Please upload a .saivd file."
        maxSize={maxSize}
        onFilesSelected={handleFilesSelected}
      />
      
      {decrypting && (
        <div className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-300">
          <LoadingSpinner size="sm" />
          Decrypting protected file…
        </div>
      )}

      {videoPreviewUrl && selectedVideo && (
        <Card>
          <CardContent className="p-4">
            <h3 className="font-medium mb-2">Video Preview</h3>
            <div className="aspect-video relative overflow-hidden rounded-md bg-gray-100 dark:bg-gray-800">
              <video
                controls
                className="w-full h-full object-contain"
                src={videoPreviewUrl}
              >
                Your browser does not support the video tag.
              </video>
            </div>
            <div className="mt-2 text-sm text-gray-500">
              {displayFileName(selectedVideo.name)} ({(selectedVideo.size / (1024 * 1024)).toFixed(2)} MB)
            </div>
          </CardContent>
        </Card>
      )}
      
      {selectedVideo && (
        <>
          <div className="flex justify-end space-x-2">
            <Button 
              variant="outline" 
              onClick={() => {
                if (isUploading) {
                  handleCancel();
                }
                setSelectedVideo(null);
              }}
              disabled={isUploading}
            >
              {isUploading ? 'Cancel Upload' : 'Clear'}
            </Button>
            <Button 
              onClick={handleUpload}
              disabled={isUploading || checkingDuplicate || duplicate}
            >
              {isUploading ? (
                <>
                  <LoadingSpinner size="sm" className="mr-2" />
                  Uploading...
                </>
              ) : (
                'Upload Video'
              )}
            </Button>
          </div>
          
          {isUploading && currentUpload && (
            <Card>
              <CardContent className="p-4 space-y-4">
                <div className="flex items-center gap-3 mb-2">
                  <LoadingSpinner size="sm" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-medium">Uploading video...</p>
                      <p className="text-sm font-medium text-gray-600 dark:text-gray-400">{currentUpload.progress}%</p>
                    </div>
                    <p className="text-sm text-gray-500 dark:text-gray-400 truncate">{displayFileName(currentUpload.file.name)}</p>
                  </div>
                </div>
                <Progress value={currentUpload.progress} className="h-2" />
              </CardContent>
            </Card>
          )}
        </>
      )}
      
      {duplicate && selectedVideo && (
        <DuplicateNamePrompt
          kind="video"
          filename={selectedVideo.name}
          existing={libraryNames}
          disabled={isUploading}
          onUseName={handleUseName}
          onCancel={() => setSelectedVideo(null)}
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
