"use client";
// Library merchandising: the order of books, Free / Premium, the "Eksklyuziv" badge and the
// book of the week / month. Saved to `summaries` (is_free, is_exclusive, sort_order) and to
// site_settings (key "catalog"). The site reads them on every request, so no redeploy is needed.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/Icon";
import { CATALOG_ORDERS, DEFAULT_CATALOG_SETTINGS, FEATURED_PERIODS, orderCatalog, parseCatalogSettings, type CatalogSettings } from "@/lib/catalog";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import type { SummaryMeta } from "@/lib/types";

type Book = Pick<SummaryMeta, "slug" | "title" | "titleUz" | "author" | "isFree" | "isExclusive" | "isPublished" | "sortOrder" | "createdAt">;
type Flags = Pick<Book, "isFree" | "isExclusive" | "sortOrder">;

const MIGRATION_HINT = "Supabase’da supabase/migrations/0008_catalog_merchandising.sql faylini ishga tushiring.";

export function CatalogAdmin({ local }: { local: Book[] }) {
  const supabase = getSupabaseBrowser();
  const [books, setBooks] = useState<Book[] | null>(supabase ? null : [...local].sort((a, b) => a.sortOrder - b.sortOrder));
  const [saved, setSaved] = useState<Record<string, Flags>>({});
  const [settings, setSettings] = useState<CatalogSettings>(DEFAULT_CATALOG_SETTINGS);
  const [savedSettings, setSavedSettings] = useState<string>(JSON.stringify(DEFAULT_CATALOG_SETTINGS));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!supabase) return;
    setError(null);
    const [{ data, error: e1 }, { data: setting }] = await Promise.all([
      supabase.from("summaries").select("*").order("sort_order").order("title"),
      supabase.from("site_settings").select("value").eq("key", "catalog").maybeSingle(),
    ]);
    if (e1) return setError(e1.message);
    const list: Book[] = (data ?? []).map((r) => ({
      slug: r.slug,
      title: r.title,
      titleUz: r.title_uz,
      author: r.author,
      isFree: !!r.is_free,
      isExclusive: !!r.is_exclusive,
      isPublished: !!r.is_published,
      sortOrder: r.sort_order ?? 100,
      createdAt: r.created_at,
    }));
    setBooks(list);
    setSaved(Object.fromEntries(list.map((b) => [b.slug, { isFree: b.isFree, isExclusive: b.isExclusive, sortOrder: b.sortOrder }])));
    const s = setting ? parseCatalogSettings(setting.value) : DEFAULT_CATALOG_SETTINGS;
    setSettings(s);
    setSavedSettings(JSON.stringify(s));
    if (data?.[0] && !("is_exclusive" in data[0])) setNotice(`“Eksklyuziv” ustuni hali yo‘q. ${MIGRATION_HINT}`);
  }, [supabase]);

  useEffect(() => {
    void load();
  }, [load]);

  // Manual positions are renumbered 10, 20, 30… on save.
  const numbered = useMemo(() => (books ?? []).map((b, i) => ({ ...b, sortOrder: (i + 1) * 10 })), [books]);
  const changed = numbered.filter((b) => {
    const s = saved[b.slug];
    return !s || s.isFree !== b.isFree || !!s.isExclusive !== !!b.isExclusive || s.sortOrder !== b.sortOrder;
  });
  const settingsChanged = JSON.stringify(settings) !== savedSettings;
  const dirty = !!supabase && (changed.length > 0 || settingsChanged);
  const preview = useMemo(() => orderCatalog(numbered.filter((b) => b.isPublished) as SummaryMeta[], settings.order), [numbered, settings.order]);

  const move = (i: number, d: -1 | 1) =>
    setBooks((list) => {
      if (!list || i + d < 0 || i + d >= list.length) return list;
      const next = [...list];
      [next[i], next[i + d]] = [next[i + d], next[i]];
      return next;
    });
  const patch = (slug: string, p: Partial<Book>) => setBooks((list) => list?.map((b) => (b.slug === slug ? { ...b, ...p } : b)) ?? list);
  const setFeatured = (p: Partial<CatalogSettings["featured"]>) => setSettings((s) => ({ ...s, featured: { ...s.featured, ...p } }));

  const save = async () => {
    if (!supabase || !dirty) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      for (const b of changed) {
        const { error: e } = await supabase.from("summaries").update({ is_free: b.isFree, is_exclusive: !!b.isExclusive, sort_order: b.sortOrder }).eq("slug", b.slug);
        if (e) throw new Error(/is_exclusive/.test(e.message) ? `${e.message}. ${MIGRATION_HINT}` : e.message);
      }
      if (settingsChanged) {
        const { error: e } = await supabase.from("site_settings").upsert({ key: "catalog", value: settings });
        if (e) throw new Error(/site_settings/.test(e.message) ? `${e.message}. ${MIGRATION_HINT}` : e.message);
      }
      await load();
      setNotice("Saqlandi. Saytda darhol ko‘rinadi.");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const freeCount = numbered.filter((b) => b.isFree && b.isPublished).length;
  const exclusiveCount = numbered.filter((b) => b.isExclusive && b.isPublished).length;

  return (
    <section className="catalog-admin" aria-labelledby="ca-title">
      <div className="va-head">
        <h2 className="h3" id="ca-title">
          <Icon name="grid" /> Katalog: tartib va tanlov
        </h2>
        <div className="row">
          {supabase && (
            <button type="button" className="btn btn-soft btn-sm" onClick={() => void load()} disabled={busy}>
              <Icon name="sync" size={16} /> Yangilash
            </button>
          )}
          <button type="button" className="btn btn-primary btn-sm" onClick={() => void save()} disabled={!supabase || !dirty || busy}>
            {busy ? "Saqlanmoqda…" : dirty ? `Saqlash (${changed.length + (settingsChanged ? 1 : 0)})` : "Saqlangan"}
          </button>
        </div>
      </div>

      {!supabase && <p className="alert alert-info">Demo rejim: o‘zgarishlarni saqlash uchun Supabase ulanishi kerak.</p>}
      {error && <p className="alert">{error}</p>}
      {notice && <p className="alert alert-info">{notice}</p>}

      <div className="ca-grid">
        <div className="panel ca-settings">
          <label className="field">
            <span className="field-label">Kutubxona tartibi</span>
            <select value={settings.order} onChange={(e) => setSettings((s) => ({ ...s, order: e.target.value as CatalogSettings["order"] }))}>
              {CATALOG_ORDERS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label} — {o.hint}
                </option>
              ))}
            </select>
          </label>

          <div className="ca-featured">
            <label className="field">
              <span className="field-label">Tanlangan kitob</span>
              <select value={settings.featured.slug ?? ""} onChange={(e) => setFeatured({ slug: e.target.value || null })}>
                <option value="">— Ko‘rsatilmaydi —</option>
                {numbered
                  .filter((b) => b.isPublished)
                  .map((b) => (
                    <option key={b.slug} value={b.slug}>
                      {b.titleUz || b.title}
                    </option>
                  ))}
              </select>
            </label>
            <label className="field">
              <span className="field-label">Bo‘lim</span>
              <select value={settings.featured.period} onChange={(e) => setFeatured({ period: e.target.value as CatalogSettings["featured"]["period"] })}>
                {FEATURED_PERIODS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field field-wide">
              <span className="field-label">Izoh (ixtiyoriy)</span>
              <input type="text" maxLength={200} placeholder="Bo‘sh qolsa, kitob shiori ko‘rsatiladi" value={settings.featured.note} onChange={(e) => setFeatured({ note: e.target.value })} />
            </label>
          </div>

          <p className="muted small">
            {freeCount} ta bepul · {exclusiveCount} ta eksklyuziv · saytdagi tartib: {preview.slice(0, 4).map((b) => b.titleUz || b.title).join(", ")}
            {preview.length > 4 ? "…" : ""}
          </p>
        </div>

        {books === null ? (
          <p className="muted">Yuklanmoqda…</p>
        ) : (
          <ol className="ca-list">
            {numbered.map((b, i) => (
              <li key={b.slug} className={b.isPublished ? undefined : "is-draft"}>
                <span className="ca-pos">{i + 1}</span>
                <span className="ca-title">
                  <strong>{b.titleUz || b.title}</strong>
                  <small>
                    {b.author}
                    {!b.isPublished && " · qoralama"}
                  </small>
                </span>
                <button type="button" className={`chip-btn${b.isFree ? " is-on" : ""}`} onClick={() => patch(b.slug, { isFree: !b.isFree })} aria-pressed={b.isFree} title="Bepul yoki Premium">
                  {b.isFree ? "Bepul" : "Premium"}
                </button>
                <button
                  type="button"
                  className={`chip-btn${b.isExclusive ? " is-on" : ""}`}
                  onClick={() => patch(b.slug, { isExclusive: !b.isExclusive })}
                  aria-pressed={!!b.isExclusive}
                  title="Eksklyuziv belgisi"
                >
                  <Icon name="sparkle" size={12} /> Eksklyuziv
                </button>
                <span className="ca-move">
                  <button type="button" className="icon-btn sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Yuqoriga">
                    <Icon name="chevron-up" size={16} />
                  </button>
                  <button type="button" className="icon-btn sm" onClick={() => move(i, 1)} disabled={i === numbered.length - 1} aria-label="Pastga">
                    <Icon name="chevron-down" size={16} />
                  </button>
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
      <p className="muted small">“Qo‘lda” tartibi shu ro‘yxat bo‘yicha. Boshqa tartiblarda ham bir guruh ichidagi ketma-ketlik shu ro‘yxatdan olinadi.</p>
    </section>
  );
}
