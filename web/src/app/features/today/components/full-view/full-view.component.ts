import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Section, fullPage, pairSmall, picturesFirst } from '@core/utils/arrange.util';
import { Card } from '@core/models/card.model';
import { Story } from '@core/models/story.model';
import { SettingsService } from '@core/services/settings.service';
import { PrintStoriesComponent } from '@shared/components/print-stories/print-stories.component';
import { SectionHeaderComponent } from '@shared/components/ui/section-header/section-header.component';
import { OutsideCardsComponent } from '@shared/components/story/outside-cards/outside-cards.component';
import { StoryGridComponent } from '@shared/components/story/story-grid/story-grid.component';
import { StoryLeadComponent } from '@shared/components/story/story-lead/story-lead.component';
import { MainSectionComponent } from '../main-section/main-section.component';
import { PairSectionComponent } from '../pair-section/pair-section.component';
import { WideSectionComponent } from '../wide-section/wide-section.component';

const SOFT = ['business', 'technology'];

/** Today in Full view, from the main story to the last section. */
@Component({
  selector: 'brief-full-view',
  imports: [
    MainSectionComponent,
    OutsideCardsComponent,
    PairSectionComponent,
    PrintStoriesComponent,
    SectionHeaderComponent,
    StoryGridComponent,
    StoryLeadComponent,
    WideSectionComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './full-view.component.html',
  styleUrl: './full-view.component.scss',
})
export class FullViewComponent {
  stories = input.required<Story[]>();
  totals = input<Record<string, number>>({});
  /** Headlines of BBC, DW, NPR and NDTV below World. */
  cards = input<Card[]>([]);

  settings = inject(SettingsService);

  picturesFirst = picturesFirst;
  page = computed(() => fullPage(this.stories(), true));
  printLeadItems = computed(() => {
    const { lead, four } = this.page();
    return lead ? [lead, ...four] : four;
  });
  showFour = computed(() => this.page().four.length > 0 && !this.settings.printing());
  /** Every band has the full width of the window: Pakistan, World, then the small sections. */
  bands = computed(() => {
    const { sections } = this.page();
    const isMain = ({ id }: Section) => id === 'pakistan' || id === 'world';
    const groups = [
      ...sections.filter(isMain).map((section) => [section]),
      ...pairSmall(sections.filter((section) => !isMain(section))),
    ];
    let single = 0;
    return groups.map((group) => {
      const kind = isMain(group[0]) ? group[0].id : group.length === 2 ? 'pair' : 'wide';
      const soft = group.some(({ id }) => SOFT.includes(id));
      const back = kind === 'pakistan' ? 'tinted' : soft ? 'soft' : 'white';
      const linkKind: 'short' | 'long' = kind === 'pair' || kind === 'wide' ? 'short' : 'long';
      // One after the other, the picture stands on the left and on the right.
      return { group, kind, back, linkKind, flip: kind === 'wide' && single++ % 2 === 1 };
    });
  });
}
