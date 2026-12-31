// Saves the newest edition of the local database as tmp/preview.html, without sending anything.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { getEdition, listEditions, renderEdition } from '../server/queries/editions.js';
import { connectReadOnly } from './lib/database.js';
import { localDatabaseUrl, ROOT } from './lib/env.js';

const db = connectReadOnly(localDatabaseUrl());
try {
  const newest = (await listEditions(db, 1)).find(({ status }) => status === 'sent');
  if (!newest) {
    console.log(
      'No edition was sent from the local database yet. ' +
        'To see a new email without sending it: npm run run-now -- --mode=test --no-email',
    );
  } else {
    const { subject, html } = await renderEdition(db, await getEdition(db, newest.id));
    await mkdir(path.join(ROOT, 'tmp'), { recursive: true });
    await writeFile(path.join(ROOT, 'tmp', 'preview.html'), html);
    console.log(`Saved tmp/preview.html: ${subject}`);
  }
} finally {
  await db.close();
}
