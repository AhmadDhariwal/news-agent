import { HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { SettingsService } from '@core/services/settings.service';

/** Reads demo and edition-presence flags from API responses so the layout stays accurate. */
export const demoInterceptor: HttpInterceptorFn = (req, next) => {
  const settings = inject(SettingsService);
  return next(req).pipe(
    tap((event) => {
      if (!(event instanceof HttpResponse)) return;
      const body = event.body as {
        demo?: boolean;
        editions?: unknown[];
        id?: number;
      } | null;
      settings.demo.set(body?.demo === true);
      if (req.url.startsWith('/api/home') && Array.isArray(body?.editions)) {
        settings.hasEditions.set(body.editions.length > 0);
      } else if (req.url === '/api/editions' || req.url === '/api/editions?page=1') {
        if (Array.isArray(body?.editions)) settings.hasEditions.set(body.editions.length > 0);
      } else if (/^\/api\/editions\/\d+$/.test(req.url) && body?.id) {
        settings.hasEditions.set(true);
      }
    }),
  );
};
