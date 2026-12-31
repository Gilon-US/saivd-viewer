import {NextRequest, NextResponse} from "next/server";
import {createClient} from "@/utils/supabase/server";
import {duplicateLibraryMessage, sameLibraryImage} from "@/lib/library-duplicates";
import {refuseIfOverQuota} from "@/lib/billing/quota";
import {deleteStoredObject, storedObjectBytes} from "@/lib/billing/stored-object";

/** Confirm image in Wasabi — stores watermarked file key in original_url (same as videos). */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: {user},
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        {success: false, error: {code: "unauthorized", message: "Authentication required"}},
        {status: 401},
      );
    }

    const {key, filename, filesize: _filesize, contentType, title, description} = await request.json();
    if (!key || !filename || !_filesize || !contentType) {
      return NextResponse.json(
        {success: false, error: {code: "validation_error", message: "Missing required fields"}},
        {status: 400},
      );
    }

    const storedBytes = await storedObjectBytes(key);
    if (storedBytes == null) {
      return NextResponse.json(
        {success: false, error: {code: "not_found", message: "Uploaded file not found in storage"}},
        {status: 404},
      );
    }

    // The object is already in Wasabi, so usage already includes these bytes.
    const quotaError = await refuseIfOverQuota(user.id, 0);
    if (quotaError) {
      await deleteStoredObject(key);
      return quotaError;
    }

    const {data: existing, error: lookupError} = await supabase
      .from("images")
      .select("filename")
      .eq("user_id", user.id)
      .limit(10000);

    if (lookupError) {
      console.error("[images/confirm] duplicate lookup failed:", lookupError);
      return NextResponse.json(
        {success: false, error: {code: "database_error", message: "Failed to check existing images"}},
        {status: 500},
      );
    }

    if (sameLibraryImage(filename, existing ?? [])) {
      return NextResponse.json(
        {success: false, error: {code: "duplicate", message: duplicateLibraryMessage("image", filename)}},
        {status: 409},
      );
    }

    const {data: image, error} = await supabase
      .from("images")
      .insert({
        user_id: user.id,
        filename,
        file_size: storedBytes,
        content_type: contentType,
        original_url: key,
        title: typeof title === "string" ? title : null,
        description: typeof description === "string" ? description : null,
        status: "uploaded",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error || !image) {
      console.error("[images/confirm] insert failed:", error);
      return NextResponse.json(
        {success: false, error: {code: "database_error", message: "Failed to store image metadata"}},
        {status: 500},
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        id: image.id,
        key,
        filename: image.filename,
        originalUrl: image.original_url,
        createdAt: image.created_at,
      },
    });
  } catch (error) {
    console.error("[images/confirm] unhandled:", error);
    return NextResponse.json(
      {success: false, error: {code: "server_error", message: "Failed to confirm upload"}},
      {status: 500},
    );
  }
}
