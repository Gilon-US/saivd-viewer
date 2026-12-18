import {Metadata} from "next";
import {ReactNode} from "react";

export const metadata: Metadata = {
  title: "Dashboard | Saivd for Artists",
  description: "Everything you've shared, in one place.",
};

export default function ImagesLayout({children}: {children: ReactNode}) {
  return children;
}
