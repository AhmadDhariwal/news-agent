import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Story } from '@core/models/story.model';
import { ReadingService } from '@core/services/reading.service';
import { SettingsService } from '@core/services/settings.service';
import { Length, describe, textsOf } from '@core/utils/story-text.util';

/** The description, then the headline in the second language. "Read here" makes it complete. */
@Component({
  selector: 'brief-text',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './story-text.component.html',
  styleUrl: './story-text.component.scss',
  host: { '[attr.id]': "only() === 'second' ? null : 'text-' + item().story_id" },
})
export class StoryTextComponent {
  item = input.required<Story>();
  length = input<Length>('short');
  /** The main story can place its two languages apart. */
  only = input<'first' | 'second' | null>(null);

  private settings = inject(SettingsService);
  private reading = inject(ReadingService);

  open = computed(() => this.reading.opened() === this.item().story_id);
  parts = computed(() => {
    const open = this.open();
    const length = open ? 'complete' : this.length();
    // An open story always shows both languages.
    const texts = textsOf(this.item(), open ? 'both' : this.settings.mode());
    const first = textsOf(this.item(), this.settings.mode())[0]?.lang;
    return texts
      .sort((a, b) => Number(b.lang === first) - Number(a.lang === first))
      .map((text, i) => ({
        lang: text.lang,
        headline: i ? text.copy.headline : '',
        // Only a large or an open story describes the news in both languages.
        what: i && length !== 'complete' ? '' : describe(text, length),
        why: open ? text.copy.why_it_matters : '',
        second: i > 0,
      }))
      .filter((part) => !this.only() || part.second === (this.only() === 'second'));
  });
}
