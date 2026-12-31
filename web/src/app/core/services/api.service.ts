// The only file that calls the server. Call the httpResource methods while a component is being created.
import { HttpClient, httpResource } from '@angular/common/http';
import { Injectable, computed, inject } from '@angular/core';
import { Edition, EditionDetail } from '@core/models/edition.model';
import { HeadlinePage } from '@core/models/headline.model';
import { Home } from '@core/models/home.model';
import { Detail, StoryPage } from '@core/models/story.model';

export type ApiQuery = Record<string, string | number | null | undefined>;

/** Only the filters that have a value go into the address. */
function address(path: string, query: ApiQuery = {}) {
  const used = Object.entries(query).filter(([, value]) => value);
  const text = new URLSearchParams(used.map(([key, value]) => [key, String(value)])).toString();
  return '/api/' + path + (text && '?' + text);
}

/** Loads again only when the address is another one, so not after a change of the language. */
function load<T>(find: () => string | undefined) {
  const url = computed(find);
  return httpResource<T>(() => url());
}

/** The only service that talks to the read-only news API. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  /** The newest edition, or an older one. */
  loadHome(edition: () => string | null | undefined) {
    return load<Home>(() => address('home', { edition: edition() }));
  }

  loadStory(id: () => string) {
    return load<Detail>(() => address('stories/' + encodeURIComponent(id())));
  }

  /** A page of stories. Without a query nothing is loaded. */
  loadStories(query: () => ApiQuery | undefined) {
    return load<StoryPage>(() => {
      const filters = query();
      return filters && address('stories', filters);
    });
  }

  loadHeadlines(query: () => ApiQuery) {
    return load<HeadlinePage>(() => address('headlines', query()));
  }

  loadEditions(query: () => ApiQuery) {
    return load<{ editions: Edition[] }>(() => address('editions', query()));
  }

  loadEdition(id: () => string) {
    return load<EditionDetail>(() => address('editions/' + encodeURIComponent(id())));
  }

  /** Asks once for the newest editions, when the reader comes back to an open page. */
  loadNewestEditions() {
    return this.http.get<{ editions?: Edition[] }>(address('editions', { page: 1 }));
  }

  /** True when the server answered that the thing does not exist. */
  notFound(resource: { statusCode(): number | undefined; error(): unknown }) {
    const error = resource.error() as { status?: number } | undefined;
    return resource.statusCode() === 404 || error?.status === 404;
  }
}
