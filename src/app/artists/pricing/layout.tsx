import {Metadata} from "next";
import {ReactNode} from "react";

export const metadata: Metadata = {
  title: "Pricing | Saivd for Artists",
  description: "Artist plans on Saivd.",
};

export default function ArtistPricingLayout({children}: {children: ReactNode}) {
  return children;
}
