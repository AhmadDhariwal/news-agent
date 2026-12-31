import { describe, expect, it } from 'vitest';
import { fullPage, pairSmall, quickPage, rowSizes, splitMain, splitWide } from './arrange.util';
import { Story } from '@core/models/story.model';

let next = 0;
const make = (category: string, more: Partial<Story> = {}) =>
  ({ story_id: ++next, category, image_url: 'https://example.org/a', ...more }) as Story;
const many = (category: string, count: number, more: Partial<Story> = {}) =>
  Array.from({ length: count }, () => make(category, more));
const COUNTS = [0, 1, 2, 3, 5, 8, 11, 30];

describe('the arrangement of Today', () => {
  it('fills every row, with any number of stories, from 1 to 5 columns', () => {
    for (let count = 0; count <= 40; count++)
      for (const columns of [1, 2, 3, 4, 5]) {
        const rows = rowSizes(count, columns);
        expect(rows.reduce((sum, size) => sum + size, 0)).toBe(count);
        for (const size of rows) expect(size).toBeLessThanOrEqual(columns);
        // Only a list of one story, or the last row of two columns, has a story alone.
        if (columns >= 3 && count > 1) expect(rows).not.toContain(1);
        if (rows.length > 1) expect(Math.max(...rows) - Math.min(...rows)).toBeLessThanOrEqual(1);
      }
    expect(rowSizes(7, 3)).toEqual([3, 2, 2]);
    expect(rowSizes(4, 3)).toEqual([2, 2]);
    expect(rowSizes(3, 2)).toEqual([2, 1]);
    expect(rowSizes(5, 4)).toEqual([3, 2]);
    expect(rowSizes(6, 4)).toEqual([3, 3]);
    expect(rowSizes(9, 4)).toEqual([3, 3, 3]);
    expect(rowSizes(6, 5)).toEqual([3, 3]);
    expect(rowSizes(8, 5)).toEqual([4, 4]);
    expect(rowSizes(11, 5)).toEqual([4, 4, 3]);
  });

  it('places every story of a section exactly once', () => {
    for (const count of COUNTS.filter(Boolean)) {
      const stories = many('pakistan', count);
      for (const parts of [splitMain(stories), splitWide(stories)]) {
        if (!parts) continue;
        const placed = [parts.large, ...parts.beside, ...parts.below];
        expect(new Set(placed)).toEqual(new Set(stories));
        expect(placed.length).toBe(count);
        expect(parts.below.length).not.toBe(1);
      }
    }
  });

  it('puts small sections with 3 stories in pairs and gives the others the full width', () => {
    const section = (id: string, count: number) => ({
      id,
      name: id,
      ur: id,
      link: '',
      stories: many(id, count),
    });
    const ids = (...sections: [string, number][]) =>
      pairSmall(sections.map(([id, count]) => section(id, count))).map((group) =>
        group.map(({ id }) => id).join('+'),
      );
    expect(ids()).toEqual([]);
    expect(ids(['business', 7])).toEqual(['business']);
    expect(ids(['business', 4], ['technology', 3], ['sport', 4], ['entertainment', 1])).toEqual([
      'business+technology',
      'sport',
      'entertainment',
    ]);
    expect(ids(['business', 3], ['technology', 1], ['sport', 3])).toEqual([
      'business+sport',
      'technology',
    ]);
  });

  it('shows an email completely, each story once', () => {
    for (const count of COUNTS) {
      const stories = [
        ...many('world', 3),
        ...many('pakistan', count),
        ...many('sport', count, { image_url: null }),
      ];
      const page = fullPage(stories, true);
      const shown = [page.lead, ...page.four, ...page.sections.flatMap((s) => s.stories)];
      expect(shown.length).toBe(stories.length);
      expect(new Set(shown)).toEqual(new Set(stories));
    }
    expect(fullPage([], true)).toEqual({ lead: undefined, four: [], sinceEmail: [], sections: [] });
  });

  it('never shows a story or an event twice, and keeps later news apart', () => {
    const first = make('pakistan', { event_id: 7 });
    const twin = make('world', { event_id: 7 });
    const later = make('world', { since_email: true });
    const page = fullPage([first, twin, first, make('world'), later], true);
    expect(page.lead).toBe(first);
    expect([...page.four, ...page.sections.flatMap((s) => s.stories)]).not.toContain(twin);
    expect(page.sinceEmail).toEqual([later]);
  });

  it('limits Quick view by column count', () => {
    const stories = [...many('pakistan', 12), ...many('sport', 8)];
    const counts = (columns: number) =>
      quickPage(stories, columns).sections.map((s) => s.stories.length);
    expect(counts(1)).toEqual([3, 3]);
    expect(counts(2)).toEqual([6, 3]);
    expect(counts(3)).toEqual([6, 3]);
    expect(counts(4)).toEqual([8, 4]);
    expect(counts(5)).toEqual([10, 5]);
  });

  it('chooses the most important stories with a picture for the row below the main one', () => {
    const plain = make('world', { importance: 9, image_url: null });
    const strong = many('pakistan', 4, { importance: 8 });
    const weak = many('sport', 3, { importance: 3 });
    expect(fullPage([make('world'), ...weak, plain, ...strong], true).four).toEqual(strong);
  });
});
