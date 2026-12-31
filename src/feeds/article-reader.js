// Reads more text for stories that are being written: first from the feed, then from the article
// page if that is allowed.
// Nothing here is saved. The text goes to the AI request and is then forgotten.
import { agencyOf } from './agency.js';
import { extractArticle, pageBarrier } from './article-text.js';
import { feedTexts } from './feed.js';
import { canonicalizeUrl, truncate } from '../text/normalize.js';
import { isAllowed, parseRobots } from './robots.js';

const USER_AGENT = 'news-agent/1.0 (personal RSS reader)';
const TIMEOUT_MS = 15000;
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_REDIRECTS = 4;
const STOP_STATUSES = [401, 403, 407, 429, 451];

/**
 * @param {string} address
 * @returns {boolean} False for private, local, reserved and unreadable addresses.
 */
export function isPublicAddress(address) {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)?.[1] ?? address;
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(mapped);
  const parts = match ? match.slice(1).map(Number) : undefined;
  if (parts) {
    const [a, b, c] = parts;
    if (parts.some((part) => part > 255)) return false;
    if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
    if (
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31)
    )
      return false;
    if (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)))) return false;
    if (
      (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
      (a === 203 && b === 0 && c === 113)
    )
      return false;
    return true;
  }
  // Only the global range 2000::/3 is public. Two ranges inside it lead to other networks or are
  // examples.
  return (
    /^[23][0-9a-f]{3}:/i.test(address) && !/^(?:2002:|2001:0?db8:|2001:0{0,4}:)/i.test(address)
  );
}

/**
 * True for a web address on the publisher's own domain.
 * @param {string} value
 * @param {string} site Such as "aaj.tv".
 */
export function isOwnAddress(value, site) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return (
      Boolean(site) &&
      ['http:', 'https:'].includes(url.protocol) &&
      url.port === '' &&
      !url.username &&
      !url.password &&
      (host === site || host.endsWith(`.${site}`))
    );
  } catch {
    return false;
  }
}

/**
 * Makes the download function. The modules are given from outside, because n8n loads them with
 * require().
 * @param {{ http: any, https: any, dns: any, isAllowedAddress?: (address: string) => boolean,
 *   isAllowedUrl?: typeof isOwnAddress, timeoutMs?: number, maxBytes?: number }} modules
 */
export function createDownload({
  http,
  https,
  dns,
  isAllowedAddress = isPublicAddress,
  isAllowedUrl = isOwnAddress,
  timeoutMs = TIMEOUT_MS,
  maxBytes = MAX_BYTES,
}) {
  // The connection uses exactly the address that was checked here.
  const lookup = (
    /** @type {string} */ host,
    /** @type {any} */ options,
    /** @type {any} */ callback,
  ) => {
    dns.lookup(
      host,
      { ...options, all: true },
      (/** @type {any} */ error, /** @type {any[]} */ found) => {
        if (error) callback(error);
        else if (found.length === 0 || found.some(({ address }) => !isAllowedAddress(address)))
          callback(new Error('private network address'));
        else if (options.all) callback(null, found);
        else callback(null, found[0].address, found[0].family);
      },
    );
  };

  /**
   * @param {string} url
   * @param {string} site
   * @param {number} [redirects]
   * @returns {Promise<{ status: number, url: string, text: string }>}
   */
  return function download(url, site, redirects = MAX_REDIRECTS) {
    return new Promise((resolve, reject) => {
      if (!isAllowedUrl(url, site)) {
        reject(new Error('address outside the publisher'));
        return;
      }
      const client = url.startsWith('https:') ? https : http;
      const stop = (/** @type {string} */ reason) => {
        clearTimeout(timer);
        reject(new Error(reason));
        request.destroy();
      };
      const request = client.get(
        url,
        {
          agent: false,
          lookup,
          headers: {
            'User-Agent': USER_AGENT,
            Accept: 'text/html, application/rss+xml, application/xml, text/plain',
            'Accept-Encoding': 'identity',
          },
        },
        (/** @type {any} */ response) => {
          const status = response.statusCode ?? 0;
          if (status >= 300 && status < 400 && response.headers.location) {
            response.resume();
            clearTimeout(timer);
            if (redirects <= 0) reject(new Error('too many redirects'));
            else {
              let next = '';
              try {
                next = new URL(response.headers.location, url).href;
              } catch {
                /* stays empty and is refused */
              }
              resolve(download(next, site, redirects - 1));
            }
            return;
          }
          /** @type {any[]} */
          const chunks = [];
          let size = 0;
          response.on('data', (/** @type {any} */ chunk) => {
            size += chunk.length;
            if (size > maxBytes) stop('larger than the size limit');
            else chunks.push(chunk);
          });
          response.on('error', reject);
          response.on('end', () => {
            clearTimeout(timer);
            resolve({ status, url, text: Buffer.concat(chunks).toString('utf8') });
          });
        },
      );
      // The limit covers the whole download, not only the silence between two packets.
      const timer = setTimeout(() => stop('timeout'), timeoutMs);
      request.on('error', (/** @type {any} */ error) => {
        clearTimeout(timer);
        reject(error);
      });
    });
  };
}

/**
 * @typedef {{ article_id: number, url: string, site: string | null, feed_url: string,
 *   ai_mode: string, fetch_article: boolean, is_selected: boolean, snippet: string,
 *   agency: string | null }} Job
 * @typedef {{ article_id: number, text: string, text_source: 'feed_summary' | 'feed_full' | 'page',
 *   agency: string | null, note: string | null }} Reading
 */

