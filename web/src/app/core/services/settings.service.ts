import { Injectable, computed, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReadingService } from './reading.service';
import { Mode } from '@core/models/story.model';

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Private browsing */
  }
}

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private router = inject(Router);
  private title = inject(Title);
  private query = toSignal(inject(ActivatedRoute).queryParamMap);
  private printMedia = typeof matchMedia === 'function' ? matchMedia('print') : null;
  printing = signal(this.printMedia?.matches ?? false);
  readonly mode = computed(() => {
    if (this.printing()) return 'both';
    const value = this.query()?.get('lang') ?? read('language');
    return (['en', 'ur', 'both'] as const).find((mode) => mode === value) ?? 'both';
  });
  ur = computed(() => this.mode() === 'ur');
  text(en: string, ur: string) {
    return this.ur() ? ur : en;
  }
  setTitle(page?: string | null) {
    const brand = this.text('The Daily Brief', 'ڈیلی بریف');
    this.title.setTitle(page ? `${page} — ${brand}` : brand);
  }
  label(name: string) {
    const words: Record<string, string> = {
      today: 'آج',
      pakistan: 'پاکستان',
      world: 'دنیا',
      business: 'کاروبار',
      technology: 'ٹیکنالوجی',
      sport: 'کھیل',
      entertainment: 'تفریح',
      more: 'مزید',
      headlines: 'سرخیاں',
      archive: 'پرانی خبریں',
      search: 'تلاش',
      saved: 'محفوظ',
      edition: 'شمارہ',
      national: 'قومی',
      provincial: 'صوبائی',
      economy: 'معیشت',
      security: 'سلامتی',
      courts: 'عدالتیں',
      other: 'دیگر',
      settings: 'ترتیبات',
      sections: 'حصے',
    };
    return this.ur() ? (words[name.toLowerCase()] ?? name) : name;
  }
  private reading = inject(ReadingService);
  /** The choice "New since your last visit" is in the address. It needs an earlier visit. */
  onlyNew = computed(() => this.query()?.get('show') === 'new' && !!this.reading.marker());
  demo = signal(false);
  /** True when at least one email edition exists in this database, false when none has been sent. */
  hasEditions = signal<boolean | null>(null);
  theme = signal(read('theme') ?? 'system');
  private media = matchMedia('(prefers-color-scheme: dark)');
  private system = signal(this.media.matches);
  constructor() {
    this.media.addEventListener?.('change', (e) => this.system.set(e.matches));
    this.printMedia?.addEventListener?.('change', (e) => this.printing.set(e.matches));
  }
  dark = computed(() => (this.theme() === 'system' ? this.system() : this.theme() === 'dark'));
  setTheme(value: string) {
    this.theme.set(value);
    remember('theme', value);
  }
  choose(lang: Mode) {
    remember('language', lang);
    this.router.navigate([], {
      queryParams: { lang },
      queryParamsHandling: 'merge',
      preserveFragment: true,
    });
  }
}
