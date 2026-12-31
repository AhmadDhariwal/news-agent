import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Story } from '@core/models/story.model';
import { PicturesService } from '@core/services/pictures.service';
import { ReadingService } from '@core/services/reading.service';
import { ScreenService } from '@core/services/screen.service';
import { SettingsService } from '@core/services/settings.service';
import { Length, needsOwnRow } from '@core/utils/story-text.util';
import { PictureComponent } from '@shared/components/ui/picture/picture.component';
import { StoryMetaComponent } from '@shared/components/story/story-meta/story-meta.component';
import { StoryTextComponent } from '@shared/components/story/story-text/story-text.component';
import { StoryTitleComponent } from '@shared/components/story/story-title/story-title.component';

/** One story over the full width: the picture on one side, the text on the other. */
@Component({
  selector: 'brief-lead',
  imports: [
    NgTemplateOutlet,
    PictureComponent,
    StoryMetaComponent,
    StoryTextComponent,
    StoryTitleComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './story-lead.component.html',
  styleUrl: './story-lead.component.scss',
})
export class StoryLeadComponent {
  item = input.required<Story>();
  /** main: the first story of Today. section: the first of a section. single: alone in a row. */
  kind = input<'main' | 'section' | 'single'>('section');
  level = input(3);
  /** The name of the section, on pages with several sections. The main story always has it. */
  label = input(false);
  /** The picture stands on the other side. */
  flip = input(false);
  /** How many other stories stand below the text. The picture is taller then. */
  rows = input(0);

  settings = inject(SettingsService);
  reading = inject(ReadingService);
  pictures = inject(PicturesService);
  private screen = inject(ScreenService);

  large = computed(() => this.kind() !== 'single');
  isPlain = computed(() => this.kind() === 'single' && !this.pictures.of(this.item()));
  isOpen = computed(() => this.reading.opened() === this.item().story_id);
  showLabel = computed(() => this.label() || this.kind() === 'main');
  length = computed<Length>(() => {
    if (this.large()) return 'complete';
    return this.reading.quick() ? 'line' : 'short';
  });
  apart = computed(
    () =>
      this.large() && needsOwnRow(this.item(), this.settings.mode(), this.screen.columns() === 2),
  );
}
