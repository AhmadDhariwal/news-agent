import { HttpError } from './errors.js';

// Reads a whole number from 1 up to max.
function wholeNumber(value, name, max) {
  if (typeof value !== 'string' || !/^[1-9]\d{0,9}$/.test(value) || Number(value) > max) {
    throw new HttpError(400, `${name} must be a whole number from 1 to ${max}`);
  }
  return Number(value);
}

// Reads a positive 32-bit PostgreSQL integer ID.
export const readId = (value) => wholeNumber(value, 'id', 2147483647);

// Reads an optional page number (defaults to 1, maximum 10000).
export function readPage(value) {
  if (value === undefined) return 1;
  return wholeNumber(value, 'page', 10000);
}

// Reads optional trimmed text up to maxLength characters, or returns null when absent.
export function readText(value, name, maxLength) {
  if (value === undefined) return null;
  let text = '';
  if (typeof value === 'string') {
    text = value.trim();
  }
  if (!text || text.length > maxLength || text.includes('\0')) {
    throw new HttpError(400, `${name} must be text of 1 to ${maxLength} characters`);
  }
  return text;
}

// Refuses an address with an unknown query parameter.
export function keys(query, allowed) {
  if (Object.keys(query).some((k) => !allowed.includes(k))) {
    throw new HttpError(400, 'Unknown filter');
  }
}

// Reads an optional date such as 2026-12-30.
export function readDate(value) {
  if (value === undefined) return null;
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value.startsWith('0000') ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  ) {
    throw new HttpError(400, 'Invalid date');
  }
  return value;
}

// Reads an optional UTC timestamp such as 2026-12-30T05:20:00.000Z.
export function readTime(value, name) {
  if (value === undefined) return null;
  if (
    typeof value !== 'string' ||
    !/^20\d{2}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 19) !== value.slice(0, 19)
  ) {
    throw new HttpError(400, `${name} must be a time such as 2026-12-30T05:20:00Z`);
  }
  return value;
}
