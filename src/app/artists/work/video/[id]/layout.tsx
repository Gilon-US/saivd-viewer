import {Metadata} from "next";
import {ReactNode} from "react";

export const metadata: Metadata = {
  title: "Work | Saivd for Artists",
  description: "One bound video on Saivd.",
};

export default function ArtistWorkVideoLayout({children}: {children: ReactNode}) {
  return children;
}
