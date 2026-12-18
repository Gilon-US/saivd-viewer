import {Metadata} from "next";
import {ReactNode} from "react";

export const metadata: Metadata = {
  title: "Library | Saivd for Artists",
  description: "Ready to publish, license and share.",
};

export default function VideosLayout({children}: {children: ReactNode}) {
  return children;
}
