import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { safe } from '@core/utils/links.util';
import { Source } from '@core/models/story.model';
import { SettingsService } from '@core/services/settings.service';

/** Links to the publishers, one line for each. */
@Component({
  selector: 'brief-reports',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss',
})
export class ReportsComponent {
  sources = input.required<Source[]>();

  settings = inject(SettingsService);

  safeSources = computed(() => this.sources().filter((source) => safe(source.url)));
}
