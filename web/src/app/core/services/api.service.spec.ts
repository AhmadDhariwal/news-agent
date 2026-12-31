import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  NewestEditions,
  loadEdition,
  loadEditions,
  loadHeadlines,
  loadHome,
  loadStories,
  loadStory,
  notFound,
} from './api.service';

describe('api', () => {
  let http: HttpTestingController;
  let app: ApplicationRef;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    app = TestBed.inject(ApplicationRef);
  });

  afterEach(() => http.verify());

  it('loads home, story, stories, headlines, editions and edition with clean query URLs', async () => {
    const edition = signal<string | null>(null);
    const storyId = signal('42');
    const query = signal<Record<string, string | null> | undefined>({
      category: 'world',
      country: null,
      page: '2',
    });

    const resources = TestBed.runInInjectionContext(() => ({
      home: loadHome(edition),
      story: loadStory(storyId),
      stories: loadStories(query),
      headlines: loadHeadlines(() => ({ region: 'europe', date: '' })),
      editions: loadEditions(() => ({ page: 1 })),
      oneEdition: loadEdition(() => '7'),
    }));

    app.tick();
    http.expectOne('/api/home').flush({ editions: [], edition: null, stories: [] });
    http.expectOne('/api/stories/42').flush({ story_id: 42 });
    http.expectOne('/api/stories?category=world&page=2').flush({ stories: [], total: 0 });
    http.expectOne('/api/headlines?region=europe').flush({ headlines: [], total: 0 });
    http.expectOne('/api/editions?page=1').flush({ editions: [] });
    http.expectOne('/api/editions/7').flush({ id: 7, stories: [] });
    await app.whenStable();

    expect(resources.story.value()?.story_id).toBe(42);
    expect(resources.oneEdition.value()?.id).toBe(7);

    // Changing edition reloads home with query parameter.
    edition.set('9');
    app.tick();
    http.expectOne('/api/home?edition=9').flush({ editions: [], edition: null, stories: [] });
    await app.whenStable();

    // Undefined query skips story request.
    query.set(undefined);
    app.tick();
    await app.whenStable();
  });

  it('loads newest editions via NewestEditions service', () => {
    const service = TestBed.inject(NewestEditions);
    let result: unknown;
    service.load().subscribe((res) => (result = res));
    http.expectOne('/api/editions?page=1').flush({ editions: [{ id: 5 }] });
    expect(result).toEqual({ editions: [{ id: 5 }] });
  });

  it('detects 404 responses from either statusCode or error object', () => {
    expect(notFound({ statusCode: () => 404, error: () => undefined })).toBe(true);
    expect(notFound({ statusCode: () => undefined, error: () => ({ status: 404 }) })).toBe(true);
    expect(notFound({ statusCode: () => 500, error: () => ({ status: 500 }) })).toBe(false);
  });
});
