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
export interface Edition {
  id: number;
  date: string;
  slot: string;
  sent_at?: string;
  /** The main story, only in the list of the editions. */
  headline_en?: string | null;
  headline_ur?: string | null;
  story_count?: number;
}
export interface Home {
  editions: Edition[];
  edition: Edition | null;
  /** The number of stories on each section page. */
  totals?: Record<string, number>;
  stories: Story[];
}

export interface Headline {
  id: number;
  title: string;
  source: string;
  url: string;
  region: string;
  language: string;
  summary: string | null;
  label: string | null;
}
export interface StoryPage {
  stories: Story[];
  countries?: string[];
  total: number;
  new_total?: number;
}
export interface HeadlinePage {
  headlines: Headline[];
  total: number;
}
export interface EditionDetail extends Edition {
  stories: Story[];
}
