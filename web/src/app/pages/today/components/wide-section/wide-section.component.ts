import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { splitWide } from '../../../../core/arrange';
import { Story } from '../../../../core/models';
import { Pictures } from '../../../../core/pictures';
import { Screen } from '../../../../core/screen';
import { Settings } from '../../../../core/settings';
import { needsOwnRow } from '../../../../core/story-text';
import { StoryGridComponent } from '../../../../shared/story-grid/story-grid.component';
import { StoryLeadComponent } from '../../../../shared/story-lead/story-lead.component';
import { StoryRowComponent } from '../../../../shared/story-row/story-row.component';

/** A small section over the full width: the picture on one side, the text and more stories on the other. */
@Component({
  selector: 'brief-wide-section',
  imports: [StoryGridComponent, StoryLeadComponent, StoryRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <brief-lead [item]="parts().large" [flip]="flip()" [rows]="parts().beside.length">
      @for (story of parts().beside; track story.story_id) {
        <brief-row [item]="story" [picture]="false" />
      }
    </brief-lead>
    @if (parts().below.length) {
      <brief-grid class="below" [items]="parts().below" />
    }
  `,
  styles: `
    brief-row {
      margin-block-start: 1.75rem;
      padding-block-start: 1.75rem;
      border-block-start: 1px solid var(--line);
    }
    .below {
      margin-block-start: 3.5rem;
    }
    @media (max-width: 699px) {
      brief-row {
        margin-block-start: 0.875rem;
        padding-block-start: 1.5rem;
      }
      .below {
        --first-line: 1px;
        margin-block-start: 0.875rem;
      }
    }
  `,
})
export class WideSectionComponent {
  private settings = inject(Settings);
  private pictures = inject(Pictures);
  private screen = inject(Screen);
  stories = input.required<Story[]>();
  flip = input(false);
  parts = computed(() => {
    const parts = splitWide(this.stories(), this.pictures.has);
    // Long Urdu gets its own row, and a tablet has no room beside the text of the first story.
    const noRoom = this.screen.columns() === 2 || needsOwnRow(parts.large, this.settings.mode());
    return noRoom ? { ...parts, beside: [], below: [...parts.beside, ...parts.below] } : parts;
  });
}
