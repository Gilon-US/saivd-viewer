"use client";

import {FormEvent, useEffect, useState} from "react";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";

export default function LicensingAgreementSettingsPage() {
  const [source, setSource] = useState<string>("draft");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/admin/licensing-agreement")
      .then((res) => res.json())
      .then((body) => {
        if (!body.success) throw new Error(body.error?.message || "Could not load the agreement");
        setSource(body.data.source);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not load the agreement"));
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const res = await fetch("/api/admin/licensing-agreement", {method: "POST", body: data});
      const body = await res.json();
      if (!body.success) throw new Error(body.error?.message || "Could not save the agreement");
      setSource("custom");
      setMessage("Licensing agreement PDF updated.");
      form.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the agreement");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-xl space-y-4">
      <h2 className="text-xl font-semibold">Licensing and billing agreement</h2>
      <p className="text-sm text-gray-600 dark:text-gray-300">
        Sellers open this PDF from License pricing. Until a replacement is uploaded, the draft agreement is used.
      </p>
      <p className="text-sm">Current file: {source === "custom" ? "Admin replacement" : "Draft agreement"}</p>
      <div className="flex flex-wrap gap-4">
        <a className="text-sm text-blue-700 underline" href="/api/public/legal/licensing-agreement" target="_blank" rel="noreferrer">
          View current agreement
        </a>
        <a className="text-sm text-blue-700 underline" href="/api/public/legal/licensing-agreement?download=1">
          Download current agreement
        </a>
      </div>
      <form className="space-y-3" onSubmit={onSubmit}>
        <Input name="file" type="file" accept="application/pdf" required />
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Replace agreement PDF"}
        </Button>
      </form>
      {message ? <p className="text-sm text-green-700">{message}</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
    </div>
  );
}
