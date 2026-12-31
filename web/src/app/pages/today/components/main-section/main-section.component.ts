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
  templateUrl: './main-section.component.html',
  styleUrl: './main-section.component.scss',
})
export class MainSectionComponent {
  stories = input.required<Story[]>();

  private pictures = inject(Pictures);

  picturesFirst = picturesFirst;
  parts = computed(() => splitMain(this.stories(), this.pictures.has));
}
