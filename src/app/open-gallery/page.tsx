"use client";

import {useEffect, useState} from "react";
import {useRouter} from "next/navigation";

export default function OpenGalleryPage() {
  const router = useRouter();
  const [message, setMessage] = useState("Opening your gallery…");

  useEffect(() => {
    void fetch("/api/auth/creator-pass/finish", {method: "POST", credentials: "include"})
      .then(async (response) => {
        if (!response.ok) {
          setMessage("This gallery pass was refused");
          return;
        }
        router.replace("/dashboard/videos");
      })
      .catch(() => setMessage("This gallery pass was refused"));
  }, [router]);

  return (
    <main className="p-6">
      <p>{message}</p>
    </main>
  );
}
