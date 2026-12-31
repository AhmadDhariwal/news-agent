import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { Story } from '@core/models/story.model';
import { PicturesService } from './pictures.service';

describe('Pictures', () => {
  const story = (image_url: string | null) => ({ image_url }) as Story;

  it('returns safe picture URLs and hides any URL that failed to load', () => {
    const pictures = TestBed.inject(PicturesService);
    const s = story('http://example.org/photo.jpg');

    expect(pictures.of(s)).toBe('https://example.org/photo.jpg');
    expect(pictures.has(s)).toBe(true);

    pictures.fail('https://example.org/photo.jpg');
    expect(pictures.of(s)).toBeNull();
    expect(pictures.has(s)).toBe(false);
  });

  it('returns null when a story has no picture or an unsafe URL', () => {
    const pictures = TestBed.inject(PicturesService);
    expect(pictures.of(story(null))).toBeNull();
    expect(pictures.of(story('javascript:alert(1)'))).toBeNull();
    expect(pictures.has(story(null))).toBe(false);
  });
});
