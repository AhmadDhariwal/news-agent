import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Lang } from '../../../../core/story-text';

export interface Paragraphs {
  lang: Lang;
  texts: string[];
}

/** English on the left and Urdu on the right. On a phone below each other. */
@Component({
  selector: 'brief-two-languages',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (side of sides(); track side.lang) {
      <div [attr.lang]="side.lang" [attr.dir]="side.lang === 'ur' ? 'rtl' : 'ltr'">
        @for (text of side.texts; track $index) {
          <p>{{ text }}</p>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
      gap: 1.5rem 4.5rem;
    }
    /* A story in one language: lines that are not too long to read. */
    div:only-child {
      max-inline-size: 66ch;
    }
    p {
      max-inline-size: 66ch;
      margin-inline-start: 0;
      margin-inline-end: auto;
      font-size: 1.25rem;
      line-height: var(--tall-text, 1.62);
    }
    [lang='ur'] p {
      font-size: 1.1875rem;
    }
    p + p {
      margin-block-start: 1.125rem;
    }
    @media (max-width: 699px) {
      p {
        font-size: 1.1875rem;
        line-height: var(--tall-text, 1.58);
      }
    }
    @media print {
      :host {
        display: flex;
        gap: 14pt;
      }
      div {
        flex: 1 1 0;
        min-inline-size: 0;
      }
      p,
      [lang='ur'] p {
        font-size: 10.8pt;
      }
    }
  `,
})
export class TwoLanguagesComponent {
  sides = input.required<Paragraphs[]>();
}
