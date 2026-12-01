// Word-level helpers for the reader: karaoke timing (which English word is being spoken) and
// EN↔UZ word links (a key English word and its Uzbek counterpart light up together).
// No DOM or React imports, so it is unit-testable.
import { tokenize } from "./text.ts";
import type { VocabItem } from "./types.ts";

export interface WordToken {
  /** The word as written, with its punctuation. */
  text: string;
  /** Whitespace that follows it. */
  ws: string;
  /** Vocabulary item this word belongs to (English line only). */
  vocab?: number;
  /** Index into the sentence's `links`. */
  link?: number;
}

interface Span {
  start: number;
  end: number;
  id: number;
}

/** Character ranges of each phrase in `text` (case-insensitive, word boundaries preferred). */
export function phraseSpans(text: string, phrases: string[]): Span[] {
  const spans: Span[] = [];
  phrases.forEach((p, id) => {
    if (!p) return;
    const esc = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const m = new RegExp(`(?<![\\p{L}\\p{N}‘’'])${esc}(?![\\p{L}\\p{N}‘’'])`, "iu").exec(text) ?? new RegExp(esc, "iu").exec(text);
    if (m) spans.push({ start: m.index, end: m.index + m[0].length, id });
  });
  return spans;
}

/**
 * Splits a line into whitespace-separated words (the same split the audio aligner uses for
 * `words` timings) and tags each word with its vocabulary item and link.
 */
export function wordTokens(text: string, opts: { vocab?: VocabItem[]; phrases?: string[] } = {}): WordToken[] {
  const vocabAt = new Array<number | undefined>(text.length);
  if (opts.vocab?.length) {
    let pos = 0;
    for (const t of tokenize(text, opts.vocab)) {
      if (t.vocab !== undefined) for (let i = pos; i < pos + t.text.length; i++) vocabAt[i] = t.vocab;
      pos += t.text.length;
    }
  }
  const spans = opts.phrases?.length ? phraseSpans(text, opts.phrases) : [];
  const out: WordToken[] = [];
  for (const m of text.matchAll(/(\S+)(\s*)/g)) {
    const a = m.index ?? 0;
    const b = a + m[1].length;
    const tok: WordToken = { text: m[1], ws: m[2] };
    for (let i = a; i < b; i++) {
      if (vocabAt[i] !== undefined) {
        tok.vocab = vocabAt[i];
        break;
      }
    }
    const span = spans.find((s) => s.start < b && s.end > a);
    if (span) tok.link = span.id;
    out.push(tok);
  }
  return out;
}

/** Index of the word being spoken at time `t` (−1 before the first word). */
export function wordAt(starts: number[] | undefined, t: number): number {
  if (!starts?.length || t < starts[0] - 0.05) return -1;
  let lo = 0;
  let hi = starts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= t + 0.05) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}
