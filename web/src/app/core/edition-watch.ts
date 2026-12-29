import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Reader, urduPeriod } from './reader';
import { Edition } from './types';

export const RETURN_CHECK_MS = 10 * 60 * 1000;

export function formatSlotTime(slot: string, ur = false) {
  const [hStr = '0', mStr = '00'] = slot.split(':');
  const hour = Number(hStr) % 24;
  const h12 = hour % 12 || 12;
  const mm = mStr.padStart(2, '0');
  if (ur) return `${urduPeriod(hour)} ${h12}:${mm}`;
  return `${h12}:${mm} ${hour < 12 ? 'AM' : 'PM'}`;
}

@Injectable({ providedIn: 'root' })
export class EditionWatch {
  private http = inject(HttpClient);
  private router = inject(Router);
  private reader = inject(Reader);
  private destroyRef = inject(DestroyRef);

  private latestId: number | null = null;
  private hiddenAt: number | null = null;
  private checking = false;

  newer = signal<Edition | null>(null);
  refreshTick = signal(0);

  constructor() {
    if (typeof document !== 'undefined') {
      const listener = () => this.onVisibilityChange();
      document.addEventListener('visibilitychange', listener);
      this.destroyRef.onDestroy(() => document.removeEventListener('visibilitychange', listener));
    }
  }

  record(editionId: number | null | undefined) {
    if (typeof editionId !== 'number') return;
    if (this.latestId === null || editionId > this.latestId) {
      this.latestId = editionId;
    }
    if (this.newer() && this.newer()!.id <= this.latestId) {
      this.newer.set(null);
    }
  }

  onVisibilityChange(now = Date.now()) {
    if (document.visibilityState === 'hidden') {
      if (this.hiddenAt === null) this.hiddenAt = now;
      return;
    }
    const away = this.hiddenAt === null ? 0 : now - this.hiddenAt;
    this.hiddenAt = null;
    if (away < RETURN_CHECK_MS || this.latestId === null || this.checking) return;
    this.checkOnce();
  }

  private checkOnce() {
    this.checking = true;
    this.http.get<{ editions?: Edition[] }>('/api/editions?page=1').subscribe({
      next: (res) => {
        this.checking = false;
        const newest = res.editions?.[0];
        if (newest && this.latestId !== null && newest.id > this.latestId) {
          this.newer.set(newest);
        }
      },
      error: () => {
        this.checking = false;
      },
    });
  }

  buttonLabel() {
    const ed = this.newer();
    if (!ed) return '';
    return this.reader.ur()
      ? `نیا شمارہ: ${formatSlotTime(ed.slot, true)}`
      : `New edition: ${formatSlotTime(ed.slot, false)}`;
  }

  openNewer() {
    const ed = this.newer();
    if (!ed) return;
    this.latestId = ed.id;
    this.newer.set(null);
    this.refreshTick.update((n) => n + 1);
    this.router.navigate(['/'], { queryParams: { lang: this.reader.mode() } });
  }
}
