import { ChangeDetectionStrategy, Component, input } from '@angular/core';

const PATHS = {
  today: 'M4 5h16v14H4zM8 9h8M8 13h8',
  sections: 'M4 6h16M4 12h16M4 18h16',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.5 16.5L21 21',
  archive: 'M4 5h16v4H4zM6 9v10h12V9M10 13h4',
  saved: 'M6 3.5h12v17l-6-4.6-6 4.6z',
  settings:
    'M4 7h10M18 7h2M4 17h2M10 17h10M16 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM8 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
};
export type IconName = keyof typeof PATHS;

/** The small drawings of the menus. The words beside them say the same, so a screen reader skips them. */
@Component({
  selector: 'brief-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 24 24" aria-hidden="true">
      <path [attr.d]="paths[name()]" />
    </svg>
  `,
  styles: `
    svg {
      display: block;
    }
    path {
      fill: none;
      stroke: currentColor;
      stroke-width: 1.7;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
})
export class IconComponent {
  paths = PATHS;
  name = input.required<IconName>();
  size = input(22);
}
