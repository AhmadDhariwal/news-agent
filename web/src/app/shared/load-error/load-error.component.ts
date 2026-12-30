import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { Settings } from '../../core/settings';

/** Says that the news did not arrive, with a button to try again. */
@Component({
  selector: 'brief-load-error',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p role="alert">
      {{ settings.text('The news could not be loaded.', 'خبریں لوڈ نہیں ہو سکیں۔') }}
    </p>
    <button type="button" (click)="retry.emit()">
      {{ settings.text('Try again', 'دوبارہ کوشش کریں') }}
    </button>
  `,
})
export class LoadErrorComponent {
  settings = inject(Settings);
  retry = output();
}
