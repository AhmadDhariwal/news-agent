import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '@core/services/api.service';
import { FiltersService } from '@core/services/filters.service';
import { Story } from '@core/models/story.model';
import { ReadingService } from '@core/services/reading.service';
import { REGIONS, SECTIONS, TOPICS, regionName } from '@core/constants/sections.constants';
import { SettingsService } from '@core/services/settings.service';
import { FeatureComponent } from '@shared/components/story/feature/feature.component';
import { LoadErrorComponent } from '@shared/components/ui/load-error/load-error.component';
import { PagerComponent } from '@shared/components/ui/pager/pager.component';
import { OutsideCardsComponent } from '@shared/components/story/outside-cards/outside-cards.component';
import { StoryGridComponent } from '@shared/components/story/story-grid/story-grid.component';
import { ToolsComponent } from '@shared/components/ui/tools/tools.component';

/** All stories of one section, 20 on a page. World is divided into parts of the world. */
@Component({
  imports: [
    FeatureComponent,
    LoadErrorComponent,
    OutsideCardsComponent,
    PagerComponent,
    StoryGridComponent,
    ToolsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './section.component.html',
  styleUrl: './section.component.scss',
})
export class SectionComponent {
  settings = inject(SettingsService);
  reading = inject(ReadingService);
  filters = inject(FiltersService);
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);

  private params = toSignal(this.route.paramMap);
  private path = this.route.snapshot.routeConfig?.path ?? '';
  id = computed(() => this.params()?.get('id') ?? this.path);
  section = computed(() => SECTIONS.find(({ id }) => id === this.id()));
  title = computed(() => {
    const name = this.section()?.name ?? this.id();
    return this.settings.label(name);
  });
  regions = REGIONS;
  topics = TOPICS;
  isFirstPage = computed(() => this.filters.page() === 1);
  emptyMessage = computed(() =>
    this.settings.onlyNew()
      ? this.settings.text(
          'Nothing new since your last visit.',
          'آخری بار کے بعد کوئی نئی خبر نہیں۔',
        )
      : this.settings.text(
          'All stories of this section are here, the newest first. None was found for this choice.',
          'اس حصے کی تمام خبریں یہاں ہوتی ہیں، تازہ ترین سب سے پہلے۔ اس انتخاب کی کوئی خبر نہیں ملی۔',
        ),
  );
  result = this.api.loadStories(() => ({
    ...this.filters.values('page', 'date', 'topic', 'country', 'region', 'sort'),
    category: this.id(),
    // The server counts all new stories, also those on the next pages.
    since: this.reading.marker() && new Date(this.reading.marker()).toISOString(),
    only: this.settings.onlyNew() ? 'new' : null,
  }));
  private data = computed(() => (this.result.hasValue() ? this.result.value() : undefined));
  total = computed(() => this.data()?.total ?? 0);
  fresh = computed(() => this.data()?.new_total ?? 0);
  /** The server sends them only for the first World page without a filter. */
  cards = computed(() =>
    this.settings.onlyNew() || this.settings.printing() ? [] : (this.data()?.cards ?? []),
  );
  more = computed(
    () => this.filters.page() * 20 < (this.settings.onlyNew() ? this.fresh() : this.total()),
  );
  groups = computed(() => {
    const stories = this.data()?.stories ?? [];
    if (this.id() !== 'world') return [{ name: '', items: stories }];
    const inRegion = (name: string) =>
      stories.filter((s: Story) => (s.world_region ?? 'other') === name);
    return REGIONS.map((name) => ({ name, items: inRegion(name) })).filter((g) => g.items.length);
  });
  order = computed(() => this.groups().flatMap((g) => g.items.map((s) => s.story_id)));
  /** The list stays while the next page loads. */
  countries = signal<string[]>([]);

  constructor() {
    effect(() => {
      const data = this.data();
      if (!data) return;
      this.reading.restore(location.pathname + location.search);
      if (data.countries) this.countries.set(data.countries);
    });
    effect(() => {
      this.settings.setTitle(this.title());
      this.reading.setOrigin(
        this.section()?.name ?? this.id(),
        this.section()?.ur ?? this.id(),
        this.order(),
      );
    });
    effect(() =>
      this.reading.marks.set(!this.settings.onlyNew() && this.fresh() * 2 <= this.total()),
    );
  }

  region(id: string) {
    return regionName(id, this.settings.ur());
  }
}
