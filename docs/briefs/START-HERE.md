# Two jobs: fix the email news, then build the new website design

You are the senior engineer of this project. Do **Part 1 first and completely**, then Part 2. They live in two folders of the same repository:

|             | Part 1: email news                                                                                                | Part 2: website                                                                            |
| ----------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Folder      | `news-agent`                                                                                                      | `news-agent-web`                                                                           |
| Branch      | `main`                                                                                                            | `web-app`                                                                                  |
| Change only | `src/`, `prompts/`, `templates/`, `workflows/templates/`, `config/`, `tests/`, `docs/`, a new migration if needed | `web/`, `server/`, `tests/integration/web-api.test.js`, `tests/integration/server.test.js` |
| Push        | Yes, to `main`, when all checks pass                                                                              | **No. Commit on this computer only**                                                       |
| Deploy      | Never. The owner does it                                                                                          | Never                                                                                      |

## Rules for both parts

- Before each part, check the folder, the branch, `git status` and `git log -3`. If somebody already started this work there, continue from it. Do not start again, and do not delete changes you did not make.
- Never mix the two branches. Never merge, never force-push, never open a pull request.
- Never open, print, change or commit `.env` or `.env.local`. Never write a key or password in a chat, log or file.
- Never use the live database. Never commit real news texts or screenshots of real news.
- Read `AGENTS.md` first. All existing tests stay, unless a rule below changes them on purpose.

---

# Part 1: email news (`news-agent`, `main`)

## What was wrong

The real 3 PM email of 30 December was sent well: 28 stories, 25 with AI text. But a reader sees these mistakes:

- 5 of the 10 stories under Pakistan were foreign: the Kremlin, the US Congress, US oil, Nigeria and South Korea. Gemini had sorted all of them, so the title rule in `isFromAbroad` was never used. That rule also does not know Nigeria and South Korea in Urdu.
- One story, about Mashrafe Mortaza, was in the email twice.
- One event, an agreement of Saudi Arabia and the Gulf states, was in two sections.
- The first story mixed two events: the Rocha case and the attacks on Cuba.
- Two NASA picture posts were in Technology as news.

## Fix these nine points

1. **Last check of the section.** After a story is written, decide its section again in code, from `place`, `country` and the names in the text. If the main event is outside Pakistan and Pakistan, its government, citizens or teams are not part of it, the story is World, with the right country and region. If Pakistan takes part, it stays in Pakistan, also when it happens abroad. Do this before the final choice of stories, so the free place goes to another Pakistan story.
2. **Know all countries.** Use one list of all countries, their people and capitals in English and Urdu, for stories with and without AI. Do not write a few names by hand. Test words with two meanings, such as Jordan, Georgia, Chad and چین.
3. **No story twice.** Compare the final stories of the email with each other, in all sections, also between English and Urdu: same event, same person and action, same numbers. Keep the better one and add the links of the other one to it.
4. **No mixed events.** One story is about one main event. A second event may be named only when a source of this story connects them. Check it for the first story of the email in particular. If the check fails twice, use another story as the first one.
5. **At most two stories about one subject in the whole email**, not in each section.
6. **No picture posts.** Posts such as "Image of the day", or a picture with a description and no new event, are not news.
7. **Joined stories.** When stories are joined, the section, country and place come from the newest report about the main event.
8. **No "Worldwide" as a place.** Use a real place, or leave it out.
9. **Different numbers of deaths.** When reports give different numbers, use the newest official number. If another report has a higher number, say in one short sentence that it reports more, with its name.

The short text of every story must also be clear alone: who, what, where, when and the result. The website now shows it directly under the headline. If a source has only one fact, one sentence is enough. Never fill it with empty words.

Do not change: the limits for Gemini, the times of the emails, the sources, the rules for restricted publishers and the rule for claims.

## Check

- Write a test for every point, with invented texts that have the same form as the mistakes above.
- Run `npm run build`, `npm test` and `npm run test:pipeline`.
- Send **one** real TEST email with `npm run send-test`, with at most 35 Gemini requests. Not between 17:45 and 18:15, nor between 20:45 and 21:15 Karachi time.
- Read that email yourself, story by story, in both languages. Write a table: story, section, right or wrong, reason. If something is wrong, fix it. A second TEST email is allowed only then.
- The complete run must stay under 450 seconds.
- Update `docs/progress.md` and `docs/decisions.md`. Commit and push to `main`. **Do not deploy.**

**Report Part 1 now, before you start Part 2:** the commit, test results, the table, seconds, memory, Gemini requests, and what is still not perfect. Then continue with Part 2 without waiting.

---

# Part 2: website (`news-agent-web`, `web-app`)

Read `web/WEB-LIVE.md` completely and do all of it, with the pages in `web/design/` as the goal. It has its own rules, checks and report.

**Do not push Part 2.** Stop after the report and wait until the owner writes "push".