/**
 * Reads all jobs. Publishers are read at the same time, but each one gets only one request at a
 * time.
 * It never fails: the feed summary that is already known is used whenever something is not allowed
 * or does not work.
 * @param {Job[]} jobs
 * @param {{ download: ReturnType<typeof createDownload>, deadlineMs: number, pauseMs?: number,
 *   minChars?: number, maxChars?: number, now?: () => number,
 *   sleep?: (ms: number) => Promise<void> }} options
 * @returns {Promise<Reading[]>}
 */
export async function readArticles(
  jobs,
  {
    download,
    deadlineMs,
    pauseMs = 1500,
    minChars = 1200,
    maxChars = 6000,
    now = Date.now,
    sleep = (ms) =>
      new Promise((resolve) => {
        setTimeout(resolve, ms);
      }),
  },
) {
  /** @type {Map<string, Job[]>} */
  const bySite = new Map();
  for (const job of jobs) {
    const key = job.site ?? '';
    bySite.set(key, [...(bySite.get(key) ?? []), job]);
  }

  const readings = await Promise.all(
    [...bySite].map(async ([site, own]) => {
      /** @type {string | null} Set when no more requests may go to this publisher. */
      let stopped = site ? null : 'no publisher address is configured';
      let requests = 0;

      /**
       * One polite request with one retry. Returns null and may stop the publisher when it does not
       * work.
       * @param {string} url
       */
      const get = async (url) => {
        for (let attempt = 1; attempt <= 2; attempt += 1) {
          if (stopped) return null;
          if (requests > 0) await sleep(pauseMs);
          // A request that would end after the deadline is not started.
          if (now() + TIMEOUT_MS / 2 > deadlineMs) {
            stopped = 'no time left';
            return null;
          }
          requests += 1;
          try {
            const response = await download(url, site);
            if (STOP_STATUSES.includes(response.status)) {
              stopped = `HTTP ${response.status}`;
              return null;
            }
            if (response.status < 500) return response;
          } catch (error) {
            const message = /** @type {Error} */ (error).message;
            if (/outside the publisher|private network|size limit|redirects/.test(message))
              return { status: 0, url, text: '', refused: message };
          }
        }
        return null;
      };

      /** @type {Map<string, ReturnType<typeof parseRobots>>} */
      const rulesByOrigin = new Map();
      /**
       * Checks robots.txt of the exact host. AI crawlers that are kept out mean that the text is
       * not for us either.
       * @param {string} address
       */
      const mayRead = async (address) => {
        const url = new URL(address);
        if (!rulesByOrigin.has(url.origin)) {
          const response = await get(`${url.origin}/robots.txt`);
          if (!response || 'refused' in response) {
            stopped ??= 'robots.txt could not be read';
            return false;
          }
          rulesByOrigin.set(url.origin, response.status === 200 ? parseRobots(response.text) : []);
        }
        const rules = rulesByOrigin.get(url.origin) ?? [];
        const path = url.pathname + url.search;
        return isAllowed(rules, 'news-agent', path) && isAllowed(rules, 'google-extended', path);
      };

      /** @type {Map<string, ReturnType<typeof feedTexts>>} */
      const feeds = new Map();
      const results = [];
      for (const job of own) {
        /** @type {Reading} */
        const reading = {
          article_id: job.article_id,
          text: job.snippet,
          text_source: 'feed_summary',
          agency: job.agency,
          note: null,
        };
        results.push(reading);
        if (job.ai_mode !== 'full') {
          reading.note = 'not allowed for this source';
          continue;
        }
        if (job.agency) {
          reading.note = `credited to ${job.agency}`;
          continue;
        }

        if (!stopped && isOwnAddress(job.feed_url, site) && !feeds.has(job.feed_url)) {
          const response = (await mayRead(job.feed_url)) ? await get(job.feed_url) : null;
          feeds.set(job.feed_url, response?.status === 200 ? feedTexts(response.text) : new Map());
        }
        const inFeed = feeds.get(job.feed_url)?.get(canonicalizeUrl(job.url) ?? '');
        if (inFeed) {
          reading.agency = agencyOf(inFeed);
          if (reading.agency) {
            reading.note = `credited to ${reading.agency}`;
            continue;
          }
          if (inFeed.text.length > job.snippet.length)
            Object.assign(reading, {
              text: truncate(inFeed.text, maxChars),
              text_source: 'feed_full',
            });
        }
        if (reading.text.length >= minChars || !job.is_selected || !job.fetch_article) continue;

        if (stopped) {
          reading.note = stopped;
          continue;
        }
        if (!isOwnAddress(job.url, site)) {
          reading.note = 'address outside the publisher';
          continue;
        }
        if (!(await mayRead(job.url))) {
          reading.note = stopped ?? 'robots.txt does not allow this page';
          continue;
        }
        const page = await get(job.url);
        if (!page || page.status !== 200) {
          reading.note =
            stopped ??
            /** @type {any} */ (page)?.refused ??
            (page ? `HTTP ${page.status}` : 'no answer');
          continue;
        }
        const barrier = pageBarrier(page.text);
        if (barrier) {
          stopped = barrier;
          reading.note = barrier;
          continue;
        }
        const article = extractArticle(page.text);
        if (!article) {
          reading.note = 'no article text found';
          continue;
        }
        const agency = agencyOf(article);
        // The credit was not in the feed. The text of the page is thrown away, also a longer one
        // from the feed.
        if (agency)
          Object.assign(reading, {
            text: job.snippet,
            text_source: 'feed_summary',
            agency,
            note: `credited to ${agency}`,
          });
        else if (article.text.length > reading.text.length)
          Object.assign(reading, { text: truncate(article.text, maxChars), text_source: 'page' });
      }
      return results;
    }),
  );
  return readings.flat();
}
