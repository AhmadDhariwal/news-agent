/** A headline of a publisher whose text may not go to AI, such as BBC or DW, shown as a card. */
export interface Card {
  id: number;
  title: string;
  url: string;
  /** The name of the feed, such as "BBC Urdu". */
  source: string;
  /** The short name of the publisher, such as "BBC". */
  mark: string;
  language: string;
  published_at: string;
  /** The publisher's own summary, unchanged, only where its terms allow it. */
  summary: string | null;
}
