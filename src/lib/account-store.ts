import { readJson, updateJson } from "./json-db";
import type { SavedListing, SavedSearch } from "./types";

const LISTINGS_FILE = "saved-listings.json";
const SEARCHES_FILE = "saved-searches.json";

type SavedListingsFile = { items: SavedListing[] };
type SavedSearchesFile = { searches: SavedSearch[] };
const emptyListings = (): SavedListingsFile => ({ items: [] });
const emptySearches = (): SavedSearchesFile => ({ searches: [] });

export async function getSavedListings(customerId: string): Promise<SavedListing[]> {
  const data = await readJson(LISTINGS_FILE, emptyListings);
  return data.items
    .filter((s) => s.customerId === customerId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function addSavedListing(
  customerId: string,
  listingId: string,
  kind: "car" | "equipment",
): Promise<SavedListing> {
  let saved: SavedListing | null = null;
  await updateJson(LISTINGS_FILE, emptyListings, (data) => {
    const existing = data.items.find(
      (s) => s.customerId === customerId && s.listingId === listingId,
    );
    if (existing) {
      saved = existing;
      return data;
    }
    saved = {
      id: crypto.randomUUID(),
      customerId,
      listingId,
      kind,
      createdAt: new Date().toISOString(),
    };
    return { items: [...data.items, saved] };
  });
  return saved as unknown as SavedListing;
}

export async function removeSavedListing(
  customerId: string,
  listingId: string,
): Promise<boolean> {
  let removed = false;
  await updateJson(LISTINGS_FILE, emptyListings, (data) => {
    const next = data.items.filter(
      (s) => !(s.customerId === customerId && s.listingId === listingId),
    );
    removed = next.length !== data.items.length;
    return { items: next };
  });
  return removed;
}

export async function getSavedSearches(customerId: string): Promise<SavedSearch[]> {
  const data = await readJson(SEARCHES_FILE, emptySearches);
  return data.searches
    .filter((s) => s.customerId === customerId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function addSavedSearch(
  customerId: string,
  input: { label: string; query?: string; filters?: Record<string, string>; href: string },
): Promise<SavedSearch> {
  const entry: SavedSearch = {
    id: crypto.randomUUID(),
    customerId,
    label: input.label,
    query: input.query ?? "",
    filters: input.filters ?? {},
    href: input.href,
    createdAt: new Date().toISOString(),
  };
  await updateJson(SEARCHES_FILE, emptySearches, (data) => ({
    searches: [...data.searches, entry],
  }));
  return entry;
}

export async function removeSavedSearch(
  customerId: string,
  id: string,
): Promise<boolean> {
  let removed = false;
  await updateJson(SEARCHES_FILE, emptySearches, (data) => {
    const next = data.searches.filter(
      (s) => !(s.customerId === customerId && s.id === id),
    );
    removed = next.length !== data.searches.length;
    return { searches: next };
  });
  return removed;
}
