import http from 'node:http';
import https from 'node:https';
import { htmlToText, parseFeedDate } from '../../src/normalize.js';

export const USER_AGENT = 'news-agent/1.0 (personal RSS reader)';
const ACCEPT = 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*';
const AI_TRAINING_AGENT = 'google-extended';

/**
 * Reads robots.txt into groups of agents and rules.
 * @param {string} text
 */
export function parseRobots(text) {
  /** @type {Array<{ agents: string[], rules: Array<{ allow: boolean, path: string }> }>} */
  const groups = [];
  let readingAgents = false;
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([\w-]+)\s*:\s*([^#]*)/.exec(line);
    if (!match) continue;
    const key = match[1].toLowerCase();
    const value = match[2].trim();
    if (key === 'user-agent') {
      if (!readingAgents) groups.push({ agents: [], rules: [] });
      groups.at(-1)?.agents.push(value.toLowerCase());
      readingAgents = true;
    } else if (key === 'allow' || key === 'disallow') {
      if (value) groups.at(-1)?.rules.push({ allow: key === 'allow', path: value });
      readingAgents = false;
    }
  }
  return groups;
}

/**
 * The longest matching rule wins, and "allow" wins a tie (RFC 9309).
 * @param {ReturnType<typeof parseRobots>} groups
 * @param {string} agent
 * @param {string} path
 */
export function isAllowed(groups, agent, path) {
  const own = groups.filter((group) => group.agents.includes(agent));
  const used = own.length > 0 ? own : groups.filter((group) => group.agents.includes('*'));
  const matches = used.flatMap((group) => group.rules).filter((rule) => {
    const pattern = rule.path.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\$(?!$)/g, '\\$');
    return new RegExp(`^${pattern}`).test(path);
  });
  matches.sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
  return matches[0]?.allow ?? true;
}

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
    const request = client.get(url, { agent: false, headers: { 'User-Agent': USER_AGENT, Accept: ACCEPT } }, (response) => {
      const { statusCode = 0, headers } = response;
      if (statusCode >= 300 && statusCode < 400 && headers.location && redirects > 0) {
        response.resume();
        resolve(download(new URL(headers.location, url).href, redirects - 1));
        return;
      }
      let text = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { text += chunk; });
      response.on('end', () => resolve({ status: statusCode, text }));
      response.on('error', reject);
    });
    request.setTimeout(20000, () => request.destroy(new Error('timeout')));
    request.on('error', reject);
  });
}

/**
 * Returns the disabled candidate feeds intended for the one-time check on Render.
 * @template {{ render_check?: boolean, ai_mode: string }} T
 * @param {T[]} sources
 */
export function selectRenderCandidates(sources) {
  return sources.filter((source) => source.render_check === true && source.ai_mode !== 'disabled');
}

/**
 * Checks one source: robots rules, valid feed, and an item from the last 48 hours.
 * @param {{ feed_url: string, ai_mode: string }} source
 * @param {number} nowMs
 * @param {{ fetchUrl?: (url: string) => Promise<{ status: number, text: string }> }} [options]
 * @returns {Promise<{ ok: boolean, detail: string, aiAllowed?: boolean }>}
 */
export async function checkSource(source, nowMs, { fetchUrl = download } = {}) {
  try {
    const url = new URL(source.feed_url);
    const robots = await fetchUrl(`${url.origin}/robots.txt`);
    if (robots.status >= 500) return { ok: false, detail: `robots.txt returned ${robots.status}` };
    const groups = robots.status === 200 ? parseRobots(robots.text) : [];
    const path = url.pathname + url.search;
    if (!isAllowed(groups, 'news-agent', path)) return { ok: false, detail: 'robots.txt does not allow this feed' };
    const aiAllowed = isAllowed(groups, AI_TRAINING_AGENT, path);
    if (source.ai_mode === 'full' && !aiAllowed) {
      return { ok: false, detail: 'robots.txt blocks AI training: ai_mode must be headline_only', aiAllowed };
    }

    const feed = await fetchUrl(source.feed_url);
    if (feed.status !== 200) return { ok: false, detail: `feed returned ${feed.status}`, aiAllowed };
    const items = feed.text.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) ?? [];
    if (items.length === 0) return { ok: false, detail: 'no news items found', aiAllowed };
    const ages = items
      .map((item) => /<(?:pubDate|dc:date|published|updated)[^>]*>\s*(?:<!\[CDATA\[)?([^<\]]+)/i.exec(item)?.[1])
      .filter((date) => date !== undefined)
      .map((date) => (nowMs - parseFeedDate(date, nowMs)) / 3600000);
    if (ages.length === 0) return { ok: false, detail: 'items have no dates', aiAllowed };
    const newest = Math.min(...ages);
    const summaryRaw = /<(?:description|summary)[^>]*>([\s\S]*?)<\/(?:description|summary)\s*>/i.exec(items[0])?.[1] ?? '';
    const summaryLen = htmlToText(summaryRaw).length;
    const aiNote = aiAllowed ? 'Google-Extended ok' : 'Google-Extended blocked';
    return {
      ok: newest <= 48,
      aiAllowed,
      detail: `${items.length} items, newest ${newest.toFixed(1)}h old, ${aiNote}, summary ${summaryLen} chars`,
    };
  } catch (error) {
    const { code, message } = /** @type {Error & { code?: string }} */ (error);
    return { ok: false, detail: `no connection (${code ?? message})` };
  }
}

/**
 * Checks a list of sources and builds human-readable report lines.
 * @param {any[]} sources
 * @param {number} nowMs
 * @param {{ fetchUrl?: (url: string) => Promise<{ status: number, text: string }> }} [options]
 */
export async function checkSourcesReport(sources, nowMs, options) {
  const results = await Promise.all(
    sources.map(async (source) => ({ source, ...(await checkSource(source, nowMs, options)) })),
  );
  const lines = results.map(({ source, ok, detail }) =>
    `${ok ? 'OK  ' : 'FAIL'} ${source.enabled ? 'on ' : 'off'} ${source.ai_mode.padEnd(13)} ${source.id.padEnd(18)} ${detail}`);
  return { results, lines };
}
