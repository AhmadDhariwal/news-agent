import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Card } from '@core/models/card.model';
import { SettingsService } from '@core/services/settings.service';
import { safe } from '@core/utils/links.util';

/**
 * One headline of another publisher, such as BBC or DW, in the shape of a story card without a
 * picture: its own headline and unchanged summary, its name and a link to it.
 */
@Component({
  selector: 'brief-outside-card',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './outside-card.component.html',
  styleUrl: './outside-card.component.scss',
})
export class OutsideCardComponent {
  card = input.required<Card>();
  level = input(3);

  settings = inject(SettingsService);

  url = computed(() => safe(this.card().url));
  lang = computed(() => (this.card().language === 'ur' ? 'ur' : 'en'));
  mark = computed(() => {
    const { mark } = this.card();
    return this.settings.text(`From ${mark}`, `${mark} سے`);
  });
}
