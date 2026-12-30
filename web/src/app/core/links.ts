// Only safe addresses reach the page.

export function safe(url: string | null) {
  return url && /^https?:\/\//i.test(url) ? url : null;
}

export function pictureUrl(value: string | null) {
  if (!value) return null;
  if (/^\/api\/pictures\/[a-z]+$/.test(value)) return value;
  if (!/^https?:\/\//i.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.username || url.password) return null;
    url.protocol = 'https:';
    return url.href;
  } catch {
    return null;
  }
}
export function videoUrl(id: unknown) {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{11}$/.test(id)
    ? 'https://www.youtube-nocookie.com/embed/' + id
    : null;
}
