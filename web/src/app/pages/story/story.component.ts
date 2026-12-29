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
  params = toSignal(inject(ActivatedRoute).paramMap);
  story = httpResource<Detail>(
    () => '/api/stories/' + encodeURIComponent(this.params()?.get('id') ?? ''),
  );
}
