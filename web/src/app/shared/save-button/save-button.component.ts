import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Reader } from '../../core/reader';
import { ReadingState } from '../../core/reading-state';
import { Story } from '../../core/types';

/** The bookmark on every story in every list. */
@Component({
  selector: 'brief-save',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      [attr.aria-pressed]="saved()"
      [attr.aria-label]="label()"
      [title]="saved() ? reader.text('Saved', 'محفوظ ہے') : reader.text('Save', 'محفوظ کریں')"
      (click)="reader.save(item().story_id)"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 3.5h12v17l-6-4.6-6 4.6z" />
      </svg>
    </button>
  `,
  styles: `
    button {
      inline-size: 44px;
      padding: 0;
      color: var(--quiet);
    }
    button:hover,
    [aria-pressed='true'] {
      color: var(--accent);
    }
    path {
      fill: none;
      stroke: currentColor;
      stroke-width: 1.7;
      stroke-linejoin: round;
    }
    [aria-pressed='true'] path {
      fill: currentColor;
    }
  `,
})
export class SaveButtonComponent {
  reader = inject(Reader);
  private state = inject(ReadingState);
  item = input.required<Story>();
  saved = computed(() => this.state.saved().includes(this.item().story_id));
  // The name stays the same. "Pressed" tells a screen reader that the story is saved.
  label = computed(() => {
    const { content_en: en, content_ur: ur } = this.item();
    const headline = (this.reader.ur() ? (ur ?? en) : (en ?? ur))?.headline ?? '';
    return this.reader.text('Save: ', 'محفوظ کریں: ') + headline;
  });
}
