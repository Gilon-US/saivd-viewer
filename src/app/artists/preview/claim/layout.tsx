import {Metadata} from "next";
import {ReactNode} from "react";

export const metadata: Metadata = {
  title: "Add to Library | Saivd for Artists",
  description: "Preview of the claim screen.",
};

export default function ArtistClaimPreviewLayout({children}: {children: ReactNode}) {
  return children;
}
