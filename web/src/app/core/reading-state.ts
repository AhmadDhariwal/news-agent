import { Injectable, signal, computed } from '@angular/core';
import { Story } from './types';

export function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem('brief:' + key);
    if (!raw) return fallback;
    const value = JSON.parse(raw);
    if (Array.isArray(fallback))
      return Array.isArray(value) ? (value.filter(Number.isSafeInteger) as T) : fallback;
    return typeof value === typeof fallback ? value : fallback;
  } catch {
    return fallback;
  }
}
export function write(key: string, value: unknown) {
  try {
    localStorage.setItem('brief:' + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function visit(now: number) {
  const last = read('last', 0);
  const marker = now - last >= 1800000 ? last : read('marker', 0);
  write('marker', marker);
  write('last', now);
  return marker;
}

export interface ReturnTarget {
  path: string;
  query: Record<string, string>;
  labelEn: string;
  labelUr: string;
  y: number;
}

@Injectable({ providedIn: 'root' })
export class ReadingState {
  saved = signal(read<number[]>('saved', []));
  seen = signal(read<number[]>('seen', []));
  memory = signal(true);
  marker = signal(visit(Date.now()));
  touch() {
    return visit(Date.now());
  }
  quick = signal(read('quick', false));
  size = signal(Math.max(0, Math.min(3, read('size', 1))));
  returnPosition: { url: string; y: number } | null = null;
  currentOrigin: { labelEn: string; labelUr: string } = { labelEn: 'Today', labelUr: 'آج' };
  returnTarget = signal<ReturnTarget | null>(null);
  setOrigin(labelEn: string, labelUr: string) {
    this.currentOrigin = { labelEn, labelUr };
  }
  captureReturn() {
    if (location.pathname.startsWith('/story/')) return;
    const query: Record<string, string> = {};
    new URLSearchParams(location.search).forEach((value, key) => {
      query[key] = value;
    });
    const y = window.scrollY;
    this.returnPosition = { url: location.pathname + location.search, y };
    this.returnTarget.set({
      path: location.pathname,
      query,
      labelEn: this.currentOrigin.labelEn,
      labelUr: this.currentOrigin.labelUr,
      y,
    });
  }
  /** Before a story opens: remembers the page, and the order for "Next story". */
  leave(order: number[]) {
    this.captureReturn();
    if (order.length) this.order.set(order);
  }
  restore(url: string) {
    const position = this.returnPosition;
    if (!position || position.url !== url) return;
    this.returnPosition = null;
    requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, position.y)));
  }
  order = signal<number[]>([]);
  help = signal(false);
  menu = signal(false);
  message = signal('');
  private messageTimer?: ReturnType<typeof setTimeout>;
  /** Shows a short message at the bottom of the page. */
  notify(text: string) {
    clearTimeout(this.messageTimer);
    this.message.set(text);
    this.messageTimer = setTimeout(() => this.message.set(''), 2500);
  }
  private mark(key: string, ids: number[]) {
    if (!write(key, ids)) this.memory.set(false);
  }
  save(id: number) {
    const ids = this.saved().includes(id)
      ? this.saved().filter((n) => n !== id)
      : [id, ...this.saved()];
    this.saved.set(ids);
    this.mark('saved', ids);
    return ids.includes(id);
  }
  open(id: number) {
    const ids = [id, ...this.seen().filter((n) => n !== id)].slice(0, 2000);
    this.seen.set(ids);
    this.mark('seen', ids);
  }
  next(id: number) {
    const i = this.order().indexOf(id);
    return i < 0 ? undefined : this.order()[i + 1];
  }
  isNew(s: Story) {
    return !!this.marker() && Date.parse(s.created_at ?? s.published_at) > this.marker();
  }
  setQuick(quick: boolean) {
    this.quick.set(quick);
    write('quick', quick);
  }
  resize(size: number) {
    this.size.set(size);
    write('size', size);
  }
}
