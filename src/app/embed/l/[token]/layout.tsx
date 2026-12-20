import type {Metadata} from "next";
import type {ReactNode} from "react";

export const metadata: Metadata = {
  title: "License embed | SAIVD Viewer",
  robots: {index: false, follow: false},
};

export default function LicenseEmbedLayout({children}: {children: ReactNode}) {
  return <div className="h-full min-h-screen bg-black text-white">{children}</div>;
}
