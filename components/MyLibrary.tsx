"use client";
// "Kitoblarim": the learner's own shelf, in three tabs that each say what they hold.
import Link from "next/link";
import { useMemo, useState } from "react";
import { getState, useBookly } from "@/lib/store";
import { currentStreak } from "@/lib/streak";
import type { SummaryMeta } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { Icon } from "./Icon";
import { SummaryCard } from "./SummaryCard";

type Tab = "reading" | "later" | "done";

const TABS: { id: Tab; label: string; hint: string; empty: string }[] = [
  { id: "reading", label: "O‘qilmoqda", hint: "Boshlagan kitoblaringiz — to‘xtagan joyingizdan davom etasiz.", empty: "Hali boshlangan kitob yo‘q." },
  { id: "later", label: "Keyinroq", hint: "«Keyinroq o‘qish» tugmasi bilan qo‘shgan kitoblaringiz.", empty: "Kitob sahifasida «Keyinroq o‘qish» ni bosing — shu yerda turadi." },
  { id: "done", label: "Tugatilgan", hint: "Oxirigacha o‘qigan kitoblaringiz. Mashqni istalgan vaqt takrorlang.", empty: "Tugatilgan kitob hali yo‘q." },
];

export function MyLibrary({ catalog }: { catalog: SummaryMeta[] }) {
  const { enabled, user, isPremium, loading, signInWithGoogle } = useAuth();
  const progress = useBookly((s) => s.progress);
  const library = useBookly((s) => s.library);
  const practice = useBookly((s) => s.practice);

  const bySlug = useMemo(() => new Map(catalog.map((s) => [s.slug, s])), [catalog]);

  const lists = useMemo(() => {
    const reading = Object.entries(progress)
      .filter(([slug, p]) => !p.completedAt && p.percent > 0 && bySlug.has(slug))
      .sort((a, b) => b[1].updatedAt.localeCompare(a[1].updatedAt))
      .map(([slug]) => bySlug.get(slug)!);
    const later = Object.entries(library)
      .filter(([slug, l]) => l.saved && bySlug.has(slug))
      .sort((a, b) => b[1].updatedAt.localeCompare(a[1].updatedAt))
      .map(([slug]) => bySlug.get(slug)!);
    const done = Object.entries(progress)
      .filter(([slug, p]) => p.completedAt && bySlug.has(slug))
      .sort((a, b) => (b[1].completedAt ?? "").localeCompare(a[1].completedAt ?? ""))
      .map(([slug]) => bySlug.get(slug)!);
    return { reading, later, done } as Record<Tab, SummaryMeta[]>;
  }, [progress, library, bySlug]);

  const firstNonEmpty = TABS.find((t) => lists[t.id].length)?.id ?? "reading";
  const [picked, setPicked] = useState<Tab | null>(null);
  const tab = picked ?? firstNonEmpty;

  const minutes = lists.done.reduce((acc, s) => acc + s.durationMin, 0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const streak = useMemo(() => currentStreak(getState()), [progress, practice]);
  const suggestion = catalog.find((s) => !progress[s.slug] && (s.isFree || isPremium));
  const total = lists.reading.length + lists.later.length + lists.done.length;
  const active = TABS.find((t) => t.id === tab)!;

  return (
    <div className="me">
      {enabled && !user && !loading && (
        <div className="me-signin">
          <p>
            <strong>Kitoblaringiz faqat shu qurilmada.</strong> Kirsangiz, ular telefon va kompyuterda bir xil bo‘ladi.
          </p>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => signInWithGoogle("/me")}>
            <Icon name="google" size={18} /> Kirish
          </button>
        </div>
      )}

      {total === 0 ? (
        <div className="empty">
          <span className="empty-emoji" aria-hidden>
            📚
          </span>
          <h2 className="h3">Hali kitob boshlanmagan</h2>
          <p>Birinchi kitobni boshlang — u shu yerda paydo bo‘ladi.</p>
          {suggestion && (
            <Link href={`/s/${suggestion.slug}`} className="btn btn-primary">
              <Icon name="play" /> {suggestion.titleUz || suggestion.title}
            </Link>
          )}
        </div>
      ) : (
        <>
          <section className="stats stats-3" aria-label="Natijalar">
            <div className={`stat stat-streak${streak.days > 0 ? " is-on" : ""}`}>
              <strong>
                <Icon name="flame" size={22} /> {streak.days}
              </strong>
              <span>{streak.today ? "kun ketma-ket · bugun bajarildi" : "kun ketma-ket"}</span>
            </div>
            <div className="stat">
              <strong>{lists.done.length}</strong>
              <span>kitob tugatildi</span>
            </div>
            <div className="stat">
              <strong>{minutes}</strong>
              <span>daqiqa o‘rganildi</span>
            </div>
          </section>

          <div className="shelf-tabs" role="tablist" aria-label="Kitoblarim">
            {TABS.map((t) => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`shelf-tab${tab === t.id ? " is-on" : ""}`} onClick={() => setPicked(t.id)}>
                {t.label}
                <span className="chip-count">{lists[t.id].length}</span>
              </button>
            ))}
          </div>
          <p className="shelf-hint">{active.hint}</p>

          {lists[tab].length ? (
            <div className="grid-cards" role="tabpanel">
              {lists[tab].map((s) => (
                <SummaryCard key={s.slug} meta={s} />
              ))}
            </div>
          ) : (
            <p className="muted shelf-empty" role="tabpanel">
              {active.empty}{" "}
              <Link href="/library" className="link-arrow">
                Kutubxona <Icon name="arrow" size={16} />
              </Link>
            </p>
          )}
        </>
      )}
    </div>
  );
}
