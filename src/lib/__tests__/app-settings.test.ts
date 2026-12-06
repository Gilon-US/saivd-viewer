import {validateSettingValue} from "../app-settings";

describe("viewer app settings", () => {
  it("accepts the upload limits", () => {
    expect(validateSettingValue("max_video_size_mb", "5000")).toBeNull();
    expect(validateSettingValue("max_image_size_mb", "500")).toBeNull();
    expect(validateSettingValue("min_image_size_kb", "0")).toBeNull();
    expect(validateSettingValue("allowed_video_types", "video/mp4")).toBeNull();
    expect(validateSettingValue("allowed_image_types", "image/png,image/jpeg")).toBeNull();
  });

  it("rejects creator-only keys such as watermark color settings", () => {
    expect(validateSettingValue("image_color_standardize", "vivid")).toMatch(/Unknown setting key/);
    expect(validateSettingValue("image_display_brightness", "1")).toMatch(/Unknown setting key/);
    expect(validateSettingValue("unauthenticated_media_headline", "Hello")).toMatch(/Unknown setting key/);
    expect(validateSettingValue("max_video_batch_upload", "5")).toMatch(/Unknown setting key/);
  });

  it("rejects an empty type list and a zero video size", () => {
    expect(validateSettingValue("allowed_video_types", "")).toMatch(/non-empty/);
    expect(validateSettingValue("max_video_size_mb", "0")).toMatch(/positive integer/);
  });
});
