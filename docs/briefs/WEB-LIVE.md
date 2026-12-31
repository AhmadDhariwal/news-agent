# The Daily Brief website: new design, clean structure, ready to go live

You are the senior product designer and senior full-stack engineer of this website. The owner tried it with real news. The functions are right, but the Quick view is crowded and ugly, and the site is not attractive enough yet.

Read first: `web/BRIEF.md`, `web/README.md`, `AGENTS.md`. This file wins where they differ.

**The design is decided.** Open the pages in `web/design/` in a browser and build that look:

| File                                  | Shows                    | Best width      |
| ------------------------------------- | ------------------------ | --------------- |
| `today-full.html`                     | Today, Full view         | 1440 px         |
| `today-quick.html`                    | Today, Quick view        | 1440 px         |
| `story.html`                          | One story                | 1440 and 390 px |
| `today-urdu.html`                     | Urdu only, right to left | 1440 px         |
| `today-dark.html`                     | Dark mode                | 1440 px         |
| `phone-full.html`, `phone-quick.html` | Today on a phone         | 390 px          |

They are the goal, not code to copy: invented news and pictures, no logic, simple markup. Measure sizes and spacing in them with the browser tools. On a phone, `phone-*.html` wins over the desktop files. Forget any older `design-target.html`.

## 1. Rules

- Folder `news-agent-web`, branch `web-app`. Check both first.
- **Commit on this computer only. Do not push, merge or deploy until the owner writes "push".**
- Change only `web/`, `server/`, `tests/integration/web-api.test.js`, `tests/integration/server.test.js`. Another agent works on the news system in `main`.
- Never open, print or change `.env` or `.env.local`. Never run `npm run live` or anything with `--neon`. Never create accounts.
- The owner may have the site open on ports 3000 and 4200. Do not stop it. Use other ports.
- Never commit real news, or screenshots of it.
- Keep every function that works now, and every existing test. Change a test only when the design changed on purpose, and say which.

Work in the order of the sections: structure, design, details, hosting. Commit after each one, with all tests passing.

## 2. Structure first, without changing how the site looks

The code works, but some files do too many jobs: `story-spread` draws every kind of story, `browse` is five pages in one, `base.scss` has 500 lines, and `queries/reader.js` mixes home, story and headlines. Split them.

```text
server/
  app.js            builds the Express app from the routes
  server.js         starts it on this computer
  worker.js         starts it on Cloudflare (section 5)
  routes/           home, stories, headlines, editions, sources, health
  queries/          home, stories, story, headlines, editions, sources
  http/             input checks, errors
  db/               read-only connection, check of the database version

web/src/app/
  core/             api, models, settings, reading, format
  layout/           header, section menu, phone bar, settings menu
  shared/           story-lead, story-card, story-row, section-header,
                    picture, save-button, switch
  pages/            today, section, story, headlines, search, archive, saved
web/src/styles/     tokens, base, typography, print
```

- **Backend:** a route checks the input and sends the answer. A query file only talks to the database. No SQL in routes, no `req` or `res` in queries.
- **Frontend:** only `core/api` calls the server. Pages load data and place components. Shared components get inputs and never load data.
- One job per file. A template or style file over 150 lines is a sign to split it.
- No new library, no clever patterns, plain names. The owner is learning from this code.
- Explain the structure in `web/README.md` in at most one page.

## 3. The new design

**Idea:** a calm newspaper with a lot of white space, large pictures and one colour per section. No boxes or shadows around stories. Space and pictures separate them.

### Sizes and space

- Content is at most 1200 px wide including 64 px side space (20 px on a phone).
- 72 to 88 px above and below a section on a desktop, 40 px on a phone. 44 to 48 px between rows of stories. Never make these smaller to fit more news.
- Newsreader for headlines and text, IBM Plex Sans for buttons, times and menus, Noto Nastaliq Urdu for all Urdu.
- Main headline up to 46 px. Large story 34 px. Normal story 20 to 25 px. Text 18 to 20 px. Nothing below 15 px, except the labels in the phone bar (13 px).
- Urdu headlines are at least 16 px with a line height of 2 or more, and start 10 to 18 px below the English.
- Pictures are 3:2 or 4:3 with a corner of 4 px.

### Section colours

