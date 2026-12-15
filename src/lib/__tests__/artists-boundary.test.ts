/** @jest-environment node */
import {readdirSync, readFileSync} from "fs";
import {join, relative, resolve} from "path";

/**
 * The artist UI is presentation only. Data, upload, verification, encryption and anything that runs on the
 * server live in shared code. Imports are an allow list: ask Elon before adding to it.
 */
const ROOT = join(process.cwd(), "src/app/artists");
const files = (readdirSync(ROOT, {recursive: true}) as string[]).filter((f) => /\.[cm]?[jt]sx?$/.test(f));

const ALLOWED_IMPORTS = [
  /^react$/,
  /^next$/,
  /^next\/(link|navigation|image|dynamic|font\/(google|local))$/,
  /^(lucide-react|sonner|clsx|class-variance-authority|tailwind-merge|radix-ui|qrcode)$/,
  /^@radix-ui\//,
  /^@\/(components|hooks|contexts)\//,
  /^@\/lib\/(utils|app-role|claim-link|library-file|video-display-aspect|presentation-qr\/(position|constants))$/,
];
/** The staff settings pages are re-exported, and their layout checks the role on the server. */
const ALLOWED_IN_SETTINGS = [/^@\/app\/dashboard\/settings\//, /^@\/utils\/auth-roles$/];

const FORBIDDEN: [string, RegExp][] = [
  ["direct network calls", /\bfetch\s*\(|\bXMLHttpRequest\b|\bsendBeacon\b|\bWebSocket\b|\bEventSource\b/],
  ["API paths", /["'`]\/api\//],
  ["server code or environment variables", /["']use server["']|\bprocess\s*\.\s*env\b/],
  ["links into the viewer UI", /["'`]\/dashboard(\/|["'`])/],
  ["computed imports", /\b(import|require)\s*\(\s*[^"'\s)]/],
];

function problems(file: string, source: string): string[] {
  const found = FORBIDDEN.filter(([, pattern]) => pattern.test(source)).map(([name]) => name);
  if (/(^|[\\/])(route|middleware|instrumentation)\.[cm]?[jt]sx?$/.test(file)) found.push("server route file");
  const allowed = /^settings[\\/]/.test(file) ? [...ALLOWED_IMPORTS, ...ALLOWED_IN_SETTINGS] : ALLOWED_IMPORTS;
  for (const [, , name] of source.matchAll(/(\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)["']([^"']+)["']/g)) {
    const inside = name.startsWith(".") && !relative(ROOT, resolve(ROOT, file, "..", name)).startsWith("..");
    if (!inside && !allowed.some((pattern) => pattern.test(name))) found.push(`import of ${name}`);
  }
  return found;
}

it("finds the artist pages", () => expect(files.length).toBeGreaterThan(5));

it.each(files)("%s contains presentation only", (file) => {
  expect(problems(file, readFileSync(join(ROOT, file), "utf8"))).toEqual([]);
});

it.each([
  ["tools/route.ts", "export async function GET() {}"],
  ["a.tsx", 'import {createServiceRoleClient} from "../../utils/supabase/admin";'],
  ["a.tsx", 'import {createServiceRoleClient} from "@/utils/supabase/admin";'],
  ["a.tsx", 'import {requireStaff} from "@/utils/auth-roles";'],
  ["a.tsx", 'import axios from "axios";'],
  ["a.tsx", 'const m = await import("@/lib/wasabi");'],
  ["a.tsx", "const m = await import(name);"],
  ["a.tsx", "const k = process.env.WASABI_BUCKET_NAME;"],
  ["a.tsx", '"use server";'],
  ["a.tsx", 'fetch("/x");'],
])("rejects %s: %s", (file, source) => expect(problems(file, source)).not.toEqual([]));

it.each([
  ["a/b.tsx", 'import {x} from "../_components/x"; import styles from "./b.module.css"; import "./b.css";'],
  ["a.tsx", 'import {useVideoActions} from "@/hooks/useVideoActions"; import {VideoPlayer} from "@/components/video/VideoPlayer";'],
])("allows %s: %s", (file, source) => expect(problems(file, source)).toEqual([]));
