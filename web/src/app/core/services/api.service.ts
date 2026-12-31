// The only file that calls the server. Call these functions while a component is being created.
import { HttpClient, httpResource } from '@angular/common/http';
import { Injectable, computed, inject } from '@angular/core';
import {
  Detail,
  Edition,
  EditionDetail,
  HeadlinePage,
  Home,
  StoryPage,
} from '@core/models/story.model';

type Query = Record<string, string | number | null | undefined>;

/** Only the filters that have a value go into the address. */
function address(path: string, query: Query = {}) {
  const used = Object.entries(query).filter(([, value]) => value);
  const text = new URLSearchParams(used.map(([key, value]) => [key, String(value)])).toString();
  return '/api/' + path + (text && '?' + text);
}

/** Loads again only when the address is another one, so not after a change of the language. */
function load<T>(find: () => string | undefined) {
  const url = computed(find);
  return httpResource<T>(() => url());
}

/** The newest edition, or an older one. */
export const loadHome = (edition: () => string | null | undefined) =>
  load<Home>(() => address('home', { edition: edition() }));

export const loadStory = (id: () => string) =>
  load<Detail>(() => address('stories/' + encodeURIComponent(id())));

/** A page of stories. Without a query nothing is loaded. */
export const loadStories = (query: () => Query | undefined) =>
  load<StoryPage>(() => {
    const filters = query();
    return filters && address('stories', filters);
  });

export const loadHeadlines = (query: () => Query) =>
  load<HeadlinePage>(() => address('headlines', query()));

export const loadEditions = (query: () => Query) =>
  load<{ editions: Edition[] }>(() => address('editions', query()));

export const loadEdition = (id: () => string) =>
  load<EditionDetail>(() => address('editions/' + encodeURIComponent(id())));

/** Asks once for the newest editions, when the reader comes back to an open page. */
@Injectable({ providedIn: 'root' })
export class NewestEditions {
  private http = inject(HttpClient);
  load() {
    return this.http.get<{ editions?: Edition[] }>(address('editions', { page: 1 }));
  }
}

/** True when the server answered that the thing does not exist. */
export function notFound(resource: { statusCode(): number | undefined; error(): unknown }) {
  const error = resource.error() as { status?: number } | undefined;
  return resource.statusCode() === 404 || error?.status === 404;
}
