// Builds the HTML and plain-text email. Every outside value is escaped here.
import { isRedundantWhyItMatters } from './ai-schema.js';
import { truncate } from './normalize.js';

const MAX_HTML_BYTES = 100 * 1024;
const MAX_HEADLINE_SUMMARY = 300;
const SERIF = "font-family:Georgia,'Times New Roman',serif;";
const SANS = 'font-family:Arial,sans-serif;';
const URDU = "font-family:'Noto Nastaliq Urdu','Jameel Noori Nastaleeq','Urdu Typesetting',Tahoma,sans-serif;";
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * @typedef {{ headline: string, what_happened: string, why_it_matters?: string | null, background?: string | null, conflicting_reports?: string | null }} Content
 * @typedef {{ name: string, title: string, url: string }} Source
 * @typedef {object} Story
 * @property {string} category
 * @property {boolean} is_update
 * @property {string | null} what_changed
 * @property {boolean} is_ai
 * @property {Content | null} en At least one of the two languages is present.
 * @property {Content | null} ur
 * @property {string | null} image_url
 * @property {number} published_ms
 * @property {Source[]} sources
 * @typedef {object} EmailInput
 * @property {string} date Karachi date, YYYY-MM-DD.
 * @property {string} slot
 * @property {boolean} is_test
 * @property {Array<{ id: string, name_en: string, name_ur: string }>} categories In display order.
 * @property {Story[]} stories The first story is the lead.
 * @property {Array<{ source: string, title: string, url: string, language: string, summary?: string | null }>} headlines
 * @property {{ poet: string, title: string | null, body: string, source_url: string } | null} poem
 */

