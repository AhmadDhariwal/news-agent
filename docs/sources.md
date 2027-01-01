# News sources

Terms checked on 28 and 29 December 2026. Feeds checked on 29 December 2026 from inside the cloud container (and on Render, where Dawn, Dawn Images and Independent Urdu returned HTTP 403 and were switched off without trying to work around the block).

**Render check of 31 December 2026.** The owner ran the one-time check on Render (`--check-feeds`). It tests the 50 candidates with `render_check: true` and the 3 enabled sources whose pages are read (Daily Jang, TechJuice, Express Urdu): 47 of the 53 passed. The owner then turned on 14 feeds with AI and 4 as headlines only (table below). Their `render_check` mark was removed. All other candidates stay off. The table of that run was not in this repository, so which 6 feeds failed is not recorded here.

41 sources are now enabled: 27 may reach Gemini (`full`) and 14 give headlines only. **Render's network can give other results than the laptop in Pakistan.** Run `npm run check-feeds` to repeat the technical part (or `npm run check-feeds:render` / `--check-feeds` on Render for disabled Render check candidates). It connects the same way as n8n, because some publishers answer other clients but refuse this one.

`full` means no restriction was found (this is not the same as written permission), so the title and snippet may go to Gemini. `headline_only` means the publisher restricts AI use or rewriting, or its position is unclear. Those headlines never reach Gemini.

For `headline_only` sources, the publisher's own RSS summary is shown unchanged (up to 300 characters) **only** when `show_summary` is `true`, meaning the publisher's terms permit personal RSS display and do not forbid email delivery.

**Cards on the website (`web_card`).** BBC World, BBC Urdu, DW and DW Urdu appear on Today and on the first World page as cards with their own headline, their unchanged summary, their name and the link, marked "From BBC" or "From DW". NPR and NDTV appear the same way without a summary, because `show_summary` is off for them. A card is never shown for an event that has one of our stories (entry 95 in `docs/decisions.md`), and nothing of it goes to Gemini.

## Publisher groups (counted as one source)

Multiple feeds from the same publisher share a `publisher` ID in `config/sources.json` so they count as one source in ranking:

- `geo-jang`: Geo News, Geo World, Geo Business, Geo Sport, Geo Entertainment, Daily Jang, Jang World, Jang Business, Jang Sport, Jang Entertainment
- `aaj`: Aaj News English (and its World, Technology and Sport feeds), Aaj News Urdu (and its World, Technology and Business feeds)
- `dawn`: Dawn, Dawn Images
- `bbc`: BBC World, BBC Urdu
- `express-group`: Express Urdu (and its World, Business and Sport feeds), The Express Tribune
- `dw`: DW, DW Urdu
- `ht-media`: Hindustan Times, Mint
- `nawaiwaqt`: Nawaiwaqt, The Nation
- `fox-news`, `daily-pakistan`: their own feeds

The report of every edition (`publisher_groups` in `run_log`) counts stories by these groups, not by feed.

`is_major: true` marks large, independent publishers. A story that several of them report ranks higher. `ownership` marks a `government` or `state`-controlled source, and the email shows that label.

## Reading article pages (`fetch_article`)

Checked on 29 December 2026. The page is opened only for a story that is already chosen for an email, only when the feed text is short, never for agency reports, and only if robots.txt allows that address for `news-agent` and for `Google-Extended`.

