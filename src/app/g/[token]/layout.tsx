import type {ReactNode} from "react";

export const metadata = {
  robots: {index: false, follow: false},
};

export default function PublicLibraryLayout({children}: {children: ReactNode}) {
  return children;
}
