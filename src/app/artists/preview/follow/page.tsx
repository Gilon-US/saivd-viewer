"use client";

import {FollowArtist, type FollowArtistTone, type FollowArtistView} from "../../_components/follow/FollowArtist";
import styles from "./preview-follow.module.css";

const ARTIST_NAME = "Andrew Walker";
const ARTIST_ID = "preview-artist";

const VIEWS: {key: FollowArtistView | "following"; label: string}[] = [
  {key: "default", label: "Default"},
  {key: "open", label: "Open"},
  {key: "sent", label: "Sent"},
  {key: "error", label: "Error"},
  {key: "following", label: "Already following"},
];

function rejectFollow() {
  return Promise.reject(new Error("preview"));
}

function FollowPreviewCard({
  tone,
  view,
}: {
  tone: FollowArtistTone;
  view: FollowArtistView | "following";
}) {
  if (view === "following") {
    return <FollowArtist artistName={ARTIST_NAME} artistId={ARTIST_ID} isFollowing tone={tone} />;
  }
  if (view === "error") {
    return (
      <FollowArtist
        artistName={ARTIST_NAME}
        artistId={`${ARTIST_ID}-error-${tone}`}
        tone={tone}
        initialView="error"
        onSubmit={rejectFollow}
      />
    );
  }
  return (
    <FollowArtist
      artistName={ARTIST_NAME}
      artistId={`${ARTIST_ID}-${view}-${tone}`}
      tone={tone}
      initialView={view}
    />
  );
}

function ToneBlock({tone}: {tone: FollowArtistTone}) {
  return (
    <section className={tone === "dark" ? styles.dark : styles.light}>
      <h2 className={styles.toneTitle}>{tone === "dark" ? "Dark" : "Light"}</h2>
      <div className={styles.grid}>
        {VIEWS.map((item) => (
          <div key={`${tone}-${item.key}`} className={styles.card}>
            <p className={styles.label}>{item.label}</p>
            <FollowPreviewCard tone={tone} view={item.key} />
          </div>
        ))}
      </div>
    </section>
  );
}

export default function ArtistFollowPreviewPage() {
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Follow</h1>
      <ToneBlock tone="dark" />
      <ToneBlock tone="light" />
    </div>
  );
}
