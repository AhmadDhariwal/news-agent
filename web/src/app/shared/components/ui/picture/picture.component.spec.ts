import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { Story } from '@core/models/story.model';
import { PictureComponent } from './picture.component';

const story = (image_url: string | null): Story =>
  ({
    story_id: 1,
    category: 'world',
    world_region: null,
    country: null,
    published_at: '2026-12-29T10:00:00Z',
    image_url,
    content_en: null,
    content_ur: null,
    is_ai: true,
    is_update: false,
    sources: [],
  }) as Story;

describe('PictureComponent', () => {
  it('renders an eager high-priority image when first is true and lazy otherwise', () => {
    const fixture = TestBed.createComponent(PictureComponent);
    fixture.componentRef.setInput('item', story('http://cdn.example.org/pic.jpg'));
    fixture.componentRef.setInput('first', true);
    fixture.detectChanges();

    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(img.src).toBe('https://cdn.example.org/pic.jpg');
    expect(img.getAttribute('loading')).toBe('eager');
    expect(img.getAttribute('fetchpriority')).toBe('high');

    fixture.componentRef.setInput('first', false);
    fixture.detectChanges();
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('fetchpriority')).toBeNull();
  });

  it('hides the image when missing or after an error event', () => {
    const fixture = TestBed.createComponent(PictureComponent);
    fixture.componentRef.setInput('item', story(null));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img')).toBeNull();

    fixture.componentRef.setInput('item', story('https://cdn.example.org/broken.jpg'));
    fixture.detectChanges();
    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(img).not.toBeNull();

    img.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
  });
});
