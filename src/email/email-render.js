// Builds the HTML and plain-text email. Every outside value is escaped here.
import { isRedundantWhyItMatters } from '../ai/writing-validation.js';
import { truncate } from '../text/normalize.js';
import { WORLD_REGIONS } from '../places/regions.js';

const MAX_HTML_BYTES = 100 * 1024;
const MAX_HEADLINE_SUMMARY = 300;
const LABELS = /** @type {Record<string, string>} */ ({
  state: 'state-controlled',
  government: 'government source',
});
const URDU =
  "font-family:'Noto Nastaliq Urdu','Jameel Noori Nastaleeq','Urdu Typesetting',Tahoma,sans-serif;";
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/**
 * @typedef {{ headline: string, what_happened: string, why_it_matters?: string | null,
 *   background?: string | null, conflicting_reports?: string | null }} Content
 * @typedef {{ name: string, title: string, url: string, label?: string | null }} Source
 * @typedef {object} Story
 * @property {string} category
 * @property {string | null} [country]
 * @property {string | null} [world_region]
 * @property {number} [rank] The least important stories are removed first when the email is too
 *   large.
 * @property {boolean} is_update
 * @property {string | null} what_changed
 * @property {boolean} is_ai
 * @property {Content | null} en At least one of the two languages is present.
 * @property {Content | null} ur
 * @property {string | null} image_url
 * @property {number} published_ms
 * @property {Source[]} sources
 * @property {Source[]} [read_also] Restricted reports about the same event: only the publisher's
 *   title and link.
 * @typedef {object} EmailInput
 * @property {string} date Karachi date, YYYY-MM-DD.
 * @property {string} slot
 * @property {boolean} is_test
 * @property {Array<{ id: string, name_en: string, name_ur: string }>} categories In display order.
 * @property {Story[]} stories The first story is the lead.
 * @property {Array<{ source: string, title: string, url: string, language: string,
 *   summary?: string | null }>} headlines
 * @property {{ poet: string, title: string | null, body: string, source_url: string } | null} poem
 */

/** @param {unknown} value */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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

// The font of normal text is set once per row and inherited, which keeps an email with 30 stories
// small.
const row = (/** @type {string} */ html, padding = '16px 24px') =>
  `<tr><td style="padding:${padding};overflow-wrap:break-word;word-wrap:break-word;font:16px/25px Arial,sans-serif;color:#222222;">${html}</td></tr>`;
const paragraph = (/** @type {string} */ html) => `<p style="margin:0 0 8px;">${html}</p>`;
const small = (/** @type {string} */ html) =>
  `<p style="margin:0 0 4px;font-size:13px;line-height:20px;color:#666666;">${html}</p>`;
const isShownAsUpdate = (/** @type {Story} */ story) =>
  Boolean(story.is_update && story.what_changed);

/** @param {Source} source */
const sourceLink = (source) =>
  link(source.url, escapeHtml(source.name)) +
  (source.label ? ` (${escapeHtml(LABELS[source.label] ?? source.label)})` : '');

