import { Settings } from '@core/services/settings.service';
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
              if (event instanceof HttpResponse) {
                const body = event.body as {
                  demo?: boolean;
                  editions?: unknown[];
                  id?: number;
                } | null;
                settings.demo.set(body?.demo === true);
                if (req.url.startsWith('/api/home') && Array.isArray(body?.editions)) {
                  settings.hasEditions.set(body.editions.length > 0);
                } else if (req.url === '/api/editions' || req.url === '/api/editions?page=1') {
                  if (Array.isArray(body?.editions))
                    settings.hasEditions.set(body.editions.length > 0);
                } else if (/^\/api\/editions\/\d+$/.test(req.url) && body?.id) {
                  settings.hasEditions.set(true);
                }
              }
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
