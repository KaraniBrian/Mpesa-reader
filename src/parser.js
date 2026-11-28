// Turns one M-Pesa SMS into a structured record. Returns null if it is not a transaction.
const A = 'Ksh\\s?([\\d,]+(?:\\.\\d{1,2})?)';
const num = (s) => parseFloat(String(s).replace(/,/g, ''));
const PHONE = /(\+?254\d{9}|0\d{9}|0\d{3}\*+\d{3})/;

function toTime(d, t) {
  const [dd, mm, yy] = d.split('/').map(Number);
  let [h, m] = t.replace(/\s?[AP]M/i, '').split(':').map(Number);
  if (/PM/i.test(t) && h < 12) h += 12;
  if (/AM/i.test(t) && h === 12) h = 0;
  return new Date(yy < 100 ? 2000 + yy : yy, mm - 1, dd, h, m).getTime();
}
function person(s) {
  const p = s.match(PHONE);
  return { party: s.replace(PHONE, '').replace(/\.$/, '').trim(), ref: p ? p[1] : '' };
}

export function parseMpesa(body) {
  const code = (body.match(/^\s*([A-Z0-9]{10})\s+confirmed/i) || [])[1];
  const dt = body.match(/on\s+(\d{1,2}\/\d{1,2}\/\d{2,4})\s+at\s+(\d{1,2}:\d{2}\s?[AP]M)/i);
  if (!code || !dt) return null;

  const bal = body.match(new RegExp('balance\\s+is\\s+' + A, 'i'));
  const fee = body.match(new RegExp('Transaction cost,?\\s+' + A, 'i'));
  let m, r = null;

  if ((m = body.match(new RegExp('received\\s+' + A + '\\s+from\\s+(.+?)\\s+on\\s+\\d', 'i'))))
    r = { type: 'Received', direction: 'in', amount: num(m[1]), ...person(m[2]) };
  else if ((m = body.match(new RegExp(A + '\\s+sent\\s+to\\s+(.+?)\\s+for\\s+account\\s+(\\S+)', 'i'))))
    r = { type: 'Paybill', direction: 'out', amount: num(m[1]), party: m[2].trim(), ref: m[3].replace(/\.$/, '') };
  else if ((m = body.match(new RegExp(A + '\\s+sent\\s+to\\s+(.+?)\\s+on\\s+\\d', 'i'))))
    r = { type: 'Sent', direction: 'out', amount: num(m[1]), ...person(m[2]) };
  else if ((m = body.match(new RegExp(A + '\\s+paid\\s+to\\s+(.+?)\\.?\\s+on\\s+\\d', 'i'))))
    r = { type: 'Buy Goods', direction: 'out', amount: num(m[1]), party: m[2].trim(), ref: '' };
  else if ((m = body.match(new RegExp('Withdraw\\s+' + A + '\\s+from\\s+(.+?)\\s+New', 'i'))))
    r = { type: 'Withdraw', direction: 'out', amount: num(m[1]), party: m[2].replace(/^\d+\s*-\s*/, '').trim(), ref: '' };
  else if ((m = body.match(new RegExp('bought\\s+' + A + '\\s+of\\s+airtime', 'i'))))
    r = { type: 'Airtime', direction: 'out', amount: num(m[1]), party: 'Airtime', ref: '' };
  else if ((m = body.match(new RegExp('Fuliza M-PESA amount is\\s+' + A, 'i'))))
    r = { type: 'Fuliza', direction: 'in', amount: num(m[1]), party: 'Fuliza', ref: '' };
  if (!r) return null;

  return { code, ...r, ts: toTime(dt[1], dt[2]), fee: fee ? num(fee[1]) : 0, balance: bal ? num(bal[1]) : null, body };
}
