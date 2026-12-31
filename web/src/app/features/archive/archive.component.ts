import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '@core/services/api.service';
import { FiltersService } from '@core/services/filters.service';
import { formatSlotTime, longDay } from '@core/utils/format.util';
import { Edition } from '@core/models/edition.model';
import { ReadingService } from '@core/services/reading.service';
import { SettingsService } from '@core/services/settings.service';
import { LoadErrorComponent } from '@shared/components/ui/load-error/load-error.component';
import { PagerComponent } from '@shared/components/ui/pager/pager.component';

/** All emails that were sent. */
@Component({
  imports: [LoadErrorComponent, PagerComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './archive.component.html',
  styleUrl: './archive.component.scss',
})
export class ArchiveComponent {
  settings = inject(SettingsService);
  filters = inject(FiltersService);
  private api = inject(ApiService);
  private reading = inject(ReadingService);

  title = computed(() => this.settings.label('Archive'));
  result = this.api.loadEditions(() => this.filters.values('page', 'date'));
  editions = computed(() => (this.result.hasValue() ? this.result.value().editions : []));
  hasMore = computed(() => this.editions().length === 20);
  nothingSent = computed(
    () =>
      this.result.hasValue() &&
      !this.editions().length &&
      !this.filters.value('date') &&
      this.filters.page() === 1,
  );
  emptyMessage = computed(() =>
    this.nothingSent()
      ? this.settings.text(
          'Every sent email is kept here automatically. None has been sent from this database yet.',
          'ہر بھیجی گئی ای میل یہاں خود بخود محفوظ ہو جاتی ہے۔ اس ڈیٹا بیس سے ابھی تک کوئی ای میل نہیں بھیجی گئی۔',
        )
      : this.settings.text('No editions for this date.', 'اس تاریخ کا شمارہ نہیں ملا۔'),
  );
  /** The editions of each day together, the newest day first. */
  days = computed(() => {
    const days: { date: string; editions: Edition[] }[] = [];
    for (const edition of this.editions()) {
      const last = days.at(-1);
      if (last?.date === edition.date) last.editions.push(edition);
      else days.push({ date: edition.date, editions: [edition] });
    }
    return days;
  });

  constructor() {
    effect(() => {
      if (this.result.hasValue()) {
        this.reading.restore(location.pathname + location.search);
        if (!this.filters.value('date') && this.filters.page() === 1) {
          this.settings.hasEditions.set(this.editions().length > 0);
        }
      }
    });
    effect(() => {
      this.settings.setTitle(this.title());
      this.reading.setOrigin('Archive', 'پرانی خبریں');
    });
  }

  name(date: string) {
    return longDay(new Date(date + 'T12:00:00+05:00'), this.settings.ur());
  }

  time(slot: string) {
    return formatSlotTime(slot, this.settings.ur());
  }

  /** The main headline in the chosen language, or in the other one. */
  headline({ headline_en: en, headline_ur: ur }: Edition) {
    const urdu = this.settings.ur() ? !!ur : !en;
    return { lang: urdu ? 'ur' : 'en', text: (urdu ? ur : en) ?? '' };
  }
}