/** @param {Story} story @param {boolean} isLead */
function storyHtml(story, isLead) {
  const label = isShownAsUpdate(story)
    ? '<span style="font:bold 12px Arial,sans-serif;color:#a93226;">UPDATE</span> '
    : '';
  const parts = story.en
    ? [
        `<h2 style="margin:0 0 6px;font:bold ${isLead ? '27px/34px' : '20px/27px'} Georgia,serif;color:#1a1a1a;">${label}${escapeHtml(story.en.headline)}</h2>`,
      ]
    : [];
  if (isLead && story.image_url && /^https?:\/\/[^\s"'<>]+$/i.test(story.image_url)) {
    parts.push(
      `<img src="${escapeHtml(story.image_url)}" alt="${escapeHtml(headlineOf(story))}" width="552" style="display:block;width:100%;max-width:552px;height:auto;margin:0 0 12px;border:0;">`,
    );
  }
  if (isShownAsUpdate(story))
    parts.push(paragraph(`<b>What changed:</b> ${escapeHtml(story.what_changed)}`));
  if (story.en?.what_happened) parts.push(paragraph(escapeHtml(story.en.what_happened)));
  const enWhy = usefulWhy(story.en);
  if (enWhy) parts.push(paragraph(`<b>Why it matters:</b> ${escapeHtml(enWhy)}`));
  if (isLead && story.en?.background)
    parts.push(paragraph(`<b>Background:</b> ${escapeHtml(story.en.background)}`));
  if (story.en?.conflicting_reports)
    parts.push(paragraph(`<b>Reports differ:</b> ${escapeHtml(story.en.conflicting_reports)}`));

  if (story.ur) {
    const urdu = [
      `<h3 style="margin:0 0 4px;font-size:20px;line-height:34px;color:#1a1a1a;">${story.en ? '' : label}${escapeHtml(story.ur.headline)}</h3>`,
    ];
    if (story.ur.what_happened) urdu.push(paragraph(escapeHtml(story.ur.what_happened)));
    const urWhy = usefulWhy(story.ur);
    if (urWhy) urdu.push(paragraph(`<b>اہمیت:</b> ${escapeHtml(urWhy)}`));
    if (isLead && story.ur.background)
      urdu.push(paragraph(`<b>پس منظر:</b> ${escapeHtml(story.ur.background)}`));
    if (story.ur.conflicting_reports)
      urdu.push(paragraph(`<b>مختلف اطلاعات:</b> ${escapeHtml(story.ur.conflicting_reports)}`));
    parts.push(
      `<div dir="rtl" lang="ur" style="text-align:right;padding-right:12px;border-right:3px solid #d5d0c4;${URDU}font-size:18px;line-height:31px;">${urdu.join('')}</div>`,
    );
  }

  const country =
    story.category === 'world' && story.country ? `<b>${escapeHtml(story.country)}</b> · ` : '';
  const origin = story.is_ai ? '' : ' · Original text, not explained by AI';
  parts.push(
    small(
      `${country}${karachiLabel(story.published_ms)} · Sources: ${story.sources.map(sourceLink).join(' · ')}${origin}`,
    ),
  );
  if (story.read_also?.length)
    parts.push(small(`Read also: ${story.read_also.map(sourceLink).join(' · ')}`));
  return parts.join('\n');
}

/** @param {string} name @param {string} urduName */
function sectionTitle(name, urduName) {
  return row(
    `<div style="border-top:2px solid #1a1a1a;padding-top:8px;font-size:16px;line-height:28px;font-weight:bold;color:#1a1a1a;">${escapeHtml(name)} <span dir="rtl" lang="ur" style="${URDU}font-weight:normal;">${escapeHtml(urduName)}</span></div>`,
    '16px 24px 0',
  );
}

/**
 * The sections in the order of the email. World is divided by region.
 * @param {EmailInput} input
 * @returns {Array<{ category: EmailInput['categories'][number], stories: Story[],
 *   parts: Array<{ region: typeof WORLD_REGIONS[number] | null, stories: Story[] }> }>}
 */
function sectionsOf(input) {
  const others = input.stories.slice(1);
  return input.categories
    .map((category) => {
      const stories = others.filter((story) => story.category === category.id);
      if (category.id !== 'world') return { category, stories, parts: [{ region: null, stories }] };
      const regions = [...new Set(stories.map((story) => story.world_region ?? 'other'))];
      return {
        category,
        stories,
        parts: regions.map((id) => ({
          region: WORLD_REGIONS.find((region) => region.id === id) ?? null,
          stories: stories.filter((story) => (story.world_region ?? 'other') === id),
        })),
      };
    })
    .filter(({ stories }) => stories.length > 0);
}

/**
 * The short list at the start: every section with its number of stories and its first headline.
 * @param {EmailInput} input
 */
function overviewLines(input) {
  return sectionsOf(input).map(({ category, stories }) => ({
    name: category.name_en,
    count: stories.length,
    headline: truncate(headlineOf(stories[0]), 90),
  }));
}

/** @param {EmailInput} input */
function htmlRows(input) {
  if (input.stories.length === 0 && input.headlines.length === 0) {
    return [
      row(
        paragraph('No major updates since the last edition.') +
          `<div dir="rtl" lang="ur" style="text-align:right;${URDU}font-size:18px;line-height:31px;">${paragraph('پچھلے شمارے کے بعد کوئی بڑی خبر نہیں۔')}</div>`,
      ),
    ];
  }
  const rows = [];
  const overview = overviewLines(input);
  if (overview.length > 0) {
    rows.push(
      row(
        `<div style="background-color:#f7f4ec;padding:10px 14px;font-size:14px;line-height:22px;"><b>In this edition</b><br>${overview.map(({ name, count, headline }) => `<b>${escapeHtml(name)}</b> (${count}): ${escapeHtml(headline)}`).join('<br>')}</div>`,
        '16px 24px 0',
      ),
    );
  }
  if (input.stories[0]) rows.push(row(storyHtml(input.stories[0], true)));
  for (const { category, parts } of sectionsOf(input)) {
    rows.push(sectionTitle(category.name_en, category.name_ur));
    for (const { region, stories } of parts) {
      if (region)
        rows.push(
          row(
            `<div style="font-size:14px;font-weight:bold;color:#7a5c1e;">${escapeHtml(region.name_en)} · <span dir="rtl" lang="ur" style="${URDU}font-weight:normal;">${region.name_ur}</span></div>`,
            '10px 24px 0',
          ),
        );
      rows.push(...stories.map((story) => row(storyHtml(story, false), '10px 24px')));
    }
  }
  if (input.headlines.length > 0) {
    const items = input.headlines.map((item) => {
      const summary =
        typeof item.summary === 'string' && item.summary.trim()
          ? truncate(item.summary.trim(), MAX_HEADLINE_SUMMARY)
          : '';
      const direction =
        item.language === 'ur'
          ? ` dir="rtl" lang="ur" style="text-align:right;${URDU}font-size:17px;line-height:30px;margin:0 0 6px;"`
          : ' style="font-size:15px;line-height:22px;margin:0 0 8px;"';
      return `<p${direction}>${link(item.url, escapeHtml(item.title))} <span style="color:#666666;font-size:13px;">${escapeHtml(item.source)}</span>${summary ? `<br><span style="color:#444444;font-size:14px;">${escapeHtml(summary)}</span>` : ''}</p>`;
    });
    rows.push(sectionTitle('More headlines', 'مزید سرخیاں'), row(items.join('\n')));
  }
  return rows;
}

/** @param {NonNullable<EmailInput['poem']>} poem */
function poemRow(poem) {
  const escaped = poem.body.split('\n').map(escapeHtml);
  const lines = escaped.join('<br>');
  return row(
    `<div dir="rtl" lang="ur" style="text-align:center;padding:16px;background-color:#f7f4ec;${URDU}font-size:20px;line-height:36px;color:#222222;">${lines}<br><span style="font-size:15px;color:#555555;">${link(poem.source_url, escapeHtml(poem.poet))}</span></div>`,
  );
}

/** @param {EmailInput} input */
function textBody(input) {
  const lines = [`THE DAILY BRIEF: ${longDate(input.date)}, ${input.slot} edition`, ''];
  if (input.stories.length === 0 && input.headlines.length === 0)
    lines.push('No major updates since the last edition.', '');
  const overview = overviewLines(input);
  if (overview.length > 0)
    lines.push(
      'IN THIS EDITION',
      ...overview.map(({ name, count, headline }) => `- ${name} (${count}): ${headline}`),
      '',
    );
  /** @param {Story} story @param {boolean} isLead */
  const addStory = (story, isLead) => {
    lines.push(`${isShownAsUpdate(story) ? 'UPDATE: ' : ''}${headlineOf(story)}`);
    if (isShownAsUpdate(story)) lines.push(`What changed: ${story.what_changed}`);
    if (story.en?.what_happened) lines.push(story.en.what_happened);
    const enWhy = usefulWhy(story.en);
    if (enWhy) lines.push(`Why it matters: ${enWhy}`);
    if (isLead && story.en?.background) lines.push(`Background: ${story.en.background}`);
    if (story.en?.conflicting_reports)
      lines.push(`Reports differ: ${story.en.conflicting_reports}`);
    if (story.ur) {
      const urWhy = usefulWhy(story.ur);
      lines.push(
        '',
        ...(story.en ? [story.ur.headline] : []),
        story.ur.what_happened,
        ...(urWhy ? [`اہمیت: ${urWhy}`] : []),
      );
      if (isLead && story.ur.background) lines.push(`پس منظر: ${story.ur.background}`);
      if (story.ur.conflicting_reports)
        lines.push(`مختلف اطلاعات: ${story.ur.conflicting_reports}`);
    }
    if (!story.is_ai) lines.push('(Original text, not explained by AI)');
    const withLabel = (/** @type {Source} */ source) =>
      source.name + (source.label ? ` (${LABELS[source.label] ?? source.label})` : '');
    lines.push(...story.sources.map((source) => `- ${withLabel(source)}: ${source.url}`));
    lines.push(
      ...(story.read_also ?? []).map(
        (source) => `- Read also, ${withLabel(source)}: ${source.url}`,
      ),
      '',
    );
  };
  if (input.stories[0]) addStory(input.stories[0], true);
  for (const { category, parts } of sectionsOf(input)) {
    lines.push(`=== ${category.name_en.toUpperCase()} ===`, '');
    for (const { region, stories } of parts) {
      if (region) lines.push(`--- ${region.name_en} ---`, '');
      for (const story of stories) addStory(story, false);
    }
  }
  if (input.headlines.length > 0) {
    lines.push(
      'MORE HEADLINES',
      ...input.headlines.flatMap((item) => {
        const summary =
          typeof item.summary === 'string' && item.summary.trim()
            ? truncate(item.summary.trim(), MAX_HEADLINE_SUMMARY)
            : '';
        return summary
          ? [`- ${item.title} (${item.source}) ${item.url}`, `  ${summary}`]
          : [`- ${item.title} (${item.source}) ${item.url}`];
      }),
      '',
    );
  }
  if (input.poem) lines.push(input.poem.body, `${input.poem.poet}, ${input.poem.source_url}`, '');
  return lines.join('\n');
}

/**
 * Renders one edition. If it is too large, headlines are removed first and then the least important
 * stories, never the lead.
 * The result says which stories and how many headlines were kept.
 * @param {EmailInput} input
 * @param {string} template
 */
export function renderEmail(input, template) {
  // A story without a known section would be lost without a trace.
  const known = new Set(input.categories.map((category) => category.id));
  let kept = input.stories
    .map((story, index) => ({ story, index }))
    .filter(({ story, index }) => index === 0 || known.has(story.category));
  let { headlines } = input;
  for (;;) {
    const stories = kept.map(({ story }) => story);
    const current = { ...input, stories, headlines };
    const title =
      (stories[0] && headlineOf(stories[0])) ??
      (headlines.length > 0 ? 'More headlines' : 'No major updates');
    const subject = `${input.is_test ? '[TEST] ' : ''}${input.slot} Brief: ${title}`
      .replace(/[\r\n]+/g, ' ')
      .slice(0, 150);
    const nextHeadlines = stories.slice(1, 4).map(headlineOf);
    const values = {
      subject: escapeHtml(subject),
      preheader: escapeHtml(nextHeadlines.join(' · ')),
      edition: `${escapeHtml(input.slot)} edition · ${longDate(input.date)}${input.is_test ? ' · <strong>TEST EMAIL</strong>' : ''}`,
      body: [...htmlRows(current), ...(input.poem ? [poemRow(input.poem)] : [])].join('\n'),
      footer:
        'Explanations are written by AI from the reports of the linked sources, and can contain ' +
        'mistakes. Open the sources for the full story.',
    };
    const html = template.replace(
      /\{\{(\w+)\}\}/g,
      (_, key) => values[/** @type {keyof typeof values} */ (key)],
    );
    if (Buffer.byteLength(html) <= MAX_HTML_BYTES || (kept.length <= 1 && headlines.length === 0)) {
      return {
        subject,
        html,
        text: textBody(current),
        storyIndexes: kept.map(({ index }) => index),
        storyCount: kept.length,
        headlineCount: headlines.length,
      };
    }
    if (headlines.length > 0) headlines = headlines.slice(0, -1);
    else {
      const weakest = kept
        .slice(1)
        .reduce((a, b) => ((b.story.rank ?? 0) <= (a.story.rank ?? 0) ? b : a));
      kept = kept.filter((item) => item !== weakest);
    }
  }
}
