// Builds the HTML and plain-text email. Every outside value is escaped here.
import { isRedundantWhyItMatters, repeatsHeadline } from '../ai/writing-validation.js';
import { truncate } from '../text/normalize.js';
import { WORLD_REGIONS } from '../places/regions.js';

const MAX_HTML_BYTES = 100 * 1024;
const MAX_HEADLINE_SUMMARY = 300;
const LABELS = {
  state: 'state-controlled',
  government: 'government source',
};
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

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Expects label to be HTML-escaped already.
function link(url, label) {
  if (/^https?:\/\/[^\s"'<>]+$/i.test(url)) {
    return `<a href="${escapeHtml(url)}" style="color:#1a5276;text-decoration:underline;">${label}</a>`;
  }
  return label;
}

function karachiLabel(ms) {
  const date = new Date(ms + 5 * 3600000);
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()].slice(0, 3)}, ${date.toISOString().slice(11, 16)} PKT`;
}

// Formats a Karachi YYYY-MM-DD date as "D Month YYYY".
function longDate(date) {
  const [year, month, day] = date.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

const headlineOf = (story) => (story.en ?? story.ur)?.headline ?? '';

function usefulWhy(content) {
  let why = '';
  if (typeof content?.why_it_matters === 'string') why = content.why_it_matters.trim();
  if (!why || isRedundantWhyItMatters(why, content?.headline, content?.what_happened)) return null;
  return why;
}

// The font of normal text is set once per row and inherited, which keeps an email with 30 stories
// small.
const row = (html, padding = '16px 24px') =>
  `<tr><td style="padding:${padding};overflow-wrap:break-word;word-wrap:break-word;font:16px/25px Arial,sans-serif;color:#222222;">${html}</td></tr>`;
const paragraph = (html) => `<p style="margin:0 0 8px;">${html}</p>`;
const small = (html) =>
  `<p style="margin:0 0 4px;font-size:13px;line-height:20px;color:#666666;">${html}</p>`;
const isShownAsUpdate = (story) => Boolean(story.is_update && story.what_changed);
// A line that only repeats the headline is left out. The story is still marked as an update.
const showsChange = (story) =>
  isShownAsUpdate(story) && !repeatsHeadline(story.what_changed, headlineOf(story));

function sourceLink(source) {
  const anchor = link(source.url, escapeHtml(source.name));
  if (!source.label) return anchor;
  const label = LABELS[source.label] ?? source.label;
  return `${anchor} (${escapeHtml(label)})`;
}

function storyHtml(story, isLead) {
  let label = '';
  if (isShownAsUpdate(story)) {
    label = '<span style="font:bold 12px Arial,sans-serif;color:#a93226;">UPDATE</span> ';
  }
  const parts = [];
  if (story.en) {
    let headlineSize = '20px/27px';
    if (isLead) headlineSize = '27px/34px';
    parts.push(
      `<h2 style="margin:0 0 6px;font:bold ${headlineSize} Georgia,serif;color:#1a1a1a;">${label}${escapeHtml(story.en.headline)}</h2>`,
    );
  }
  if (isLead && story.image_url && /^https?:\/\/[^\s"'<>]+$/i.test(story.image_url)) {
    parts.push(
      `<img src="${escapeHtml(story.image_url)}" alt="${escapeHtml(headlineOf(story))}" width="552" style="display:block;width:100%;max-width:552px;height:auto;margin:0 0 12px;border:0;">`,
    );
  }
  if (showsChange(story)) {
    parts.push(paragraph(`<b>What changed:</b> ${escapeHtml(story.what_changed)}`));
  }
  if (story.en?.what_happened) parts.push(paragraph(escapeHtml(story.en.what_happened)));
  const enWhy = usefulWhy(story.en);
  if (enWhy) parts.push(paragraph(`<b>Why it matters:</b> ${escapeHtml(enWhy)}`));
  if (isLead && story.en?.background) {
    parts.push(paragraph(`<b>Background:</b> ${escapeHtml(story.en.background)}`));
  }
  if (story.en?.conflicting_reports) {
    parts.push(paragraph(`<b>Reports differ:</b> ${escapeHtml(story.en.conflicting_reports)}`));
  }

  if (story.ur) {
    let urduLabel = label;
    if (story.en) urduLabel = '';
    const urdu = [
      `<h3 style="margin:0 0 4px;font-size:20px;line-height:34px;color:#1a1a1a;">${urduLabel}${escapeHtml(story.ur.headline)}</h3>`,
    ];
    if (story.ur.what_happened) urdu.push(paragraph(escapeHtml(story.ur.what_happened)));
    const urWhy = usefulWhy(story.ur);
    if (urWhy) urdu.push(paragraph(`<b>اہمیت:</b> ${escapeHtml(urWhy)}`));
    if (isLead && story.ur.background) {
      urdu.push(paragraph(`<b>پس منظر:</b> ${escapeHtml(story.ur.background)}`));
    }
    if (story.ur.conflicting_reports) {
      urdu.push(paragraph(`<b>مختلف اطلاعات:</b> ${escapeHtml(story.ur.conflicting_reports)}`));
    }
    parts.push(
      `<div dir="rtl" lang="ur" style="text-align:right;padding-right:12px;border-right:3px solid #d5d0c4;${URDU}font-size:18px;line-height:31px;">${urdu.join('')}</div>`,
    );
  }

  let country = '';
  if (story.category === 'world' && story.country) {
    country = `<b>${escapeHtml(story.country)}</b> · `;
  }
  let origin = '';
  if (!story.is_ai) origin = ' · Original text, not explained by AI';
  parts.push(
    small(
      `${country}${karachiLabel(story.published_ms)} · Sources: ${story.sources.map(sourceLink).join(' · ')}${origin}`,
    ),
  );
  if (story.read_also?.length) {
    parts.push(small(`Read also: ${story.read_also.map(sourceLink).join(' · ')}`));
  }
  return parts.join('\n');
}

function sectionTitle(name, urduName) {
  return row(
    `<div style="border-top:2px solid #1a1a1a;padding-top:8px;font-size:16px;line-height:28px;font-weight:bold;color:#1a1a1a;">${escapeHtml(name)} <span dir="rtl" lang="ur" style="${URDU}font-weight:normal;">${escapeHtml(urduName)}</span></div>`,
    '16px 24px 0',
  );
}

// The sections in the order of the email. World is divided by region.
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

// The short list at the start: every section with its number of stories and its first headline.
function overviewLines(input) {
  return sectionsOf(input).map(({ category, stories }) => ({
    name: category.name_en,
    count: stories.length,
    headline: truncate(headlineOf(stories[0]), 90),
  }));
}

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
      if (region) {
        rows.push(
          row(
            `<div style="font-size:14px;font-weight:bold;color:#7a5c1e;">${escapeHtml(region.name_en)} · <span dir="rtl" lang="ur" style="${URDU}font-weight:normal;">${region.name_ur}</span></div>`,
            '10px 24px 0',
          ),
        );
      }
      rows.push(...stories.map((story) => row(storyHtml(story, false), '10px 24px')));
    }
  }
  if (input.headlines.length > 0) {
    const items = input.headlines.map((item) => {
      let summary = '';
      if (typeof item.summary === 'string' && item.summary.trim()) {
        summary = truncate(item.summary.trim(), MAX_HEADLINE_SUMMARY);
      }
      let direction = ' style="font-size:15px;line-height:22px;margin:0 0 8px;"';
      if (item.language === 'ur') {
        direction = ` dir="rtl" lang="ur" style="text-align:right;${URDU}font-size:17px;line-height:30px;margin:0 0 6px;"`;
      }
      let summaryHtml = '';
      if (summary) {
        summaryHtml = `<br><span style="color:#444444;font-size:14px;">${escapeHtml(summary)}</span>`;
      }
      return `<p${direction}>${link(item.url, escapeHtml(item.title))} <span style="color:#666666;font-size:13px;">${escapeHtml(item.source)}</span>${summaryHtml}</p>`;
    });
    rows.push(sectionTitle('More headlines', 'مزید سرخیاں'), row(items.join('\n')));
  }
  return rows;
}

function poemRow(poem) {
  const escaped = poem.body.split('\n').map(escapeHtml);
  const lines = escaped.join('<br>');
  return row(
    `<div dir="rtl" lang="ur" style="text-align:center;padding:16px;background-color:#f7f4ec;${URDU}font-size:20px;line-height:36px;color:#222222;">${lines}<br><span style="font-size:15px;color:#555555;">${link(poem.source_url, escapeHtml(poem.poet))}</span></div>`,
  );
}

function textBody(input) {
  const lines = [`THE DAILY BRIEF: ${longDate(input.date)}, ${input.slot} edition`, ''];
  if (input.stories.length === 0 && input.headlines.length === 0) {
    lines.push('No major updates since the last edition.', '');
  }
  const overview = overviewLines(input);
  if (overview.length > 0) {
    lines.push(
      'IN THIS EDITION',
      ...overview.map(({ name, count, headline }) => `- ${name} (${count}): ${headline}`),
      '',
    );
  }
  const addStory = (story, isLead) => {
    let prefix = '';
    if (isShownAsUpdate(story)) prefix = 'UPDATE: ';
    lines.push(`${prefix}${headlineOf(story)}`);
    if (showsChange(story)) lines.push(`What changed: ${story.what_changed}`);
    if (story.en?.what_happened) lines.push(story.en.what_happened);
    const enWhy = usefulWhy(story.en);
    if (enWhy) lines.push(`Why it matters: ${enWhy}`);
    if (isLead && story.en?.background) lines.push(`Background: ${story.en.background}`);
    if (story.en?.conflicting_reports) {
      lines.push(`Reports differ: ${story.en.conflicting_reports}`);
    }
    if (story.ur) {
      const urWhy = usefulWhy(story.ur);
      lines.push('');
      if (story.en) lines.push(story.ur.headline);
      lines.push(story.ur.what_happened);
      if (urWhy) lines.push(`اہمیت: ${urWhy}`);
      if (isLead && story.ur.background) lines.push(`پس منظر: ${story.ur.background}`);
      if (story.ur.conflicting_reports) {
        lines.push(`مختلف اطلاعات: ${story.ur.conflicting_reports}`);
      }
    }
    if (!story.is_ai) lines.push('(Original text, not explained by AI)');
    const withLabel = (source) => {
      if (!source.label) return source.name;
      return `${source.name} (${LABELS[source.label] ?? source.label})`;
    };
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
        let summary = '';
        if (typeof item.summary === 'string' && item.summary.trim()) {
          summary = truncate(item.summary.trim(), MAX_HEADLINE_SUMMARY);
        }
        const heading = `- ${item.title} (${item.source}) ${item.url}`;
        if (summary) return [heading, `  ${summary}`];
        return [heading];
      }),
      '',
    );
  }
  if (input.poem) lines.push(input.poem.body, `${input.poem.poet}, ${input.poem.source_url}`, '');
  return lines.join('\n');
}

// Renders one edition. input.date is YYYY-MM-DD in Karachi time, input.categories is in display
// order, input.stories[0] is the lead (each story has en, ur, or both; read_also holds restricted
// title/link-only reports). If the HTML is too large, headlines are dropped first, then the
// lowest-rank non-lead stories. Returns the rendered email plus which stories and headlines stayed.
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
    let title = 'No major updates';
    if (stories[0]) {
      title = headlineOf(stories[0]);
    } else if (headlines.length > 0) {
      title = 'More headlines';
    }
    let testPrefix = '';
    if (input.is_test) testPrefix = '[TEST] ';
    const subject = `${testPrefix}${input.slot} Brief: ${title}`
      .replace(/[\r\n]+/g, ' ')
      .slice(0, 150);
    const nextHeadlines = stories.slice(1, 4).map(headlineOf);
    let testBadge = '';
    if (input.is_test) testBadge = ' · <strong>TEST EMAIL</strong>';
    const bodyRows = htmlRows(current);
    if (input.poem) bodyRows.push(poemRow(input.poem));
    const values = {
      subject: escapeHtml(subject),
      preheader: escapeHtml(nextHeadlines.join(' · ')),
      edition: `${escapeHtml(input.slot)} edition · ${longDate(input.date)}${testBadge}`,
      body: bodyRows.join('\n'),
      footer:
        'Explanations are written by AI from the reports of the linked sources, and can contain ' +
        'mistakes. Open the sources for the full story.',
    };
    const html = template.replace(/\{\{(\w+)\}\}/g, (_, key) => values[key]);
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
    if (headlines.length > 0) {
      headlines = headlines.slice(0, -1);
    } else {
      const weakest = kept.slice(1).reduce((a, b) => {
        if ((b.story.rank ?? 0) <= (a.story.rank ?? 0)) return b;
        return a;
      });
      kept = kept.filter((item) => item !== weakest);
    }
  }
}
