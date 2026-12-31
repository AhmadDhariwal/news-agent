import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { picturesFirst, splitMain } from '@core/utils/arrange.util';
import { Story } from '@core/models/story.model';
import { PicturesService } from '@core/services/pictures.service';
import { StoryCardComponent } from '@shared/components/story/story-card/story-card.component';
import { StoryGridComponent } from '@shared/components/story/story-grid/story-grid.component';
import { StoryRowComponent } from '@shared/components/story/story-row/story-row.component';

/** Pakistan: one large story, up to three beside it, and rows below. */
@Component({
  selector: 'brief-main-section',
  imports: [StoryCardComponent, StoryGridComponent, StoryRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './main-section.component.html',
  styleUrl: './main-section.component.scss',
})
export class MainSectionComponent {
  stories = input.required<Story[]>();

  private pictures = inject(PicturesService);

  picturesFirst = picturesFirst;
  parts = computed(() => splitMain(this.stories(), this.pictures.has));
}
