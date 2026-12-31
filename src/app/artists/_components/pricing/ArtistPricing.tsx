import Link from "next/link";
import {SaivdStamp} from "../SaivdStamp";
import {pricingContent} from "./content";
import styles from "./artist-pricing.module.css";

export function ArtistPricing() {
  const copy = pricingContent;

  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div className={`${styles.container} ${styles.headInner}`}>
          <div className={styles.headCopy}>
            <h1 className={styles.name}>{copy.heading}</h1>
            <p className={styles.lede}>{copy.lede}</p>
          </div>
          <div className={styles.affirmation}>
            {copy.affirmations.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </div>
      </header>

      <section className={styles.section} aria-label={copy.heading}>
        <div className={styles.container}>
          <ul className={styles.cards}>
            {copy.tiers.map((tier) => (
              <li
                key={tier.id}
                className={[styles.card, tier.paid ? styles.cardPaid : "", tier.popular ? styles.cardPopular : ""]
                  .filter(Boolean)
                  .join(" ")}
              >
                <div className={styles.cardTop}>
                  {tier.popular ? <span className={styles.badge}>{copy.popularLabel}</span> : null}
                </div>
                <div className={styles.levelBand}>
                  <h2 className={styles.tierName}>{tier.name}</h2>
                </div>
                <span className={styles.stamp} aria-hidden="true">
                  <SaivdStamp size={72} />
                </span>
                <div className={styles.cardBody}>
                  <p className={styles.priceRow}>
                    <span className={styles.price}>{tier.price}</span>
                    {tier.period ? <span className={styles.period}>{tier.period}</span> : null}
                  </p>
                  <dl className={styles.specs}>
                    <div>
                      <dt>{copy.storageLabel}</dt>
                      <dd>{tier.storage}</dd>
                    </div>
                    <div>
                      <dt>{copy.minutesLabel}</dt>
                      <dd>{tier.minutes}</dd>
                    </div>
                    {tier.licensing ? (
                      <div>
                        <dt>{copy.licensingLabel}</dt>
                        <dd>{tier.licensing}</dd>
                      </div>
                    ) : null}
                  </dl>
                  {tier.href.startsWith("mailto:") ? (
                    <a
                      href={tier.href}
                      className={tier.popular ? `${styles.btn} ${styles.btnPrimary}` : `${styles.btn} ${styles.btnOutline}`}
                    >
                      {tier.button}
                    </a>
                  ) : (
                    <Link
                      href={tier.href}
                      className={tier.popular ? `${styles.btn} ${styles.btnPrimary}` : `${styles.btn} ${styles.btnOutline}`}
                    >
                      {tier.button}
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>

          <div className={styles.member}>
            <p className={styles.memberLine}>{copy.memberLine}</p>
            <Link href={copy.loginHref} className={`${styles.btn} ${styles.btnOutline} ${styles.btnSmall}`}>
              {copy.memberButton}
            </Link>
          </div>

          <div className={styles.includes}>
            <h2 className={styles.eyebrow}>{copy.includesHeading}</h2>
            <ul className={styles.list}>
              {copy.includes.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
