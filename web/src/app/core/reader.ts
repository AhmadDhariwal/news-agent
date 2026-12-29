import { Injectable, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Mode, Story } from './types';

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
export class Reader {
  private router = inject(Router);
  private query = toSignal(inject(ActivatedRoute).queryParamMap);
  readonly options = [
    { id: 'en', name: 'English' },
    { id: 'ur', name: 'Urdu' },
    { id: 'both', name: 'Both' },
  ] as const;
  printing = signal(false);
  readonly mode = computed(() => {
    if (this.printing()) return 'both';
    const value = this.query()?.get('lang') ?? read('language');
    return this.options.find((o) => o.id === value)?.id ?? 'both';
  });
  ur = computed(() => this.mode() === 'ur');
  text(en: string, ur: string) {
    return this.ur() ? ur : en;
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
  demo = signal(false);
  theme = signal(read('theme') ?? 'system');
  private media = matchMedia('(prefers-color-scheme: dark)');
  private system = signal(this.media.matches);
  constructor() {
    this.media.addEventListener?.('change', (e) => this.system.set(e.matches));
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

export function safe(url: string | null) {
  return url && /^https?:\/\//i.test(url) ? url : null;
}

export function stamp(date: Date, ur = false, full = false) {
  const timeZone = 'Asia/Karachi';
  const day = date
    .toLocaleDateString(ur ? 'ur-PK' : 'en-GB', {
      timeZone,
      weekday: full ? undefined : 'short',
      day: 'numeric',
      month: full ? 'long' : 'short',
      year: full ? 'numeric' : undefined,
    })
    .replace(',', '');
  const clock = date.toLocaleTimeString('en-US', { timeZone, hour: 'numeric', minute: '2-digit' });
  return day + (ur ? '، ' + clock.replace('AM', 'صبح').replace('PM', 'شام') : ', ' + clock);
}
export function time(item: Story, full = false, ur = false) {
  return stamp(new Date(item.published_at), ur, full);
}
