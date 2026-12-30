import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { tallStories } from '../../core/balance';
import { Settings } from '../../core/settings';
import { Reading } from '../../core/reading';
import { Screen } from '../../core/screen';
import { Story } from '../../core/models';
import { ColumnsDirective } from '../columns/columns.directive';
import { QuickStoryComponent } from '../quick-story/quick-story.component';
import { Layout, StorySpreadComponent } from '../story-spread/story-spread.component';

/** A list of stories in columns that end together. It is used for every list of stories on the site. */
@Component({
  selector: 'brief-list',
  imports: [NgTemplateOutlet, ColumnsDirective, QuickStoryComponent, StorySpreadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './story-list.component.html',
  styleUrl: './story-list.component.scss',
})
export class StoryListComponent {
  settings = inject(Settings);
  reading = inject(Reading);
  private screen = inject(Screen);
  items = input.required<Story[]>();
  /** The order for "Next story". */
  order = input<number[]>([]);
  level = input(3);
  marks = input(true);
  /** The first story is large and uses the full width. */
  first = input(false);
  /** Stories on a phone before the button "Show more". 0 shows all. */
  phoneLimit = input(0);

  quick = computed(() => this.reading.quick() && !this.settings.printing());
  // One story alone also gets the full width.
  large = computed(() => (this.first() || this.items().length === 1 ? this.items()[0] : undefined));
  rest = computed(() => (this.large() ? this.items().slice(1) : this.items()));
  columns = computed(() => Math.min(this.screen.columns(), this.rest().length));
  quickColumns = computed(() => Math.min(this.screen.columns(), 2, this.items().length));
  private ids = computed(() =>
    this.items()
      .map((s) => s.story_id)
      .join(),
  );
  key = computed(() => [this.settings.mode(), this.quick(), this.ids()].join());

  layouts = computed(() => {
    const rest = this.rest(),
      columns = this.columns();
    // One story below the large one: also over the full width.
    if (rest.length === 1) return new Map<number, Layout>([[rest[0].story_id, 'wide']]);
    // The tall form lives from its picture, so stories with a picture get it first.
    const byPicture = [...rest].sort((a, b) => Number(!a.image_url) - Number(!b.image_url));
    const tall = new Set(
      byPicture.slice(0, tallStories(rest.length, columns)).map((s) => s.story_id),
    );
    return new Map<number, Layout>(
      rest.map((s) => [s.story_id, tall.has(s.story_id) ? 'tall' : 'small']),
    );
  });

  all = linkedSignal({ source: this.ids, computation: () => false });
  isLater(index: number) {
    return (
      !this.all() && !!this.phoneLimit() && index + (this.large() ? 1 : 0) >= this.phoneLimit()
    );
  }
  hidden = computed(() =>
    this.all() || !this.phoneLimit() ? 0 : this.items().length - this.phoneLimit(),
  );
}
