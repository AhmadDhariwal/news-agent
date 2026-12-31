import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { ApiService } from '@core/services/api.service';
import { FiltersService } from '@core/services/filters.service';
import { ReadingService } from '@core/services/reading.service';
import { SettingsService } from '@core/services/settings.service';
import { LoadErrorComponent } from '@shared/components/ui/load-error/load-error.component';
import { PagerComponent } from '@shared/components/ui/pager/pager.component';
import { StoryGridComponent } from '@shared/components/story/story-grid/story-grid.component';
import { ToolsComponent } from '@shared/components/ui/tools/tools.component';

/** The stories that the reader saved in this browser. The one saved last comes first. */
@Component({
  imports: [LoadErrorComponent, PagerComponent, StoryGridComponent, ToolsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './saved.component.html',
  styleUrl: './saved.component.scss',
})
export class SavedComponent {
  settings = inject(SettingsService);
  private api = inject(ApiService);
  private reading = inject(ReadingService);
  private filters = inject(FiltersService);

  title = computed(() => this.settings.label('Saved'));
  // A story that is removed here stays on the page until the next visit,
  // so a mistake is easy to undo.
  private savedIds = this.reading.saved();
  result = this.api.loadStories(() => {
    const first = (this.filters.page() - 1) * 20;
    const ids = this.savedIds.slice(first, first + 20);
    return ids.length ? { ids: ids.join(',') } : undefined;
  });
  stories = computed(() => {
    const place = (id: number) => this.savedIds.indexOf(id);
    const stories = this.result.hasValue() ? this.result.value().stories : [];
    return [...stories].sort((a, b) => place(a.story_id) - place(b.story_id));
  });
  order = computed(() => this.stories().map((s) => s.story_id));
  more = computed(() => this.filters.page() * 20 < this.savedIds.length);

  constructor() {
    effect(() => {
      if (this.result.hasValue()) this.reading.restore(location.pathname + location.search);
    });
    effect(() => {
      this.settings.setTitle(this.title());
      this.reading.setOrigin('Saved', 'محفوظ', this.order());
      this.reading.marks.set(true);
    });
  }
}
