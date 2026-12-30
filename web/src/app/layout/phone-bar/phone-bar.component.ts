import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Reading } from '../../core/reading';
import { Settings } from '../../core/settings';
import { Menu } from '../menu';

/** The menu at the bottom of a phone. */
@Component({
  selector: 'brief-phone-bar',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './phone-bar.component.html',
  styleUrl: './phone-bar.component.scss',
})
export class PhoneBarComponent {
  settings = inject(Settings);
  reading = inject(Reading);
  menu = inject(Menu);
  open() {
    this.reading.menu.set(!this.reading.menu());
    if (this.reading.menu()) window.scrollTo(0, 0);
  }
}
