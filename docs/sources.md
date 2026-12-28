# News sources

Checked on 28 December 2026 from the laptop in Pakistan. Run `npm run check-feeds` to repeat the technical part. **The check from the cloud container is still to be done.**

`full` means no restriction was found, so the title and snippet may go to Gemini. `headline_only` means the publisher restricts AI use or rewriting, or its position is unclear. Those headlines are shown with a link and never reach Gemini.

| Source | Mode | Reason | Evidence |
| --- | --- | --- | --- |
| Geo News, Business, Sport, Entertainment | full | Terms have no rule on reuse or AI; robots.txt names no AI agents | https://www.geo.tv/privacy-policy-and-tos |
| Express Urdu | full | No terms of use published; privacy page and robots.txt have no such rule | https://www.express.pk/privacy-policy |
| Independent Urdu | full | The terms page is empty; robots.txt names no AI agents | https://www.independenturdu.com/robots.txt |
| Global Voices | full | Creative Commons Attribution licence | https://globalvoices.org/about/global-voices-attribution-policy/ |
| NASA | full | Material is generally not under copyright | https://www.nasa.gov/nasa-brand-center/images-and-media/ |
| European Commission | full | Reuse is licensed | https://commission.europa.eu/legal-notice_en |
| Dawn | headline_only | robots.txt blocks AI training agents, including Google-Extended | https://www.dawn.com/robots.txt |
| Dawn Images | headline_only | Same publisher as Dawn | https://www.dawn.com/robots.txt |
| Business Recorder | headline_only | robots.txt blocks AI training agents, including Google-Extended | https://www.brecorder.com/robots.txt |
| The Express Tribune | headline_only | "May not be ... rewritten, redistributed or derived from" | https://tribune.com.pk/copyrights |
| Arab News | headline_only | No derived works without approval | https://www.arabnews.com/node/51204 |
| BBC World, BBC Urdu | headline_only | Terms exclude AI use without consent | https://www.bbc.com/pages/terms-of-use |
| DW | headline_only | robots.txt of dw.com blocks Google-Extended | https://www.dw.com/robots.txt |
| NPR | headline_only | Terms forbid use to build or train AI systems | https://www.npr.org/about-npr/179876898/terms-of-use |
| NDTV | headline_only | Terms could not be read (connection timed out) | https://www.ndtv.com/ |
| Ars Technica | headline_only | Terms forbid AI use, including grounding | https://www.condenast.com/user-agreement |
| Middle East Eye | headline_only | Terms forbid changing the material | https://www.middleeasteye.net/terms-and-conditions |
| Al Jazeera, The Hindu, Indian Express | headline_only, off | This network resets the connection. Test from the cloud container | |

## Not used

| Source | Reason |
| --- | --- |
| ARY English, Dunya, UN News | robots.txt does not allow the feed address |
| ARY Urdu | Feed works, but the terms page refuses automated readers |
| Euronews | Works; terms forbid derived works and translation. Europe is already covered |
| The Verge, TechCrunch, CNBC, CBS, Guardian, Hollywood Reporter | Terms forbid automated collection |
| Gulf News | Terms forbid derived works |
| VOA, The News | Feed has no recent items |
| France 24, Variety, Reuters, AP, CNN | Excluded in the project brief |

## Coverage limits

- India has one working source, NDTV, until the three switched-off feeds are tested from the cloud.
- Most sources are `headline_only`, so AI explanations come mainly from Geo, Express Urdu, Independent Urdu and Global Voices.
