# The Daily Brief: private news website

You are the senior product designer and senior Angular engineer for this website. Work as both: decide how it should feel to read, then build it cleanly.

The owner has now approved the interface of Part B in `NEXT-PHASE.md`. This file replaces its "only after approval" rule for this branch, and wins where the two differ. Hosting and deployment are not approved.

Read first: `AGENTS.md`, `NEXT-PHASE.md` (Part B), `docs/sources.md` (terms), `server/`, `database/migrations/`, `src/regions.js`, `config/categories.json`, `tests/integration/server.test.js`.

## 1. Working next to another agent

Another agent is changing the news pipeline in a different folder, on `main`. This folder is a Git worktree of the same repository. You work only here, on the branch `web-app`. Check both before you start, and stop if either is wrong.

| You may change                                                 | You must not change                                                                                   |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `web/` (new, everything for the website)                       | `src/`, `config/`, `prompts/`, `workflows/`, `templates/`                                             |
| `server/` (read-only API)                                      | `database/`, `scripts/`, `Dockerfile`, `render.yaml`, `compose.yaml`                                  |
| `tests/integration/web-api.test.js` (new) and `server.test.js` | root `package.json` and `package-lock.json`, `.github/`, all other tests, `docs/`, `*.md` in the root |

- `web/` has its own `package.json` and lock file. Write your notes and decisions in `web/README.md`.
- If you need a change in a forbidden file, write it in `web/README.md` under "Needed from main" and continue.
- Commit in small steps with clear messages. You may push, but only to the branch `web-app`: the first time with `git push -u origin web-app`, then with `git push origin web-app`. Push after each finished part, when its tests pass.
- Before every push, check that `git branch --show-current` says `web-app`, that `git diff --stat origin/main...HEAD` shows only allowed files, and that no password, `.env` file or real article is included.
- Never push to `main`, never force-push, and never switch this folder to another branch. The only merge you may do is `origin/main` into `web-app`. Never merge into `main`, open a pull request, deploy or create accounts.
- Never run `npm run setup`, `npm start`, `npm run stop`, `run-now`, `send-test` or `cloud-test`. They touch containers, Gemini or email.
- Never start anything with `--neon` or `npm run live`. Only the owner opens the live database.
- `.env` may exist in this folder with the live database address. Never open, print, copy, change or commit it. `.env.local` may exist here with the local database password: the server reads it, you never print or commit it.

## 2. The reader and the job

One person in Pakistan who reads English and Urdu, mostly on a phone, five short visits a day. The site must answer three questions fast:

1. **What is important right now?** Clear within ten seconds, without scrolling far.
2. **What is new since I last looked?**
3. **What is the full story, in the language I want?** One tap away.

It is a reading tool, not a dashboard or an app shop window. No tickers, carousels, pop-ups, infinite scroll, fake "live" badges, or numbers nobody asked for.

## 3. Technology

- Current stable Angular (22 at the time of writing). Check `angular.dev` for its current recommendations and for the Node versions it supports. Check `node -v` first and tell the owner if Node is too old.
- Standalone components, signals, lazy routes, strict TypeScript, strict templates, OnPush. Plain SCSS with CSS custom properties.
- No UI library, CSS framework, icon font, state library, analytics or external script. Small inline SVG icons only.
- Fonts are installed from npm and served by us, never loaded from another domain. Check that each licence is open.
- Everything calls the same-origin path `/api`. In development, the Angular proxy sends it to `http://127.0.0.1:3000`.

```text
web/
  src/app/core/      API client, types, settings, reading state
  src/app/shared/    small reusable components and pipes
  src/app/pages/     one lazy folder per page
  src/styles/        tokens, base, typography, print
  dev/               demo server and invented demo data
  e2e/               browser tests
```

Keep files small and names plain. Build a shared component only when it is used twice. The owner is learning, so the code must be easy to follow, with a short comment only where the reason is not obvious.

## 4. Data

### Two ways to run it

- **Demo (default):** `web/dev/` starts the real `createApp()` from `server/app.js` on an in-memory PGlite database, using the real migrations (see `tests/integration/database.js`). It needs no Docker, password or internet. Fill it with about 60 invented stories in both languages, 6 editions over 2 days, headlines and a poem. Invent people, companies and events, and mark the site "Demo data".
- **Real local data:** `npm run server` from the root, which reads the local database in a read-only transaction.

