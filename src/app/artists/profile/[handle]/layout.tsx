import {Metadata} from "next";
import {ReactNode} from "react";

export const metadata: Metadata = {
  title: "Profile | Saivd for Artists",
  description: "Registered work on Saivd.",
};

export default function ArtistProfileLayout({children}: {children: ReactNode}) {
  return children;
}
