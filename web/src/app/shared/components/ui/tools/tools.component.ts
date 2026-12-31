import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { when } from '@core/utils/format.util';
import { ReadingService } from '@core/services/reading.service';
import { SettingsService } from '@core/services/settings.service';
import { SwitchComponent } from '@shared/components/ui/switch/switch.component';

/** The quiet row above the news: how many stories are new, and Full or Quick. */
@Component({
  selector: 'brief-tools',
  imports: [SwitchComponent],
  templateUrl: './tools.component.html',
  styleUrl: './tools.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'screen-only' },
})
export class ToolsComponent {
  total = input.required<number>();
  /** How many stories are new. Null: this page has no such choice. */
  fresh = input<number | null>(null);

  reading = inject(ReadingService);
  settings = inject(SettingsService);
  private router = inject(Router);

  showNews = computed(() => this.fresh() !== null && !!this.reading.marker());
  since = computed(() => when(new Date(this.reading.marker()), this.settings.ur()));

  toggle() {
    this.router.navigate([], {
      queryParams: { show: this.settings.onlyNew() ? null : 'new', page: null },
      queryParamsHandling: 'merge',
    });
  }
}
