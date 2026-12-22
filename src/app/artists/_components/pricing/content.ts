/** Prices, limits, and labels for /artists/pricing. Layout reads this file and nothing else. */

export const pricingLoginHref = "/login";

export type ArtistTier = {
  id: string;
  name: string;
  price: string;
  /** Shown beside the price, for example "/mo". Null when the price stands alone. */
  period: string | null;
  storage: string;
  minutes: string;
  button: string;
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
    "You can license the work.",
  ],
  storageLabel: "Storage",
  minutesLabel: "Watermarking minutes",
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
      button: "Start free",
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
      button: "Choose Amateur",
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
      button: "Choose Pro",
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
      button: "Contact us",
      popular: false,
      paid: true,
    },
  ] satisfies ArtistTier[],
};
