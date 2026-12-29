import { it, expect } from 'vitest';
import { pictureUrl, videoUrl, excerpt } from './media';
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
