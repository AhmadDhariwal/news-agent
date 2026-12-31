import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { loadHeadlines } from '@core/services/api.service';
import { rowSizes } from '@core/utils/arrange.util';
import { Filters } from '@core/services/filters.service';
import { safe } from '@core/utils/links.util';
import { Reading } from '@core/services/reading.service';
import { Screen } from '@core/services/screen.service';
import { REGIONS, regionName } from '@core/constants/sections.constants';
import { Settings } from '@core/services/settings.service';
import { LoadErrorComponent } from '@shared/components/ui/load-error/load-error.component';
import { PagerComponent } from '@shared/components/ui/pager/pager.component';

/**
 * Headlines of publishers whose texts may not be used.
 * Each one is only a link to the publisher.
 */
@Component({
  imports: [LoadErrorComponent, PagerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './headlines.component.html',
  styleUrl: './headlines.component.scss',
})
export class HeadlinesComponent {
  settings = inject(Settings);
  filters = inject(Filters);
  private reading = inject(Reading);
  private screen = inject(Screen);

  safe = safe;
  regions = REGIONS;
  title = computed(() => this.settings.label('Headlines'));
  result = loadHeadlines(() => this.filters.values('page', 'date', 'region'));
  groups = computed(() => {
    const all = this.result.hasValue() ? this.result.value().headlines : [];
    return REGIONS.map((name) => ({ name, items: all.filter((h) => h.region === name) })).filter(
      (group) => group.items.length,
    );
  });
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

  region(id: string) {
    return regionName(id, this.settings.ur());
  }

  /** Rows without a hole for 1 to 5 columns. */
  rows<T>(items: T[]) {
    const sizes = rowSizes(items.length, this.screen.columns());
    let start = 0;
    return sizes.map((size) => items.slice(start, (start += size)));
  }
}
