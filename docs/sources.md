# News sources

Terms checked on 28 and 29 December 2026. Feeds checked on 29 December 2026 from inside the cloud container (and on Render, where Dawn, Dawn Images and Independent Urdu returned HTTP 403 and were switched off without trying to work around the block): 23 sources are currently enabled, including 4 in Urdu. **Render's network can give other results than the laptop in Pakistan.** Run `npm run check-feeds` to repeat the technical part (or `npm run check-feeds:render` / `--check-feeds` on Render for disabled Render check candidates). It connects the same way as n8n, because some publishers answer other clients but refuse this one.

`full` means no restriction was found (this is not the same as written permission), so the title and snippet may go to Gemini. `headline_only` means the publisher restricts AI use or rewriting, or its position is unclear. Those headlines never reach Gemini.

For `headline_only` sources, the publisher's own RSS summary is shown unchanged (up to 300 characters) **only** when `show_summary` is `true`, meaning the publisher's terms permit personal RSS display and do not forbid email delivery.

## Publisher groups (counted as one source)

Multiple feeds from the same publisher share a `publisher` ID in `config/sources.json` so they count as one source in ranking:

- `geo-jang`: Geo News, Geo Business, Geo Sport, Geo Entertainment, Daily Jang
- `aaj`: Aaj News English, Aaj News Urdu
- `dawn`: Dawn, Dawn Images
- `bbc`: BBC World, BBC Urdu
- `express-group`: Express Urdu, The Express Tribune
- `ht-media`: Hindustan Times, Mint
- `nawaiwaqt`: Nawaiwaqt, The Nation
- `fox-news`, `dw`, `daily-pakistan`: their own feeds

`is_major: true` marks large, independent publishers. A story that several of them report ranks higher. `ownership` marks a `government` or `state`-controlled source, and the email shows that label.

## Reading article pages (`fetch_article`)

Checked on 29 December 2026. The page is opened only for a story that is already chosen for an email, only when the feed text is short, never for agency reports, and only if robots.txt allows that address for `news-agent` and for `Google-Extended`.

