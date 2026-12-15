/** @jest-environment node */
import {readdirSync, readFileSync} from "fs";
import {join} from "path";

/** The artist UI is presentation only. Data, upload, verification and encryption live in shared code. */
const ROOT = join(process.cwd(), "src/app/artists");
const files = (readdirSync(ROOT, {recursive: true}) as string[]).filter((f) => /\.(ts|tsx)$/.test(f));

const FORBIDDEN: [string, RegExp][] = [
  ["direct network calls", /\bfetch\s*\(|\baxios\b|XMLHttpRequest/],
  ["API paths", /["'`]\/api\//],
  ["Supabase access", /@\/utils\/supabase|@\/lib\/supabase|@supabase\//],
  [
    "storage, encryption or verification modules",
    /@\/lib\/(wasabi|saivd-envelope|watermark|wasm-watermark|image-watermark|media-verification|webcodecs|server-user-role)/,
  ],
  ["links into the viewer UI", /["'`]\/dashboard(\/|["'`])/],
];

it("finds the artist pages", () => expect(files.length).toBeGreaterThan(10));

it.each(files)("%s contains presentation only", (file) => {
  const source = readFileSync(join(ROOT, file), "utf8");
  const found = FORBIDDEN.filter(([, pattern]) => pattern.test(source)).map(([name]) => name);
  expect(found).toEqual([]);
});
