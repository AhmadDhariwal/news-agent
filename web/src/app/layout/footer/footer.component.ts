import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SettingsService } from '@core/services/settings.service';

/** The dark end of every page. */
@Component({
  selector: 'brief-footer',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.scss',
})
export class FooterComponent {
  settings = inject(SettingsService);

  scheduleText = computed(() =>
    this.settings.hasEditions() === true
      ? this.settings.text(
          'Today shows the newest email. It changes at 10 AM, 11 AM, 3 PM, 6 PM and 9 PM.',
          'صفحہ "آج" پر تازہ ترین ای میل ہوتی ہے۔ یہ صبح 10 اور 11 بجے، دوپہر 3 بجے، شام 6 بجے اور رات 9 بجے بدلتا ہے۔',
        )
      : this.settings.text(
          'Today shows the latest saved news. Sent editions appear in Archive.',
          'صفحہ "آج" پر تازہ ترین محفوظ خبریں ہوتی ہیں۔ بھیجے گئے شمارے پرانی خبروں میں محفوظ رہتے ہیں۔',
        ),
  );
}
