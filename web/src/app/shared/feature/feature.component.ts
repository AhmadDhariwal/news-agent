import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Story } from '../../core/models';
import { Reading } from '../../core/reading';
import { Screen } from '../../core/screen';
import { Settings } from '../../core/settings';
import { StoryCardComponent } from '../story-card/story-card.component';
import { StoryGridComponent } from '../story-grid/story-grid.component';
import { StoryLeadComponent } from '../story-lead/story-lead.component';

/** A list that starts with one large story. The section pages and the editions use it. */
@Component({
  selector: 'brief-feature',
  imports: [StoryCardComponent, StoryGridComponent, StoryLeadComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './feature.component.html',
  styleUrl: './feature.component.scss',
})
export class FeatureComponent {
  items = input.required<Story[]>();
  level = input(2);
  label = input(false);

  private settings = inject(Settings);
  private reading = inject(Reading);
  phone = inject(Screen).phone;

  /** Quick view and paper have no large story. */
  large = computed(() =>
    this.reading.quick() || this.settings.printing() ? undefined : this.items()[0],
  );
  rest = computed(() => (this.large() ? this.items().slice(1) : this.items()));
}
