import { ReadingState } from '../../core/reading-state';
import { effect, untracked } from '@angular/core';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { httpResource } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Detail } from '../../core/types';
import { safe, Reader } from '../../core/reader';
import { StorySpreadComponent } from '../../shared/story-spread/story-spread.component';

@Component({
  imports: [RouterLink, StorySpreadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './story.component.html',
  styleUrl: './story.component.scss',
})
export class StoryComponent {
  reader = inject(Reader);
  safe = safe;
  state = inject(ReadingState);
  constructor() {
    effect(() => {
      if (this.story.hasValue()) {
        const id = this.story.value().story_id;
        untracked(() => this.state.open(id));
      }
    });
  }
  print() {
    window.print();
  }
  async copy() {
    try {
      await navigator.clipboard.writeText(location.href);
      this.state.message.set(this.reader.text('Copied', 'کاپی ہوگیا'));
    } catch {
      this.state.message.set(location.href);
    }
  }
  params = toSignal(inject(ActivatedRoute).paramMap);
  story = httpResource<Detail>(
    () => '/api/stories/' + encodeURIComponent(this.params()?.get('id') ?? ''),
  );
}
