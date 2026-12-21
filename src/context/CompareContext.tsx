"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type CompareItem = {
  id: string;
  kind: "car" | "equipment";
  name: string;
  imageUrl: string;
  href: string;
};

type CompareContextValue = {
  items: CompareItem[];
  ready: boolean;
  has: (id: string) => boolean;
  toggle: (item: CompareItem) => void;
  remove: (id: string) => void;
  clear: () => void;
  isFull: boolean;
};

const CompareContext = createContext<CompareContextValue | null>(null);
const STORAGE_KEY = "igniterv_compare_v1";
const MAX_ITEMS = 4;

export function CompareProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CompareItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setItems(parsed as CompareItem[]);
        }
      } catch {
        /* ignore corrupt storage */
      }
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* storage unavailable */
    }
  }, [items, ready]);

  function has(id: string) {
    return items.some((i) => i.id === id);
  }

  function toggle(item: CompareItem) {
    setItems((prev) => {
      if (prev.some((i) => i.id === item.id)) {
        return prev.filter((i) => i.id !== item.id);
      }
      if (prev.length >= MAX_ITEMS) return prev;
      return [...prev, item];
    });
  }

  function remove(id: string) {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  function clear() {
    setItems([]);
  }

  const value = useMemo<CompareContextValue>(
    () => ({
      items,
      ready,
      has,
      toggle,
      remove,
      clear,
      isFull: items.length >= MAX_ITEMS,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, ready],
  );

  return (
    <CompareContext.Provider value={value}>{children}</CompareContext.Provider>
  );
}

export function useCompare(): CompareContextValue {
  const ctx = useContext(CompareContext);
  if (!ctx) throw new Error("useCompare must be used inside CompareProvider");
  return ctx;
}
