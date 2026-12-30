import { Component, ChangeDetectionStrategy, inject, input, computed } from '@angular/core';
import { Router } from '@angular/router';
import { ReadingState } from '../../core/reading-state';
import { Reader, when } from '../../core/reader';

/** Two choices above a list: how much text, and all stories or only the new ones. */
@Component({
  selector: 'brief-tools',
  templateUrl: './tools.component.html',
  styleUrl: './tools.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToolsComponent {
  state = inject(ReadingState);
  reader = inject(Reader);
  private router = inject(Router);
  total = input.required<number>();
  /** How many stories are new. Null: this page has no such choice. */
  fresh = input<number | null>(null);
  since = computed(() => when(new Date(this.state.marker()), this.reader.ur()));
  show(onlyNew: boolean) {
    this.router.navigate([], {
      queryParams: { show: onlyNew ? 'new' : null, page: null },
      queryParamsHandling: 'merge',
    });
  }
}
