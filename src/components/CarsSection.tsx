"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import type { CarRecord } from "@/lib/types";
import FadeIn from "./FadeIn";
import CarModal from "./CarModal";

type CarCategory = "all" | "suv" | "sedan" | "truck" | "budget";

const INITIAL_VISIBLE = 6;

const carFilters: { label: string; value: CarCategory }[] = [
  { label: "All", value: "all" },
  { label: "SUVs", value: "suv" },
  { label: "Sedans", value: "sedan" },
  { label: "Trucks", value: "truck" },
  { label: "Under UGX 30M", value: "budget" },
];

function filterCars(cars: CarRecord[], category: CarCategory) {
  if (category === "all") return cars;
  if (category === "budget") return cars.filter((c) => c.priceValue < 30_000_000);
  return cars.filter((c) => c.category === category);
}

export default function CarsSection() {
  const [cars, setCars] = useState<CarRecord[]>([]);
  const [activeFilter, setActiveFilter] = useState<CarCategory>("all");
  const [showAll, setShowAll] = useState(false);
  const [selectedCar, setSelectedCar] = useState<CarRecord | null>(null);

  const filtered = filterCars(cars, activeFilter);
  const visible = showAll ? filtered : filtered.slice(0, INITIAL_VISIBLE);
  const hiddenCount = filtered.length - INITIAL_VISIBLE;

  useEffect(() => {
    fetch("/api/cars")
      .then((r) => r.json())
      .then(setCars)
      .catch(() => setCars([]));
  }, []);

  function handleFilterChange(value: CarCategory) {
    setActiveFilter(value);
    setShowAll(false);
  }

  return (
    <>
      <section className="cars-section" id="cars">
        <FadeIn>
          <div className="section-label">Our Inventory</div>
          <div className="cars-section__header">
            <h2 className="section-title">Featured Cars</h2>
            {cars.length > 0 && (
              <span className="cars-count">
                {filtered.length} vehicle{filtered.length !== 1 ? "s" : ""}
              </span>
            )}
          </div>
        </FadeIn>

        <div className="filter-bar">
          {carFilters.map((filter) => (
            <button
              key={filter.value}
              type="button"
              className={`filter-btn${activeFilter === filter.value ? " active" : ""}`}
              onClick={() => handleFilterChange(filter.value)}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="cars-empty">
            <p>No vehicles match this filter right now.</p>
            <button
              type="button"
              className="btn-outline"
              onClick={() => handleFilterChange("all")}
            >
              Show all vehicles
            </button>
          </div>
        ) : (
          <>
            <div className="cars-grid">
              {visible.map((car, i) => (
                <FadeIn key={car.id} delay={i * 60}>
                  <CarCard car={car} onClick={() => setSelectedCar(car)} />
                </FadeIn>
              ))}
            </div>

            {!showAll && hiddenCount > 0 && (
              <div className="cars-show-more">
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => setShowAll(true)}
                >
                  Show {hiddenCount} more vehicle{hiddenCount !== 1 ? "s" : ""} ↓
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Modal — rendered outside the section so it can be full-screen */}
      {selectedCar && (
        <CarModal car={selectedCar} onClose={() => setSelectedCar(null)} />
      )}
    </>
  );
}

/* ── Individual car card ── */
function CarCard({ car, onClick }: { car: CarRecord; onClick: () => void }) {
  const hasMultipleImages = (car.images?.length ?? 0) > 1;
  const hasVideo = Boolean(car.videoUrl);

  return (
    <article
      className="car-card car-card--premium car-card--clickable"
      onClick={onClick}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
      tabIndex={0}
      role="button"
      aria-label={`View details for ${car.name}`}
    >
      <div className="car-img car-img--photo">
        <Image
          src={car.imageUrl}
          alt={car.name}
          fill
          sizes="(max-width: 768px) 100vw, 320px"
          className="car-img__photo"
        />
        <div className={`car-badge${car.condition === "used" ? " used" : ""}`}>
          {car.condition === "new" ? "New" : "Used"}
        </div>
        {car.available === false && (
          <div className="car-badge car-badge--sold-overlay">Sold</div>
        )}
        {/* Media indicators */}
        <div className="car-card__media-hints">
          {hasMultipleImages && (
            <span className="car-card__media-hint" title="Multiple photos">
              🖼 {car.images!.length}
            </span>
          )}
          {hasVideo && (
            <span className="car-card__media-hint car-card__media-hint--video" title="Video available">
              ▶ Video
            </span>
          )}
        </div>
        {/* Hover overlay */}
        <div className="car-card__hover-overlay" aria-hidden>
          <span>View Details</span>
        </div>
      </div>

      <div className="car-info">
        <div className="car-name">{car.name}</div>
        <div className="car-sub">{car.subtitle}</div>
        {car.mileage && (
          <div className="car-mileage">{car.mileage}</div>
        )}
        <div className="car-price">{car.price}</div>
        <div className="car-specs">
          {car.specs.slice(0, 4).map((spec) => (
            <span key={spec}>{spec}</span>
          ))}
        </div>
        <div className="car-actions">
          <button
            type="button"
            className="btn-primary car-action-primary"
            onClick={(e) => { e.stopPropagation(); onClick(); }}
          >
            Inquire Now
          </button>
          <button
            type="button"
            className="car-inquire-btn"
            onClick={(e) => { e.stopPropagation(); onClick(); }}
          >
            Book Test Drive
          </button>
        </div>
      </div>
    </article>
  );
}
