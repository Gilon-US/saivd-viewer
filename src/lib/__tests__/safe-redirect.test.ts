import {safeRedirectPath} from "@/lib/safe-redirect";

const origin = "https://viewer.saivd.io";

it.each(["/claim/abc", "/dashboard/videos?x=1#y", "/artists"])("keeps %s", (v) =>
  expect(safeRedirectPath(v, origin)).toBe(v),
);

it.each([
  null,
  "",
  "dashboard",
  "https://evil.example/x",
  "//evil.example",
  "/\\evil.example",
  "/\t/evil.example",
  "/..//evil.example",
  "javascript:alert(1)",
])("rejects %j", (v) => expect(safeRedirectPath(v, origin)).toBeNull());
