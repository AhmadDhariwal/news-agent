import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import { createDownload, readArticles } from '../../src/feeds/article-reader.js';
import { parseFeed } from '../../src/feeds/feed.js';
import { htmlToText, parseFeedDate } from '../../src/text/normalize.js';
import { isAllowed, parseRobots } from '../../src/feeds/robots.js';

export const USER_AGENT = 'news-agent/1.0 (personal RSS reader)';
const ACCEPT = 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*';
const AI_TRAINING_AGENT = 'google-extended';

/**
 * Downloads the way n8n does: HTTP/1.1 and a new connection each time. Some publishers refuse this
 * kind of client but answer Node's own fetch, so a check with fetch would be wrong.
 * @param {string} url
 * @param {number} [redirects]
 * @returns {Promise<{ status: number, text: string }>}
 */
function download(url, redirects = 5) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https:') ? https : http;
    const request = client.get(
      url,
      { agent: false, headers: { 'User-Agent': USER_AGENT, Accept: ACCEPT } },
      (response) => {
        const { statusCode = 0, headers } = response;
        if (statusCode >= 300 && statusCode < 400 && headers.location && redirects > 0) {
          response.resume();
          resolve(download(new URL(headers.location, url).href, redirects - 1));
          return;
        }
        let text = '';
        response.setEncoding('utf8');
        response.on('data', (chunk) => {
          text += chunk;
        });
        response.on('end', () => resolve({ status: statusCode, text }));
        response.on('error', reject);
      },
    );
    request.setTimeout(20000, () => request.destroy(new Error('timeout')));
    request.on('error', reject);
  });
}

/**
 * Returns what the one-time check on Render tests: the disabled candidates, and enabled sources
 * whose pages are read.
 * @template {{ render_check?: boolean, fetch_article?: boolean, ai_mode: string }} T
 * @param {T[]} sources
 */
export function selectRenderCandidates(sources) {
  return sources.filter(
    (source) =>
      (source.render_check === true || source.fetch_article === true) &&
      source.ai_mode !== 'disabled',
  );
}

/**
 * Checks one source: robots rules, valid feed, and an item from the last 48 hours.
 * @param {{ feed_url: string, ai_mode: string }} source
 * @param {number} nowMs
 * @param {{ fetchUrl?: (url: string) => Promise<{ status: number, text: string }> }} [options]
 * @returns {Promise<{ ok: boolean, detail: string, aiAllowed?: boolean, items?: number,
 *   feedText?: string }>}
 */
export async function checkSource(source, nowMs, { fetchUrl = download } = {}) {
  try {
    const url = new URL(source.feed_url);
    const robots = await fetchUrl(`${url.origin}/robots.txt`);
    if (robots.status >= 500) return { ok: false, detail: `robots.txt returned ${robots.status}` };
    const groups = robots.status === 200 ? parseRobots(robots.text) : [];
    const path = url.pathname + url.search;
    if (!isAllowed(groups, 'news-agent', path))
      return { ok: false, detail: 'robots.txt does not allow this feed' };
    const aiAllowed = isAllowed(groups, AI_TRAINING_AGENT, path);
    if (source.ai_mode === 'full' && !aiAllowed) {
      return {
        ok: false,
        detail: 'robots.txt blocks AI training: ai_mode must be headline_only',
        aiAllowed,
      };
    }

    const feed = await fetchUrl(source.feed_url);
    if (feed.status !== 200)
      return { ok: false, detail: `feed returned ${feed.status}`, aiAllowed };
    const items = feed.text.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) ?? [];
    if (items.length === 0) return { ok: false, detail: 'no news items found', aiAllowed };
    const ages = items
      .map(
        (item) =>
          /<(?:pubDate|dc:date|published|updated)[^>]*>\s*(?:<!\[CDATA\[)?([^<\]]+)/i.exec(
            item,
          )?.[1],
      )
      .filter((date) => date !== undefined)
      .map((date) => (nowMs - parseFeedDate(date, nowMs)) / 3600000);
    if (ages.length === 0) return { ok: false, detail: 'items have no dates', aiAllowed };
    const newest = Math.min(...ages);
    const summaryRaw =
      /<(?:description|summary)[^>]*>([\s\S]*?)<\/(?:description|summary)\s*>/i.exec(
        items[0],
      )?.[1] ?? '';
    const summaryLen = htmlToText(summaryRaw).length;
    const aiNote = aiAllowed ? 'Google-Extended ok' : 'Google-Extended blocked';
    return {
      ok: newest <= 48,
      items: items.length,
      feedText: feed.text,
      aiAllowed,
      detail: `${items.length} items, newest ${newest.toFixed(1)}h old, ${aiNote}, summary ${summaryLen} chars`,
    };
  } catch (error) {
    const { code, message } = /** @type {Error & { code?: string }} */ (error);
    return { ok: false, detail: `no connection (${code ?? message})` };
  }
}

