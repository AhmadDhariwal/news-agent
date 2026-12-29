import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient } from '@angular/common/http';
import { RouterLink, RouterOutlet, provideRouter, withInMemoryScrolling } from '@angular/router';
import { Reader } from './app/core/reader';

@Component({
  selector:'daily-brief', imports:[RouterLink,RouterOutlet],
  changeDetection:ChangeDetectionStrategy.OnPush,
  template:`
    <div [attr.data-theme]="reader.dark() ? 'dark':'light'">
      <header>
        <div class="toolbar">
          <small>Demo data</small>
          <a class="brand" routerLink="/" queryParamsHandling="preserve">The Daily Brief</a>
          <button (click)="reader.toggle()" [attr.aria-label]="reader.dark()?'Light theme':'Dark theme'">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
              @if(reader.dark()){<circle cx="12" cy="12" r="5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>}
              @else {<path d="M21 14A9 9 0 1 1 10 3a8 8 0 0 0 11 11Z"/>}
            </svg>
          </button>
        </div>
        <nav aria-label="Reading language">
          @for (option of reader.options;track option.id) {
            <button [attr.aria-pressed]="reader.mode()===option.id" (click)="reader.choose(option.id)">{{option.name}}</button>
          }
        </nav>
      </header>
      <main><router-outlet/></main>
    </div>`
})
class App { readonly reader=inject(Reader); }

bootstrapApplication(App,{providers:[provideHttpClient(),provideRouter([
  {path:'',pathMatch:'full',loadComponent:()=>import('./app/pages/today/today').then(m=>m.Today)},
  {path:'story/:id',loadComponent:()=>import('./app/pages/story/story').then(m=>m.StoryPage)},
  {path:'**',redirectTo:''}
],withInMemoryScrolling({scrollPositionRestoration:'enabled'}))]});