| Section       | Colour    | Tint      | Dark: colour | Dark: tint |
| ------------- | --------- | --------- | ------------ | ---------- |
| Pakistan      | `#0B5D43` | `#E3EFE9` | `#6FCBA6`    | `#17302A`  |
| World         | `#1C4F7C` | `#E3ECF4` | `#8FBDE6`    | `#182B3B`  |
| Business      | `#7A5200` | `#F4ECDA` | `#E0B45C`    | `#31290F`  |
| Technology    | `#58409A` | `#ECE8F6` | `#BBA9EE`    | `#282140`  |
| Sport         | `#A03A12` | `#F8E8E0` | `#F2A07F`    | `#3A2119`  |
| Entertainment | `#93285E` | `#F6E4ED` | `#EC9BC3`    | `#381D2B`  |

Contrast was checked. Use the colour for the section name in both languages, its "All stories" link and the section label on a story. Pakistan stands on its tint across the full width of the window. Business and Technology stand on `#F6F8F7`, the rest on white. Everything else stays in the existing neutral colours. The same colour is used on the section page and the story page.

### Today, Full view (the default)

1. **Main story:** large picture, and beside it the section, headline and description in both languages, and time.
2. **Four important stories** in one row, each with a picture.
3. **Pakistan:** one large story, beside it three stories with a small picture on the right, then three stories without pictures.
4. **World:** three equal stories with pictures, then three without.
5. **Business and Technology** beside each other: one story with a picture and two more below.
6. **Sport, then Entertainment:** picture on one side, text on the other. The second one is mirrored. The picture starts at the same height as the text and is about as tall as it.
7. If the edition has more stories for a section, add rows in the same style. A normal email with 30 stories must appear completely. Everything else is behind the "All" link.

### Today, Quick view

- The section name, its Urdu name and the "All" link stand in a column on the left. The stories stand on the right in three columns.
- Each story has only a picture, headline, one sentence, Urdu headline and time.
- At most 6 stories in Pakistan and World, 3 in the others. On a phone 3 in each.
- Never one long list of 60 stories.
- **Start everybody in Full view once after this update**, because an old saved choice may still say Quick.

### Widths between desktop and phone

- From 700 to 1100 px: the four important stories are two by two, Quick has two columns, and the main story has its text below the picture. The menu stays on one line and scrolls without a visible scroll bar.
- Below 700 px: the phone design, with the bar at the bottom. It stays at the bottom of the screen and never covers the last story.
- Above 1440 px the content stays centred. The tint still covers the full width.

### A description on every story

The reader must understand the news without opening the story page. The server already sends everything: `what_happened` (two or three sentences) and `why_it_matters`, in both languages.

- **Full view, large stories** (main story, the large one in Pakistan, the first one in each small section): the complete `what_happened` in English under the English headline, and in Urdu under the Urdu headline.
- **Full view, all other stories:** the first complete sentences of `what_happened`, up to about 170 characters, but always at least one whole sentence. In "Both" the description is in English and the Urdu headline follows. In "English" or "Urdu" it is in that language.
- **Quick view:** one whole sentence: `why_it_matters`, or the first sentence of `what_happened` when it is missing. If that sentence only repeats the headline, take the next one.
- **"Read here":** a quiet text button between the time and the save button, on every story except the large ones. It opens the complete `what_happened` and `why_it_matters` in both languages in the same place, and "Close" closes it. Only one story is open at a time, it works with the keyboard, and the page does not jump. The design does not show this button.
- A story without AI text shows the publisher's own summary in its language, with the name of the publisher.
- Never use dots or a line limit to cut a description. Never leave a gap when there is no description.

### No empty blocks, with any number of stories

- Two small sections with 3 or more stories each stand beside each other. Any other small section uses the full width, with the picture on one side and the text or more stories on the other.
- A section without stories is not shown.
- If a section has fewer stories or pictures than the design shows, use a smaller arrangement: one large story, or two or three equal ones. Never leave a hole in the grid.
- Test Today with 0, 1, 2, 3, 5, 8, 11 and 30 stories in a section, and with 0, 1, 2, 3 and 4 small sections.

### Stories without a picture

No grey box and no icon. In Quick, and in a row where the others have pictures, the headline stands in the section colour on a box with the section tint, in the same shape as a picture. See "Supreme Court" in `today-quick.html`. In lists the text uses the full width. A picture that fails to load changes to this form.

