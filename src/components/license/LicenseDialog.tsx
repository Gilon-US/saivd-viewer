"use client";

import {useEffect, useMemo, useState} from "react";
import {createPortal} from "react-dom";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {COUNTRY_CODES} from "@/lib/drm/countries";
import type {LicenseRow} from "@/hooks/useLicenses";

type CountryChoice = "any" | "allow" | "block";

type FormState = {
  label: string;
  startsAt: string;
  endsAt: string;
  maxViews: string;
  countries: string[];
  countryMode: CountryChoice;
};

const EMPTY: FormState = {label: "", startsAt: "", endsAt: "", maxViews: "", countries: [], countryMode: "any"};

const COUNTRY_NAMES = [...COUNTRY_CODES]
  .map((code) => ({code, name: new Intl.DisplayNames(["en"], {type: "region"}).of(code) || code}))
  .sort((a, b) => a.name.localeCompare(b.name));

function countryName(code: string) {
  return COUNTRY_NAMES.find((item) => item.code === code)?.name || code;
}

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
  const [query, setQuery] = useState("");
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return COUNTRY_NAMES.slice(0, 8);
    return COUNTRY_NAMES.filter((item) => item.name.toLowerCase().includes(needle) || item.code.toLowerCase() === needle).slice(0, 8);
  }, [query]);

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
      countryMode: form.countryMode === "any" ? null : form.countryMode,
      countries: form.countryMode === "any" ? [] : form.countries,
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
    setQuery("");
    await onChanged();
  }

  return createPortal(
    <div className="pointer-events-auto fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3">
      <div role="dialog" aria-modal="true" aria-label={`Licenses for ${title}`} className="pointer-events-auto max-h-[90vh] w-full max-w-lg overflow-auto rounded-lg bg-white p-4 text-black shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Licenses</h2>
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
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
                {license.countries?.length
                  ? `; ${license.countryMode === "block" ? "Not in these countries" : "Only these countries"} ${license.countries.map(countryName).join(", ")}`
                  : ""}
              </p>
              <p>
                {license.startsAt ? `Start ${new Date(license.startsAt).toLocaleString()}` : "No start"}
                {" · "}
                {license.endsAt ? `End ${new Date(license.endsAt).toLocaleString()}` : "No end"}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={() => navigator.clipboard.writeText(license.link)}>
                  Copy link
                </Button>
                <Button type="button" variant="outline" onClick={() => navigator.clipboard.writeText(license.embed)}>
                  Copy embed code
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={!canEdit || license.state === "revoked"}
                  onClick={() => {
                    setEditing(license.id);
                    setForm({
                      label: license.label || "",
                      startsAt: toLocalInput(license.startsAt),
                      endsAt: toLocalInput(license.endsAt),
                      maxViews: license.maxViews == null ? "" : String(license.maxViews),
                      countries: license.countries || [],
                      countryMode: license.countryMode === "block" ? "block" : license.countryMode === "allow" ? "allow" : "any",
                    });
                  }}>
                  Edit
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={license.state === "revoked"}
                  onClick={async () => {
                    if (!window.confirm("Revoke this license?")) return;
                    const response = await fetch(`/api/licenses/${license.id}/revoke`, {method: "POST"});
                    const body = await response.json().catch(() => ({}));
                    if (!response.ok) setMessage(body?.error?.message || "Could not revoke");
                    else await onChanged();
                  }}>
                  Revoke
                </Button>
              </div>
            </li>
          ))}
        </ul>
        <div className="grid gap-2">
          <label className="text-sm">
            Label
            <Input className="mt-1" value={form.label} onChange={(e) => setForm({...form, label: e.target.value})} />
          </label>
          <label className="text-sm">
            Start
            <Input className="mt-1" type="datetime-local" value={form.startsAt} onChange={(e) => setForm({...form, startsAt: e.target.value})} />
          </label>
          <label className="text-sm">
            End
            <Input className="mt-1" type="datetime-local" value={form.endsAt} onChange={(e) => setForm({...form, endsAt: e.target.value})} />
          </label>
          <label className="text-sm">
            Views
            <Input className="mt-1" value={form.maxViews} onChange={(e) => setForm({...form, maxViews: e.target.value})} />
          </label>
          <fieldset className="text-sm">
            <legend>Countries</legend>
            <label className="mt-1 flex items-center gap-2">
              <input type="radio" name="country-choice" checked={form.countryMode === "any"} onChange={() => setForm({...form, countryMode: "any", countries: []})} />
              Any country
            </label>
            <label className="mt-1 flex items-center gap-2">
              <input type="radio" name="country-choice" aria-label="Only these countries" checked={form.countryMode === "allow"} onChange={() => setForm({...form, countryMode: "allow"})} />
              Only these countries
            </label>
            <label className="mt-1 flex items-center gap-2">
              <input
                type="radio"
                name="country-choice"
                aria-label="Not in these countries"
                checked={form.countryMode === "block"}
                onChange={() => setForm({...form, countryMode: "block"})}
              />
              Not in these countries
            </label>
          </fieldset>
          {form.countryMode !== "any" ? (
            <div>
              <Input placeholder="Search country" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search country" />
              <ul className="mt-1 max-h-32 overflow-auto rounded border">
                {matches.map((item) => (
                  <li key={item.code}>
                    <button
                      type="button"
                      role="option"
                      className="w-full px-2 py-1 text-left text-sm hover:bg-gray-100"
                      onClick={() => {
                        if (!form.countries.includes(item.code)) setForm({...form, countries: [...form.countries, item.code]});
                        setQuery("");
                      }}>
                      {item.name}
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-sm">{form.countries.map(countryName).join(", ")}</p>
            </div>
          ) : null}
          <Button type="button" disabled={!canEdit} onClick={() => void submit()}>
            {editing ? "Save license" : "Create license"}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
