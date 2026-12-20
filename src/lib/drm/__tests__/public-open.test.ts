import {mediaLifetimeSeconds} from "../service";

describe("media link lifetime", () => {
  it("uses the video length plus a margin, with floor and ceiling", () => {
    expect(mediaLifetimeSeconds("image", null)).toBe(600);
    expect(mediaLifetimeSeconds("video", null)).toBe(4 * 3600);
    expect(mediaLifetimeSeconds("video", 2)).toBe(30 * 60);
    expect(mediaLifetimeSeconds("video", 20 * 3600)).toBe(12 * 3600);
  });
});
