import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VideoComponent } from './video.component';

describe('VideoComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('shows a play button first and loads the youtube-nocookie iframe only after click', () => {
    const fixture = TestBed.createComponent(VideoComponent);
    fixture.componentRef.setInput('video', {
      youtube_id: 'dQw4w9WgXcQ',
      title: 'Briefing clip',
      channel: 'News Channel',
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('iframe')).toBeNull();
    const btn = el.querySelector<HTMLButtonElement>('button.play')!;
    expect(btn.textContent).toContain('Briefing clip, News Channel');

    btn.click();
    fixture.detectChanges();

    const iframe = el.querySelector<HTMLIFrameElement>('iframe')!;
    expect(iframe).not.toBeNull();
    expect(iframe.src).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(iframe.title).toBe('Briefing clip');
  });

  it('renders nothing when video is missing or has an invalid YouTube ID', () => {
    const fixture = TestBed.createComponent(VideoComponent);
    fixture.componentRef.setInput('video', {
      youtube_id: 'bad-id',
      title: 'Invalid',
      channel: 'Channel',
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
    expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
  });
});
