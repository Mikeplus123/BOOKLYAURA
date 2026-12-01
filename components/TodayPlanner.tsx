"use client";
// "Bugun": one week strip + one book card. Tap a day → see or plan the book for that day.
// The plan lives in prefs (synced with the account), so there is nothing else to set up.
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { haptic } from "@/lib/native/haptics";
import { getState, setPlanDay, useBookly } from "@/lib/store";
import { activeDays, currentStreak, localDay } from "@/lib/streak";
import type { SummaryMeta } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { BookCover } from "./BookCover";
import { Icon } from "./Icon";
import { Sheet } from "./ui/Sheet";

const DAY_SHORT = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];
const DAY_LONG = ["Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba", "Yakshanba"];
const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];

const parseDay = (d: string) => {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(y, m - 1, day);
};
const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
const weekday = (d: Date) => (d.getDay() + 6) % 7; // Monday = 0

export function TodayPlanner({ catalog }: { catalog: SummaryMeta[] }) {
  const { isPremium } = useAuth();
  const progress = useBookly((s) => s.progress);
  const practice = useBookly((s) => s.practice);
  const plan = useBookly((s) => s.prefs.plan);
  const bySlug = useMemo(() => new Map(catalog.map((s) => [s.slug, s])), [catalog]);

  // Dates depend on the device clock, so they are computed after mount (no hydration mismatch).
  const [today, setToday] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [week, setWeek] = useState(0);
  const [picking, setPicking] = useState(false);
  useEffect(() => {
    const t = localDay(new Date());
    setToday(t);
    setSelected(t);
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const done = useMemo(() => activeDays(getState()), [progress, practice]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const streak = useMemo(() => currentStreak(getState()), [progress, practice]);

  // Today with no plan: suggest the book in progress, else the first one not started yet.
  const suggestion = useSuggestion(catalog, progress, isPremium);

  if (!today || !selected) return <section className="today today-skeleton" aria-hidden />;

  const todayDate = parseDay(today);
  const monday = addDays(todayDate, -weekday(todayDate) + week * 7);
  const days = Array.from({ length: 7 }, (_, i) => localDay(addDays(monday, i)));
  const sel = parseDay(selected);
  const isToday = selected === today;
  const isPast = selected < today;

  const plannedSlug = plan?.[selected];
  const planned = plannedSlug ? bySlug.get(plannedSlug) : undefined;
  const book = planned ?? (isToday ? suggestion : undefined);
  const bookProgress = book ? progress[book.slug] : undefined;
  const bookDone = Boolean(bookProgress?.completedAt);
  const canOpen = book ? book.isFree || isPremium : false;

  const label = isToday ? "Bugun" : selected === localDay(addDays(todayDate, 1)) ? "Ertaga" : DAY_LONG[weekday(sel)];
  const dateText = `${DAY_LONG[weekday(sel)]}, ${sel.getDate()}-${MONTHS[sel.getMonth()]}`;
  const finished = Object.values(progress).filter((p) => p.completedAt).length;

  const pick = (slug: string | null) => {
    haptic("success");
    setPlanDay(selected, slug);
    setPicking(false);
  };

  return (
    <section className="today" aria-labelledby="today-title">
      <header className="today-head">
        <div>
          <p className="today-date">{dateText}</p>
          <h2 id="today-title">{label}</h2>
        </div>
        <div className="today-stats">
          <span className={`streak-pill${streak.days > 0 ? " is-on" : ""}`} title="Kun ketma-ket">
            <Icon name="flame" size={16} /> {streak.days}
          </span>
          {finished > 0 && (
            <span className="today-done" title="Tugatilgan kitoblar">
              <Icon name="check" size={15} /> {finished}
            </span>
          )}
        </div>
      </header>

      <div className="week">
        <button type="button" className="week-nav" aria-label="Oldingi hafta" disabled={week <= -1} onClick={() => setWeek((w) => w - 1)}>
          <Icon name="back" size={18} />
        </button>
        <ol className="week-days">
          {days.map((d, i) => {
            const date = parseDay(d);
            const cls = [
              "day",
              d === today && "is-today",
              d === selected && "is-sel",
              done.has(d) && "is-done",
              plan?.[d] && bySlug.has(plan[d]) && "has-plan",
              d < today && "is-past",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <li key={d}>
                <button
                  type="button"
                  className={cls}
                  aria-pressed={d === selected}
                  aria-label={`${DAY_LONG[i]}, ${date.getDate()}-${MONTHS[date.getMonth()]}${done.has(d) ? ", bajarildi" : ""}${plan?.[d] ? ", reja bor" : ""}`}
                  onClick={() => {
                    haptic("select");
                    setSelected(d);
                  }}
                >
                  <span className="day-name">{DAY_SHORT[i]}</span>
                  <span className="day-num">{done.has(d) ? <Icon name="check" size={16} /> : date.getDate()}</span>
                  <span className="day-dot" aria-hidden />
                </button>
              </li>
            );
          })}
        </ol>
        <button type="button" className="week-nav" aria-label="Keyingi hafta" disabled={week >= 4} onClick={() => setWeek((w) => w + 1)}>
          <Icon name="chevron" size={18} />
        </button>
      </div>

      {book ? (
        <div className="today-book">
          <Link href={`/s/${book.slug}`} className="today-cover" aria-label={book.titleUz || book.title}>
            <BookCover meta={book} size="sm" />
          </Link>
          <div className="today-info">
            <p className="today-kicker">{planned ? (bookDone ? "Tugatildi" : "Reja") : bookProgress ? "Davom eting" : "Tavsiya"}</p>
            <h3>{book.titleUz || book.title}</h3>
            <p className="today-meta">
              {book.author} · {book.durationMin} daq
            </p>
            {bookProgress && !bookDone && (
              <span className="card-bar">
                <span style={{ width: `${Math.round(bookProgress.percent)}%` }} />
              </span>
            )}
            <div className="today-actions">
              {!isPast && (
                <Link href={canOpen ? `/s/${book.slug}/learn` : `/s/${book.slug}`} className="btn btn-primary btn-sm">
                  {canOpen ? <Icon name="play" size={16} /> : <Icon name="star" size={16} />}
                  {bookDone ? "Qayta tinglash" : bookProgress ? "Davom etish" : canOpen ? "Boshlash" : "Premium"}
                </Link>
              )}
              {!isPast && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPicking(true)}>
                  {planned ? "Almashtirish" : "Rejalash"}
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="today-empty">
          <Icon name="calendar" size={22} />
          <p>{isPast ? "Bu kunda reja bo‘lmagan." : "Bu kun uchun kitob tanlang — 7 daqiqa kifoya."}</p>
          {!isPast && (
            <button type="button" className="btn btn-soft btn-sm" onClick={() => setPicking(true)}>
              <Icon name="plus" size={16} /> Kitob tanlash
            </button>
          )}
        </div>
      )}

      {picking && (
        <Sheet title={`${label}: kitob tanlang`} onClose={() => setPicking(false)}>
          <ul className="pick-list">
            {catalog.map((s) => {
              const p = progress[s.slug];
              const locked = !s.isFree && !isPremium;
              return (
                <li key={s.slug}>
                  <button type="button" className={`pick${plannedSlug === s.slug ? " is-on" : ""}`} onClick={() => pick(s.slug)}>
                    <BookCover meta={s} size="sm" />
                    <span className="pick-text">
                      <strong>{s.titleUz || s.title}</strong>
                      <small>
                        {s.author} · {s.durationMin} daq
                        {p?.completedAt ? " · tugatilgan" : p ? ` · ${Math.round(p.percent)}%` : ""}
                      </small>
                    </span>
                    {locked ? <Icon name="star" size={16} className="icon pick-star" /> : plannedSlug === s.slug ? <Icon name="check" size={18} /> : null}
                  </button>
                </li>
              );
            })}
          </ul>
          {plannedSlug && (
            <button type="button" className="btn btn-ghost btn-block" onClick={() => pick(null)}>
              Rejani olib tashlash
            </button>
          )}
        </Sheet>
      )}
    </section>
  );
}

function useSuggestion(catalog: SummaryMeta[], progress: ReturnType<typeof getState>["progress"], isPremium: boolean): SummaryMeta | undefined {
  return useMemo(() => {
    const inProgress = catalog
      .filter((s) => progress[s.slug] && !progress[s.slug].completedAt && progress[s.slug].percent > 0)
      .sort((a, b) => progress[b.slug].updatedAt.localeCompare(progress[a.slug].updatedAt))[0];
    return inProgress ?? catalog.find((s) => !progress[s.slug] && (s.isFree || isPremium)) ?? catalog.find((s) => !progress[s.slug]);
  }, [catalog, progress, isPremium]);
}
