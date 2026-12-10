import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_CATALOG_SETTINGS, orderCatalog, parseCatalogSettings } from "../lib/catalog.ts";
import { normalizeMode, type SummaryMeta } from "../lib/types.ts";
import { readdirSync, readFileSync } from "node:fs";

const book = (slug: string, sortOrder: number, isFree: boolean, createdAt?: string) => ({ slug, title: slug, sortOrder, isFree, createdAt }) as SummaryMeta;
const list = [book("c", 30, false, "2026-03-01"), book("a", 10, true, "2026-01-01"), book("d", 40, true, "2026-04-01"), book("b", 20, false, "2026-02-01")];
const slugs = (l: SummaryMeta[]) => l.map((s) => s.slug).join("");

test("orderCatalog presets keep manual order inside each group", () => {
  assert.equal(slugs(orderCatalog(list, "manual")), "abcd");
  assert.equal(slugs(orderCatalog(list, "newest")), "dcba");
  assert.equal(slugs(orderCatalog(list, "free-first")), "adbc");
  assert.equal(slugs(orderCatalog(list, "premium-first")), "bcad");
  // Without dates a higher manual number counts as newer.
  assert.equal(slugs(orderCatalog(list.map((s) => ({ ...s, createdAt: undefined })), "newest")), "dcba");
});

test("parseCatalogSettings fills defaults and rejects junk", () => {
  assert.deepEqual(parseCatalogSettings(null), { ...DEFAULT_CATALOG_SETTINGS, featured: { ...DEFAULT_CATALOG_SETTINGS.featured, slug: null } });
  const s = parseCatalogSettings({ order: "free-first", featured: { slug: "x", period: "month", note: "n".repeat(300) } });
  assert.equal(s.order, "free-first");
  assert.equal(s.featured.period, "month");
  assert.equal(s.featured.note.length, 200);
  assert.equal(parseCatalogSettings({ order: "bogus" }).order, "manual");
  assert.equal(parseCatalogSettings({ featured: { slug: "" } }).featured.slug, null);
});

test("launch lineup: 5 free books, the 3 originals exclusive", () => {
  const dir = new URL("../content/summaries/", import.meta.url);
  const LOCAL_SUMMARIES = readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(new URL(f, dir), "utf8")) as SummaryMeta & { slug: string });
  const free = LOCAL_SUMMARIES.filter((s) => s.isFree).map((s) => s.slug).sort();
  assert.deepEqual(free, ["7-habits-of-highly-effective-people", "atomic-habits", "how-to-win-friends-and-influence-people", "rich-dad-poor-dad", "the-psychology-of-money"]);
  const exclusive = LOCAL_SUMMARIES.filter((s) => s.isExclusive).map((s) => s.slug).sort();
  assert.deepEqual(exclusive, ["7-habits-of-highly-effective-people", "atomic-habits", "how-to-win-friends-and-influence-people"]);
});

test("retired bilingual mode reads as a single language", () => {
  assert.equal(normalizeMode("bilingual"), "english");
  assert.equal(normalizeMode("uzbek"), "uzbek");
  assert.equal(normalizeMode(undefined), "english");
});
