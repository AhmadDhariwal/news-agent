import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsService } from '@core/services/settings.service';
import { demoInterceptor } from './demo.interceptor';

describe('demoInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let settings: SettingsService;

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([demoInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
    settings = TestBed.inject(SettingsService);
  });

  afterEach(() => {
    controller.verify();
    vi.unstubAllGlobals();
  });

  it('sets demo and hasEditions flags from home, editions list, and edition detail responses', () => {
    http.get('/api/home').subscribe();
    controller.expectOne('/api/home').flush({ demo: true, editions: [] });
    expect(settings.demo()).toBe(true);
    expect(settings.hasEditions()).toBe(false);

    http.get('/api/editions?page=1').subscribe();
    controller.expectOne('/api/editions?page=1').flush({ demo: false, editions: [{ id: 1 }] });
    expect(settings.demo()).toBe(false);
    expect(settings.hasEditions()).toBe(true);

    settings.hasEditions.set(false);
    http.get('/api/editions/6').subscribe();
    controller.expectOne('/api/editions/6').flush({ id: 6 });
    expect(settings.hasEditions()).toBe(true);
  });
});
