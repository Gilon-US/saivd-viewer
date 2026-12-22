"use client";

import {useState} from "react";
import {ArtistPhoto} from "../../_components/ArtistPhoto";
import {ProfileHeadActions} from "../../_components/ProfileHeadActions";
import {FollowArtist, type FollowArtistTone, type FollowArtistView} from "../../_components/follow/FollowArtist";
import profileStyles from "../../_components/artist-profile.module.css";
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

function ProfileCase({isOwner, label}: {isOwner: boolean; label: string}) {
  const [previewNote, setPreviewNote] = useState(false);

  return (
    <section className={styles.profileCase}>
      <p className={styles.label}>{label}</p>
      <header className={profileStyles.head}>
        <div className={profileStyles.container}>
          <div className={profileStyles.headGrid}>
            <ArtistPhoto name={ARTIST_NAME} size={112} className={profileStyles.photo} />
            <div className={profileStyles.text}>
              <div className={profileStyles.nameRow}>
                <h2 className={profileStyles.name}>{ARTIST_NAME}</h2>
              </div>
            </div>
            <div className={profileStyles.actions}>
              <ProfileHeadActions
                isOwner={isOwner}
                artistName={ARTIST_NAME}
                artistId={`${ARTIST_ID}-${isOwner ? "owner" : "visitor"}`}
                previewNote={previewNote}
                onShare={() => setPreviewNote(true)}
              />
            </div>
          </div>
        </div>
      </header>
    </section>
  );
}

export default function ArtistFollowPreviewPage() {
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>Follow</h1>
      <section className={styles.profileCases}>
        <h2 className={styles.sectionTitle}>Profile buttons</h2>
        <ProfileCase isOwner label="Owner" />
        <ProfileCase isOwner={false} label="Visitor" />
      </section>
      <ToneBlock tone="dark" />
      <ToneBlock tone="light" />
    </div>
  );
}
