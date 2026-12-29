# The Daily Brief

From the news-agent-web worktree root, run `npm --prefix web ci` followed by `npm --prefix web run demo`. The root start script belongs to the news pipeline.

Step 1 is a local reading demo. Run these commands in web/ with Node 24.19 and npm.

```sh
npm ci
npm run demo
```

Open http://localhost:4200. The demo starts the API on 127.0.0.1:3000 before launching Angular. Stop both with Ctrl+C. The first install needs the npm registry. If the repository dependencies are absent the launcher installs them from the root lockfile with lifecycle scripts disabled. Subsequent runs use local packages.

Six fictional editions simulate a complete publishing day through 21:00 Karachi time and the previous evening. Times may be ahead of the wall clock. Ten story patterns rotate through six fictional places. The lead has a longer reading version. Source links use example.org. Only the demo adapter adds home and story detail to the existing Express app. Its PGlite database disappears on exit.

The wide layout pairs paragraphs by index. The narrow layout stacks translations. Theme and language use browser storage when available. Newsreader, IBM Plex Sans and Noto Nastaliq Urdu are self-hosted under SIL OFL 1.1.

Run npm run build and node --test dev/api.test.js. With the demo running, node e2e/design.js uses local Edge and writes ignored screenshots to shots/. Set BROWSER=chrome for Chrome.

## Pictures and video

The demo API generates seven SVG illustrations locally. Story 56 has a deliberately missing picture. External images use HTTPS without a referrer. A video player appears only after a click. Browser checks intercept the invented test ID before any network request.

## Needed from main

Save an optional video per story version and return it in list and detail responses. Use null when absent. Otherwise store youtube_id (exactly 11 ASCII letters, digits, underscores or hyphens), title and channel as plain text from a verified source. Do not store embed code or player URLs. Never attach media to restricted headlines.

Before real data use, agree ownership of server/ and integrate the two GET routes in dev/reader.js with input validation and API tests. The demo is intentionally isolated. Search, headlines, archive pages, saved items, print, advanced settings, accessibility audit and compressed bundle enforcement belong to Step 2.

With the local demo running, use `node e2e/layout.js` for the screen matrix, `node e2e/sections.js` for enlarged text and `node e2e/media.js` for offline video and picture checks. Run `npm test` for component and media unit tests.
