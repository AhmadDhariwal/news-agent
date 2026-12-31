import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Reading } from '@core/services/reading.service';
import { Settings } from '@core/services/settings.service';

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
