import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Home } from '../../core/types';
import { Reader } from '../../core/reader';
import { StorySpreadComponent } from '../../shared/story-spread/story-spread.component';

@Component({
  imports: [RouterLink, StorySpreadComponent],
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
  groups = computed(() => {
    const rows = this.home.value()?.stories.slice(1) ?? [];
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
      this.groups().find(
        (group) => group.name.toLowerCase() === this.home.value()?.stories[0]?.category,
      )?.ur,
  );
  editionLabel(date: string, slot: string) {
    const value = new Date(date + 'T' + slot + ':00+05:00');
    const timeZone = 'Asia/Karachi';
    const day = value
      .toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone })
      .replace(',', '');
    return (
      day +
      ', ' +
      value.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone })
    );
  }
  select(edition: string) {
    this.router.navigate([], {
      queryParams: { edition: edition || null },
      queryParamsHandling: 'merge',
    });
  }
}
