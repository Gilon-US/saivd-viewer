import {Metadata} from "next";
import {ReactNode} from "react";

export const metadata: Metadata = {
  title: "Work | Saivd for Artists",
  description: "One sealed image on Saivd.",
};

export default function ArtistWorkImageLayout({children}: {children: ReactNode}) {
  return children;
}
