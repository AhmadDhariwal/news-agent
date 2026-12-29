import { ReadingState } from '../../core/reading-state';
import { RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { excerpt, pictureUrl, videoUrl } from '../../core/media';
import {
  signal,
  effect,
  ElementRef,
  viewChild,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { Reader, time } from '../../core/reader';
import { Detail, Story } from '../../core/types';

@Component({
  imports: [RouterLink, NgTemplateOutlet],
  selector: 'brief-spread',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './story-spread.component.html',
  styleUrl: './story-spread.component.scss',
})
export class StorySpreadComponent {
  state = inject(ReadingState);
  expanded = signal(false);
  order = input<number[]>([]);
  remember() {
    this.state.returnPosition = { url: location.pathname + location.search, y: window.scrollY };
    if (this.order().length) this.state.order.set(this.order());
  }
  level = input(3);
  item = input.required<Story>();
  detail = input<Detail>();
  compact = input(false);
  reader = inject(Reader);
  time = time;
  featured = input(false);
  excerpt = excerpt;
  failed = signal<string | null>(null);
  picture = computed(() => {
    const url = pictureUrl(this.item().image_url);
    return this.failed() === url ? null : url;
  });
  video = computed(() => videoUrl(this.item().video?.youtube_id));
  playing = signal<string | null>(null);
  private frame = viewChild<ElementRef<HTMLIFrameElement>>('frame');
  constructor() {
    effect(() => {
      const frame = this.frame(),
        url = this.video();
      // Only the fixed embed origin and a validated ID can reach the browser.
      if (frame && url && this.playing() === url) frame.nativeElement.src = url;
    });
  }
  en = computed(() =>
    this.reader.mode() === 'ur' && this.item().content_ur ? null : this.item().content_en,
  );
  ur = computed(() =>
    this.reader.mode() === 'en' && this.item().content_en ? null : this.item().content_ur,
  );
  paragraphs = computed(() =>
    Array.from(
      { length: Math.max(this.en()?.reading?.length ?? 0, this.ur()?.reading?.length ?? 0) },
      (_, i) => i,
    ),
  );
  fields = [
    { key: 'why_it_matters', en: 'Why it matters', ur: 'اہمیت' },
    { key: 'background', en: 'Background', ur: 'پس منظر' },
    { key: 'conflicting_reports', en: 'Reports differ', ur: 'مختلف روایات' },
  ] as const;
}
