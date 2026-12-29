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
  readonly mode = computed(() => {
    const value = this.query()?.get('lang') ?? read('language');
    return this.options.find((o) => o.id === value)?.id ?? 'both';
  });
  readonly dark = signal(
    (read('theme') ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) ===
      'dark',
  );
  choose(lang: Mode) {
    remember('language', lang);
    this.router.navigate([], {
      queryParams: { lang },
      queryParamsHandling: 'merge',
      preserveFragment: true,
    });
  }
  toggle() {
    this.dark.update((d) => !d);
    remember('theme', this.dark() ? 'dark' : 'light');
  }
}

export function safe(url: string | null) {
  return url && /^https?:\/\//i.test(url) ? url : null;
}

export function time(item: Story, full = false) {
  const date = new Date(item.published_at);
  const zone = { timeZone: 'Asia/Karachi' };
  const day = new Intl.DateTimeFormat('en-CA', zone);
  const minutes = Math.floor((Date.now() - date.getTime()) / 60000);
  if (!full && minutes >= 0 && day.format(date) === day.format(new Date())) {
    const hours = Math.floor(minutes / 60);
    return hours ? hours + ' hour' + (hours === 1 ? '' : 's') + ' ago' : minutes + ' min ago';
  }
  return (
    date.toLocaleString('en-GB', {
      ...zone,
      dateStyle: full ? 'long' : 'medium',
      timeStyle: 'short',
    }) + ' PKT'
  );
}
