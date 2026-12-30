"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import type { CarRecord } from "@/lib/types";
import { groupByBrand, type BrandGroup } from "@/lib/brand";
import { listingHref, slugify } from "@/lib/slug";

/**
 * Home: the brand image section that replaced the inventory grid.
 *
 * A vertical rail of brand buttons selects a brand; the stage beside it shows
 * that brand's real photos, one at a time, with a caption and a pager. The
 * browser (search, filters, sort) lives on /marketplace: this section sells
 * with images and hands over there.
 *
 * The rail is a vertical tablist and the stage is its tabpanel, so arrow keys,
 * Home and End move between brands the way a tab bar does.
 */
export default function BrandShowcase({
  initialCars,
}: {
  /** Server-rendered cars so the section paints without a loading flash. */
  initialCars?: CarRecord[];
}) {
  const [cars, setCars] = useState<CarRecord[]>(initialCars ?? []);
  const [loading, setLoading] = useState(!initialCars);
  const [brand, setBrand] = useState<string | null>(null);
  /** Which photo of each brand is showing; each brand remembers its own. */
  const [photoIndex, setPhotoIndex] = useState<Record<string, number>>({});
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (initialCars) return;
    fetch("/api/cars")
      .then((r) => r.json())
      .then((data) => {
        setCars(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [initialCars]);

  const groups = useMemo(() => groupByBrand(cars), [cars]);
  const active: BrandGroup | null =
    groups.find((g) => g.brand === brand) ?? groups[0] ?? null;
  const totalCars = useMemo(
    () => groups.reduce((n, g) => n + g.cars.length, 0),
    [groups],
  );

  if (loading) {
    return (
      <section className="brand-section" id="brands" aria-busy="true" aria-label="Shop by brand">
        <div className="brand-section__head">
          <h2>Shop by brand</h2>
        </div>
        <div className="brand-section__body">
          <div className="brand-rail brand-rail--skeleton" aria-hidden>
            <span className="brand-rail__ghost" />
            <span className="brand-rail__ghost" />
          </div>
          <div className="brand-stage brand-stage--skeleton" aria-hidden />
        </div>
      </section>
    );
  }

  // No cars to show: hide the whole section rather than print an empty frame.
  if (!active) return null;

  const index = Math.min(photoIndex[active.brand] ?? 0, active.cars.length - 1);
  const car = active.cars[index];
  const tabId = `brand-tab-${slugify(active.brand)}`;

  function onRailKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!active) return;
    const current = groups.findIndex((g) => g.brand === active.brand);
    let next = -1;
    if (e.key === "ArrowDown") next = (current + 1) % groups.length;
    else if (e.key === "ArrowUp") next = (current - 1 + groups.length) % groups.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = groups.length - 1;
    if (next < 0) return;
    e.preventDefault();
    setBrand(groups[next].brand);
    tabRefs.current[next]?.focus();
  }

  return (
    <section className="brand-section" id="brands" aria-labelledby="brands-heading">
      <div className="brand-section__head">
        <h2 id="brands-heading">Shop by brand</h2>
        <Link href="/marketplace" className="brand-section__all">
          All {totalCars} car{totalCars === 1 ? "" : "s"}
        </Link>
      </div>

      <div className="brand-section__body">
        <div
          className="brand-rail"
          role="tablist"
          aria-orientation="vertical"
          aria-label="Car brands"
          onKeyDown={onRailKeyDown}
        >
          {groups.map((g, i) => {
            const selected = g.brand === active.brand;
            return (
              <button
                key={g.brand}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`brand-tab-${slugify(g.brand)}`}
                aria-selected={selected}
                aria-controls="brand-stage"
                tabIndex={selected ? 0 : -1}
                className={`brand-rail__btn${selected ? " is-active" : ""}`}
                onClick={() => setBrand(g.brand)}
              >
                <span className="brand-rail__name">{g.brand}</span>
                <span className="brand-rail__count">{g.cars.length}</span>
              </button>
            );
          })}
        </div>

        <div className="brand-stage" id="brand-stage" role="tabpanel" aria-labelledby={tabId}>
          <figure className="brand-stage__figure">
            <Link href={listingHref(car.name, car.id)} className="brand-stage__photo-link">
              <div className="brand-stage__photo">
                {car.imageUrl ? (
                  <Image
                    src={car.imageUrl}
                    alt={car.name}
                    fill
                    sizes="(max-width: 640px) 58vw, (max-width: 1024px) 52vw, 820px"
                    className="brand-stage__img"
                  />
                ) : (
                  <span className="brand-stage__placeholder">Photo coming soon</span>
                )}
              </div>
            </Link>
            <figcaption className="brand-stage__caption">
              <Link href={listingHref(car.name, car.id)} className="brand-stage__name">
                {car.name}
              </Link>
              <span className="brand-stage__price">{car.price}</span>
            </figcaption>
          </figure>

          <div className="brand-stage__foot">
            {active.cars.length > 1 && (
              <div className="brand-stage__dots" role="group" aria-label={`${active.brand} photos`}>
                {active.cars.map((c, i) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`brand-stage__dot${i === index ? " is-active" : ""}`}
                    aria-label={`Show ${c.name}`}
                    aria-current={i === index ? "true" : undefined}
                    onClick={() => setPhotoIndex((prev) => ({ ...prev, [active.brand]: i }))}
                  />
                ))}
              </div>
            )}
            <Link
              href={`/marketplace?make=${encodeURIComponent(active.brand)}`}
              className="brand-stage__seeall"
            >
              See all {active.cars.length} {active.brand}
              {active.cars.length === 1 ? "" : "s"}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
