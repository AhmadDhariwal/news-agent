import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Settings } from '../../core/settings';

/** English, Urdu or both. It stands in the header, and on a phone in the settings. */
@Component({
  selector: 'brief-language-choice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="group" [attr.aria-label]="settings.text('Reading language', 'پڑھنے کی زبان')">
      @for (option of options; track option.id) {
        <button
          type="button"
          [attr.lang]="option.lang"
          [attr.data-lang]="option.id"
          [attr.aria-pressed]="settings.mode() === option.id"
          (click)="settings.choose(option.id)"
        >
          {{ option.name }}
        </button>
      }
    </div>
  `,
  styles: `
    div {
      display: flex;
      gap: 0.25rem;
    }
    button {
      padding-inline: 0.75rem;
      border-radius: 22px;
      font-family: var(--sans);
      font-size: 0.9375rem;
      line-height: 1.6;
      color: var(--quiet);
    }
    button:hover {
      color: var(--ink);
    }
    [aria-pressed='true'],
    [aria-pressed='true']:hover {
      padding-inline: 1rem;
      background: var(--ink);
      color: var(--paper);
      font-weight: var(--half);
    }
  `,
})
export class LanguageChoiceComponent {
  settings = inject(Settings);
  /** Every language is written in its own letters. */
  options = [
    { id: 'en', lang: 'en', name: 'English' },
    { id: 'ur', lang: 'ur', name: 'اردو' },
    { id: 'both', lang: 'en', name: 'Both' },
  ] as const;
}
