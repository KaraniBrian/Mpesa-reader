// All data lives in a local SQLite file, so the app works with no internet.
import * as SQLite from 'expo-sqlite';
let db;
export async function getDb() {
  if (!db) {
    const d = await SQLite.openDatabaseAsync('mpesa2.db');
    await d.execAsync(`CREATE TABLE IF NOT EXISTS tx(
      code TEXT, type TEXT, direction TEXT, amount REAL, party TEXT,
      ref TEXT, ts INTEGER, fee REAL, balance REAL, body TEXT, acct TEXT,
      PRIMARY KEY(code, acct));
      CREATE INDEX IF NOT EXISTS idx_ts ON tx(ts);
      CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT);`);
    db = d; // only keep the handle once the tables exist
  }
  return db;
}
export async function saveAll(list) {
  const d = await getDb();
  await d.withTransactionAsync(async () => {
    for (const t of list)
      await d.runAsync('INSERT OR IGNORE INTO tx VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        t.code, t.type, t.direction, t.amount, t.party, t.ref, t.ts, t.fee, t.balance, t.body, t.acct);
  });
}
export async function count() { return (await (await getDb()).getFirstAsync('SELECT COUNT(*) n FROM tx')).n; }
export async function latestTs() { return ((await (await getDb()).getFirstAsync('SELECT MAX(ts) m FROM tx')) || {}).m || 0; }
export async function accounts() {
  return (await (await getDb()).getAllAsync('SELECT DISTINCT acct FROM tx ORDER BY acct')).map((r) => r.acct);
}
// One account: its latest balance. All accounts: the sum of each account's latest balance.
export async function latestBalance(acct) {
  const d = await getDb();
  const ids = acct === 'all' ? await accounts() : [acct];
  let sum = 0, found = false;
  for (const id of ids) {
    const r = await d.getFirstAsync('SELECT balance FROM tx WHERE acct=? AND balance IS NOT NULL ORDER BY ts DESC LIMIT 1', id);
    if (r) { sum += r.balance; found = true; }
  }
  return found ? sum : null;
}
export async function rowsBetween(a, b, acct) {
  return (await getDb()).getAllAsync("SELECT * FROM tx WHERE ts>=? AND ts<? AND (? = 'all' OR acct = ?) ORDER BY ts DESC", a, b, acct, acct);
}
export async function query(q, type, a, b, acct) {
  const like = `%${q.trim()}%`;
  return (await getDb()).getAllAsync(
    `SELECT * FROM tx WHERE ts>=? AND ts<? AND (party LIKE ? OR code LIKE ? OR ref LIKE ? OR CAST(amount AS TEXT) LIKE ?)
     AND (? = 'All' OR type = ?) AND (? = 'all' OR acct = ?) ORDER BY ts DESC LIMIT 3000`, a, b, like, like, like, like, type, type, acct, acct);
}
export async function everything(acct) { return (await getDb()).getAllAsync("SELECT * FROM tx WHERE (? = 'all' OR acct = ?) ORDER BY ts DESC", acct, acct); }
export async function getText(k) {
  const r = await (await getDb()).getFirstAsync('SELECT v FROM settings WHERE k=?', k);
  return r ? r.v : '';
}
export async function getSetting(k) {
  const r = await (await getDb()).getFirstAsync('SELECT v FROM settings WHERE k=?', k);
  return r ? Number(r.v) || 0 : 0;
}
export async function setSetting(k, v) { await (await getDb()).runAsync('INSERT OR REPLACE INTO settings VALUES(?,?)', k, String(v)); }
export async function clearAll() { await (await getDb()).execAsync('DELETE FROM tx; DELETE FROM settings;'); }