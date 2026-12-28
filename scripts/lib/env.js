import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const SECRET_NAMES = ['DATABASE_URL', 'GEMINI_API_KEY', 'GMAIL_USER', 'GMAIL_APP_PASSWORD', 'MAIL_TO'];

/** @param {string} name File name in the project root. @returns {Record<string, string>} */
export function readEnvFile(name) {
  const file = `${ROOT}${name}`;
  return existsSync(file) ? /** @type {Record<string, string>} */ (parseEnv(readFileSync(file, 'utf8'))) : {};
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

/**
 * Removes secret values from text before it is printed.
 * @param {string} text
 * @param {Record<string, string | undefined>} env
 */
export function redact(text, env) {
  const values = SECRET_NAMES.map((name) => env[name]).filter((value) => value !== undefined && value !== '');
  if (env.DATABASE_URL) {
    const { password, hostname } = new URL(env.DATABASE_URL);
    values.push(password, decodeURIComponent(password), hostname);
  }
  if (env.GMAIL_APP_PASSWORD) values.push(env.GMAIL_APP_PASSWORD.replace(/\s/g, ''));
  return values
    .filter((value) => value)
    .sort((a, b) => b.length - a.length)
    .reduce((result, value) => result.replaceAll(value, '[hidden]'), text);
}
