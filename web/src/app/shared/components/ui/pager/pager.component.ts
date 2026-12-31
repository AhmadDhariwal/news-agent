import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Filters } from '@core/services/filters.service';
import { Settings } from '@core/services/settings.service';

/** The buttons for the previous and the next page of a list. */
@Component({
  selector: 'brief-pager',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pager.component.html',
  styleUrl: './pager.component.scss',
})
export class PagerComponent {
  /** True when another page follows. */
  more = input(false);

  settings = inject(Settings);
  filters = inject(Filters);

  hasPrevious = computed(() => this.filters.page() > 1);

  previous() {
    this.filters.change('page', this.filters.page() - 1);
  }

  next() {
    this.filters.change('page', this.filters.page() + 1);
  }
}
