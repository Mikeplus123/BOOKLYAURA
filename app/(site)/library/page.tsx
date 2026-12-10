import type { Metadata } from "next";
import { FeaturedBook } from "@/components/FeaturedBook";
import { LibraryBrowser } from "@/components/LibraryBrowser";
import { getCatalog, getFeatured } from "@/lib/content";

export const metadata: Metadata = {
  title: "Kutubxona",
  description: "Shaxsiy rivojlanish, o‘qish odatlari, samaradorlik, muloqot va biznes bo‘yicha qisqa darslar.",
};

export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const [{ topic }, catalog, featured] = await Promise.all([searchParams, getCatalog(), getFeatured()]);
  return (
    <main id="main" className="container page">
      <header className="page-head">
        <p className="eyebrow">Kutubxona</p>
        <h1 className="page-title">Bugun nimani o‘rganamiz?</h1>
        <p className="page-lead">Har bir dars ~10 daqiqa: asosiy g‘oyalar, hayotiy misol va bitta amaliy qadam.</p>
      </header>
      {featured && <FeaturedBook book={featured.book} settings={featured.settings} compact />}
      <LibraryBrowser catalog={catalog} initialTopic={topic} />
    </main>
  );
}
