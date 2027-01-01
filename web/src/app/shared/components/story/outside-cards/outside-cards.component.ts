import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Card } from '@core/models/card.model';
import { SettingsService } from '@core/services/settings.service';
import { OutsideCardComponent } from '@shared/components/story/outside-card/outside-card.component';

/** Headlines of other publishers below a section, in the language that the reader chose. */
@Component({
  selector: 'brief-outside-cards',
  imports: [OutsideCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './outside-cards.component.html',
  styleUrl: './outside-cards.component.scss',
})
export class OutsideCardsComponent {
  cards = input<Card[]>([]);
  /** The heading level of the title above the cards. Each card is one level lower. */
  level = input(3);

  settings = inject(SettingsService);

  shown = computed(() => {
    const mode = this.settings.mode();
    if (mode === 'both') return this.cards();
    return this.cards().filter((card) => (card.language === 'ur' ? 'ur' : 'en') === mode);
  });
  title = computed(() => this.settings.text('From other publishers', 'دوسرے اداروں کی خبریں'));
}
