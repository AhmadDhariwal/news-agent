import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { firstPicture } from '@core/utils/arrange.util';
import { Story } from '@core/models/story.model';
import { PicturesService } from '@core/services/pictures.service';
import { StoryCardComponent } from '@shared/components/story/story-card/story-card.component';
import { StoryRowComponent } from '@shared/components/story/story-row/story-row.component';

/** A small section in half of the width: one story with a picture, the others below it. */
@Component({
  selector: 'brief-pair-section',
  imports: [StoryCardComponent, StoryRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pair-section.component.html',
  styleUrl: './pair-section.component.scss',
})
export class PairSectionComponent {
  stories = input.required<Story[]>();

  private pictures = inject(PicturesService);

  /** A story with a picture leads. The others keep their order. */
  ordered = computed(() => {
    const first = firstPicture(this.stories(), this.pictures.has);
    return [first, ...this.stories().filter((story) => story !== first)];
  });
  rest = computed(() => this.ordered().slice(1));
}
