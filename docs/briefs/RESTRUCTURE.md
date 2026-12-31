# Restructure: make the repository easy to read

You are the senior engineer of this project. The owner wants to open any folder and understand it at once. This job changes where code is and how it is written, not what it does.

Measured on main at 3ce2af9:

- `web/`: 40 components. 15 have their HTML and CSS inside the `.ts` file. 32 have no spec file. 9 share a folder with another component.
- Root code: 97 files are not formatted, with 1,257 lines longer than 120 characters, some longer than 300.
- `src/`: 22 files in one flat folder. `ai-schema.js` does six jobs.
- Briefs and old prompts lie in the root and in `web/` between the code.

## Rules

- Work on a new branch `structure`, made from the newest `main`. Push only to `structure`. Never push to `main`, merge, force-push or deploy.
- No change of behaviour. Emails, pages, API answers, database, settings, prompts, selectors (`brief-*`), CSS class names and addresses stay the same. If you find a bug, write it in the report and do not fix it here.
- Do not add features or change the design.
- Use `git mv`, so that the history of a file stays. Do moving and rewriting in different commits.
- Never open, print or commit `.env` or `.env.local`. Do not use the live database or real Gemini, and send no email.
- Applied files in `database/migrations/` never change, not even their spaces.
- Never edit `workflows/dist/` by hand. Run `npm run build`.
- After every step: run its checks, commit, push to `structure`. Go on only when all are green.

## Step 0: Record how it is now

- Check the branch, `git status` and `git log -3`. If there are changes you did not make, stop and tell the owner.
- Run all tests once and write down the results.
- Take "before" pictures of both demos (`demo` and `demo:real`) with a fixed clock: Today Full and Quick, World, Headlines, Archive, Search, Saved and one story, at 390, 768, 1440 and 1920 px, in English, Urdu and Both, light, plus Today in dark mode. Save them in the ignored folder `web/shots/before/`.
- Write down the size of the first page.

## Step 1: Format everything

- Root: add `prettier` as a development dependency with the same version as in `web/`, a `.prettierrc.json` with the same rules (`singleQuote: true`, `printWidth: 100`), and the scripts `format` and `format:check`.
- Root `.prettierignore`: `web/`, `workflows/dist/`, `database/migrations/`, `package-lock.json`, `*.md`, `templates/newsletter.html`, `.env*`. The web folder keeps its own settings and also gets formatted; 6 files there are not formatted now.
- Add an `.editorconfig`: UTF-8, LF, 2 spaces, new line at the end.
- Then break up by hand what Prettier leaves on one line:
  - one statement per line, and one property per line in larger objects
  - no nested `? :` over several conditions: use `if` or a small function with a name
  - long chains of `.filter().map()...`: one call per line, or a named step in between
  - comments at most 100 characters per line
  - SQL in `workflows/templates/sql/`, `server/queries/` and tests: each clause (`SELECT`, `FROM`, `JOIN`, `WHERE`, `ORDER BY`) and each longer column list on its own lines
- Allowed longer lines: regular expressions, word lists, URLs and invented news texts in tests and demos. Split a very long regular expression into named parts only when a test proves that the result is the same.
- Commit pure formatting alone, and add its commit number to `.git-blame-ignore-revs`.

The bundler `scripts/lib/workflow-build.js` accepts only `import { name } from '...'` and `export` in front of a declaration. Imports over several lines work.

Checks: `npm run format:check`, `npm run build`, `npm test`, `npm run test:pipeline`.

## Step 2: Four files for every component

Every component has its own folder with exactly these files:

```text
story-card/
  story-card.component.html        only HTML
  story-card.component.scss        only styles
  story-card.component.spec.ts     only tests
  story-card.component.ts          only TypeScript
```

