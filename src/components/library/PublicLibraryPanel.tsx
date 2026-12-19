"use client";

import {useEffect, useState} from "react";

type Library = {title: string | null; isPublic: boolean; link: string};

export function PublicLibraryPanel() {
  const [library, setLibrary] = useState<Library | null>(null);
  const [title, setTitle] = useState("");
  const [warning, setWarning] = useState(false);

  async function load() {
    try {
      const response = await fetch("/api/library", {credentials: "include"});
      const body = response && typeof response.json === "function" ? await response.json().catch(() => ({})) : {};
      if (!response.ok || !body?.data) return;
      setLibrary(body.data);
      setTitle(body.data.title || "");
    } catch {
      setLibrary(null);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function save(next: {title?: string; isPublic?: boolean}) {
    const response = await fetch("/api/library", {
      method: "PUT",
      credentials: "include",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(next),
    });
    const body = await response.json().catch(() => ({}));
    if (response.ok && body?.data) {
      setLibrary(body.data);
      setTitle(body.data.title || "");
    }
  }

  if (!library) return null;

  return (
    <section className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
      <h2 className="text-xl font-semibold">Public library</h2>
      <label className="mt-3 block text-sm">
        Library title
        <input
          className="mt-1 w-full rounded border px-2 py-1"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="rounded border px-3 py-1" onClick={() => void save({title})}>
          Save title
        </button>
        {library.isPublic ? (
          <button type="button" className="rounded border px-3 py-1" onClick={() => void save({isPublic: false})}>
            Switch library off
          </button>
        ) : (
          <button
            type="button"
            className="rounded border px-3 py-1"
            onClick={() => {
              setWarning(true);
              void save({isPublic: true});
            }}>
            Switch library on
          </button>
        )}
        <button
          type="button"
          className="rounded border px-3 py-1"
          onClick={() => void navigator.clipboard.writeText(library.link)}>
          Copy link
        </button>
        <button
          type="button"
          className="rounded border px-3 py-1"
          onClick={async () => {
            const response = await fetch("/api/library/new-link", {method: "POST", credentials: "include"});
            const body = await response.json().catch(() => ({}));
            if (response.ok && body?.data) setLibrary(body.data);
          }}>
          New link
        </button>
      </div>
      {warning || library.isPublic ? <p className="mt-2 text-sm">Anyone with the link can see the chosen works</p> : null}
    </section>
  );
}
