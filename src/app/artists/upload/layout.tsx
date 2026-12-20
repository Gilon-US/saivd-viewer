import {Metadata} from "next";
import {ReactNode} from "react";

export const metadata: Metadata = {
  title: "Bring a piece over | Saivd for Artists",
  description: "Paste your link from Studio.",
};

export default function ArtistUploadLayout({children}: {children: ReactNode}) {
  return children;
}
