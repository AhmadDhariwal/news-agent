import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Reading } from '../../core/reading';
import { Settings } from '../../core/settings';
import { Menu } from '../menu';

/** The sections in one line, for screens that are wide enough. */
@Component({
  selector: 'brief-section-menu',
  imports: [RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './section-menu.component.html',
  styleUrl: './section-menu.component.scss',
})
export class SectionMenuComponent {
  settings = inject(Settings);
  reading = inject(Reading);
  menu = inject(Menu);
}
