import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const SECRET_NAMES = [
  'DATABASE_URL',
  'GEMINI_API_KEY',
  'GMAIL_USER',
  'GMAIL_APP_PASSWORD',
  'MAIL_TO',
];

/** @param {string} name File name in the project root. @returns {Record<string, string>} */
export function readEnvFile(name) {
  const file = `${ROOT}${name}`;
  return existsSync(file)
    ? /** @type {Record<string, string>} */ (parseEnv(readFileSync(file, 'utf8')))
    : {};
}

/** @param {Record<string, string | undefined>} env @param {string[]} names */
export function requireVariables(env, names) {
  const missing = names.filter((name) => !env[name]?.trim());
  if (missing.length > 0) throw new Error(`Missing environment variables: ${missing.join(', ')}`);
}

/** The local database, as seen from Windows. */
export function localDatabaseUrl() {
  const { LOCAL_DB_PASSWORD } = readEnvFile('.env.local');
  if (!LOCAL_DB_PASSWORD) throw new Error('Local settings are missing. Run: npm run setup');
  return `postgresql://news:${LOCAL_DB_PASSWORD}@127.0.0.1:5433/news`;
}

/** A Neon database has two host names, with and without "-pooler". @param {string} url */
const databaseHost = (url) =>
  new URL(url.trim()).hostname
    .toLowerCase()
    .replace(/\.$/, '')
    .replace(/^([^.]+)-pooler(?=\.|$)/, '$1');

/**
 * The separate database for npm run cloud-test. It must never be the live one.
 * @param {Record<string, string | undefined>} env
 */
export function cloudTestDatabaseUrl(env) {
  requireVariables(env, ['DATABASE_URL']);
  const url = env.CLOUD_TEST_DATABASE_URL?.trim();
  if (!url)
    throw new Error(
      'CLOUD_TEST_DATABASE_URL is missing. Create a separate Neon branch and put its address in .env. Nothing was run.',
    );
  let same;
  try {
    same = databaseHost(url) === databaseHost(/** @type {string} */ (env.DATABASE_URL));
  } catch {
    throw new Error(
      'CLOUD_TEST_DATABASE_URL or DATABASE_URL is not a valid address. Nothing was run.',
    );
  }
  if (same)
    throw new Error(
      'CLOUD_TEST_DATABASE_URL points to the same host as DATABASE_URL, the live database. ' +
        'Use a separate Neon branch. Nothing was run.',
    );
  return url;
}

/**
 * Removes secret values from text before it is printed.
 * @param {string} text
 * @param {Record<string, string | undefined>} env
 */
export function redact(text, env) {
  const values = SECRET_NAMES.map((name) => env[name]).filter(
    (value) => value !== undefined && value !== '',
  );
  for (const url of [env.DATABASE_URL, env.CLOUD_TEST_DATABASE_URL]) {
    if (!url || !URL.canParse(url)) continue;
    const { password, hostname } = new URL(url);
    values.push(url, password, decodeURIComponent(password), hostname);
  }
  if (env.GMAIL_APP_PASSWORD) values.push(env.GMAIL_APP_PASSWORD.replace(/\s/g, ''));
  return values
    .filter((value) => value)
    .sort((a, b) => b.length - a.length)
    .reduce((result, value) => result.replaceAll(value, '[hidden]'), text);
}
