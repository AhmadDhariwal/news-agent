import { Story } from './story.model';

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

export interface EditionDetail extends Edition {
  stories: Story[];
}