Never commit real articles, publisher texts or screenshots that contain them.

### What the database already gives you

`content_en` and `content_ur` are either `null` or an object: `headline`, `what_happened`, `why_it_matters`, `background`, `conflicting_reports`, and `reading` (a list of paragraphs, or `null`). Older stories have no `reading`, `country` or `world_region`.

Every one of these must look right: English only, Urdu only, no reading version, no image, no region, `is_ai: false`, one source, eight sources, a very long Urdu headline, an update with `what_changed`, a story that was joined into another one.

### API

Keep the existing answers working. Add only what is missing, with the same style as the existing code: parameterised SQL, checked input, GET only, tests in `web-api.test.js`.

| Address                     | Purpose                                                                                                                                             |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/home`             | Newest sent edition, plus good stories saved after it. If no edition was sent yet, use the newest stories, because the local database may have none |
| `GET /api/stories`          | Existing. Add filters: `region`, `country`, `topic`, `date`, and `sort=newest` or `important`                                                       |
| `GET /api/stories/:id`      | One story with its full text, sources, "Read also", earlier versions and related stories (same `event_id`). A joined story returns its main story   |
| `GET /api/headlines`        | Newest headlines from restricted sources, with filters. The summary only where `show_summary` is `true`                                             |
| `GET /api/editions`, `/:id` | Existing. The site shows only editions with status `sent`                                                                                           |

- Lists must not contain `reading`. Only the story page needs it. Small answers are also needed for the planned hosting, which allows about 10 ms of CPU time per request on the free plan.
- Never return error details, settings, email addresses, the run log or AI usage.
- Put the TypeScript types in one file and test them against real answers of the demo server.

## 5. Pages

| Page      | Address                    | Content                                                                                                                                                           |
| --------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Today     | `/`                        | Lead story, then Pakistan and World as the two main sections, then Business, Technology, Sport, Entertainment. Edition picker (10:00, 11:00, 15:00, 18:00, 21:00) |
| Pakistan  | `/pakistan`                | All saved stories, filter by subject and date                                                                                                                     |
| World     | `/world`                   | Grouped by region, filter by region and country                                                                                                                   |
| Category  | `/category/:id`            | The four smaller sections                                                                                                                                         |
| Story     | `/story/:id`               | See below                                                                                                                                                         |
| Headlines | `/headlines`               | Links to restricted sources, grouped by region                                                                                                                    |
| Search    | `/search?q=`               | English and Urdu, results update after a short pause in typing                                                                                                    |
| Archive   | `/archive`, `/edition/:id` | Choose a day, then an edition                                                                                                                                     |
| Saved     | `/saved`                   | Stories the reader kept, stored only in this browser                                                                                                              |

Filters, search text, page and language are in the address, so Back, refresh and bookmarks always work.

Story page, in this order: section and place, headline, time with "updated" if it is an update, what changed, image if there is one, short summary, reading version, "Why it matters", background, "Reports differ", sources, "Read also", related stories, earlier versions. Actions: save, print or PDF, copy link.

## 6. Functions that save time

- **New since your last visit.** Remember the last visit in the browser. Mark new stories, show how many there are, and offer "Show only new". Do not reset the marker on a simple refresh: use a gap of 30 minutes.
- **Quick view and Full view.** Quick shows headlines only, and each one opens in place to show the short summary. Full shows headline and summary.
- **Read stories** become quieter, never hidden.
- **Language:** English, Urdu or Both. One control, remembered. If a story is missing the chosen language, show the other one with a short note. Never show an empty space.
- **Text size** in four steps, and light, dark or system theme.
- **Keyboard on desktop:** `J`/`K` next and previous story, `Enter` open, `S` save, `/` search, `?` help. Never while typing.
- **Next story** at the end of a story, in the order of the section the reader came from. Back returns to the same scroll position.
- **PDF:** a print stylesheet for one story and for a whole edition, through the browser's print window. A4, both languages, page numbers where the browser supports them, source names with addresses. No menus or buttons.

Browser storage can be missing, blocked or full: then the site still works, only without memory.

## 7. Design

### Idea: one newspaper with two spines

An English newspaper opens from the left, an Urdu newspaper from the right. In "Both" mode on a wide screen, the story opens like that: English on the left page, Urdu on the right page, meeting at one thin centre line, with matching paragraphs level with each other. On a phone the same story is stacked, English first, or Urdu first if the reader prefers it. This is the one memorable element. Everything around it stays quiet.

Use it on the story page and the lead story. In lists, show the headline in the main language, and the other language smaller below it.

### Colour

Start from these tokens. They were checked for contrast. The accent is only for links, the active item and focus. "New" is only for new and updated stories.

| Token      | Light     | Dark      |
| ---------- | --------- | --------- |
| Paper      | `#F6F8F7` | `#101614` |
| Surface    | `#FFFFFF` | `#18211E` |
| Ink        | `#14201B` | `#E8EEEB` |
| Quiet text | `#54625B` | `#9DABA4` |
| Line       | `#D8DFDB` | `#2B3632` |
| Accent     | `#0B5D43` | `#6FCBA6` |
| New        | `#A8321E` | `#F2937F` |

