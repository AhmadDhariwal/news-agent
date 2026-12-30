// What a reader sees of one story: in which language, and how much.
import { Copy, Mode, Story } from './models';
import { opening, repeats, sentences } from './sentences';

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

/** One sentence that adds something to the headline: why it matters, or what happened. */
function oneSentence({ headline, what_happened, why_it_matters }: Copy, lang: Lang) {
  const all = [...sentences(why_it_matters ?? '', lang), ...sentences(what_happened ?? '', lang)];
  return all.find((sentence) => !repeats(sentence, headline)) ?? all[0] ?? '';
}

export function describe({ lang, copy }: Text, length: Length) {
  const text = (copy.what_happened ?? '').trim();
  if (length === 'line') return oneSentence(copy, lang);
  // Some publishers send the headline again as their summary.
  if (text === copy.headline.trim()) return '';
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
