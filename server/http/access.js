// Checks who is asking. Cloudflare Access signs a small token for every reader who logged in and
// sends
// it with each request. Only a token that is really from our own login page opens the news.
// https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/

/**
 * @typedef {{ teamDomain?: string, audience?: string, loadKeys?: (url: string) => Promise<any>,
 *   now?: () => number }} AccessOptions
 */

const TOKEN_HEADER = 'cf-access-jwt-assertion';
/**
 * Cloudflare changes its keys every few weeks. Between two looks at them there is at least this
 * time.
 */
const KEY_PAUSE_MS = 60_000;

/** @param {string} part Base64 without padding, as it stands in a token. */
const bytes = (part) =>
  Uint8Array.from(atob(part.replaceAll('-', '+').replaceAll('_', '/')), (letter) =>
    letter.charCodeAt(0),
  );
/** @param {string} part */
const json = (part) => JSON.parse(new TextDecoder().decode(bytes(part)));

/** @param {string} url */
async function loadPublicKeys(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('The public keys are not available');
  return response.json();
}

/**
 * Cloudflare's address of our login page. A test on this computer uses 127.0.0.1.
 * @param {unknown} value
 */
function readTeamDomain(value) {
  const domain = typeof value === 'string' ? value.trim().replace(/\/+$/, '') : '';
  const real = /^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/;
  return real.test(domain) || /^http:\/\/127\.0\.0\.1:\d+$/.test(domain) ? domain : null;
}

/**
 * Returns a function that says if a request may read the news. Without both settings it always says
 * no.
 * @param {AccessOptions} options
 */
export function createAccessCheck({
  teamDomain,
  audience,
  loadKeys = loadPublicKeys,
  now = Date.now,
}) {
  const domain = readTeamDomain(teamDomain);
  const expected = typeof audience === 'string' ? audience.trim() : '';
  if (!domain || !expected) return async () => false;

  /** @type {Map<string, CryptoKey>} */
  let keys = new Map();
  let lastLook = -Infinity;
  /** @param {string} id */
  async function keyFor(id) {
    if (!keys.has(id) && now() - lastLook >= KEY_PAUSE_MS) {
      lastLook = now();
      const { keys: list } = await loadKeys(`${domain}/cdn-cgi/access/certs`);
      const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
      const entries = list.map(async (/** @type {any} */ key) => [
        key.kid,
        await crypto.subtle.importKey('jwk', key, algorithm, false, ['verify']),
      ]);
      keys = new Map(await Promise.all(entries));
    }
    return keys.get(id);
  }

  /** @param {string | null} token */
  async function valid(token) {
    const parts = token?.split('.') ?? [];
    if (!token || token.length > 8192 || parts.length !== 3) return false;
    const [head, body, signature] = parts;
    const { alg, kid } = json(head);
    if (alg !== 'RS256' || typeof kid !== 'string') return false;
    const key = await keyFor(kid);
    if (!key) return false;
    const signed = new TextEncoder().encode(`${head}.${body}`);
    if (!(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, bytes(signature), signed)))
      return false;

    // The signature is right. The token must also be for this website, and for now.
    const { iss, aud, exp, nbf } = json(body);
    const seconds = now() / 1000;
    return (
      iss === domain &&
      [aud].flat().includes(expected) &&
      typeof exp === 'number' &&
      exp > seconds &&
      // The clocks of two computers may differ a little.
      (nbf === undefined || (typeof nbf === 'number' && nbf <= seconds + 30))
    );
  }

  /** @param {Headers} headers */
  return async (headers) => {
    try {
      return await valid(headers.get(TOKEN_HEADER));
    } catch {
      // A token that cannot be read, or keys that did not arrive: the door stays closed.
      return false;
    }
  };
}
