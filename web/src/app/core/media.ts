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

export function excerpt(text: string, lang: string) {
  const sentences = new Intl.Segmenter(lang, { granularity: 'sentence' }).segment(text);
  let result = '',
    count = 0;
  for (const part of sentences) {
    result += part.segment;
    if (++count === 2) break;
  }
  return result.trim();
}
