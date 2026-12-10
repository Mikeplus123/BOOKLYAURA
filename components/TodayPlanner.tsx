"use client";
// "Bugun": three daily rings (listen · practice · words), today's book, the week as mini rings,
// and "Navbatda" — the queue that fills the coming days. Plan + queue + words live in prefs
// (synced with the account). Bukla shows up only when there is something to celebrate or warn about.
import Link from "next/link";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { haptic } from "@/lib/native/haptics";
import { getState, setPlanDay, setQueue, useBookly, useTodayReward, type BooklyState } from "@/lib/store";
import { currentStreak, localDay } from "@/lib/streak";
import type { SummaryMeta } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { BookCover } from "./BookCover";
import { Bukla } from "./Bukla";
import { Icon } from "./Icon";
import { WeeklyRecap } from "./WeeklyRecap";
import { Sheet } from "./ui/Sheet";

const DAY_SHORT = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];
const DAY_LONG = ["Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba", "Yakshanba"];
const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
export const WORDS_GOAL = 5;
const FREE_QUEUE = 3;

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

export interface DayRings {
  listen: number;
  practice: number;
  words: number;
}

/** How much of each ring was closed on `day` (0…1). */
export function ringsFor(day: string, s: Pick<BooklyState, "progress" | "practice" | "prefs">): DayRings {
  let listen = 0;
  for (const p of Object.values(s.progress)) {
    if (p.completedAt && localDay(p.completedAt) === day) listen = 1;
    else if (localDay(p.updatedAt) === day) listen = Math.max(listen, p.percent / 100);
  }
  const practice = Object.values(s.practice).some((p) => localDay(p.completedAt) === day) ? 1 : 0;
  const words = Math.min(1, (s.prefs.words?.[day] ?? 0) / WORDS_GOAL);
  return { listen, practice, words };
}
const total = (r: DayRings) => (r.listen + r.practice + r.words) / 3;

