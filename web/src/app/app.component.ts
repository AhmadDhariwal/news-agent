import {
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  inject,
  effect,
  HostListener,
} from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { Settings } from './core/settings';
import { Reading } from './core/reading';
import { EditionWatch } from './core/edition-watch';
import { HeaderComponent } from './layout/header/header.component';
import { PhoneBarComponent } from './layout/phone-bar/phone-bar.component';
import { SettingsMenuComponent } from './layout/settings-menu/settings-menu.component';
import { ShortcutsDirective } from './layout/shortcuts.directive';

/** The frame around every page. */
@Component({
  selector: 'daily-brief',
  imports: [
    HeaderComponent,
    PhoneBarComponent,
    RouterOutlet,
    SettingsMenuComponent,
    ShortcutsDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  private app = inject(ApplicationRef);
  @HostListener('window:beforeprint') beforePrint() {
    this.settings.printing.set(true);
    // The browser prints right after this, so the full text must be on the page now.
    this.app.tick();
  }
  @HostListener('window:afterprint') afterPrint() {
    this.settings.printing.set(false);
  }
  settings = inject(Settings);
  reading = inject(Reading);
  watch = inject(EditionWatch);
  private router = inject(Router);
  constructor() {
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        this.reading.menu.set(false);
        this.reading.help.set(false);
        this.reading.message.set('');
        this.reading.marker.set(this.reading.touch());
      }
    });
    effect(() => {
      const lang = this.settings.ur() ? 'ur' : 'en';
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
      document.documentElement.style.fontSize = [90, 100, 115, 130][this.reading.size()] + '%';
    });
  }
}
