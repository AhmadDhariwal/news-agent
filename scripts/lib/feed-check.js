import { parseFeedDate } from '../../src/normalize.js';

export const USER_AGENT = 'news-agent/1.0 (personal RSS reader)';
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

/** @param {string} url */
async function download(url) {
  const response = await fetch(url, {
    headers: { 'user-agent': USER_AGENT, accept: 'application/rss+xml, application/xml, text/xml, */*' },
    signal: AbortSignal.timeout(20000),
  });
  return { status: response.status, text: await response.text() };
}

/**
 * Checks one source: robots rules, valid feed, and an item from the last 48 hours.
 * @param {{ feed_url: string, ai_mode: string }} source
 * @param {number} nowMs
 * @returns {Promise<{ ok: boolean, detail: string }>}
 */
export async function checkSource(source, nowMs) {
  try {
    const url = new URL(source.feed_url);
    const robots = await download(`${url.origin}/robots.txt`);
    if (robots.status >= 500) return { ok: false, detail: `robots.txt returned ${robots.status}` };
    const groups = robots.status === 200 ? parseRobots(robots.text) : [];
    const path = url.pathname + url.search;
    if (!isAllowed(groups, 'news-agent', path)) return { ok: false, detail: 'robots.txt does not allow this feed' };
    if (source.ai_mode === 'full' && !isAllowed(groups, AI_TRAINING_AGENT, path)) {
      return { ok: false, detail: 'robots.txt blocks AI training: ai_mode must be headline_only' };
    }

    const feed = await download(source.feed_url);
    if (feed.status !== 200) return { ok: false, detail: `feed returned ${feed.status}` };
    const items = feed.text.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/g) ?? [];
    if (items.length === 0) return { ok: false, detail: 'no news items found' };
    const ages = items
      .map((item) => /<(?:pubDate|dc:date|published|updated)[^>]*>\s*(?:<!\[CDATA\[)?([^<\]]+)/.exec(item)?.[1])
      .filter((date) => date !== undefined)
      .map((date) => (nowMs - parseFeedDate(date, nowMs)) / 3600000);
    if (ages.length === 0) return { ok: false, detail: 'items have no dates' };
    const newest = Math.min(...ages);
    return { ok: newest <= 48, detail: `${items.length} items, newest ${newest.toFixed(1)} hours old` };
  } catch (error) {
    const { cause, message } = /** @type {Error & { cause?: { code?: string } }} */ (error);
    return { ok: false, detail: `no connection (${cause?.code ?? message})` };
  }
}
