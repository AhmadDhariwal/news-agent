import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '@core/services/api.service';
import { picturesFirst } from '@core/utils/arrange.util';
import { ago, time } from '@core/utils/format.util';
import { Story } from '@core/models/story.model';
import { PicturesService } from '@core/services/pictures.service';
import { ReadingService } from '@core/services/reading.service';
import { SavingService } from '@core/services/saving.service';
import { SECTIONS } from '@core/constants/sections.constants';
import { SettingsService } from '@core/services/settings.service';
import { textsOf } from '@core/utils/story-text.util';
import { LoadErrorComponent } from '@shared/components/ui/load-error/load-error.component';
import { PictureComponent } from '@shared/components/ui/picture/picture.component';
import { StoryGridComponent } from '@shared/components/story/story-grid/story-grid.component';
import { ReportsComponent } from './components/reports/reports.component';
import { TwoLanguagesComponent } from './components/two-languages/two-languages.component';
import { VideoComponent } from './components/video/video.component';

const EXTRAS = [
  { key: 'why_it_matters', en: 'Why it matters', ur: 'اہمیت' },
  { key: 'background', en: 'Background', ur: 'پس منظر' },
  { key: 'conflicting_reports', en: 'Reports differ', ur: 'مختلف روایات' },
] as const;

/** One story with everything that is known about it. */
@Component({
  imports: [
    LoadErrorComponent,
    PictureComponent,
    ReportsComponent,
    RouterLink,
    StoryGridComponent,
    TwoLanguagesComponent,
    VideoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './story.component.html',
  styleUrl: './story.component.scss',
})
export class StoryComponent {
  settings = inject(SettingsService);
  reading = inject(ReadingService);
  saving = inject(SavingService);
  pictures = inject(PicturesService);
  private api = inject(ApiService);
  private params = toSignal(inject(ActivatedRoute).paramMap);

  story = this.api.loadStory(() => this.params()?.get('id') ?? '');
  notFound = computed(() => this.api.notFound(this.story));
  private data = computed(() => (this.story.hasValue() ? this.story.value() : undefined));
  texts = computed(() => {
    const story = this.data();
    return story ? textsOf(story, this.settings.mode()) : [];
  });
  /** What happened, then the longer reading version. */
  main = computed(() =>
    this.texts().map(({ lang, copy }) => ({
      lang,
      texts: [copy.what_happened, ...(copy.reading ?? [])].filter(Boolean),
    })),
  );
  extras = computed(() =>
    EXTRAS.map(({ key, en, ur }) => ({
      key,
      title: this.settings.text(en, ur),
      sides: this.texts().flatMap(({ lang, copy }) =>
        copy[key] ? [{ lang, texts: [copy[key]] }] : [],
      ),
    })).filter(({ sides }) => sides.length),
  );
  private section = computed(() => SECTIONS.find(({ id }) => id === this.data()?.category));
  sectionName = computed(() => this.section()?.name ?? this.data()?.category ?? '');
  sectionLink = computed(() => this.section()?.link ?? '/');
  saveButtonLabel = computed(() => {
    const id = this.data()?.story_id;
    const isSaved = id !== undefined && this.reading.saved().includes(id);
    return isSaved
      ? this.settings.text('Remove from saved', 'محفوظ سے ہٹائیں')
      : this.settings.text('Save', 'محفوظ کریں');
  });
  moreHeading = computed(() =>
    this.settings.text(
      'More from ' + this.sectionName(),
      this.settings.label(this.sectionName()) + ' کی مزید خبریں',
    ),
  );
  /** Behind the name of the section: place, time, sources and what is missing. */
  facts = computed(() => {
    const story = this.data();
    if (!story) return '';
    const text = (en: string, ur: string) => this.settings.text(en, ur);
    const { country, category, content_en, content_ur, is_update, sources } = story;
    const count = sources.length;
    return [
      '',
      country && country.toLowerCase() !== category && !this.settings.ur() && country,
      // "2 hours ago" means nothing on paper.
      this.settings.printing()
        ? this.time(story)
        : ago(new Date(story.published_at), this.settings.ur()),
      count > 1 && text(`${count} sources`, `${count} ذرائع`),
      is_update && text('updated', 'تازہ ترین'),
      !content_en && this.settings.mode() !== 'ur' && text('Urdu only', 'صرف اردو'),
      !content_ur && this.settings.mode() !== 'en' && text('English only', 'صرف انگریزی'),
    ]
      .filter((part) => part !== false && part !== null)
      .join(text(', ', '، '));
  });
  origin = computed(() => {
    const story = this.data();
    const name = story?.sources[0]?.name ?? '';
    return story?.is_ai
      ? this.settings.text(
          'Explained by AI from the linked sources.',
          'درج ذرائع سے مصنوعی ذہانت کی مدد سے وضاحت۔',
        )
      : this.settings.text(
          `Original text from ${name}, not explained by AI.`,
          `${name} کا اصل متن، مصنوعی ذہانت کے بغیر۔`,
        );
  });
  private newest = this.api.loadStories(() => {
    const category = this.data()?.category;
    return category ? { category } : undefined;
  });
  /** Three other stories of this section, best with a picture. */
  more = computed(() => {
    const story = this.data();
    if (!story || !this.newest.hasValue()) return [];
    const known = [story, ...story.related].map((s) => s.story_id);
    const others = this.newest.value().stories.filter((s) => !known.includes(s.story_id));
    return picturesFirst(others).slice(0, 3);
  });
  back = computed(
    () =>
      this.reading.returnTarget() ?? {
        path: '/',
        query: {},
        labelEn: 'Today',
        labelUr: 'آج',
        y: 0,
      },
  );
  backLabel = computed(() => this.settings.text(this.back().labelEn, this.back().labelUr));
  backText = computed(() =>
    this.settings.ur() ? '→ ' + this.backLabel() : '← ' + this.backLabel(),
  );
  backQuery = computed(() => ({ ...this.back().query, lang: this.settings.mode() }));

  constructor() {
    // The stories below this one do not change the order for "Next story".
    this.reading.listed = [];
    effect(() => {
      if (this.story.hasValue()) {
        const s = this.story.value();
        const texts = textsOf(s, this.settings.ur() ? 'ur' : 'en');
        this.settings.setTitle(texts[0]?.copy.headline);
        untracked(() => this.reading.open(s.story_id));
      } else if (this.notFound()) {
        this.settings.setTitle(this.settings.text('Story not found', 'خبر نہیں ملی'));
      }
    });
  }

  shortSides(item: Story) {
    return textsOf(item, this.settings.mode()).map(({ lang, copy }) => ({
      lang,
      texts: [copy.headline, copy.what_happened],
    }));
  }

  time(item: Story) {
    return time(item, true, this.settings.ur());
  }

  restoreBack() {
    const target = this.back();
    const qs = new URLSearchParams(this.backQuery()).toString();
    this.reading.returnPosition = { url: target.path + (qs ? '?' + qs : ''), y: target.y };
  }

  print() {
    window.print();
  }

  async copy() {
    try {
      await navigator.clipboard.writeText(location.href);
      this.reading.notify(this.settings.text('Link copied', 'لنک کاپی ہو گیا'));
    } catch {
      this.reading.message.set(location.href);
    }
  }
}
