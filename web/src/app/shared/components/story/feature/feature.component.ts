import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Story } from '@core/models/story.model';
import { ReadingService } from '@core/services/reading.service';
import { ScreenService } from '@core/services/screen.service';
import { SettingsService } from '@core/services/settings.service';
import { StoryCardComponent } from '@shared/components/story/story-card/story-card.component';
import { StoryGridComponent } from '@shared/components/story/story-grid/story-grid.component';
import { StoryLeadComponent } from '@shared/components/story/story-lead/story-lead.component';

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

  private settings = inject(SettingsService);
  private reading = inject(ReadingService);
  phone = inject(ScreenService).phone;

  /** Quick view and paper have no large story. */
  large = computed(() =>
    this.reading.quick() || this.settings.printing() ? undefined : this.items()[0],
  );
  rest = computed(() => (this.large() ? this.items().slice(1) : this.items()));
}
