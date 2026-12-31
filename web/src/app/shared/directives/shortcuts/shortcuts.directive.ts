import { Directive, HostListener, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ReadingService } from '@core/services/reading.service';
import { SavingService } from '@core/services/saving.service';
import { SettingsService } from '@core/services/settings.service';

/** J and K go from story to story, S saves, / opens the search and ? shows this help. */
@Directive({ selector: '[briefShortcuts]' })
export class ShortcutsDirective {
  private router = inject(Router);
  private reading = inject(ReadingService);
  private settings = inject(SettingsService);
  private saving = inject(SavingService);
  @HostListener('document:keydown', ['$event'])
  key(e: KeyboardEvent) {
    if (
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement ||
      (e.target as HTMLElement)?.isContentEditable
    )
      return;
    const key = e.key.toLowerCase();
    if (key === 'escape') {
      // The focus goes back to the button that opened the menu.
      if (this.reading.menu())
        document
          .querySelector<HTMLElement>('button[aria-expanded=true]:is(.settings, .active)')
          ?.focus();
      this.reading.help.set(false);
      this.reading.menu.set('');
      return;
    }
    if (!['j', 'k', 's', '/', '?'].includes(key)) return;
    e.preventDefault();
    if (key === '/') {
      if (this.router.url.startsWith('/search')) {
        document.querySelector<HTMLInputElement>('input[type=search]')?.focus();
        return;
      }
      this.router.navigate(['/search'], { queryParams: { lang: this.settings.mode() } });
      return;
    }
    if (key === '?') {
      this.reading.help.update((v) => !v);
      return;
    }
    const links = [...document.querySelectorAll<HTMLElement>('[data-story]')].filter(
      (el) => el.offsetParent !== null,
    );
    const index = links.findIndex((el) => el === document.activeElement);
    if (key === 's') {
      const id = Number(
        document.querySelector('[data-detail]')?.getAttribute('data-detail') ??
          links[Math.max(index, 0)]?.dataset['story'],
      );
      if (id) this.saving.toggle(id);
      return;
    }
    const el = links[Math.max(0, Math.min(links.length - 1, index + (key === 'j' ? 1 : -1)))];
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'center' });
  }
}
