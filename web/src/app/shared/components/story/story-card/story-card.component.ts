import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Story } from '@core/models/story.model';
import { PicturesService } from '@core/services/pictures.service';
import { ReadingService } from '@core/services/reading.service';
import { SettingsService } from '@core/services/settings.service';
import { Length } from '@core/utils/story-text.util';
import { PictureComponent } from '@shared/components/ui/picture/picture.component';
import { StoryMetaComponent } from '@shared/components/story/story-meta/story-meta.component';
import { StoryTextComponent } from '@shared/components/story/story-text/story-text.component';
import { StoryTitleComponent } from '@shared/components/story/story-title/story-title.component';

/**
 * One story in one column: the picture above the text.
 * Without a picture the headline stands in a box.
 */
@Component({
  selector: 'brief-card',
  imports: [
    NgTemplateOutlet,
    PictureComponent,
    StoryMetaComponent,
    StoryTextComponent,
    StoryTitleComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './story-card.component.html',
  styleUrl: './story-card.component.scss',
})
export class StoryCardComponent {
  item = input.required<Story>();
  level = input(3);
  /** False in a row where no story has a picture: then there is no box either. */
  picture = input(true);
  /** The name of the section above the headline. */
  label = input(false);
  /** A large story has the complete text in both languages. */
  large = input(false);

  settings = inject(SettingsService);
  reading = inject(ReadingService);
  pictures = inject(PicturesService);

  isQuick = computed(() => this.reading.quick() && !this.large());
  isOpen = computed(() => this.reading.opened() === this.item().story_id);
  showBox = computed(() => this.picture() && !this.pictures.of(this.item()));
  showPlace = computed(() => !this.label() && !this.reading.quick());
  length = computed<Length>(() => {
    if (this.large()) return 'complete';
    return this.reading.quick() ? 'line' : 'short';
  });
}
