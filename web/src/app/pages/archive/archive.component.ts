import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { loadEditions } from '../../core/api';
import { Filters } from '../../core/filters';
import { editionStamp } from '../../core/format';
import { Reading } from '../../core/reading';
import { Settings } from '../../core/settings';
import { LoadErrorComponent } from '../../shared/load-error/load-error.component';
import { PagerComponent } from '../../shared/pager/pager.component';

/** All emails that were sent. */
@Component({
  imports: [LoadErrorComponent, PagerComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './archive.component.html',
  styleUrls: ['../list-page.scss', './archive.component.scss'],
})
export class ArchiveComponent {
  settings = inject(Settings);
  filters = inject(Filters);
  private reading = inject(Reading);
  title = computed(() => this.settings.label('Archive'));
  result = loadEditions(() => this.filters.values('page', 'date'));
  editions = computed(() => (this.result.hasValue() ? this.result.value().editions : []));
  nothingSent = computed(
    () =>
      this.result.hasValue() &&
      !this.editions().length &&
      !this.filters.value('date') &&
      this.filters.page() === 1,
  );
  stamp(date: string, slot: string) {
    return editionStamp(date, slot, this.settings.ur());
  }
  constructor() {
    effect(() => {
      if (this.result.hasValue()) this.reading.restore(location.pathname + location.search);
    });
    effect(() => {
      this.settings.setTitle(this.title());
      this.reading.setOrigin('Archive', 'گزشتہ شمارے');
    });
  }
}