| Source | Pages | Why |
| --- | --- | --- |
| Daily Jang, and Jang World, Business, Sport, Entertainment | on | Feed gives about 134 characters. No rule on reuse, AI or automated reading found in the [privacy page](https://jang.com.pk/privacy-policy), only "All rights reserved". robots.txt allows it |
| TechJuice | on | Feed gives about 466 characters. No terms of use; the [privacy page](https://www.techjuice.pk/privacy-policy/) has no such rule. robots.txt allows it |
| Express Urdu, and Express Urdu World, Business, Sport | on | Feed gives about 890 characters. No terms of use; the [privacy page](https://www.express.pk/privacy-policy) has no such rule. robots.txt allows it |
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
| Geo World; Jang World, Business, Sport, Entertainment | full | n/a | On since 31 December 2026, after the Render check. Same publisher and terms as Geo and Jang (`geo-jang`) | https://www.geo.tv/privacy-policy-and-tos |
| Aaj English World, Technology, Sport; Aaj Urdu World, Technology, Business | full | n/a | On since 31 December 2026, after the Render check. Same publisher and terms as Aaj (`aaj`) | https://english.aaj.tv/privacy-policy/ |
| Express Urdu World, Business, Sport | full | n/a | On since 31 December 2026, after the Render check. Same publisher and terms as Express Urdu (`express-group`) | https://www.express.pk/privacy-policy |
| The Nation | headline_only | off | On since 31 December 2026, as headlines only, by the owner's choice. Same group as Nawaiwaqt, whose terms page answered 503 | https://www.nation.com.pk/ |
| ProPakistani | headline_only | off | On since 31 December 2026, as headlines only, by the owner's choice. Terms page 404 | https://propakistani.pk/ |
| DW Urdu | headline_only | **on** | On since 31 December 2026. Same publisher and legal notice as DW (`dw`); robots.txt blocks Google-Extended. Its own short summary is shown unchanged, as for DW | https://www.dw.com/robots.txt |
| AllAfrica | headline_only | off | On since 31 December 2026. RSS for personal use | https://allafrica.com/ |
| Render check candidates: Al Jazeera, The Hindu, The Indian Express, Hindustan Times, The Times of India, Mint, Scroll.in, India Today, The Wire | headline_only, off | off | Stay off. The terms of The Hindu, The Indian Express and Hindustan Times are below | See below |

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

## Possible new sources

Feeds and robots.txt checked on 29 December 2026 from Pakistan. "Items" is the number in the feed. On 31 December 2026 the owner turned on Geo World, the four Jang feeds, the six Aaj feeds, Express Urdu World, Business and Sport (with AI), and The Nation, ProPakistani, DW Urdu and AllAfrica (headlines only). Everything else in this table is still `enabled: false` and `render_check: true`.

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

## Terms of three Indian publishers

Read on 31 December 2026. The sites do not answer from the development network in Pakistan, so the pages were read through the Internet Archive's copy of the same addresses. **All three stay off.**

### The Hindu

[Terms of use](https://www.thehindu.com/termsofuse/) of THG Publishing, effective 18 January 2023, and its [RSS page](https://www.thehindu.com/rssfeeds/).

| Use | Allowed? |
| --- | --- |
| Headline with a link | Unclear. RSS is offered for the reader's own RSS software, but robots, scripts and other automated collection of content are forbidden without written consent |
| Summary, full text | Personal or academic use with credit. No copying, distributing, publishing or derived works for commercial or public purposes |
| Email | Only as personal dissemination with credit, not as a distributed digest |
| Storage | No. Caching or archiving the content is forbidden (except search engines) |
| AI | No. Using the content to train machine learning or AI systems is forbidden |

### The Indian Express

[Terms and conditions](https://indianexpress.com/terms-and-conditions/) of IE Online Media Services (they also cover its RSS feeds) and its [RSS page](https://indianexpress.com/rss/).

| Use | Allowed? |
| --- | --- |
| Headline with a link | Unclear. RSS use is "strictly for personal and non-commercial use", but automated tools, bots and scrapers are forbidden |
| Summary, full text | No reproduction "in entirety or in part" without a syndication licence and express permission |
| Email | Not allowed beyond personal reading |
| Storage | No. Caching or archiving content is forbidden |
| AI | No. Training or developing AI, and use of the content by automated systems or AI services, are forbidden |

### Hindustan Times

[Terms of use](https://www.hindustantimes.com/termsofuse) of HT Digital Streams. They name RSS feeds, newsletters and APIs as part of the services, and also cover Mint and Live Hindustan.

| Use | Allowed? |
| --- | --- |
| Headline with a link | Unclear at best. Robots, spiders, crawlers and scrapers may not access, copy, cache, archive or index the services, except public search engines |
| Summary, full text | View and share for personal, non-commercial use only. No reproducing, republishing, translating or derived works beyond the built-in share tools |
| Email | Only through their own share tools |
| Storage | No caching or archiving |
| AI | No. Using content or metadata to train, fine-tune, evaluate or improve AI/ML systems needs a written licence |

Summary: none of the three may reach Gemini. Collecting their headlines automatically is at least unclear for The Hindu and The Indian Express and forbidden by the Hindustan Times terms. Mint (same terms as Hindustan Times) stays off too.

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

- Dawn, Dawn Images and Independent Urdu return 403 from Render's network and are off (kept in `render_check` to re-test later without bypassing the block). There are 15 enabled Urdu feeds: Jang (5), Express Urdu (4) and Aaj Urdu (4) with AI, and BBC Urdu and DW Urdu as headlines.
- India has one enabled source, NDTV (headlines only). The terms of The Hindu, The Indian Express and Hindustan Times forbid AI use (above), so they stay off.
- AI explanations come from 27 enabled feeds of 8 independent publishers: Geo/Jang (10 feeds), Aaj (8), Express (4), TechJuice, Global Voices, NASA, the European Commission and the White House. The new feeds add world, business, technology, sport and entertainment news, but all from the same three Pakistani groups. The Middle East, India and Africa appear mainly as headlines.
