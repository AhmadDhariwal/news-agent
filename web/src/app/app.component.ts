import {
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  inject,
  effect,
  HostListener,
  signal,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet, NavigationEnd } from '@angular/router';
import { Reader } from './core/reader';
import { ReadingState } from './core/reading-state';
import { EditionWatch } from './core/edition-watch';

@Component({
  selector: 'daily-brief',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  private app = inject(ApplicationRef);
  @HostListener('window:beforeprint') beforePrint() {
    this.reader.printing.set(true);
    // The browser prints right after this, so the full text must be on the page now.
    this.app.tick();
  }
  @HostListener('window:afterprint') afterPrint() {
    this.reader.printing.set(false);
  }
  toggle = (v: boolean) => !v;
  menu() {
    this.state.menu.update(this.toggle);
    if (this.state.menu()) window.scrollTo(0, 0);
  }
  reader = inject(Reader);
  state = inject(ReadingState);
  watch = inject(EditionWatch);
  router = inject(Router);
  primary = ['Today', 'Pakistan', 'World', 'Headlines'];
  others = ['Business', 'Technology', 'Sport', 'Entertainment', 'Search', 'Archive', 'Saved'];
  /** The menu shows how many stories are saved. */
  menuLabel(name: string) {
    const saved = this.state.saved().length;
    return this.reader.label(name) + (name === 'Saved' && saved ? ` (${saved})` : '');
  }
  route(name: string) {
    return name === 'Today'
      ? '/'
      : (this.others.slice(0, 4).includes(name) ? '/category/' : '/') + name.toLowerCase();
  }
  constructor() {
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        this.state.menu.set(false);
        this.state.help.set(false);
        this.state.message.set('');
        this.state.marker.set(this.state.touch());
      }
    });
    effect(() => {
      const lang = this.reader.ur() ? 'ur' : 'en';
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
      document.documentElement.style.fontSize = [90, 100, 115, 130][this.state.size()] + '%';
    });
  }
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
      this.state.help.set(false);
      this.state.menu.set(false);
      return;
    }
    if (!['j', 'k', 's', '/', '?'].includes(key)) return;
    e.preventDefault();
    if (key === '/') {
      if (this.router.url.startsWith('/search')) {
        document.querySelector<HTMLInputElement>('input[type=search]')?.focus();
        return;
      }
      this.router.navigate(['/search'], { queryParams: { lang: this.reader.mode() } });
      return;
    }
    if (key === '?') {
      this.state.help.update((v) => !v);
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
      if (id) this.reader.save(id);
      return;
    }
    const el = links[Math.max(0, Math.min(links.length - 1, index + (key === 'j' ? 1 : -1)))];
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'center' });
  }
}
