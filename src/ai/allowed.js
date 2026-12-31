// Which articles may be sent to Gemini, and shared JSON answer parsing.

// The last gate before every AI request. Only sources marked "full" pass.
export function onlyAiAllowed(articles) {
  return articles.filter((article) => article.ai_mode === 'full');
}

export function parseList(text, list) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('The answer is not valid JSON');
  }
  if (!Array.isArray(data?.[list])) throw new Error(`The answer has no ${list} list`);
  return data[list];
}
