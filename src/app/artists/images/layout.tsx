import {Metadata} from "next";
import {ReactNode} from "react";

export const metadata: Metadata = {
  title: "My Images | SAIVD Artists",
  description: "View and manage your claimed watermarked images",
};

export default function ImagesLayout({children}: {children: ReactNode}) {
  return (
    <div className="-m-6 min-h-full bg-sky-100 p-6 dark:bg-sky-950">{children}</div>
  );
}