### Type

- English headlines and reading text: **Newsreader**, made for reading news on screens.
- Interface and small text: **IBM Plex Sans**.
- Urdu, everywhere: **Noto Nastaliq Urdu**. Load it only when Urdu is shown.
- Nastaliq is tall and slopes down. Use a line height of at least 2.1 for text and 1.9 for headlines, about 10% larger than the English beside it, and never cut its marks with `overflow: hidden` or a fixed height. No letter-spacing, italics or capitals in Urdu.
- Reading width: 60 to 70 characters in English. Body text at least 17 px on a phone.

### Layout

- Phone first, from 360 px. A slim top bar with name, search and settings, and a bottom bar with Today, Pakistan, World, Headlines and More. Touch targets at least 44 px.
- Desktop: the lead story, then Pakistan and World side by side as two equal columns, then the smaller sections. Use space and thin lines to separate stories, not a grid of identical boxes with shadows and round corners.
- Importance is shown by size and position. The most important story in a section is larger. All others stay compact.
- Images: only on the lead story, the first story of each main section and the story page. Every layout must also look complete without images, because many stories have none or the link is dead. Load them directly from the address with a fixed ratio, `loading="lazy"` and no referrer. Never copy or store them.
- Movement is short and useful only, and off for `prefers-reduced-motion`.

### Words

Short and plain, in sentence case. Say what happened and what to do: "The news could not be loaded. Try again." An empty filter offers a button to clear it. Loading shows the shape of the page, not a spinner in an empty page. The interface itself is in English, with Urdu section names.

### Honesty

- AI stories: a small "Explained by AI from the linked sources" at the end of the story.
- `is_ai: false`: "Original text from `<source>`, not explained by AI".
- State or government sources carry their label everywhere.
- "Read also" and Headlines are only links, with a clear mark that they open another site.
- Times are Karachi time. Show "2 hours ago" for today, and the full date and time on the story page.

## 8. Quality

- **Accessibility (WCAG 2.2 AA):** correct landmarks and heading order, visible focus, full keyboard use, `lang` and `dir` on every piece of Urdu and English, mixed names and numbers isolated with `<bdi>`, use logical CSS properties (`margin-inline-start`, not `margin-left`), 200% zoom without loss, and colour never the only signal.
- **Security:** all text is untrusted. No `innerHTML` and no `bypassSecurityTrust…`. Only `http` and `https` links, opened with `rel="noopener noreferrer"`. No secrets or database addresses in the app. Add `noindex` and a strict Content Security Policy that allows images from `https:` and nothing else from outside. No login code: Cloudflare Access will protect the whole site later.
- **Speed:** at most 170 kB of compressed JavaScript for the first page, enforced as a build budget. No layout jumps from fonts or images. Old answers must never replace newer ones when the reader types or switches quickly.
- **Tests:** unit tests for time, language choice, "new since last visit" and storage failure. API tests for every address, including wrong input. Browser tests at 360, 768 and 1440 px for: open Today, read a story, change language, search in Urdu, save, open an old edition, use the keyboard, API not available. Include an automatic accessibility check. The root `npm test` must still pass.

