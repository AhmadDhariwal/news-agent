# News sources

Terms checked on 28 and 29 December 2026. Feeds checked on 29 December 2026 from inside the cloud container, on the laptop in Pakistan: 26 of 26 enabled sources work. **Render's network can give other results.** Run `npm run check-feeds` to repeat the technical part (or `npm run check-feeds:render` on Render for disabled Middle East and Indian candidates). It connects the same way as n8n, because some publishers answer other clients but refuse this one.

`full` means no restriction was found (this is not the same as written permission), so the title and snippet may go to Gemini. `headline_only` means the publisher restricts AI use or rewriting, or its position is unclear. Those headlines never reach Gemini.

For `headline_only` sources, the publisher's own RSS summary is shown unchanged (up to 300 characters) **only** when `show_summary` is `true`, meaning the publisher's terms permit personal RSS display and do not forbid email delivery.

## Publisher groups (counted as one source)

Multiple feeds from the same publisher share a `publisher` ID in `config/sources.json` so they count as one source in ranking:

- `geo-jang`: Geo News, Geo Business, Geo Sport, Geo Entertainment, Daily Jang
- `aaj`: Aaj News English, Aaj News Urdu
- `dawn`: Dawn, Dawn Images
- `bbc`: BBC World, BBC Urdu

## Configured sources

| Source | Mode | RSS summary | Reason | Evidence |
| --- | --- | --- | --- | --- |
| Geo News, Business, Sport, Entertainment | full | n/a | Terms have no rule on reuse or AI; robots.txt names no AI agents | https://www.geo.tv/privacy-policy-and-tos |
| Express Urdu | full | n/a | No terms of use published; privacy page and robots.txt have no such rule | https://www.express.pk/privacy-policy |
| Independent Urdu | full | n/a | The terms page is empty; robots.txt names no AI agents | https://www.independenturdu.com/robots.txt |
| Daily Jang (Urdu) | full | n/a | Same group as Geo (`geo-jang`). Privacy page and robots.txt have no rule on reuse or AI, only "All rights reserved" | https://jang.com.pk/privacy-policy |
| Aaj News, English and Urdu | full | n/a | Same publisher (`aaj`). No terms of use published; privacy page and robots.txt have no such rule | https://english.aaj.tv/privacy-policy/ |
| TechJuice | full | n/a | No terms of use published; privacy page has no such rule, robots.txt blocks CCBot and Bytespider but not Google-Extended | https://www.techjuice.pk/privacy-policy/ |
| The White House | full | n/a | US government text is not under copyright. Low weight, because it is one side's view | https://www.whitehouse.gov/copyright/ |
| Global Voices | full | n/a | Creative Commons Attribution licence | https://globalvoices.org/about/global-voices-attribution-policy/ |
| NASA | full | n/a | Material is generally not under copyright | https://www.nasa.gov/nasa-brand-center/images-and-media/ |
| European Commission | full | n/a | Reuse is licensed | https://commission.europa.eu/legal-notice_en |
| Dawn | headline_only | off | robots.txt blocks Google-Extended; RSS carries full articles (~8.5 KB) and terms pages return 403 | https://www.dawn.com/robots.txt |
| Dawn Images | headline_only | off | Same publisher as Dawn (`dawn`) | https://www.dawn.com/robots.txt |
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

## Coverage limits

- India currently has one enabled source, NDTV, because the development network blocks most Indian publishers. Eight Indian candidates plus Al Jazeera are ready for the one-time Render feed check (`npm run check-feeds:render` / `--check-feeds`) and stay off until verified.
- AI explanations come from 14 feeds (10 distinct publishers): Geo/Jang (5 feeds, 1 publisher), Express Urdu, Independent Urdu, Aaj (2 feeds, 1 publisher), TechJuice, Global Voices, NASA, the European Commission and the White House. The Middle East and India appear mainly as headlines.
