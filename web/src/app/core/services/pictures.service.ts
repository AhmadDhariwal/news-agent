import { Injectable, signal } from '@angular/core';
import { pictureUrl } from '@core/utils/links.util';
import { Story } from '@core/models/story.model';

/** Knows which pictures did not load, so that every place shows the story without a picture. */
@Injectable({ providedIn: 'root' })
export class PicturesService {
  private failed = signal<ReadonlySet<string>>(new Set());
  of(story: Story) {
    const url = pictureUrl(story.image_url);
    return url && !this.failed().has(url) ? url : null;
  }
  has = (story: Story) => !!this.of(story);
  fail(url: string) {
    this.failed.update((known) => new Set(known).add(url));
  }
}
