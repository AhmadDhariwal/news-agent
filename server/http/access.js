// Checks who is asking. Cloudflare Access signs a small token for every reader who logged in and
// sends it with each request. Only a token that is really from our own login page opens the news.
// https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/

const TOKEN_HEADER = 'cf-access-jwt-assertion';
// Cloudflare changes its keys every few weeks. Wait at least this long between key fetches.
const KEY_PAUSE_MS = 60_000;

// Decodes base64url without padding, as stored in a JWT token.
const bytes = (part) =>
  Uint8Array.from(atob(part.replaceAll('-', '+').replaceAll('_', '/')), (letter) =>
    letter.charCodeAt(0),
  );
const json = (part) => JSON.parse(new TextDecoder().decode(bytes(part)));

async function loadPublicKeys(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('The public keys are not available');
  return response.json();
}

// Cloudflare's address of our login page. A test on this computer uses 127.0.0.1.
function readTeamDomain(value) {
  if (typeof value !== 'string') return null;
  const domain = value.trim().replace(/\/+$/, '');
  const isCloudflare = /^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(domain);
  const isLocalTest = /^http:\/\/127\.0\.0\.1:\d+$/.test(domain);
  if (isCloudflare || isLocalTest) return domain;
  return null;
}

// Returns a function that checks whether a request may read the news.
// Without both teamDomain and audience, it always returns false.
export function createAccessCheck({
  teamDomain,
  audience,
  loadKeys = loadPublicKeys,
  now = Date.now,
}) {
  const domain = readTeamDomain(teamDomain);
  let expected = '';
  if (typeof audience === 'string') {
    expected = audience.trim();
  }
  if (!domain || !expected) return async () => false;

  let keys = new Map();
  let lastLook = -Infinity;
  async function keyFor(id) {
    if (!keys.has(id) && now() - lastLook >= KEY_PAUSE_MS) {
      lastLook = now();
      const { keys: list } = await loadKeys(`${domain}/cdn-cgi/access/certs`);
      const algorithm = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
      const entries = list.map(async (key) => [
        key.kid,
        await crypto.subtle.importKey('jwk', key, algorithm, false, ['verify']),
      ]);
      keys = new Map(await Promise.all(entries));
    }
    return keys.get(id);
  }

  async function valid(token) {
    const parts = token?.split('.') ?? [];
    if (!token || token.length > 8192 || parts.length !== 3) return false;
    const [head, body, signature] = parts;
    const { alg, kid } = json(head);
    if (alg !== 'RS256' || typeof kid !== 'string') return false;
    const key = await keyFor(kid);
    if (!key) return false;
    const signed = new TextEncoder().encode(`${head}.${body}`);
    const verified = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, bytes(signature), signed);
    if (!verified) return false;

    // The signature is right. The token must also be for this website, and for now.
    const { iss, aud, exp, nbf } = json(body);
    const seconds = now() / 1000;
    if (iss !== domain) return false;
    if (![aud].flat().includes(expected)) return false;
    if (typeof exp !== 'number' || !(exp > seconds)) return false;
    // The clocks of two computers may differ a little.
    if (nbf !== undefined && (typeof nbf !== 'number' || !(nbf <= seconds + 30))) return false;
    return true;
  }

  return async (headers) => {
    try {
      return await valid(headers.get(TOKEN_HEADER));
    } catch {
      // A token that cannot be read, or keys that did not arrive: the door stays closed.
      return false;
    }
  };
}
