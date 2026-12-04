import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { hhmm, money, useOrders, useOrdersApi } from './store';
import { c } from './theme';
import { Menu, Order, PAY_LABEL, PayMethod } from './types';
import { confirm } from './dialog';
import { Btn, Sheet, s as u } from './ui';

export function RecordsScreen({ menu, today }: { menu: Menu; today: string }) {
  const [days, setDays] = useState<string[]>([today]);
  const [day, setDay] = useState(today);
  const orders = useOrders(day);
  const ordersApi = useOrdersApi();
  const [open, setOpen] = useState<Order | null>(null);
  const cur = menu.currency;

  useEffect(() => {
    ordersApi.days().then((d) => setDays(d.includes(today) ? d : [today, ...d]));
  }, [today, orders.length]);

  const live = orders.filter((o) => o.status !== 'void');
  const sum = (p?: PayMethod) => live.filter((o) => !p || o.pay === p).reduce((t, o) => t + o.total, 0);
  const i = days.indexOf(day);
  const cur0 = open ? orders.find((o) => o.id === open.id) ?? open : null;

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <View style={st.dayBar}>
        <Btn label="‹ 前一日" disabled={i < 0 || i >= days.length - 1} onPress={() => setDay(days[i + 1])} />
        <Text style={st.day}>{day === today ? `今日 ${day}` : day}</Text>
        <Btn label="後一日 ›" disabled={i <= 0} onPress={() => setDay(days[i - 1])} />
      </View>
      <View style={st.sums}>
        <Box label={`營業額 · ${live.length} 張單`} value={money(sum(), cur)} strong />
        <Box label="卡" value={money(sum('card'), cur)} />
        <Box label="現金" value={money(sum('cash'), cur)} />
        <Box label="未收錢" value={money(sum('unpaid'), cur)} warn={sum('unpaid') > 0} />
      </View>
      <FlatList
        data={[...orders].reverse()}
        keyExtractor={(o) => o.id}
        contentContainerStyle={{ padding: 12, gap: 8, paddingBottom: 30 }}
        ListEmptyComponent={<Text style={u.empty}>呢日未有單</Text>}
        renderItem={({ item: o }) => (
          <Pressable onPress={() => setOpen(o)} style={[st.row, o.status === 'void' && { opacity: 0.45 }]}>
            <Text style={st.no}>#{o.number}</Text>
            <View style={{ flex: 1 }}>
              <Text style={st.meta}>
                {hhmm(o.createdAt)} · {o.takeaway ? '攞走' : o.table ? `而家食 · 檯 ${o.table}` : '而家食'} · {o.status === 'void' ? '已作廢' : o.status === 'done' ? '已完成' : '未做'}
              </Text>
              <Text style={st.items} numberOfLines={1}>{o.lines.map((l) => `${l.qty}× ${l.name}`).join('，')}</Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 2 }}>
              <Text style={[st.amt, o.status === 'void' && { textDecorationLine: 'line-through' }]}>{money(o.total, cur)}</Text>
              <Text style={[st.tag, o.pay === 'unpaid' && { color: c.red }]}>{PAY_LABEL[o.pay]}</Text>
            </View>
          </Pressable>
        )}
      />
      <Sheet visible={!!cur0} onClose={() => setOpen(null)} title={cur0 ? `#${cur0.number} · ${hhmm(cur0.createdAt)}` : ''}>
        {cur0 && (
          <>
            {cur0.lines.map((l) => (
              <View key={l.id} style={st.dl}>
                <View style={{ flex: 1 }}>
                  <Text style={st.dn}>{l.qty}× {l.name}</Text>
                  {(l.options.length > 0 || !!l.note) && <Text style={st.do}>{[...l.options.map((x) => x.name), l.note].filter(Boolean).join('、')}</Text>}
                </View>
                <Text style={st.dn}>{money(l.unitPrice * l.qty, cur)}</Text>
              </View>
            ))}
            <Text style={st.big}>{money(cur0.total, cur)}</Text>
            <Text style={u.label}>付款方式</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['card', 'cash', 'unpaid'] as PayMethod[]).map((p) => (
                <Btn key={p} label={PAY_LABEL[p]} kind={cur0.pay === p ? 'red' : 'plain'} style={{ flex: 1 }} onPress={() => ordersApi.update(day, cur0.id, (x) => { x.pay = p; })} />
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
              <Btn
                label={cur0.status === 'void' ? '取消作廢' : '作廢呢張單'}
                onPress={() =>
                  cur0.status === 'void'
                    ? ordersApi.update(day, cur0.id, (x) => { x.status = x.lines.every((l) => l.done) ? 'done' : 'pending'; })
                    : confirm(`作廢 #${cur0.number}？`, '作廢後唔會計入營業額', '作廢', () => ordersApi.update(day, cur0.id, (x) => { x.status = 'void'; }))
                }
              />
              <Btn label="完成" kind="dark" style={{ flex: 1 }} onPress={() => setOpen(null)} />
            </View>
          </>
        )}
      </Sheet>
    </View>
  );
}

function Box({ label, value, strong, warn }: { label: string; value: string; strong?: boolean; warn?: boolean }) {
  return (
    <View style={st.box}>
      <Text style={st.boxL}>{label}</Text>
      <Text style={[st.boxV, strong && { color: c.red }, warn && { color: c.red }]}>{value}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  dayBar: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 },
  day: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '700', color: c.text },
  sums: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 12 },
  box: { flexGrow: 1, flexBasis: 150, backgroundColor: c.bg, borderRadius: 12, borderWidth: 1, borderColor: c.border, padding: 12 },
  boxL: { fontSize: 13, color: c.muted },
  boxV: { fontSize: 24, fontWeight: '900', color: c.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.bg, borderRadius: 12, borderWidth: 1, borderColor: c.border, padding: 12 },
  no: { fontSize: 22, fontWeight: '900', color: c.text, minWidth: 48 },
  meta: { fontSize: 14, fontWeight: '700', color: c.text },
  items: { fontSize: 14, color: c.muted },
  amt: { fontSize: 17, fontWeight: '900', color: c.text },
  tag: { fontSize: 13, fontWeight: '700', color: c.muted },
  dl: { flexDirection: 'row', gap: 8, paddingVertical: 6, borderBottomWidth: 1, borderColor: c.border, borderStyle: 'dashed' },
  dn: { fontSize: 16, color: c.text },
  do: { fontSize: 13, color: c.red },
  big: { fontSize: 36, fontWeight: '900', textAlign: 'center', color: c.text },
});
