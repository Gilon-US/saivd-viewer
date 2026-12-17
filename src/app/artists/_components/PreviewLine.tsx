import {cn} from "@/lib/utils";

/**
 * One muted line under any control that isn't live yet. Reads "Preview: {what} isn't live yet."
 * Pass `what` for the standard sentence, or `children` when the approved wording is different
 * (the text after "Preview: ").
 */
export function PreviewLine({
  what,
  children,
  tone = "light",
  className,
}: {
  what?: string;
  children?: string;
  tone?: "light" | "dark";
  className?: string;
}) {
  return (
    <p
      className={cn(
        "m-0 text-sm leading-snug",
        tone === "light" ? "text-(--saivd-slate-600)" : "text-(--saivd-mist-400)",
        className,
      )}
    >
      Preview: {children ?? `${what ?? "this"} isn't live yet.`}
    </p>
  );
}
