import "server-only";
import { cache } from "react";
import { LOCAL_SUMMARIES } from "@/content/summaries";
import { getSupabaseServer, getViewer, type Viewer } from "@/lib/supabase/server";
import { DEFAULT_CATALOG_SETTINGS, orderCatalog, parseCatalogSettings, type CatalogSettings } from "@/lib/catalog";
import type { RatingStats, Summary, SummaryContent, SummaryDocument, SummaryMeta } from "@/lib/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
export function rowToMeta(row: any): SummaryMeta {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    titleUz: row.title_uz ?? "",
    author: row.author,
    topic: row.topic,
    durationMin: row.duration_min,
    level: row.level,
    languages: row.languages ?? ["en", "uz"],
    isFree: !!row.is_free,
    isExclusive: !!row.is_exclusive,
    isPublished: !!row.is_published,
    coverColor: row.cover_color ?? "#0B5D4B",
    coverImage: row.cover_image ?? null,
    tagline: row.tagline ?? "",
    intro: row.intro ?? "",
    learnPoints: Array.isArray(row.learn_points) ? row.learn_points : [],
    attribution: row.attribution ?? "",
    sortOrder: row.sort_order ?? 100,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function metaToRow(meta: Omit<SummaryMeta, "id" | "updatedAt">) {
  return {
    slug: meta.slug,
    title: meta.title,
    title_uz: meta.titleUz,
    author: meta.author,
    topic: meta.topic,
    duration_min: meta.durationMin,
    level: meta.level,
    languages: meta.languages,
    is_free: meta.isFree,
    is_exclusive: meta.isExclusive ?? false,
    is_published: meta.isPublished,
    cover_color: meta.coverColor,
    cover_image: meta.coverImage || null,
    tagline: meta.tagline,
    intro: meta.intro,
    learn_points: meta.learnPoints,
    attribution: meta.attribution,
    sort_order: meta.sortOrder,
  };
}

function docToMeta(doc: SummaryDocument): SummaryMeta {
  const { content: _content, ...meta } = doc;
  return { ...meta, id: doc.id ?? `local-${doc.slug}` };
}

/** Rating stats row (summary_rating_stats view) → RatingStats. */
export function rowToRatingStats(row: any): RatingStats {
  return {
    avg: Number(row.avg_rating) || 0,
    count: row.review_count ?? 0,
    stars: [row.stars_1 ?? 0, row.stars_2 ?? 0, row.stars_3 ?? 0, row.stars_4 ?? 0, row.stars_5 ?? 0],
    comments: row.comment_count ?? 0,
  };
}

/** Ratings for all summaries, keyed by slug. Empty when Supabase or the reviews migration is missing. */
const getRatings = cache(async (): Promise<Map<string, RatingStats>> => {
  const out = new Map<string, RatingStats>();
  const supabase = await getSupabaseServer();
  if (!supabase) return out;
  const { data, error } = await supabase.from("summary_rating_stats").select("*");
  if (error) {
    console.warn("[bookly] Ratings unavailable (run supabase/migrations/0003_reviews_and_covers.sql):", error.message);
    return out;
  }
  for (const row of data ?? []) out.set(row.summary_slug, rowToRatingStats(row));
  return out;
});

/** Rating breakdown for one summary (null when it has no ratings yet). */
export async function getRatingStats(slug: string): Promise<RatingStats | null> {
  return (await getRatings()).get(slug) ?? null;
}

const withRating = (meta: SummaryMeta, ratings: Map<string, RatingStats>): SummaryMeta => {
  const r = ratings.get(meta.slug);
  return r && r.count > 0 ? { ...meta, rating: { avg: r.avg, count: r.count } } : meta;
};

/** Library order + book of the week/month (site_settings "catalog"). Defaults without Supabase or migration 0008. */
export const getCatalogSettings = cache(async (): Promise<CatalogSettings> => {
  const supabase = await getSupabaseServer();
  if (!supabase) return DEFAULT_CATALOG_SETTINGS;
  const { data, error } = await supabase.from("site_settings").select("value").eq("key", "catalog").maybeSingle();
  if (error) {
    console.warn("[bookly] Catalogue settings unavailable (run supabase/migrations/0008_catalog_merchandising.sql):", error.message);
    return DEFAULT_CATALOG_SETTINGS;
  }
  return parseCatalogSettings(data?.value);
});

/** Published catalogue (metadata only), in the order the admin chose. Cached per request. */
export const getCatalog = cache(async (): Promise<SummaryMeta[]> => {
  const supabase = await getSupabaseServer();
  const settingsP = getCatalogSettings();
  if (supabase) {
    // Lessons, ratings and settings in parallel: one round trip instead of three.
    const [{ data, error }, ratings, settings] = await Promise.all([
      supabase.from("summaries").select("*").eq("is_published", true).order("sort_order", { ascending: true }),
      getRatings(),
      settingsP,
    ]);
    if (!error && data) return orderCatalog(data.map((row) => withRating(rowToMeta(row), ratings)), settings.order);
    console.warn("[bookly] Could not load catalogue from Supabase, using local demo content:", error?.message);
  }
  const settings = await settingsP;
  return orderCatalog(LOCAL_SUMMARIES.filter((d) => d.isPublished).map(docToMeta), settings.order);
});

/** The admin's "book of the week / month", if one is set and published. */
export async function getFeatured(): Promise<{ book: SummaryMeta; settings: CatalogSettings } | null> {
  const [settings, catalog] = await Promise.all([getCatalogSettings(), getCatalog()]);
  const book = settings.featured.slug ? catalog.find((s) => s.slug === settings.featured.slug) : undefined;
  return book ? { book, settings } : null;
}

/**
 * One summary, with its lesson content only if the viewer may access it.
 * Premium gating is enforced by Supabase RLS; demo mode mirrors the same rule.
 */
export const getSummary = cache(async (slug: string): Promise<{ summary: Summary | null; viewer: Viewer }> => {
  const supabase = await getSupabaseServer();

  if (supabase) {
    // Viewer, lesson and its content in parallel. The content is embedded in the same request;
    // RLS still hides it from visitors who may not see a Premium lesson.
    const [viewer, { data: row, error }] = await Promise.all([
      getViewer(),
      supabase.from("summaries").select("*, summary_content(content)").eq("slug", slug).maybeSingle(),
    ]);
    if (!error) {
      if (!row) return { summary: null, viewer };
      const { summary_content: embedded, ...rest } = row as Record<string, unknown> & { summary_content?: { content: unknown } | { content: unknown }[] | null };
      const meta = rowToMeta(rest);
      const c = Array.isArray(embedded) ? embedded[0] : embedded;
      const content = (c?.content as SummaryContent | undefined) ?? null;
      return { summary: { ...meta, content, locked: content === null && !meta.isFree }, viewer };
    }
    console.warn("[bookly] Could not load summary from Supabase, using local demo content:", error.message);
  }

  const viewer = await getViewer();
  const doc = LOCAL_SUMMARIES.find((d) => d.slug === slug && d.isPublished);
  if (!doc) return { summary: null, viewer };
  const allowed = doc.isFree || viewer.isPremium || viewer.isAdmin;
  return { summary: { ...docToMeta(doc), content: allowed ? doc.content : null, locked: !allowed }, viewer };
});

/** Related summaries for "what next" suggestions. */
export async function getNextSuggestions(current: SummaryMeta, limit = 3): Promise<SummaryMeta[]> {
  const all = await getCatalog();
  const others = all.filter((s) => s.slug !== current.slug);
  const sameTopic = others.filter((s) => s.topic === current.topic);
  const rest = others.filter((s) => s.topic !== current.topic);
  return [...sameTopic, ...rest].slice(0, limit);
}
