import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { firstPicture } from '../../../../core/arrange';
import { Story } from '../../../../core/models';
import { Pictures } from '../../../../core/pictures';
import { StoryCardComponent } from '../../../../shared/story-card/story-card.component';
import { StoryRowComponent } from '../../../../shared/story-row/story-row.component';

/** A small section in half of the width: one story with a picture, the others below it. */
@Component({
  selector: 'brief-pair-section',
  imports: [StoryCardComponent, StoryRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <brief-card class="first" [item]="ordered()[0]" [large]="true" />
    @for (story of ordered().slice(1); track story.story_id) {
      <brief-row [item]="story" [picture]="false" />
    }
  `,
  styles: `
    .first {
      --shape: 16 / 9;
    }
    @media (min-width: 1500px) {
      .first {
        --shape: 2 / 1;
      }
    }
    brief-row {
      margin-block-start: 1.75rem;
      padding-block-start: 1.75rem;
      border-block-start: 1px solid var(--line);
    }
    @media (max-width: 699px) {
      brief-row {
        margin-block-start: 0.875rem;
        padding-block-start: 1.5rem;
      }
    }
  `,
})
export class PairSectionComponent {
  private pictures = inject(Pictures);
  stories = input.required<Story[]>();
  /** A story with a picture leads. The others keep their order. */
  ordered = computed(() => {
    const first = firstPicture(this.stories(), this.pictures.has);
    return [first, ...this.stories().filter((story) => story !== first)];
  });
}
