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
  templateUrl: './two-languages.component.html',
  styleUrl: './two-languages.component.scss',
})
export class TwoLanguagesComponent {
  sides = input.required<Paragraphs[]>();
}
