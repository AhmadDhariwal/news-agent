import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appConfig } from './app/app.config';
// Asks for the letters now, not when the first news needs them. So the lines do not move later.
for (const [font, letters] of [
  ['600 1em "Newsreader Variable"', 'News'],
  ['500 1em "IBM Plex Sans Variable"', 'News'],
  ['400 1em "Noto Nastaliq Urdu"', 'خبر'],
])
  document.fonts?.load(font, letters).catch(() => {});

bootstrapApplication(AppComponent, appConfig).catch((error) => console.error(error));
