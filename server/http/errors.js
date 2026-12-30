/** An error whose message may be shown to the client. */
export class HttpError extends Error {
  /** @param {number} status @param {string} message */
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const DB_ERROR_KINDS = /** @type {Record<string, string>} */ ({
  '42703': 'column does not exist',
  '42P01': 'table or view does not exist',
  '42601': 'invalid SQL syntax',
  '25006': 'read-only transaction cannot write',
  '28P01': 'database authentication failed',
  '28000': 'database authorisation failed',
  '3D000': 'database does not exist',
  '57P01': 'database shut down',
  '57P02': 'database crashed',
  '57P03': 'database is starting up',
  '53300': 'too many database connections',
  '57014': 'query timed out or was cancelled',
  '08000': 'database connection failed',
  '08001': 'could not connect to database',
  '08003': 'database connection closed',
  '08006': 'database connection lost',
  '22P02': 'invalid input syntax',
  ECONNREFUSED: 'database connection refused',
  ETIMEDOUT: 'database connection timed out',
  ENOTFOUND: 'database host could not be reached',
  EAI_AGAIN: 'database host lookup failed',
  ECONNRESET: 'database connection reset',
  EPIPE: 'database connection closed unexpectedly',
  DEPTH_ZERO_SELF_SIGNED_CERT: 'database TLS certificate check failed',
  UNABLE_TO_VERIFY_LEAF_SIGNATURE: 'database TLS certificate check failed',
});

/**
 * Returns only the safe kind of a database error for server logs — never addresses, passwords or article text.
 * @param {unknown} error
 */
export function describeDatabaseError(error) {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
  if (code && Object.hasOwn(DB_ERROR_KINDS, code)) return DB_ERROR_KINDS[code];
  if (/^ERR_TLS_/.test(code)) return 'database TLS check failed';
  if (/^[0-9A-Z_]{2,20}$/.test(code)) return `database error (${code})`;
  return 'database error';
}
