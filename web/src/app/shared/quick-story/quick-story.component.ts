import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { pictureUrl } from '../../core/links';
import { Settings } from '../../core/settings';
import { ago } from '../../core/format';
import { Reading } from '../../core/reading';
import { Story } from '../../core/models';
import { SaveButtonComponent } from '../save-button/save-button.component';

/** One row of Quick view: headline, small picture, section and time. The arrow opens the summary in place. */
@Component({
  selector: 'brief-quick',
  imports: [NgTemplateOutlet, RouterLink, SaveButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './quick-story.component.html',
  styleUrl: './quick-story.component.scss',
  host: { '[attr.data-open]': 'open() || null' },
})
export class QuickStoryComponent {
  settings = inject(Settings);
  reading = inject(Reading);
  item = input.required<Story>();
  level = input(2);
  marks = input(true);
  opened = output();
  open = signal(false);
  failed = signal<string | null>(null);
  en = computed(() => this.settings.english(this.item()));
  ur = computed(() => this.settings.urdu(this.item()));
  picture = computed(() => {
    const url = pictureUrl(this.item().image_url);
    return this.failed() === url ? null : url;
  });
  place = computed(() => {
    const { category, country } = this.item();
    return category === 'world' && !this.settings.ur() ? country : null;
  });
  time = computed(() => ago(new Date(this.item().published_at), this.settings.ur()));
}
