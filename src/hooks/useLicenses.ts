"use client";

import {useCallback, useEffect, useState} from "react";

export type LicenseRow = {
  id: string;
  label: string | null;
  startsAt: string | null;
  endsAt: string | null;
  maxViews: number | null;
  viewsUsed: number;
  countryMode: string | null;
  countries: string[];
  state: string;
  link: string;
  embed: string;
};

export function useLicenses(kind: "video" | "image", workId: string) {
  const [licenses, setLicenses] = useState<LicenseRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const query = kind === "video" ? `videoId=${encodeURIComponent(workId)}` : `imageId=${encodeURIComponent(workId)}`;
    let response: Response;
    try {
      response = await fetch(`/api/licenses?${query}`);
    } catch {
      setLicenses([]);
      return;
    }
    const body = response && typeof response.json === "function" ? await response.json().catch(() => ({})) : {};
    if (!response?.ok) {
      setError(body?.error?.message || "Could not load licenses");
      return;
    }
    setError(null);
    setLicenses(Array.isArray(body.data) ? body.data : []);
  }, [kind, workId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return {licenses, error, reload, licensed: licenses.length > 0};
}

export async function workIsLicensed(kind: "video" | "image", workId: string): Promise<boolean> {
  const query = kind === "video" ? `videoId=${encodeURIComponent(workId)}` : `imageId=${encodeURIComponent(workId)}`;
  try {
    const response = await fetch(`/api/licenses?${query}`);
    const body = await response.json().catch(() => ({}));
    return response.ok && Array.isArray(body.data) && body.data.length > 0;
  } catch {
    return false;
  }
}
