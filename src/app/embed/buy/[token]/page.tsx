import {BuyOfferPanel} from "@/components/commerce/BuyOfferPanel";

export const dynamic = "force-dynamic";

export default async function BuyOfferEmbedPage({params}: {params: Promise<{token: string}>}) {
  const {token} = await params;
  return <BuyOfferPanel token={token} />;
}
