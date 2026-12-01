"use client";
// "Tinglash" view: full-screen live captions over the book's own colours.
// Previous / current / next sentence; the current English line follows the narrator word by word and
// the linked Uzbek words light up with it. Swipe the captions left/right to change sentence, swipe the
// header down (or Android back) to return to the text, tap the English line to hear it again.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { BookCover } from "@/components/BookCover";
import { Icon } from "@/components/Icon";
import { pushBackHandler } from "@/lib/native/back";
import { haptic } from "@/lib/native/haptics";
import { wordTokens } from "@/lib/karaoke";
import { formatTime, type FlatSentence } from "@/lib/text";
import type { AudioLang, ReadingMode, SummaryMeta } from "@/lib/types";
import { useSwipe } from "@/lib/useSwipe";
import { EnLine, TrLine, useSpokenWord } from "./Lines";
import { RATES, type Playback } from "./usePlayback";

export type SleepMode = { kind: "off" } | { kind: "minutes"; until: number; minutes: number } | { kind: "section"; sectionIndex: number };

export const SLEEP_OPTIONS: { id: string; label: string; minutes?: number; section?: boolean }[] = [
  { id: "off", label: "O‘chiq" },
  { id: "5", label: "5 daqiqa", minutes: 5 },
  { id: "10", label: "10 daqiqa", minutes: 10 },
  { id: "15", label: "15 daqiqa", minutes: 15 },
  { id: "30", label: "30 daqiqa", minutes: 30 },
  { id: "section", label: "Bo‘lim oxirida", section: true },
];

interface Props {
  pb: Playback;
  meta: Pick<SummaryMeta, "title" | "titleUz" | "author" | "coverColor" | "topic"> & { coverImage?: string | null };
  sentences: FlatSentence[];
  sectionTitle?: string;
  trLang: "uz" | "ru";
  saved: boolean;
  onSave: () => void;
  onRate: (r: number) => void;
  audioLangs: { id: AudioLang; label: string }[];
  audioLang: AudioLang;
  onAudioLang: (l: AudioLang) => void;
  sleep: SleepMode;
  sleepLeft: string | null;
  onSleep: (optionId: string) => void;
  onShowText: () => void;
  onClose: () => void;
  mode: ReadingMode;
  onMode: (m: ReadingMode) => void;
}

const CAPTION_MODES: { id: ReadingMode; label: string }[] = [
  { id: "bilingual", label: "EN + UZ" },
  { id: "english", label: "EN" },
  { id: "uzbek", label: "UZ" },
];

