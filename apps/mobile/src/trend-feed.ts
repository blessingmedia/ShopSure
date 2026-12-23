import { useEffect, useRef, useState } from "react";
import { ApiFailure } from "@shopsure/core/services/api-request.js";
import { liveRequest } from "./live-api";
import type { TrendLook, TrendProduct } from "./trend-presentation";

export const trendTabs = [
  ["for_you", "For You"],
  ["new_in", "New In"],
  ["outfits", "Outfits"],
  ["deals", "Deals"],
] as const;
export type TrendTab = (typeof trendTabs)[number][0];
export type TrendInterest = { id: string; label: string };
export type TrendFeed = {
  items: TrendProduct[];
  next: string | null;
  outfits: TrendLook[];
  interests: TrendInterest[];
  outfit_after?: number;
};
export type TrendPreferences = {
  feedback: Record<string, "more" | "hide">;
  saved_looks: string[];
  interests: string[];
  outfits?: TrendLook[];
};
export const emptyPreferences: TrendPreferences = {
  feedback: {},
  saved_looks: [],
  interests: [],
};

const defaultInterests = [
  { id: "streetwear", label: "Streetwear" },
  { id: "under_20", label: "Under $20" },
  { id: "minimalist", label: "Minimalist" },
  { id: "sneakers", label: "Sneakers" },
];

export function trendInterests(products: TrendProduct[]): TrendInterest[] {
  const categories = [
    ...new Set(
      products
        .map(({ category }) => category)
        .filter((value): value is string => !!value),
    ),
  ].slice(0, 5);
  return [
    ...defaultInterests,
    ...categories.map((category) => ({
      id: "category:" + category,
      label: category,
    })),
  ];
}

function validProduct(product: TrendProduct) {
  return (
    !!product &&
    typeof product.id === "string" &&
    typeof product.name === "string" &&
    Number.isSafeInteger(product.price_minor) &&
    Array.isArray(product.variants)
  );
}

export function validFeed(value: TrendFeed) {
  if (
    !value ||
    !Array.isArray(value.items) ||
    !Array.isArray(value.outfits) ||
    !Array.isArray(value.interests) ||
    (value.next !== null && typeof value.next !== "string") ||
    !value.items.every(validProduct) ||
    !value.outfits.every(
      (look) =>
        !!look &&
        !!look.image_url &&
        typeof look.id === "string" &&
        look.width > 0 &&
        look.height > 0 &&
        Array.isArray(look.items) &&
        look.items.every(
          ({ product, x, y }) =>
            validProduct(product) && x >= 0 && x <= 1 && y >= 0 && y <= 1,
        ),
    )
  )
    throw new Error("Trends returned an incomplete feed. Try refreshing.");
  return value;
}

export type TrendFilters = {
  category: string;
  colour: string;
  size: string;
  max: string;
};
export const emptyFilters: TrendFilters = {
  category: "",
  colour: "",
  size: "",
  max: "",
};

export function trendQuery(
  tab: TrendTab,
  interest: string,
  filters: TrendFilters,
  guestInterests: readonly string[] = [],
) {
  const query = new URLSearchParams({ tab });
  const category = interest.startsWith("category:")
    ? interest.slice(9)
    : filters.category;
  if (category) query.set("category", category);
  if (interest && !interest.startsWith("category:"))
    query.set("interest", interest);
  if (filters.colour) query.set("colour", filters.colour);
  if (filters.size) query.set("size", filters.size);
  if (filters.max)
    query.set("max_price_minor", String(Math.round(Number(filters.max) * 100)));
  if (guestInterests.length) query.set("interests", guestInterests.join(","));
  return query.toString();
}

export function useTrendFeed(query: string) {
  const cache = useRef(new Map<string, TrendFeed>());
  const disabled = useRef(false);
  const pending = useRef<AbortController | null>(null);
  const [state, setState] = useState<{
    key: string;
    loading: boolean;
    error?: string;
    fallback?: boolean;
  }>({ key: "", loading: true });

  async function read(more = false, signal = new AbortController()) {
    const prior = cache.current.get(query);
    if ((more && (!prior?.next || pending.current)) || disabled.current)
      return false;
    pending.current?.abort();
    pending.current = signal;
    setState({ key: query, loading: true });
    try {
      const after = more ? "&after=" + encodeURIComponent(prior!.next!) : "";
      let data = validFeed(
        await liveRequest<TrendFeed>(
          "/api/trends/feed?" + query + after,
          "GET",
          undefined,
          { signal: signal.signal },
        ),
      );
      if (signal.signal.aborted) return false;
      if (more && prior) {
        // Backends may return editorial metadata only on the first page.
        data = {
          ...prior,
          next: data.next === prior.next ? null : data.next,
          items: [
            ...new Map(
              [...prior.items, ...data.items].map((item) => [item.id, item]),
            ).values(),
          ],
        };
      }
      cache.current.set(query, data);
      if (cache.current.size > 16)
        cache.current.delete(cache.current.keys().next().value!);
      setState({ key: query, loading: false });
      return true;
    } catch (error) {
      if (signal.signal.aborted) return false;
      if (
        (error instanceof ApiFailure && error.status === 404) ||
        (error instanceof Error &&
          error.message.startsWith("Trends returned an incomplete feed") &&
          !prior)
      ) {
        // Mixed-version QA can still browse the ordinary catalogue.
        disabled.current = true;
        setState({ key: query, loading: false, fallback: true });
      } else {
        setState({
          key: query,
          loading: false,
          error: "Couldn’t refresh Trends. Try again.",
        });
      }
      return false;
    } finally {
      if (pending.current === signal) pending.current = null;
    }
  }

  useEffect(() => {
    const signal = new AbortController();
    if (disabled.current)
      setState({ key: query, loading: false, fallback: true });
    else if (cache.current.has(query) && !query.startsWith("tab=deals")) setState({ key: query, loading: false });
    else void read(false, signal);
    return () => {
      signal.abort();
      pending.current?.abort();
      pending.current = null;
    };
  }, [query]);

  return {
    data: cache.current.get(query),
    loading: state.key === query ? state.loading : !cache.current.has(query),
    error: state.key === query ? state.error : undefined,
    fallback: !!state.fallback || disabled.current,
    refresh: read,
  };
}