## 9. Order of work

Steps 1 and 2 are done and pushed (`c9f61c5`). Later decisions of the owner win over sections 5 to 7: three columns from 1680 px, pictures and summaries in all lists, and a prepared place for videos.

Now: **Step 3, the final round.** Do A, B and C in this order. Push after each part.

### A. Bring in the newest news system

1. Save this file as `web/BRIEF.md` and commit it, so every computer has it.
2. Run `git fetch origin` and `git merge origin/main`. Expect no conflict. If there is one outside `web/` and `server/`, keep the version from `main`.
3. Run all tests of the root and of `web/`.

### B. Finish the website

- **PDF:** small pictures beside the text, several stories on each page, and never a headline without its text. English and Urdu side by side. The title is the date and time of the edition, not "Edition". A 30-story edition should need about 10 to 12 pages (now 26). Create one story PDF and one edition PDF, and look at them.
- **Phone, Today:** the first 4 stories of each section, then a button such as "Show all 10". Tablet and desktop show all. Print always shows all.
- **"Important (last 2 days)":** only stories from the last 48 hours, unless the reader chooses a date. Now old big stories stay on top for months.
- **Headlines:** only from sources that are switched on, from the last 48 hours unless a date is chosen, and the same title from the same source only once.
- **Country filter:** a list of countries that really have stories, not a text box.
- **Urdu position:** in "Both" mode Urdu headlines start at the right edge on every page. No Urdu letter may pass the column edge. It still happens in the lead at 1440 px and in the Archive title at 360 px.
- **Top of the page:** Full / Quick is in the same row as the title and the edition picker. On desktop, "More" opens only settings, because all pages are already in the menu.
- **Titles and Back:** every page and story has its own browser title. "Back" goes to the page the reader came from, and has its name.
- **Missing story:** "This story was not found", without "Try again".
- **Urdu times:** use صبح, دوپہر, شام and رات correctly.
- **Realistic demo:** add an edition with 30 stories, long headlines, missing pictures and stories without AI. Use it in the layout tests.

### C. Connect it to the real news

The website and the email read the same database. The news system writes, the website only reads.

- **One command for the owner:** `npm run live` in `web/` starts `server/server.js --neon` and the website together, waits until the API answers, and stops both with Ctrl+C. `npm run local` does the same with the local database. If port 3000 or 4200 is busy, say so clearly. You write `live`, but never run it.
- **Only reading:** keep the read-only transaction. Add a test that proves the API cannot change data.
- **Older database:** the live database gets migration 004 on 30 December. If its columns are missing, the server stops at start with one clear sentence: "The database is older than this website. Deploy the news system first."
- **Older stories:** stories from before that day have no reading version, country or region. Test them: no empty boxes, and World shows them under "Other".
- **New edition while the page is open:** when the reader comes back to the tab after 10 minutes or more, check once for a newer edition and show a small "New edition: 3:00 PM" button. Never replace the page while somebody is reading, and do not check in the background, because it keeps the free database awake.
- **Same as the email:** a test compares one edition. The website shows the same stories, lead, order, sources and "Read also" links as the edition in the database.
- **Local real data:** if Docker and the local database are on this computer and up to date, try every page with `npm run local`. If not, skip it and say so. Never save screenshots of real news.
- **Useful errors:** the server writes the kind of database error to its own window (for example "column does not exist"), never an address, password or article text. The website shows only the simple message.

STOP. Push to `web-app` and report in simple English: what works, screenshots of Today at 360 and 1440 px with the 30-story demo, both PDFs, test results, the last commit, what is unfinished, and "Needed from main".

Not now: hosting, Cloudflare, login, push messages, comments, accounts, reading aloud, Guardian articles, links in the email.

## 10. Finished when

- `cd web`, `npm ci`, `npm run demo` opens the complete site on a clean computer without Docker or passwords.
- Every page works on a phone and a desktop, in English, Urdu and both, in light and dark.
- Every unusual story in section 4 looks right.
- Only the allowed files changed: show `git diff --stat origin/main...web-app`.
- The website is ready to show the live news with one command, `npm run live`, which only the owner starts.
- All tests pass, everything is pushed to `web-app`, and nothing was pushed to `main`, merged or deployed.
