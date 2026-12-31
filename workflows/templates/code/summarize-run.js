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
