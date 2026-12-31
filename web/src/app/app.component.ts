import {
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  HostListener,
  effect,
  inject,
} from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { EditionWatchService } from '@core/services/edition-watch.service';
import { ReadingService } from '@core/services/reading.service';
import { SettingsService } from '@core/services/settings.service';
import { FooterComponent } from '@layout/footer/footer.component';
import { HeaderComponent } from '@layout/header/header.component';
import { PhoneBarComponent } from '@layout/phone-bar/phone-bar.component';
import { SettingsMenuComponent } from '@layout/settings-menu/settings-menu.component';
import { ShortcutsDirective } from '@shared/directives/shortcuts/shortcuts.directive';

/** The frame around every page. */
@Component({
  selector: 'daily-brief',
  imports: [
    FooterComponent,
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
  settings = inject(SettingsService);
  reading = inject(ReadingService);
  watch = inject(EditionWatchService);
  private app = inject(ApplicationRef);
  private router = inject(Router);

  private path = '';

  constructor() {
    this.router.events.subscribe((event) => {
      if (!(event instanceof NavigationEnd)) return;
      this.reading.marker.set(this.reading.touch());
      // Another language or filter is still the same page, so an open menu or text stays open.
      const path = event.urlAfterRedirects.split('?')[0];
      if (path === this.path) return;
      this.path = path;
      this.reading.menu.set('');
      this.reading.opened.set(null);
      this.reading.help.set(false);
      this.reading.message.set('');
    });
    effect(() => {
      const lang = this.settings.ur() ? 'ur' : 'en';
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
      document.documentElement.style.fontSize = [90, 100, 115, 130][this.reading.size()] + '%';
    });
  }

  @HostListener('window:beforeprint')
  beforePrint() {
    this.settings.printing.set(true);
    // The browser prints right after this, so the full text must be on the page now.
    this.app.tick();
  }

  @HostListener('window:afterprint')
  afterPrint() {
    this.settings.printing.set(false);
  }
}
