import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Section } from '@core/utils/arrange.util';
import { ScreenService } from '@core/services/screen.service';
import { SettingsService } from '@core/services/settings.service';

/** The name of a section in the chosen languages, and the link to all its stories. */
@Component({
  selector: 'brief-section-header',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './section-header.component.html',
  styleUrl: './section-header.component.scss',
})
export class SectionHeaderComponent {
  section = input.required<Section>();
  /** All stories of the section, also those that are not on this page. */
  total = input(0);
  /**
   * long: "All 30 Pakistan stories". middle: "All 30 stories".
   * short: "All 30", also on every phone.
   */
  link = input<'long' | 'middle' | 'short'>('long');

  settings = inject(SettingsService);
  private phone = inject(ScreenService).phone;

  all = computed(() => {
    const { name, ur } = this.section();
    const count = this.total() > 1 ? this.total() + ' ' : '';
    const link = this.phone() && count ? 'short' : this.link();
    if (link === 'short' && count) return this.settings.text('All ' + count, 'تمام ' + count);
    if (link === 'long')
      return this.settings.text(`All ${count}${name} stories`, `${ur} کی تمام ${count}خبریں`);
    return this.settings.text(`All ${count}stories`, `تمام ${count}خبریں`);
  });
}
