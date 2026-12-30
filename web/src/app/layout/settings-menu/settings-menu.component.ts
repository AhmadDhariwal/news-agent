import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Reading } from '../../core/reading';
import { Settings } from '../../core/settings';
import { LanguageChoiceComponent } from '../language-choice/language-choice.component';

/** Colours, text size and help. On a phone also the language. */
@Component({
  selector: 'brief-settings-menu',
  imports: [LanguageChoiceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings-menu.component.html',
  styleUrl: './settings-menu.component.scss',
})
export class SettingsMenuComponent {
  settings = inject(Settings);
  reading = inject(Reading);
  sizes = [
    { en: 'Small', ur: 'چھوٹا' },
    { en: 'Normal', ur: 'عام' },
    { en: 'Large', ur: 'بڑا' },
    { en: 'Very large', ur: 'بہت بڑا' },
  ];
}
