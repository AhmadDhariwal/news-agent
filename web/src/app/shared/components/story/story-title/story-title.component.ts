import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Story } from '@core/models/story.model';
import { ReadingService } from '@core/services/reading.service';
import { SettingsService } from '@core/services/settings.service';
import { textsOf } from '@core/utils/story-text.util';

/** The headline in the first language of the reader. It opens the story. */
@Component({
  selector: 'brief-title',
  imports: [NgTemplateOutlet, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './story-title.component.html',
  styleUrl: './story-title.component.scss',
})
export class StoryTitleComponent {
  item = input.required<Story>();
  /** 2 when the page has no names of sections above the stories. */
  level = input(3);

  settings = inject(SettingsService);
  reading = inject(ReadingService);

  text = computed(() => textsOf(this.item(), this.settings.mode())[0]);
  isRead = computed(() => this.reading.seen().includes(this.item().story_id));
}
