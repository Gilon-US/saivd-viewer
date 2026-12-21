import {Metadata} from "next";
import {ReactNode} from "react";

export const metadata: Metadata = {
  title: "Discover | Saivd for Artists",
  description: "Registered clips from artists on Saivd.",
};

export default function ArtistDiscoverLayout({children}: {children: ReactNode}) {
  return children;
}
