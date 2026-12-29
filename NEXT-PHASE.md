# news-agent: next phase

The live system works. This phase has two parts. **Build Part A only. Do not start Part B until the owner has seen several good live emails and approves it.**

First read `PROMPT.md`, `docs/progress.md`, `docs/decisions.md` and `docs/sources.md`. This file replaces the earlier rule "no page scraping" with the limited rule in A2.

Rules for the whole phase:

- Never print or commit secrets, or anything from `.env` or `.env.local`.
- Keep existing tests passing. After each step run the tests, update `docs/progress.md` and commit locally.
- Do not push, deploy, enable billing or start Part B without approval.
- Do not scrape restricted sites or work around any block. Do not connect or use the Reuters AWS subscription.
- Enable no new source until the owner approves it.
- Never say something works unless it was run.

# Part A: a proper news email

## Additions to Part A

1. Match `headline_only` articles to our stories about the same event, in code only, never through Gemini. Show them under the story as "Read also" links with the publisher's name. If unsure, do not match. A matched headline must not appear again under "More headlines".
2. Rank a story higher when several independent major publishers cover it.
3. Check the current terms of Al Jazeera, Fox News and the Guardian Open Platform API. Record exactly what is allowed for headlines, summaries, full text, email, storage and AI. Add Al Jazeera and Fox News to the Render check. Enable nothing until approved.
4. Plan Guardian full articles for the private website in Part B only, without AI, following its rules on credit, storage and deletion.

## A1. Fix the problems found in the 29 December 15:00 edition

1. **Mixed reports.** `storyVersions` in `src/editor.js` joined English text about a Qatari LNG tanker with Urdu text about two oil tankers. A fallback story must use one article only, in its own language, with only that article's link. In sorting, separate incidents stay separate unless the sources say they are the same.
2. **Missing explanations.** 4 of 12 stories had no AI text. Save the reason for each refused story (without secrets) and find the cause. Do not refuse a story for one symbol or a quoted foreign word: clean it or ask again. Retry refused stories once in a smaller batch.
3. **One event in several places.** Cuba was the lead, a reaction and a Business story. Join them, or keep a second one only when it has clearly different news. Never show an older report after its update.
4. **Repeated headlines** from different publishers, such as "Palestinian death toll ... 75,000" and "Gaza war death toll reaches 75,000", or "Seven Naga men shot dead in Manipur" and "Seven killed ... in India's Manipur". Remove them without sending restricted sources to Gemini. Different events must stay separate.
5. **Writing.** The headline states the main fact, with deaths before disruption. English and Urdu have the same meaning. Background is clear on its own. Show UPDATE only when `what_changed` has text.
6. **"Why it matters"** appeared in 0 of 8 AI stories. Find out whether Gemini left it out or the code removed it, and keep the useful ones.
7. Routine phone and gadget specification news scores 3 or lower.

## A2. Read more of the article, only where allowed

Gemini sees at most 500 characters, so explanations are thin. Get more text in this order:

1. **Feed first.** Some feeds contain the full article in `content:encoded` or `content`. Use the longest suitable field.
2. **Article page second**, only when the feed text is short, and only if **all** of these are true:
   - the source is `ai_mode: "full"`, and a per-source setting `fetch_article: true` was turned on after checking its terms and robots.txt, with the evidence in `docs/sources.md`
   - robots.txt allows that exact address for our agent
   - the story was already selected for an edition. Never crawl a site or fetch every article

Fetching rules:

- Honest user agent `news-agent/1.0 (personal RSS reader)`. At most one request at a time per publisher with a pause between them, a 15-second timeout, a 2 MB limit and one retry.
- A 401, 403, 429, bot check, login or paywall means **stop and use the feed text**. Never imitate a browser, use a proxy, cache or mirror, or work around a block.
- Only `http` and `https` addresses on the publisher's own domain, also after redirects. Refuse private and local network addresses.
- Extract the main text with a well-maintained library, or a small tested extractor. Remove menus, adverts, related links and comments.
- Send at most 6,000 characters per article to Gemini. Treat it as untrusted text.
- **Keep fetched text in memory only.** Do not save it to the database, logs, repository or test files. Save only our own written story, plus how the text was obtained (`feed_summary`, `feed_full` or `page`).
- **News agencies.** If an article is credited to Reuters, AFP, AP or another news agency, do not open its page or use its full text. Use only the short feed summary, write in original words, and prefer the publisher's own report on the same event when there is one.

Sources marked `headline_only` never go to Gemini and are never opened by the system.

## A3. Two lengths for every story

Both in the same request, in English and Urdu:

- **Short version for the email:** 2 to 3 sentences, at most 400 characters per language. The lead story may have 600.
- **Reading version for later use:** 150 to 350 words per language, in short paragraphs: what happened, key facts, background, what happens next if the source says so. Save it in the database.

Original wording, only facts from the supplied text, and names kept with their claims. Do not follow the article sentence by sentence, and use at most one short quote with its speaker. If the source text is short, write a shorter version. **Never stretch thin information.**

## A4. Do not miss news: collect everything, then show it in two ways

**Collect every hour.** Change the schedule in `render.yaml` to `0 * * * *`. The five edition times stay the same, and all other runs only collect. Check that no code or test assumes seven runs a day. Measure the compute cost.

**Look at everything.** Every fresh AI-allowed article must be sorted, in batches, up to a configurable safety limit (start with 200 per edition). Record how many articles were collected, sorted, written, sent and left out, with reasons.

