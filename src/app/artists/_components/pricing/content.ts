/** Prices, limits, and labels for /artists/pricing. Layout reads this file and nothing else. */

export const pricingLoginHref = "/login";
export const pricingContactHref = "mailto:info@saivd.io";

export type ArtistTier = {
  id: string;
  name: string;
  price: string;
  period: string | null;
  storage: string;
  minutes: string;
  licensing: string | null;
  button: string;
  href: string;
  popular: boolean;
  paid: boolean;
};

const watermarkingMinutes = "Unlimited";

export const pricingContent = {
  heading: "Pricing",
  lede: "Storage plans for independent viewer accounts. Linked gallery storage is covered by the creator plan.",
  affirmations: [
    "Your work stays yours.",
    "Provenance stays with the original.",
  ],
  storageLabel: "Storage",
  minutesLabel: "Watermarking",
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
      id: "free",
      name: "Free",
      price: "Free",
      period: null,
      storage: "500 MB",
      minutes: watermarkingMinutes,
      licensing: null,
      button: "Start free",
      href: pricingLoginHref,
      popular: false,
      paid: false,
    },
    {
      id: "base",
      name: "Base",
      price: "$9.99",
      period: "/mo",
      storage: "5 GB",
      minutes: watermarkingMinutes,
      licensing: null,
      button: "Choose Base",
      href: "/pricing",
      popular: false,
      paid: true,
    },
    {
      id: "standard",
      name: "Standard",
      price: "$199",
      period: "/mo",
      storage: "100 GB",
      minutes: watermarkingMinutes,
      licensing: "Coming soon",
      button: "Choose Standard",
      href: "/pricing",
      popular: true,
      paid: true,
    },
    {
      id: "enterprise",
      name: "Enterprise",
      price: "Let's talk",
      period: null,
      storage: "1 TB",
      minutes: watermarkingMinutes,
      licensing: "Coming soon",
      button: "Contact us",
      href: pricingContactHref,
      popular: false,
      paid: true,
    },
  ] satisfies ArtistTier[],
};
