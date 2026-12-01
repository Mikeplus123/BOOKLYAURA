"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { SummaryMeta } from "@/lib/types";
import { LEVELS, TOPICS } from "@/lib/types";
import { Icon } from "./Icon";
import { SummaryCard } from "./SummaryCard";
import { Dropdown } from "./ui/Dropdown";
import { Bukla } from "./Bukla";

const normalize = (s: string) => s.toLowerCase().replace(/[‘’ʻʼ']/g, "").normalize("NFKD");

export function LibraryBrowser({ catalog, initialTopic }: { catalog: SummaryMeta[]; initialTopic?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState<string | null>(TOPICS.some((t) => t.id === initialTopic) ? initialTopic! : null);
  const [level, setLevel] = useState<string | null>(null);
  const [freeOnly, setFreeOnly] = useState(false);

  const chooseTopic = (id: string | null) => {
    setTopic(id);
    router.replace(id ? `${pathname}?topic=${id}` : pathname, { scroll: false });
  };

  const results = useMemo(() => {
    const q = normalize(query.trim());
    return catalog.filter((s) => {
      if (topic && s.topic !== topic) return false;
      if (level && s.level !== level) return false;
      if (freeOnly && !s.isFree) return false;
      if (!q) return true;
      return normalize([s.title, s.titleUz, s.author, s.tagline].join(" ")).includes(q);
    });
  }, [catalog, query, topic, level, freeOnly]);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of catalog) m.set(s.topic, (m.get(s.topic) ?? 0) + 1);
    return m;
  }, [catalog]);

  const hasFilters = Boolean(query || topic || level || freeOnly);

  // Topic row scrolls sideways; fade + arrows show only where there is more to see.
  const scroller = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });
  const updateEdges = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft > 4, end: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);
  useEffect(() => {
    updateEdges();
    window.addEventListener("resize", updateEdges);
    return () => window.removeEventListener("resize", updateEdges);
  }, [updateEdges]);
  const nudge = (dir: number) => scroller.current?.scrollBy({ left: dir * 240, behavior: "smooth" });

  return (
    <div className="library">
      <div className="search">
        <Icon name="search" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Kitob, muallif yoki mavzu bo‘yicha qidiring"
          aria-label="Qidirish"
        />
        {query && (
          <button type="button" className="icon-btn sm" aria-label="Tozalash" onClick={() => setQuery("")}>
            <Icon name="close" />
          </button>
        )}
      </div>

      <div className="filter-bar">
        <div className="filter-fixed">
          <Dropdown
            label="Daraja"
            icon={<Icon name="level" size={16} />}
            value={level ?? ""}
            onChange={(v) => setLevel(v || null)}
            options={[{ value: "", label: "Daraja" }, ...LEVELS.map((l) => ({ value: l.id, label: `${l.cefr} · ${l.uz}`, hint: l.en }))]}
          />
          <button type="button" className={`fchip${freeOnly ? " is-on" : ""}`} aria-pressed={freeOnly} onClick={() => setFreeOnly((v) => !v)}>
            {freeOnly && <Icon name="check" size={15} />}
            Bepul
          </button>
          <span className="filter-sep" aria-hidden />
        </div>
        <div className={`topic-scroll${edges.start ? " fade-start" : ""}${edges.end ? " fade-end" : ""}`}>
          <div className="topic-row" role="group" aria-label="Mavzu bo‘yicha saralash" ref={scroller} onScroll={updateEdges}>
            <button type="button" className={`fchip${topic === null ? " is-on" : ""}`} aria-pressed={topic === null} onClick={() => chooseTopic(null)}>
              <Icon name="grid" size={16} /> Barchasi
            </button>
            {TOPICS.filter((t) => counts.get(t.id)).map((t) => (
              <button key={t.id} type="button" className={`fchip${topic === t.id ? " is-on" : ""}`} aria-pressed={topic === t.id} onClick={() => chooseTopic(topic === t.id ? null : t.id)}>
                <Icon name={t.icon} size={16} /> {t.uz}
              </button>
            ))}
          </div>
          {edges.start && (
            <button type="button" className="topic-arrow is-start" aria-label="Orqaga" onClick={() => nudge(-1)}>
              <Icon name="back" size={16} />
            </button>
          )}
          {edges.end && (
            <button type="button" className="topic-arrow is-end" aria-label="Oldinga" onClick={() => nudge(1)}>
              <Icon name="chevron" size={16} />
            </button>
          )}
        </div>
      </div>

      <div className="result-line">
        <span className="result-count" aria-live="polite">
          {results.length} ta kitob
        </span>
        {hasFilters && (
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setQuery("");
              chooseTopic(null);
              setLevel(null);
              setFreeOnly(false);
            }}
          >
            Tozalash
          </button>
        )}
      </div>

      {results.length > 0 ? (
        <div className="grid-cards">
          {results.map((s) => (
            <SummaryCard key={s.slug} meta={s} />
          ))}
        </div>
      ) : (
        <div className="empty">
          <div className="empty-bukla">
            <Bukla pose={catalog.length === 0 ? "sleeping" : "confused"} size={110} />
          </div>
          <h3>{catalog.length === 0 ? "Kutubxona tez orada to‘ladi" : "Hech narsa topilmadi"}</h3>
          <p>{catalog.length === 0 ? "Birinchi darslar tayyorlanmoqda. Yangiliklarni kuzatib boring!" : "Boshqa so‘z bilan qidirib ko‘ring yoki filtrlarni tozalang."}</p>
        </div>
      )}

      <p className="library-note">
        Har hafta yangi darslar qo‘shiladi. Qaysi kitobni ko‘rishni xohlaysiz? Bizga Telegram orqali yozing.
      </p>
    </div>
  );
}
