import { HttpError } from './errors.js';

/**
 * Reads a whole number of 1 or more.
 * @param {unknown} value @param {string} name @param {number} max
 */
function wholeNumber(value, name, max) {
  if (typeof value !== 'string' || !/^[1-9]\d{0,9}$/.test(value) || Number(value) > max) throw new HttpError(400, `${name} must be a whole number from 1 to ${max}`);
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
  if (!text || text.length > maxLength || text.includes('\0')) throw new HttpError(400, `${name} must be text of 1 to ${maxLength} characters`);
  return text;
}
