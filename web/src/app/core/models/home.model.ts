import { Card } from './card.model';
import { Edition } from './edition.model';
import { Story } from './story.model';

export interface Home {
  editions: Edition[];
  edition: Edition | null;
  /** The number of stories on each section page. */
  totals?: Record<string, number>;
  stories: Story[];
  /** Only for the newest page. */
  cards?: Card[];
}
