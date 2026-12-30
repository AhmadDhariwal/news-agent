import { Injectable, computed, signal } from '@angular/core';

function media(query: string) {
  const list = matchMedia(query);
  const matches = signal(list.matches);
  list.addEventListener?.('change', (e) => matches.set(e.matches));
  return matches;
}

@Injectable({ providedIn: 'root' })
export class Screen {
  private tablet = media('(min-width: 760px)');
  private desktop = media('(min-width: 1280px)');
  /** Columns for stories: 1 on phones, 2 from 760 px, 3 from 1280 px. */
  columns = computed(() => (this.desktop() ? 3 : this.tablet() ? 2 : 1));
}
