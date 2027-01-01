import { createDownload, readArticles } from '../../../src/feeds/article-reader.js';
import { countBy } from '../../../src/editions/edition-plan.js';
import { orderArticles } from '../../../src/editions/texts.js';

// The text lives only in this run. This workflow does not save its executions.
const { settings } = $('Load the stories that need text').first().json.work;
const { stories } = $input.first().json;
// The longest reports are read completely. Of the others only the summary is used, because it often
// names the main event.
const MAX_ARTICLES = 3;
const MAX_SUMMARIES = 5;
const MAX_PAGES = 2;
for (const story of stories) {
  const [own, other] = [
    story.articles.filter((article) => article.ai_mode === 'full'),
    story.articles.filter((article) => article.ai_mode !== 'full'),
  ];
  story.articles = [...orderArticles(own).slice(0, MAX_ARTICLES + MAX_SUMMARIES), ...other];
}
const jobs = stories.flatMap((story) =>
  story.articles
    .filter((article) => article.ai_mode === 'full')
    .slice(0, MAX_ARTICLES)
    .map((article, index) => ({
      article_id: article.id,
      url: article.url,
      site: article.site,
      feed_url: article.feed_url,
      ai_mode: article.ai_mode,
      fetch_article: article.fetch_article,
      is_selected: story.is_selected && index < MAX_PAGES,
      title: article.title,
      snippet: article.snippet,
      agency: article.agency,
    })),
);
let readings = [];
let error = null;
const started = Date.now();
try {
  const download = createDownload({
    http: require('http'),
    https: require('https'),
    dns: require('dns'),
  });
  const deadlineMs = Math.min(
    started + settings.article_max_seconds * 1000,
    Date.parse($('Group and rank').first().json.budget.deadline) - 30000,
  );
  readings = await readArticles(jobs, {
    download,
    deadlineMs,
    minChars: settings.article_min_chars,
    maxChars: settings.article_max_chars,
  });
} catch (problem) {
  error = problem.message.slice(0, 200);
}
const byId = new Map(readings.map((reading) => [reading.article_id, reading]));
for (const article of stories.flatMap((story) => story.articles)) {
  const reading = byId.get(article.id);
  if (reading)
    Object.assign(article, {
      text: reading.text,
      text_source: reading.text_source,
      agency: reading.agency,
    });
}
return [
  {
    json: {
      stories,
      reading: {
        articles: jobs.length,
        by_source: countBy(readings.map((reading) => reading.text_source)),
        notes: countBy(readings.map((reading) => reading.note).filter(Boolean)),
        seconds: Math.round((Date.now() - started) / 1000),
        ...(error ? { error } : {}),
      },
    },
  },
];
