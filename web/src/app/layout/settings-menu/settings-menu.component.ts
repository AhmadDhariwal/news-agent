import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ReadingService } from '@core/services/reading.service';
import { SettingsService } from '@core/services/settings.service';
import { LanguageChoiceComponent } from '@layout/language-choice/language-choice.component';

/** Colours, text size and help. On a phone also the language. */
@Component({
  selector: 'brief-settings-menu',
  imports: [LanguageChoiceComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings-menu.component.html',
  styleUrl: './settings-menu.component.scss',
})
export class SettingsMenuComponent {
  settings = inject(SettingsService);
  reading = inject(ReadingService);

  sizes = [
    { en: 'Small', ur: 'چھوٹا' },
    { en: 'Normal', ur: 'عام' },
    { en: 'Large', ur: 'بڑا' },
    { en: 'Very large', ur: 'بہت بڑا' },
  ];
  scheduleText = computed(() =>
    this.settings.hasEditions() === true
      ? this.settings.text(
          'Today shows the newest email. It changes after every email: 10 AM, 11 AM, 3 PM, 6 PM and 9 PM. Older stories stay on the section pages and in Archive.',
          'صفحہ "آج" پر تازہ ترین ای میل ہوتی ہے۔ یہ ہر ای میل کے بعد بدلتا ہے: صبح 10 اور 11 بجے، دوپہر 3 بجے، شام 6 بجے اور رات 9 بجے۔ پرانی خبریں حصوں کے صفحات اور پرانی خبروں میں رہتی ہیں۔',
        )
      : this.settings.text(
          'Today shows the latest saved news. Older stories stay on the section pages, and sent editions appear in Archive.',
          'صفحہ "آج" پر تازہ ترین محفوظ خبریں ہوتی ہیں۔ پرانی خبریں حصوں کے صفحات پر رہتی ہیں اور بھیجے گئے شمارے پرانی خبروں میں محفوظ ہوتے ہیں۔',
        ),
  );
}
