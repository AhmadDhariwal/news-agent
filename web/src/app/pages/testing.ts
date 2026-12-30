import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';

/** For tests: opens a page on this path and gives it one answer of the server. */
export async function openPage(
  page: Type<unknown>,
  { path, url, answer = {} }: { path: string; url: string | null; answer?: object },
) {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      {
        provide: ActivatedRoute,
        useValue: {
          snapshot: { routeConfig: { path } },
          paramMap: of(convertToParamMap({})),
          queryParamMap: of(convertToParamMap({})),
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(page);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  if (url) http.expectOne(url).flush(answer);
  await fixture.whenStable();
  fixture.detectChanges();
  http.verify();
  return fixture.nativeElement as HTMLElement;
}
