import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { hasPicture, rowSizes } from '../../core/arrange';
import { Story } from '../../core/models';
import { Screen } from '../../core/screen';
import { Settings } from '../../core/settings';
import { PrintStoriesComponent } from '../print-stories/print-stories.component';
import { StoryCardComponent } from '../story-card/story-card.component';
import { StoryLeadComponent } from '../story-lead/story-lead.component';
import { StoryRowComponent } from '../story-row/story-row.component';

/** Equal stories in rows without a hole. Every list on the site uses it. */
@Component({
  selector: 'brief-grid',
  imports: [PrintStoriesComponent, StoryCardComponent, StoryLeadComponent, StoryRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './story-grid.component.html',
  styleUrl: './story-grid.component.scss',
})
export class StoryGridComponent {
  items = input.required<Story[]>();
  level = input(3);
  label = input(false);
  /** The row below the main story has 4 columns when there is room. */
  four = input(false);

  settings = inject(Settings);
  private screen = inject(Screen);

  phone = this.screen.phone;
  rows = computed(() => {
    const items = this.items();
    const columns = this.screen.columns();
    const sizes =
      this.four() && items.length === 4 && columns === 3 ? [4] : rowSizes(items.length, columns);
    let start = 0;
    return sizes.map((size) => {
      const stories = items.slice(start, (start += size));
      return { stories, pictures: stories.some(hasPicture) };
    });
  });
}
