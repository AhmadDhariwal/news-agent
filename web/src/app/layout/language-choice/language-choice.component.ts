import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { SettingsService } from '@core/services/settings.service';

/** English, Urdu or both. It stands in the header, and on a phone in the settings. */
@Component({
  selector: 'brief-language-choice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './language-choice.component.html',
  styleUrl: './language-choice.component.scss',
})
export class LanguageChoiceComponent {
  settings = inject(SettingsService);

  /** Every language is written in its own letters. */
  options = [
    { id: 'en', lang: 'en', name: 'English' },
    { id: 'ur', lang: 'ur', name: 'اردو' },
    { id: 'both', lang: 'en', name: 'Both' },
  ] as const;
}
