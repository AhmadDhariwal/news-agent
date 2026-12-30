import { Injectable, computed, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReadingState } from './reading-state';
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
  save(id: number) {
    const saved = this.state.save(id);
    this.state.notify(
      saved
        ? this.text('Saved', 'محفوظ ہو گئی')
        : this.text('Removed from saved stories', 'محفوظ خبروں سے ہٹا دی گئی'),
    );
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
  private state = inject(ReadingState);
  /** The choice "New since your last visit" is in the address. It needs an earlier visit. */
  onlyNew = computed(() => this.query()?.get('show') === 'new' && !!this.state.marker());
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

export function safe(url: string | null) {
  return url && /^https?:\/\//i.test(url) ? url : null;
}

export function urduPeriod(hour: number) {
  if (hour >= 5 && hour < 12) return 'صبح';
  if (hour >= 12 && hour < 17) return 'دوپہر';
  if (hour >= 17 && hour < 20) return 'شام';
  return 'رات';
}

const timeZone = 'Asia/Karachi';

function clock(date: Date, ur: boolean) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24;
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  const h12 = hour % 12 || 12;
  return ur
    ? `${urduPeriod(hour)} ${h12}:${minute}`
    : `${h12}:${minute} ${hour < 12 ? 'AM' : 'PM'}`;
}

export function stamp(date: Date, ur = false, full = false) {
  const day = date
    .toLocaleDateString(ur ? 'ur-PK' : 'en-GB', {
      timeZone,
      weekday: full ? undefined : 'short',
      day: 'numeric',
      month: full ? 'long' : 'short',
      year: full ? 'numeric' : undefined,
    })
    .replace(',', '');
  return `${day}${ur ? '،' : ','} ${clock(date, ur)}`;
}

/** Short time for lists: only the hour today, "Yesterday" before that, then the date. */
export function when(date: Date, ur = false, now = new Date()) {
  const day = (d: Date) => d.toLocaleDateString('en-CA', { timeZone });
  if (day(date) === day(now)) return clock(date, ur);
  if (day(date) === day(new Date(+now - 86400000)))
    return (ur ? 'گزشتہ روز، ' : 'Yesterday, ') + clock(date, ur);
  return stamp(date, ur);
}

/** The shortest time, for Quick view: "25 min ago", "3 h ago", then the date. */
export function ago(date: Date, ur = false, now = new Date()) {
  const minutes = Math.round((+now - +date) / 60000);
  if (minutes < 0) return when(date, ur, now);
  if (minutes < 60) {
    const some = Math.max(1, minutes);
    return ur ? `${some} منٹ پہلے` : `${some} min ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return ur ? `${hours} گھنٹے پہلے` : `${hours} h ago`;
  // The date without the hour, which comes after the last comma.
  return stamp(date, ur)
    .split(/(?=[,،])/)
    .slice(0, -1)
    .join('');
}

export function editionStamp(date: string, slot: string, ur = false, full = false) {
  return stamp(new Date(date + 'T' + slot + ':00+05:00'), ur, full);
}

export function time(item: Story, full = false, ur = false) {
  return stamp(new Date(item.published_at), ur, full);
}
