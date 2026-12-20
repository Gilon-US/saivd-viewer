"use client";

import {useParams} from "next/navigation";
import {ArtistProfile} from "../../_components/ArtistProfile";

export default function ArtistProfilePage() {
  const params = useParams<{handle: string}>();
  const handle = typeof params.handle === "string" ? params.handle : "";
  return <ArtistProfile handle={handle} />;
}
