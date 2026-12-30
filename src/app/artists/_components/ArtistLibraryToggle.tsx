"use client";

import {useEffect, useRef, useState} from "react";
import {LibraryToggle} from "@/components/library/LibraryToggle";
import {useLibraryData} from "@/components/library/LibraryData";
import {cn} from "@/lib/utils";
import styles from "./artist-library-toggle.module.css";

/** Artists switch around the shared public-library control. The shared control stays unchanged. */
export function ArtistLibraryToggle({
  kind,
  workId,
  labelClassName,
}: {
  kind: "video" | "image";
  workId: string;
  labelClassName?: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const shared = useLibraryData();
  const found = Boolean(
    shared?.items.find((item) => (kind === "video" ? item.videoId === workId : item.imageId === workId)),
  );
  const [pending, setPending] = useState(false);
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    const root = wrapRef.current;
    const button = root?.querySelector<HTMLButtonElement>("div > button");
    setAvailable(Boolean(button));
    if (button) {
      button.tabIndex = -1;
      button.setAttribute("aria-hidden", "true");
    }
    const status = root?.querySelector("div > p:first-child");
    status?.setAttribute("aria-hidden", "true");
  }, [found, shared?.loaded, workId]);

  useEffect(() => {
    setPending(false);
  }, [found]);

  useEffect(() => {
    if (!pending) return;
    const root = wrapRef.current;
    if (!root) return;
    const observer = new MutationObserver(() => {
      const error = root.querySelector("div > p:last-child:not(:first-child)");
      if (error?.textContent) setPending(false);
    });
    observer.observe(root, {childList: true, subtree: true, characterData: true});
    return () => observer.disconnect();
  }, [pending]);

  const onToggle = () => {
    const button = wrapRef.current?.querySelector<HTMLButtonElement>("div > button");
    if (!button || pending) return;
    setPending(true);
    button.click();
  };

  return (
    <div ref={wrapRef} className={cn(styles.wrap, found && styles.inLibrary)}>
      <LibraryToggle kind={kind} workId={workId} />
      {available ? (
        <button
          type="button"
          role="switch"
          aria-checked={found}
          aria-label="Show on profile"
          disabled={pending}
          className={styles.switch}
          onClick={onToggle}
        >
          <span className={styles.track} aria-hidden="true">
            <span className={styles.thumb} />
          </span>
          <span className={cn(styles.label, labelClassName)}>Show on profile</span>
        </button>
      ) : null}
    </div>
  );
}
