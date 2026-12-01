"use client";
// Landing hero art: three real covers fanned out in 3D over a slow aurora glow.
// Desktop: the fan tilts with the mouse. Tap / click a cover to flip it and see what is inside.
import Link from "next/link";
import { useRef, useState, type CSSProperties } from "react";
import { BookCover } from "@/components/BookCover";
import { Icon } from "@/components/Icon";
import { haptic } from "@/lib/native/haptics";
import { LEVELS, topicLabel, type SummaryMeta } from "@/lib/types";

const SLOTS = ["is-left", "is-center", "is-right"];

export function CoverFan({ books }: { books: SummaryMeta[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [flipped, setFlipped] = useState<number | null>(null);
  const picks = books.slice(0, 3);
  // Put the most eye-catching (first) book in the middle.
  const ordered = picks.length === 3 ? [picks[1], picks[0], picks[2]] : picks;

  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.setProperty("--ry", `${(x * 14).toFixed(2)}deg`);
    ref.current.style.setProperty("--rx", `${(-y * 10).toFixed(2)}deg`);
  };
  const onLeave = () => {
    ref.current?.style.setProperty("--ry", "0deg");
    ref.current?.style.setProperty("--rx", "0deg");
  };

  if (!ordered.length) return null;
  const center = ordered[Math.floor(ordered.length / 2)];

  return (
    <div className="fan" ref={ref} onPointerMove={onMove} onPointerLeave={onLeave} style={{ ["--aura" as string]: center.coverColor } as CSSProperties}>
      <div className="fan-aura" aria-hidden>
        <span />
        <span />
        <span />
      </div>
      <div className="fan-stage">
        {ordered.map((b, i) => {
          const level = LEVELS.find((l) => l.id === b.level);
          const isFlipped = flipped === i;
          return (
            <div key={b.slug} className={`fan-card ${SLOTS[ordered.length === 3 ? i : 1]}${isFlipped ? " is-flipped" : ""}`} style={{ ["--aura" as string]: b.coverColor } as CSSProperties}>
              <button
                type="button"
                className="fan-inner"
                aria-label={`${b.titleUz || b.title} — ${isFlipped ? "muqovaga qaytish" : "nima borligini ko‘rish"}`}
                aria-pressed={isFlipped}
                onClick={() => {
                  haptic("select");
                  setFlipped(isFlipped ? null : i);
                }}
              >
                <span className="fan-face fan-front">
                  <BookCover meta={b} size="lg" />
                </span>
                <span className="fan-face fan-back">
                  <small>{topicLabel(b.topic)}</small>
                  <strong>{b.titleUz || b.title}</strong>
                  <em>{b.author}</em>
                  <span className="fan-facts">
                    <span>
                      <Icon name="clock" size={14} /> {b.durationMin} daq
                    </span>
                    {level && <span>{level.cefr}</span>}
                    <span>EN · UZ</span>
                  </span>
                  {b.tagline && <span className="fan-tag">{b.tagline}</span>}
                </span>
              </button>
              {isFlipped && (
                <Link href={`/s/${b.slug}`} className="fan-open btn btn-primary btn-sm">
                  <Icon name="play" size={15} /> {b.isFree ? "Bepul tinglash" : "Ko‘rish"}
                </Link>
              )}
            </div>
          );
        })}
      </div>
      <p className="fan-hint" aria-hidden>
        <Icon name="sparkle" size={14} /> Muqovani bosing
      </p>
    </div>
  );
}
