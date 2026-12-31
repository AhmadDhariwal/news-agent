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

export interface HeadlinePage {
  headlines: Headline[];
  total: number;
}
