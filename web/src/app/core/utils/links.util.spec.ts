import { describe, expect, it } from 'vitest';
import { pictureUrl, safe, videoUrl } from './links.util';

describe('links', () => {
  it('accepts only http and https URLs in safe()', () => {
    expect(safe('https://example.org/news')).toBe('https://example.org/news');
    expect(safe('http://example.org/a')).toBe('http://example.org/a');
    expect(safe('javascript:alert(1)')).toBeNull();
    expect(safe('/relative')).toBeNull();
    expect(safe(null)).toBeNull();
  });

  it('upgrades picture URLs to https, allows local /api/pictures, and rejects credentials or bad schemes', () => {
    expect(pictureUrl('/api/pictures/harbour')).toBe('/api/pictures/harbour');
    expect(pictureUrl('/api/pictures/bad/path')).toBeNull();
    expect(pictureUrl('http://cdn.example.org/pic.jpg')).toBe('https://cdn.example.org/pic.jpg');
    expect(pictureUrl('https://user:pass@cdn.example.org/pic.jpg')).toBeNull();
    expect(pictureUrl('data:image/png;base64,abc')).toBeNull();
    expect(pictureUrl(null)).toBeNull();
  });

  it('builds privacy-enhanced YouTube embed URLs only for valid 11-char IDs', () => {
    expect(videoUrl('dQw4w9WgXcQ')).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(videoUrl('short')).toBeNull();
    expect(videoUrl('bad/id?x=123')).toBeNull();
    expect(videoUrl(undefined)).toBeNull();
  });
});
