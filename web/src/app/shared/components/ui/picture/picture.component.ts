import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Story } from '@core/models/story.model';
import { PicturesService } from '@core/services/pictures.service';

/** The picture of a story. It keeps its shape while it loads, so nothing on the page moves. */
@Component({
  selector: 'brief-picture',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './picture.component.html',
  styleUrl: './picture.component.scss',
})
export class PictureComponent {
  item = input.required<Story>();
  /** The picture on the first screen loads at once, the others when the reader comes near. */
  first = input(false);

  pictures = inject(PicturesService);

  url = computed(() => this.pictures.of(this.item()));
  loading = computed(() => (this.first() ? 'eager' : 'lazy'));
  fetchPriority = computed(() => (this.first() ? 'high' : null));
}
