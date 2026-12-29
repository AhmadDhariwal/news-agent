import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  OnDestroy,
  signal,
  viewChild,
  ElementRef,
  afterNextRender,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { httpResource } from '@angular/common/http';
import { toSignal } from '@angular/core/rxjs-interop';
import { Reader, editionStamp, safe } from '../../core/reader';
import { ReadingState } from '../../core/reading-state';
import { PageResult } from '../../core/types';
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
  router = inject(Router);
  route = inject(ActivatedRoute);
  path = this.route.snapshot.routeConfig!.path!.split('/')[0];
  params = toSignal(this.route.paramMap, { requireSync: true });
  query = toSignal(this.route.queryParamMap, { requireSync: true });
  countries = signal<string[]>([]);
  private regionNames: Record<string, [string, string]> = {
    'south-asia': ['South Asia', 'جنوبی ایشیا'],
    'middle-east': ['Middle East', 'مشرق وسطیٰ'],
    'china-east-asia': ['China and East Asia', 'چین اور مشرقی ایشیا'],
    'russia-ukraine': ['Russia and Ukraine', 'روس اور یوکرین'],
    europe: ['Europe', 'یورپ'],
    americas: ['United States and the Americas', 'امریکا اور براعظم امریکا'],
    africa: ['Africa', 'افریقا'],
    other: ['Other', 'دیگر'],
  };
  regions = Object.keys(this.regionNames);
  topics = ['national', 'provincial', 'economy', 'security', 'courts', 'other'];
  region(name: string) {
    const pair = this.regionNames[name];
    return pair ? (this.reader.ur() ? pair[1] : pair[0]) : name.replaceAll('-', ' ');
  }
  links(data: PageResult, r: string) {
    return data.headlines?.filter((h) => h.region === r) ?? [];
  }
  safe = safe;
  stamp(date: string, slot: string, full = false) {
    return editionStamp(date, slot, this.reader.ur(), full);
  }
  page = computed(() => Number(this.query().get('page') ?? 1));
  private timer?: ReturnType<typeof setTimeout>;
  search = viewChild<ElementRef<HTMLInputElement>>('search');
  ngOnDestroy() {
    clearTimeout(this.timer);
  }
  change(key: string, value: string | number) {
    const next: Record<string, string | number | null> = { page: null, [key]: value || null };
    if (key === 'region') next['country'] = null;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: next,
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
  notFound = computed(() => {
    const err = this.result.error() as { status?: number } | undefined;
    return this.result.statusCode() === 404 || err?.status === 404;
  });
  private baseKey = computed(() => {
    const key = this.path === 'category' ? (this.params().get('id') ?? '') : this.path;
    return key.charAt(0).toUpperCase() + key.slice(1);
  });
  title = computed(() => {
    if (this.path === 'edition' && this.result.hasValue()) {
      const d = this.result.value();
      if (d.date && d.slot) return editionStamp(d.date, d.slot, this.reader.ur(), true);
    }
    return this.reader.label(this.baseKey());
  });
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
  constructor() {
    afterNextRender(() => this.search()?.nativeElement.focus());
    effect(() => {
      if (this.result.hasValue()) {
        this.state.restore(location.pathname + location.search);
        const list = this.result.value().countries;
        if (Array.isArray(list)) this.countries.set(list);
      }
    });
    effect(() => {
      const key = this.baseKey();
      if (this.path === 'edition') {
        if (this.result.hasValue() && this.result.value().date && this.result.value().slot) {
          const d = this.result.value();
          const en = editionStamp(d.date!, d.slot!, false, true);
          const ur = editionStamp(d.date!, d.slot!, true, true);
          this.reader.setTitle(this.reader.ur() ? ur : en);
          this.state.setOrigin(
            editionStamp(d.date!, d.slot!, false),
            editionStamp(d.date!, d.slot!, true),
          );
        } else if (this.notFound()) {
          this.reader.setTitle(this.reader.text('Edition not found', 'شمارہ نہیں ملا'));
        }
        return;
      }
      const q = this.path === 'search' ? this.query().get('q')?.trim() : '';
      const pageTitle = q ? `${this.title()}: ${q}` : this.title();
      this.reader.setTitle(pageTitle);
      const urMap: Record<string, string> = {
        Pakistan: 'پاکستان',
        World: 'دنیا',
        Business: 'کاروبار',
        Technology: 'ٹیکنالوجی',
        Sport: 'کھیل',
        Entertainment: 'تفریح',
        Headlines: 'سرخیاں',
        Archive: 'گزشتہ شمارے',
        Search: 'تلاش',
        Saved: 'محفوظ خبریں',
      };
      this.state.setOrigin(key, urMap[key] ?? key);
    });
  }
}
