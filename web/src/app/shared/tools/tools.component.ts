import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { when } from '../../core/format';
import { Reading } from '../../core/reading';
import { Settings } from '../../core/settings';
import { SwitchComponent } from '../switch/switch.component';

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
  reading = inject(Reading);
  settings = inject(Settings);
  private router = inject(Router);
  total = input.required<number>();
  /** How many stories are new. Null: this page has no such choice. */
  fresh = input<number | null>(null);
  since = computed(() => when(new Date(this.reading.marker()), this.settings.ur()));
  toggle() {
    this.router.navigate([], {
      queryParams: { show: this.settings.onlyNew() ? null : 'new', page: null },
      queryParamsHandling: 'merge',
    });
  }
}