### Language and type

- "Both" stays: English headline and description first, then Urdu, both easy to read.
- "Urdu" mode is a complete right-to-left page: mirrored columns, Urdu menu, dates and labels, as in `today-urdu.html`.
- A story in one language is shown in that language with a short note. A card is never empty.
- Same fonts as now. No Urdu letter is cut or passes the edge.

### Top of the page

- Date, name and language. Below it one menu: sections on the left, Search, Archive and Saved on the right.
- One quiet row: the edition list, "12 new since 11:20 AM" and Full/Quick. A click on "12 new" shows only new stories, and "Show all" returns.
- A settings button for dark mode and text size stands after the language buttons. The design does not show it on the desktop: use the same icon as on the phone. On a phone the language is in this menu too.
- Every story has a save button at the right of its time.

### Other pages

Section, Headlines, Search, Archive and Saved are not drawn. Build them from the same parts, colours and spacing. Build Story as in `story.html`. A section page starts with one large story, then three columns. Archive shows each day with its editions and their lead headline. Empty pages say what the page is for.

## 4. Details to fix

1. The correct number everywhere. With "Show all" the button shows the total, not the number of new stories.
2. "When does this change?" in the settings menu: "Today shows the newest email. It changes after every email: 10 AM, 11 AM, 3 PM, 6 PM and 9 PM. Older stories stay on the section pages and in Archive."
3. Between two emails, important new stories appear on Today only as "Since the last email", with at most five.
4. The same story, or two stories about the same event (`event_id`), never appear twice on Today.
5. Text is never cut in the middle of a sentence or after "J.D.", "Rs.", "U.S." or "Dr.".
6. Menu, save button and cards work with keyboard and screen reader. Touch targets are at least 44 px.
7. Printing and PDF still work, for one story and for an edition.
8. First page at most 170 kB of compressed JavaScript. Pictures below the first screen load late. Nothing jumps while loading.

## 5. Ready to go live, but not deployed

The plan is Cloudflare Workers (free) with Cloudflare Access as the private login, and the live Neon database. Check the current official documentation of Cloudflare, Neon and Express before you write code.

1. `server/worker.js` runs the same `createApp()` with `httpServerHandler` and `nodejs_compat`. The built website is served as static files. Only `/api` reaches the Worker code, and unknown pages open `index.html`.
2. **Closed by default:** the Worker checks the Cloudflare Access token (`Cf-Access-Jwt-Assertion`) on every `/api` request: signature, issuer, audience and expiry. If the Access settings are missing, it answers 403. This check cannot be switched off by a request.
3. **Its own database user:** write the SQL for a Neon user `web_reader` that can only read the tables and views the website needs, and not `settings`, `run_log` or `alerts`. Every query stays in a read-only transaction. Test on PGlite or a local database that this user can read all pages and cannot read those tables or write anything.
4. Secrets are only Cloudflare secrets, never in a file, the build or a log.
5. The free plan allows about 10 ms of CPU time per request. Waiting for the database does not count. Keep answers small, and let the browser keep list answers privately for 60 seconds. Measure the time of every address, and say clearly what can only be measured after the first deployment.
6. Test it with `wrangler dev` on this computer with demo data and a test token: right token, wrong token, no token.
7. `web/HOSTING.md`: simple steps for the owner for the Neon user, Cloudflare account, secrets, Access with only his email address, first deployment, check, and how to go back. Every step says what he should see. He types passwords himself and never sends them in a chat.

## 6. Check and report

- Test descriptions of 40, 170 and 400 characters, only English, only Urdu and missing.
- Take full-page screenshots of `demo`, `demo:real` and a normal 30-story edition in Full and Quick, at 390, 820, 1440 and 1890 px, in English, Urdu and Both, light and dark.
- Put them next to the pages in `web/design/` at the same width. Fix every difference in spacing, size, colour and balance that makes yours look worse. Look from top to bottom, not only at the first screen.
- Look at the local real news too, if the database is available. Do not save those screenshots in Git.
- All tests, accessibility checks and the build must pass.

**Stop and report in simple English:** screenshots of Today (Full and Quick, 390 and 1440 px, Both and Urdu, one dark), one section page and one story, test results, the new structure in short, the CPU times, what is unfinished, and the last local commit. **Do not push.** Wait for the owner.
