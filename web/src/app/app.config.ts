import { Reader } from './core/reader';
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
          const reader = inject(Reader);
          return next(req).pipe(
            tap((event) => {
              if (event instanceof HttpResponse)
                reader.demo.set((event.body as { demo?: boolean } | null)?.demo === true);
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
