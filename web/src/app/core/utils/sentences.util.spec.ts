import { it, expect } from 'vitest';
import { pictureUrl, videoUrl } from './links.util';
import { excerpt, opening } from './sentences.util';
it('limits summary previews to complete sentences', () => {
  expect(excerpt('First. Second! Third.', 'en')).toBe('First. Second!');
  expect(excerpt('ایک۔ دو۔ تین۔', 'ur')).toBe('ایک۔ دو۔');
});
it('upgrades insecure pictures and rejects other protocols', () => {
  expect(pictureUrl('http://example.org/a')).toBe('https://example.org/a');
  expect(pictureUrl('javascript:alert(1)')).toBeNull();
  expect(pictureUrl('//example.org')).toBeNull();
});
it('only accepts an eleven character video ID', () => {
  expect(videoUrl('Fake_Id-123')).toBe('https://www.youtube-nocookie.com/embed/Fake_Id-123');
  for (const value of [null, {}, '0123456789', '0123456789ab', '0123456789/', '0123456789?'])
    expect(videoUrl(value)).toBeNull();
});

it('does not end a short text after an abbreviation', () => {
  const debt = 'debt has crossed Rs. 1.7 trillion again, reaching Rs. 1.72 trillion.';
  expect(excerpt('US Vice President J.D. Vance met officials.', 'en', 1)).toBe(
    'US Vice President J.D. Vance met officials.',
  );
  expect(excerpt(debt, 'en', 1)).toBe(debt);
  const more = ' Next sentence. Last one.';
  for (const first of [
    'US Vice President J.D. Vance met officials.',
    'The debt has crossed Rs. 1.7 trillion again, reaching Rs. 1.72 trillion.',
    'Dr. S.K. Marwan spoke in the U.S. Senate.',
    'Lt. Gen. Tariq met Prof. Hina and Mr. Bilal.',
    'Talks with the U.N. Security Council begin on Jan. 5 at 9 a.m. in Gulport.',
    'Halvor Ltd. Chairman signs plan No. 7 with St. Mary Hospital.',
    '"We won," said Gen. Khan.',
  ]) {
    expect(excerpt(first + more, 'en', 1)).toBe(first);
    expect(excerpt(first + more, 'en')).toBe(first + ' Next sentence.');
  }
});
it('leaves out a last sentence that the publisher cut', () => {
  expect(opening('The dam is full. The minister said that…', 'en')).toBe('The dam is full.');
  expect(opening('The dam is full. The minister said [...]', 'en')).toBe('The dam is full.');
});
it('takes whole sentences up to 170 letters, but at least one', () => {
  const long = 'This sentence is long and ' + 'has many more words '.repeat(9) + 'in it.';
  expect(opening(long + ' Short one.', 'en')).toBe(long);
  expect(opening('One. Two. ' + long, 'en')).toBe('One. Two.');
});
it('keeps Urdu names of letters together, but ends after normal words', () => {
  expect(excerpt('جے۔ ڈی۔ وینس نے ملاقات کی۔ دوسرا جملہ۔', 'ur', 1)).toBe(
    'جے۔ ڈی۔ وینس نے ملاقات کی۔',
  );
  expect(excerpt('معیشت میں بہتری آئی۔ دوسرا جملہ۔', 'ur', 1)).toBe('معیشت میں بہتری آئی۔');
});
