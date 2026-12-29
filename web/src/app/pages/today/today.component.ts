import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { httpResource } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Home } from '../../core/types';
import { Reader, editionStamp } from '../../core/reader';
import { ReadingState } from '../../core/reading-state';
import { EditionWatch } from '../../core/edition-watch';
import { StorySpreadComponent } from '../../shared/story-spread/story-spread.component';
import { ToolsComponent } from '../../shared/tools/tools.component';

@Component({
  imports: [ToolsComponent, StorySpreadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './today.component.html',
  styleUrl: './today.component.scss',
})
export class TodayComponent {
  reader = inject(Reader);
  router = inject(Router);
  params = toSignal(inject(ActivatedRoute).queryParamMap);
  home = httpResource<Home>(() => {
    const id = this.params()?.get('edition');
    return id === null || id === undefined
      ? '/api/home'
      : '/api/home?edition=' + encodeURIComponent(id);
  });
  state = inject(ReadingState);
  private watch = inject(EditionWatch);
  private lastTick = this.watch.refreshTick();
  expandedSections = signal<Record<string, boolean>>({});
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
  private resetExpanded = effect(() => {
    this.params()?.get('edition');
    this.expandedSections.set({});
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
  expandSection(name: string) {
    this.expandedSections.update((map) => ({ ...map, [name]: true }));
  }
  visible = computed(() =>
    (this.home.value()?.stories ?? []).filter(
      (s) => this.reader.printing() || !this.state.onlyNew() || this.state.isNew(s),
    ),
  );
  order = computed(() =>
    [...this.visible().slice(0, 1), ...this.groups().flatMap((g) => g.items)].map(
      (s) => s.story_id,
    ),
  );
  groups = computed(() => {
    const rows = this.visible().slice(1);
    return ['Pakistan', 'World', 'Business', 'Technology', 'Sport', 'Entertainment'].map(
      (name, i) => ({
        name,
        ur: ['پاکستان', 'دنیا', 'کاروبار', 'ٹیکنالوجی', 'کھیل', 'تفریح'][i],
        items: rows.filter((s) => s.category === name.toLowerCase()),
      }),
    );
  });
  leadSection = computed(
    () =>
      this.groups().find((group) => group.name.toLowerCase() === this.visible()[0]?.category)?.ur,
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
