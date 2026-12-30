import { connectReadOnly } from '../../scripts/lib/database.js';
import { localDatabaseUrl, readEnvFile, requireVariables } from '../../scripts/lib/env.js';

/**
 * Opens the database for the server on this computer. Every query runs in a read-only transaction,
 * so the website can never change the news.
 * @param {{ neon: boolean }} options
 */
export function openDatabase({ neon }) {
  if (!neon) return connectReadOnly(localDatabaseUrl());
  const env = readEnvFile('.env');
  requireVariables(env, ['DATABASE_URL']);
  return connectReadOnly(env.DATABASE_URL);
}