/** @param {unknown} value */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** @param {string} url @param {string} label Already escaped. */
function link(url, label) {
  return /^https?:\/\/[^\s"'<>]+$/i.test(url)
    ? `<a href="${escapeHtml(url)}" style="color:#1a5276;text-decoration:underline;">${label}</a>`
    : label;
}

/** @param {number} ms */
function karachiLabel(ms) {
  const date = new Date(ms + 5 * 3600000);
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()].slice(0, 3)}, ${date.toISOString().slice(11, 16)} PKT`;
}

/** @param {string} date */
function longDate(date) {
  const [year, month, day] = date.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** @param {Story} story */
const headlineOf = (story) => (story.en ?? story.ur)?.headline ?? '';

/** @param {Content | null | undefined} content */
function usefulWhy(content) {
  const why = typeof content?.why_it_matters === 'string' ? content.why_it_matters.trim() : '';
  if (!why || isRedundantWhyItMatters(why, content?.headline, content?.what_happened)) return null;
  return why;
}

const row = (/** @type {string} */ html, padding = '16px 24px') => `<tr><td style="padding:${padding};overflow-wrap:break-word;word-wrap:break-word;">${html}</td></tr>`;
const paragraph = (/** @type {string} */ html) => `<p style="margin:0 0 10px;${SANS}font-size:16px;line-height:25px;color:#222222;">${html}</p>`;
const urduParagraph = (/** @type {string} */ html) => `<p style="margin:0 0 10px;${URDU}font-size:18px;line-height:31px;color:#222222;">${html}</p>`;

/** @param {Story} story @param {boolean} isLead */
function storyHtml(story, isLead) {
  const size = isLead ? 'font-size:27px;line-height:34px;' : 'font-size:20px;line-height:27px;';
  const label = story.is_update
    ? `<span style="${SANS}font-size:12px;font-weight:bold;color:#a93226;">UPDATE</span> ` : '';
  const parts = story.en ? [`<h2 style="margin:0 0 8px;${SERIF}${size}color:#1a1a1a;">${label}${escapeHtml(story.en.headline)}</h2>`] : [];
  if (isLead && story.image_url && /^https?:\/\/[^\s"'<>]+$/i.test(story.image_url)) {
    parts.push(`<img src="${escapeHtml(story.image_url)}" alt="${escapeHtml(headlineOf(story))}" width="552" style="display:block;width:100%;max-width:552px;height:auto;margin:0 0 12px;border:0;">`);
  }
  if (story.is_update && story.what_changed) parts.push(paragraph(`<strong>What changed:</strong> ${escapeHtml(story.what_changed)}`));
  if (story.en?.what_happened) parts.push(paragraph(escapeHtml(story.en.what_happened)));
  const enWhy = usefulWhy(story.en);
  if (enWhy) parts.push(paragraph(`<strong>Why it matters:</strong> ${escapeHtml(enWhy)}`));
  if (story.en?.background) parts.push(paragraph(`<strong>Background:</strong> ${escapeHtml(story.en.background)}`));
  if (story.en?.conflicting_reports) parts.push(paragraph(`<strong>Reports differ:</strong> ${escapeHtml(story.en.conflicting_reports)}`));

  if (story.ur) {
    const urdu = [`<h3 style="margin:0 0 8px;${URDU}font-size:21px;line-height:36px;color:#1a1a1a;">${story.en ? '' : label}${escapeHtml(story.ur.headline)}</h3>`];
    if (story.ur.what_happened) urdu.push(urduParagraph(escapeHtml(story.ur.what_happened)));
    const urWhy = usefulWhy(story.ur);
    if (urWhy) urdu.push(urduParagraph(`<strong>اہمیت:</strong> ${escapeHtml(urWhy)}`));
    if (story.ur.background) urdu.push(urduParagraph(`<strong>پس منظر:</strong> ${escapeHtml(story.ur.background)}`));
    if (story.ur.conflicting_reports) urdu.push(urduParagraph(`<strong>مختلف اطلاعات:</strong> ${escapeHtml(story.ur.conflicting_reports)}`));
    parts.push(`<div dir="rtl" lang="ur" style="direction:rtl;text-align:right;padding:4px 12px 0 0;border-right:3px solid #d5d0c4;">${urdu.join('')}</div>`);
  }

  const sources = story.sources.map((source) => link(source.url, escapeHtml(source.name))).join(' · ');
  const origin = story.is_ai ? '' : ' · Original text, not explained by AI';
  parts.push(`<p style="margin:0;${SANS}font-size:13px;line-height:20px;color:#666666;">${karachiLabel(story.published_ms)} · Sources: ${sources}${origin}</p>`);
  return parts.join('\n');
}

/** @param {string} name @param {string} urduName */
function sectionTitle(name, urduName) {
  return row(`<div style="border-top:2px solid #1a1a1a;padding-top:8px;${SANS}font-size:14px;line-height:28px;font-weight:bold;color:#1a1a1a;">${escapeHtml(name)} <span dir="rtl" lang="ur" style="${URDU}font-weight:normal;">${escapeHtml(urduName)}</span></div>`, '16px 24px 0');
}

/** @param {EmailInput} input */
function htmlRows(input) {
  if (input.stories.length === 0 && input.headlines.length === 0) {
    return [row(paragraph('No major updates since the last edition.') + `<div dir="rtl" lang="ur" style="text-align:right;">${urduParagraph('پچھلے شمارے کے بعد کوئی بڑی خبر نہیں۔')}</div>`)];
  }
  const [lead, ...others] = input.stories;
  const rows = lead ? [row(storyHtml(lead, true))] : [];
  for (const category of input.categories) {
    const stories = others.filter((story) => story.category === category.id);
    if (stories.length > 0) rows.push(sectionTitle(category.name_en, category.name_ur), ...stories.map((story) => row(storyHtml(story, false))));
  }
  if (input.headlines.length > 0) {
    const items = input.headlines.map((item) => {
      const summary = typeof item.summary === 'string' && item.summary.trim() ? truncate(item.summary.trim(), MAX_HEADLINE_SUMMARY) : '';
      const isUrdu = item.language === 'ur';
      const titleMargin = summary ? '0 0 2px' : (isUrdu ? '0 0 6px' : '0 0 8px');
      const direction = isUrdu
        ? ` dir="rtl" lang="ur" style="text-align:right;${URDU}font-size:17px;line-height:30px;margin:${titleMargin};"`
        : ` style="${SANS}font-size:15px;line-height:22px;margin:${titleMargin};"`;
      const summaryLine = summary
        ? (isUrdu
          ? `<p dir="rtl" lang="ur" style="text-align:right;${URDU}font-size:15px;line-height:27px;color:#444444;margin:0 0 8px;">${escapeHtml(summary)}</p>`
          : `<p style="${SANS}font-size:14px;line-height:20px;color:#444444;margin:0 0 10px;">${escapeHtml(summary)}</p>`)
        : '';
      return `<p${direction}>${link(item.url, escapeHtml(item.title))} <span style="color:#666666;font-size:13px;">${escapeHtml(item.source)}</span></p>${summaryLine}`;
    });
    rows.push(sectionTitle('More headlines', 'مزید سرخیاں'), row(items.join('\n')));
  }
  return rows;
}

/** @param {NonNullable<EmailInput['poem']>} poem */
function poemRow(poem) {
  const lines = poem.body.split('\n').map(escapeHtml).join('<br>');
  return row(`<div dir="rtl" lang="ur" style="text-align:center;padding:16px;background-color:#f7f4ec;${URDU}font-size:20px;line-height:36px;color:#222222;">${lines}<br><span style="font-size:15px;color:#555555;">${link(poem.source_url, escapeHtml(poem.poet))}</span></div>`);
}

/** @param {EmailInput} input */
function textBody(input) {
  const lines = [`THE DAILY BRIEF: ${longDate(input.date)}, ${input.slot} edition`, ''];
  if (input.stories.length === 0 && input.headlines.length === 0) lines.push('No major updates since the last edition.', '');
  for (const story of input.stories) {
    lines.push(`${story.is_update ? 'UPDATE: ' : ''}${headlineOf(story)}`);
    if (story.is_update && story.what_changed) lines.push(`What changed: ${story.what_changed}`);
    if (story.en?.what_happened) lines.push(story.en.what_happened);
    const enWhy = usefulWhy(story.en);
    if (enWhy) lines.push(`Why it matters: ${enWhy}`);
    if (story.en?.background) lines.push(`Background: ${story.en.background}`);
    if (story.en?.conflicting_reports) lines.push(`Reports differ: ${story.en.conflicting_reports}`);
    if (story.ur) {
      const urWhy = usefulWhy(story.ur);
      lines.push('', ...(story.en ? [story.ur.headline] : []), story.ur.what_happened, ...(urWhy ? [`اہمیت: ${urWhy}`] : []));
    }
    if (!story.is_ai) lines.push('(Original text, not explained by AI)');
    lines.push(...story.sources.map((source) => `- ${source.name}: ${source.url}`), '');
  }
  if (input.headlines.length > 0) {
    lines.push('MORE HEADLINES', ...input.headlines.flatMap((item) => {
      const summary = typeof item.summary === 'string' && item.summary.trim() ? truncate(item.summary.trim(), MAX_HEADLINE_SUMMARY) : '';
      return summary ? [`- ${item.title} (${item.source}) ${item.url}`, `  ${summary}`] : [`- ${item.title} (${item.source}) ${item.url}`];
    }), '');
  }
  if (input.poem) lines.push(input.poem.body, `${input.poem.poet}, ${input.poem.source_url}`, '');
  return lines.join('\n');
}

/**
 * Renders one edition. If it is too large, the last headlines and then the last stories
 * are left out, and the numbers that were used are returned.
 * @param {EmailInput} input
 * @param {string} template
 */
export function renderEmail(input, template) {
  let { stories, headlines } = input;
  for (;;) {
    const current = { ...input, stories, headlines };
    const title = (stories[0] && headlineOf(stories[0])) ?? (headlines.length > 0 ? 'More headlines' : 'No major updates');
    const subject = `${input.is_test ? '[TEST] ' : ''}${input.slot} Brief: ${title}`.replace(/[\r\n]+/g, ' ').slice(0, 150);
    const values = {
      subject: escapeHtml(subject),
      preheader: escapeHtml(stories.slice(1, 4).map(headlineOf).join(' · ')),
      edition: `${escapeHtml(input.slot)} edition · ${longDate(input.date)}${input.is_test ? ' · <strong>TEST EMAIL</strong>' : ''}`,
      body: [...htmlRows(current), ...(input.poem ? [poemRow(input.poem)] : [])].join('\n'),
      footer: 'Explanations are written by AI from the headlines and summaries of the linked sources, and can contain mistakes. Open the sources for the full story.',
    };
    const html = template.replace(/\{\{(\w+)\}\}/g, (_, key) => values[/** @type {keyof typeof values} */ (key)]);
    if (Buffer.byteLength(html) <= MAX_HTML_BYTES || (stories.length <= 1 && headlines.length === 0)) {
      return { subject, html, text: textBody(current), storyCount: stories.length, headlineCount: headlines.length };
    }
    if (headlines.length > 0) headlines = headlines.slice(0, -1);
    else stories = stories.slice(0, -1);
  }
}
