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
import { videoUrl } from '@core/utils/links.util';
import { Story } from '@core/models/story.model';
import { SettingsService } from '@core/services/settings.service';

/** The player loads only after a click. */
@Component({
  selector: 'brief-video',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './video.component.html',
  styleUrl: './video.component.scss',
})
export class VideoComponent {
  video = input<Story['video']>();

  settings = inject(SettingsService);

  address = computed(() => videoUrl(this.video()?.youtube_id));
  readyVideo = computed(() => (this.address() ? this.video() : undefined));
  playing = signal(false);
  private frame = viewChild<ElementRef<HTMLIFrameElement>>('frame');

  constructor() {
    effect(() => {
      const frame = this.frame();
      const url = this.address();
      // Only the fixed embed origin and a validated ID can reach the browser.
      if (frame && url) frame.nativeElement.src = url;
    });
  }
}
