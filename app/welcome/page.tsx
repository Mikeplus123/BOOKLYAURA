import type { Metadata } from "next";
import { Welcome } from "@/components/onboarding/Welcome";
import { getCatalog } from "@/lib/content";

export const metadata: Metadata = { title: "Xush kelibsiz", robots: { index: false } };

export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [{ next }, catalog] = await Promise.all([searchParams, getCatalog()]);
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/welcome") ? next : "/library";
  return (
    <main id="main">
      <Welcome catalog={catalog} next={safeNext} />
    </main>
  );
}
