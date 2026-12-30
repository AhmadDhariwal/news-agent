import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Settings } from '../../core/settings';

/** The dark end of every page. */
@Component({
  selector: 'brief-footer',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="screen-only">
      <div class="wrap">
        <p>
          {{
            settings.hasEditions() === true
              ? settings.text(
                  'Today shows the newest email. It changes at 10 AM, 11 AM, 3 PM, 6 PM and 9 PM.',
                  'صفحہ "آج" پر تازہ ترین ای میل ہوتی ہے۔ یہ صبح 10 اور 11 بجے، دوپہر 3 بجے، شام 6 بجے اور رات 9 بجے بدلتا ہے۔'
                )
              : settings.text(
                  'Today shows the latest saved news. Sent editions appear in Archive.',
                  'صفحہ "آج" پر تازہ ترین محفوظ خبریں ہوتی ہیں۔ بھیجے گئے شمارے پرانی خبروں میں محفوظ رہتے ہیں۔'
                )
          }}
        </p>
        <a routerLink="/archive" [queryParams]="{ lang: settings.mode() }">{{
          settings.text('Read older editions in Archive', 'پرانے شمارے یہاں پڑھیں')
        }}</a>
      </div>
    </footer>
  `,
  styles: `
    footer {
      background: var(--footer);
      color: #e8eeeb;
      padding-block: 3rem;
    }
    .wrap {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem 3rem;
    }
    p,
    a {
      font-family: var(--sans);
      font-size: 1rem;
      line-height: var(--tall, 1.55);
    }
    p {
      flex: 0 1 44rem;
    }
    a {
      display: flex;
      align-items: center;
      min-block-size: 44px;
      text-decoration: underline;
      text-underline-offset: 0.3em;
    }
  `,
})
export class FooterComponent {
  settings = inject(Settings);
}
