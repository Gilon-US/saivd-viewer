import {BuySuccessPanel} from "@/components/commerce/BuySuccessPanel";

export const dynamic = "force-dynamic";

export default async function BuySuccessPage({searchParams}: {searchParams: Promise<{session_id?: string}>}) {
  const {session_id} = await searchParams;
  return <BuySuccessPanel sessionId={session_id || null} />;
}
