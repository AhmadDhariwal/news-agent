import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { splitWide } from '@core/utils/arrange.util';
import { Story } from '@core/models/story.model';
import { PicturesService } from '@core/services/pictures.service';
import { ScreenService } from '@core/services/screen.service';
import { SettingsService } from '@core/services/settings.service';
import { needsOwnRow } from '@core/utils/story-text.util';
import { StoryGridComponent } from '@shared/components/story/story-grid/story-grid.component';
import { StoryLeadComponent } from '@shared/components/story/story-lead/story-lead.component';
import { StoryRowComponent } from '@shared/components/story/story-row/story-row.component';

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

  private settings = inject(SettingsService);
  private pictures = inject(PicturesService);
  private screen = inject(ScreenService);

  parts = computed(() => {
    const parts = splitWide(this.stories(), this.pictures.has);
    // Long Urdu gets its own row, and a tablet has no room beside the text of the first story.
    const noRoom = this.screen.columns() === 2 || needsOwnRow(parts.large, this.settings.mode());
    return noRoom ? { ...parts, beside: [], below: [...parts.beside, ...parts.below] } : parts;
  });
}