export function NowPlaying(props: Props) {
  const { pb, meta, sentences, sectionTitle, trLang, saved, onSave, onRate, audioLangs, audioLang, onAudioLang, sleep, sleepLeft, onSleep, onShowText, onClose, mode, onMode } = props;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const barRef = useRef<HTMLDivElement>(null);
  const lastIndex = useRef(pb.index);

  useEffect(() => {
    const unBack = pushBackHandler(() => onCloseRef.current());
    document.documentElement.classList.add("sheet-open");
    return () => {
      unBack();
      document.documentElement.classList.remove("sheet-open");
    };
  }, []);

  const untimed = pb.kind === "audio-untimed";
  // Swipe the captions: left = next sentence, right = previous.
  const swipe = useSwipe({
    axis: "x",
    threshold: 60,
    disabled: untimed,
    onSwipe: (dir) => {
      haptic("select");
      if (dir === "left") pb.next();
      else pb.prev();
    },
  });
  // Swipe down on the header to go back to the text.
  const down = useSwipe({ axis: "y", allow: ["down"], threshold: 100, onSwipe: () => onCloseRef.current() });

  const s = sentences[pb.index];
  const prev = sentences[pb.index - 1];
  const next = sentences[pb.index + 1];
  const pct = pb.duration ? Math.min(100, (pb.time / pb.duration) * 100) : 0;
  const tr = (x?: FlatSentence) => (x ? (trLang === "ru" ? x.ru ?? x.uz : x.uz) : "");
  const showEn = mode !== "uzbek";
  const showTr = mode !== "english";

  // Karaoke only for the English narration (word timings belong to it).
  const spoken = useSpokenWord(pb.audioElement, s?.words, audioLang === "en" && pb.playing && pb.canFollow && showEn);
  const [pointed, setPointed] = useState<number | null>(null);
  const linkOfWord = useMemo(() => (s ? wordTokens(s.en, { phrases: s.links?.map((l) => l[0]) }).map((t) => t.link ?? null) : []), [s]);
  const focus = pointed ?? (spoken >= 0 ? linkOfWord[spoken] ?? null : null);
  const links = showEn && showTr && trLang === "uz" ? s?.links : undefined;

  const seekFromX = (clientX: number) => {
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect) return;
    pb.seek((clientX - rect.left) / rect.width);
  };
  // A light tick whenever the sentence changes by hand (scrubbing, swiping).
  useEffect(() => {
    if (pb.index !== lastIndex.current) {
      lastIndex.current = pb.index;
      setPointed(null);
      if (!pb.playing) haptic("select");
    }
  }, [pb.index, pb.playing]);

  const cycleRate = () => {
    const i = RATES.indexOf(pb.rate as (typeof RATES)[number]);
    haptic("select");
    onRate(RATES[(i + 1) % RATES.length] ?? 1);
  };
  const cycleSleep = () => {
    const cur = sleep.kind === "off" ? "off" : sleep.kind === "section" ? "section" : String(sleep.minutes);
    const i = SLEEP_OPTIONS.findIndex((o) => o.id === cur);
    haptic("select");
    onSleep(SLEEP_OPTIONS[(i + 1) % SLEEP_OPTIONS.length].id);
  };

  if (typeof document === "undefined") return null;
  const style = { ["--np" as string]: meta.coverColor, transform: down.offset > 0 ? `translateY(${down.offset}px)` : undefined } as CSSProperties;

  return createPortal(
    <div className={`now-playing${down.dragging ? " is-dragging" : ""}`} role="dialog" aria-modal="true" aria-label="Tinglash" style={style}>
      <div className="np-bg" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {meta.coverImage && <img src={meta.coverImage} alt="" />}
      </div>
      <div className="np-inner">
        <header className="np-head" {...down.handlers}>
          <button type="button" className="icon-btn" aria-label="Matnga qaytish" onClick={onClose}>
            <Icon name="chevron-down" size={26} />
          </button>
          <div className="np-book">
            <span className="np-cover" aria-hidden>
              <BookCover meta={meta} size="sm" />
            </span>
            <span className="np-book-text">
              <strong>{meta.titleUz || meta.title}</strong>
              <small>{sectionTitle}</small>
            </span>
          </div>
          <button
            type="button"
            className={`icon-btn np-save${saved ? " is-on" : ""}`}
            aria-pressed={saved}
            aria-label={saved ? "Keyinroq ro‘yxatidan olib tashlash" : "Keyinroq o‘qish"}
            onClick={() => {
              haptic(saved ? "soft" : "success");
              onSave();
            }}
          >
            <Icon name={saved ? "bookmark-filled" : "bookmark"} size={22} />
          </button>
        </header>

        <div className="np-modes" role="radiogroup" aria-label="Taglavha tili">
          {CAPTION_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              className={mode === m.id ? "is-on" : ""}
              onClick={() => {
                haptic("select");
                onMode(m.id);
              }}
            >
              {m.id === "uzbek" && trLang === "ru" ? "RU" : m.label}
            </button>
          ))}
        </div>

        <div
          className={`np-captions${swipe.dragging ? " is-dragging" : ""}`}
          {...swipe.handlers}
          style={swipe.offset ? { transform: `translateX(${swipe.offset * 0.5}px)`, opacity: 1 - Math.min(0.5, Math.abs(swipe.offset) / 400) } : undefined}
          aria-live="polite"
        >
          {untimed || !pb.canFollow ? (
            <div className="np-art-only">
              <BookCover meta={meta} size="lg" />
            </div>
          ) : (
            s && (
              <>
                {prev && (
                  <p className="np-prev" lang={showEn ? "en" : trLang}>
                    {showEn ? prev.en : tr(prev)}
                  </p>
                )}
                <div className="np-current" key={pb.index}>
                  {showEn && (
                    <button
                      type="button"
                      className="np-en-btn"
                      aria-label="Jumlani qayta tinglash"
                      onClick={() => {
                        haptic("tap");
                        pb.replay(undefined, false);
                      }}
                    >
                      <EnLine text={s.en} links={links} spoken={spoken} focusLink={focus} onFocusLink={setPointed} className="np-en" />
                    </button>
                  )}
                  {showTr && <TrLine text={tr(s)} lang={trLang === "ru" && s.ru ? "ru" : "uz"} links={links} focusLink={focus} onFocusLink={setPointed} className={showEn ? "np-tr" : "np-tr np-tr-main"} />}
                </div>
                {next && (
                  <p className="np-next" lang={showEn ? "en" : trLang}>
                    {showEn ? next.en : tr(next)}
                  </p>
                )}
              </>
            )
          )}
        </div>

        <div className="np-progress">
          <div
            ref={barRef}
            className="np-track"
            role="slider"
            tabIndex={0}
            aria-label="Ijro joyi"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(pct)}
            data-no-swipe
            onPointerDown={(e) => {
              (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
              seekFromX(e.clientX);
            }}
            onPointerMove={(e) => e.buttons === 1 && seekFromX(e.clientX)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") pb.seekBy(10);
              if (e.key === "ArrowLeft") pb.seekBy(-10);
            }}
          >
            <div className="np-fill" style={{ width: `${pct}%` }} />
            <div className="np-thumb" style={{ left: `${pct}%` }} />
          </div>
          <div className="np-times">
            <span>{formatTime(pb.time)}</span>
            <span>
              {pb.index + 1} / {sentences.length}
            </span>
            <span>−{formatTime(Math.max(0, pb.duration - pb.time))}</span>
          </div>
        </div>

        <div className="np-controls">
          <button type="button" className="chip-btn np-rate" onClick={cycleRate} aria-label={`Tezlik ${pb.rate}×`}>
            {pb.rate}×
          </button>
          <button
            type="button"
            className="icon-btn np-skip"
            aria-label="Oldingi jumla"
            disabled={untimed}
            onClick={() => {
              haptic("select");
              pb.prev();
            }}
          >
            <Icon name="prev" size={30} />
          </button>
          <button
            type="button"
            className="np-play"
            aria-label={pb.playing ? "Pauza" : "Ijro etish"}
            onClick={() => {
              haptic("medium");
              pb.toggle();
            }}
          >
            <Icon name={pb.playing ? "pause" : "play"} size={34} />
          </button>
          <button
            type="button"
            className="icon-btn np-skip"
            aria-label="Keyingi jumla"
            disabled={untimed}
            onClick={() => {
              haptic("select");
              pb.next();
            }}
          >
            <Icon name="next" size={30} />
          </button>
          <button
            type="button"
            className={`chip-btn${pb.loop ? " is-on" : ""}`}
            aria-pressed={pb.loop}
            aria-label="Jumlani takrorlash"
            disabled={untimed}
            onClick={() => {
              haptic("select");
              pb.setLoop(!pb.loop);
            }}
          >
            <Icon name="repeat" />
          </button>
        </div>

        <div className="np-extra">
          <button type="button" className={`np-pill${sleep.kind !== "off" ? " is-on" : ""}`} onClick={cycleSleep} aria-label="Uyqu taymeri">
            <Icon name="moon" size={18} /> {sleep.kind === "off" ? "Taymer" : sleepLeft ?? "Bo‘lim oxirida"}
          </button>
          <button
            type="button"
            className="np-pill"
            onClick={() => {
              haptic("tap");
              pb.replay(undefined, true);
            }}
            disabled={untimed}
            aria-label="Jumlani sekinroq qayta tinglash"
          >
            <Icon name="slow" size={18} /> Sekinroq
          </button>
          {audioLangs.length > 1 && (
            <div className="np-langs" role="radiogroup" aria-label="Audio tili">
              {audioLangs.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  role="radio"
                  aria-checked={audioLang === l.id}
                  className={audioLang === l.id ? "is-on" : ""}
                  onClick={() => {
                    haptic("select");
                    onAudioLang(l.id);
                  }}
                >
                  {l.label}
                </button>
              ))}
            </div>
          )}
          <button type="button" className="np-pill" onClick={onShowText} aria-label="Matn ko‘rinishi">
            <Icon name="book" size={18} /> Matn
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
