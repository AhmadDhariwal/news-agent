import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { longDay } from '@core/utils/format.util';
import { ReadingService } from '@core/services/reading.service';
import { SettingsService } from '@core/services/settings.service';
import { IconComponent } from '@shared/components/ui/icon/icon.component';
import { LanguageChoiceComponent } from '@layout/language-choice/language-choice.component';
import { SectionMenuComponent } from '@layout/section-menu/section-menu.component';

/** The date, the name of the newspaper, the language and the menu. */
@Component({
  selector: 'brief-header',
  imports: [IconComponent, LanguageChoiceComponent, RouterLink, SectionMenuComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  settings = inject(SettingsService);
  reading = inject(ReadingService);

  settingsOpen = computed(() => this.reading.menu() === 'settings');

  today() {
    return longDay(new Date(), this.settings.ur());
  }

  toggleSettings() {
    this.reading.menu.set(this.settingsOpen() ? '' : 'settings');
  }
}
