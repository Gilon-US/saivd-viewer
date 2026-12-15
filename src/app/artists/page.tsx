import {redirect} from "next/navigation";

/** Artists land here after sign-in. Change the target to change the artist home page. */
export default function ArtistsHomePage() {
  redirect("/artists/videos");
}
