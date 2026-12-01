"use client";
// The bilingual line pair used by both reader views:
// • English line: karaoke highlight (words already spoken / the word being spoken), tappable vocabulary.
// • Translation line: the Uzbek phrase linked to the English word lights up at the same moment,
//   so the ear, the English spelling and the Uzbek meaning meet in one place.
import { useEffect, useMemo, useState, type RefObject } from "react";
import { wordAt, wordTokens } from "@/lib/karaoke";
import type { VocabItem } from "@/lib/types";

/** Index of the word being spoken, read from the audio clock every frame (only while `enabled`). */
export function useSpokenWord(audio: RefObject<HTMLAudioElement | null>, starts: number[] | undefined, enabled: boolean): number {
  const [index, setIndex] = useState(-1);
  useEffect(() => {
    if (!enabled || !starts?.length) {
      setIndex(-1);
      return;
    }
    let raf = 0;
    const tick = () => {
      const a = audio.current;
      if (a) setIndex(wordAt(starts, a.currentTime));
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [audio, starts, enabled]);
  return index;
}

const LINK_TONES = 4;

export function EnLine({
  text,
  vocab,
  links,
  spoken,
  focusLink,
  onFocusLink,
  onVocab,
  className = "sentence-en",
}: {
  text: string;
  vocab?: VocabItem[];
  links?: [string, string][];
  /** Word being spoken (−1: none; karaoke off). */
  spoken: number;
  focusLink: number | null;
  onFocusLink?: (link: number | null) => void;
  onVocab?: (vocabIndex: number, el: HTMLElement) => void;
  className?: string;
}) {
  const tokens = useMemo(() => wordTokens(text, { vocab, phrases: links?.map((l) => l[0]) }), [text, vocab, links]);
  return (
    <p className={`${className}${spoken >= 0 ? " is-karaoke" : ""}`} lang="en">
      {tokens.map((t, i) => {
        const cls = [
          "w",
          spoken >= 0 && i < spoken ? "is-said" : "",
          i === spoken ? "is-now" : "",
          t.link !== undefined ? `has-link tone-${t.link % LINK_TONES}` : "",
          t.link !== undefined && t.link === focusLink ? "is-linked" : "",
        ]
          .filter(Boolean)
          .join(" ");
        const hover =
          t.link !== undefined && onFocusLink
            ? { onPointerEnter: () => onFocusLink(t.link!), onPointerLeave: () => onFocusLink(null) }
            : {};
        return (
          <span key={i}>
            {t.vocab !== undefined && onVocab ? (
              <button
                type="button"
                className={`${cls} vocab-word`}
                aria-label={`${t.text}: lug‘at`}
                {...hover}
                onClick={(e) => {
                  e.stopPropagation();
                  onVocab(t.vocab!, e.currentTarget);
                }}
              >
                {t.text}
              </button>
            ) : (
              <span className={cls} {...hover}>
                {t.text}
              </span>
            )}
            {t.ws}
          </span>
        );
      })}
    </p>
  );
}

export function TrLine({
  text,
  lang,
  links,
  focusLink,
  onFocusLink,
  className = "sentence-uz",
}: {
  text: string;
  lang: "uz" | "ru";
  /** Only Uzbek has links (they are written for the Uzbek translation). */
  links?: [string, string][];
  focusLink: number | null;
  onFocusLink?: (link: number | null) => void;
  className?: string;
}) {
  const tokens = useMemo(() => wordTokens(text, { phrases: lang === "uz" ? links?.map((l) => l[1]) : undefined }), [text, links, lang]);
  return (
    <p className={className} lang={lang}>
      {tokens.map((t, i) => (
        <span key={i}>
          <span
            className={t.link !== undefined ? `w has-link tone-${t.link % LINK_TONES}${t.link === focusLink ? " is-linked" : ""}` : "w"}
            {...(t.link !== undefined && onFocusLink ? { onPointerEnter: () => onFocusLink(t.link!), onPointerLeave: () => onFocusLink(null) } : {})}
          >
            {t.text}
          </span>
          {t.ws}
        </span>
      ))}
    </p>
  );
}

/** Link of the word being spoken, else the one the learner points at. */
export function activeLink(text: string, links: [string, string][] | undefined, spoken: number, pointed: number | null): number | null {
  if (pointed !== null) return pointed;
  if (spoken < 0 || !links?.length) return null;
  return wordTokens(text, { phrases: links.map((l) => l[0]) })[spoken]?.link ?? null;
}
