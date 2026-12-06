import {libraryFileError, libraryKindForFile, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES} from "../library-file";

function fileWith(name: string, type: string, size: number): File {
  const file = new File([new Uint8Array(1)], name, {type});
  Object.defineProperty(file, "size", {value: size});
  return file;
}

describe("library file routing", () => {
  it("treats an image type as an image and anything else as a video", () => {
    expect(libraryKindForFile(fileWith("a.png", "image/png", 10))).toBe("image");
    expect(libraryKindForFile(fileWith("a.jpg", "image/jpeg", 10))).toBe("image");
    expect(libraryKindForFile(fileWith("a.mp4", "video/mp4", 10))).toBe("video");
  });

  it("rejects an image over 500MB and a video over 5,000MB", () => {
    expect(libraryFileError(fileWith("a.png", "image/png", MAX_IMAGE_BYTES))).toBeNull();
    expect(libraryFileError(fileWith("a.png", "image/png", MAX_IMAGE_BYTES + 1))).toBe(
      "File is too large. Maximum size is 500MB.",
    );
    expect(libraryFileError(fileWith("a.mp4", "video/mp4", MAX_VIDEO_BYTES))).toBeNull();
    expect(libraryFileError(fileWith("a.mp4", "video/mp4", MAX_VIDEO_BYTES + 1))).toBe(
      "File is too large. Maximum size is 5,000MB.",
    );
  });
});
