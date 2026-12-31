import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  computed,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { ApiService } from '@core/services/api.service';
import { FiltersService } from '@core/services/filters.service';
import { ReadingService } from '@core/services/reading.service';
import { SettingsService } from '@core/services/settings.service';
import { LoadErrorComponent } from '@shared/components/ui/load-error/load-error.component';
import { PagerComponent } from '@shared/components/ui/pager/pager.component';
import { StoryGridComponent } from '@shared/components/story/story-grid/story-grid.component';
import { ToolsComponent } from '@shared/components/ui/tools/tools.component';

/** Finds words in the English and Urdu texts of all stories. */
@Component({
  imports: [LoadErrorComponent, PagerComponent, StoryGridComponent, ToolsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './search.component.html',
  styleUrl: './search.component.scss',
})
export class SearchComponent implements OnDestroy {
  settings = inject(SettingsService);
  reading = inject(ReadingService);
  filters = inject(FiltersService);
  private api = inject(ApiService);

  title = computed(() => this.settings.label('Search'));
  result = this.api.loadStories(() => ({
    ...this.filters.values('page', 'date', 'sort'),
    search: this.filters.value('q'),
    since: this.reading.marker() && new Date(this.reading.marker()).toISOString(),
    only: this.settings.onlyNew() ? 'new' : null,
  }));
  private data = computed(() => (this.result.hasValue() ? this.result.value() : undefined));
  stories = computed(() => this.data()?.stories ?? []);
  total = computed(() => this.data()?.total ?? 0);
  fresh = computed(() => this.data()?.new_total ?? 0);
  more = computed(
    () => this.filters.page() * 20 < (this.settings.onlyNew() ? this.fresh() : this.total()),
  );
  order = computed(() => this.stories().map((s) => s.story_id));
  private field = viewChild<ElementRef<HTMLInputElement>>('search');
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    afterNextRender(() => this.field()?.nativeElement.focus());
    effect(() => {
      if (this.data()) this.reading.restore(location.pathname + location.search);
    });
    effect(() => {
      const words = this.filters.value('q').trim();
      this.settings.setTitle(words ? `${this.title()}: ${words}` : this.title());
      this.reading.setOrigin('Search', 'تلاش', this.order());
    });
    effect(() =>
      this.reading.marks.set(!this.settings.onlyNew() && this.fresh() * 2 <= this.total()),
    );
  }

  /** Searches when the reader stops typing for a moment. */
  type(text: string) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.filters.change('q', text.trim()), 260);
  }

  clear() {
    clearTimeout(this.timer);
    this.filters.clear();
  }

  ngOnDestroy() {
    clearTimeout(this.timer);
  }
}
