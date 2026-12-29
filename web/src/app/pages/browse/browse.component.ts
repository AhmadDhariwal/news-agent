import { effect } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  viewChild,
  ElementRef,
  afterNextRender,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { httpResource } from '@angular/common/http';
import { toSignal } from '@angular/core/rxjs-interop';
import { Reader, safe, stamp } from '../../core/reader';
import { ReadingState } from '../../core/reading-state';
import { PageResult, Story, Headline } from '../../core/types';
import { StorySpreadComponent } from '../../shared/story-spread/story-spread.component';
import { ToolsComponent } from '../../shared/tools/tools.component';

@Component({
  imports: [RouterLink, StorySpreadComponent, ToolsComponent],
  templateUrl: './browse.component.html',
  styleUrl: './browse.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrowseComponent implements OnDestroy {
  reader = inject(Reader);
  state = inject(ReadingState);
  private restoreScroll = effect(() => {
    if (this.result.hasValue()) this.state.restore(location.pathname + location.search);
  });
  router = inject(Router);
  route = inject(ActivatedRoute);
  path = this.route.snapshot.routeConfig!.path!.split('/')[0];
  params = toSignal(this.route.paramMap, { requireSync: true });
  query = toSignal(this.route.queryParamMap, { requireSync: true });
  title = computed(() => {
    const key = this.path === 'category' ? (this.params().get('id') ?? '') : this.path;
    return this.reader.label(key.charAt(0).toUpperCase() + key.slice(1));
  });
  regions = [
    'south-asia',
    'middle-east',
    'china-east-asia',
    'russia-ukraine',
    'europe',
    'americas',
    'africa',
    'other',
  ];
  topics = ['national', 'provincial', 'economy', 'security', 'courts', 'other'];
  region(name: string) {
    const i = this.regions.indexOf(name);
    return this.reader.ur()
      ? ([
          'جنوبی ایشیا',
          'مشرق وسطیٰ',
          'چین اور مشرقی ایشیا',
          'روس اور یوکرین',
          'یورپ',
          'امریکا',
          'افریقا',
          'دیگر',
        ][i] ?? name)
      : name.replaceAll('-', ' ');
  }
  links(data: PageResult, r: string) {
    return data.headlines?.filter((h) => h.region === r) ?? [];
  }
  safe = safe;
  stamp(date: string, slot: string) {
    return stamp(new Date(date + 'T' + slot + ':00+05:00'), this.reader.ur());
  }
  page = computed(() => Number(this.query().get('page') ?? 1));
  private timer?: ReturnType<typeof setTimeout>;
  search = viewChild<ElementRef<HTMLInputElement>>('search');
  constructor() {
    afterNextRender(() => this.search()?.nativeElement.focus());
  }
  ngOnDestroy() {
    clearTimeout(this.timer);
  }
  change(key: string, value: string | number) {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page: null, [key]: value || null },
      queryParamsHandling: 'merge',
      replaceUrl: key === 'q',
    });
  }
  type(text: string) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.change('q', text.trim()), 260);
  }
  clear() {
    clearTimeout(this.timer);
    this.state.onlyNew.set(false);
    this.router.navigate([], { relativeTo: this.route, queryParams: { lang: this.reader.mode() } });
  }
  url = computed(() => {
    const path = this.path;
    if (path === 'edition')
      return '/api/editions/' + encodeURIComponent(this.params().get('id') ?? '');
    const q = new URLSearchParams();
    for (const key of ['page', 'date', 'topic', 'country', 'region', 'sort', 'q']) {
      const value = this.query().get(key);
      if (value) q.set(key === 'q' ? 'search' : key, value);
    }
    if (path === 'saved') {
      const ids = this.state.saved().slice((this.page() - 1) * 20, this.page() * 20);
      if (!ids.length) return undefined;
      q.set('ids', ids.join(','));
      q.delete('page');
    }
    if (path === 'category') q.set('category', this.params().get('id') ?? '');
    if (['world', 'pakistan'].includes(path)) q.set('category', path);
    return (
      '/api/' +
      (path === 'archive' ? 'editions' : path === 'headlines' ? 'headlines' : 'stories') +
      '?' +
      q
    );
  });
  result = httpResource<PageResult>(() => this.url());
  stories = computed(() => (this.result.hasValue() ? (this.result.value().stories ?? []) : []));
  groups = computed(() => {
    const items = this.stories().filter(
      (s) => this.reader.printing() || !this.state.onlyNew() || this.state.isNew(s),
    );
    return this.path === 'world'
      ? this.regions
          .map((name) => ({
            name,
            items: items.filter((s) => (s.world_region ?? 'other') === name),
          }))
          .filter((g) => g.items.length)
      : [{ name: '', items }];
  });
  order = computed(() => this.groups().flatMap((g) => g.items.map((s) => s.story_id)));
  more(data: PageResult) {
    if (this.path === 'saved') return this.page() * 20 < this.state.saved().length;
    return data.editions?.length === 20 || this.page() * 20 < (data.total ?? 0);
  }
  print() {
    window.print();
  }
}
