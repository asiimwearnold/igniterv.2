import { notFound, redirect } from "next/navigation";
import { getListingDetail } from "@/lib/listing-detail";
import { listingSlug } from "@/lib/slug";

type Params = Promise<{ id: string }>;

/** Legacy listing URL — permanently forward to the canonical /listings/[slug] page. */
export default async function ListingRedirectPage({ params }: { params: Params }) {
  const { id } = await params;
  const listing = await getListingDetail(id);
  if (!listing) notFound();
  redirect(`/listings/${listingSlug(listing.name, listing.id)}`);
}
