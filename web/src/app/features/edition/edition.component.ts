import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '@core/services/api.service';
import { editionStamp } from '@core/utils/format.util';
import { ReadingService } from '@core/services/reading.service';
import { SettingsService } from '@core/services/settings.service';
import { FeatureComponent } from '@shared/components/story/feature/feature.component';
import { LoadErrorComponent } from '@shared/components/ui/load-error/load-error.component';
import { ToolsComponent } from '@shared/components/ui/tools/tools.component';

/** One email with all its stories, for reading again and for printing. */
@Component({
  imports: [FeatureComponent, LoadErrorComponent, ToolsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './edition.component.html',
  styleUrl: './edition.component.scss',
})
export class EditionComponent {
  settings = inject(SettingsService);
  private api = inject(ApiService);
  private reading = inject(ReadingService);
  private params = toSignal(inject(ActivatedRoute).paramMap);

  result = this.api.loadEdition(() => this.params()?.get('id') ?? '');
  missing = computed(() => this.api.notFound(this.result));
  private edition = computed(() => (this.result.hasValue() ? this.result.value() : undefined));
  title = computed(() => this.stamp(this.settings.ur(), true));
  private all = computed(() => this.edition()?.stories ?? []);
  fresh = computed(() => this.all().filter((s) => this.reading.isNew(s)).length);
  total = computed(() => this.all().length);
  stories = computed(() =>
    this.all().filter(
      (s) => this.settings.printing() || !this.settings.onlyNew() || this.reading.isNew(s),
    ),
  );
  order = computed(() => this.stories().map((s) => s.story_id));

  constructor() {
    effect(() => {
      if (this.edition()) {
        this.reading.restore(location.pathname + location.search);
        this.settings.setTitle(this.title());
        this.reading.setOrigin(this.stamp(false), this.stamp(true), this.order());
        this.reading.marks.set(!this.settings.onlyNew() && this.fresh() * 2 <= this.total());
      } else if (this.missing()) {
        this.settings.setTitle(this.settings.text('Edition not found', 'شمارہ نہیں ملا'));
      }
    });
  }

  print() {
    window.print();
  }

  private stamp(ur: boolean, full = false) {
    const edition = this.edition();
    return edition ? editionStamp(edition.date, edition.slot, ur, full) : '';
  }
}
