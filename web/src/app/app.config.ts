import { Settings } from './core/settings';
import { inject } from '@angular/core';
import { withInterceptors, HttpResponse } from '@angular/common/http';
import { tap } from 'rxjs';
import { ApplicationConfig } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';
export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(
      withInterceptors([
        (req, next) => {
          const settings = inject(Settings);
          return next(req).pipe(
            tap((event) => {
              if (event instanceof HttpResponse)
                settings.demo.set((event.body as { demo?: boolean } | null)?.demo === true);
            }),
          );
        },
      ]),
    ),
    provideRouter(
      routes,
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
    ),
  ],
};
