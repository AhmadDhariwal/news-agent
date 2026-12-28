# News sources

Terms checked on 28 and 29 December 2026. Feeds checked on 29 December 2026 from inside the cloud container, but on the laptop in Pakistan: 26 of 26 enabled sources work. **Render's network can give other results.** Run `npm run check-feeds` to repeat the technical part. It connects the same way as n8n, because some publishers answer other clients but refuse this one.

`full` means no restriction was found (this is not the same as written permission), so the title and snippet may go to Gemini. `headline_only` means the publisher restricts AI use or rewriting, or its position is unclear. Those headlines are shown with a link and never reach Gemini.

| Source | Mode | Reason | Evidence |
| --- | --- | --- | --- |
| Geo News, Business, Sport, Entertainment | full | Terms have no rule on reuse or AI; robots.txt names no AI agents | https://www.geo.tv/privacy-policy-and-tos |
| Express Urdu | full | No terms of use published; privacy page and robots.txt have no such rule | https://www.express.pk/privacy-policy |
| Independent Urdu | full | The terms page is empty; robots.txt names no AI agents | https://www.independenturdu.com/robots.txt |
| Daily Jang (Urdu) | full | Same group as Geo. Privacy page and robots.txt have no rule on reuse or AI, only "All rights reserved" | https://jang.com.pk/privacy-policy |
| Aaj News, English and Urdu | full | No terms of use published; privacy page and robots.txt have no such rule | https://english.aaj.tv/privacy-policy/ |
| TechJuice | full | No terms of use published; privacy page has no such rule, robots.txt blocks CCBot and Bytespider but not Google-Extended | https://www.techjuice.pk/privacy-policy/ |
| The White House | full | US government text is not under copyright. Low weight, because it is one side's view | https://www.whitehouse.gov/copyright/ |
| Global Voices | full | Creative Commons Attribution licence | https://globalvoices.org/about/global-voices-attribution-policy/ |
| NASA | full | Material is generally not under copyright | https://www.nasa.gov/nasa-brand-center/images-and-media/ |
| European Commission | full | Reuse is licensed | https://commission.europa.eu/legal-notice_en |
| Dawn | headline_only | robots.txt blocks AI training agents, including Google-Extended | https://www.dawn.com/robots.txt |
| Dawn Images | headline_only | Same publisher as Dawn | https://www.dawn.com/robots.txt |
| Business Recorder | headline_only | robots.txt blocks AI training agents, including Google-Extended | https://www.brecorder.com/robots.txt |
| The Express Tribune | headline_only | "May not be ... rewritten, redistributed or derived from" | https://tribune.com.pk/copyrights |
| The National (UAE) | headline_only | Personal use only, material may not be modified | https://www.thenationalnews.com/terms-and-conditions/ |
| Saudi Gazette | headline_only | No terms found, so unclear | https://saudigazette.com.sa/robots.txt |
| BBC World, BBC Urdu | headline_only | Terms exclude AI use without consent | https://www.bbc.com/pages/terms-of-use |
| DW | headline_only | robots.txt of dw.com blocks Google-Extended | https://www.dw.com/robots.txt |
| NPR | headline_only | Terms forbid use to build or train AI systems | https://www.npr.org/about-npr/179876898/terms-of-use |
| NDTV | headline_only | Terms could not be read (connection timed out) | https://www.ndtv.com/ |
| Ars Technica | headline_only | Terms forbid AI use, including grounding | https://www.condenast.com/user-agreement |
| Al Jazeera, The Hindu, Indian Express | headline_only, off | Tested in the container on 29 December: connection reset or name not found. The laptop's network blocks them. Test again from Render | |
| Arab News | headline_only, off | Answers 403 with a bot check to n8n's kind of connection | https://www.arabnews.com/node/51204 |
| Middle East Eye | headline_only, off | Answers 404 to n8n's kind of connection | https://www.middleeasteye.net/terms-and-conditions |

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
| Scroll, The Wire, Times of India, Hindustan Times, ThePrint, Mint, India Today | This network blocks them |
| VOA, The News | Feed has no recent items |
| France 24, Variety, Reuters, AP, CNN | Excluded in the project brief |

## Coverage limits

- India has one working source, NDTV. This network blocks most Indian publishers. More can be tested from Render.
- AI explanations come from 14 feeds: Geo (4), Express Urdu, Independent Urdu, Jang, Aaj (2), TechJuice, Global Voices, NASA, the European Commission and the White House. The Middle East and India appear mainly as headlines.
