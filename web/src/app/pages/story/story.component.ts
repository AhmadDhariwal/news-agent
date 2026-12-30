import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { httpResource } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Detail } from '../../core/types';
import { safe, Reader } from '../../core/reader';
import { ReadingState } from '../../core/reading-state';
import { StoryListComponent } from '../../shared/story-list/story-list.component';
import { StorySpreadComponent } from '../../shared/story-spread/story-spread.component';

@Component({
  imports: [RouterLink, StoryListComponent, StorySpreadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './story.component.html',
  styleUrl: './story.component.scss',
})
export class StoryComponent {
  reader = inject(Reader);
  safe = safe;
  state = inject(ReadingState);
  params = toSignal(inject(ActivatedRoute).paramMap);
  story = httpResource<Detail>(
    () => '/api/stories/' + encodeURIComponent(this.params()?.get('id') ?? ''),
  );
  notFound = computed(() => {
    const err = this.story.error() as { status?: number } | undefined;
    return this.story.statusCode() === 404 || err?.status === 404;
  });
  back = computed(
    () =>
      this.state.returnTarget() ?? {
        path: '/',
        query: {},
        labelEn: 'Today',
        labelUr: 'آج',
        y: 0,
      },
  );
  backLabel = computed(() => this.reader.text(this.back().labelEn, this.back().labelUr));
  backQuery = computed(() => ({ ...this.back().query, lang: this.reader.mode() }));
  restoreBack() {
    const target = this.back();
    const qs = new URLSearchParams(this.backQuery()).toString();
    this.state.returnPosition = { url: target.path + (qs ? '?' + qs : ''), y: target.y };
  }
  constructor() {
    effect(() => {
      if (this.story.hasValue()) {
        const s = this.story.value();
        const headline = this.reader.ur()
          ? (s.content_ur?.headline ?? s.content_en?.headline)
          : (s.content_en?.headline ?? s.content_ur?.headline);
        this.reader.setTitle(headline);
        untracked(() => this.state.open(s.story_id));
      } else if (this.notFound()) {
        this.reader.setTitle(this.reader.text('Story not found', 'خبر نہیں ملی'));
      }
    });
  }
  print() {
    window.print();
  }
  async copy() {
    try {
      await navigator.clipboard.writeText(location.href);
      this.state.notify(this.reader.text('Link copied', 'لنک کاپی ہو گیا'));
    } catch {
      this.state.message.set(location.href);
    }
  }
}
