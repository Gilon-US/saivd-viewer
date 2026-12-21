"use client";

/**
 * Viewer Discover: same look and controls as creator Discover.
 * Other artists' work has no viewer source yet, so the clip and artist
 * sections keep the layout and show the opening-soon empty state.
 */

import {useState} from "react";
import Link from "next/link";
import {ArtistEyebrow} from "./ArtistEyebrow";
import {SaivdStamp} from "./SaivdStamp";
import {SaivdMark} from "./SaivdWordmark";
import styles from "./artist-discover.module.css";

const CONTENT_CATEGORIES = [
  {slug: "comedy", label: "Comedy"},
  {slug: "music", label: "Music"},
  {slug: "film", label: "Film"},
  {slug: "documentary", label: "Documentary"},
  {slug: "news", label: "News"},
  {slug: "celebrity-and-entertainment", label: "Celebrity and entertainment"},
  {slug: "portrait", label: "Portrait"},
  {slug: "fashion", label: "Fashion"},
  {slug: "sports", label: "Sports"},
  {slug: "art-and-design", label: "Art and design"},
] as const;

type ContentCategorySlug = (typeof CONTENT_CATEGORIES)[number]["slug"];
type CategoryFilter = "all" | ContentCategorySlug;
type DiscoverSort = "watermarked" | "registered";

const c = {
  eyebrow: "Saivd for Artists",
  title: "Every clip here",
  titleHighlight: "has a name on it.",
  intro:
    "Clips from working artists, each bound to the person who registered it. Watch them here, and share them with the credit attached.",
  latestTitle: "Latest clips",
  artistsTitle: "Artists",
  empty: "Discover is opening soon.",
  forArtists: "For artists",
  search: "Search clips and artists",
  all: "All",
  filterByCategory: "Filter by category",
  sortLabel: "Sort",
  sortWatermarked: "Most recently watermarked",
  sortRegistered: "Most recently registered",
  joinTitle: "Bind your work to your name.",
  joinHighlight: "Start with one clip.",
  joinBody: "Register a clip, get the Saivd stamp, and post it everywhere with a link back to you.",
  joinCta: "Join as an artist",
  stampLabel: "Registered",
  stampNote:
    "Look for the stamp. It means the artist registered the clip on Saivd, and when you play it here Saivd checks it hasn't been altered since.",
  reachEyebrow: "Coming soon",
  reachTitle: "Your work doesn't sit here.",
  reachHighlight: "It travels, with your name on it.",
  reachBody:
    "Publishers, platforms and AI tools will license bound work straight from Saivd for Artists. You set the terms. You get paid.",
  reachShare: "Share your Saivd link. Every view points back to you, and back to Saivd for Artists.",
} as const;

function isContentCategorySlug(value: string): value is ContentCategorySlug {
  return CONTENT_CATEGORIES.some((cat) => cat.slug === value);
}

function cx(...parts: Array<string | false | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function ArtistDiscover() {
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const [sort, setSort] = useState<DiscoverSort>("watermarked");
  const [query, setQuery] = useState("");

  const setFilterFromChip = (value: string) => {
    if (value === "all") {
      setFilter("all");
      return;
    }
    if (isContentCategorySlug(value)) setFilter(value);
  };

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.container}>
          <div className={styles.hubHero}>
            <div className={styles.heroCopy}>
              <ArtistEyebrow tone="dark">{c.eyebrow}</ArtistEyebrow>
              <h1 className={styles.h1}>
                {c.title} <span className={styles.hlOnDark}>{c.titleHighlight}</span>
              </h1>
              <p className={styles.lede}>{c.intro}</p>
            </div>
            <div className={styles.hubStamp}>
              <span className={styles.stampSeal}>
                <SaivdStamp size={120} />
                <span className={styles.stampSealLabel}>{c.stampLabel}</span>
              </span>
              <p className={styles.hubStampNote}>{c.stampNote}</p>
            </div>
          </div>
        </div>
      </section>

      <section className={styles.sectionAlt}>
        <div className={cx(styles.container, styles.stack)}>
          <div className={styles.filters}>
            <div className={styles.chips} role="group" aria-label={c.filterByCategory}>
              <button
                type="button"
                className={cx(styles.chip, filter === "all" && styles.chipOn)}
                aria-pressed={filter === "all"}
                onClick={() => setFilter("all")}
              >
                {c.all}
              </button>
              {CONTENT_CATEGORIES.map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  className={cx(styles.chip, filter === cat.slug && styles.chipOn)}
                  aria-pressed={filter === cat.slug}
                  onClick={() => setFilterFromChip(cat.slug)}
                >
                  {cat.label}
                </button>
              ))}
            </div>
            <div className={styles.filterTools}>
              <label className={styles.discoverSort}>
                <span className={styles.visuallyHidden}>{c.sortLabel}</span>
                <select
                  className={styles.discoverSortSelect}
                  value={sort}
                  onChange={(e) => setSort(e.target.value === "registered" ? "registered" : "watermarked")}
                  aria-label={c.sortLabel}
                >
                  <option value="watermarked">{c.sortWatermarked}</option>
                  <option value="registered">{c.sortRegistered}</option>
                </select>
              </label>
              <label className={styles.search}>
                <SaivdMark className={styles.searchIcon} size={22} />
                <span className={styles.visuallyHidden}>{c.search}</span>
                <input
                  className={styles.searchInput}
                  type="search"
                  placeholder={c.search}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
            </div>
          </div>

          <h2 className={styles.h2}>{c.latestTitle}</h2>
          <p className={styles.empty}>{c.empty}</p>

          <h2 className={cx(styles.h2, styles.artistsHeading)}>{c.artistsTitle}</h2>
          <p className={styles.empty}>{c.empty}</p>
        </div>
      </section>

      <section className={styles.section}>
        <div className={cx(styles.container, styles.stackJoin)}>
          <div className={styles.joinBand}>
            <SaivdStamp size={64} />
            <div className={styles.joinCopy}>
              <ArtistEyebrow>{c.forArtists}</ArtistEyebrow>
              <h2 className={styles.h2}>
                {c.joinTitle} <span className={styles.hl}>{c.joinHighlight}</span>
              </h2>
              <p className={styles.p}>{c.joinBody}</p>
            </div>
            <Link href="/artists/upload" className={styles.joinCta}>
              {c.joinCta}
            </Link>
          </div>
          <div className={styles.reach}>
            <ArtistEyebrow>{c.reachEyebrow}</ArtistEyebrow>
            <h3 className={styles.h3}>
              {c.reachTitle} <span className={styles.hl}>{c.reachHighlight}</span>
            </h3>
            <p className={styles.p}>{c.reachBody}</p>
            <p className={styles.muted}>{c.reachShare}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
