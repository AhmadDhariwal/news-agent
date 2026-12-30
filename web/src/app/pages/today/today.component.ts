import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { loadHome } from '../../core/api';
import { Story } from '../../core/models';
import { SECTIONS } from '../../core/sections';
import { Settings } from '../../core/settings';
import { editionStamp, stamp } from '../../core/format';
import { Reading } from '../../core/reading';
import { EditionWatch } from '../../core/edition-watch';
import { StorySpreadComponent } from '../../shared/story-spread/story-spread.component';
import { StoryListComponent } from '../../shared/story-list/story-list.component';
import { LoadErrorComponent } from '../../shared/load-error/load-error.component';
import { ToolsComponent } from '../../shared/tools/tools.component';

@Component({
  imports: [
    LoadErrorComponent,
    RouterLink,
    ToolsComponent,
    StoryListComponent,
    StorySpreadComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './today.component.html',
  styleUrl: './today.component.scss',
})
export class TodayComponent {
  settings = inject(Settings);
  router = inject(Router);
  params = toSignal(inject(ActivatedRoute).queryParamMap);
  // Only this part of the address, so that another language does not load the same news again.
  private chosen = computed(() => this.params()?.get('edition'));
  home = loadHome(this.chosen);
  reading = inject(Reading);
  private watch = inject(EditionWatch);
  private lastTick = this.watch.refreshTick();
  private restoreScroll = effect(() => {
    if (this.home.hasValue()) {
      this.reading.restore(location.pathname + location.search);
      this.watch.record(this.home.value().editions[0]?.id);
    }
  });
  private reloadOnDemand = effect(() => {
    const tick = this.watch.refreshTick();
    if (tick !== this.lastTick) {
      this.lastTick = tick;
      this.home.reload();
    }
  });
  private syncMeta = effect(() => {
    const selected = this.params()?.get('edition');
    const edition = this.home.hasValue() ? this.home.value().edition : null;
    if (selected && edition) {
      const label = editionStamp(edition.date, edition.slot, this.settings.ur(), true);
      this.settings.setTitle(label);
      this.reading.setOrigin(
        editionStamp(edition.date, edition.slot, false),
        editionStamp(edition.date, edition.slot, true),
      );
    } else {
      this.settings.setTitle(this.settings.label('Today'));
      this.reading.setOrigin('Today', 'آج');
    }
  });
  quick = computed(() => this.reading.quick() && !this.settings.printing());
  latest = computed(() => this.settings.text('Latest saved news', 'تازہ ترین محفوظ خبریں'));
  today() {
    return stamp(new Date(), this.settings.ur(), true);
  }
  private stories = computed(() => this.home.value()?.stories ?? []);
  fresh = computed(() => this.stories().filter((s) => this.reading.isNew(s)).length);
  /** A mark on more than half of the stories says nothing. The number above the list is enough. */
  marks = computed(() => !this.settings.onlyNew() && this.fresh() * 2 <= this.stories().length);
  visible = computed(() =>
    this.stories().filter(
      (s) => this.settings.printing() || !this.settings.onlyNew() || this.reading.isNew(s),
    ),
  );
  bands = computed(() => {
    const rows = this.visible().slice(1);
    return SECTIONS.map(({ id, name, ur, main, link }) => {
      const items = rows.filter((s) => s.category === id);
      const limit = this.settings.printing() ? items.length : main ? 10 : 4;
      return { name, ur, main, link, total: items.length, items: items.slice(0, limit) };
    }).filter((band) => band.items.length);
  });
  allQuery = computed(() => ({
    lang: this.settings.mode(),
    show: this.settings.onlyNew() ? 'new' : null,
  }));
  ids(stories: Story[]) {
    return stories.map((s) => s.story_id);
  }
  order = computed(() =>
    this.ids([...this.visible().slice(0, 1), ...this.bands().flatMap((band) => band.items)]),
  );
  editionLabel(date: string, slot: string, full = false) {
    return editionStamp(date, slot, this.settings.ur(), full);
  }
  select(edition: string) {
    this.router.navigate([], {
      queryParams: { edition: edition || null },
      queryParamsHandling: 'merge',
    });
  }
}
