import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { picturesFirst, quickPage } from '@core/utils/arrange.util';
import { Story } from '@core/models/story.model';
import { ScreenService } from '@core/services/screen.service';
import { SettingsService } from '@core/services/settings.service';
import { SectionHeaderComponent } from '@shared/components/ui/section-header/section-header.component';
import { StoryGridComponent } from '@shared/components/story/story-grid/story-grid.component';

/** Today in Quick view: the name of each section on one side, a few short stories on the other. */
@Component({
  selector: 'brief-quick-view',
  imports: [SectionHeaderComponent, StoryGridComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './quick-view.component.html',
  styleUrl: './quick-view.component.scss',
})
export class QuickViewComponent {
  stories = input.required<Story[]>();
  totals = input<Record<string, number>>({});
  /** False when the reader asked for all new stories. */
  limited = input(true);

  settings = inject(SettingsService);
  private columns = inject(ScreenService).columns;

  picturesFirst = picturesFirst;
  page = computed(() => quickPage(this.stories(), this.columns(), this.limited()));
}
