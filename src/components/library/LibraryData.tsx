"use client";

import {createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode} from "react";
import type {LicenseRow} from "@/hooks/useLicenses";

type LibraryItem = {id: string; videoId?: string | null; imageId?: string | null};

type LibraryData = {
  licenses: LicenseRow[];
  items: LibraryItem[];
  loaded: boolean;
  reload: () => Promise<void>;
};

const LibraryDataContext = createContext<LibraryData | null>(null);

export function LibraryDataProvider({children}: {children: ReactNode}) {
  const [licenses, setLicenses] = useState<LicenseRow[]>([]);
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    const [licenseResponse, libraryResponse] = await Promise.all([
      fetch("/api/licenses", {credentials: "include"}),
      fetch("/api/library", {credentials: "include"}),
    ]);
    const licenseBody = await licenseResponse.json().catch(() => ({}));
    const libraryBody = await libraryResponse.json().catch(() => ({}));
    setLicenses(licenseResponse.ok && Array.isArray(licenseBody.data) ? licenseBody.data : []);
    setItems(libraryResponse.ok && Array.isArray(libraryBody?.data?.items) ? libraryBody.data.items : []);
    setLoaded(true);
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const value = useMemo(() => ({licenses, items, loaded, reload}), [licenses, items, loaded, reload]);
  return <LibraryDataContext.Provider value={value}>{children}</LibraryDataContext.Provider>;
}

export function useLibraryData() {
  return useContext(LibraryDataContext);
}
