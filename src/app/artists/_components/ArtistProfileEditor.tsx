"use client";

import {FormEvent, useEffect, useState} from "react";
import Link from "next/link";
import {ChevronDownIcon, ChevronUpIcon, PlusIcon, TrashIcon} from "lucide-react";
import {useAuth} from "@/contexts/AuthContext";
import {useProfile} from "@/contexts/ProfileContext";
import {ArtistPhoto} from "./ArtistPhoto";
import {LimeButton, OutlineButton} from "./ArtistButton";
import {PreviewLine} from "./PreviewLine";
import styles from "./artist-profile-editor.module.css";

const NETWORKS = [
  {id: "instagram", label: "Instagram"},
  {id: "youtube", label: "YouTube"},
  {id: "tiktok", label: "TikTok"},
  {id: "x", label: "X"},
  {id: "facebook", label: "Facebook"},
] as const;

type SocialNetwork = (typeof NETWORKS)[number]["id"];

type SocialLink = {
  id: string;
  network: SocialNetwork;
  url: string;
};

function newLinkId() {
  return `link-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function ArtistProfileEditor() {
  const {user} = useAuth();
  const {profile, loading, initialized} = useProfile();
  const ownerId = profile?.id ?? user?.id ?? null;
  const profileHref = `/artists/profile/${ownerId ?? "me"}`;
  const displayName = profile?.display_name?.trim() || profile?.email?.trim() || "Artist";

  const [bio, setBio] = useState("");
  const [website, setWebsite] = useState("");
  const [links, setLinks] = useState<SocialLink[]>([]);
  const [ready, setReady] = useState(false);
  const name = profile?.display_name?.trim() || "";

  useEffect(() => {
    if (!initialized || loading) return;
    setReady(true);
  }, [initialized, loading]);

  const moveLink = (index: number, direction: -1 | 1) => {
    setLinks((current) => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      const [row] = next.splice(index, 1);
      next.splice(target, 0, row);
      return next;
    });
  };

  const onSave = (event: FormEvent) => {
    event.preventDefault();
  };

  if (!initialized || loading || !ready) {
    return (
      <div className={styles.page}>
        <p className={styles.loading}>Loading…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className={styles.page}>
        <p className={styles.loading}>This profile isn&apos;t available.</p>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div className={`${styles.container} ${styles.headRow}`}>
          <h1 className={styles.title}>Edit your profile</h1>
          <Link href={profileHref} className={styles.seeLink}>
            See your profile
          </Link>
        </div>
      </header>

      <form className={styles.body} onSubmit={onSave}>
        <section className={styles.card}>
          <div className={styles.photoBlock}>
            <ArtistPhoto name={displayName} size={80} />
            <p className={styles.photoNote}>Your photo is taken live on the creator side.</p>
          </div>

          <label className={styles.field}>
            <span className={styles.label}>Artist name</span>
            <input
              className={`${styles.input} ${styles.inputReadOnly}`}
              value={name}
              readOnly
              autoComplete="name"
            />
            <p className={styles.hint}>Your name comes from Studio.</p>
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Full bio</span>
            <textarea
              className={styles.textarea}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={5}
            />
            <p className={styles.hint}>The first sentence becomes the one-line bio on your profile.</p>
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Website</span>
            <input
              className={styles.input}
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://"
              autoComplete="url"
            />
          </label>

          <div className={styles.field}>
            <div className={styles.socialHead}>
              <span className={styles.label}>Social links</span>
              <OutlineButton
                type="button"
                className={styles.addBtn}
                onClick={() =>
                  setLinks((current) => [
                    ...current,
                    {id: newLinkId(), network: "instagram", url: ""},
                  ])
                }
              >
                <PlusIcon className="size-4" aria-hidden />
                Add link
              </OutlineButton>
            </div>
            {links.length === 0 ? (
              <p className={styles.hint}>No social links yet.</p>
            ) : (
              <ul className={styles.socialList}>
                {links.map((link, index) => (
                  <li key={link.id} className={styles.socialRow}>
                    <select
                      className={styles.select}
                      value={link.network}
                      aria-label={`Network for link ${index + 1}`}
                      onChange={(e) =>
                        setLinks((current) =>
                          current.map((row) =>
                            row.id === link.id
                              ? {...row, network: e.target.value as SocialNetwork}
                              : row,
                          ),
                        )
                      }
                    >
                      {NETWORKS.map((network) => (
                        <option key={network.id} value={network.id}>
                          {network.label}
                        </option>
                      ))}
                    </select>
                    <input
                      className={styles.input}
                      type="url"
                      value={link.url}
                      placeholder="https://"
                      aria-label={`URL for link ${index + 1}`}
                      onChange={(e) =>
                        setLinks((current) =>
                          current.map((row) =>
                            row.id === link.id ? {...row, url: e.target.value} : row,
                          ),
                        )
                      }
                    />
                    <div className={styles.socialMove}>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        aria-label={`Move link ${index + 1} up`}
                        disabled={index === 0}
                        onClick={() => moveLink(index, -1)}
                      >
                        <ChevronUpIcon className="size-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        aria-label={`Move link ${index + 1} down`}
                        disabled={index === links.length - 1}
                        onClick={() => moveLink(index, 1)}
                      >
                        <ChevronDownIcon className="size-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        aria-label={`Remove link ${index + 1}`}
                        onClick={() =>
                          setLinks((current) => current.filter((row) => row.id !== link.id))
                        }
                      >
                        <TrashIcon className="size-4" aria-hidden />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <div className={styles.actions}>
          <LimeButton type="submit">Save</LimeButton>
          <PreviewLine>changes aren&apos;t saved yet.</PreviewLine>
        </div>
      </form>
    </div>
  );
}
