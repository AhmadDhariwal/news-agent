import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Settings } from '../../core/settings';
import { SectionMenuComponent } from '../section-menu/section-menu.component';

/** The name of the newspaper, the language and the menu of the sections. */
@Component({
  selector: 'brief-header',
  imports: [RouterLink, SectionMenuComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  settings = inject(Settings);
}
