import {Metadata} from "next";
import {ReactNode} from "react";

export const metadata: Metadata = {
  title: "Preferences | Saivd for Artists",
  description: "Display name and QR position.",
};

export default function ArtistPreferencesLayout({children}: {children: ReactNode}) {
  return children;
}
