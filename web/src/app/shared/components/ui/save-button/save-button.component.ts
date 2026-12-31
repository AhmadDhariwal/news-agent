import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Story } from '@core/models/story.model';
import { ReadingService } from '@core/services/reading.service';
import { SavingService } from '@core/services/saving.service';
import { SettingsService } from '@core/services/settings.service';

/** The bookmark on every story in every list. */
@Component({
  selector: 'brief-save',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './save-button.component.html',
  styleUrl: './save-button.component.scss',
})
export class SaveButtonComponent {
  item = input.required<Story>();

  settings = inject(SettingsService);
  saving = inject(SavingService);
  private reading = inject(ReadingService);

  saved = computed(() => this.reading.saved().includes(this.item().story_id));
  // The name stays the same. "Pressed" tells a screen reader that the story is saved.
  label = computed(() => {
    const { content_en: en, content_ur: ur } = this.item();
    const headline = (this.settings.ur() ? (ur ?? en) : (en ?? ur))?.headline ?? '';
    return this.settings.text('Save: ', 'محفوظ کریں: ') + headline;
  });
  tooltip = computed(() =>
    this.saved()
      ? this.settings.text('Saved', 'محفوظ ہے')
      : this.settings.text('Save', 'محفوظ کریں'),
  );
}
