import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { videoUrl } from '../../../../core/links';
import { Story } from '../../../../core/models';
import { Settings } from '../../../../core/settings';

/** The player loads only after a click. */
@Component({
  selector: 'brief-video',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (address() && video(); as v) {
      @if (playing()) {
        <iframe
          #frame
          [title]="v.title"
          referrerpolicy="strict-origin-when-cross-origin"
          allowfullscreen
        ></iframe>
      } @else {
        <button type="button" class="play pill" (click)="playing.set(true)">
          ▷ {{ settings.text('Play video', 'ویڈیو چلائیں') }}: {{ v.title }}, {{ v.channel }}
        </button>
      }
    }
  `,
  styles: `
    button,
    iframe {
      margin-block-start: 1.5rem;
    }
    iframe {
      display: block;
      inline-size: 100%;
      aspect-ratio: 16 / 9;
      border: 0;
      border-radius: 4px;
    }
  `,
})
export class VideoComponent {
  settings = inject(Settings);
  video = input<Story['video']>();
  address = computed(() => videoUrl(this.video()?.youtube_id));
  playing = signal(false);
  private frame = viewChild<ElementRef<HTMLIFrameElement>>('frame');
  constructor() {
    effect(() => {
      const frame = this.frame(),
        url = this.address();
      // Only the fixed embed origin and a validated ID can reach the browser.
      if (frame && url) frame.nativeElement.src = url;
    });
  }
}
