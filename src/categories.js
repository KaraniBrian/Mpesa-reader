// Auto-categorises transactions and builds the numbers shown in Home and Insights.
const RULES = [
  ['Bills & utilities', /kplc|kenya power|water|zuku|dstv|gotv|wifi|internet|rent|nhif|sha\b|kra|safaricom home|faiba|startimes/i],
  ['Transport', /uber|bolt|little|matatu|fuel|petrol|shell|total|rubis|ola\b|boda/i],
  ['Food & shopping', /naivas|quickmart|carrefour|tuskys|chandarana|supermarket|mart\b|butchery|restaurant|cafe|kfc|java|pizza|chicken|market|shop|store|hotel|mama/i],
  ['Loans & savings', /fuliza|kcb|equity|co-?op|ncba|absa|shwari|loan|sacco|chama|tala|branch|zenka|stanbic/i],
];
export function categorize(t) {
  if (t.direction === 'in') return t.type === 'Fuliza' ? 'Loans & savings' : 'Income';
  if (t.type === 'Withdraw') return 'Cash withdrawal';
  if (t.type === 'Airtime') return 'Airtime & data';
  if (t.type === 'Sent') return 'Sent to people';
  for (const [name, re] of RULES) if (re.test(t.party || '')) return name;
  return t.type === 'Paybill' ? 'Other bills' : 'Other shopping';
}
export function stats(rows) {
  let moneyIn = 0, moneyOut = 0, fees = 0;
  const cats = {}, shops = {};
  for (const t of rows) {
    fees += t.fee || 0;
    if (t.direction === 'in') { if (t.type !== 'Fuliza') moneyIn += t.amount; continue; }
    moneyOut += t.amount;
    const c = categorize(t);
    cats[c] = (cats[c] || 0) + t.amount;
    if (t.type !== 'Sent' && t.type !== 'Withdraw' && t.type !== 'Airtime') shops[t.party] = (shops[t.party] || 0) + t.amount;
  }
  const sort = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]);
  return { moneyIn, moneyOut, fees, cats: sort(cats), top: sort(shops).slice(0, 5) };
}
