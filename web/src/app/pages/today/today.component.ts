import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Home, Story } from '../../core/types';
import { Reader, editionStamp, stamp } from '../../core/reader';
import { ReadingState } from '../../core/reading-state';
import { EditionWatch } from '../../core/edition-watch';
import { StorySpreadComponent } from '../../shared/story-spread/story-spread.component';
import { StoryListComponent } from '../../shared/story-list/story-list.component';
import { ToolsComponent } from '../../shared/tools/tools.component';

const SECTIONS = [
  { name: 'Pakistan', ur: 'پاکستان', main: true },
  { name: 'World', ur: 'دنیا', main: true },
  { name: 'Business', ur: 'کاروبار', main: false },
  { name: 'Technology', ur: 'ٹیکنالوجی', main: false },
  { name: 'Sport', ur: 'کھیل', main: false },
  { name: 'Entertainment', ur: 'تفریح', main: false },
];

@Component({
  imports: [RouterLink, ToolsComponent, StoryListComponent, StorySpreadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './today.component.html',
  styleUrl: './today.component.scss',
})
export class TodayComponent {
  reader = inject(Reader);
  router = inject(Router);
  params = toSignal(inject(ActivatedRoute).queryParamMap);
  // On its own, so that another language or "Only new" does not load the same news again.
  private url = computed(() => {
    const id = this.params()?.get('edition');
    return id === null || id === undefined
      ? '/api/home'
      : '/api/home?edition=' + encodeURIComponent(id);
  });
  home = httpResource<Home>(() => this.url());
  state = inject(ReadingState);
  private watch = inject(EditionWatch);
  private lastTick = this.watch.refreshTick();
  private restoreScroll = effect(() => {
    if (this.home.hasValue()) {
      this.state.restore(location.pathname + location.search);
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
      const label = editionStamp(edition.date, edition.slot, this.reader.ur(), true);
      this.reader.setTitle(label);
      this.state.setOrigin(
        editionStamp(edition.date, edition.slot, false),
        editionStamp(edition.date, edition.slot, true),
      );
    } else {
      this.reader.setTitle(this.reader.label('Today'));
      this.state.setOrigin('Today', 'آج');
    }
  });
  quick = computed(() => this.state.quick() && !this.reader.printing());
  latest = computed(() => this.reader.text('Latest saved news', 'تازہ ترین محفوظ خبریں'));
  today() {
    return stamp(new Date(), this.reader.ur(), true);
  }
  private stories = computed(() => this.home.value()?.stories ?? []);
  fresh = computed(() => this.stories().filter((s) => this.state.isNew(s)).length);
  /** A mark on more than half of the stories says nothing. The number above the list is enough. */
  marks = computed(() => !this.reader.onlyNew() && this.fresh() * 2 <= this.stories().length);
  visible = computed(() =>
    this.stories().filter(
      (s) => this.reader.printing() || !this.reader.onlyNew() || this.state.isNew(s),
    ),
  );
  bands = computed(() => {
    const rows = this.visible().slice(1);
    return SECTIONS.map(({ name, ur, main }) => {
      const id = name.toLowerCase();
      const items = rows.filter((s) => s.category === id);
      const limit = this.reader.printing() ? items.length : main ? 10 : 4;
      return {
        name,
        ur,
        main,
        link: main ? '/' + id : '/category/' + id,
        total: items.length,
        items: items.slice(0, limit),
      };
    }).filter((band) => band.items.length);
  });
  allQuery = computed(() => ({
    lang: this.reader.mode(),
    show: this.reader.onlyNew() ? 'new' : null,
  }));
  ids(stories: Story[]) {
    return stories.map((s) => s.story_id);
  }
  order = computed(() =>
    this.ids([...this.visible().slice(0, 1), ...this.bands().flatMap((band) => band.items)]),
  );
  editionLabel(date: string, slot: string, full = false) {
    return editionStamp(date, slot, this.reader.ur(), full);
  }
  select(edition: string) {
    this.router.navigate([], {
      queryParams: { edition: edition || null },
      queryParamsHandling: 'merge',
    });
  }
}
