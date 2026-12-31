import { HttpError } from './errors.js';

/**
 * Reads a whole number of 1 or more.
 * @param {unknown} value @param {string} name @param {number} max
 */
function wholeNumber(value, name, max) {
  if (typeof value !== 'string' || !/^[1-9]\d{0,9}$/.test(value) || Number(value) > max)
    throw new HttpError(400, `${name} must be a whole number from 1 to ${max}`);
  return Number(value);
}

/** @param {unknown} value */
export const readId = (value) => wholeNumber(value, 'id', 2147483647);

/** @param {unknown} value */
export const readPage = (value) => (value === undefined ? 1 : wholeNumber(value, 'page', 10000));

/**
 * Reads optional text.
 * @param {unknown} value @param {string} name @param {number} maxLength
 */
export function readText(value, name, maxLength) {
  if (value === undefined) return null;
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text || text.length > maxLength || text.includes('\0'))
    throw new HttpError(400, `${name} must be text of 1 to ${maxLength} characters`);
  return text;
}

/** Refuses an address with an unknown filter. @param {any} query @param {string[]} allowed */
export function keys(query, allowed) {
  if (Object.keys(query).some((k) => !allowed.includes(k)))
    throw new HttpError(400, 'Unknown filter');
}

/** Reads an optional date such as 2026-12-30. @param {unknown} value */
export function readDate(value) {
  if (value === undefined) return null;
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value.startsWith('0000') ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  )
    throw new HttpError(400, 'Invalid date');
  return value;
}

/**
 * Reads an optional moment such as 2026-12-30T05:20:00.000Z.
 * @param {unknown} value
 * @param {string} name
 */
export function readTime(value, name) {
  if (value === undefined) return null;
  if (
    typeof value !== 'string' ||
    !/^20\d{2}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 19) !== value.slice(0, 19)
  )
    throw new HttpError(400, `${name} must be a time such as 2026-12-30T05:20:00Z`);
  return value;
}
