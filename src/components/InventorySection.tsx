"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { CarRecord } from "@/lib/types";
import CarModal from "./CarModal";
import FadeIn from "./FadeIn";

type SortKey = "featured" | "price-asc" | "price-desc" | "newest";
type ConditionFilter = "all" | "new" | "used";
type CategoryFilter = "all" | "suv" | "sedan" | "truck";

interface SearchState {
  q: string;
  type: CategoryFilter;
  budget: string;
}

function applyFilters(
  cars: CarRecord[],
  search: SearchState,
  condition: ConditionFilter,
  sort: SortKey,
): CarRecord[] {
  let result = [...cars];

  // text search
  if (search.q) {
    const q = search.q.toLowerCase();
    result = result.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.specs.some((s) => s.toLowerCase().includes(q)),
    );
  }

  // category
  if (search.type !== "all") {
    result = result.filter((c) => c.category === search.type);
  }

  // budget
  if (search.budget !== "all") {
    const max = Number(search.budget) * 1_000_000;
    result = result.filter((c) => c.priceValue <= max);
  }

  // condition
  if (condition !== "all") {
    result = result.filter((c) => c.condition === condition);
  }

  // sort
  if (sort === "price-asc") result.sort((a, b) => a.priceValue - b.priceValue);
  else if (sort === "price-desc") result.sort((a, b) => b.priceValue - a.priceValue);
  else if (sort === "newest") result.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  else result.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));

  return result;
}