- No `template:` and no `styles:` in any `.ts` file, also not for a very small component. Move these 15: `footer`, `language-choice`, `reports`, `two-languages`, `video`, `main-section`, `pair-section`, `wide-section`, `feature`, `icon`, `load-error`, `pager`, `picture`, `save-button`, `switch`.
- No `style="..."` in HTML. A value that is calculated may use `[style.--name]`.
- Every component has its own `.scss`, listed in `styleUrl`. The shared list styles become a partial that a page uses with `@use`. A component that needs no styles of its own gets a file with one comment that says so.
- Directives have a folder with `.directive.ts` and `.directive.spec.ts`.
- In a `.ts` file the order is: inputs and outputs, injected services, state (`signal`, `computed`), constructor and effects, public methods, private methods.
- In HTML, one attribute per line when there are more than two. No logic that is longer than one simple condition: put it in a `computed` with a clear name.

Spec files. 32 components, `shortcuts.directive.ts`, and these files have none: `api`, `filters`, `format`, `links`, `pictures`, `saving`, `screen`, `sections`, `settings`, `stay-put`, `menu`. Write real tests for what each one does: what it shows for its inputs, what happens on a click, what it shows when a picture, a language or the data is missing. A test that only says "should create" does not count.

Checks in `web/`: `npm run format:check`, `npm test`, `node --test dev/api.test.js`, `npm run build`.

## Step 3: Clear folders for the website

```text
web/src/
  index.html
  main.ts
  styles/
    tokens.scss  base.scss  typography.scss  print.scss
    _list-page.scss                   shared by the list pages
  app/
    app.component.html / .scss / .spec.ts / .ts
    app.config.ts
    app.routes.ts                     the list of all pages
    app.routes.spec.ts

    core/                             used by the whole site, draws nothing
      models/                         the shape of the data
        story.model.ts  edition.model.ts  headline.model.ts  home.model.ts
      services/                       state, and talking to the server
        api.service.ts  settings.service.ts  reading.service.ts  saving.service.ts
        pictures.service.ts  screen.service.ts  menu.service.ts  filters.service.ts
        edition-watch.service.ts  stay-put.service.ts
      utils/                          small functions without state
        arrange.util.ts  story-text.util.ts  sentences.util.ts  format.util.ts
        links.util.ts
      constants/
        sections.constants.ts
      interceptors/
        demo.interceptor.ts           the code that is inside app.config.ts now

    layout/                           what stands around every page
      header/  section-menu/  settings-menu/  language-choice/  phone-bar/  footer/

    features/                         one folder for each page of the site
      today/
        today.component.html / .scss / .spec.ts / .ts
        components/                   parts that only Today uses
          full-view/  quick-view/  main-section/  wide-section/  pair-section/
      story/
        story.component.html / .scss / .spec.ts / .ts
        components/
          two-languages/  reports/  video/
      section/                        Pakistan, World and the other categories
      headlines/
      search/
      saved/
      archive/
      edition/                        one old edition, now inside archive/

    shared/                           parts that several pages use; they never load data
      components/
        story/                        everything that shows one story
          story-lead/  story-card/  story-row/  story-grid/
          story-title/  story-text/  story-meta/  feature/
        ui/                           small general parts
          picture/  icon/  pager/  switch/  save-button/  load-error/
          section-header/  tools/
        print-stories/
      directives/
        shortcuts/

    testing/
      open-page.ts                    help for tests, now pages/testing.ts
```

- A spec file always lies beside the file it tests.
- File names and class names match: `settings.service.ts` contains `SettingsService`, `story.model.ts` contains `Story`. Rename the classes everywhere.
- The functions of `api.ts` become methods of `ApiService`. It stays the only file that calls the server. `httpResource` must still be created where Angular allows it.
- Add path names in `tsconfig.json` and the test settings: `@core/*`, `@layout/*`, `@features/*`, `@shared/*`. Use them for imports from another area, and `./` inside the same feature. No `../../../`.
- Do not add `index.ts` collections: they hide where code is and can make the first page larger.
- Feature folders are the modules of this site. Keep standalone components and lazy loading. Do not add `NgModule`: Angular 22 does not need it.
- A feature never imports from another feature. What two features need goes to `shared/` or `core/`.
- Update every place that names an old path: `tsconfig.json` (it excludes `pages/testing.ts`), `tsconfig.spec.json`, `angular.json`, `web/e2e/`, `web/dev/`, `web/README.md`.

One test that keeps the order. Add `web/dev/structure.test.js` (Node, no new package). It fails with a clear message when:

