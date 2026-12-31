import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
} from '@angular/core';
import { ago } from '@core/utils/format.util';
import { videoUrl } from '@core/utils/links.util';
import { Source, Story } from '@core/models/story.model';
import { ReadingService } from '@core/services/reading.service';
import { SettingsService } from '@core/services/settings.service';
import { StayPutService } from '@core/services/stay-put.service';
import { SaveButtonComponent } from '@shared/components/ui/save-button/save-button.component';

/** The last line of a story: place and time, "Read here" and the bookmark. */
@Component({
  selector: 'brief-meta',
  imports: [SaveButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './story-meta.component.html',
  styleUrl: './story-meta.component.scss',
})
export class StoryMetaComponent {
  item = input.required<Story>();
  /** A large story shows its complete text already. */
  readHere = input(true);
  /** The country, where the line has room for it. */
  place = input(false);
  /** The main story says how many sources it has. */
  sources = input(false);

  settings = inject(SettingsService);
  reading = inject(ReadingService);
  private stay = inject(StayPutService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  isNew = computed(() => this.reading.marks() && this.reading.isNew(this.item()));
  open = computed(() => this.reading.opened() === this.item().story_id);
  readHereLabel = computed(() =>
    this.open()
      ? this.settings.text('Close', 'بند کریں')
      : this.settings.text('Read here', 'یہیں پڑھیں'),
  );
  notes = computed(() => this.formatNotes(false));
  shortNotes = computed(() => this.formatNotes(true));

  toggle() {
    const story = this.host.closest('.card') ?? this.host;
    // On opening, the top of the story stays. On closing, the button stays under the finger,
    // but only when the top of the story is no longer on the screen.
    const above = this.open() && story.getBoundingClientRect().top < 0;
    this.stay.around(above ? this.host : story, () =>
      this.reading.opened.set(this.open() ? null : this.item().story_id),
    );
  }

  private formatNotes(short: boolean) {
    const item = this.item();
    const ur = this.settings.ur();
    const text = (en: string, urdu: string) => this.settings.text(en, urdu);
    const mode = this.settings.mode();
    const count = item.sources.length;
    const named = (source: Source) => source.name + (source.label ? ` (${source.label})` : '');
    const [own, ...others] = item.sources;
    return [
      // The countries have only English names.
      this.place() && item.category === 'world' && !ur && item.country,
      ago(new Date(item.published_at), ur, new Date(), short),
      this.sources() && count > 1 && text(`${count} sources`, `${count} ذرائع`),
      !item.is_ai && own && text('from ', 'از ') + named(own),
      !item.content_en && mode !== 'ur' && text('Urdu only', 'صرف اردو'),
      !item.content_ur && mode !== 'en' && text('English only', 'صرف انگریزی'),
      videoUrl(item.video?.youtube_id) && text('Video', 'ویڈیو'),
      // The reader should know when a government owns a source.
      ...(item.is_ai ? item.sources : others).filter((source) => source.label).map(named),
    ]
      .filter(Boolean)
      .join(text(', ', '، '));
  }
}
