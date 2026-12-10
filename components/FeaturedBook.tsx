import Link from "next/link";
import { featuredLabel, type CatalogSettings } from "@/lib/catalog";
import type { SummaryMeta } from "@/lib/types";
import { topicLabel } from "@/lib/types";
import { BookCover } from "./BookCover";
import { Icon } from "./Icon";

/** "Hafta kitobi" / "Oy kitobi" highlight, chosen by admins in /admin → Katalog. */
export function FeaturedBook({ book, settings, compact = false }: { book: SummaryMeta; settings: CatalogSettings; compact?: boolean }) {
  const label = featuredLabel(settings.featured.period);
  const note = settings.featured.note.trim() || book.tagline;
  return (
    <section className={`featured${compact ? " featured-compact" : ""}`} aria-labelledby="featured-title" style={{ ["--aura" as string]: book.coverColor }}>
      <Link href={`/s/${book.slug}`} className="featured-cover" tabIndex={-1} aria-hidden="true">
        <BookCover meta={book} size={compact ? "sm" : "md"} />
      </Link>
      <div className="featured-copy">
        <p className="featured-eyebrow">
          <Icon name="sparkle" size={14} /> {label}
        </p>
        <h2 className="featured-title" id="featured-title">
          <Link href={`/s/${book.slug}`}>{book.titleUz || book.title}</Link>
        </h2>
        <p className="featured-author">
          {book.author} · {topicLabel(book.topic)} · {book.durationMin} daq
        </p>
        {note && <p className="featured-note">{note}</p>}
        <div className="featured-badges">
          {book.isFree ? (
            <span className="badge badge-free">Bepul</span>
          ) : (
            <span className="badge badge-premium badge-star">
              <Icon name="star" size={12} /> Premium
            </span>
          )}
          {book.isExclusive && (
            <span className="badge badge-exclusive">
              <Icon name="sparkle" size={12} /> Eksklyuziv
            </span>
          )}
        </div>
        <Link href={`/s/${book.slug}`} className="btn btn-primary">
          <Icon name="play" /> Boshlash
        </Link>
      </div>
    </section>
  );
}
