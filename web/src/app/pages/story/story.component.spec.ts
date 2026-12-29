import { TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute, convertToParamMap } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { it, expect, vi } from 'vitest';
import { StoryComponent } from './story.component';

it('offers retry when a story is missing', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      {
        provide: ActivatedRoute,
        useValue: {
          queryParamMap: of(convertToParamMap({})),
          paramMap: of(convertToParamMap({ id: '42' })),
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(StoryComponent);

  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  http.expectOne('/api/stories/42').flush({}, { status: 404, statusText: 'Missing' });
  await fixture.whenStable();
  expect(fixture.nativeElement.textContent).toContain('Try again');
  http.verify();
});
