import {duplicateLibraryMessage, sameLibraryImage, sameLibraryVideo} from "../library-duplicates";

describe("library duplicates", () => {
  it("treats an image as a duplicate when the name matches", () => {
    const existing: {filename: string}[] = [{filename: "Portrait.PNG"}];
    expect(sameLibraryImage("portrait.png", existing)).toBe(true);
    expect(sameLibraryImage(" portrait.png ", existing)).toBe(true);
    expect(sameLibraryImage("portrait.png", [{filename: "portrait.png"}])).toBe(true);
    expect(sameLibraryImage("other.png", existing)).toBe(false);
    expect(sameLibraryImage("portrait.jpg", existing)).toBe(false);
  });

  it("treats a video as a duplicate when the name matches", () => {
    expect(sameLibraryVideo("Clip.MP4", [{filename: "clip.mp4"}])).toBe(true);
    expect(sameLibraryVideo(" clip.mp4 ", [{filename: "clip.mp4"}])).toBe(true);
    expect(sameLibraryVideo("other.mp4", [{filename: "clip.mp4"}])).toBe(false);
  });

  it("names the library in the upload alert", () => {
    expect(duplicateLibraryMessage("image", "hbv.png")).toContain("hbv");
    expect(duplicateLibraryMessage("image", "hbv.png")).not.toContain("hbv.png");
    expect(duplicateLibraryMessage("image", "hbv.png")).toContain("My Images");
    expect(duplicateLibraryMessage("image", "hbv.png")).toContain("cancel");
    expect(duplicateLibraryMessage("video", "clip.mp4")).toContain("My Videos");
  });
});
