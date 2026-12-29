# Learn n8n with this project

Start with `npm start` and open http://127.0.0.1:5678. A workflow is a chain of nodes. Each node gets a list of items, does one thing and gives a list of items to the next node. Click a node after a run to see its input and output.

**Try it:** open `00 Main` and press **Execute workflow**. In the editor this is always a test run: you get a real email labelled TEST, and nothing is marked as sent.

## Ideas you will see often

- `{{ $json.name }}` is a field of the current item. `$('Node name').first().json` reads the output of an earlier node.
- **Postgres** nodes use `$1`, `$2` in the SQL. The values are in *Query Parameters*. Never paste values into the SQL itself.
- **Error output**: some nodes have *On Error: Continue*. The workflow goes on, and the next node sees a field called `error`.
- **Execute Sub-workflow** runs another workflow and waits for its result.

## 00 Main

1. **Start**: the start button. The cloud starts the workflow here too.
2. **Start the run record**: writes a row in `run_log`, and finds out if this is a real run or a test.
3. **Collect the news**: runs `01 Collector`.
4. **Load the schedule**: reads the edition times and the editions of the last days.
5. **Decide which edition is due**: compares them with the clock. An edition that is less than 3 hours late is still sent, unless a newer one is due.
6. **Mark missed editions**: older ones become `skipped`.
7. **Is an edition due?**: if not, go to step 12.
8. **Pass the edition to editor**: passes the edition date and slot so the editor applies the same freshness window as the publisher.
9. **Edit with AI**: runs `02 AI Editor`.
10. **Pass the edition on**: replaces the item with the date and time of the edition, because the publisher needs them.
11. **Publish the edition**: runs `03 Publisher`.
12. **Is this a real run?** and **Do maintenance**: runs `04 Maintenance`, not in tests.
13. **Summarize the run** and **Save the result**: collects the result of each step and saves `success` or `failed`.

## 01 Collector

1. **Load the enabled sources**: one item per feed.
2. **Download the feeds**: 5 at a time, 20 seconds each. It has two outputs: success and error.
3. **Try once more**: only the failed feeds.
4. **Both tries together**: a Merge node waits for both paths and joins the items.
5. **Clean the articles**: reads the XML, removes HTML and old items. It gives one item per source, with its articles or its error.
6. **Save new articles**: `ON CONFLICT DO NOTHING` ignores known articles. It also counts failures in a row.
7. **Summarize**: numbers for the run record.

## 02 AI Editor

Three stages, one per coloured note.

1. **Load new articles**: compares titles inside PostgreSQL with `pg_trgm`, which counts equal groups of three letters.
2. **Group and rank**: auto-merges only when titles are almost identical (including word order) and their numbers and direction words agree in English and Urdu. Other similar AI-allowed articles stay separate and receive hints (`similar_articles`, `probably_same_as_story`) for Gemini. Restricted (`headline_only`) articles are never hidden as repeats. Multiple feeds from one publisher count as one source, and breaking news ranks above lists, yearly round-ups and trivia.
3. **Anything to sort?**, **Split into batches**, **For each batch of articles**: a Loop node. *loop* gives the next batch, *done* continues when all are finished.
4. **Load recent stories**, **Prepare the sorting question**, **Ask Gemini to sort**: the question contains articles (with any similarity hints) and recent stories, each with a number.
5. **Use the answer or a simple rule**: without an answer, each group becomes its own story (only auto-merged links count as repeats, and list/trivia titles are scored weak).
6. **Save the stories**, then back to the loop.
7. **Load the stories that need text**, **Choose the stories**: fresh stories within the edition's age limit (18 h for 10:00, 8 h for other editions, 24 h only for importance 8+) with importance at least `min_importance`, ordered by importance combined with age and editorial priority, at most 12, never padded with old or weak news.
8. **For each batch of stories**, **Prepare the writing question**, **Ask Gemini to write**: English and Urdu together (`why_it_matters` is optional and omitted when it only repeats the story).
9. **Use the text or the original**, **Save the texts**: without an answer, the original headline and summary are saved and marked as not explained by AI.
10. **Summarize**.

## 03 Publisher

1. **Claim the edition** and **Is it ours?**: the database changes the edition to `sending` for one run only.
2. **Load the content** and **Build the email**: chooses fresh, important stories (combining importance with age, never filling places with old or weak news), adds fresh headlines (with unchanged publisher RSS summaries up to 300 chars only where terms allow) and at 21:00 a poem (Ghalib or Iqbal), and makes HTML and plain text.
3. **Send the email**: Gmail. *On Error: Continue*, so we can look at the result.
4. **Was it accepted?**: Gmail gives a message number when it accepts an email.
5. **Mark as sent** saves what was in the email. **Mark as failed** never leads to a second try, because the email may have arrived.

## 04 Maintenance

1. **Close stuck runs**: a run that stopped halfway becomes `failed`.
2. **First run today?** and **Delete old data**: articles after 90 days, logs after 14.
3. **Find problems**: writes alerts. The database allows one per problem per day.
4. **Load unsent alerts**, **Any alerts?**, **Send the alerts**, **Mark alerts as sent**: one email for all of them.

## 05 Ask Gemini

Used twice by the AI Editor, so the rules for Gemini are in one place.

1. **Reserve a request**: counts the request first. No number back means: do not ask.
2. **Wait a moment**: 7 seconds, or 30 before a second try.
3. **Call Gemini**: an HTTP Request node. The key is in the credential, not in the workflow.
4. **Check the answer**: valid JSON, known numbers, right language, no links.
5. **Save the result**, **Finished?**: a wrong answer goes back to step 1 once. `$runIndex` counts how often a node has run.
6. **Return the answer**.

## Change something

1. Change it in the editor and test it.
2. `npm run export-check` shows which nodes are different.
3. Copy the change to `workflows/templates/`. Code is in `code/`, SQL in `sql/`, shared logic in `src/`.
4. `npm run build`, `npm test`, `npm start -- --overwrite`.
