import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { longDay } from '../../core/format';
import { Reading } from '../../core/reading';
import { Settings } from '../../core/settings';
import { IconComponent } from '../../shared/icon/icon.component';
import { LanguageChoiceComponent } from '../language-choice/language-choice.component';
import { SectionMenuComponent } from '../section-menu/section-menu.component';

/** The date, the name of the newspaper, the language and the menu. */
@Component({
  selector: 'brief-header',
  imports: [IconComponent, LanguageChoiceComponent, RouterLink, SectionMenuComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  settings = inject(Settings);
  reading = inject(Reading);

  settingsOpen = computed(() => this.reading.menu() === 'settings');

  today() {
    return longDay(new Date(), this.settings.ur());
  }

  toggleSettings() {
    this.reading.menu.set(this.settingsOpen() ? '' : 'settings');
  }
}
