// Each step continues after an error, so one broken step cannot stop the email. The errors are
// collected here.
const steps = {
  collector: 'Collect the news',
  editor: 'Edit with AI',
  publisher: 'Publish the edition',
  maintenance: 'Do maintenance',
};
const details = {};
let failed = false;
for (const [name, node] of Object.entries(steps)) {
  if (!$(node).isExecuted) continue;
  const result = $(node).first()?.json ?? {};
  if (result.error || result.status === 'failed') failed = true;
  if (result.error)
    details[name] = { error: String(result.error.message ?? result.error).slice(0, 500) };
  // The other fields of maintenance are the alert email itself, with the address.
  else details[name] = name === 'maintenance' ? { alerts_sent: result.alerts_sent ?? 0 } : result;
}
// The cards for the website: only the numbers, and an error from checking or saving.
if ($('Check the website cards').isExecuted) {
  const checked = $('Check the website cards').first()?.json ?? {};
  let saved = {};
  if ($('Save the card checks').isExecuted) saved = $('Save the card checks').first()?.json ?? {};
  const error = checked.error ?? saved.error;
  if (error) {
    failed = true;
    details.cards = { error: String(error.message ?? error).slice(0, 500) };
  } else details.cards = { checked: saved.checked ?? 0, shown: saved.shown ?? 0 };
}
const { date, slot, is_due } = $('Decide which edition is due').first().json;
details.edition = is_due ? `${date} ${slot}` : 'none due';
return [
  {
    json: {
      run_id: $('Start the run record').first().json.run_id,
      status: failed ? 'failed' : 'success',
      details,
    },
  },
];
