import { describe as group, expect, it } from 'vitest';
import { opening, repeats } from './sentences.util';
import { describe, textsOf } from './story-text.util';
import { Copy, Story } from '@core/models/story.model';

const copy = (what_happened: string, more: Partial<Copy> = {}): Copy => ({
  headline: 'Parliament approves the water law',
  what_happened,
  ...more,
});
const en = (text: string, more = {}) => ({ lang: 'en' as const, copy: copy(text, more) });

group('the description of a story', () => {
  it('ends after a whole sentence, near 170 letters', () => {
    const short = 'The lower house voted late on Tuesday night.'; // about 40
    expect(opening(short, 'en')).toBe(short);
    const long =
      'The lower house passed the bill by 214 votes to 61 late on Tuesday night. ' +
      'Dr. S.K. Marwan of the U.S. office said that it costs Rs. 1.7 trillion. ' +
      'It sets fixed shares for dry years and creates an independent office for the whole river.';
    const result = opening(long, 'en');
    expect(result.length).toBeLessThanOrEqual(170);
    expect(result.endsWith('Rs. 1.7 trillion.')).toBe(true);
    // One sentence of 400 letters stays whole.
    const one = 'A very long sentence ' + 'with many more words '.repeat(18) + 'ends here.';
    expect(opening(one + ' Next.', 'en')).toBe(one);
    expect(opening('', 'en')).toBe('');
    expect(opening('بل منظور ہو گیا۔ دفتر دریا کا بہاؤ ناپے گا۔', 'ur', 20)).toBe(
      'بل منظور ہو گیا۔',
    );
  });

  it('takes description only from what_happened, never why_it_matters, and skips repeating first sentences', () => {
    expect(
      describe(
        en('The lower house voted 214 to 61. More follows.', {
          why_it_matters: 'Farmers need it.',
        }),
        'line',
      ),
    ).toBe('The lower house voted 214 to 61.');
    const text = 'Parliament approves the water law. It sets fixed shares for dry years.';
    expect(describe(en(text), 'line')).toBe('It sets fixed shares for dry years.');
    expect(describe(en(text), 'short')).toBe('It sets fixed shares for dry years.');
    expect(describe(en(text), 'complete')).toBe('It sets fixed shares for dry years.');
    const passive = 'The water law was approved by parliament. It sets fixed shares for dry years.';
    expect(repeats('The water law was approved by parliament.', copy('').headline)).toBe(true);
    expect(describe(en(passive), 'line')).toBe('It sets fixed shares for dry years.');
    expect(describe(en(passive), 'short')).toBe('It sets fixed shares for dry years.');
    expect(describe(en('Parliament approves the water law.'), 'line')).toBe('');
    expect(
      describe(
        en('Parliament approves the water law.', { why_it_matters: 'Farmers need it.' }),
        'line',
      ),
    ).toBe('');
  });

  it('leaves out a summary that is only the headline', () => {
    expect(describe(en('Parliament approves the water law'), 'short')).toBe('');
  });

  it('uses the other language when the chosen one is missing', () => {
    const both = { content_en: copy('a'), content_ur: copy('b') } as Story;
    const langs = (story: Story, mode: 'en' | 'ur' | 'both') =>
      textsOf(story, mode).map(({ lang }) => lang);
    expect(langs(both, 'both')).toEqual(['en', 'ur']);
    expect(langs(both, 'ur')).toEqual(['ur']);
    expect(langs({ ...both, content_ur: null }, 'ur')).toEqual(['en']);
    expect(langs({ ...both, content_en: null }, 'both')).toEqual(['ur']);
  });
});
