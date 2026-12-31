// What a reader sees of one story: in which language, and how much.
import { Copy, Mode, Story } from '@core/models/story.model';
import { opening, repeats, sentences } from './sentences.util';

export type Lang = 'en' | 'ur';
/** complete: everything that happened. short: the first sentences. line: one sentence. */
export type Length = 'complete' | 'short' | 'line';

export interface Text {
  lang: Lang;
  copy: Copy;
}

/** The languages of a story in reading order. If the chosen one is missing, the other one is used. */
export function textsOf({ content_en, content_ur }: Story, mode: Mode): Text[] {
  const en: Text[] = content_en ? [{ lang: 'en', copy: content_en }] : [];
  const ur: Text[] = content_ur ? [{ lang: 'ur', copy: content_ur }] : [];
  if (mode === 'both') return [...en, ...ur];
  return (mode === 'en' ? [...en, ...ur] : [...ur, ...en]).slice(0, 1);
}

/** Sentences from what_happened after skipping opening sentences that only repeat the headline. */
function freshSentences({ headline, what_happened }: Copy, lang: Lang) {
  const all = sentences(what_happened ?? '', lang);
  let start = 0;
  while (start < all.length && repeats(all[start], headline)) start++;
  return all.slice(start);
}

/** Description under a headline: always from what_happened, never from why_it_matters. */
export function describe({ lang, copy }: Text, length: Length) {
  const useful = freshSentences(copy, lang);
  if (!useful.length) return '';
  if (length === 'line') return useful[0];
  const text = useful.join(' ');
  return length === 'complete' ? text : opening(text, lang);
}

/** From this many letters in both languages, Urdu gets its own row below the picture. */
const LONG = { desktop: 460, tablet: 300 };

/** Two long texts beside one picture would leave an empty place below the picture. */
export function needsOwnRow({ content_en: en, content_ur: ur }: Story, mode: Mode, tablet = false) {
  if (mode !== 'both' || !en || !ur) return false;
  return (
    (en.what_happened?.length ?? 0) + (ur.what_happened?.length ?? 0) >
    LONG[tablet ? 'tablet' : 'desktop']
  );
}
