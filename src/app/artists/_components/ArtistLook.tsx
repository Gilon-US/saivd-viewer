import type {ReactNode} from "react";
import {Archivo, IBM_Plex_Mono, IBM_Plex_Sans} from "next/font/google";
import {cn} from "@/lib/utils";
import "./look.css";

const archivo = Archivo({subsets: ["latin"], variable: "--saivd-font-heading", display: "swap"});
const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--saivd-font-text",
  display: "swap",
});
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--saivd-font-mono",
  display: "swap",
});

/**
 * Wrap an artist page (or the whole artist layout) in this once. It loads the three brand fonts and
 * switches on the brand tokens in look.css for everything inside. The shared pieces in this folder
 * expect it to be somewhere above them.
 */
export function ArtistLook({children, className}: {children: ReactNode; className?: string}) {
  return (
    <div className={cn(archivo.variable, plexSans.variable, plexMono.variable, "saivd-look", className)}>
      {children}
    </div>
  );
}