| Source | Pages | Why |
| --- | --- | --- |
| Daily Jang | on | Feed gives about 134 characters. No rule on reuse, AI or automated reading found in the [privacy page](https://jang.com.pk/privacy-policy), only "All rights reserved". robots.txt allows it |
| TechJuice | on | Feed gives about 466 characters. No terms of use; the [privacy page](https://www.techjuice.pk/privacy-policy/) has no such rule. robots.txt allows it |
| Express Urdu | on | Feed gives about 890 characters. No terms of use; the [privacy page](https://www.express.pk/privacy-policy) has no such rule. robots.txt allows it |
| Aaj, White House, NASA | off | The feed already has the full text |
| Geo, Global Voices | off | Could not be checked from the development network (certificate error). Their feed text is used |
| European Commission | off | The page is empty without JavaScript |

No rule found is not the same as written permission. To stop reading pages of a source, set `fetch_article` to `false`.

## Configured sources

| Source | Mode | RSS summary | Reason | Evidence |
| --- | --- | --- | --- | --- |
| Geo News, Business, Sport, Entertainment | full | n/a | Terms have no rule on reuse or AI; robots.txt names no AI agents | https://www.geo.tv/privacy-policy-and-tos |
| Express Urdu | full | n/a | No terms of use published; privacy page and robots.txt have no such rule | https://www.express.pk/privacy-policy |
| Independent Urdu | full, off | n/a | Answers HTTP 403 on Render. Switched off without bypassing the block; kept as `render_check: true` for a later check. Terms page is empty; robots.txt names no AI agents | https://www.independenturdu.com/robots.txt |
| Daily Jang (Urdu) | full | n/a | Same group as Geo (`geo-jang`). Privacy page and robots.txt have no rule on reuse or AI, only "All rights reserved" | https://jang.com.pk/privacy-policy |
| Aaj News, English and Urdu | full | n/a | Same publisher (`aaj`). No terms of use published; privacy page and robots.txt have no such rule | https://english.aaj.tv/privacy-policy/ |
| TechJuice | full | n/a | No terms of use published; privacy page has no such rule, robots.txt blocks CCBot and Bytespider but not Google-Extended | https://www.techjuice.pk/privacy-policy/ |
| The White House | full | n/a | US government text is not under copyright. Low weight, because it is one side's view | https://www.whitehouse.gov/copyright/ |
| Global Voices | full | n/a | Creative Commons Attribution licence | https://globalvoices.org/about/global-voices-attribution-policy/ |
| NASA | full | n/a | Material is generally not under copyright | https://www.nasa.gov/nasa-brand-center/images-and-media/ |
| European Commission | full | n/a | Reuse is licensed | https://commission.europa.eu/legal-notice_en |
| Dawn | headline_only, off | off | Answers HTTP 403 on Render. Switched off without bypassing the block; kept as `render_check: true` for a later check. robots.txt blocks Google-Extended; RSS carries full articles (~8.5 KB) | https://www.dawn.com/robots.txt |
| Dawn Images | headline_only, off | off | Same publisher as Dawn (`dawn`); answers HTTP 403 on Render. Kept as `render_check: true` | https://www.dawn.com/robots.txt |
| Business Recorder | headline_only | off | robots.txt blocks Google-Extended; RSS carries full articles (~3 KB) and terms pages return 403 | https://www.brecorder.com/robots.txt |
| The Express Tribune | headline_only | off | "May not be ... rewritten, redistributed or derived from" | https://tribune.com.pk/copyrights |
| The National (UAE) | headline_only | off | Terms explicitly forbid copying or transmitting "including by e-mail" | https://www.thenationalnews.com/terms-and-conditions/ |
| Saudi Gazette | headline_only | off | No terms found, so unclear | https://saudigazette.com.sa/robots.txt |
| BBC World, BBC Urdu | headline_only | **on** | Same publisher (`bbc`). Terms exclude AI without consent, but explicitly allow personal unchanged RSS feed use (including in email readers) with BBC News attribution and link; RSS description is a short summary (~140–190 chars) | https://www.bbc.co.uk/usingthebbc/terms/can-i-use-bbc-content/ |
| DW | headline_only | **on** | robots.txt blocks Google-Extended; legal notice has no ban on personal RSS reading and RSS description is a short teaser (~130 chars) | https://www.dw.com/robots.txt |
| NPR | headline_only | off | Terms forbid AI use and explicitly state Content Feeds are "excluding e-newsletters" | https://www.npr.org/about-npr/179876898/terms-of-use |
| NDTV | headline_only | off | Terms could not be read (connection timed out) | https://www.ndtv.com/ |
| Ars Technica | headline_only | off | Condé Nast User Agreement forbids AI use and subjects RSS content to the general ban on copying/reproducing | https://www.condenast.com/user-agreement |
| Arab News | headline_only, off | off | Answers 403 with a bot check to n8n's kind of connection | https://www.arabnews.com/node/51204 |
| Middle East Eye | headline_only, off | off | Answers 404 to n8n's kind of connection | https://www.middleeasteye.net/terms-and-conditions |
| Render check candidates: Al Jazeera, The Hindu, The Indian Express, Hindustan Times, The Times of India, Mint, Scroll.in, India Today, The Wire | headline_only, off | off | Blocked on the development network in Pakistan. Marked `render_check: true` in `config/sources.json` and kept off until the one-time Render feed check passes and their terms are verified | See `docs/operations.md` |

## Not used

| Source | Reason |
| --- | --- |
| ARY English, Dunya, UN News | robots.txt does not allow the feed address |
| ARY Urdu | Feed works, but the terms page refuses automated readers |
| Euronews | Works; terms forbid derived works and translation. Europe is already covered |
| The Verge, TechCrunch, CNBC, CBS, Guardian, Hollywood Reporter | Terms forbid automated collection |
| Gulf News | Terms forbid derived works |
| Siasat (English, Urdu) | Terms forbid robots, derived use and AI |
| Qaumi Awaz | Terms forbid derived works and systematic collection |
| Mehr News, Jerusalem Post, Anadolu, Al-Monitor | Work, but not needed or terms unclear |
| APP, Hum News, The Conversation | Work, but robots.txt blocks AI training. Not needed as headlines |
| Mongabay, ProPublica | Work, but the licence forbids derived or automatic use, or could not be read |
| Times of Israel, Gulf Times | robots.txt does not allow the feed address |
| UK Foreign Office | Open licence, but no item in 48 hours |
| ThePrint | No standard article RSS feed confirmed |
| VOA, The News | Feed has no recent items |
| France 24, Variety, Reuters, AP, CNN | Excluded in the project brief |

## Possible new sources (all off, waiting for approval)

Feeds and robots.txt checked on 29 December 2026 from Pakistan. All are `enabled: false` and `render_check: true`. "Items" is the number in the feed. Repeat the check on Render before enabling, see `docs/operations.md`.

| Source | Language | Country | Feed here | Items | Terms | Suggested mode |
| --- | --- | --- | --- | --- | --- | --- |
| Geo World | en | Pakistan | certificate error here | ? | Same as Geo: no rule | full |
| Jang World, Business, Sport, Entertainment | ur | Pakistan | ok | 50 each | Same as Jang | full |
| Aaj English World, Technology, Sport | en | Pakistan | ok | 30 each | Same as Aaj | full |
| Aaj Urdu World, Technology, Business | ur | Pakistan | ok | 30 each | Same as Aaj | full |
| Express Urdu World, Business, Sport | ur | Pakistan | ok | 27, 33, 43 | Same as Express | full |
| Express Urdu Science | ur | Pakistan | newest item 50 hours old | 27 | Same as Express | leave off |
| The Nation | en | Pakistan | ok | 179 | Privacy page has no rule | full |
| Daily Ausaf | ur | Pakistan | ok | 10 | Privacy page has no rule | full |
| WE News Urdu | ur | Pakistan | ok | 10 | No rule found | full |
| ProPakistani | en | Pakistan | ok | 10 | Privacy page has no rule, terms page 404 | full |
| Daily Pakistan Urdu | ur | Pakistan | ok | 255 | The English site says reproduction without written permission is "strictly prohibited" | headline_only |
| Nawaiwaqt | ur | Pakistan | ok | 236 | Terms page answers 503 | headline_only |
| DW Urdu | ur | Germany | ok, once a timeout | 8 | robots.txt blocks Google-Extended | headline_only |
| Kremlin | en | Russia | ok | 20 | CC BY 4.0. Government | full, labelled |
| EFF | en | United States | ok | 50 | CC BY. About one item a day | full |
| CISA | en | United States | ok | 30 | US government work | full, labelled |
| Al Jazeera | en | Qatar | no connection here | ? | See below | headline_only, or leave off |
| Fox News, two feeds | en | United States | ok | 25 each | See below | headline_only, or leave off |
| CGTN | en | China | ok | 50 | Terms answer 403. State | headline_only, labelled |
| TASS | en | Russia | ok | 100 | Needs credit and a link. State | headline_only, labelled |
| Meduza | en | Russia, in exile | ok | 30 | Not found | headline_only |
| Ukrinform | en | Ukraine | ok | 30 | Not found. State | headline_only, labelled |
| Kyiv Independent, Euromaidan Press | en | Ukraine | ok | 15, 29 | Not readable | headline_only |
| AllAfrica | en | Africa | ok | 32 | RSS for personal use | headline_only |
| Premium Times | en | Nigeria | ok | 15 | Not read | headline_only |
| SAnews | en | South Africa | ok | 10 | Not found. Government | headline_only, labelled |
| Tehran Times | en | Iran | ok | 30 | Not found. State | headline_only, labelled |
| Agência Brasil | en | Brazil | ok | 10 | Licence page 404. State | headline_only, labelled |
| Hindustan Times, Scroll.in | en | India | ok | 100 each | Not read | headline_only |
| The Hindu, Indian Express, Times of India, Mint, India Today, The Wire | en | India | no connection here | ? | Not read | headline_only |

Checked and not usable: Global Times, Xinhua, VOA, NIST, WHO (no recent items); China Daily, Profit, Pakistan Today, openDemocracy, ESA (404); IMF, US State Department, EEAS, State Bank of Pakistan, States Newsroom (403); UN News, RFE/RL (robots.txt); Hong Kong Free Press, The Moscow Times, The Conversation Africa (AI blocked in robots.txt, and enough other headlines); Press TV (expired certificate). UrduPoint, Samaa, TRT Urdu, Al Arabiya Urdu, Bol and Anadolu Urdu failed earlier.

## Terms of three large publishers

### Al Jazeera

[Terms](https://terms.aljazeera.net), read on 29 December 2026. Personal, non-commercial use only.

| Use | Allowed? |
| --- | --- |
| Headline with a link | Not mentioned for feeds. Reading by a bot is forbidden, so even this is unclear |
| Summary, full text | No copying, storing, distributing or changing |
| Email | No distribution |
| Storage | No |
| AI | No. Text and data mining and any automated collection are forbidden |

### Fox News

[Terms](https://www.foxnews.com/terms-of-use), read on 29 December 2026. Personal, non-commercial use only. Its feeds are open.

| Use | Allowed? |
| --- | --- |
| Headline with a link | The feeds exist for this, but the terms forbid automated copying and deep links, so it is unclear |
| Summary, full text | No. "May not be published, broadcast, rewritten, or redistributed" |
| Email | No distribution |
| Storage | No |
| AI | No. AI use is forbidden and robots.txt blocks Google-Extended |

### Guardian Open Platform

[Terms](https://www.theguardian.com/open-platform/terms-and-conditions) of 25 January 2024, read on 29 December 2026. **Only for the private website in Part B. Nothing is built or connected yet.**

| Use | Rule |
| --- | --- |
| Key | Free developer key, non-commercial, 1 request a second and 500 a day. Each website needs its own registered key |
| Headline | Only as a link to the full article text, never to something else |
| Full text | Allowed on the registered website, unchanged: no editing, translating or shortening. Keep the headline, author, copyright notice, links and embedded adverts, a link to the original and the logo "Powered by the Guardian" |
| Email | Not covered. The licence is for the registered website only |
| Storage | At most 24 hours. Then load it again or delete it. Delete everything when the licence ends |
| AI | Forbidden, also text and data mining. Guardian text must never reach Gemini |

Plan for Part B: Express loads an article when it is opened, keeps it for less than 24 hours outside our news tables, and shows it unchanged with the required credit. It is left out of the PDF download and of all emails. Ask the Guardian first whether a private website for one reader can be registered.

## Coverage limits

- Dawn, Dawn Images and Independent Urdu return 403 from Render's network and are off (kept in `render_check` to re-test later without bypassing the block). Pakistan still has 4 working Urdu sources (`express-urdu`, `jang`, `aaj-urdu`, `bbc-urdu`).
- India currently has one enabled source, NDTV, because the development network blocks most Indian publishers. Eight Indian candidates and the other sources in the table above are ready for the one-time Render feed check (`npm run check-feeds:render` / `--check-feeds`) and stay off until verified.
- AI explanations come from 13 enabled feeds (9 distinct publishers): Geo/Jang (5 feeds, 1 publisher), Express Urdu, Aaj (2 feeds, 1 publisher), TechJuice, Global Voices, NASA, the European Commission and the White House. The Middle East and India appear mainly as headlines.
