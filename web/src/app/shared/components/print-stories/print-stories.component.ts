import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { time } from '@core/utils/format.util';
import { Story } from '@core/models/story.model';
import { PicturesService } from '@core/services/pictures.service';
import { textsOf } from '@core/utils/story-text.util';

/** Stories on paper: English beside Urdu, a small picture, and the addresses of the sources. */
@Component({
  selector: 'brief-print-stories',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './print-stories.component.html',
  styleUrl: './print-stories.component.scss',
})
export class PrintStoriesComponent {
  items = input.required<Story[]>();
  level = input(3);

  private pictures = inject(PicturesService);

  stories = computed(() =>
    this.items().map((item) => ({
      item,
      texts: textsOf(item, 'both'),
      picture: this.pictures.of(item),
      time: time(item),
    })),
  );
}