export function TodayPlanner({ catalog }: { catalog: SummaryMeta[] }) {
  const { isPremium, user } = useAuth();
  const progress = useBookly((s) => s.progress);
  const practice = useBookly((s) => s.practice);
  const prefs = useBookly((s) => s.prefs);
  const reward = useTodayReward();
  const bySlug = useMemo(() => new Map(catalog.map((s) => [s.slug, s])), [catalog]);

  // Dates depend on the device clock → computed after mount (no hydration mismatch).
  const [today, setToday] = useState<string | null>(null);
  const [picker, setPicker] = useState<{ day: string | null } | null>(null);
  const [recap, setRecap] = useState(false);
  useEffect(() => setToday(localDay(new Date())), []);

  const suggestion = useMemo(() => {
    const inProgress = catalog
      .filter((s) => progress[s.slug] && !progress[s.slug].completedAt && progress[s.slug].percent > 0)
      .sort((a, b) => progress[b.slug].updatedAt.localeCompare(progress[a.slug].updatedAt))[0];
    return inProgress ?? catalog.find((s) => !progress[s.slug] && (s.isFree || isPremium)) ?? catalog.find((s) => !progress[s.slug]);
  }, [catalog, progress, isPremium]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const streak = useMemo(() => currentStreak(getState()), [progress, practice]);

  if (!today) return <section className="bugun bugun-skeleton" aria-hidden />;

  const state = { progress, practice, prefs };
  const plan = prefs.plan ?? {};
  const queue = (prefs.queue ?? []).filter((s) => bySlug.has(s) && !progress[s]?.completedAt);
  const todayDate = parseDay(today);
  const monday = addDays(todayDate, -weekday(todayDate));
  const week = Array.from({ length: 7 }, (_, i) => localDay(addDays(monday, i)));

  // Days without an explicit plan take the next book from the queue, in order.
  const schedule = new Map<string, SummaryMeta>();
  {
    let q = 0;
    for (let i = 0; i < 14; i++) {
      const d = localDay(addDays(todayDate, i));
      const explicit = plan[d] && bySlug.get(plan[d]);
      if (explicit) schedule.set(d, explicit);
      else if (q < queue.length) schedule.set(d, bySlug.get(queue[q++])!);
    }
  }
  const book = schedule.get(today) ?? suggestion;
  const bookProgress = book ? progress[book.slug] : undefined;
  const bookDone = Boolean(bookProgress?.completedAt);
  const canOpen = book ? book.isFree || isPremium : false;

  const rings = ringsFor(today, state);
  const allDone = rings.listen >= 1 && rings.practice >= 1 && rings.words >= 1;
  const atRisk = !streak.today && streak.days > 0 && new Date().getHours() >= 18;
  const isNew = Object.keys(progress).length === 0;
  const dateText = `${DAY_LONG[weekday(todayDate)]}, ${todayDate.getDate()}-${MONTHS[todayDate.getMonth()]}`;

  const pick = (slug: string | null) => {
    haptic("success");
    if (picker?.day) setPlanDay(picker.day, slug);
    else if (slug) setQueue([...queue, slug]);
    setPicker(null);
  };
  const move = (i: number, dir: -1 | 1) => {
    const next = [...queue];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    haptic("select");
    setQueue(next);
  };
  const queueFull = !isPremium && queue.length >= FREE_QUEUE;

  return (
    <section className="bugun" aria-labelledby="bugun-title">
      {/* ─── left: rings + today's book ─── */}
      <div className="bugun-main" style={book ? ({ ["--aura" as string]: book.coverColor } as CSSProperties) : undefined}>
        <header className="bugun-head">
          <div>
            <p className="today-date">{dateText}</p>
            <h2 id="bugun-title">Bugun</h2>
          </div>
          <span className={`streak-pill${streak.days > 0 ? " is-on" : ""}`} title="Kun ketma-ket">
            <Icon name="flame" size={16} /> {streak.days}
          </span>
        </header>

        {reward && (
          <div className="bugun-reward" role="status">
            <Bukla pose="trophy" size={64} />
            <p>
              <strong>+1 kun Premium!</strong> 7 kunlik seriya uchun sovg‘a. Barakalla!
            </p>
          </div>
        )}

        <div className="rings-row">
          <Rings rings={rings} />
          <ul className="ring-legend">
            <RingItem cls="r-listen" icon="headphones" label="Tinglash" value={rings.listen} hint="10 daqiqalik dars" />
            <RingItem cls="r-practice" icon="target" label="Mashq" value={rings.practice} hint="3 ta savol" />
            <RingItem cls="r-words" icon="sparkle" label="So‘zlar" value={rings.words} hint={`${Math.min(WORDS_GOAL, prefs.words?.[today] ?? 0)} / ${WORDS_GOAL} ta so‘z`} />
          </ul>
          {(allDone || atRisk || isNew) && (
            <div className="rings-bukla">
              <Bukla pose={allDone ? "cheering" : atRisk ? "sleeping" : "waving"} size={92} aura={book?.coverColor} />
              <span className="bukla-say">{allDone ? "Bugungi reja bajarildi!" : atRisk ? "Seriyangiz uzilmasin 🙏" : "Salom! Men Bukla."}</span>
            </div>
          )}
        </div>

        {book && (
          <div className="today-book">
            <Link href={`/s/${book.slug}`} className="today-cover" aria-label={book.titleUz || book.title}>
              <BookCover meta={book} size="sm" />
            </Link>
            <div className="today-info">
              <p className="today-kicker">{schedule.get(today) ? (bookDone ? "Tugatildi" : "Bugungi reja") : bookProgress ? "Davom eting" : "Bugun uchun tavsiya"}</p>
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
                <Link href={canOpen ? (bookDone ? `/s/${book.slug}/practice` : `/s/${book.slug}/learn`) : "/premium"} className={`btn ${canOpen ? "btn-primary" : "btn-gold"}`}>
                  <Icon name={canOpen ? "play" : "star"} size={17} />
                  {!canOpen ? "Premium bilan ochish" : bookDone ? (rings.practice < 1 ? "Mashqqa o‘tish" : "Takrorlash") : bookProgress ? "Davom etish" : "Boshlash"}
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ─── right: week + queue ─── */}
      <div className="bugun-side">
        <div className="side-head">
          <h3>Bu hafta</h3>
          <button type="button" className="link-btn" onClick={() => setRecap(true)}>
            Hafta yakuni <Icon name="arrow" size={15} />
          </button>
        </div>
        <ol className="week-rings">
          {week.map((d, i) => {
            const r = ringsFor(d, state);
            const planned = schedule.get(d);
            const future = d > today;
            return (
              <li key={d}>
                <button
                  type="button"
                  className={`wday${d === today ? " is-today" : ""}${future ? " is-future" : ""}`}
                  disabled={d < today}
                  aria-label={`${DAY_LONG[i]}${planned ? `: ${planned.titleUz || planned.title}` : ""}`}
                  onClick={() => {
                    haptic("select");
                    setPicker({ day: d });
                  }}
                >
                  <span className="wday-name">{DAY_SHORT[i]}</span>
                  <MiniRing value={d > today ? 0 : total(r)} done={total(r) >= 1} />
                  <span className="wday-num">{parseDay(d).getDate()}</span>
                  {planned && future && <span className="wday-dot" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ol>

        <div className="side-head">
          <h3>Navbatda</h3>
          <span className="muted small">{isPremium ? `${queue.length} ta` : `${queue.length} / ${FREE_QUEUE}`}</span>
        </div>
        {queue.length ? (
          <ol className="queue">
            {queue.map((slug, i) => {
              const b = bySlug.get(slug)!;
              const day = [...schedule.entries()].find(([, v]) => v.slug === slug)?.[0];
              const dayLabel = !day ? "" : day === today ? "Bugun" : day === localDay(addDays(todayDate, 1)) ? "Ertaga" : DAY_LONG[weekday(parseDay(day))];
              return (
                <li key={slug} className="q-item" style={{ ["--aura" as string]: b.coverColor } as CSSProperties}>
                  <BookCover meta={b} size="sm" />
                  <span className="q-text">
                    <strong>{b.titleUz || b.title}</strong>
                    <small>
                      {dayLabel && <b>{dayLabel}</b>} {b.durationMin} daq
                      {!b.isFree && !isPremium && " · ⭐ Premium"}
                    </small>
                  </span>
                  <span className="q-actions">
                    <button type="button" className="q-btn" aria-label="Yuqoriga" disabled={i === 0} onClick={() => move(i, -1)}>
                      <Icon name="chevron-down" size={16} style={{ transform: "rotate(180deg)" }} />
                    </button>
                    <button type="button" className="q-btn" aria-label="Pastga" disabled={i === queue.length - 1} onClick={() => move(i, 1)}>
                      <Icon name="chevron-down" size={16} />
                    </button>
                    <button type="button" className="q-btn" aria-label="Olib tashlash" onClick={() => setQueue(queue.filter((x) => x !== slug))}>
                      <Icon name="close" size={15} />
                    </button>
                  </span>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="queue-empty">Keyingi kunlar uchun kitoblarni qo‘shing — ular har kunga o‘zi taqsimlanadi.</p>
        )}
        {queueFull ? (
          <Link href="/premium" className="btn btn-ghost btn-sm btn-block queue-add">
            <Icon name="star" size={15} /> Premium bilan cheksiz navbat
          </Link>
        ) : (
          <button type="button" className="btn btn-soft btn-sm btn-block queue-add" onClick={() => setPicker({ day: null })}>
            <Icon name="plus" size={16} /> Kitob qo‘shish
          </button>
        )}
        {!user && <p className="muted small queue-note">Kirsangiz, reja barcha qurilmalaringizda bo‘ladi.</p>}
      </div>

      {picker && (
        <Sheet
          title={picker.day ? `${picker.day === today ? "Bugun" : DAY_LONG[weekday(parseDay(picker.day))]}: kitob tanlang` : "Navbatga qo‘shish"}
          onClose={() => setPicker(null)}
        >
          <ul className="pick-list">
            {catalog
              .filter((s) => picker.day || !queue.includes(s.slug))
              .map((s) => {
                const p = progress[s.slug];
                const chosen = picker.day ? plan[picker.day] === s.slug : false;
                return (
                  <li key={s.slug}>
                    <button type="button" className={`pick${chosen ? " is-on" : ""}`} onClick={() => pick(s.slug)}>
                      <BookCover meta={s} size="sm" />
                      <span className="pick-text">
                        <strong>{s.titleUz || s.title}</strong>
                        <small>
                          {s.author} · {s.durationMin} daq
                          {p?.completedAt ? " · tugatilgan" : p ? ` · ${Math.round(p.percent)}%` : ""}
                        </small>
                      </span>
                      {!s.isFree && !isPremium ? <Icon name="star" size={16} className="icon pick-star" /> : chosen ? <Icon name="check" size={18} /> : null}
                    </button>
                  </li>
                );
              })}
          </ul>
          {picker.day && plan[picker.day] && (
            <button type="button" className="btn btn-ghost btn-block" onClick={() => pick(null)}>
              Bu kun rejasini olib tashlash
            </button>
          )}
        </Sheet>
      )}

      {recap && <WeeklyRecap week={week} today={today} catalog={catalog} streak={streak.days} onClose={() => setRecap(false)} />}
    </section>
  );
}

function RingItem({ cls, icon, label, value, hint }: { cls: string; icon: string; label: string; value: number; hint: string }) {
  const done = value >= 1;
  return (
    <li className={`${cls}${done ? " is-done" : ""}`}>
      <span className="rl-dot">{done ? <Icon name="check" size={14} /> : <Icon name={icon} size={14} />}</span>
      <span>
        <strong>{label}</strong>
        <small>{done ? "Bajarildi" : hint}</small>
      </span>
    </li>
  );
}

const C = (r: number) => 2 * Math.PI * r;
function Rings({ rings }: { rings: DayRings }) {
  const items: [keyof DayRings, number, string][] = [
    ["listen", 50, "r-listen"],
    ["practice", 37, "r-practice"],
    ["words", 24, "r-words"],
  ];
  return (
    <svg className="rings" viewBox="0 0 120 120" role="img" aria-label={`Tinglash ${Math.round(rings.listen * 100)}%, mashq ${Math.round(rings.practice * 100)}%, so‘zlar ${Math.round(rings.words * 100)}%`}>
      {items.map(([k, r, cls]) => (
        <g key={k} className={cls}>
          <circle cx="60" cy="60" r={r} className="ring-track" />
          <circle
            cx="60"
            cy="60"
            r={r}
            className={`ring-fill${rings[k] >= 1 ? " is-done" : ""}`}
            strokeDasharray={C(r)}
            strokeDashoffset={C(r) * (1 - Math.max(rings[k] > 0 ? 0.04 : 0, rings[k]))}
            transform="rotate(-90 60 60)"
          />
        </g>
      ))}
    </svg>
  );
}

function MiniRing({ value, done }: { value: number; done: boolean }) {
  const r = 13;
  return (
    <svg className={`mini-ring${done ? " is-done" : ""}`} viewBox="0 0 34 34" aria-hidden>
      <circle cx="17" cy="17" r={r} className="ring-track" />
      {value > 0 && <circle cx="17" cy="17" r={r} className="ring-fill" strokeDasharray={C(r)} strokeDashoffset={C(r) * (1 - Math.max(0.06, value))} transform="rotate(-90 17 17)" />}
      {done && <path d="M11.5 17.5l3.5 3.5 7-7.5" className="mini-check" />}
    </svg>
  );
}
