import { Injectable, computed, inject } from '@angular/core';
import { Reading } from '../core/reading';
import { SECTIONS } from '../core/sections';
import { Settings } from '../core/settings';

/** The pages in the menus, with the name in the chosen language. */
@Injectable({ providedIn: 'root' })
export class Menu {
  private settings = inject(Settings);
  private reading = inject(Reading);
  private entry(name: string, link: string) {
    // The menu shows how many stories are saved.
    const saved = name === 'Saved' ? this.reading.saved().length : 0;
    return { link, label: this.settings.label(name) + (saved ? ` (${saved})` : '') };
  }
  private sections = (main: boolean) =>
    SECTIONS.filter((s) => s.main === main).map((s) => this.entry(s.name, s.link));
  primary = computed(() => [
    this.entry('Today', '/'),
    ...this.sections(true),
    this.entry('Headlines', '/headlines'),
  ]);
  others = computed(() => [
    ...this.sections(false),
    this.entry('Search', '/search'),
    this.entry('Archive', '/archive'),
    this.entry('Saved', '/saved'),
  ]);
}
