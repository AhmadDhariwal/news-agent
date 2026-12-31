import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from './api.service';
import { formatSlotTime } from '@core/utils/format.util';
import { SettingsService } from './settings.service';
import { Edition } from '@core/models/edition.model';

export const RETURN_CHECK_MS = 10 * 60 * 1000;

@Injectable({ providedIn: 'root' })
export class EditionWatchService {
  private api = inject(ApiService);
  private router = inject(Router);
  private settings = inject(SettingsService);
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
    this.api.loadNewestEditions().subscribe({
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
    return this.settings.ur()
      ? `نیا شمارہ: ${formatSlotTime(ed.slot, true)}`
      : `New edition: ${formatSlotTime(ed.slot, false)}`;
  }

  openNewer() {
    const ed = this.newer();
    if (!ed) return;
    this.latestId = ed.id;
    this.newer.set(null);
    this.refreshTick.update((n) => n + 1);
    this.router.navigate(['/'], { queryParams: { lang: this.settings.mode() } });
  }
}
