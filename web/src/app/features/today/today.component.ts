import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '@core/services/api.service';
import { FullPage, fullPage, onePerEvent } from '@core/utils/arrange.util';
import { EditionWatchService } from '@core/services/edition-watch.service';
import { editionName, editionStamp, stamp } from '@core/utils/format.util';
import { Edition } from '@core/models/edition.model';
import { ReadingService } from '@core/services/reading.service';
import { ScreenService } from '@core/services/screen.service';
import { SettingsService } from '@core/services/settings.service';
import { LoadErrorComponent } from '@shared/components/ui/load-error/load-error.component';
import { ToolsComponent } from '@shared/components/ui/tools/tools.component';
import { FullViewComponent } from './components/full-view/full-view.component';
import { QuickViewComponent } from './components/quick-view/quick-view.component';

const allOf = ({ lead, four, sections, sinceEmail }: FullPage) => [
  ...(lead ? [lead] : []),
  ...four,
  ...sinceEmail,
  ...sections.flatMap((section) => section.stories),
];

/** The newest email, or an older one. It loads the news and chooses between Full and Quick. */
@Component({
  imports: [FullViewComponent, LoadErrorComponent, QuickViewComponent, ToolsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './today.component.html',
  styleUrl: './today.component.scss',
})
export class TodayComponent {
  settings = inject(SettingsService);
  reading = inject(ReadingService);
  private api = inject(ApiService);
  private router = inject(Router);
  private watch = inject(EditionWatchService);
  private screen = inject(ScreenService);
  private params = toSignal(inject(ActivatedRoute).queryParamMap);

  // Only this part of the address, so that another language does not load the same news again.
  private chosen = computed(() => this.params()?.get('edition'));
  home = this.api.loadHome(this.chosen);
  private data = computed(() => (this.home.hasValue() ? this.home.value() : undefined));
  totals = computed(() => this.data()?.totals ?? {});
  /** Not when the reader wants only new stories, or on paper. */
  cards = computed(() =>
    this.onlyNew() || this.settings.printing() ? [] : (this.data()?.cards ?? []),
  );
  quick = computed(() => this.reading.quick() && !this.settings.printing());
  /** An email is complete. Without an email the server sends more than one page should show. */
  private complete = computed(() => !!this.data()?.edition || this.settings.printing());
  /** The stories that belong to this page. Both numbers in the row above count only these. */
  private all = computed(() => {
    const stories = onePerEvent(this.data()?.stories ?? []);
    const shown = allOf(fullPage(stories, this.complete(), this.screen.columns()));
    return stories.filter((story) => shown.includes(story));
  });
  total = computed(() => this.all().length);
  fresh = computed(() => this.all().filter((story) => this.reading.isNew(story)).length);
  onlyNew = computed(() => this.settings.onlyNew() && !this.settings.printing());
  stories = computed(() =>
    this.onlyNew() ? this.all().filter((story) => this.reading.isNew(story)) : this.all(),
  );
  latest = computed(() => this.settings.text('Latest saved news', 'تازہ ترین محفوظ خبریں'));
  empty = computed(() => {
    if (this.settings.onlyNew())
      return this.settings.text(
        'Nothing new since your last visit.',
        'آخری بار کے بعد کوئی نئی خبر نہیں۔',
      );
    if (this.data()?.edition)
      return this.settings.text('No stories in this edition.', 'اس شمارے میں خبریں نہیں ہیں۔');
    return this.settings.text(
      'Today shows the newest news. No news has been saved yet.',
      'یہاں تازہ ترین خبریں ہوتی ہیں۔ ابھی کوئی خبر محفوظ نہیں ہوئی۔',
    );
  });
  private lastTick = this.watch.refreshTick();

  constructor() {
    effect(() => {
      const data = this.data();
      if (!data) return;
      this.reading.restore(location.pathname + location.search);
      this.watch.record(data.editions[0]?.id);
      this.settings.hasEditions.set(data.editions.length > 0);
    });
    effect(() => {
      const tick = this.watch.refreshTick();
      if (tick === this.lastTick) return;
      this.lastTick = tick;
      this.home.reload();
    });
    effect(() => this.reading.marks.set(!this.onlyNew() && this.fresh() * 2 <= this.total()));
    effect(() => {
      const edition = this.chosen() ? this.data()?.edition : null;
      const listed = allOf(fullPage(this.stories(), true)).map((story) => story.story_id);
      if (edition) {
        this.settings.setTitle(this.stamp(edition, true));
        this.reading.setOrigin(
          this.stamp(edition, false, false),
          this.stamp(edition, false, true),
          listed,
        );
      } else {
        this.settings.setTitle(this.settings.label('Today'));
        this.reading.setOrigin('Today', 'آج', listed);
      }
    });
  }

  name(edition: Edition) {
    return editionName(edition, this.settings.ur());
  }

  /** The title on paper. */
  paperTitle() {
    const edition = this.data()?.edition;
    return edition
      ? this.stamp(edition, true)
      : `${this.latest()}, ${stamp(new Date(), false, true)}`;
  }

  select(edition: string) {
    this.router.navigate([], {
      queryParams: { edition: edition || null },
      queryParamsHandling: 'merge',
    });
  }

  private stamp({ date, slot }: Edition, full: boolean, ur = this.settings.ur()) {
    return editionStamp(date, slot, ur, full);
  }
}
