import { effect } from '@angular/core';
import { ToolsComponent } from '../../shared/tools/tools.component';
import { ReadingState } from '../../core/reading-state';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Home } from '../../core/types';
import { Reader, stamp } from '../../core/reader';
import { StorySpreadComponent } from '../../shared/story-spread/story-spread.component';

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
  private restoreScroll = effect(() => {
    if (this.home.hasValue()) this.state.restore(location.pathname + location.search);
  });
  visible = computed(() =>
    (this.home.value()?.stories ?? []).filter((s) => !this.state.onlyNew() || this.state.isNew(s)),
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
  editionLabel(date: string, slot: string) {
    const value = new Date(date + 'T' + slot + ':00+05:00');
    return stamp(value, this.reader.ur());
  }
  select(edition: string) {
    this.router.navigate([], {
      queryParams: { edition: edition || null },
      queryParamsHandling: 'merge',
    });
  }
}
