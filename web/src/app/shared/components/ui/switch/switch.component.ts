import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ReadingService } from '@core/services/reading.service';
import { SettingsService } from '@core/services/settings.service';

/** Full or Quick. */
@Component({
  selector: 'brief-switch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './switch.component.html',
  styleUrl: './switch.component.scss',
})
export class SwitchComponent {
  settings = inject(SettingsService);
  reading = inject(ReadingService);
}
