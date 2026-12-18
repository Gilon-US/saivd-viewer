import {Metadata} from "next";
import {ReactNode} from "react";

export const metadata: Metadata = {
  title: "Library | Saivd for Artists",
  description: "Ready to share, license and show.",
};

export default function ImagesLayout({children}: {children: ReactNode}) {
  return children;
}
