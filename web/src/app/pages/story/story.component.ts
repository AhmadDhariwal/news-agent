import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { loadStory, notFound } from '../../core/api';
import { safe } from '../../core/links';
import { Settings } from '../../core/settings';
import { Reading } from '../../core/reading';
import { Saving } from '../../core/saving';
import { StoryListComponent } from '../../shared/story-list/story-list.component';
import { StorySpreadComponent } from '../../shared/story-spread/story-spread.component';

@Component({
  imports: [RouterLink, StoryListComponent, StorySpreadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './story.component.html',
  styleUrl: './story.component.scss',
})
export class StoryComponent {
  settings = inject(Settings);
  safe = safe;
  reading = inject(Reading);
  saving = inject(Saving);
  params = toSignal(inject(ActivatedRoute).paramMap);
  story = loadStory(() => this.params()?.get('id') ?? '');
  notFound = computed(() => notFound(this.story));
  back = computed(
    () =>
      this.reading.returnTarget() ?? {
        path: '/',
        query: {},
        labelEn: 'Today',
        labelUr: 'آج',
        y: 0,
      },
  );
  backLabel = computed(() => this.settings.text(this.back().labelEn, this.back().labelUr));
  backQuery = computed(() => ({ ...this.back().query, lang: this.settings.mode() }));
  restoreBack() {
    const target = this.back();
    const qs = new URLSearchParams(this.backQuery()).toString();
    this.reading.returnPosition = { url: target.path + (qs ? '?' + qs : ''), y: target.y };
  }
  constructor() {
    effect(() => {
      if (this.story.hasValue()) {
        const s = this.story.value();
        const headline = this.settings.ur()
          ? (s.content_ur?.headline ?? s.content_en?.headline)
          : (s.content_en?.headline ?? s.content_ur?.headline);
        this.settings.setTitle(headline);
        untracked(() => this.reading.open(s.story_id));
      } else if (this.notFound()) {
        this.settings.setTitle(this.settings.text('Story not found', 'خبر نہیں ملی'));
      }
    });
  }
  print() {
    window.print();
  }
  async copy() {
    try {
      await navigator.clipboard.writeText(location.href);
      this.reading.notify(this.settings.text('Link copied', 'لنک کاپی ہو گیا'));
    } catch {
      this.reading.message.set(location.href);
    }
  }
}
