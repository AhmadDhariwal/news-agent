import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Story } from '../../core/models';
import { Pictures } from '../../core/pictures';
import { Reading } from '../../core/reading';
import { Screen } from '../../core/screen';
import { Settings } from '../../core/settings';
import { Length } from '../../core/story-text';
import { PictureComponent } from '../picture/picture.component';
import { StoryMetaComponent } from '../story-meta/story-meta.component';
import { StoryTextComponent } from '../story-text/story-text.component';
import { StoryTitleComponent } from '../story-title/story-title.component';

/**
 * One story in a list: the text and a small picture beside it.
 * Phones use it for almost every story.
 */
@Component({
  selector: 'brief-row',
  imports: [PictureComponent, StoryMetaComponent, StoryTextComponent, StoryTitleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './story-row.component.html',
  styleUrl: './story-row.component.scss',
})
export class StoryRowComponent {
  item = input.required<Story>();
  level = input(3);
  label = input(false);
  /** False: the picture is only on phones. */
  picture = input(true);

  settings = inject(Settings);
  reading = inject(Reading);
  private pictures = inject(Pictures);
  private screen = inject(Screen);

  isOpen = computed(() => this.reading.opened() === this.item().story_id);
  textLength = computed<Length>(() => (this.reading.quick() ? 'line' : 'short'));
  shown = computed(
    () => (this.picture() || this.screen.phone()) && !!this.pictures.of(this.item()),
  );
}
