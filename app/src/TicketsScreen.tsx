import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { hhmm, money, useOrders, useOrdersApi, useTick } from './store';
import { c } from './theme';
import { Menu, Order, PAY_LABEL } from './types';
import { Btn, Chip, s as u } from './ui';

export function TicketsScreen({ menu, day, focusId }: { menu: Menu; day: string; focusId?: string }) {
  const orders = useOrders(day);
  const ordersApi = useOrdersApi();
  const [tab, setTab] = useState<'pending' | 'done'>('pending');
  const { width } = useWindowDimensions();
  useTick();
  const cols = Math.max(1, Math.floor(width / 300));

  const pending = orders.filter((o) => o.status === 'pending');
  const done = orders.filter((o) => o.status === 'done').sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  const list = tab === 'pending' ? pending : done;
  const itemsLeft = pending.reduce((t, o) => t + o.lines.filter((l) => !l.done).reduce((a, l) => a + l.qty, 0), 0);

  // Set (not flip) the state, so a retried update can't undo itself.
  const toggleLine = (o: Order, lineId: string) => {
    const target = !o.lines.find((y) => y.id === lineId)?.done;
    return ordersApi.update(day, o.id, (x) => {
      const l = x.lines.find((y) => y.id === lineId);
      if (l) l.done = target;
      if (x.lines.every((y) => y.done)) { x.status = 'done'; x.doneAt = x.doneAt ?? Date.now(); }
      else if (x.status === 'done') { x.status = 'pending'; x.doneAt = undefined; }
    });
  };
  const finish = (o: Order) => ordersApi.update(day, o.id, (x) => { x.lines.forEach((l) => (l.done = true)); x.status = 'done'; x.doneAt = Date.now(); });
  const reopen = (o: Order) => ordersApi.update(day, o.id, (x) => { x.status = 'pending'; x.doneAt = undefined; x.lines.forEach((l) => (l.done = false)); });

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <View style={st.bar}>
        <Chip label="未做" badge={pending.length} on={tab === 'pending'} onPress={() => setTab('pending')} />
        <Chip label="已完成" badge={done.length} on={tab === 'done'} onPress={() => setTab('done')} />
        {tab === 'pending' && pending.length > 0 && <Text style={st.sum}>{itemsLeft} 樣未出</Text>}
      </View>
      <FlatList
        key={cols}
        data={list}
        numColumns={cols}
        keyExtractor={(o) => o.id}
        contentContainerStyle={{ padding: 8, paddingBottom: 30 }}
        ListEmptyComponent={<Text style={u.empty}>{tab === 'pending' ? '冇未做嘅單 👍' : '今日未有完成嘅單'}</Text>}
        renderItem={({ item: o }) => {
          const mins = Math.floor((Date.now() - o.createdAt) / 60000);
          const late = o.status === 'pending' && mins >= 15;
          return (
            <View style={[st.slip, { maxWidth: `${100 / cols}%` as any }, o.status === 'done' && st.slipDone, focusId === o.id && { borderColor: c.red, borderWidth: 3 }]}>
              <View style={st.head}>
                <Text style={[st.no, o.status === 'done' && { color: c.green }]}>#{o.number}</Text>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={st.where}>{o.takeaway ? '🥡 攞走' : o.table ? `🍽 而家食 · 檯 ${o.table}` : '🍽 而家食'}</Text>
                  <Text style={[st.time, late && { color: c.red, fontWeight: '900' }]}>
                    {hhmm(o.createdAt)} · {o.status === 'done' ? `${hhmm(o.doneAt ?? o.createdAt)} 完成` : `等咗 ${mins} 分鐘`}
                  </Text>
                </View>
                <Text style={[st.pay, o.pay === 'unpaid' && st.payUnpaid]}>{PAY_LABEL[o.pay]}</Text>
              </View>
              {o.lines.map((l) => (
                <Pressable key={l.id} onPress={() => toggleLine(o, l.id)} style={st.line}>
                  <View style={[st.box, l.done && st.boxOn]}>{l.done && <Text style={st.tick}>✓</Text>}</View>
                  <Text style={[st.q, l.done && st.struck]}>{l.qty}×</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[st.name, l.done && st.struck]}>{l.name}</Text>
                    {l.options.map((x, i) => (
                      <Text key={i} style={[st.opt, l.done && st.struck]}>▸ {x.group}：{x.name}</Text>
                    ))}
                    {!!l.note && <Text style={[st.opt, st.noteLine, l.done && st.struck]}>※ {l.note}</Text>}
                  </View>
                </Pressable>
              ))}
              {!!o.note && <Text style={st.note}>備註：{o.note}</Text>}
              <View style={st.foot}>
                <Text style={st.total}>
                  {o.lines.filter((l) => l.done).length}/{o.lines.length} 樣{'\n'}{money(o.total, menu.currency)}
                </Text>
                {o.status === 'pending' ? (
                  <Btn label="✓ 完成呢張單" kind="green" big onPress={() => finish(o)} style={{ flex: 1 }} />
                ) : (
                  <Btn label="重開" onPress={() => reopen(o)} />
                )}
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 },
  sum: { marginLeft: 'auto', color: c.muted, fontSize: 15 },
  slip: { flex: 1, margin: 6, backgroundColor: c.slip, borderRadius: 6, borderTopWidth: 6, borderTopColor: c.red, borderWidth: 1, borderColor: c.slipLine, padding: 14, gap: 4 },
  slipDone: { backgroundColor: c.greenSoft, borderTopColor: c.green, borderColor: '#b5dcc2' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 8, marginBottom: 4, borderBottomWidth: 1, borderStyle: 'dashed', borderColor: c.slipLine },
  no: { fontSize: 44, fontWeight: '900', color: c.red, lineHeight: 50 },
  where: { fontSize: 18, fontWeight: '900', color: c.text },
  time: { fontSize: 13, color: c.muted },
  pay: { fontSize: 13, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, backgroundColor: c.bg, color: c.text, overflow: 'hidden', alignSelf: 'flex-start' },
  payUnpaid: { backgroundColor: c.redSoft, color: c.red },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 9, borderBottomWidth: 1, borderColor: c.slipLine },
  box: { width: 28, height: 28, borderRadius: 6, borderWidth: 2.5, borderColor: c.text, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  boxOn: { backgroundColor: c.green, borderColor: c.green },
  tick: { color: '#fff', fontWeight: '900', fontSize: 16 },
  q: { fontSize: 20, fontWeight: '900', color: c.red, minWidth: 34 },
  name: { fontSize: 20, fontWeight: '700', color: c.text },
  opt: { fontSize: 17, color: c.text, marginTop: 3, fontWeight: '500' },
  noteLine: { color: c.red, fontWeight: '700' },
  struck: { textDecorationLine: 'line-through', opacity: 0.45 },
  note: { fontSize: 15, fontWeight: '700', color: c.red, paddingTop: 4 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  total: { fontSize: 16, fontWeight: '700', color: c.muted },
});
