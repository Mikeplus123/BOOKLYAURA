import type { Metadata } from "next";
import { MyLibrary } from "@/components/MyLibrary";
import { getCatalog } from "@/lib/content";

export const metadata: Metadata = { title: "Kitoblarim", robots: { index: false } };

export default async function MePage() {
  const catalog = await getCatalog();
  return (
    <main id="main" className="container page">
      <header className="page-head">
        <h1 className="page-title">Kitoblarim</h1>
      </header>
      <MyLibrary catalog={catalog} />
    </main>
  );
}
