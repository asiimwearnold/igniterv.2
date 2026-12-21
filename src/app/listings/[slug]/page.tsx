import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import SiteLayout from "@/components/SiteLayout";
import ListingDetail from "@/components/ListingDetail";
import { getListingDetail } from "@/lib/listing-detail";
import { getCars } from "@/lib/cars-store";
import { getEquipment } from "@/lib/equipment-store";
import { listingSlug, parseListingSlug } from "@/lib/slug";

type Params = Promise<{ slug: string }>;

/** Pre-render every listing at build time; refresh in the background every 5 min. */
export const revalidate = 300;

export async function generateStaticParams() {
  const [cars, equipment] = await Promise.all([getCars(), getEquipment()]);
  return [...cars, ...equipment].map((item) => ({
    slug: listingSlug(item.name, item.id),
  }));
}

const APP_URL =
  (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { slug } = await params;
  const listing = await getListingDetail(parseListingSlug(slug));
  if (!listing) return { title: "Listing not found — Ignite RV" };

  const action = listing.forRent ? "Rent or buy" : "Buy";
  const canonicalSlug = listingSlug(listing.name, listing.id);
  const description =
    listing.description?.slice(0, 155) ??
    `${listing.name} available on the Ignite RV marketplace in Kampala.`;

  return {
    title: `${listing.name} — ${action} | Ignite RV Marketplace`,
    description,
    alternates: { canonical: `/listings/${canonicalSlug}` },
    openGraph: {
      title: `${listing.name} — Ignite RV`,
      description,
      images: [listing.imageUrl],
    },
  };
}

export default async function ListingPage({ params }: { params: Params }) {
  const { slug } = await params;
  const listing = await getListingDetail(parseListingSlug(slug));
  if (!listing) notFound();

  const canonical = listingSlug(listing.name, listing.id);
  if (slug !== canonical) redirect(`/listings/${canonical}`);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: listing.name,
    image: listing.images,
    description: listing.description ?? listing.subtitle,
    category: listing.categoryLabel,
    offers: {
      "@type": "Offer",
      priceCurrency: "UGX",
      price: listing.priceValue,
      availability: listing.available
        ? "https://schema.org/InStock"
        : "https://schema.org/SoldOut",
      url: `${APP_URL}/listings/${canonical}`,
    },
  };

  return (
    <SiteLayout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ListingDetail listing={listing} />
    </SiteLayout>
  );
}
