// Library merchandising: the order books appear in and the "book of the week / month".
// Admins change these in /admin → Katalog. They are stored in the site_settings table
// (key "catalog") and never overwritten by the repository sync.
import type { SummaryMeta } from "./types";

export type CatalogOrder = "manual" | "newest" | "free-first" | "premium-first";
export type FeaturedPeriod = "week" | "month";

export interface FeaturedBook {
  /** Slug of the highlighted book; null hides the section. */
  slug: string | null;
  period: FeaturedPeriod;
  /** Optional one-line note in Uzbek ("Nega aynan shu kitob?"). Falls back to the book's tagline. */
  note: string;
}

export interface CatalogSettings {
  order: CatalogOrder;
  featured: FeaturedBook;
}

export const CATALOG_ORDERS: { id: CatalogOrder; label: string; hint: string }[] = [
  { id: "manual", label: "Qo‘lda", hint: "Siz belgilagan tartib" },
  { id: "newest", label: "Yangidan eskiga", hint: "Oxirgi qo‘shilgan kitoblar birinchi" },
  { id: "free-first", label: "Avval bepul", hint: "Bepul kitoblar birinchi, keyin Premium" },
  { id: "premium-first", label: "Avval Premium", hint: "Premium kitoblar birinchi, keyin bepul" },
];

export const FEATURED_PERIODS: { id: FeaturedPeriod; label: string }[] = [
  { id: "week", label: "Hafta kitobi" },
  { id: "month", label: "Oy kitobi" },
];

export const DEFAULT_CATALOG_SETTINGS: CatalogSettings = {
  order: "manual",
  featured: { slug: "atomic-habits", period: "week", note: "" },
};

/** Settings from the database (any shape) → valid settings, filling in defaults. */
export function parseCatalogSettings(value: unknown): CatalogSettings {
  const v = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const f = (v.featured && typeof v.featured === "object" ? v.featured : {}) as Record<string, unknown>;
  const order = CATALOG_ORDERS.some((o) => o.id === v.order) ? (v.order as CatalogOrder) : DEFAULT_CATALOG_SETTINGS.order;
  return {
    order,
    featured: {
      slug: typeof f.slug === "string" && f.slug ? f.slug : null,
      period: f.period === "month" ? "month" : "week",
      note: typeof f.note === "string" ? f.note.slice(0, 200) : "",
    },
  };
}

const manual = (a: SummaryMeta, b: SummaryMeta) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title);
const time = (s: SummaryMeta) => (s.createdAt ? Date.parse(s.createdAt) || 0 : 0);

/**
 * Sort the catalogue for the library. Every preset falls back to the manual order for ties,
 * so admins can still fine-tune the order inside each group.
 */
export function orderCatalog(list: SummaryMeta[], order: CatalogOrder): SummaryMeta[] {
  const out = [...list];
  switch (order) {
    case "newest":
      // Without dates (demo content), a higher manual number counts as newer.
      return out.sort((a, b) => time(b) - time(a) || b.sortOrder - a.sortOrder || a.title.localeCompare(b.title));
    case "free-first":
      return out.sort((a, b) => Number(b.isFree) - Number(a.isFree) || manual(a, b));
    case "premium-first":
      return out.sort((a, b) => Number(a.isFree) - Number(b.isFree) || manual(a, b));
    default:
      return out.sort(manual);
  }
}

export function featuredLabel(period: FeaturedPeriod): string {
  return FEATURED_PERIODS.find((p) => p.id === period)?.label ?? "Hafta kitobi";
}