**Save more than the email shows.** Write and save every good story (importance 4 or more), also when it does not fit in the email.

**The email has two main sections and four smaller ones, up to 30 stories:**

| Section | Target when enough good news exists |
|---|---|
| Lead story | 1 |
| **Pakistan** | 8 to 10 |
| **World**, grouped by region or country | 8 to 10 |
| Business, Technology, Sport, Entertainment | 2 to 4 each |

- Every story has a `country` and a world region: South Asia, Middle East, China and East Asia, Russia and Ukraine, Europe, United States and the Americas, Africa, Other. The old "Region" section becomes part of World.
- World covers several regions when there is news. No region or single event may fill the whole section.
- The Pakistan section balances national, provincial, economic, security and court news.
- Never add old, weak or repeated stories to reach a number. Leave out an empty section.
- Start with a short "In this edition" list. Technology and Entertainment must be real news, not promotions or product specifications.
- Keep the email under 100 KB. If it is too large, remove headlines first, then the least important stories.
- The plain-text version has the same stories.

## A5. More sources that allow explanations

1. **More feeds from publishers we already use:** world, business, technology, sport and entertainment feeds of Geo, Jang, Aaj and Express, if official ones exist.
2. **New Pakistani sources:** Daily Pakistan, Nawaiwaqt, Daily Ausaf, WE News Urdu and official technology and business sites.
3. **World sources by region:** official feeds from India, the Middle East, China, Russia, Ukraine, Europe, the United States and Africa, including Al Jazeera, The Hindu, Indian Express, DW Urdu and openly licensed outlets.

Mark state-controlled and government sources in `sources.json` and show that label in the email. Never use such a source as the only basis for a claim about a conflict or a rival country without saying whose claim it is.

Prepare one check to run on Render that tests each feed, robots.txt and, where relevant, one article page. It must not touch the database, Gemini or Gmail. Report a table with name, language, country, category, feed result, items in the feed, terms result and suggested mode. Enable nothing until approved.

## A6. Limits

- Check the real Gemini limits. Estimate the new requests per day, set `ai_daily_cap` with room for retries, and keep it below 40% of the free limit. Do not enable billing.
- A full run finishes in under 6 minutes and stays under 1.5 GB of memory. If extra reading takes too long, use feed text for the remaining stories and still send the email on time.
- If article fetching or Gemini fails, the email must still go out.
- Estimate the new monthly Render cost and the yearly database growth.

## A7. Done when

- `npm run build`, `npm test`, `npm run test:pipeline`, `npm run send-test` and `npm run cloud-test` pass, with tests for every rule above
- a real TEST email arrived, and 5 of its stories were compared with their sources and have no wrong or invented facts
- a report gives articles collected, sorted, written, sent and left out, stories per section and world region, how many used `feed_summary`, `feed_full` or `page`, refused stories with reasons, email size, run time, memory and Gemini requests

**Stop here.** Show the results and wait.

# Part B: private reading website (only after approval)

## B1. Goal

A clean, fast news reader in **Angular**, with our simple **Express** backend, for one reader. It shows our saved stories in English and Urdu. It is **private**, because it is built from other publishers' news.

## B2. Structure

`server/` is the existing Express backend, still read-only. `web/` is the new Angular app.

- Current stable Angular, standalone components, signals, lazy routes, plain SCSS. No PrimeNG or other UI library, and no state library.
- No login code in the app: Cloudflare Access protects the whole site.
- n8n and the emails must never depend on the website.

## B3. Pages

- **Home:** newest edition with the lead story, then **Pakistan** and **World** as the two main sections, then the smaller categories
- **Pakistan** and **World** pages: every saved story, newest or most important first, not only those from an email. World can be filtered by region and country
- **Category**, **Search** (English and Urdu) and **Archive** by date and edition
- **Story:** reading version, English / Urdu / both, right-to-left Urdu with a good Nastaliq web font, publication time, earlier versions of the same story, and clear links to every source
- **Headlines:** links to restricted sources, with a summary only where `show_summary` allows it

Good on a phone first, light and dark mode, adjustable text size, keyboard and screen-reader friendly, with loading, empty and error states. Bookmarks may be kept in the browser only.

**Guardian articles (plan only):** full articles from the Guardian Open Platform may be shown on this private website, without AI. The rules are in `docs/sources.md`, section "Guardian Open Platform".

## B4. Download

- **Download as PDF** for one story and for a whole edition, through a print stylesheet and the browser's own PDF function.
- It contains only our own text, with source names and links. Never the publisher's full article or a restricted source's text.

## B5. Hosting, target $0 extra

1. **Preferred:** one Cloudflare Worker serves the Angular files and runs Express for `/api`. Neon is reached with a **read-only** database user.
2. **Prove it first:** the free plan allows only 10 ms of CPU time per request. Before building the interface, deploy nothing public, but test Express plus one real Neon query in the local Workers runtime and measure it. If it does not fit, propose Express on a free Render web service with Angular on Cloudflare, and let the owner choose.
3. Protect **every** address, including previews and `workers.dev`, with Cloudflare Access and a one-time code, only for the owner's email address. Express must also check the Access token.
4. Add security headers, `noindex`, short caching after each edition, and no secrets in the Angular code.

After it works, add a "Read full story" link for each story in the email.

## B6. Done when

Unit tests, API tests and a few browser tests pass. Phone and desktop screenshots in both languages look right. The site refuses anyone who is not signed in, on every address. The PDF works in both languages. Show everything and wait for approval before pushing or deploying.
