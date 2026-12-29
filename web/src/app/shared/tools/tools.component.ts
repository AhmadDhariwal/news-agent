import { Component, ChangeDetectionStrategy, inject, input, computed } from '@angular/core';
import { ReadingState } from '../../core/reading-state';
import { Reader } from '../../core/reader';
import { Story } from '../../core/types';
@Component({
  selector: 'brief-tools',
  templateUrl: './tools.component.html',
  styleUrl: './tools.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToolsComponent {
  state = inject(ReadingState);
  reader = inject(Reader);
  items = input.required<Story[]>();
  count = computed(() => this.items().filter((s) => this.state.isNew(s)).length);
}
