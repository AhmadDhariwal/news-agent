import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { Filters } from '../../core/filters';
import { Settings } from '../../core/settings';

/** The buttons for the previous and the next page of a list. */
@Component({
  selector: 'brief-pager',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="screen-only" [attr.aria-label]="settings.text('More pages', 'مزید صفحات')">
      @if (filters.page() > 1) {
        <button type="button" class="pill" (click)="filters.change('page', filters.page() - 1)">
          {{ settings.text('Previous', 'پچھلا') }}
        </button>
      }
      @if (more()) {
        <button type="button" class="pill" (click)="filters.change('page', filters.page() + 1)">
          {{ settings.text('Next', 'اگلا') }}
        </button>
      }
    </nav>
  `,
  styles: `
    nav {
      display: flex;
      justify-content: center;
      gap: 1rem;
      margin-block-start: 3.5rem;
    }
    nav:empty {
      display: none;
    }
  `,
})
export class PagerComponent {
  settings = inject(Settings);
  filters = inject(Filters);
  /** True when another page follows. */
  more = input(false);
}
