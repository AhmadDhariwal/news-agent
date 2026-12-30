import { ReadingState } from '../../core/reading-state';
import { RouterLink } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { SaveButtonComponent } from '../save-button/save-button.component';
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
import { Reader, time, when } from '../../core/reader';
import { Screen } from '../../core/screen';
import { Detail, Story } from '../../core/types';

/**
 * lead: the main story of Today. wide: full width, picture beside the text.
 * tall: one column, large picture above the text. small: one column, small picture.
 */
export type Layout = 'lead' | 'wide' | 'tall' | 'small';

@Component({
  imports: [RouterLink, NgTemplateOutlet, SaveButtonComponent],
  selector: 'brief-spread',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './story-spread.component.html',
  styleUrl: './story-spread.component.scss',
})
export class StorySpreadComponent {
  state = inject(ReadingState);
  order = input<number[]>([]);
  level = input(3);
  item = input.required<Story>();
  detail = input<Detail>();
  layout = input<Layout>('lead');
  marks = input(true);
  /** An earlier version belongs to a story that has its own bookmark. */
  saving = input(true);
  reader = inject(Reader);
  private screen = inject(Screen);
  time = time;
  when = computed(() => {
    const date = new Date(this.item().published_at);
    // "Yesterday" means nothing on paper.
    return this.reader.printing()
      ? time(this.item(), false, this.reader.ur())
      : when(date, this.reader.ur());
  });
  short(text: string, lang: string) {
    // 0 is the whole summary. A phone and a tablet have less room for it.
    const wide = [2, 3, 0][this.screen.columns() - 1];
    const tall = this.picture() ? 2 : 0;
    const limit = { lead: 0, wide, tall, small: 2 }[this.layout()];
    return limit && !this.detail() && !this.reader.printing() ? excerpt(text, lang, limit) : text;
  }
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
  en = computed(() => this.reader.english(this.item()));
  ur = computed(() => this.reader.urdu(this.item()));
  /** Both languages stand side by side in the lead, on the story page, and in a wide story without a picture. */
  sideBySide = computed(
    () =>
      !!this.en() &&
      !!this.ur() &&
      (this.layout() === 'lead' || (this.layout() === 'wide' && !this.picture())),
  );
  missing = computed(() => {
    const { content_en, content_ur } = this.item();
    if (!content_en && this.reader.mode() !== 'ur')
      return this.reader.text('Urdu only', 'صرف اردو');
    if (!content_ur && this.reader.mode() !== 'en')
      return this.reader.text('English only', 'صرف انگریزی');
    return '';
  });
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
