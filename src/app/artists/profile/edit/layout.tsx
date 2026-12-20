import {Metadata} from "next";
import {ReactNode} from "react";

export const metadata: Metadata = {
  title: "Edit profile | Saivd for Artists",
  description: "Update your name, bio and links.",
};

export default function ArtistProfileEditLayout({children}: {children: ReactNode}) {
  return children;
}
