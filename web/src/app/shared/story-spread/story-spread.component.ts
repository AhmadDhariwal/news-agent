import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Reader, safe, time } from '../../core/reader';
import { Detail, Story } from '../../core/types';

@Component({
  selector: 'brief-spread',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './story-spread.component.html',
  styleUrl: './story-spread.component.scss',
})
export class StorySpreadComponent {
  item = input.required<Story>();
  detail = input<Detail>();
  compact = input(false);
  reader = inject(Reader);
  time = time;
  safe = safe;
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
