import type {Metadata} from "next";
import type {ReactNode} from "react";

export const metadata: Metadata = {
  title: "License | SAIVD Viewer",
  robots: {index: false, follow: false},
};

export default function LicenseLinkLayout({children}: {children: ReactNode}) {
  return <div className="min-h-screen bg-black text-white">{children}</div>;
}
