"use client";
import { memo, useMemo, useState, type RefObject } from "react";
import { wordTokens } from "@/lib/karaoke";
import type { FlatSentence } from "@/lib/text";
import type { ReadingMode, VocabItem } from "@/lib/types";
import { EnLine, TrLine, useSpokenWord } from "./Lines";

interface Props {
  sentence: FlatSentence;
  vocab: VocabItem[];
  mode: ReadingMode;
  /** Language of the translation line: Uzbek by default, Russian while listening to the Russian narration. */
  trLang?: "uz" | "ru";
  active: boolean;
  /** Follow the narrator word by word (active sentence, English narration playing). */
  karaoke: boolean;
  audio: RefObject<HTMLAudioElement | null>;
  selected: boolean;
  revealed: boolean;
  onSelect: (index: number) => void;
  onVocab: (vocabIndex: number, el: HTMLElement) => void;
}

/** One sentence pair. Memoised so playback ticks only re-render the sentences that change. */
export const SentenceBlock = memo(function SentenceBlock({ sentence, vocab, mode, trLang = "uz", active, karaoke, audio, selected, revealed, onSelect, onVocab }: Props) {
  const showEn = mode !== "uzbek";
  // One language at a time; in English mode a tap reveals the translation of that sentence only.
  const showTr = mode === "uzbek" || revealed;
  const translation = (trLang === "ru" && sentence.ru) || sentence.uz;
  const translationLang = trLang === "ru" && sentence.ru ? "ru" : "uz";

  const spoken = useSpokenWord(audio, sentence.words, karaoke && showEn);
  const [pointed, setPointed] = useState<number | null>(null);
  const linkOfWord = useMemo(() => wordTokens(sentence.en, { phrases: sentence.links?.map((l) => l[0]) }).map((t) => t.link ?? null), [sentence.en, sentence.links]);
  // Links light up when the linked English word is spoken, or when the learner points at either side.
  const focus = pointed ?? (spoken >= 0 ? linkOfWord[spoken] ?? null : null);
  const links = showEn && showTr ? sentence.links : undefined;

  return (
    <div
      id={`sentence-${sentence.index}`}
      data-index={sentence.index}
      className={`sentence${active ? " is-active" : ""}${selected ? " is-selected" : ""}${mode === "uzbek" ? " is-uz-only" : ""}`}
      tabIndex={0}
      aria-current={active ? "true" : undefined}
      aria-label={mode === "uzbek" ? translation : sentence.en}
      onClick={() => onSelect(sentence.index)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          onSelect(sentence.index);
        }
      }}
    >
      {showEn && <EnLine text={sentence.en} vocab={vocab} links={links} spoken={spoken} focusLink={focus} onFocusLink={setPointed} onVocab={onVocab} />}
      {showTr && (
        <TrLine
          text={translation}
          lang={translationLang}
          links={links}
          focusLink={focus}
          onFocusLink={setPointed}
          className={`sentence-uz${mode === "english" ? " is-revealed" : ""}`}
        />
      )}
    </div>
  );
});
