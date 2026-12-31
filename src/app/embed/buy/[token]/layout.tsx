import type {Metadata} from "next";
import type {ReactNode} from "react";

export const metadata: Metadata = {
  title: "License offer embed | SAIVD Viewer",
  robots: {index: false, follow: false},
};

export default function BuyOfferEmbedLayout({children}: {children: ReactNode}) {
  return <div className="min-h-screen bg-white text-black">{children}</div>;
}
