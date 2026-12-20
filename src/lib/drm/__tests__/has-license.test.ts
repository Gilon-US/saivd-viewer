import {LICENSE_REQUIRED} from "../has-license";

describe("licensed work message", () => {
  it("tells visitors to use a license link", () => {
    expect(LICENSE_REQUIRED).toBe("This work is available only through a license link.");
  });
});
