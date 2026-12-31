import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Settings } from '@core/services/settings.service';
import { Menu } from '@core/services/menu.service';

/** All pages in one line. On a narrow screen the line scrolls. */
@Component({
  selector: 'brief-section-menu',
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './section-menu.component.html',
  styleUrl: './section-menu.component.scss',
})
export class SectionMenuComponent {
  settings = inject(Settings);
  menu = inject(Menu);

  primaryPages = computed(() => [this.menu.today(), ...this.menu.sections()]);
}
