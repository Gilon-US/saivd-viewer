import {NextRequest, NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {WASABI_BUCKET} from "@/lib/wasabi";
import {duplicateLibraryMessage, sameLibraryVideo} from "@/lib/library-duplicates";
import {refuseIfOverQuota} from "@/lib/billing/quota";
import {deleteStoredObject, storedObjectBytes} from "@/lib/billing/stored-object";

/**
 * POST /api/videos/confirm
 *
 * Confirms that a video has been successfully uploaded to Wasabi storage.
 *
 * Request body:
 * - key: The key of the uploaded file in Wasabi
 * - filename: The original name of the file
 * - filesize: The size of the file in bytes
 * - contentType: The MIME type of the file
 *
 * Response:
 * - success: Boolean indicating if the request was successful
 * - data: Object containing video information
 * - error: Object containing error details if request failed
 */
export async function POST(request: NextRequest) {
  try {
    // Get authenticated user
    const supabase = await createClient();
    const {data} = await supabase.auth.getUser();

    // Create a mutable copy of the data object for potential updates
    const userData = {user: data.user};

    // Require authentication
    if (!userData.user) {
      return NextResponse.json(
        {success: false, error: {code: "unauthorized", message: "Authentication required"}},
        {status: 401}
      );
    }

    // Parse request body
    const {key, filename, filesize: _filesize, contentType, previewThumbnailData, sourceDisplayAspect, duration, title, description} =
      await request.json();
    const parsedDuration =
      typeof duration === "number" && Number.isFinite(duration) && duration > 0 ? Math.round(duration) : null;

    // Validate input
    if (!key || !filename || !_filesize || !contentType) {
      return NextResponse.json(
        {success: false, error: {code: "validation_error", message: "Missing required fields"}},
        {status: 400}
      );
    }

    const parsedDisplayAspect =
      typeof sourceDisplayAspect === "number" && Number.isFinite(sourceDisplayAspect) && sourceDisplayAspect > 0
        ? sourceDisplayAspect
        : null;

    const storedBytes = await storedObjectBytes(key);
    if (storedBytes == null) {
      return NextResponse.json(
        {success: false, error: {code: "not_found", message: "Uploaded file not found or inaccessible"}},
        {status: 404}
      );
    }

    if (userData.user) {
      // The object is already in Wasabi, so usage already includes these bytes.
      const quotaError = await refuseIfOverQuota(userData.user.id, 0);
      if (quotaError) {
        await deleteStoredObject(key);
        return quotaError;
      }
    }

    // We now treat the object key as the stable value to persist.
    // Public or presigned URLs will be generated on demand from this key.

    // Debug: Log the key and Wasabi config (but do not generate a URL here)
    console.log("Upload confirmation:", {
      key,
      filename,
      wasabi_endpoint: process.env.WASABI_ENDPOINT,
      wasabi_bucket: WASABI_BUCKET,
    });

    const {data: existingVideos, error: lookupError} = await supabase
      .from("videos")
      .select("filename")
      .eq("user_id", userData.user.id)
      .limit(10000);

    if (lookupError) {
      console.error("Error checking existing videos:", lookupError);
      return NextResponse.json(
        {success: false, error: {code: "database_error", message: "Failed to check existing videos"}},
        {status: 500}
      );
    }

    if (sameLibraryVideo(filename, existingVideos ?? [])) {
      return NextResponse.json(
        {success: false, error: {code: "duplicate", message: duplicateLibraryMessage("video", filename)}},
        {status: 409}
      );
    }

    // Thumbnail generation is now handled in the browser via preview_thumbnail_data
    // Server-side thumbnail generation can be added later as an enhancement
    const thumbnailUrl = null;

    // Store video metadata in Supabase.
    // IMPORTANT: original_url now stores the stable object key, not a URL.
    const {data: video, error} = await supabase
      .from("videos")
      .insert({
        user_id: userData.user.id, // We know user is authenticated here
        filename,
        filesize: storedBytes,
        content_type: contentType,
        original_url: key,
        original_thumbnail_url: thumbnailUrl,
        preview_thumbnail_data: previewThumbnailData,
        source_display_aspect: parsedDisplayAspect,
        duration: parsedDuration,
        title: typeof title === "string" ? title : null,
        description: typeof description === "string" ? description : null,
        status: "uploaded", // Explicitly set status
        upload_date: new Date().toISOString(),
      })
      .select()
      .single();

    // Debug: Log what was actually saved to the database
    if (video) {
      console.log("Saved to database:", {
        id: video.id,
        filename: video.filename,
        original_url_as_key: video.original_url,
      });
    }

    if (error) {
      console.error("Error storing video metadata:", error);
      return NextResponse.json(
        {success: false, error: {code: "database_error", message: "Failed to store video metadata"}},
        {status: 500}
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        id: video.id,
        key,
        filename: video.filename,
        originalUrl: video.original_url,
        thumbnailUrl: video.original_thumbnail_url,
        uploadedAt: video.upload_date,
      },
    });
  } catch (error: unknown) {
    console.error("Error confirming upload:", error);
    return NextResponse.json(
      {success: false, error: {code: "server_error", message: "Failed to confirm upload"}},
      {status: 500}
    );
  }
}
