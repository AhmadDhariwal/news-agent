import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { picturesFirst, splitMain } from '@core/utils/arrange.util';
import { Story } from '@core/models/story.model';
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

  picturesFirst = picturesFirst;
  // Keep story placement stable if a lazy image fails while scrolling; StoryCard swaps it for a box.
  parts = computed(() => splitMain(this.stories()));
}
