import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Reading } from '../../core/reading';
import { Settings } from '../../core/settings';

/** Full or Quick. */
@Component({
  selector: 'brief-switch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="group" [attr.aria-label]="settings.text('View', 'انداز')">
      <button
        type="button"
        [attr.aria-pressed]="!reading.quick()"
        (click)="reading.setQuick(false)"
      >
        {{ settings.text('Full', 'مکمل') }}
      </button>
      <button type="button" [attr.aria-pressed]="reading.quick()" (click)="reading.setQuick(true)">
        {{ settings.text('Quick', 'مختصر') }}
      </button>
    </div>
  `,
  styles: `
    div {
      display: flex;
      padding: 4px;
      border-radius: 26px;
      background: var(--switch);
    }
    button {
      padding-inline: 1.25rem;
      border-radius: 22px;
      color: var(--quiet);
    }
    [aria-pressed='true'] {
      background: var(--chosen);
      color: var(--ink);
      font-weight: var(--bold);
    }
    @media (max-width: 359px) {
      button {
        padding-inline: 0.75rem;
      }
    }
  `,
})
export class SwitchComponent {
  settings = inject(Settings);
  reading = inject(Reading);
}
