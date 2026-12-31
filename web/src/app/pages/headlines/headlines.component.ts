import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { loadHeadlines } from '../../core/api';
import { rowSizes } from '../../core/arrange';
import { Filters } from '../../core/filters';
import { safe } from '../../core/links';
import { Reading } from '../../core/reading';
import { Screen } from '../../core/screen';
import { REGIONS, regionName } from '../../core/sections';
import { Settings } from '../../core/settings';
import { LoadErrorComponent } from '../../shared/load-error/load-error.component';
import { PagerComponent } from '../../shared/pager/pager.component';

/** Headlines of publishers whose texts may not be used. Each one is only a link to the publisher. */
@Component({
  imports: [LoadErrorComponent, PagerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './headlines.component.html',
  styleUrls: ['../../../styles/_list-page.scss', './headlines.component.scss'],
})
export class HeadlinesComponent {
  settings = inject(Settings);
  filters = inject(Filters);
  private reading = inject(Reading);
  private screen = inject(Screen);
  safe = safe;
  title = computed(() => this.settings.label('Headlines'));
  regions = REGIONS;
  region = (id: string) => regionName(id, this.settings.ur());
  result = loadHeadlines(() => this.filters.values('page', 'date', 'region'));
  groups = computed(() => {
    const all = this.result.hasValue() ? this.result.value().headlines : [];
    return REGIONS.map((name) => ({ name, items: all.filter((h) => h.region === name) })).filter(
      (group) => group.items.length,
    );
  });
  /** Rows without a hole for 1 to 5 columns. */
  rows = <T>(items: T[]) => {
    const sizes = rowSizes(items.length, this.screen.columns());
    let start = 0;
    return sizes.map((size) => items.slice(start, (start += size)));
  };
  more = computed(
    () => this.result.hasValue() && this.filters.page() * 20 < this.result.value().total,
  );
  constructor() {
    effect(() => {
      if (this.result.hasValue()) this.reading.restore(location.pathname + location.search);
    });
    effect(() => {
      this.settings.setTitle(this.title());
      this.reading.setOrigin('Headlines', 'سرخیاں');
    });
  }
}
