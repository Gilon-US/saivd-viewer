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
  const libraryReady = Boolean(shared?.loaded && !shared.error);
  const loadFailed = Boolean(shared?.loaded && shared.error);
  const found = Boolean(
    libraryReady &&
      shared?.items.find((item) => (kind === "video" ? item.videoId === workId : item.imageId === workId)),
  );
  const [pending, setPending] = useState(false);
  const [available, setAvailable] = useState(false);
  const switchDisabled = pending || !libraryReady;

  useEffect(() => {
    const root = wrapRef.current;
    if (!root) return;
    const sync = () => {
      const button = root.querySelector<HTMLButtonElement>("div > button");
      setAvailable(Boolean(button));
      if (button) {
        button.tabIndex = -1;
        button.setAttribute("aria-hidden", "true");
      }
      const status = root.querySelector("div > p:first-child");
      status?.setAttribute("aria-hidden", "true");
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, {childList: true, subtree: true});
    return () => observer.disconnect();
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
    if (!button || pending || !libraryReady) return;
    setPending(true);
    button.click();
  };

  return (
    <div
      ref={wrapRef}
      className={cn(styles.wrap, found && styles.inLibrary, !libraryReady && styles.unknown)}
    >
      <LibraryToggle kind={kind} workId={workId} />
      {available ? (
        <>
          <button
            type="button"
            role="switch"
            aria-checked={libraryReady ? found : false}
            aria-busy={!shared?.loaded}
            aria-label="Show on profile"
            disabled={switchDisabled}
            className={styles.switch}
            onClick={onToggle}
          >
            <span className={styles.track} aria-hidden="true">
              <span className={styles.thumb} />
            </span>
            <span className={cn(styles.label, labelClassName)}>Show on profile</span>
          </button>
          {loadFailed ? <p className={styles.loadNote}>Couldn&apos;t load</p> : null}
        </>
      ) : null}
    </div>
  );
}
