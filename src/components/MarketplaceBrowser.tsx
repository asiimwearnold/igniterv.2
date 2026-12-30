"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  IconAdjustmentsHorizontal,
  IconCheck,
  IconChevronDown,
  IconGitCompare,
  IconHeart,
  IconSearch,
  IconX,
} from "@tabler/icons-react";
import type {
  CarRecord,
  EquipmentRecord,
  ListingMode,
} from "@/lib/types";
import { equipmentCategoryLabels } from "@/lib/types";
import { formatRate } from "@/lib/pricing";
import { listingHref } from "@/lib/slug";
import { carBrand } from "@/lib/brand";
import { equipmentFitment } from "@/lib/equipment";
import { joinMeta, trimSpecs } from "@/lib/card-meta";
import SidebarExplore from "./SidebarExplore";
import {
  evaluateInspection,
  type InspectionGrade,
} from "@/lib/inspection-standard";
import {
  fetchJsonCached,
  fetchJsonCachedOptional,
  invalidateClientCache,
} from "@/lib/client-cache";
import { useCompare } from "@/context/CompareContext";
import { useIsPhone } from "@/hooks/useIsPhone";
import BottomSheet from "./shell/BottomSheet";

type RatingSummary = { average: number; count: number };

export type MarketplaceView = "all" | "buy" | "rent" | "equipment";

type ListingKind = "car" | "equipment";

type MarketplaceListing = {
  id: string;
  kind: ListingKind;
  name: string;
  subtitle: string;
  price: string;
  priceValue: number;
  dailyRate?: number;
  weeklyRate?: number;
  listingMode: ListingMode;
  forSale: boolean;
  forRent: boolean;
  condition: "new" | "used";
  categoryKey: string;
  categoryLabel: string;
  imageUrl: string;
  specs: string[];
  /** Car make (Toyota, Subaru…), from `carBrand`. Absent on equipment. */
  make?: string;
  mileage?: string;
  featured?: boolean;
  available: boolean;
  inspectionScore?: number;
  inspectionGrade?: InspectionGrade;
  inspectionOk?: boolean;
  // Equipment store fields (parts & accessories)
  fitmentType?: string;
  fitmentMake?: string;
  fitmentModel?: string;
  fitmentLabel?: string;
  yearFrom?: number;
  yearTo?: number;
  importDate?: string;
  brand?: string;
  partNumber?: string;
  stock?: number;
  createdAt?: string;
};

type SortKey =
  | "featured"
  | "price-asc"
  | "price-desc"
  | "rate-asc"
  | "import-desc"
  | "rated-desc"
  | "newest";

const SORT_LABELS: Record<SortKey, string> = {
  featured: "Featured first",
  "price-asc": "Price: low → high",
  "price-desc": "Price: high → low",
  "rate-asc": "Daily rate: low → high",
  "import-desc": "Newest imports",
  "rated-desc": "Top rated",
  newest: "Newest first",
};

const DEPARTMENTS: [MarketplaceView, string][] = [
  ["all", "All listings"],
  ["buy", "Buy cars"],
  ["rent", "Rent cars"],
  ["equipment", "Car parts & accessories"],
];

/** Short labels for the phone segmented control (4 equal segments at 360px). */
const DEPARTMENT_SEGS: [MarketplaceView, string][] = [
  ["all", "All"],
  ["buy", "Buy"],
  ["rent", "Rent"],
  ["equipment", "Parts"],
];

type ActiveChip = { id: string; label: string; clear: () => void };

type ImportAge = "all" | "3m" | "6m" | "older";

const CAR_LABELS: Record<string, string> = {
  suv: "SUV",
  sedan: "Sedan",
  truck: "Truck",
  bike: "Bike",
};

const CAR_CHIPS = [
  { key: "suv", label: "SUVs" },
  { key: "sedan", label: "Sedans" },
  { key: "truck", label: "Trucks" },
  { key: "bike", label: "Bikes" },
];

const EQUIPMENT_CHIPS = Object.entries(equipmentCategoryLabels).map(
  ([key, label]) => ({ key, label }),
);

const BUDGET_BANDS = [
  { key: "under-1m", label: "Under UGX 1M", min: 0, max: 1_000_000 },
  { key: "1m-30m", label: "UGX 1M – 30M", min: 1_000_000, max: 30_000_000 },
  { key: "30m-60m", label: "UGX 30M – 60M", min: 30_000_000, max: 60_000_000 },
  { key: "60m-100m", label: "UGX 60M – 100M", min: 60_000_000, max: 100_000_000 },
  { key: "100m-plus", label: "UGX 100M +", min: 100_000_000, max: Infinity },
] as const;

/** Equipment prices sit in a lower range: dedicated bands for /equipment. */
const EQUIPMENT_BUDGET_BANDS = [
  { key: "eq-under-100k", label: "Under UGX 100K", min: 0, max: 100_000 },
  { key: "eq-100k-300k", label: "UGX 100K – 300K", min: 100_000, max: 300_000 },
  { key: "eq-300k-600k", label: "UGX 300K – 600K", min: 300_000, max: 600_000 },
  { key: "eq-600k-1m", label: "UGX 600K – 1M", min: 600_000, max: 1_000_000 },
  { key: "eq-1m-plus", label: "UGX 1M +", min: 1_000_000, max: Infinity },
] as const;

const ALL_BUDGET_BANDS = [...BUDGET_BANDS, ...EQUIPMENT_BUDGET_BANDS] as const;

/** Older share links used a single "under X million" cap instead of bands. */
const LEGACY_BUDGET_MAP: Record<string, string[]> = {
  "1": ["under-1m"],
  "30": ["under-1m", "1m-30m"],
  "60": ["under-1m", "1m-30m", "30m-60m"],
  "100": ["under-1m", "1m-30m", "30m-60m", "60m-100m"],
};

function isRentable(mode: ListingMode, rate?: number) {
  return (mode === "rent" || mode === "sale_and_rent") && Boolean(rate && rate > 0);
}

function toListing(car: CarRecord): MarketplaceListing {
  const mode: ListingMode = car.listingMode ?? "sale";
  const inspectionEval = car.inspection ? evaluateInspection(car.inspection) : null;
  return {
    id: car.id,
    kind: "car",
    name: car.name,
    subtitle: car.subtitle,
    price: car.price,
    priceValue: car.priceValue,
    dailyRate: car.dailyRate,
    weeklyRate: car.weeklyRate,
    listingMode: mode,
    forSale: mode === "sale" || mode === "sale_and_rent",
    forRent: isRentable(mode, car.dailyRate),
    condition: car.condition,
    categoryKey: car.category,
    categoryLabel: CAR_LABELS[car.category] ?? car.category,
    imageUrl: car.imageUrl,
    specs: car.specs,
    make: carBrand(car),
    mileage: car.mileage,
    featured: car.featured,
    available: car.available !== false,
    createdAt: car.createdAt,
    inspectionScore: inspectionEval?.score,
    inspectionGrade: inspectionEval?.grade,
    inspectionOk: inspectionEval?.ok,
  };
}

