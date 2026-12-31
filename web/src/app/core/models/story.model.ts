import { Card } from './card.model';

export type Mode = 'en' | 'ur' | 'both';

export interface Copy {
  headline: string;
  what_happened: string;
  reading?: string[] | null;
  why_it_matters?: string | null;
  background?: string | null;
  conflicting_reports?: string | null;
}

export interface Source {
  name: string;
  title: string;
  url: string;
  label?: string;
}

export interface Story {
  created_at?: string;
  story_id: number;
  category: string;
  world_region: string | null;
  country: string | null;
  published_at: string;
  video?: { youtube_id: string; title: string; channel: string } | null;
  image_url: string | null;
  content_en: Copy | null;
  content_ur: Copy | null;
  is_ai: boolean;
  is_update: boolean;
  importance?: number;
  /** Stories about the same event have the same number. */
  event_id?: number | null;
  /** Saved after the newest email was sent. */
  since_email?: boolean;
  sources: Source[];
}

export interface Detail extends Story {
  what_changed: string | null;
  related: Story[];
  earlier: Story[];
  read_also: Source[];
}

export interface StoryPage {
  stories: Story[];
  countries?: string[];
  total: number;
  new_total?: number;
  /** Only on the first World page without a filter. */
  cards?: Card[];
}
