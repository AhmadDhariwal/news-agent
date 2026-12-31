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

/**
 * A small section over the full width: the picture on one side,
 * the text and more stories on the other.
 */
@Component({
  selector: 'brief-wide-section',
  imports: [StoryGridComponent, StoryLeadComponent, StoryRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './wide-section.component.html',
  styleUrl: './wide-section.component.scss',
})
export class WideSectionComponent {
  stories = input.required<Story[]>();
  flip = input(false);

  private settings = inject(Settings);
  private pictures = inject(Pictures);
  private screen = inject(Screen);

  parts = computed(() => {
    const parts = splitWide(this.stories(), this.pictures.has);
    // Long Urdu gets its own row, and a tablet has no room beside the text of the first story.
    const noRoom = this.screen.columns() === 2 || needsOwnRow(parts.large, this.settings.mode());
    return noRoom ? { ...parts, beside: [], below: [...parts.beside, ...parts.below] } : parts;
  });
}
