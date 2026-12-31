import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Reading } from '../../core/reading';
import { Settings } from '../../core/settings';
import { IconComponent } from '../../shared/icon/icon.component';
import { Menu } from '../menu';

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
  settings = inject(Settings);
  reading = inject(Reading);
  menu = inject(Menu);

  sectionsOpen = computed(() => this.reading.menu() === 'sections');

  toggleSections() {
    this.reading.menu.set(this.sectionsOpen() ? '' : 'sections');
  }
}
