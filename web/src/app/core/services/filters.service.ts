import { Injectable, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { SettingsService } from './settings.service';

/** The filters of a page stand in the address, so Back, reload and a shared link keep them. */
@Injectable({ providedIn: 'root' })
export class FiltersService {
  private router = inject(Router);
  private settings = inject(SettingsService);
  private query = toSignal(inject(ActivatedRoute).queryParamMap);
  page = computed(() => Number(this.value('page') || 1));
  value(key: string) {
    return this.query()?.get(key) ?? '';
  }
  /** The values of these filters, for a request to the server. */
  values(...keys: string[]): Record<string, string> {
    return Object.fromEntries(keys.map((key) => [key, this.value(key)]));
  }
  change(key: string, value: string | number) {
    this.router.navigate([], {
      // Another filter starts again on page 1, and another region has other countries.
      queryParams: { page: null, ...(key === 'region' && { country: null }), [key]: value || null },
      queryParamsHandling: 'merge',
      // Typing in the search field makes one step in the history, not one for every letter.
      replaceUrl: key === 'q',
    });
  }
  clear() {
    this.router.navigate([], { queryParams: { lang: this.settings.mode() } });
  }
}
