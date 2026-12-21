import type {ReactNode} from "react";
import styles from "./artist-eyebrow.module.css";

/**
 * Shared page and section eyebrow. Values match Binding Studio:
 * 12px mono, 8px lime square, 8px gap. Lime on dark grounds, steel blue on white.
 */
export function ArtistEyebrow({
  children,
  tone = "light",
  className,
}: {
  children: ReactNode;
  tone?: "light" | "dark";
  className?: string;
}) {
  return (
    <p
      className={[styles.eyebrow, tone === "dark" ? styles.onDark : "", className]
        .filter(Boolean)
        .join(" ")}
    >
      <span className={styles.mark} aria-hidden="true" />
      {children}
    </p>
  );
}
