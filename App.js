import React, { useEffect, useState, useCallback, useRef } from 'react';
import { View, Text, TextInput, FlatList, Pressable, Modal, ScrollView, StatusBar, SafeAreaView, StyleSheet, Alert, ActivityIndicator, AppState, KeyboardAvoidingView, Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { askPermission, hasPermission, readInbox } from './src/sms';
import { parseMpesa } from './src/parser';
import { categorize, stats } from './src/categories';
import { saveAll, query, rowsBetween, count, latestTs, latestBalance, everything, getSetting, setSetting, clearAll, accounts, getText } from './src/db';
import { C, s, Card, Btn, Chips, Progress, money, when, range, PERIODS } from './src/ui';

const TYPES = ['All', 'Sent', 'Received', 'Paybill', 'Buy Goods', 'Withdraw', 'Airtime', 'Fuliza'];
// Each message carries the SIM (sub_id) it arrived on; that SIM is the account.
const toTx = (m) => {
  const p = parseMpesa(m.body);
  const sid = m.sub_id ?? m.subscription_id;
  return p && { ...p, acct: sid == null || sid === '' || String(sid) === '-1' ? 'main' : String(sid) };
};
const EMPTY = { moneyIn: 0, moneyOut: 0, fees: 0, cats: [], top: [] };

const Row = ({ item, onPress }) => (
  <Pressable style={s.row} onPress={() => onPress(item)} accessibilityRole="button">
    <View style={{ flex: 1 }}><Text style={{ fontSize: 15, color: C.INK }} numberOfLines={1}>{item.party || item.type}</Text><Text style={s.small}>{when(item.ts)}</Text></View>
    <View style={{ alignItems: 'flex-end' }}>
      <Text style={{ fontWeight: '600', color: item.direction === 'in' ? C.G : C.RED }}>{item.direction === 'in' ? '+' : '-'}{money(item.amount)}</Text>
      <Text style={s.small}>{item.type}</Text></View>
  </Pressable>
);

export default function App() {
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('Home');
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [type, setType] = useState('All');
  const [period, setPeriod] = useState('This month');
  const [ip, setIp] = useState('This month');
  const [month, setMonth] = useState(EMPTY);
  const [ins, setIns] = useState(EMPTY);
  const [balance, setBalance] = useState(null);
  const [goals, setGoals] = useState({ limit: 0, target: 0 });
  const [sel, setSel] = useState(null);
  const [acct, setAcct] = useState('all');
  const [accts, setAccts] = useState([]);
  const [names, setNames] = useState({});
  const [showGoals, setShowGoals] = useState(false);
  const [gl, setGl] = useState({ limit: '', target: '' });
  const [showPaste, setShowPaste] = useState(false);
  const [paste, setPaste] = useState('');
  const busyRef = useRef(false);

  const refresh = useCallback(async () => {
    const [a, b] = range(period), [ia, ib] = range(ip), [ma, mb] = range('This month');
    setRows(await query(q, type, a, b, acct));
    setMonth(stats(await rowsBetween(ma, mb, acct)));
    setIns(stats(await rowsBetween(ia, ib, acct)));
    setBalance(await latestBalance(acct));
    const ac = await accounts(), nm = {};
    for (const id of ac) nm[id] = await getText('name:' + id);
    setAccts(ac); setNames(nm);
    let limit = 0, target = 0;
    for (const id of acct === 'all' ? ac : [acct]) { limit += await getSetting('limit:' + id); target += await getSetting('target:' + id); }
    setGoals({ limit, target });
  }, [q, type, period, ip, acct]);
  useEffect(() => { if (ready) refresh(); }, [ready, refresh]);

  const sync = async (silent) => {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true);
    try {
      const last = await latestTs();
      const sms = await readInbox(last ? last - 86400000 : 0);
      await saveAll(sms.map(toTx).filter(Boolean));
      if (!silent && (await count()) === 0)
        Alert.alert('No M-Pesa messages found', 'The app looks for messages from the sender “MPESA”. You can also paste your messages from the Insights tab.');
      setReady(true);
      await refresh();
    } catch (e) { if (!silent) Alert.alert('Could not read messages', String(e)); }
    busyRef.current = false; setBusy(false);
  };

  useEffect(() => {
    (async () => {
      const granted = await hasPermission();
      if ((await count()) > 0 || granted) setReady(true);
      if (granted) sync(true);
    })();
    const sub = AppState.addEventListener('change', async (st) => { if (st === 'active' && (await hasPermission())) sync(true); });
    return () => sub.remove();
  }, []);

  const allow = async () => {
    if (await askPermission()) sync(false);
    else Alert.alert('Permission needed', 'Allow SMS access in phone settings, or paste your messages instead.');
  };
  const importPasted = async () => {
    if (acct === 'all' && accts.length > 1) return Alert.alert('Pick an account first', 'Choose which account these messages belong to using the buttons at the top, then paste again.');
    const list = paste.split(/(?=\b[A-Z0-9]{10}\s+confirmed)/i).map(parseMpesa).filter(Boolean).map((p) => ({ ...p, acct: acct === 'all' ? accts[0] || 'main' : acct }));
    if (!list.length) return Alert.alert('Nothing found', 'Paste full M-Pesa messages, starting with the transaction code.');
    await saveAll(list); setReady(true); setShowPaste(false); setPaste(''); await refresh();
    Alert.alert('Imported', `${list.length} transactions added.`);
  };
  const saveGoals = async () => {
    const n = (v) => Number(String(v).replace(/,/g, '')) || 0;
    await setSetting('limit:' + acct, n(gl.limit)); await setSetting('target:' + acct, n(gl.target));
    setShowGoals(false); refresh();
  };
  const exportCsv = async () => {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = ['Account,Code,Type,Category,Name,Reference,Amount,Fee,Balance,Date'].concat(
      (await everything(acct)).map((t) => [label(t.acct), t.code, t.type, categorize(t), t.party, t.ref, t.amount, t.fee, t.balance, when(t.ts)].map(esc).join(',')));
    const uri = FileSystem.cacheDirectory + 'mpesa-transactions.csv';
    await FileSystem.writeAsStringAsync(uri, lines.join('\n'));
    await Sharing.shareAsync(uri, { mimeType: 'text/csv' });
  };
  const wipe = () => Alert.alert('Delete all data?', 'This removes every saved transaction and goal from this phone. Your SMS inbox is not touched.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => { await clearAll(); setRows([]); setMonth(EMPTY); setIns(EMPTY); setReady(false); setAcct('all'); } }]);

  const label = (id) => names[id] || (id === 'main' ? 'My account' : 'SIM ' + (accts.indexOf(id) + 1));
  const PasteModal = (
    <Modal visible={showPaste} animationType="slide" onRequestClose={() => setShowPaste(false)}>
      <SafeAreaView style={st.screen}><KeyboardAvoidingView style={{ flex: 1, padding: 20 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Text style={st.title}>Paste messages</Text>
        <Text style={{ color: C.MUTE, marginVertical: 8 }}>Copy your M-Pesa messages and paste them here. Several at once is fine.</Text>
        <TextInput style={[s.input, { flex: 1, textAlignVertical: 'top', paddingTop: 12 }]} multiline value={paste} onChangeText={setPaste} placeholder="SKR4X9T2LM Confirmed. Ksh700.00 sent to..." accessibilityLabel="Messages" />
        <Btn t="Import" onPress={importPasted} /><Btn t="Cancel" alt onPress={() => setShowPaste(false)} />
      </KeyboardAvoidingView></SafeAreaView>
    </Modal>);

  if (!ready) return (
    <SafeAreaView style={st.screen}>
      <View style={{ padding: 24, flex: 1 }}>
        <View style={st.logo}><Text style={{ color: '#fff', fontSize: 28, fontWeight: '700' }}>M</Text></View>
        <Text style={st.hero}>Know where your M-Pesa money goes.</Text>
        <Text style={{ color: C.MUTE, fontSize: 16, lineHeight: 24 }}>Turn long M-Pesa messages into a clean table, see your spending by category, and stay within your monthly goals.</Text>
        <Card style={{ marginTop: 24 }}><Text style={{ fontWeight: '700' }}>Private and offline</Text>
          <Text style={{ color: C.MUTE, marginTop: 4, lineHeight: 20 }}>Only messages from “MPESA” are read. Everything stays on your phone and no internet is needed.</Text></Card>
        <View style={{ flex: 1 }} />
        <Btn t="Allow SMS access" onPress={allow} /><Btn t="Paste messages instead" alt onPress={() => setShowPaste(true)} />
      </View>{PasteModal}
    </SafeAreaView>);

  const left = goals.limit - month.moneyOut, saved = month.moneyIn - month.moneyOut;
  return (
    <SafeAreaView style={st.screen}>
      <StatusBar barStyle="dark-content" />
      <View style={st.head}><Text style={st.title}>{tab === 'Home' ? 'Overview' : tab}</Text>{busy && <ActivityIndicator color={C.G} />}</View>
      {accts.length > 1 && (<View style={{ paddingHorizontal: 20 }}>
        <Chips items={['Both accounts', ...accts.map(label)]} value={acct === 'all' ? 'Both accounts' : label(acct)}
          onChange={(l) => setAcct(l === 'Both accounts' ? 'all' : accts.find((a) => label(a) === l))} /></View>)}

      {tab === 'Home' && (
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 0 }}>
          <Card style={{ backgroundColor: C.G, borderWidth: 0 }}><Text style={{ color: '#fff' }}>M-Pesa balance</Text>
            <Text style={{ color: '#fff', fontSize: 32, fontWeight: '700' }}>KSh {money(balance)}</Text></Card>
          <Text style={s.h2}>This month</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {[['Money in', month.moneyIn, C.G], ['Money out', month.moneyOut, C.RED], ['Fees', month.fees, C.INK]].map(([l, v, c]) => (
              <Card key={l} style={{ flex: 1, padding: 12 }}><Text style={s.small}>{l}</Text><Text style={{ color: c, fontWeight: '600', fontSize: 16 }}>{money(v)}</Text></Card>))}
          </View>
          <Card style={{ marginTop: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ fontWeight: '700', fontSize: 16 }}>Monthly goals</Text>
              {acct !== 'all' && <Pressable onPress={() => { setGl({ limit: goals.limit ? String(goals.limit) : '', target: goals.target ? String(goals.target) : '' }); setShowGoals(true); }} accessibilityRole="button"><Text style={{ color: C.G, fontWeight: '600' }}>{goals.limit || goals.target ? 'Edit' : 'Set goals'}</Text></Pressable>}</View>
            {goals.limit > 0 && <Progress bad label="Spending limit" ratio={month.moneyOut / goals.limit} text={left >= 0 ? `KSh ${money(left)} left` : `KSh ${money(-left)} over`} />}
            {goals.target > 0 && <Progress label="Saving target" ratio={Math.max(0, saved) / goals.target} text={`KSh ${money(Math.max(0, saved))} of ${money(goals.target)}`} />}
            {!goals.limit && !goals.target && <Text style={{ color: C.MUTE, marginTop: 8 }}>Set a spending limit and a saving target to track them here.</Text>}
          </Card>
          <Text style={s.h2}>Recent</Text>
          <Card style={{ paddingVertical: 4 }}>{rows.length === 0 ? <Text style={{ color: C.MUTE, padding: 12 }}>No transactions in this period.</Text> : rows.slice(0, 5).map((t) => <Row key={t.code} item={t} onPress={setSel} />)}</Card>
        </ScrollView>)}

      {tab === 'Transactions' && (
        <View style={{ flex: 1, paddingHorizontal: 20 }}>
          <TextInput style={s.input} placeholder="Search name, code or amount" value={q} onChangeText={setQ} accessibilityLabel="Search" />
          <Chips items={PERIODS} value={period} onChange={setPeriod} />
          <Chips items={TYPES} value={type} onChange={setType} />
          <FlatList data={rows} keyExtractor={(t) => t.code} renderItem={({ item }) => <Row item={item} onPress={setSel} />}
            ListEmptyComponent={<Text style={{ color: C.MUTE, padding: 24, textAlign: 'center' }}>No transactions match. Clear the search or filters.</Text>} />
        </View>)}

      {tab === 'Insights' && (
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 0 }}>
          <Chips items={PERIODS} value={ip} onChange={setIp} />
          <Card><Text style={s.small}>Where your money went</Text>
            {ins.cats.length === 0 && <Text style={{ color: C.MUTE, marginTop: 8 }}>No spending in this period.</Text>}
            {ins.cats.map(([n, a]) => <Progress key={n} label={n} text={`KSh ${money(a)}`} ratio={a / ins.cats[0][1]} />)}</Card>
          {ins.top.length > 0 && (<><Text style={s.h2}>Top places you paid</Text><Card style={{ paddingVertical: 4 }}>
            {ins.top.map(([n, a]) => <View key={n} style={s.row}><Text style={{ flex: 1 }} numberOfLines={1}>{n}</Text><Text style={{ fontWeight: '600' }}>KSh {money(a)}</Text></View>)}</Card></>)}
          <Text style={s.h2}>Accounts</Text>
          <Card>
            {accts.map((id) => (<View key={id} style={{ marginBottom: 8 }}><Text style={s.small}>Name for this account</Text>
              <TextInput style={s.input} defaultValue={label(id)} accessibilityLabel="Account name"
                onEndEditing={async (e) => { await setSetting('name:' + id, e.nativeEvent.text.trim()); refresh(); }} /></View>))}
            <Text style={{ color: C.MUTE, lineHeight: 20 }}>Each SIM is kept as its own account with its own balance, goals and totals. If your two SIMs show as one account, your phone is not sharing SIM details with apps. Use Paste messages and choose an account first.</Text>
          </Card>
          <Btn t="Export to Excel (CSV)" onPress={exportCsv} />
          <Btn t="Refresh from messages" alt onPress={() => sync(false)} />
          <Btn t="Paste messages" alt onPress={() => setShowPaste(true)} />
          <Pressable onPress={wipe} style={{ padding: 16, alignItems: 'center' }} accessibilityRole="button"><Text style={{ color: C.RED, fontWeight: '600' }}>Delete all data</Text></Pressable>
        </ScrollView>)}

      <View style={st.tabs}>{['Home', 'Transactions', 'Insights'].map((t) => (
        <Pressable key={t} style={{ flex: 1, padding: 14, alignItems: 'center' }} onPress={() => setTab(t)} accessibilityRole="tab">
          <Text style={{ color: tab === t ? C.G : C.MUTE, fontWeight: tab === t ? '700' : '500' }}>{t}</Text></Pressable>))}</View>

      <Modal visible={showGoals} animationType="slide" onRequestClose={() => setShowGoals(false)}>
        <SafeAreaView style={st.screen}><KeyboardAvoidingView style={{ flex: 1, padding: 20 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Text style={st.title}>Monthly goals</Text>
          <Text style={[s.h2, { marginTop: 24 }]}>Spending limit (KSh)</Text>
          <TextInput style={s.input} keyboardType="numeric" value={gl.limit} onChangeText={(v) => setGl({ ...gl, limit: v })} placeholder="e.g. 30000" accessibilityLabel="Spending limit" />
          <Text style={s.h2}>Saving target (KSh)</Text>
          <TextInput style={s.input} keyboardType="numeric" value={gl.target} onChangeText={(v) => setGl({ ...gl, target: v })} placeholder="e.g. 5000" accessibilityLabel="Saving target" />
          <Text style={{ color: C.MUTE, lineHeight: 20 }}>Saved = money in minus money out this month. Leave a field empty to switch that goal off.</Text>
          <Btn t="Save goals" onPress={saveGoals} /><Btn t="Cancel" alt onPress={() => setShowGoals(false)} />
        </KeyboardAvoidingView></SafeAreaView>
      </Modal>
      {PasteModal}
      <Modal visible={!!sel} animationType="slide" onRequestClose={() => setSel(null)}>
        {sel && (<SafeAreaView style={st.screen}><ScrollView contentContainerStyle={{ padding: 20 }}>
          <Pressable onPress={() => setSel(null)} accessibilityRole="button"><Text style={{ color: C.G, fontWeight: '600', marginBottom: 16 }}>Back</Text></Pressable>
          <Card style={{ alignItems: 'center' }}><Text style={{ color: sel.direction === 'in' ? C.G : C.RED, fontSize: 34, fontWeight: '700' }}>{sel.direction === 'in' ? '+' : '-'} KSh {money(sel.amount)}</Text>
            <Text style={s.small}>{sel.type} · {sel.code}</Text></Card>
          <Card style={{ marginTop: 12 }}>{[['Account', label(sel.acct)], ['Name', sel.party], ['Category', categorize(sel)], ['Phone / account', sel.ref], ['Date', when(sel.ts)], ['Fee', 'KSh ' + money(sel.fee)], ['Balance after', 'KSh ' + money(sel.balance)]].map(([k, v]) => (
            <View key={k} style={st.kv}><Text style={{ color: C.MUTE }}>{k}</Text><Text style={{ fontWeight: '600', flexShrink: 1, textAlign: 'right' }}>{v || '-'}</Text></View>))}</Card>
          <Text style={s.h2}>Original message</Text><Card><Text style={{ color: C.MUTE, lineHeight: 20 }}>{sel.body}</Text></Card>
        </ScrollView></SafeAreaView>)}
      </Modal>
    </SafeAreaView>);
}
const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.BG },
  head: { padding: 20, paddingTop: 28, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 24, fontWeight: '700', color: C.INK },
  hero: { fontSize: 32, fontWeight: '700', lineHeight: 38, marginVertical: 24, color: C.INK },
  logo: { width: 72, height: 72, borderRadius: 20, backgroundColor: C.G, alignItems: 'center', justifyContent: 'center', marginTop: 40 },
  tabs: { flexDirection: 'row', backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: C.LINE },
  kv: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#EDF1ED', gap: 16 },
});
