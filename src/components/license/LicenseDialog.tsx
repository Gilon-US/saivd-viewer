"use client";

import {useEffect, useState} from "react";
import {createPortal} from "react-dom";
import type {LicenseRow} from "@/hooks/useLicenses";

type FormState = {
  label: string;
  startsAt: string;
  endsAt: string;
  maxViews: string;
  countries: string;
  countryMode: "allow" | "block";
};

const EMPTY: FormState = {label: "", startsAt: "", endsAt: "", maxViews: "", countries: "", countryMode: "allow"};

function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromLocalInput(value: string) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

export function LicenseDialog({
  open,
  title,
  kind,
  workId,
  licenses,
  canEdit,
  reason,
  onClose,
  onChanged,
}: {
  open: boolean;
  title: string;
  kind: "video" | "image";
  workId: string;
  licenses: LicenseRow[];
  canEdit: boolean;
  reason: string | null;
  onClose: () => void;
  onChanged: () => Promise<void> | void;
}) {
  const [form, setForm] = useState<FormState>(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function submit() {
    setMessage(null);
    const payload = {
      label: form.label,
      startsAt: fromLocalInput(form.startsAt),
      endsAt: fromLocalInput(form.endsAt),
      maxViews: form.maxViews === "" ? null : Number(form.maxViews),
      countryMode: form.countries.trim() ? form.countryMode : null,
      countries: form.countries
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    };
    const response = await fetch(editing ? `/api/licenses/${editing}` : "/api/licenses", {
      method: editing ? "PATCH" : "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(editing ? payload : {...payload, ...(kind === "video" ? {videoId: workId} : {imageId: workId})}),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      setMessage(body?.error?.message || "The license could not be saved");
      return;
    }
    setForm(EMPTY);
    setEditing(null);
    await onChanged();
  }

  // The share menu is transformed, so a fixed dialog inside it stays narrow and drops below the window.
  return createPortal(
    <div className="pointer-events-auto fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3">
      <div role="dialog" aria-modal="true" aria-label={`Licenses for ${title}`} className="pointer-events-auto max-h-[90vh] w-full max-w-lg overflow-auto rounded-lg bg-white p-4 text-black shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Licenses</h2>
          <button type="button" onClick={onClose}>
            Close
          </button>
        </div>
        <p className="mb-3 text-xs text-gray-600">Times are in {zone}.</p>
        {reason ? <p className="mb-3 text-sm text-amber-800">{reason}</p> : null}
        {message ? <p className="mb-3 text-sm text-red-700">{message}</p> : null}
        <ul className="mb-4 space-y-3">
          {licenses.map((license) => (
            <li key={license.id} className="rounded border p-2 text-sm">
              <p className="font-medium">{license.label || "Untitled license"}</p>
              <p>
                {license.state.replaceAll("_", " ")}; views {license.viewsUsed}
                {license.maxViews != null ? ` of ${license.maxViews}` : ""}
                {license.countries?.length ? `; ${license.countryMode} ${license.countries.join(", ")}` : ""}
              </p>
              <p>
                {license.startsAt ? `Start ${new Date(license.startsAt).toLocaleString()}` : "No start"}
                {" · "}
                {license.endsAt ? `End ${new Date(license.endsAt).toLocaleString()}` : "No end"}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={() => navigator.clipboard.writeText(license.link)}>
                  Copy link
                </button>
                <button type="button" onClick={() => navigator.clipboard.writeText(license.embed)}>
                  Copy embed code
                </button>
                <button
                  type="button"
                  disabled={!canEdit || license.state === "revoked"}
                  onClick={() => {
                    setEditing(license.id);
                    setForm({
                      label: license.label || "",
                      startsAt: toLocalInput(license.startsAt),
                      endsAt: toLocalInput(license.endsAt),
                      maxViews: license.maxViews == null ? "" : String(license.maxViews),
                      countries: (license.countries || []).join(", "),
                      countryMode: license.countryMode === "block" ? "block" : "allow",
                    });
                  }}>
                  Edit
                </button>
                <button
                  type="button"
                  disabled={license.state === "revoked"}
                  onClick={async () => {
                    if (!window.confirm("Revoke this license?")) return;
                    const response = await fetch(`/api/licenses/${license.id}/revoke`, {method: "POST"});
                    const body = await response.json().catch(() => ({}));
                    if (!response.ok) setMessage(body?.error?.message || "Could not revoke");
                    else await onChanged();
                  }}>
                  Revoke
                </button>
              </div>
            </li>
          ))}
        </ul>
        <div className="grid gap-2">
          <label className="text-sm">
            Label
            <input className="mt-1 w-full rounded border px-2 py-1" value={form.label} onChange={(e) => setForm({...form, label: e.target.value})} />
          </label>
          <label className="text-sm">
            Start
            <input className="mt-1 w-full rounded border px-2 py-1" type="datetime-local" value={form.startsAt} onChange={(e) => setForm({...form, startsAt: e.target.value})} />
          </label>
          <label className="text-sm">
            End
            <input className="mt-1 w-full rounded border px-2 py-1" type="datetime-local" value={form.endsAt} onChange={(e) => setForm({...form, endsAt: e.target.value})} />
          </label>
          <label className="text-sm">
            Views
            <input className="mt-1 w-full rounded border px-2 py-1" value={form.maxViews} onChange={(e) => setForm({...form, maxViews: e.target.value})} />
          </label>
          <label className="text-sm">
            Countries
            <input className="mt-1 w-full rounded border px-2 py-1" value={form.countries} onChange={(e) => setForm({...form, countries: e.target.value})} />
          </label>
          <button type="button" disabled={!canEdit} onClick={() => void submit()}>
            {editing ? "Save license" : "Create license"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
