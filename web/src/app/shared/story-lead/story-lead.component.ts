import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Story } from '../../core/models';
import { Pictures } from '../../core/pictures';
import { Reading } from '../../core/reading';
import { Screen } from '../../core/screen';
import { Settings } from '../../core/settings';
import { Length, needsOwnRow } from '../../core/story-text';
import { PictureComponent } from '../picture/picture.component';
import { StoryMetaComponent } from '../story-meta/story-meta.component';
import { StoryTextComponent } from '../story-text/story-text.component';
import { StoryTitleComponent } from '../story-title/story-title.component';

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

  settings = inject(Settings);
  reading = inject(Reading);
  pictures = inject(Pictures);
  private screen = inject(Screen);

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
