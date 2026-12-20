"use client";

import {useParams} from "next/navigation";
import {ArtistWorkPage} from "../../../_components/ArtistWorkPage";

export default function ArtistWorkImagePage() {
  const params = useParams<{id: string}>();
  const id = typeof params.id === "string" ? params.id : "";
  return <ArtistWorkPage kind="image" id={id} />;
}
