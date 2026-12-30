import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Story } from '../../core/models';
import { Pictures } from '../../core/pictures';

/** The picture of a story. It keeps its shape while it loads, so nothing on the page moves. */
@Component({
  selector: 'brief-picture',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (url(); as address) {
      <img
        [src]="address"
        alt=""
        [attr.loading]="first() ? 'eager' : 'lazy'"
        [attr.fetchpriority]="first() ? 'high' : null"
        referrerpolicy="no-referrer"
        (error)="pictures.fail(address)"
      />
    }
  `,
  styles: `
    :host {
      display: block;
      aspect-ratio: var(--shape, 3 / 2);
      overflow: hidden;
      border-radius: 4px;
      background: var(--line);
    }
    img {
      display: block;
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
      object-position: 50% 24%;
    }
  `,
})
export class PictureComponent {
  pictures = inject(Pictures);
  item = input.required<Story>();
  /** The picture on the first screen loads at once, the others when the reader comes near. */
  first = input(false);
  url = computed(() => this.pictures.of(this.item()));
}
