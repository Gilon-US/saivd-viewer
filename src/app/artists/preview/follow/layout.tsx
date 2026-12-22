import {Metadata} from "next";
import {ReactNode} from "react";

export const metadata: Metadata = {
  title: "Follow preview | Saivd for Artists",
  description: "Preview of the Follow artist control.",
};

export default function ArtistFollowPreviewLayout({children}: {children: ReactNode}) {
  return children;
}
