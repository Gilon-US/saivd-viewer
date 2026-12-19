"use client";

import {useContext, useEffect, useState} from "react";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {ProfileContext} from "@/contexts/ProfileContext";
import {isPremiumActive} from "@/lib/plan";

type Library = {title: string | null; isPublic: boolean; link: string};

export function PublicLibraryPanel() {
  const profile = useContext(ProfileContext)?.profile ?? null;
  const premium = isPremiumActive(profile);
  const ended = profile?.plan === "premium" && !premium;
  const [library, setLibrary] = useState<Library | null>(null);
  const [title, setTitle] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    try {
      const response = await fetch("/api/library", {credentials: "include"});
      const body = response && typeof response.json === "function" ? await response.json().catch(() => ({})) : {};
      if (!response.ok || !body?.data) {
        setMessage(body?.error?.message || "Could not load the library");
        return;
      }
      setLibrary(body.data);
      setTitle(body.data.title || "");
    } catch {
      setMessage("Could not load the library");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function save(next: {title?: string; isPublic?: boolean}) {
    setMessage(null);
    const response = await fetch("/api/library", {
      method: "PUT",
      credentials: "include",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(next),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || !body?.data) {
      setMessage(body?.error?.message || "The library could not be saved");
      return;
    }
    setLibrary(body.data);
    setTitle(body.data.title || "");
    setConfirming(false);
  }

  if (!library) return message ? <p className="text-sm text-red-700">{message}</p> : null;
  if (!premium && !(ended && library.isPublic)) return null;

  return (
    <section className="rounded-lg bg-white p-4 shadow dark:bg-gray-800">
      <h2 className="text-xl font-semibold">Public library</h2>
      {premium ? (
        <label className="mt-3 block text-sm">
          Library title
          <Input className="mt-1" value={title} onChange={(event) => setTitle(event.target.value)} />
        </label>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {premium ? (
          <Button type="button" variant="outline" onClick={() => void save({title})}>
            Save title
          </Button>
        ) : null}
        {library.isPublic ? (
          <Button type="button" variant="outline" onClick={() => void save({isPublic: false})}>
            Switch library off
          </Button>
        ) : premium ? (
          <Button type="button" onClick={() => setConfirming(true)}>
            Switch library on
          </Button>
        ) : null}
        {premium ? (
          <>
            <Button type="button" variant="outline" onClick={() => void navigator.clipboard.writeText(library.link)}>
              Copy link
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={async () => {
                const response = await fetch("/api/library/new-link", {method: "POST", credentials: "include"});
                const body = await response.json().catch(() => ({}));
                if (!response.ok || !body?.data) {
                  setMessage(body?.error?.message || "Could not make a new link");
                  return;
                }
                setLibrary(body.data);
              }}>
              New link
            </Button>
          </>
        ) : null}
      </div>
      {confirming ? (
        <div className="mt-3 rounded border p-3 text-sm">
          <p>Anyone with the link can see the chosen works</p>
          <div className="mt-2 flex gap-2">
            <Button type="button" onClick={() => void save({isPublic: true})}>
              Confirm
            </Button>
            <Button type="button" variant="outline" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}
      {library.isPublic ? <p className="mt-2 text-sm">Anyone with the link can see the chosen works</p> : null}
      {message ? <p className="mt-2 text-sm text-red-700">{message}</p> : null}
    </section>
  );
}