export default function InventorySection({
  initialCars,
}: {
  /** Server-rendered cars so the grid paints immediately (no loading flash). */
  initialCars?: CarRecord[];
}) {
  const [cars, setCars] = useState<CarRecord[]>(initialCars ?? []);
  const [loading, setLoading] = useState(!initialCars);
  const [selected, setSelected] = useState<CarRecord | null>(null);
  const [search, setSearch] = useState<SearchState>({ q: "", type: "all", budget: "all" });
  const [condition, setCondition] = useState<ConditionFilter>("all");
  const [sort, setSort] = useState<SortKey>("featured");
  const [showAll, setShowAll] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const PAGE_SIZE = 9;

  useEffect(() => {
    if (initialCars) return;
    fetch("/api/cars")
      .then((r) => r.json())
      .then((data) => { setCars(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [initialCars]);

  // Helper: update history and broadcast search state
  function emitSearchState(s: SearchState) {
    const params = new URLSearchParams();
    if (s.q) params.set("q", s.q);
    if (s.type !== "all") params.set("type", s.type);
    if (s.budget !== "all") params.set("budget", s.budget);
    window.history.replaceState(null, "", params.toString() ? `/?${params}` : "/");
    window.dispatchEvent(new CustomEvent("igniterv:search", { detail: s }));
  }

  // Listen for search events from HomeHero
  useEffect(() => {
    function onSearch(e: Event) {
      const { q, type, budget } = (e as CustomEvent<SearchState>).detail;
      setSearch({ q, type: type as CategoryFilter, budget });
      setShowAll(false);
      if (searchRef.current) searchRef.current.value = q;
    }
    window.addEventListener("igniterv:search", onSearch);
    return () => window.removeEventListener("igniterv:search", onSearch);
  }, []);

  // Read URL params on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("q") || "";
    const type = (params.get("type") || "all") as CategoryFilter;
    const budget = params.get("budget") || "all";
    if (q || type !== "all" || budget !== "all") {
      Promise.resolve().then(() => {
        setSearch({ q, type, budget });
        if (searchRef.current) searchRef.current.value = q;
      });
    }
  }, []);

  const filtered = applyFilters(cars, search, condition, sort);
  const visible = showAll ? filtered : filtered.slice(0, PAGE_SIZE);
  const remaining = filtered.length - PAGE_SIZE;

  function clearFilters() {
    const cleared = { q: "", type: "all", budget: "all" } as SearchState;
    setSearch(cleared);
    setCondition("all");
    setSort("featured");
    setShowAll(false);
    if (searchRef.current) searchRef.current.value = "";
    emitSearchState(cleared);
  }

  const hasActiveFilters =
    search.q || search.type !== "all" || search.budget !== "all" || condition !== "all";

  return (
    <>
      <section className="inventory-section" id="inventory">
        {/* ── Section heading ── */}
          <div className="inventory-heading">
          <h2>Our Inventory</h2>
          {!loading && (
            <span className="inventory-count" role="status" aria-live="polite">
              {filtered.length} vehicle{filtered.length !== 1 ? "s" : ""}
            </span>
          )}
        </div>

        {/* ── Toolbar ── */}
          <div className="inventory-toolbar">
          <div className="inventory-toolbar__left">
            <button
              type="button"
              className="inv-filter-toggle"
              aria-expanded={showFilters}
              aria-controls="inventory-filters-drawer"
              onClick={() => setShowFilters(true)}
            >
              Filters
            </button>
            <div className="inventory-search-wrap">
              <input
                ref={searchRef}
                type="text"
                className="inventory-search"
                placeholder="Search make, model…"
                aria-label="Search vehicles"
                onChange={(e) => {
                  const q = String(e.currentTarget.value || "");
                  setSearch((s) => {
                    const next = { ...s, q };
                    emitSearchState(next);
                    return next;
                  });
                  setShowAll(false);
                }}
              />
            </div>

            {/* Condition + category combined row */}
            <div className="inventory-pills">
              {(["all", "new", "used"] as ConditionFilter[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`inv-pill${condition === c ? " active" : ""}`}
                  onClick={() => { setCondition(c); setShowAll(false); }}
                >
                  {c === "all" ? "All" : c === "new" ? "New" : "Used"}
                </button>
              ))}
            </div>

            <div className="inventory-pills">
              {(["all", "suv", "sedan", "truck"] as CategoryFilter[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`inv-pill${search.type === t ? " active" : ""}`}
                  onClick={() => { setSearch((s) => { const next = { ...s, type: t }; emitSearchState(next); return next; }); setShowAll(false); }}
                >
                  {t === "all" ? "All Types" : t === "suv" ? "SUV" : t === "sedan" ? "Sedan" : "Truck"}
                </button>
              ))}
            </div>

            {hasActiveFilters && (
              <button type="button" className="inv-clear-btn" onClick={clearFilters}>
                ✕ Clear filters
              </button>
            )}
          </div>

          <div className="inventory-toolbar__right">
            <select
              className="inventory-select"
              value={search.budget}
              aria-label="Filter by budget"
              onChange={(e) => { const v = e.currentTarget.value; setSearch((s) => { const next = { ...s, budget: v }; emitSearchState(next); return next; }); setShowAll(false); }}
            >
              <option value="all">Any budget</option>
              <option value="30">Under UGX 30M</option>
              <option value="60">Under UGX 60M</option>
              <option value="100">Under UGX 100M</option>
            </select>
          </div>
        </div>

        {/* Mobile filter drawer */}
        {showFilters && (
          <div className="inventory-filters-drawer" id="inventory-filters-drawer" role="dialog" aria-modal="true">
            <div className="inventory-filters-drawer__panel">
              <div className="inventory-filters-drawer__header">
                <strong>Filters</strong>
                <button type="button" className="inv-filter-close" onClick={() => setShowFilters(false)} aria-label="Close filters">✕</button>
              </div>

              <div className="inventory-filters-drawer__body">
                <div className="inventory-pills">
                  {(["all", "new", "used"] as ConditionFilter[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`inv-pill${condition === c ? " active" : ""}`}
                      onClick={() => { setCondition(c); setShowAll(false); }}
                    >
                      {c === "all" ? "All" : c === "new" ? "New" : "Used"}
                    </button>
                  ))}
                </div>

                <div className="inventory-pills" style={{ marginTop: '0.6rem' }}>
                  {(["all", "suv", "sedan", "truck"] as CategoryFilter[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={`inv-pill${search.type === t ? " active" : ""}`}
                      onClick={() => { setSearch((s) => { const next = { ...s, type: t }; emitSearchState(next); return next; }); setShowAll(false); }}
                    >
                      {t === "all" ? "All Types" : t === "suv" ? "SUV" : t === "sedan" ? "Sedan" : "Truck"}
                    </button>
                  ))}
                </div>

                <div style={{ marginTop: '0.75rem' }}>
                  <label style={{ display: 'block', marginBottom: '6px', color: 'var(--mid)', fontSize: '0.85rem' }}>Sort by</label>
                  <select
                    className="inventory-select"
                    value={sort}
                    aria-label="Sort vehicles"
                    onChange={(e) => { setSort(e.target.value as SortKey); }}
                  >
                    <option value="featured">Featured first</option>
                    <option value="price-asc">Price: low → high</option>
                    <option value="price-desc">Price: high → low</option>
                    <option value="newest">Newest first</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="inventory-filters-drawer__backdrop" onClick={() => setShowFilters(false)} aria-hidden />
          </div>
        )}

        {/* ── Grid ── */}
        {loading ? (
          <div className="inventory-loading">
            <div className="inventory-skeleton-grid">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="skeleton-card" />
              ))}
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="cars-empty">
            <p>No vehicles match your search.</p>
            <button type="button" className="btn-outline" onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <div className="cars-grid inventory-grid">
              {visible.map((car, i) => (
                <FadeIn key={car.id} delay={Math.min(i, 5) * 50}>
                  <InventoryCard car={car} onClick={() => setSelected(car)} />
                </FadeIn>
              ))}
            </div>

            {!showAll && remaining > 0 && (
              <div className="cars-show-more">
                <button type="button" className="btn-outline" onClick={() => setShowAll(true)}>
                  Show {remaining} more vehicle{remaining !== 1 ? "s" : ""} ↓
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {selected && <CarModal car={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

function InventoryCard({ car, onClick }: { car: CarRecord; onClick: () => void }) {
  return (
    <article
      className="car-card car-card--premium car-card--clickable"
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`View details for ${car.name} — ${car.price}`}
    >
      <div className="car-img car-img--photo">
        <Image
          src={car.imageUrl}
          alt={`${car.name} — ${car.subtitle}`}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 340px"
          className="car-img__photo"
        />
        <div className={`car-badge${car.condition === "used" ? " used" : ""}`}>
          {car.condition === "new" ? "New" : "Used"}
        </div>
        {car.available === false && (
          <div className="car-badge car-badge--sold-overlay">Sold</div>
        )}
        <div className="car-card__media-hints">
          {(car.images?.length ?? 0) > 1 && (
            <span className="car-card__media-hint">
              🖼 {car.images!.length}
            </span>
          )}
          {car.videoUrl && (
            <span className="car-card__media-hint car-card__media-hint--video">
              ▶ Video
            </span>
          )}
        </div>
        <div className="car-card__hover-overlay" aria-hidden>
          <span>View Details</span>
        </div>
      </div>

      <div className="car-info">
        <div className="car-info__top">
          <div className="car-name">{car.name}</div>
          <div className="car-price">{car.price}</div>
        </div>
        <div className="car-sub">{car.subtitle}</div>
        {car.mileage && <div className="car-mileage">{car.mileage}</div>}
        <div className="car-specs">
          {car.specs.slice(0, 4).map((s) => (
            <span key={s} className="car-spec-pill">{s}</span>
          ))}
        </div>
        <div className="car-actions">
          <button
            type="button"
            className="btn-primary car-action-primary"
            aria-haspopup="dialog"
            onClick={(e) => { e.stopPropagation(); onClick(); }}
          >
            Inquire Now
          </button>
          <button
            type="button"
            className="car-inquire-btn"
            aria-haspopup="dialog"
            onClick={(e) => { e.stopPropagation(); onClick(); }}
          >
            Test Drive
          </button>
        </div>
      </div>
    </article>
  );
}
