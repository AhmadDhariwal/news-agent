import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { safe } from '../../../../core/links';
import { Source } from '../../../../core/models';
import { Settings } from '../../../../core/settings';

/** Links to the publishers, one line for each. */
@Component({
  selector: 'brief-reports',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss',
})
export class ReportsComponent {
  sources = input.required<Source[]>();

  settings = inject(Settings);

  safeSources = computed(() => this.sources().filter((source) => safe(source.url)));
}
