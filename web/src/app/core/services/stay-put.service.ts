import { ApplicationRef, Injectable, inject } from '@angular/core';

/** Changes the page without moving the thing that the reader is looking at. */
@Injectable({ providedIn: 'root' })
export class StayPutService {
  private app = inject(ApplicationRef);
  /** The same part of the page is at the same height of the screen before and after the change. */
  around(element: Element, change: () => void) {
    // The browser also keeps the page still, but it may choose another part of the page.
    const page = document.documentElement.style;
    page.setProperty('overflow-anchor', 'none');
    const before = element.getBoundingClientRect().top;
    change();
    this.app.tick();
    window.scrollBy(0, element.getBoundingClientRect().top - before);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => page.removeProperty('overflow-anchor')),
    );
  }
}