/** Equipment is a parts store: always for sale, never rented. */
function toEquipmentListing(item: EquipmentRecord): MarketplaceListing {
  return {
    id: item.id,
    kind: "equipment",
    name: item.name,
    subtitle: item.subtitle,
    price: item.price,
    priceValue: item.priceValue,
    listingMode: "sale",
    forSale: true,
    forRent: false,
    condition: item.condition,
    categoryKey: item.category,
    categoryLabel: equipmentCategoryLabels[item.category] ?? item.category,
    imageUrl: item.imageUrl,
    specs: item.specs,
    featured: item.featured,
    available: item.available !== false,
    fitmentType: item.vehicleType,
    fitmentMake: item.vehicleMake,
    fitmentModel: item.vehicleModel,
    fitmentLabel: equipmentFitment(item),
    yearFrom: item.yearFrom,
    yearTo: item.yearTo,
    importDate: item.importDate,
    brand: item.brand,
    partNumber: item.partNumber,
    stock: item.stock,
    createdAt: item.createdAt,
  };
}

const EQUIPMENT_YEAR_BANDS = [
  { key: "y2020", label: "Fits 2020+", min: 2020, max: 2030 },
  { key: "y2015", label: "Fits 2015 – 2019", min: 2015, max: 2019 },
  { key: "y2010", label: "Fits 2010 – 2014", min: 2010, max: 2014 },
  { key: "yolder", label: "Fits pre-2010", min: 1980, max: 2009 },
] as const;

const IMPORT_AGE_OPTIONS: { key: ImportAge; label: string }[] = [
  { key: "all", label: "Any time" },
  { key: "3m", label: "Last 3 months" },
  { key: "6m", label: "3–6 months ago" },
  { key: "older", label: "Over 6 months ago" },
];

function matchesImportAge(importDate: string | undefined, age: ImportAge) {
  if (age === "all") return true;
  if (!importDate) return false;
  const stamp = new Date(importDate).getTime();
  if (Number.isNaN(stamp)) return false;
  const days = (Date.now() - stamp) / 86_400_000;
  if (age === "3m") return days <= 90;
  if (age === "6m") return days > 90 && days <= 180;
  return days > 180;
}

function toggleIn(list: string[], key: string) {
  return list.includes(key) ? list.filter((k) => k !== key) : [...list, key];
}

function matchesSearch(listing: MarketplaceListing, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [
    listing.name,
    listing.subtitle,
    listing.categoryLabel,
    listing.fitmentLabel ?? "",
    listing.fitmentMake ?? "",
    listing.fitmentModel ?? "",
    listing.fitmentType ?? "",
    listing.brand ?? "",
    listing.partNumber ?? "",
    ...listing.specs,
  ].some((text) => text.toLowerCase().includes(q));
}

