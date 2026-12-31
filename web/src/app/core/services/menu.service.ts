import { Injectable, computed, inject } from '@angular/core';
import { ReadingService } from './reading.service';
import { SECTIONS } from '@core/constants/sections.constants';
import { SettingsService } from './settings.service';

/** The pages in the menus, with the name in the chosen language. */
@Injectable({ providedIn: 'root' })
export class MenuService {
  private settings = inject(SettingsService);
  private reading = inject(ReadingService);
  private entry(name: string, link: string) {
    // The menu shows how many stories are saved.
    const saved = name === 'Saved' ? this.reading.saved().length : 0;
    return { link, label: this.settings.label(name) + (saved ? ` (${saved})` : '') };
  }
  today = computed(() => ({ id: null as string | null, ...this.entry('Today', '/') }));
  sections = computed(() => [
    ...SECTIONS.map(({ id, name, link }) => ({ id, ...this.entry(name, link) })),
    { id: null, ...this.entry('Headlines', '/headlines') },
  ]);
  tools = computed(() => [
    { icon: 'search' as const, ...this.entry('Search', '/search') },
    { icon: 'archive' as const, ...this.entry('Archive', '/archive') },
    { icon: 'saved' as const, ...this.entry('Saved', '/saved') },
  ]);
}
