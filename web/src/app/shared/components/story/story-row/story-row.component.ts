import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Story } from '@core/models/story.model';
import { PicturesService } from '@core/services/pictures.service';
import { ReadingService } from '@core/services/reading.service';
import { ScreenService } from '@core/services/screen.service';
import { SettingsService } from '@core/services/settings.service';
import { Length } from '@core/utils/story-text.util';
import { PictureComponent } from '@shared/components/ui/picture/picture.component';
import { StoryMetaComponent } from '@shared/components/story/story-meta/story-meta.component';
import { StoryTextComponent } from '@shared/components/story/story-text/story-text.component';
import { StoryTitleComponent } from '@shared/components/story/story-title/story-title.component';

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

  settings = inject(SettingsService);
  reading = inject(ReadingService);
  private pictures = inject(PicturesService);
  private screen = inject(ScreenService);

  isOpen = computed(() => this.reading.opened() === this.item().story_id);
  textLength = computed<Length>(() => (this.reading.quick() ? 'line' : 'short'));
  shown = computed(
    () => (this.picture() || this.screen.phone()) && !!this.pictures.of(this.item()),
  );
}
