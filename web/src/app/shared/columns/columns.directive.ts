import { DestroyRef, Directive, ElementRef, afterRenderEffect, inject, input } from '@angular/core';
import { balance, balanced } from '../../core/balance';

/** A large picture above the text may grow a little, so that its column ends with the others. */
const GROWING = '.tall > img';
const MOST_GROWTH = 0.5;

/**
 * Puts the children into columns of almost the same height. The order in the page stays the same,
 * so the keyboard and a screen reader still follow the importance of the stories.
 */
@Directive({ selector: '[briefColumns]' })
export class ColumnsDirective {
  count = input.required<number>({ alias: 'briefColumns' });
  /** A new key means other stories or another language: then every story may get a new column. */
  key = input('', { alias: 'briefColumnsKey' });
  private host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private place: number[] = [];
  private lastKey = '';
  private observer?: ResizeObserver;

  constructor() {
    if (typeof ResizeObserver === 'undefined') return;
    // Runs before the browser paints, also when a font loads, a picture fails or a summary opens.
    this.observer = new ResizeObserver(() => this.arrange());
    inject(DestroyRef).onDestroy(() => this.observer?.disconnect());
    afterRenderEffect(() => {
      this.count();
      this.key();
      this.observer?.disconnect();
      this.observer?.observe(this.host);
      for (const cell of this.host.children) this.observer?.observe(cell);
      this.arrange();
    });
  }

  private arrange() {
    const cells = [...this.host.children] as HTMLElement[];
    const columns = this.count();
    this.host.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
    this.host.classList.toggle('arranged', columns > 1);
    if (columns < 2) {
      for (const cell of cells) {
        cell.style.gridArea = '';
        cell.style.removeProperty('--grow');
      }
      return;
    }
    // Without the part that a picture grew before.
    const grown = cells.map((cell) => parseFloat(cell.style.getPropertyValue('--grow')) || 0);
    const heights = cells.map((cell, i) => {
      const picture = cell.querySelector(GROWING);
      return Math.ceil(cell.getBoundingClientRect().height - (picture ? grown[i] : 0));
    });
    const key = [columns, this.host.clientWidth, cells.length, this.key()].join();
    // Stories do not jump to another column while somebody reads. An open summary only moves those below it.
    const keep =
      key === this.lastKey &&
      (balanced(heights, this.place, columns) || this.host.querySelector('[data-open]'));
    if (!keep) this.place = balance(heights, columns);
    this.lastKey = key;
    const ends = Array<number>(columns).fill(0);
    heights.forEach((height, i) => (ends[this.place[i]] += height));
    const next = Array<number>(columns).fill(1);
    cells.forEach((cell, i) => {
      const column = this.place[i];
      const picture = cell.querySelector(GROWING);
      const gap = Math.max(...ends) - ends[column];
      const grow = picture ? Math.min(gap, Math.round(cell.clientWidth * MOST_GROWTH)) : 0;
      ends[column] += grow;
      cell.style.setProperty('--grow', grow + 'px');
      cell.style.gridArea = `${next[column]} / ${column + 1} / span ${heights[i] + grow} / span 1`;
      next[column] += heights[i] + grow;
    });
  }
}
