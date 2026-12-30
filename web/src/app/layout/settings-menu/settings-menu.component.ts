import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Reading } from '../../core/reading';
import { Settings } from '../../core/settings';
import { Menu } from '../menu';

/** Text size, colours and help. On small screens also the pages that have no place in the menu. */
@Component({
  selector: 'brief-settings-menu',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings-menu.component.html',
  styleUrl: './settings-menu.component.scss',
})
export class SettingsMenuComponent {
  settings = inject(Settings);
  reading = inject(Reading);
  menu = inject(Menu);
}
