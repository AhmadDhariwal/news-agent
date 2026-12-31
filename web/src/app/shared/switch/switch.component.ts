import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Reading } from '../../core/reading';
import { Settings } from '../../core/settings';

/** Full or Quick. */
@Component({
  selector: 'brief-switch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './switch.component.html',
  styleUrl: './switch.component.scss',
})
export class SwitchComponent {
  settings = inject(Settings);
  reading = inject(Reading);
}
