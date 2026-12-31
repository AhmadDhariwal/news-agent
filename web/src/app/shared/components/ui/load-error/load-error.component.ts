import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { SettingsService } from '@core/services/settings.service';

/** Says that the news did not arrive, with a button to try again. */
@Component({
  selector: 'brief-load-error',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './load-error.component.html',
  styleUrl: './load-error.component.scss',
})
export class LoadErrorComponent {
  retry = output();

  settings = inject(SettingsService);
}
