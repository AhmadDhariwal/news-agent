import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { ReadingService } from '@core/services/reading.service';
import { SettingsService } from '@core/services/settings.service';
import { IconComponent } from '@shared/components/ui/icon/icon.component';
import { MenuService } from '@core/services/menu.service';

/** The menu at the bottom of a phone. "Sections" opens a list above it. */
@Component({
  selector: 'brief-phone-bar',
  imports: [IconComponent, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './phone-bar.component.html',
  styleUrl: './phone-bar.component.scss',
  host: { class: 'screen-only' },
})
export class PhoneBarComponent {
  settings = inject(SettingsService);
  reading = inject(ReadingService);
  menu = inject(MenuService);

  sectionsOpen = computed(() => this.reading.menu() === 'sections');

  toggleSections() {
    this.reading.menu.set(this.sectionsOpen() ? '' : 'sections');
  }
}
