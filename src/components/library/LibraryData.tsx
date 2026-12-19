"use client";

import {createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode} from "react";
import type {LicenseRow} from "@/hooks/useLicenses";

type LibraryItem = {id: string; videoId?: string | null; imageId?: string | null};

type LibraryRecord = {title: string | null; isPublic: boolean; link: string; items: LibraryItem[]};

type LibraryData = {
  licenses: LicenseRow[];
  items: LibraryItem[];
  library: LibraryRecord | null;
  loaded: boolean;
  error: string | null;
  reload: () => Promise<void>;
};

type SharedLoad = Promise<{licenses: LicenseRow[]; library: LibraryRecord | null; error: string | null}>;
const sharedState = globalThis as typeof globalThis & {__saivdLibraryLoad?: SharedLoad | null};

async function loadShared(force = false) {
  if (!force && sharedState.__saivdLibraryLoad) return sharedState.__saivdLibraryLoad;
  sharedState.__saivdLibraryLoad = (async () => {
    const [licenseResponse, libraryResponse] = await Promise.all([
      fetch("/api/licenses", {credentials: "include"}),
      fetch("/api/library", {credentials: "include"}),
    ]);
    const licenseBody = await licenseResponse.json().catch(() => ({}));
    const libraryBody = await libraryResponse.json().catch(() => ({}));
    const licenses = licenseResponse.ok && Array.isArray(licenseBody.data) ? licenseBody.data : [];
    const library = libraryResponse.ok && libraryBody?.data ? libraryBody.data : null;
    const error = !libraryResponse.ok ? libraryBody?.error?.message || "Could not load the library" : null;
    return {licenses, library, error};
  })();
  return sharedState.__saivdLibraryLoad;
}

const LibraryDataContext = createContext<LibraryData | null>(null);

export function LibraryDataProvider({children}: {children: ReactNode}) {
  const [licenses, setLicenses] = useState<LicenseRow[]>([]);
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [library, setLibrary] = useState<LibraryRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    const next = await loadShared(true);
    setLicenses(next.licenses);
    setLibrary(next.library);
    setItems(Array.isArray(next.library?.items) ? next.library.items : []);
    setError(next.error);
    setLoaded(true);
  }, []);

  useEffect(() => {
    void loadShared().then((next) => {
      setLicenses(next.licenses);
      setLibrary(next.library);
      setItems(Array.isArray(next.library?.items) ? next.library.items : []);
      setError(next.error);
      setLoaded(true);
    });
  }, []);

  const value = useMemo(() => ({licenses, items, library, loaded, error, reload}), [licenses, items, library, loaded, error, reload]);
  return <LibraryDataContext.Provider value={value}>{children}</LibraryDataContext.Provider>;
}

export function useLibraryData() {
  return useContext(LibraryDataContext);
}
