"use client";
import Link from "next/link";
import { useBookly } from "@/lib/store";
import type { SummaryMeta } from "@/lib/types";
import { LANG_LABEL, LEVELS, TOPICS, topicLabel } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { BookCover } from "./BookCover";
import { Icon } from "./Icon";

export function SummaryCard({ meta }: { meta: SummaryMeta }) {
  const progress = useBookly((s) => s.progress[meta.slug]);
  const done = Boolean(progress?.completedAt);
  const pct = done ? 100 : Math.round(progress?.percent ?? 0);
  const { isPremium } = useAuth();
  const topic = TOPICS.find((t) => t.id === meta.topic);
  const level = LEVELS.find((l) => l.id === meta.level);

  return (
    <Link href={`/s/${meta.slug}`} className="card" style={{ ["--aura" as string]: meta.coverColor }} aria-label={`${meta.titleUz || meta.title} — ${meta.author}`}>
      <div className="card-cover">
        <BookCover meta={meta} size="md" />
        {/* Premium books carry a gold star (an invitation, not a lock). Members don't need the "free" label. */}
        {!meta.isFree ? (
          <span className="badge badge-premium badge-star">
            <Icon name="star" size={12} /> Premium
          </span>
        ) : (
          !isPremium && <span className="badge badge-free">Bepul</span>
        )}
        {meta.isExclusive && (
          <span className="badge badge-exclusive" title="Faqat Bookly’da">
            <Icon name="sparkle" size={12} /> Eksklyuziv
          </span>
        )}
      </div>
      <div className="card-body">
        <p className="card-topic">
          {topic && <Icon name={topic.icon} size={13} />} {topicLabel(meta.topic)}
        </p>
        <h3 className="card-title">{meta.titleUz || meta.title}</h3>
        <p className="card-author">{meta.author}</p>
        <ul className="card-facts" aria-label="Kitob haqida">
          <li title="Davomiyligi">
            <Icon name="clock" size={14} /> {meta.durationMin} daq
          </li>
          {level && (
            <li title={`Ingliz tili darajasi: ${level.uz}`}>
              <b>{level.cefr}</b> {level.uz}
            </li>
          )}
          {meta.rating && meta.rating.count > 0 && (
            <li className="card-rating" aria-label={`Baho ${meta.rating.avg.toFixed(1)}, ${meta.rating.count} ta`}>
              <Icon name="star" size={13} /> {meta.rating.avg.toFixed(1)}
            </li>
          )}
        </ul>
        <div className="card-foot">
          <span className="card-langs" aria-label="Tillar">
            <Icon name="headphones" size={14} /> {meta.languages.map((l) => LANG_LABEL[l]).join(" · ")}
          </span>
          {done && (
            <span className="card-progress is-done">
              <Icon name="check" size={14} /> Tugatildi
            </span>
          )}
        </div>
        {!done && pct > 0 && (
          <span className="card-bar" aria-label={`${pct}% o‘qildi`}>
            <span style={{ width: `${pct}%` }} />
          </span>
        )}
      </div>
    </Link>
  );
}