- a component does not have its `.html`, `.scss`, `.spec.ts` and `.ts`, or its folder contains another component outside `components/`
- a `.ts` file contains `template:` or `styles:`
- a file in `shared/` uses `ApiService`, or a feature imports another feature

Checks: those of step 2, `node --test dev/structure.test.js`, `node e2e/run.js`, `npm run test:cloud`. Take the pictures of step 0 again and compare them automatically, pixel by pixel. No picture may be different. The first page may grow by at most 3 kB.

## Step 4: Clear folders for the news system

```text
src/
  text/       normalize.js  check-text.js
  feeds/      feed.js  robots.js  agency.js  article-reader.js  article-text.js
  matching/   dedupe.js  match.js  same-story.js
  places/     countries.js  regions.js  pakistan.js  story-place.js
  editions/   schedule.js  rank.js  edition-plan.js  edition.js  editor.js
  ai/         ai-request.js and the parts of ai-schema.js
  email/      email-render.js
```

First commit: only move the files and correct the paths in `src/`, `workflows/templates/code/`, `scripts/`, `server/`, `tests/` and the docs. Give `tests/unit/` the same folders.

Second commit: split the two largest files, without changing any rule in them:

- `ai-schema.js` into `allowed.js` (`onlyAiAllowed`), `sorting.js`, `joining.js`, `writing-schema.js`, `writing-validation.js` and `writing-facts.js` (places, people, deaths, claims)
- `editor.js` into `candidates.js`, `joins.js`, `texts.js` and `build-edition.js`

Take care: the bundler copies all imported files of a Code node into one text. Two files that end up in the same node must not declare the same name on the top level, also not a private one. `DAY_MS` and `storyTexts` already exist twice in `src/`. Add a unit test that bundles every Code node and checks that it is valid JavaScript without a name declared twice.

`server/` already has a clear structure (`routes`, `queries`, `http`, `db`). Only format it.

Checks: `npm run build`, `npm test`, `npm run test:pipeline`. With the same invented input, the email HTML and text before and after must be equal, byte for byte.

## Step 5: Documents

```text
README.md            what it is, how to start, a map of the folders, links to docs/
AGENTS.md            rules for coding agents
docs/
  architecture.md    one picture of the flow, and one paragraph for each part
  structure.md       every folder, what belongs in it, and "where do I put a new ...?"
  operations.md  sources.md  learn-n8n.md  decisions.md  progress.md
  briefs/            PROMPT.md  NEXT-PHASE.md  BRIEF.md  START-HERE.md  WEB-LIVE.md  RESTRUCTURE.md
web/README.md        how to start the website, its folders, its tests
web/HOSTING.md       stays: correct its folder to D:\Projects\news-agent\web
```

- Correct all links and `AGENTS.md`, which names `PROMPT.md` and `NEXT-PHASE.md` in the root. `web/design/` stays where it is.
- `docs/structure.md` is for a person who has never seen the project: short sentences, one tree for each area, and one example from click to database: which files answer when a reader opens `/world`.
- In `docs/operations.md`, "Going back" still names the old version `d5996d0`. The last live version before this evening's work is `5f78b18`. Write that the owner chooses the version that was live before.

## Step 6: Automatic checks on GitHub

In `.github/workflows/test.yml`, keep the read-only rights and use no secrets:

- job `news`: `npm ci`, `npm run format:check`, `npm test`
- job `website`, in `web/`: `npm ci`, `npm run format:check`, `npm test`, `node --test dev/api.test.js dev/structure.test.js`, `npm run build`

Some tests check this file. Change those tests only as far as the new jobs need it.

## Report, then stop

In simple English:

- the last commit on `structure`, and one line for each step
- a table: before and after for components with inline HTML or CSS, components without a spec, unformatted files, lines over 120 characters (with the reason for those that stay)
- all test results, the number of compared pictures and how many were different, the size of the first page, and the result of the email comparison
- the final tree of `web/src/app/` and `src/`
- bugs you found and did not fix, and anything you could not check

Do not merge and do not deploy. If you reach a limit, finish the current step, push it, and write in `docs/progress.md` where to continue.
