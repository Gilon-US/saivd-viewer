"use client";

import {useEffect, useState} from "react";
import {useRouter} from "next/navigation";
import {Button} from "@/components/ui/button";

type Choice = {currentName: string; creatorName: string; canLink: boolean};

async function finish(action?: string) {
  const response = await fetch("/api/auth/creator-pass/finish", {
    method: "POST",
    credentials: "include",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(action ? {action} : {}),
  });
  const body = await response.json().catch(() => ({}));
  return {ok: response.ok, body};
}

export default function OpenGalleryPage() {
  const router = useRouter();
  const [message, setMessage] = useState("Opening your gallery…");
  const [choice, setChoice] = useState<Choice | null>(null);

  useEffect(() => {
    void finish()
      .then((result) => {
        if (result.body?.data?.needsChoice) {
          setChoice(result.body.data);
          setMessage("");
          return;
        }
        if (!result.ok) {
          setMessage("This gallery pass was refused");
          return;
        }
        router.replace("/dashboard/videos");
      })
      .catch(() => setMessage("This gallery pass was refused"));
  }, [router]);

  async function choose(action: string) {
    const result = await finish(action);
    if (action === "cancel") {
      setChoice(null);
      setMessage(result.ok ? "The signed-in account was left as it is" : "This gallery pass was refused");
      return;
    }
    if (!result.ok) {
      setMessage("This gallery pass was refused");
      setChoice(null);
      return;
    }
    router.replace("/dashboard/videos");
  }

  return (
    <main className="p-6 space-y-4">
      {message && <p>{message}</p>}
      {choice && (
        <div className="space-y-3">
          <p>
            {choice.currentName} is signed in. {choice.creatorName} wants to open a gallery.
          </p>
          <Button type="button" onClick={() => void choose("switch")}>
            Switch
          </Button>
          <Button type="button" variant="outline" onClick={() => void choose("cancel")}>
            Cancel
          </Button>
          {choice.canLink && (
            <Button type="button" variant="outline" onClick={() => void choose("link")}>
              Use this account as my gallery
            </Button>
          )}
        </div>
      )}
    </main>
  );
}
