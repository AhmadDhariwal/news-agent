// Finds claims of a government that only the government itself reports: about results, or about
// another country. Its own action, such as signing an order, is a fact.
import { countriesIn } from '../places/countries.js';
import { sentencesOf } from '../text/check-text.js';

const OWN_ACTION_EN =
  /\b(?:signs?|signed|orders?|ordered|proclaims?|proclaimed|imposes?|imposed|raises?|raised|increases?|increased|directs?|directed|cuts?|lowers?|lowered|lifts?|lifted|bans?|banned|ends?|ended|suspends?|suspended|appoints?|appointed|nominates?|nominated|vetoes|vetoed|announces?|announced|approves?|approved|issues?|issued|extends?|extended|adds?|added|launch(?:es|ed)?|opens?|opened|adopts?|adopted|fines?|fined|proposes?|proposed|updates?|updated|adjusts?|adjusted|starts?|started)\b/i;
const RESULT_EN =
  /\b(?:neutrali[sz]\w*|destroy\w*|eliminat\w*|defeat\w*|dismantl\w*|obliterat\w*|degrad\w*|success\w*|historic|record[- ](?:high|low|breaking)|sav(?:es|ed|ing) (?:lives|billions|millions|taxpayers)|creat(?:es|ed|ing) [\w, ]*jobs|protects?|protected|prevents?|prevented|deters?|deterred|stops?|stopped|threat(?:s|ens?|ened)?|sponsors? (?:of )?terror\w*|strengthens?|strengthened|restores?|restored|wins?|won)\b/i;
// "Ordered strikes that neutralized the program" claims a result, "signs order to eliminate" an aim.
const DONE_EN =
  /(?<!\bto )\b(?:neutrali[sz]|destroy|eliminat|defeat|dismantl|obliterat|degrad)\w*|\bsuccessful/i;
// Who says it: "White House says", "according to NASA", "White House: ...".
const SAYS_EN =
  /\b(?:says?|said|claims?|claimed|according to|accuses?|accused|calls|describes?|insists?|argues?)\b|^[^:]{3,40}:\s/i;
const SAYS_UR = /کے مطابق|کہنا|کہا|کہتے|دعو|الزام|بیان|^[^:：]{3,40}[:：]\s/;

const HOME_OF_SOURCE = { 'The White House': ['us'], NASA: ['us'] };

// The English text decides, because both languages say the same.
function isClaim(text, home) {
  if (DONE_EN.test(text)) return true;
  const abroad = (part) => countriesIn(part).some((id) => !home.includes(id));
  const found = OWN_ACTION_EN.exec(text);
  // "Trump raises tariffs on Canada" is an own action, "Canada raised tariffs" is a claim about it.
  if (found && !abroad(text.slice(0, found.index))) return false;
  return RESULT_EN.test(text) || abroad(text);
}

// True when a claim of the government stands in the headline or the first sentence without the name
// of who says it, in English or in Urdu.
export function hidesGovernmentClaim([english, urdu], articles = []) {
  const home = articles.flatMap(({ source }) => HOME_OF_SOURCE[source] ?? []);
  const partsOf = ({ headline, what_happened }) => [
    headline,
    sentencesOf(what_happened ?? '')[0] ?? '',
  ];
  const inUrdu = partsOf(urdu);
  return partsOf(english).some(
    (text, index) => isClaim(text, home) && !(SAYS_EN.test(text) && SAYS_UR.test(inUrdu[index])),
  );
}

// True when the headline is only an own action of the government, such as signing an order.
export const isOwnAction = (headline) => OWN_ACTION_EN.test(headline) && !DONE_EN.test(headline);

const PARTY =
  /\b(?:democrats?|democratic (?:party|lawmakers?|senators?|governors?|leaders?)|dems?|republicans?|gop|radical left|far[- ]left|left-wing)\b/i;
const OFFICIAL_ACT =
  /^\s*(?:fact sheet|executive order|proclamation|memorandum)\b|\/(?:presidential-actions|fact-sheets|executive-orders|proclamations)\//i;

// A political statement of a government against another party, such as "Democrats Defend Communist
// Cuba". Orders, proclamations and fact sheets stay.
export function isPartyStatement({ title, url = '', source_id }) {
  return (
    source_id === 'white-house' &&
    !OFFICIAL_ACT.test(title) &&
    !OFFICIAL_ACT.test(url) &&
    PARTY.test(`${title} ${url.replace(/[-/]/g, ' ')}`)
  );
}
