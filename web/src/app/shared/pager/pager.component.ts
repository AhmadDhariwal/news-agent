import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Filters } from '../../core/filters';
import { Settings } from '../../core/settings';

/** The buttons for the previous and the next page of a list. */
@Component({
  selector: 'brief-pager',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav aria-label="Pagination">
      @if (filters.page() > 1) {
        <button type="button" (click)="filters.change('page', filters.page() - 1)">
          {{ settings.text('Previous', 'پچھلا') }}
        </button>
      }
      @if (more()) {
        <button type="button" (click)="filters.change('page', filters.page() + 1)">
          {{ settings.text('Next', 'اگلا') }}
        </button>
      }
    </nav>
  `,
})
export class PagerComponent {
  settings = inject(Settings);
  filters = inject(Filters);
  /** True when another page follows. */
  more = input(false);
}
