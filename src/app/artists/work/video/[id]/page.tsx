"use client";

import {useParams} from "next/navigation";
import {ArtistWorkPage} from "../../../_components/ArtistWorkPage";

export default function ArtistWorkVideoPage() {
  const params = useParams<{id: string}>();
  const id = typeof params.id === "string" ? params.id : "";
  return <ArtistWorkPage kind="video" id={id} />;
}
