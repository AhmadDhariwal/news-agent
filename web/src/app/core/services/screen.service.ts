import { Injectable, computed, signal } from '@angular/core';

function media(query: string) {
  const list = matchMedia(query);
  const matches = signal(list.matches);
  list.addEventListener?.('change', (e) => matches.set(e.matches));
  return matches;
}

@Injectable({ providedIn: 'root' })
export class ScreenService {
  private two = media('(min-width: 700px)');
  private three = media('(min-width: 1100px)');
  private four = media('(min-width: 1500px)');
  private five = media('(min-width: 2200px)');
  /** Story columns: 1 below 700 px, 2 from 700, 3 from 1100, 4 from 1500, 5 from 2200. */
  columns = computed(() =>
    this.five() ? 5 : this.four() ? 4 : this.three() ? 3 : this.two() ? 2 : 1,
  );
  phone = computed(() => this.columns() === 1);
}
