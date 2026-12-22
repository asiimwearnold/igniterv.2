"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { CarRecord, EquipmentRecord } from "@/lib/types";
import { equipmentCategoryLabels } from "@/lib/types";
import { formatRate } from "@/lib/pricing";
import { listingHref } from "@/lib/slug";
import { equipmentFitment, formatImportDate } from "@/lib/equipment";
import { fetchJsonCached } from "@/lib/client-cache";
import { useCompare } from "@/context/CompareContext";
import { useIsPhone } from "@/hooks/useIsPhone";
import ActionBar from "./shell/ActionBar";

type CompareListing = {
  id: string;
  name: string;
  kind: "car" | "equipment";
  imageUrl: string;
  href: string;
  price: string;
  priceValue: number;
  dailyRate?: number;
  condition: string;
  categoryLabel: string;
  specs: string[];
  inspectionScore?: number;
  available: boolean;
  subtitle: string;
  fitment?: string;
  importDate?: string;
};

const CAR_LABELS: Record<string, string> = {
  suv: "SUV",
  sedan: "Sedan",
  truck: "Truck",
};

export default function CompareView() {
  const searchParams = useSearchParams();
  const isPhone = useIsPhone();
  const {
    items: savedItems,
    ready: savedReady,
    remove: removeSaved,
    clear: clearSaved,
  } = useCompare();
  const urlIds = useMemo(
    () => [
      ...new Set(
        (searchParams.get("ids") || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    ],
    [searchParams],
  );
  // Columns the user dismissed on this page (kept in sync with the saved list).
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  // The URL wins for shareable links; otherwise fall back to the saved compare
  // list so visiting /compare directly still shows the shortlist.
  const ids = useMemo(() => {
    const source =
      urlIds.length > 0 ? urlIds : savedItems.map((item) => item.id);
    return source.filter((id) => !hiddenIds.includes(id));
  }, [urlIds, savedItems, hiddenIds]);

  const [cars, setCars] = useState<CarRecord[]>([]);
  const [equipment, setEquipment] = useState<EquipmentRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchJsonCached<CarRecord[]>("/api/cars", 120000).catch(() => []),
      fetchJsonCached<EquipmentRecord[]>("/api/equipment", 120000).catch(() => []),
    ])
      .then(([carData, eqData]) => {
        if (!active) return;
        setCars(Array.isArray(carData) ? carData : []);
        setEquipment(Array.isArray(eqData) ? eqData : []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const items = useMemo<CompareListing[]>(() => {
    const map = new Map<string, CompareListing>();
    for (const car of cars) {
      map.set(car.id, {
        id: car.id,
        name: car.name,
        kind: "car",
        imageUrl: car.imageUrl,
        href: listingHref(car.name, car.id),
        price: car.price,
        priceValue: car.priceValue,
        dailyRate: car.dailyRate,
        condition: car.condition === "new" ? "New" : "Used",
        categoryLabel: CAR_LABELS[car.category] ?? car.category,
        specs: car.specs,
        inspectionScore: car.inspection?.score,
        available: car.available !== false,
        subtitle: car.subtitle,
      });
    }
    for (const item of equipment) {
      map.set(item.id, {
        id: item.id,
        name: item.name,
        kind: "equipment",
        imageUrl: item.imageUrl,
        href: listingHref(item.name, item.id),
        price: item.price,
        priceValue: item.priceValue,
        condition: item.condition === "new" ? "New" : "Used",
        categoryLabel: equipmentCategoryLabels[item.category] ?? item.category,
        specs: item.specs,
        available: item.available !== false,
        subtitle: item.subtitle,
        fitment: equipmentFitment(item),
        importDate: formatImportDate(item.importDate),
      });
    }
    return ids.map((id) => map.get(id)).filter((v): v is CompareListing => Boolean(v));
  }, [cars, equipment, ids]);

  function removeItem(id: string) {
    setHiddenIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    removeSaved(id);
    const remaining = ids.filter((x) => x !== id);
    const qs = remaining.length
      ? `?ids=${remaining.map(encodeURIComponent).join(",")}`
      : "";
    window.history.replaceState(null, "", `/compare${qs}`);
  }

  function clearAll() {
    setHiddenIds((prev) => [...new Set([...prev, ...ids])]);
    clearSaved();
    window.history.replaceState(null, "", "/compare");
  }

  if (loading || (!savedReady && urlIds.length === 0)) {
    return <p className="mp-empty">Loading comparison…</p>;
  }

  if (items.length < 2) {
    const oneSaved = items.length === 1;
    return (
      <div className="mp-empty">
        <p>
          {oneSaved
            ? `You have 1 listing selected (${items[0].name}). Add one more to compare side by side.`
            : "Pick at least two listings to compare. Use the compare button on any listing card."}
        </p>
        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", justifyContent: "center" }}>
          <Link href="/marketplace" className="btn-outline">
            Browse marketplace
          </Link>
          {oneSaved && (
            <Link href="/equipment" className="btn-outline">
              Browse parts
            </Link>
          )}
        </div>
      </div>
    );
  }

  const rows: { label: string; render: (item: CompareListing) => React.ReactNode }[] = [
    { label: "Type", render: (i) => i.categoryLabel },
    { label: "Condition", render: (i) => i.condition },
    { label: "Price", render: (i) => <strong className="mp-card__price">{i.price}</strong> },
    {
      label: "Vehicle fit",
      render: (i) => i.fitment || "—",
    },
    {
      label: "Imported",
      render: (i) => i.importDate || "—",
    },
    {
      label: "Daily rate",
      render: (i) => (i.dailyRate ? formatRate(i.dailyRate) : "—"),
    },
    {
      label: "Inspection",
      render: (i) =>
        typeof i.inspectionScore === "number" ? `${i.inspectionScore}/100` : "—",
    },
    { label: "Availability", render: (i) => (i.available ? "Available" : "Sold / unavailable") },
    { label: "Specs", render: (i) => i.specs.join(", ") },
    { label: "Details", render: (i) => i.subtitle },
  ];

  // Phone: one stackable card per listing with the same comparison rows (the
  // wide table needs horizontal scrolling). Side-by-side stays on desktop.
  if (isPhone) {
    return (
      <div className="compare-phone">
        <div className="compare-head">
          <span>
            Comparing <strong>{items.length}</strong> of 4 listings
          </span>
          <div className="compare-head__actions">
            <button type="button" className="compare-bar__clear" onClick={clearAll}>
              Clear all
            </button>
          </div>
        </div>
        {items.map((item) => (
          <article key={item.id} className="compare-phone-card">
            <div className="compare-phone-card__head">
              <Link href={item.href} className="compare-phone-card__img">
                <Image src={item.imageUrl} alt={item.name} fill sizes="84px" />
              </Link>
              <div className="compare-phone-card__title">
                <Link href={item.href} className="compare-phone-card__name">
                  {item.name}
                </Link>
                <strong className="mp-card__price">{item.price}</strong>
              </div>
              <button
                type="button"
                className="compare-remove compare-phone-card__remove"
                aria-label={`Remove ${item.name} from compare`}
                onClick={() => removeItem(item.id)}
              >
                ✕
              </button>
            </div>
            <dl className="compare-phone-card__rows">
              {rows.map((row) => (
                <div key={row.label} className="compare-phone-card__row">
                  <dt>{row.label}</dt>
                  <dd>{row.render(item)}</dd>
                </div>
              ))}
            </dl>
            <Link href={item.href} className="btn-outline compare-phone-card__cta">
              View details
            </Link>
          </article>
        ))}
        <ActionBar label="Compare actions">
          <Link href="/marketplace" className="btn-primary">
            + Add more listings
          </Link>
        </ActionBar>
      </div>
    );
  }

  return (
    <>
      <div className="compare-head">
        <span>
          Comparing <strong>{items.length}</strong> of 4 listings
        </span>
        <div className="compare-head__actions">
          <Link href="/marketplace" className="btn-outline compare-add">
            + Add more listings
          </Link>
          <button type="button" className="compare-bar__clear" onClick={clearAll}>
            Clear all
          </button>
        </div>
      </div>
      <div className="compare-scroll">
        <table className="compare-table">
          <thead>
            <tr>
              <th scope="col">Compare</th>
              {items.map((item) => (
                <th key={item.id} scope="col">
                  <button
                    type="button"
                    className="compare-remove"
                    aria-label={`Remove ${item.name} from compare`}
                    title="Remove from compare"
                    onClick={() => removeItem(item.id)}
                  >
                    ✕
                  </button>
                  <Link href={item.href} className="compare-card">
                    <span className="compare-card__img">
                      <Image src={item.imageUrl} alt={item.name} fill sizes="220px" />
                    </span>
                    <span className="compare-card__name">{item.name}</span>
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              {items.map((item) => (
                <td key={item.id}>{row.render(item)}</td>
              ))}
            </tr>
          ))}
          <tr>
            <th scope="row">Action</th>
            {items.map((item) => (
              <td key={item.id}>
                <Link href={item.href} className="btn-primary compare-cta">
                  View details
                </Link>
              </td>
            ))}
          </tr>
        </tbody>
        </table>
      </div>
    </>
  );
}
