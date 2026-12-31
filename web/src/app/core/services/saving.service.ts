import { Injectable, inject } from '@angular/core';
import { ReadingService } from './reading.service';
import { SettingsService } from './settings.service';

/** Saves or removes a story and says so at the bottom of the page. */
@Injectable({ providedIn: 'root' })
export class SavingService {
  private reading = inject(ReadingService);
  private settings = inject(SettingsService);
  toggle(id: number) {
    const saved = this.reading.save(id);
    this.reading.notify(
      saved
        ? this.settings.text('Saved', 'محفوظ ہو گئی')
        : this.settings.text('Removed from saved stories', 'محفوظ خبروں سے ہٹا دی گئی'),
    );
  }
}
