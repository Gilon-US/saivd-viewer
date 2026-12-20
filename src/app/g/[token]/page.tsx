"use client";

import {useEffect, useState} from "react";
import {useParams} from "next/navigation";
import {LibraryVideo} from "@/components/library/LibraryVideo";
import {LibraryImage} from "@/components/library/LibraryImage";
import {visitorMessage} from "@/lib/drm/messages";

type Item = {id: string; title: string; description: string; type: string; preview?: string | null; displayAspect?: number | null};

export default function PublicLibraryPage() {
  const params = useParams<{token: string}>();
  const token = params.token;
  const [title, setTitle] = useState("");
  const [items, setItems] = useState<Item[] | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    void fetch(`/api/public/library/${encodeURIComponent(token)}`)
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          setMissing(true);
          return;
        }
        setTitle(body?.data?.title || "");
        setItems(body?.data?.items || []);
      })
      .catch(() => setMissing(true));
  }, [token]);

  if (missing) {
    return (
      <main className="p-6">
        <p>{visitorMessage("not_found")}</p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 overflow-x-hidden bg-black p-4 text-white">
      <h1 className="text-2xl font-semibold">{title || "Public library"}</h1>
      <div className="grid gap-6" style={{gridTemplateColumns: "repeat(2, minmax(0, 1fr))"}}>
        {(items || []).map((item) =>
          item.type === "image" ? (
            <LibraryImage key={item.id} token={token} itemId={item.id} title={item.title} description={item.description} preview={item.preview} />
          ) : (
            <LibraryVideo key={item.id} token={token} itemId={item.id} title={item.title} description={item.description} preview={item.preview} displayAspect={item.displayAspect} />
          ),
        )}
      </div>
    </main>
  );
}
