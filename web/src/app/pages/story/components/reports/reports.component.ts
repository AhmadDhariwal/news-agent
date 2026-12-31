import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { safe } from '../../../../core/links';
import { Source } from '../../../../core/models';
import { Settings } from '../../../../core/settings';

/** Links to the publishers, one line for each. */
@Component({
  selector: 'brief-reports',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (source of safeSources(); track source.url) {
      <a [href]="source.url" target="_blank" rel="noopener noreferrer">
        <b>{{ source.name }}{{ source.label ? ' (' + source.label + ')' : '' }}</b>
        @if (source.title) {
          <bdi>{{ source.title }}</bdi>
        }
        <span class="unseen">{{ settings.text('opens a new page', 'نیا صفحہ کھلتا ہے') }}</span>
      </a>
    }
  `,
  styles: `
    a {
      display: grid;
      grid-template-columns: minmax(8rem, 1fr) minmax(0, 2fr);
      align-items: center;
      gap: 0.25rem 1.5rem;
      min-block-size: 60px;
      padding-block: 0.625rem;
      border-block-start: 1px solid var(--line);
      font-family: var(--sans);
      font-size: 1.0625rem;
      line-height: var(--tall, 1.4);
    }
    a:hover b {
      text-decoration: underline;
      text-underline-offset: 0.25em;
    }
    b {
      font-weight: var(--bold);
    }
    bdi {
      color: var(--quiet);
      text-align: end;
    }
    @media (max-width: 699px) {
      a {
        display: block;
      }
      bdi {
        display: block;
        text-align: start;
      }
    }
    @media print {
      a {
        display: block;
        min-block-size: 0;
        padding-block: 2pt;
        border: 0;
        font-size: 8.5pt;
      }
      .unseen {
        display: none;
      }
    }
  `,
})
export class ReportsComponent {
  settings = inject(Settings);
  sources = input.required<Source[]>();
  safeSources = computed(() => this.sources().filter((source) => safe(source.url)));
}
