import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { picturesFirst, splitMain } from '../../../../core/arrange';
import { Story } from '../../../../core/models';
import { Pictures } from '../../../../core/pictures';
import { StoryCardComponent } from '../../../../shared/story-card/story-card.component';
import { StoryGridComponent } from '../../../../shared/story-grid/story-grid.component';
import { StoryRowComponent } from '../../../../shared/story-row/story-row.component';

/** Pakistan: one large story, up to three beside it, and rows below. */
@Component({
  selector: 'brief-main-section',
  imports: [StoryCardComponent, StoryGridComponent, StoryRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (parts(); as p) {
      <div class="top">
        <brief-card class="first fill" [item]="p.large" [large]="true" />
        <div class="beside">
          @for (story of p.beside; track story.story_id) {
            <brief-row [item]="story" />
          }
        </div>
      </div>
      @if (p.below.length) {
        <brief-grid class="below" [items]="p.below" />
      }
    } @else {
      <brief-grid [items]="picturesFirst(stories())" />
    }
  `,
  styles: `
    .top {
      display: flex;
      flex-wrap: wrap;
      gap: 3rem clamp(2.5rem, 3.5vw, 5rem);
    }
    .first {
      flex: 1.15 1 28rem;
    }
    .beside {
      flex: 1 1 26rem;
      min-inline-size: 0;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 1.75rem;
    }
    brief-row + brief-row {
      padding-block-start: 1.75rem;
      border-block-start: 1px solid var(--line);
    }
    .below {
      margin-block-start: 3.5rem;
    }
    @media (max-width: 699px) {
      .top {
        display: block;
      }
      .beside {
        display: block;
        margin-block-start: 0.875rem;
      }
      .beside brief-row {
        padding-block: 1.5rem 0.875rem;
        border-block-start: 1px solid var(--line);
      }
      .below {
        --first-line: 1px;
        margin-block-start: 0;
      }
    }
  `,
})
export class MainSectionComponent {
  private pictures = inject(Pictures);
  stories = input.required<Story[]>();
  picturesFirst = picturesFirst;
  parts = computed(() => splitMain(this.stories(), this.pictures.has));
}
