import { Injectable, computed, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Reading } from './reading';
import { Mode, Story } from './models';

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
export class Settings {
  private router = inject(Router);
  private title = inject(Title);
  private query = toSignal(inject(ActivatedRoute).queryParamMap);
  readonly options = [
    { id: 'en', name: 'English' },
    { id: 'ur', name: 'Urdu' },
    { id: 'both', name: 'Both' },
  ] as const;
  private printMedia = typeof matchMedia === 'function' ? matchMedia('print') : null;
  printing = signal(this.printMedia?.matches ?? false);
  readonly mode = computed(() => {
    if (this.printing()) return 'both';
    const value = this.query()?.get('lang') ?? read('language');
    return this.options.find((o) => o.id === value)?.id ?? 'both';
  });
  ur = computed(() => this.mode() === 'ur');
  text(en: string, ur: string) {
    return this.ur() ? ur : en;
  }
  setTitle(page?: string | null) {
    const brand = this.text('The Daily Brief', 'ڈیلی بریف');
    this.title.setTitle(page ? `${page} — ${brand}` : brand);
  }
  /** The English text to show, or null. If the chosen language is missing, the other one is used. */
  english({ content_en, content_ur }: Story) {
    return this.mode() === 'ur' && content_ur ? null : content_en;
  }
  urdu({ content_en, content_ur }: Story) {
    return this.mode() === 'en' && content_en ? null : content_ur;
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
      english: 'انگریزی',
      urdu: 'اردو',
      both: 'دونوں',
      headlines: 'سرخیاں',
      archive: 'گزشتہ شمارے',
      search: 'تلاش',
      saved: 'محفوظ خبریں',
      edition: 'شمارہ',
      national: 'قومی',
      provincial: 'صوبائی',
      economy: 'معیشت',
      security: 'سلامتی',
      courts: 'عدالتیں',
      other: 'دیگر',
      settings: 'ترتیبات',
    };
    return this.ur() ? (words[name.toLowerCase()] ?? name) : name;
  }
  private reading = inject(Reading);
  /** The choice "New since your last visit" is in the address. It needs an earlier visit. */
  onlyNew = computed(() => this.query()?.get('show') === 'new' && !!this.reading.marker());
  demo = signal(false);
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
  toggle() {
    this.setTheme(this.dark() ? 'light' : 'dark');
  }
}
