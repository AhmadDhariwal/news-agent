import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { Settings } from '../../core/settings';

/** Says that the news did not arrive, with a button to try again. */
@Component({
  selector: 'brief-load-error',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="message" role="alert">
      {{ settings.text('The news could not be loaded.', 'خبریں لوڈ نہیں ہو سکیں۔') }}
    </p>
    <button type="button" class="pill" (click)="retry.emit()">
      {{ settings.text('Try again', 'دوبارہ کوشش کریں') }}
    </button>
  `,
  styles: `
    :host {
      display: block;
      max-inline-size: 1200px;
      margin-inline: auto;
      padding: 0 var(--side) 4rem;
    }
    .message {
      padding-block-end: 1rem;
    }
  `,
})
export class LoadErrorComponent {
  settings = inject(Settings);
  retry = output();
}
