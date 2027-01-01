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
12. **Load the card headlines**, **Check the website cards** and **Save the card checks**: compare the headlines of BBC, DW, NPR and NDTV from the last two days with our stories, in code only (`src/matching/cards.js`). A headline about an event that has a story, or about the event of another card, gets `shown = false` in `headline_checks`. The website shows only the others. It runs in every run, after new articles and new stories.
13. **Is this a real run?** and **Do maintenance**: runs `04 Maintenance`, not in tests.
14. **Summarize the run** and **Save the result**: collects the result of each step, also the number of checked and shown cards, and saves `success` or `failed`.

## 01 Collector

1. **Load the enabled sources**: one item per feed.
2. **Download the feeds**: 5 at a time, 20 seconds each. It has two outputs: success and error.
3. **Try once more**: only the failed feeds.
4. **Both tries together**: a Merge node waits for both paths and joins the items.
5. **Clean the articles**: reads the XML, removes HTML and old items. It gives one item per source, with its articles or its error.
6. **Save new articles**: `ON CONFLICT DO NOTHING` ignores known articles. It also counts failures in a row.
7. **Summarize**: numbers for the run record.

## 02 AI Editor

Six stages, one per coloured note.

1. **Load new articles**, **Group and rank**: titles are compared inside PostgreSQL. Only almost identical ones are joined in code. All others go to Gemini with a hint. The result is a queue of batches.
2. **Take the next batch**, **Anything to sort?**, **Load recent stories**, **Prepare the sorting question**, **Ask Gemini to sort**, **Use the answer or a simple rule**, **Save the stories**, and back to the start. What Gemini forgot goes back into the queue once. After that a simple rule decides.
3. **Load the stories to join**, **Prepare the joining question**, **Ask Gemini to join**, **Plan the joins**, **Save the joins**: one question about all stories, because separate batches cannot see that two stories are one event.
4. **Load the stories that need text**, **Choose the stories**: the lead first, then the most important stories (equal ones by section in turn), then the stories that are not in this email.
5. **Read the articles**: more text from the feed, or from the article page where that is allowed. It exists only during this run. For that reason this workflow does not save its executions, and you cannot open an old one.
6. **Anything for this email?**, **Prepare the writing questions**, **Ask Gemini to write**, **Use the good texts**, **Save the good texts**: several questions at the same time. Every story is checked alone, and a refused one is saved with its reason in `story_refusals`.
7. **Any refused stories?**, **Prepare the second try**, **Ask Gemini once more**, **Use the text or the original**, **Save the last texts**: smaller batches, with the reason. A story for this email that still has no text gets the original text of one article, without photo captions. If nothing is left below the headline, it is not shown.
8. **Prepare the other questions**, **Any other stories?**, **Ask Gemini to write the others**, **Use the other texts**, **Save the other texts**: only now the stories that are not in this email, with one try. The others wait.
9. **Count the requests**, **Summarize**.

## 03 Publisher

1. **Claim the edition** and **Is it ours?**: the database changes the edition to `sending` for one run only.
2. **Load the content** and **Build the email**: plans the sections (`src/editions/edition-plan.js`), adds "Read also" links to restricted reports about the same event (`src/matching/match.js`, no AI), then more headlines, and at 21:00 a poem.
3. **Send the email**: Gmail. *On Error: Continue*, so we can look at the result.
4. **Was it accepted?**: Gmail gives a message number when it accepts an email.
5. **Mark as sent** saves what was in the email. **Mark as failed** never leads to a second try, because the email may have arrived.

## 04 Maintenance

1. **Close stuck runs**: a run that stopped halfway becomes `failed`.
2. **First run today?** and **Delete old data**: articles after 90 days, logs after 14.
3. **Find problems**: writes alerts. The database allows one per problem per day.
4. **Load unsent alerts**, **Any alerts?**, **Send the alerts**, **Mark alerts as sent**: one email for all of them.

## 05 Ask Gemini

Used by the AI Editor for every question, so the rules for Gemini are in one place. It gets a list of questions and gives one answer for each.

1. **Reserve a request**: counts each request first and chooses the model. No number back means: do not ask, because the limit or the time is used up.
2. **Keep the allowed questions**, **May we ask?**, **Wait a moment**.
3. **Call Gemini**: an HTTP Request node. It starts one question every 5 seconds. The key is in the credential, not in the workflow.
4. **Check the answers**: valid JSON, known numbers, right language, no copied text.
5. **Save the results**, **Questions for the backup model**, **Try the backup model?**: a question without any answer goes to the other model once. `$runIndex` counts how often a node has run.
6. **Return the answers**.

## Change something

1. Change it in the editor and test it.
2. `npm run export-check` shows which nodes are different.
3. Copy the change to `workflows/templates/`. Code is in `code/`, SQL in `sql/`, shared logic in `src/`.
4. `npm run build`, `npm test`, `npm start -- --overwrite`.
