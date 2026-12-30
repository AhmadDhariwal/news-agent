import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Settings } from '../../core/settings';
import { Reading } from '../../core/reading';
import { Saving } from '../../core/saving';
import { Story } from '../../core/models';

/** The bookmark on every story in every list. */
@Component({
  selector: 'brief-save',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      [attr.aria-pressed]="saved()"
      [attr.aria-label]="label()"
      [title]="saved() ? settings.text('Saved', 'محفوظ ہے') : settings.text('Save', 'محفوظ کریں')"
      (click)="saving.toggle(item().story_id)"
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
  settings = inject(Settings);
  saving = inject(Saving);
  private reading = inject(Reading);
  item = input.required<Story>();
  saved = computed(() => this.reading.saved().includes(this.item().story_id));
  // The name stays the same. "Pressed" tells a screen reader that the story is saved.
  label = computed(() => {
    const { content_en: en, content_ur: ur } = this.item();
    const headline = (this.settings.ur() ? (ur ?? en) : (en ?? ur))?.headline ?? '';
    return this.settings.text('Save: ', 'محفوظ کریں: ') + headline;
  });
}
