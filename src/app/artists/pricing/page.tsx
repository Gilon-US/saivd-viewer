import {HidePricingForLinkedCreator} from "@/components/billing/HidePricingForLinkedCreator";
import {ArtistPricing} from "../_components/pricing/ArtistPricing";

export default function ArtistPricingPage() {
  return (
    <HidePricingForLinkedCreator fallback="/artists">
      <ArtistPricing />
    </HidePricingForLinkedCreator>
  );
}
