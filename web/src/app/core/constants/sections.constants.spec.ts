import { describe, expect, it } from 'vitest';
import { REGIONS, SECTIONS, TOPICS, regionName } from './sections.constants';

describe('sections', () => {
  it('defines the six sections with main flags and links', () => {
    expect(SECTIONS.map((s) => s.id)).toEqual([
      'pakistan',
      'world',
      'business',
      'technology',
      'sport',
      'entertainment',
    ]);
    expect(SECTIONS.filter((s) => s.main).map((s) => s.id)).toEqual(['pakistan', 'world']);
    expect(SECTIONS.find((s) => s.id === 'business')?.link).toBe('/category/business');
  });

  it('translates region names to English and Urdu and falls back to the ID', () => {
    expect(REGIONS).toContain('south-asia');
    expect(REGIONS).toContain('other');
    expect(regionName('south-asia', false)).toBe('South Asia');
    expect(regionName('south-asia', true)).toBe('جنوبی ایشیا');
    expect(regionName('unknown-region', false)).toBe('unknown-region');
  });

  it('lists Pakistan topics', () => {
    expect(TOPICS).toEqual(['national', 'provincial', 'economy', 'security', 'courts', 'other']);
  });
});