/**
 * Reads one real article page with the same rules as the live system. Only the length is reported,
 * never the text.
 * @param {any} source
 * @param {string} feedText
 * @param {ReturnType<typeof createDownload>} downloadPage
 */
async function checkPage(source, feedText, downloadPage) {
  // Agency articles are not opened, so a few articles are tried until one page was read.
  const jobs = parseFeed(feedText)
    .slice(0, 4)
    .map((item, index) => ({
      article_id: index,
      url: item.url,
      site: source.site,
      feed_url: '',
      ai_mode: source.ai_mode,
      fetch_article: true,
      is_selected: true,
      snippet: '',
      agency: null,
    }));
  let note = 'no article in the feed';
  for (const job of jobs) {
    const [reading] = await readArticles([job], {
      download: downloadPage,
      deadlineMs: Date.now() + 60000,
      pauseMs: 1000,
    });
    if (reading.text_source === 'page') return `page ${reading.text.length} chars`;
    note = reading.note ?? 'no text';
    if (!note.startsWith('credited')) break;
  }
  return `page: ${note}`;
}

/**
 * @param {any[]} results From checkSourcesReport. One line per source, for the owner's decision.
 */
export function candidateTable(results) {
  const rows = [
    ['name', 'lang', 'country', 'category', 'feed', 'items', 'page', 'terms', 'suggested mode'],
    ...results.map(({ source, ok, items, detail, page }) => [
      source.name,
      source.language,
      source.country ?? '',
      source.category_hint,
      ok ? 'ok' : `FAIL ${detail}`.slice(0, 48),
      String(items ?? 0),
      page ?? '-',
      source.terms ?? 'see docs/sources.md',
      source.ai_mode +
        (source.ownership ? ` (${source.ownership})` : '') +
        (source.enabled ? ' (already on)' : ''),
    ]),
  ];
  return rows.map((cells) => cells.join(' | '));
}

/**
 * Checks a list of sources and builds human-readable report lines.
 * @param {any[]} sources
 * @param {number} nowMs
 * @param {{ fetchUrl?: (url: string) => Promise<{ status: number, text: string }>,
 *   downloadPage?: ReturnType<typeof createDownload>, withPages?: boolean }} [options]
 */
export async function checkSourcesReport(sources, nowMs, options = {}) {
  const { withPages = false, downloadPage = createDownload({ http, https, dns }) } = options;
  const results = await Promise.all(
    sources.map(async (source) => {
      const { feedText = '', ...result } = await checkSource(source, nowMs, options);
      const page =
        withPages && result.ok && source.fetch_article
          ? await checkPage(source, feedText, downloadPage)
          : null;
      return { source, ...result, page };
    }),
  );
  const lines = results.map(({ source, ok, detail }) => {
    const status = ok ? 'OK  ' : 'FAIL';
    const state = source.enabled ? 'on ' : 'off';
    return `${status} ${state} ${source.ai_mode.padEnd(13)} ${source.id.padEnd(18)} ${detail}`;
  });
  return { results, lines };
}
