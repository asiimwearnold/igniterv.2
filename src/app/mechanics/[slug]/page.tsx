import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import SiteLayout from "@/components/SiteLayout";
import MechanicProfile from "@/components/MechanicProfile";
import { getMechanicById, getMechanics } from "@/lib/mechanics-store";
import { getReviews } from "@/lib/reviews-store";
import { mechanicSlug, parseMechanicSlug } from "@/lib/slug";
import { formatUGX } from "@/lib/pricing";

type Params = Promise<{ slug: string }>;

/** Pre-render every mechanic profile; refresh in the background every minute. */
export const revalidate = 60;

export async function generateStaticParams() {
  const mechanics = await getMechanics();
  return mechanics.map((mechanic) => ({
    slug: mechanicSlug(mechanic.name, mechanic.id),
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
  const mechanic = await getMechanicById(parseMechanicSlug(slug));
  if (!mechanic) return { title: "Mechanic not found — Ignite RV" };

  const canonical = mechanicSlug(mechanic.name, mechanic.id);
  const description =
    mechanic.bio?.slice(0, 155) ??
    `${mechanic.specialty} — ${mechanic.garage}, ${mechanic.location}. Book a slot online on Ignite RV.`;

  return {
    title: `${mechanic.name} — ${mechanic.garage} | Ignite RV Mechanics`,
    description,
    alternates: { canonical: `/mechanics/${canonical}` },
    openGraph: {
      title: `${mechanic.name} — ${mechanic.garage}`,
      description,
    },
  };
}

export default async function MechanicProfilePage({ params }: { params: Params }) {
  const { slug } = await params;
  const mechanic = await getMechanicById(parseMechanicSlug(slug));
  if (!mechanic) notFound();

  const canonical = mechanicSlug(mechanic.name, mechanic.id);
  if (slug !== canonical) redirect(`/mechanics/${canonical}`);

  const reviews = await getReviews({
    targetType: "mechanic",
    targetId: mechanic.id,
  });

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "AutoRepair",
    name: mechanic.garage,
    employee: { "@type": "Person", name: mechanic.name },
    areaServed: mechanic.location,
    ...(mechanic.phone ? { telephone: mechanic.phone } : {}),
    priceRange: `From ${formatUGX(mechanic.priceFrom)}`,
    url: `${APP_URL}/mechanics/${canonical}`,
    ...(mechanic.reviews > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: mechanic.rating,
            reviewCount: mechanic.reviews,
            bestRating: 5,
          },
        }
      : {}),
  };

  return (
    <SiteLayout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="inner-page inner-page--browser">
        <div className="inner-page__body">
          <MechanicProfile mechanic={mechanic} initialReviews={reviews} />
        </div>
      </div>
    </SiteLayout>
  );
}
