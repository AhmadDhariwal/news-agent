import { Injectable, computed, signal } from '@angular/core';

function media(query: string) {
  const list = matchMedia(query);
  const matches = signal(list.matches);
  list.addEventListener?.('change', (e) => matches.set(e.matches));
  return matches;
}

@Injectable({ providedIn: 'root' })
export class Screen {
  private tablet = media('(min-width: 700px)');
  private desktop = media('(min-width: 1100px)');
  /** Columns for stories: 1 on phones, 2 from 700 px, 3 from 1100 px. */
  columns = computed(() => (this.desktop() ? 3 : this.tablet() ? 2 : 1));
  phone = computed(() => this.columns() === 1);
}