export default function MarketplaceBrowser({
  initialView = "all",
  locked = false,
  initialSearch = "",
  initialCars,
  initialEquipment,
  department,
  initialCategory,
}: {
  initialView?: MarketplaceView;
  locked?: boolean;
  initialSearch?: string;
  /** Active department key for the sidebar "Explore" links. */
  department?: string;
  /** Preselect a single category (e.g. "bike" on the /bikes page). */
  initialCategory?: string;
  /** Server-rendered listings so the first paint shows cards, not skeletons. */
  initialCars?: CarRecord[];
  initialEquipment?: EquipmentRecord[];
}) {
  const isPhone = useIsPhone();
  const seeded =
    Array.isArray(initialEquipment) &&
    (Array.isArray(initialCars) || initialView === "equipment");
  const [cars, setCars] = useState<CarRecord[]>(initialCars ?? []);
  const [equipment, setEquipment] = useState<EquipmentRecord[]>(
    initialEquipment ?? [],
  );
  const [loading, setLoading] = useState(!seeded);
  const [view, setView] = useState<MarketplaceView>(initialView);
  const [search, setSearch] = useState(initialSearch);
  const [conditions, setConditions] = useState<("new" | "used")[]>([]);
  const [categories, setCategories] = useState<string[]>(
    initialCategory ? [initialCategory] : [],
  );
  /** Car makes (Toyota, Subaru…); the home brand rail links in with ?make=. */
  const [makes, setMakes] = useState<string[]>([]);
  const [rentFilter, setRentFilter] = useState<"all" | "sale" | "rent">("all");
  const [budgets, setBudgets] = useState<string[]>([]);
  const [inspectedOnly, setInspectedOnly] = useState(false);
  // Equipment store facets (vehicle fitment + import batch).
  const [eqTypes, setEqTypes] = useState<string[]>([]);
  const [eqMakes, setEqMakes] = useState<string[]>([]);
  const [eqModels, setEqModels] = useState<string[]>([]);
  const [eqYears, setEqYears] = useState<string[]>([]);
  const [importAge, setImportAge] = useState<ImportAge>("all");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sort, setSort] = useState<SortKey>("featured");
  const [summaries, setSummaries] = useState<Record<string, RatingSummary>>({});
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [saveMsg, setSaveMsg] = useState("");
  const [savingSearch, setSavingSearch] = useState(false);
  const [urlReady, setUrlReady] = useState(false);
  /** Phones: "View all" on the shelves switches to the 2-up results grid. */
  const [gridView, setGridView] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      initialCars
        ? Promise.resolve(initialCars)
        : fetchJsonCached<CarRecord[]>("/api/cars", 120000).catch(() => []),
      initialEquipment
        ? Promise.resolve(initialEquipment)
        : fetchJsonCached<EquipmentRecord[]>("/api/equipment", 120000).catch(() => []),
      fetchJsonCachedOptional<Record<string, RatingSummary>>(
        "/api/reviews/summary",
        {},
        60000,
      ),
      fetchJsonCachedOptional<{ customer: { id: string } | null }>(
        "/api/auth/customer/me",
        { customer: null },
        3000,
      ).then((me) =>
        me.customer
          ? fetchJsonCachedOptional<{ listingId: string }[]>(
              "/api/account/saved-listings",
              [],
              30000,
            )
          : [],
      ),
    ])
      .then(([carData, equipmentData, summaryData, savedData]) => {
        if (!active) return;
        setCars(Array.isArray(carData) ? carData : []);
        setEquipment(Array.isArray(equipmentData) ? equipmentData : []);
        setSummaries(
          (summaryData && typeof summaryData === "object"
            ? summaryData
            : {}) as Record<string, RatingSummary>,
        );
        if (Array.isArray(savedData)) {
          setSavedIds(savedData.map((s) => s.listingId));
        }
      })
      .catch(() => {
        if (!active) return;
        setCars([]);
        setEquipment([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialCars, initialEquipment]);

  // Restore filters from the URL (shareable + saved searches). Runs on the
  // client so the marketplace page itself can stay fully static.
  useEffect(() => {
    Promise.resolve().then(() => {
      const params = new URLSearchParams(window.location.search);
      const q = params.get("q");
      const kind = params.get("kind");
      const mode = params.get("mode");
      const cat = params.get("cat");
      const make = params.get("make");
      const cond = params.get("cond");
      const rent = params.get("rent");
      const bud = params.get("budget");
      const sortParam = params.get("sort");
      const eqType = params.get("eqtype");
      const eqMake = params.get("eqmake");
      const eqModel = params.get("eqmodel");
      const eqYear = params.get("eqyear");
      const importAgeParam = params.get("importage");
      if (q) setSearch(q);
      if (!locked) {
        if (kind === "equipment") setView("equipment");
        else if (mode === "rent" || mode === "buy") setView(mode);
      }
      if (cat) setCategories(cat.split(",").filter(Boolean));
      if (make) setMakes(make.split(",").filter(Boolean));
      if (cond) {
        const list = cond
          .split(",")
          .filter((c) => c === "new" || c === "used") as ("new" | "used")[];
        if (list.length) setConditions(list);
      }
      if (rent === "sale" || rent === "rent") setRentFilter(rent);
      if (bud) {
        const expanded = bud
          .split(",")
          .flatMap((b) => LEGACY_BUDGET_MAP[b] ?? [b])
          .filter((b) => ALL_BUDGET_BANDS.some((band) => band.key === b));
        if (expanded.length) setBudgets([...new Set(expanded)]);
      }
      if (params.get("inspected") === "1") setInspectedOnly(true);
      if (eqType) setEqTypes(eqType.split(",").filter(Boolean));
      if (eqMake) setEqMakes(eqMake.split(",").filter(Boolean));
      if (eqModel) setEqModels(eqModel.split(",").filter(Boolean));
      if (eqYear) setEqYears(eqYear.split(",").filter(Boolean));
      if (importAgeParam === "3m" || importAgeParam === "6m" || importAgeParam === "older") {
        setImportAge(importAgeParam);
      }
      if (
        sortParam === "price-asc" ||
        sortParam === "price-desc" ||
        sortParam === "rate-asc" ||
        sortParam === "import-desc" ||
        sortParam === "rated-desc" ||
        sortParam === "newest" ||
        sortParam === "featured"
      ) {
        setSort(sortParam);
      }
      setUrlReady(true);
    });
  }, [locked]);

  // Keep the URL shareable and saveable as filters change.
  useEffect(() => {
    if (!urlReady || typeof window === "undefined") return;
    const path = window.location.pathname;
    if (!path.startsWith("/marketplace") && !path.startsWith("/rent") && !path.startsWith("/equipment") && !path.startsWith("/bikes")) {
      return;
    }
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    if (!locked && view !== "all") {
      if (view === "equipment") params.set("kind", "equipment");
      else params.set("mode", view);
    }
    if (categories.length > 0) params.set("cat", categories.join(","));
    if (makes.length > 0) params.set("make", makes.join(","));
    if (conditions.length > 0) params.set("cond", conditions.join(","));
    if ((view === "equipment" || view === "all") && rentFilter !== "all") {
      params.set("rent", rentFilter);
    }
    if (budgets.length > 0 && view !== "rent") params.set("budget", budgets.join(","));
    if (inspectedOnly) params.set("inspected", "1");
    if (eqTypes.length > 0) params.set("eqtype", eqTypes.join(","));
    if (eqMakes.length > 0) params.set("eqmake", eqMakes.join(","));
    if (eqModels.length > 0) params.set("eqmodel", eqModels.join(","));
    if (eqYears.length > 0) params.set("eqyear", eqYears.join(","));
    if (importAge !== "all") params.set("importage", importAge);
    if (sort !== "featured") params.set("sort", sort);
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `${path}?${qs}` : path);
  }, [
    urlReady,
    locked,
    view,
    search,
    conditions,
    categories,
    makes,
    rentFilter,
    budgets,
    inspectedOnly,
    eqTypes,
    eqMakes,
    eqModels,
    eqYears,
    importAge,
    sort,
  ]);

  function loginRedirect() {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.assign(`/login?next=${next}`);
  }

  async function toggleSaved(listing: MarketplaceListing) {
    const saved = savedIds.includes(listing.id);
    if (!saved) {
      const res = await fetch("/api/account/saved-listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId: listing.id, kind: listing.kind }),
      });
      if (res.status === 401) {
        loginRedirect();
        return;
      }
      if (res.ok) {
        invalidateClientCache("/api/account/saved-listings");
        setSavedIds((prev) => [...prev, listing.id]);
      }
    } else {
      const res = await fetch(
        `/api/account/saved-listings?listingId=${encodeURIComponent(listing.id)}`,
        { method: "DELETE" },
      );
      if (res.ok) {
        invalidateClientCache("/api/account/saved-listings");
        setSavedIds((prev) => prev.filter((id) => id !== listing.id));
      }
    }
  }

  async function saveSearch() {
    setSaveMsg("");
    const dept = locked ? view : view;
    const labelParts = [
      dept === "buy" ? "Buy cars" : dept === "rent" ? "Rent cars" : dept === "equipment" ? "Equipment" : "All listings",
      categories.join("/"),
      eqMakes.join("/"),
      eqModels.join("/"),
      conditions.join("/"),
      importAge !== "all" ? "Recent imports" : "",
      inspectedOnly ? "Inspected" : "",
      search.trim(),
    ].filter(Boolean);
    const filters: Record<string, string> = {};
    if (categories.length) filters.category = categories.join(",");
    if (conditions.length) filters.condition = conditions.join(",");
    if ((view === "equipment" || view === "all") && rentFilter !== "all") {
      filters.rent = rentFilter;
    }
    if (budgets.length) filters.budget = budgets.join(",");
    if (eqTypes.length) filters.vehicleType = eqTypes.join(",");
    if (eqMakes.length) filters.vehicleMake = eqMakes.join(",");
    if (eqModels.length) filters.vehicleModel = eqModels.join(",");
    if (eqYears.length) filters.yearBand = eqYears.join(",");
    if (importAge !== "all") filters.importAge = importAge;
    if (inspectedOnly) filters.inspected = "1";
    setSavingSearch(true);
    const res = await fetch("/api/account/saved-searches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: labelParts.join(" · ") || "All listings",
        query: search.trim(),
        filters,
        href: `${window.location.pathname}${window.location.search}`,
      }),
    });
    setSavingSearch(false);
    if (res.status === 401) {
      loginRedirect();
      return;
    }
    setSaveMsg(res.ok ? "Search saved to your account." : "Could not save this search.");
  }

  const listings = useMemo(
    () => [...cars.map(toListing), ...equipment.map(toEquipmentListing)],
    [cars, equipment],
  );

  const counts = useMemo(
    () => ({
      all: listings.length,
      buy: listings.filter((l) => l.kind === "car" && l.forSale).length,
      rent: listings.filter((l) => l.kind === "car" && l.forRent).length,
      equipment: listings.filter((l) => l.kind === "equipment").length,
    }),
    [listings],
  );

  function switchView(next: MarketplaceView) {
    setView(next);
    setCategories([]);
    setMakes([]);
    setConditions([]);
    setBudgets([]);
    setInspectedOnly(false);
    setRentFilter("all");
    setEqTypes([]);
    setEqMakes([]);
    setEqModels([]);
    setEqYears([]);
    setImportAge("all");
    setSort("featured");
    setGridView(false);
  }

  // Listings in scope for the current department (equipment page = equipment only).
  const scoped = useMemo(() => {
    if (view === "buy") return listings.filter((l) => l.kind === "car" && l.forSale);
    if (view === "rent") return listings.filter((l) => l.kind === "car" && l.forRent);
    if (view === "equipment") return listings.filter((l) => l.kind === "equipment");
    return listings;
  }, [listings, view]);

  // Equipment facets count against the equipment items that match the search
  // but not the facets themselves, so option counts stay stable when picking.
  const eqFacetSource = useMemo(() => {
    if (view !== "equipment") return [] as MarketplaceListing[];
    return scoped.filter((l) => matchesSearch(l, search));
  }, [scoped, view, search]);

  const eqTypeOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of eqFacetSource) {
      if (l.fitmentType) counts.set(l.fitmentType, (counts.get(l.fitmentType) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([key, count]) => ({ key, label: key, count }));
  }, [eqFacetSource]);

  const eqMakeOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of eqFacetSource) {
      if (l.fitmentMake) counts.set(l.fitmentMake, (counts.get(l.fitmentMake) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([key, count]) => ({
        key,
        label: key === "Universal" ? "Universal fit" : key,
        count,
      }));
  }, [eqFacetSource]);

  const eqModelOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of eqFacetSource) {
      if (l.fitmentModel) counts.set(l.fitmentModel, (counts.get(l.fitmentModel) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([key, count]) => ({ key, label: key, count }));
  }, [eqFacetSource]);

  const eqYearOptions = useMemo(
    () =>
      EQUIPMENT_YEAR_BANDS.map((band) => ({
        key: band.key,
        label: band.label,
        count: eqFacetSource.filter(
          (l) =>
            typeof l.yearFrom === "number" &&
            typeof l.yearTo === "number" &&
            l.yearFrom <= band.max &&
            l.yearTo >= band.min,
        ).length,
      })),
    [eqFacetSource],
  );

  const importAgeOptions = useMemo(
    () =>
      IMPORT_AGE_OPTIONS.map((opt) => ({
        ...opt,
        count: eqFacetSource.filter((l) => matchesImportAge(l.importDate, opt.key))
          .length,
      })),
    [eqFacetSource],
  );

  // Everything except the sidebar facets: facets show counts against this set.
  const base = useMemo(() => {
    let result = [...scoped];

    if ((view === "equipment" || view === "all") && rentFilter !== "all") {
      result = result.filter((l) => (rentFilter === "sale" ? l.forSale : l.forRent));
    }

    if (inspectedOnly) {
      result = result.filter((l) => l.kind !== "car" || l.inspectionOk === true);
    }

    result = result.filter((l) => matchesSearch(l, search));

    // Car make: cars by their make, parts by the make they fit, so a brand
    // picked on home narrows both shelves in the "all" view.
    if (makes.length > 0) {
      result = result.filter((l) =>
        l.kind === "car"
          ? Boolean(l.make && makes.includes(l.make))
          : Boolean(l.fitmentMake && makes.includes(l.fitmentMake)),
      );
    }

    if (view === "equipment") {
      if (eqTypes.length > 0) {
        result = result.filter(
          (l) => l.fitmentType && eqTypes.includes(l.fitmentType),
        );
      }
      if (eqMakes.length > 0) {
        result = result.filter(
          (l) => l.fitmentMake && eqMakes.includes(l.fitmentMake),
        );
      }
      if (eqModels.length > 0) {
        result = result.filter(
          (l) => l.fitmentModel && eqModels.includes(l.fitmentModel),
        );
      }
      if (eqYears.length > 0) {
        result = result.filter((l) =>
          EQUIPMENT_YEAR_BANDS.some(
            (band) =>
              eqYears.includes(band.key) &&
              typeof l.yearFrom === "number" &&
              typeof l.yearTo === "number" &&
              l.yearFrom <= band.max &&
              l.yearTo >= band.min,
          ),
        );
      }
      if (importAge !== "all") {
        result = result.filter((l) => matchesImportAge(l.importDate, importAge));
      }
    }

    return result;
  }, [
    scoped,
    view,
    rentFilter,
    inspectedOnly,
    search,
    makes,
    eqTypes,
    eqMakes,
    eqModels,
    eqYears,
    importAge,
  ]);

  const categoryDefs = useMemo(() => {
    if (view === "equipment") return EQUIPMENT_CHIPS;
    if (view === "all") return [...CAR_CHIPS, ...EQUIPMENT_CHIPS];
    return CAR_CHIPS;
  }, [view]);

  const categoryOptions = useMemo(
    () =>
      categoryDefs.map((def) => ({
        ...def,
        count: base.filter((l) => l.categoryKey === def.key).length,
      })),
    [categoryDefs, base],
  );

  const conditionCounts = useMemo(
    () => ({
      new: base.filter((l) => l.condition === "new").length,
      used: base.filter((l) => l.condition === "used").length,
    }),
    [base],
  );

  /** Car makes among the cars that pass the other filters, busiest first. */
  const makeOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of base) {
      if (l.kind === "car" && l.make) counts.set(l.make, (counts.get(l.make) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([key, count]) => ({ key, label: key, count }));
  }, [base]);

  const budgetOptions =
    view === "equipment" ? EQUIPMENT_BUDGET_BANDS : BUDGET_BANDS;

  function toggleCategory(key: string) {
    setCategories((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }

  function toggleCondition(value: "new" | "used") {
    setConditions((prev) =>
      prev.includes(value) ? prev.filter((c) => c !== value) : [...prev, value],
    );
  }

  function toggleBudget(key: string) {
    setBudgets((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }

  function toggleMode(mode: "sale" | "rent") {
    setRentFilter((prev) => {
      if (prev === "all") return mode === "sale" ? "rent" : "sale";
      return "all";
    });
  }

  const filtered = useMemo(() => {
    let result = base;
    if (categories.length > 0) {
      result = result.filter((l) => categories.includes(l.categoryKey));
    }
    if (conditions.length > 0) {
      result = result.filter((l) => conditions.includes(l.condition));
    }
    if (budgets.length > 0 && view !== "rent") {
      const bands = budgets
        .map((key) => ALL_BUDGET_BANDS.find((band) => band.key === key))
        .filter((band): band is (typeof ALL_BUDGET_BANDS)[number] => Boolean(band));
      if (bands.length > 0) {
        result = result.filter((l) =>
          bands.some((band) => l.priceValue >= band.min && l.priceValue < band.max),
        );
      }
    }
    const sorted = [...result];
    if (sort === "price-asc") sorted.sort((a, b) => a.priceValue - b.priceValue);
    else if (sort === "price-desc") sorted.sort((a, b) => b.priceValue - a.priceValue);
    else if (sort === "rate-asc") {
      sorted.sort((a, b) => (a.dailyRate ?? Infinity) - (b.dailyRate ?? Infinity));
    } else if (sort === "import-desc") {
      sorted.sort((a, b) => (b.importDate ?? "").localeCompare(a.importDate ?? ""));
    } else if (sort === "rated-desc") {
      sorted.sort((a, b) => {
        const ra = summaries[`listing:${a.id}`];
        const rb = summaries[`listing:${b.id}`];
        return (rb && rb.count > 0 ? rb.average : -1) - (ra && ra.count > 0 ? ra.average : -1);
      });
    } else if (sort === "newest") {
      sorted.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
    } else {
      sorted.sort(
        (a, b) =>
          (b.featured ? 1 : 0) - (a.featured ? 1 : 0) ||
          (b.available ? 1 : 0) - (a.available ? 1 : 0),
      );
    }
    return sorted;
  }, [base, categories, conditions, budgets, sort, view, summaries]);

  const activeFilterCount =
    categories.length +
    conditions.length +
    budgets.length +
    (inspectedOnly ? 1 : 0) +
    (rentFilter !== "all" ? 1 : 0) +
    eqTypes.length +
    eqMakes.length +
    eqModels.length +
    eqYears.length +
    (importAge !== "all" ? 1 : 0) +
    (search.trim() ? 1 : 0);

  const hasFilters = activeFilterCount > 0;

  const sortOptions: { key: SortKey; label: string }[] = [
    { key: "featured", label: SORT_LABELS.featured },
    { key: "price-asc", label: SORT_LABELS["price-asc"] },
    { key: "price-desc", label: SORT_LABELS["price-desc"] },
    ...(view === "equipment"
      ? [{ key: "import-desc" as SortKey, label: SORT_LABELS["import-desc"] }]
      : [
          { key: "rate-asc" as SortKey, label: SORT_LABELS["rate-asc"] },
          { key: "rated-desc" as SortKey, label: SORT_LABELS["rated-desc"] },
          { key: "newest" as SortKey, label: SORT_LABELS.newest },
        ]),
  ];

  // One removable chip per facet selection (search stays in the field). Drives
  // the phone chip row and the count badge on the filter button.
  const activeChips = useMemo<ActiveChip[]>(() => {
    const chips: ActiveChip[] = [];
    for (const key of categories) {
      const def = categoryDefs.find((c) => c.key === key);
      chips.push({
        id: `cat:${key}`,
        label: def?.label ?? key,
        clear: () => setCategories((prev) => prev.filter((k) => k !== key)),
      });
    }
    for (const key of makes) {
      chips.push({
        id: `make:${key}`,
        label: `Make: ${key}`,
        clear: () => setMakes((prev) => prev.filter((k) => k !== key)),
      });
    }
    for (const c of conditions) {
      chips.push({
        id: `cond:${c}`,
        label: c === "new" ? "New" : "Used",
        clear: () => setConditions((prev) => prev.filter((x) => x !== c)),
      });
    }
    if (view !== "rent") {
      for (const key of budgets) {
        const band = ALL_BUDGET_BANDS.find((b) => b.key === key);
        chips.push({
          id: `budget:${key}`,
          label: band?.label ?? key,
          clear: () => setBudgets((prev) => prev.filter((k) => k !== key)),
        });
      }
    }
    if ((view === "equipment" || view === "all") && rentFilter !== "all") {
      chips.push({
        id: "listing-type",
        label: rentFilter === "sale" ? "For sale" : "For rent",
        clear: () => setRentFilter("all"),
      });
    }
    if (inspectedOnly) {
      chips.push({
        id: "inspected",
        label: "Inspected",
        clear: () => setInspectedOnly(false),
      });
    }
    if (view === "equipment") {
      for (const key of eqTypes) {
        chips.push({
          id: `eqtype:${key}`,
          label: key,
          clear: () => setEqTypes((prev) => prev.filter((k) => k !== key)),
        });
      }
      for (const key of eqMakes) {
        chips.push({
          id: `eqmake:${key}`,
          label: key === "Universal" ? "Universal fit" : key,
          clear: () => setEqMakes((prev) => prev.filter((k) => k !== key)),
        });
      }
      for (const key of eqModels) {
        chips.push({
          id: `eqmodel:${key}`,
          label: key,
          clear: () => setEqModels((prev) => prev.filter((k) => k !== key)),
        });
      }
      for (const key of eqYears) {
        const band = EQUIPMENT_YEAR_BANDS.find((b) => b.key === key);
        chips.push({
          id: `eqyear:${key}`,
          label: band?.label ?? key,
          clear: () => setEqYears((prev) => prev.filter((k) => k !== key)),
        });
      }
      if (importAge !== "all") {
        const opt = IMPORT_AGE_OPTIONS.find((o) => o.key === importAge);
        chips.push({
          id: "import-age",
          label: `Imported: ${opt?.label ?? importAge}`,
          clear: () => setImportAge("all"),
        });
      }
    }
    return chips;
  }, [
    categories,
    makes,
    conditions,
    budgets,
    rentFilter,
    inspectedOnly,
    eqTypes,
    eqMakes,
    eqModels,
    eqYears,
    importAge,
    view,
    categoryDefs,
  ]);

  const activeFacetCount = activeChips.length;

  /**
   * Facet panel shared by the desktop sidebar (all groups open) and the phone
   * filter sheet (sort radios on top; groups with selections open: or just
   * Category when nothing is chosen yet, so the sheet stays short).
   */
  function renderFacets(compact: boolean) {
    const openFor = (selected: boolean, first = false) =>
      compact ? { open: selected || (first && activeFacetCount === 0) } : { open: true };

    return (
      <>
        {compact && (
          <div className="mp-sortgroup" role="radiogroup" aria-label="Sort listings">
            <span className="mp-sortgroup__title">Sort by</span>
            {sortOptions.map((opt) => (
              <label key={opt.key} className="mp-check mp-check--radio">
                <input
                  type="radio"
                  name="mp-sort"
                  checked={sort === opt.key}
                  onChange={() => setSort(opt.key)}
                />
                <span className="mp-check__label">{opt.label}</span>
                {sort === opt.key && (
                  <IconCheck size={17} stroke={2.2} className="mp-check__tick" aria-hidden />
                )}
              </label>
            ))}
          </div>
        )}

        <details className="mp-filter" {...openFor(categories.length > 0, true)}>
          <summary>Category</summary>
          <div className="mp-filter__list">
            {categoryOptions.map((opt) => (
              <label key={opt.key} className="mp-check">
                <input
                  type="checkbox"
                  checked={categories.includes(opt.key)}
                  onChange={() => toggleCategory(opt.key)}
                />
                <span className="mp-check__label">{opt.label}</span>
                <span className="mp-check__count">{opt.count}</span>
              </label>
            ))}
          </div>
        </details>

        {view !== "equipment" && makeOptions.length > 0 && (
          <details className="mp-filter" {...openFor(makes.length > 0)}>
            <summary>Make</summary>
            <div className="mp-filter__list">
              {makeOptions.map((opt) => (
                <label key={opt.key} className="mp-check">
                  <input
                    type="checkbox"
                    checked={makes.includes(opt.key)}
                    onChange={() => setMakes((prev) => toggleIn(prev, opt.key))}
                  />
                  <span className="mp-check__label">{opt.label}</span>
                  <span className="mp-check__count">{opt.count}</span>
                </label>
              ))}
            </div>
          </details>
        )}

        {view === "equipment" && (
          <>
            <details className="mp-filter" {...openFor(eqTypes.length > 0)}>
              <summary>Vehicle type</summary>
              <div className="mp-filter__list">
                {eqTypeOptions.map((opt) => (
                  <label key={opt.key} className="mp-check">
                    <input
                      type="checkbox"
                      checked={eqTypes.includes(opt.key)}
                      onChange={() => setEqTypes((prev) => toggleIn(prev, opt.key))}
                    />
                    <span className="mp-check__label">{opt.label}</span>
                    <span className="mp-check__count">{opt.count}</span>
                  </label>
                ))}
              </div>
            </details>

            <details className="mp-filter" {...openFor(eqMakes.length > 0)}>
              <summary>Car make</summary>
              <div className="mp-filter__list">
                {eqMakeOptions.map((opt) => (
                  <label key={opt.key} className="mp-check">
                    <input
                      type="checkbox"
                      checked={eqMakes.includes(opt.key)}
                      onChange={() => setEqMakes((prev) => toggleIn(prev, opt.key))}
                    />
                    <span className="mp-check__label">{opt.label}</span>
                    <span className="mp-check__count">{opt.count}</span>
                  </label>
                ))}
              </div>
            </details>

            <details className="mp-filter" {...openFor(eqModels.length > 0)}>
              <summary>Model</summary>
              <div className="mp-filter__list">
                {eqModelOptions.map((opt) => (
                  <label key={opt.key} className="mp-check">
                    <input
                      type="checkbox"
                      checked={eqModels.includes(opt.key)}
                      onChange={() => setEqModels((prev) => toggleIn(prev, opt.key))}
                    />
                    <span className="mp-check__label">{opt.label}</span>
                    <span className="mp-check__count">{opt.count}</span>
                  </label>
                ))}
              </div>
            </details>

            <details className="mp-filter" {...openFor(eqYears.length > 0)}>
              <summary>Model year</summary>
              <div className="mp-filter__list">
                {eqYearOptions.map((opt) => (
                  <label key={opt.key} className="mp-check">
                    <input
                      type="checkbox"
                      checked={eqYears.includes(opt.key)}
                      onChange={() => setEqYears((prev) => toggleIn(prev, opt.key))}
                    />
                    <span className="mp-check__label">{opt.label}</span>
                    <span className="mp-check__count">{opt.count}</span>
                  </label>
                ))}
              </div>
            </details>
          </>
        )}
        <details className="mp-filter" {...openFor(conditions.length > 0)}>
          <summary>Condition</summary>
          <div className="mp-filter__list">
            {(["new", "used"] as const).map((c) => (
              <label key={c} className="mp-check">
                <input
                  type="checkbox"
                  checked={conditions.includes(c)}
                  onChange={() => toggleCondition(c)}
                />
                <span className="mp-check__label">{c === "new" ? "New" : "Used"}</span>
                <span className="mp-check__count">{conditionCounts[c]}</span>
              </label>
            ))}
          </div>
        </details>

        {view !== "rent" && (
          <details className="mp-filter" {...openFor(budgets.length > 0)}>
            <summary>Price</summary>
            <div className="mp-filter__list">
              {budgetOptions.map((band) => (
                <label key={band.key} className="mp-check">
                  <input
                    type="checkbox"
                    checked={budgets.includes(band.key)}
                    onChange={() => toggleBudget(band.key)}
                  />
                  <span className="mp-check__label">{band.label}</span>
                </label>
              ))}
            </div>
          </details>
        )}

        {view === "equipment" && (
          <details className="mp-filter" {...openFor(importAge !== "all")}>
            <summary>Import date</summary>
            <div className="mp-filter__list">
              {importAgeOptions.map((opt) => (
                <label key={opt.key} className="mp-check">
                  <input
                    type="radio"
                    name="import-age"
                    checked={importAge === opt.key}
                    onChange={() => setImportAge(opt.key)}
                  />
                  <span className="mp-check__label">{opt.label}</span>
                  <span className="mp-check__count">{opt.count}</span>
                </label>
              ))}
            </div>
          </details>
        )}

        {view === "all" && (
          <details className="mp-filter" {...openFor(rentFilter !== "all")}>
            <summary>Listing type</summary>
            <div className="mp-filter__list">
              <label className="mp-check">
                <input
                  type="checkbox"
                  checked={rentFilter === "all" || rentFilter === "sale"}
                  onChange={() => toggleMode("sale")}
                />
                <span className="mp-check__label">For sale</span>
              </label>
              <label className="mp-check">
                <input
                  type="checkbox"
                  checked={rentFilter === "all" || rentFilter === "rent"}
                  onChange={() => toggleMode("rent")}
                />
                <span className="mp-check__label">For rent</span>
              </label>
            </div>
          </details>
        )}

        {view !== "equipment" && (
          <details className="mp-filter" {...openFor(inspectedOnly)}>
            <summary>Quality &amp; trust</summary>
            <div className="mp-filter__list">
              <label className="mp-check">
                <input
                  type="checkbox"
                  checked={inspectedOnly}
                  onChange={(e) => setInspectedOnly(e.target.checked)}
                />
                <span className="mp-check__label">Inspected cars only</span>
              </label>
            </div>
            <p className="mp-filter__hint">
              Only show cars that passed the Ignite RV inspection standard.
            </p>
          </details>
        )}
      </>
    );
  }

  // Phones browse by category shelves; searching, filtering, sorting or tapping
  // "View all" switches to the 2-up results grid. Desktop always shows the grid.
  const isBrowsing =
    !loading && !gridView && !hasFilters && sort === "featured" && filtered.length > 0;

  type Shelf = { key: string; label: string; items: MarketplaceListing[] };

  const shelves = useMemo(() => {
    if (!isBrowsing) return [] as Shelf[];
    const out: Shelf[] = [];
    const byCategory = (key: string) => filtered.filter((l) => l.categoryKey === key);

    if (view === "all" || view === "buy") {
      const featured = filtered.filter((l) => l.featured);
      if (featured.length >= 2) {
        out.push({ key: "featured", label: "Featured", items: featured });
      }
    }
    if (view === "all") {
      const forRent = filtered.filter((l) => l.kind === "car" && l.forRent);
      if (forRent.length > 0) {
        out.push({ key: "for-rent", label: "For rent", items: forRent });
      }
    }
    if (view === "all" || view === "buy" || view === "rent") {
      for (const chip of CAR_CHIPS) {
        const items = byCategory(chip.key);
        if (items.length > 0) out.push({ key: chip.key, label: chip.label, items });
      }
    }
    if (view === "all" || view === "equipment") {
      const minCount = view === "equipment" ? 1 : 2;
      const parts = EQUIPMENT_CHIPS.map((chip) => ({
        key: chip.key,
        label: chip.label,
        items: byCategory(chip.key),
      }))
        .filter((shelf) => shelf.items.length >= minCount)
        .sort((a, b) => b.items.length - a.items.length);
      out.push(...parts);
    }
    return out;
  }, [isBrowsing, filtered, view]);

  function seeAllShelf(key: string) {
    if (key === "for-rent") setRentFilter("rent");
    else setCategories([key]);
    document.getElementById("marketplace")?.scrollIntoView({ block: "start" });
  }

  function clearFilters() {
    setSearch("");
    setConditions([]);
    setCategories([]);
    setMakes([]);
    setBudgets([]);
    setInspectedOnly(false);
    setRentFilter("all");
    setEqTypes([]);
    setEqMakes([]);
    setEqModels([]);
    setEqYears([]);
    setImportAge("all");
    setSort("featured");
    setGridView(false);
  }

  const searchPlaceholder =
    view === "equipment"
      ? "Search parts: headlight, bumper, tyre, wheel cap…"
      : view === "rent"
        ? "Search rental cars: RAV4, Hilux, SUV…"
        : view === "buy"
          ? "Search cars for sale: make, model, budget…"
          : "Search cars, equipment and rentals…";

  const resultsNoun =
    view === "equipment"
      ? "part"
      : view === "rent"
        ? "rental car"
        : view === "buy"
          ? "car for sale"
          : "listing";

  const formatNoun = (count: number) => {
    if (count === 1) return resultsNoun;
    if (resultsNoun === "car for sale") return "cars for sale";
    return `${resultsNoun}s`;
  };

  return (
    <section className="marketplace-section" id="marketplace">
      {/* Prominent search bar. On phones it becomes the sticky app header row:
          search pill (with its own clear button) + filter button with a count. */}
      <form
        className="mp-searchbar"
        role="search"
        onSubmit={(e) => e.preventDefault()}
      >
        {isPhone && (
          <span className="mp-searchbar__icon" aria-hidden>
            <IconSearch size={19} stroke={2} />
          </span>
        )}
        <input
          type="search"
          className="mp-searchbar__input"
          placeholder={searchPlaceholder}
          aria-label="Search listings"
          enterKeyHint="search"
          autoComplete="off"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {isPhone && search && (
          <button
            type="button"
            className="mp-searchbar__clear"
            aria-label="Clear search"
            onClick={() => setSearch("")}
          >
            <IconX size={18} stroke={2} aria-hidden />
          </button>
        )}
        {isPhone ? (
          <button
            type="button"
            className="mp-filters-btn mp-filters-btn--icon"
            onClick={() => setFiltersOpen(true)}
            aria-label={
              activeFacetCount > 0 ? `Filters, ${activeFacetCount} active` : "Filters"
            }
            aria-haspopup="dialog"
          >
            <IconAdjustmentsHorizontal size={21} stroke={1.9} aria-hidden />
            {activeFacetCount > 0 && (
              <span className="mp-filters-badge">{activeFacetCount}</span>
            )}
          </button>
        ) : (
          <button type="submit" className="mp-searchbar__btn">
            Search
          </button>
        )}
      </form>

      {/* Departments: segmented control on phones, pill tabs on desktop */}
      {!locked &&
        (isPhone ? (
          <div className="mp-segs" role="tablist" aria-label="Marketplace departments">
            {DEPARTMENT_SEGS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={view === value}
                className={`mp-seg${view === value ? " active" : ""}`}
                onClick={() => switchView(value)}
              >
                {label}
                <span className="mp-seg__count">{counts[value]}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="mp-tabs" role="tablist" aria-label="Marketplace departments">
            {DEPARTMENTS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={view === value}
                className={`mp-tab${view === value ? " active" : ""}`}
                onClick={() => switchView(value)}
              >
                {label}
                <span className="mp-tab__count">{counts[value]}</span>
              </button>
            ))}
          </div>
        ))}

      {/* Removable chips per active facet (search stays in the field); phones get
          the horizontal scroll row, desktop wraps them above the layout. */}
      {activeChips.length > 0 && (
        <div className="mp-afchips" aria-label="Active filters">
          {activeChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              className="mp-afchip"
              onClick={chip.clear}
              aria-label={`Remove filter: ${chip.label}`}
            >
              {chip.label}
              <IconX size={13} stroke={2.4} aria-hidden />
            </button>
          ))}
          <button type="button" className="mp-afchips__clear" onClick={clearFilters}>
            Clear all
          </button>
        </div>
      )}

      <div className="mp-layout">
        {filtersOpen && !isPhone && (
          <div
            className="mp-sidebar-overlay"
            onClick={() => setFiltersOpen(false)}
            aria-hidden
          />
        )}

        {/* Filter sidebar (desktop + tablet; phones use the bottom sheet below) */}
        <aside
          className={`mp-sidebar${filtersOpen && !isPhone ? " mp-sidebar--open" : ""}`}
          aria-label="Filter listings"
        >
          <div className="mp-sidebar__head">
            <strong>Filters</strong>
            {hasFilters && (
              <button type="button" className="mp-sidebar__clear" onClick={clearFilters}>
                Clear all
              </button>
            )}
            <button
              type="button"
              className="mp-sidebar__close"
              onClick={() => setFiltersOpen(false)}
              aria-label="Close filters"
            >
              ✕
            </button>
          </div>

          {renderFacets(false)}

          {!isPhone && (
            <SidebarExplore
              active={
                view === "buy"
                  ? "buy"
                  : view === "rent"
                    ? "rent"
                    : view === "equipment"
                      ? "equipment"
                      : department
              }
            />
          )}
        </aside>

        <div className={`mp-results${isBrowsing ? " is-browsing" : ""}`}>
          {!isPhone && (
          <div className="mp-toolbar">
            {!hasFilters && (gridView || sort !== "featured") && (
              <button
                type="button"
                className="mp-browse-back"
                onClick={() => {
                  setGridView(false);
                  setSort("featured");
                }}
              >
                ← Categories
              </button>
            )}
            <button
              type="button"
              className="mp-filters-btn"
              onClick={() => setFiltersOpen(true)}
            >
              Filters
              {activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
            </button>
            <select
              className="inventory-select"
              aria-label="Sort listings"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
            >
              {sortOptions.map((opt) => (
                <option key={opt.key} value={opt.key}>{opt.label}</option>
              ))}
            </select>
            {hasFilters && (
              <button type="button" className="inv-clear-btn" onClick={clearFilters}>
                ✕ Clear filters
              </button>
            )}
            {!loading && (
              <div className="mp-toolbar__meta">
                <span>
                  Showing <strong>{filtered.length}</strong> of <strong>{scoped.length}</strong>{" "}
                  {formatNoun(filtered.length)}
                </span>
                {hasFilters && (
                  <button
                    type="button"
                    className="mp-save-search"
                    onClick={saveSearch}
                    disabled={savingSearch}
                  >
                    {savingSearch ? "Saving…" : "Save this search"}
                  </button>
                )}
                <Link href="/sell" className="service-link">
                  {view === "equipment"
                    ? "Selling parts or accessories? List them free →"
                    : "Selling a car or equipment? List it free →"}
                </Link>
                {saveMsg && (
                  <span className="mp-save-msg" role="status">
                    {saveMsg}
                  </span>
                )}
              </div>
            )}
          </div>
          )}

          {/* Phones: compact meta row: back to shelves, count, save search, sort chip */}
          {isPhone && !loading && (
            <div className="mp-phonemeta">
              {!hasFilters && (gridView || sort !== "featured") ? (
                <button
                  type="button"
                  className="mp-browse-back"
                  onClick={() => {
                    setGridView(false);
                    setSort("featured");
                  }}
                >
                  ← Categories
                </button>
              ) : (
                <span className="mp-phonemeta__count">
                  {isBrowsing ? (
                    <>
                      <strong>{filtered.length}</strong> {formatNoun(filtered.length)}
                    </>
                  ) : (
                    <>
                      Showing <strong>{filtered.length}</strong> of <strong>{scoped.length}</strong>{" "}
                      {formatNoun(filtered.length)}
                    </>
                  )}
                </span>
              )}
              <span className="mp-phonemeta__spacer" />
              {hasFilters && (
                <button
                  type="button"
                  className="mp-save-search mp-save-search--chip"
                  onClick={saveSearch}
                  disabled={savingSearch}
                >
                  {savingSearch ? "Saving…" : "Save search"}
                </button>
              )}
              <button
                type="button"
                className="mp-sortchip"
                onClick={() => setFiltersOpen(true)}
                aria-haspopup="dialog"
                aria-label={`Sort and filter. Sort: ${SORT_LABELS[sort]}`}
              >
                {SORT_LABELS[sort]}
                <IconChevronDown size={15} stroke={2} aria-hidden />
              </button>
            </div>
          )}

          {isPhone && saveMsg && (
            <p className="mp-save-msg mp-save-msg--phone" role="status">
              {saveMsg}
            </p>
          )}

      {isBrowsing && shelves.length > 0 && (
        <div className="mp-shelves">
          <div className="mp-shelves__top">
            <strong>Browse by category</strong>
            <button
              type="button"
              className="mp-shelves__all"
              onClick={() => setGridView(true)}
            >
              View all {filtered.length} →
            </button>
          </div>
          {shelves.map((shelf) => (
            <section key={shelf.key} className="mp-shelf" aria-label={shelf.label}>
              <div className="mp-shelf__head">
                <h2 className="mp-shelf__title">
                  {shelf.label}
                  <span className="mp-shelf__count">{shelf.items.length}</span>
                </h2>
                {shelf.key !== "featured" && (
                  <button
                    type="button"
                    className="mp-shelf__see-all"
                    onClick={() => seeAllShelf(shelf.key)}
                  >
                    See all →
                  </button>
                )}
              </div>
              <div
                className="mp-shelf__rail"
                role="group"
                aria-label={`${shelf.label} listings`}
                tabIndex={0}
              >
                {shelf.items.map((listing) => (
                  <ListingCard
                    key={`${shelf.key}-${listing.kind}-${listing.id}`}
                    listing={listing}
                    rating={summaries[`listing:${listing.id}`]}
                    saved={savedIds.includes(listing.id)}
                    onToggleSave={() => toggleSaved(listing)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {loading ? (
        <div className="mp-loading-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="mp-loading-card" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mp-empty">
          <p>
            No {formatNoun(0)} match{" "}
            {hasFilters ? "your filters" : search.trim() ? `“${search.trim()}”` : "right now"}.
          </p>
          {hasFilters && (
            <button type="button" className="btn-outline" onClick={clearFilters}>
              Clear filters
            </button>
          )}
          <div className="mp-empty__suggest">
            <span>Browse:</span>
            {categoryOptions.slice(0, 4).map((opt) =>
              opt.count === 0 ? null : (
                <button
                  key={opt.key}
                  type="button"
                  className="mp-empty__chip"
                  onClick={() => {
                    clearFilters();
                    setCategories([opt.key]);
                  }}
                >
                  {opt.label} ({opt.count})
                </button>
              ),
            )}
          </div>
        </div>
      ) : (
        <div className="mp-grid">
          {filtered.map((listing) => (
            <ListingCard
              key={`${listing.kind}-${listing.id}`}
              listing={listing}
              rating={summaries[`listing:${listing.id}`]}
              saved={savedIds.includes(listing.id)}
              onToggleSave={() => toggleSaved(listing)}
            />
          ))}
        </div>
      )}
        </div>
      </div>

      {/* Phones: sort + facets live in an app bottom sheet (drag/Back closes) */}
      {isPhone && (
        <BottomSheet
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          title="Filters"
          headerAction={
            hasFilters ? (
              <button
                type="button"
                className="sheet-head__action"
                onClick={clearFilters}
              >
                Clear all
              </button>
            ) : undefined
          }
          footer={
            <button
              type="button"
              className="btn-primary sheet-foot__btn"
              onClick={() => setFiltersOpen(false)}
            >
              Show {filtered.length} {formatNoun(filtered.length)}
            </button>
          }
        >
          {renderFacets(true)}
        </BottomSheet>
      )}
    </section>
  );
}

function ListingCard({
  listing,
  rating,
  saved,
  onToggleSave,
}: {
  listing: MarketplaceListing;
  rating?: RatingSummary;
  saved: boolean;
  onToggleSave: () => void;
}) {
  const { has, toggle, isFull } = useCompare();
  const inCompare = has(listing.id);
  const href = listingHref(listing.name, listing.id);
  const actionLabel =
    listing.kind === "equipment"
      ? "View & buy"
      : listing.forRent && listing.forSale
        ? "View, buy or book"
        : listing.forRent
          ? "View & book"
          : "View details";

  const conditionLabel = listing.condition === "new" ? "Brand New" : "Pre-owned";
  const ratingLabel =
    rating && rating.count > 0 ? `★ ${rating.average.toFixed(1)} (${rating.count})` : undefined;
  const meta =
    listing.kind === "equipment"
      ? joinMeta(
          listing.subtitle,
          conditionLabel,
          listing.brand,
          listing.fitmentLabel ? `Fits ${listing.fitmentLabel}` : undefined,
        )
      : joinMeta(listing.subtitle, conditionLabel, listing.mileage, ratingLabel);
  const specs = trimSpecs(listing.specs, meta, 3);

  return (
    <article className="mp-card">
      <div className="mp-card__img">
        <Link href={href} className="mp-card__imglink" tabIndex={-1} aria-hidden>
          <Image
            src={listing.imageUrl}
            alt={listing.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 300px"
            className="car-img__photo"
          />
        </Link>
        {!listing.available && (
          <div className="mp-card__badges">
            <span className="mp-badge mp-badge--sold">
              {listing.kind === "equipment" ? "Out of Stock" : "Sold"}
            </span>
          </div>
        )}
        <div className="mp-card__tools">
          <button
            type="button"
            className={`mp-tool-btn${saved ? " active" : ""}`}
            aria-label={saved ? `Remove ${listing.name} from saved` : `Save ${listing.name}`}
            aria-pressed={saved}
            title={saved ? "Saved" : "Save"}
            onClick={onToggleSave}
          >
            <IconHeart size={15} stroke={2} aria-hidden />
          </button>
          <button
            type="button"
            className={`mp-tool-btn${inCompare ? " active" : ""}`}
            aria-label={
              inCompare
                ? `Remove ${listing.name} from compare`
                : `Add ${listing.name} to compare`
            }
            aria-pressed={inCompare}
            disabled={!inCompare && isFull}
            title={inCompare ? "In compare" : isFull ? "Compare list full (4)" : "Compare"}
            onClick={() =>
              toggle({
                id: listing.id,
                kind: listing.kind,
                name: listing.name,
                imageUrl: listing.imageUrl,
                href,
              })
            }
          >
            <IconGitCompare size={15} stroke={2} aria-hidden />
          </button>
        </div>
      </div>

      <Link href={href} className="mp-card__link" aria-label={`View ${listing.name}`}>
        <div className="mp-card__body">
          <h3 className="mp-card__name">{listing.name}</h3>
          <p className="mp-card__meta">{meta}</p>

          <div className="mp-card__prices">
            {listing.forSale && <span className="mp-card__price">{listing.price}</span>}
            {listing.forRent && listing.dailyRate ? (
              <span className="mp-card__rate">
                Rent from {formatRate(listing.dailyRate)}
              </span>
            ) : null}
          </div>

          {specs.length > 0 && (
            <div className="mp-card__specs">
              {specs.map((spec) => (
                <span key={spec}>{spec}</span>
              ))}
            </div>
          )}

          <div className="mp-card__footer">
            <span className="mp-card__seller">
              {listing.kind === "equipment"
                ? typeof listing.stock === "number"
                  ? `In stock · ${listing.stock} left`
                  : "In stock"
                : "Sold by Ignite RV · Nakawa"}
            </span>
            <span className="mp-card__cta">{actionLabel} →</span>
          </div>
        </div>
      </Link>
    </article>
  );
}

