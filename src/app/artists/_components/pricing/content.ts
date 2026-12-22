/** Prices, limits, and labels for /artists/pricing. Layout reads this file and nothing else. */

export const pricingLoginHref = "/login";
export const pricingContactHref = "mailto:jonathan@saivd.io";

export type ArtistTier = {
  id: string;
  name: string;
  price: string;
  /** Shown beside the price, for example "/mo". Null when the price stands alone. */
  period: string | null;
  storage: string;
  minutes: string;
  /** Null when this plan does not include licensing. */
  licensing: string | null;
  button: string;
  href: string;
  popular: boolean;
  /** Paid panels show the Saivd circle badge. Intro stays plain. */
  paid: boolean;
};

const watermarkingMinutes = "TBD";

export const pricingContent = {
  heading: "Pricing",
  lede: "Everyone who posts on Saivd for Artists is an ID checked person.",
  affirmations: [
    "Your work stays yours.",
    "Provenance stays with the original.",
  ],
  storageLabel: "Storage",
  minutesLabel: "Watermarking minutes",
  licensingLabel: "Licensing",
  popularLabel: "Most popular",
  memberLine: "Just here to watch and follow? Join free as a Member, with no ID check.",
  memberButton: "Join free",
  includesHeading: "Every Artist account includes",
  includes: [
    "Live selfie and ID check at sign-up",
    "Sealed and dated originals",
    "Public Profile",
    "Share links from the viewer",
  ],
  loginHref: pricingLoginHref,
  tiers: [
    {
      id: "intro",
      name: "Intro",
      price: "Free",
      period: null,
      storage: "1 GB",
      minutes: watermarkingMinutes,
      licensing: null,
      button: "Start free",
      href: pricingLoginHref,
      popular: false,
      paid: false,
    },
    {
      id: "amateur",
      name: "Amateur",
      price: "$5",
      period: "/mo",
      storage: "10 GB",
      minutes: watermarkingMinutes,
      licensing: null,
      button: "Choose Amateur",
      href: pricingLoginHref,
      popular: false,
      paid: true,
    },
    {
      id: "pro",
      name: "Pro",
      price: "$15",
      period: "/mo",
      storage: "100 GB",
      minutes: watermarkingMinutes,
      licensing: "Coming soon",
      button: "Choose Pro",
      href: pricingLoginHref,
      popular: true,
      paid: true,
    },
    {
      id: "enterprise",
      name: "Enterprise",
      price: "Let's talk",
      period: null,
      storage: "over 100 GB",
      minutes: watermarkingMinutes,
      licensing: "Coming soon",
      button: "Contact us",
      href: pricingContactHref,
      popular: false,
      paid: true,
    },
  ] satisfies ArtistTier[],
};
