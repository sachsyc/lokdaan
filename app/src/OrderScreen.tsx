import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { money, parseMoney, uid, useOrdersApi } from './store';
import { c } from './theme';
import { Item, Menu, Order, OrderLine, PayMethod, LinePart, PickedOption, visibleGroups } from './types';
import { confirm, notify } from './dialog';
import { Btn, Chip, Field, Sheet, s as u } from './ui';

export function OrderScreen({ menu, onPlaced }: { menu: Menu; onPlaced: (o: Order) => void }) {
  const { width } = useWindowDimensions();
  const wide = width >= 720;
  const [catId, setCatId] = useState(menu.categories[0]?.id);
  const [cart, setCart] = useState<OrderLine[]>([]);
  const [picking, setPicking] = useState<Item | null>(null);
  const [custom, setCustom] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkout, setCheckout] = useState(false);
  const [placed, setPlaced] = useState<Order | null>(null);
  const cur = menu.currency;
  const ordersApi = useOrdersApi();

  const cat = menu.categories.find((x) => x.id === catId) ?? menu.categories[0];
  if (typeof window !== 'undefined') (window as any).__busy = cart.length > 0;
  const total = cart.reduce((t, l) => t + l.unitPrice * l.qty, 0);
  const count = cart.reduce((t, l) => t + l.qty, 0);
  const cols = Math.max(2, Math.floor((wide ? width - 380 : width) / 170));

  function tapItem(item: Item) {
    if (item.soldOut) return;
    if (item.groupIds.length) return setPicking(item);
    addLine({ id: uid(), itemId: item.id, name: item.name, unitPrice: item.price, options: [], qty: 1, note: '', done: false });
  }
  function addLine(l: OrderLine) {
    setCart((cs) => {
      const same = cs.find((x) => x.itemId === l.itemId && x.note === l.note && JSON.stringify(x.options) === JSON.stringify(l.options));
      return same ? cs.map((x) => (x === same ? { ...x, qty: x.qty + l.qty } : x)) : [...cs, l];
    });
  }
  const changeQty = (id: string, d: number) =>
    setCart((cs) => cs.flatMap((x) => (x.id !== id ? [x] : x.qty + d > 0 ? [{ ...x, qty: x.qty + d }] : [])));

  const cartList = (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 14 }}>
        {cart.length === 0 && <Text style={u.empty}>撳菜式加入張單</Text>}
        {cart.map((l) => (
          <View key={l.id} style={st.line}>
            <View style={{ flex: 1 }}>
              <Text style={st.lineName}>{l.name}</Text>
              {!!l.options.length && <Text style={st.lineOpt}>{l.options.map((o) => o.name).join('、')}</Text>}
              {!!l.note && <Text style={st.lineOpt}>備註：{l.note}</Text>}
            </View>
            <Pressable style={st.qb} onPress={() => changeQty(l.id, -1)}><Text style={st.qbT}>−</Text></Pressable>
            <Text style={st.qty}>{l.qty}</Text>
            <Pressable style={st.qb} onPress={() => changeQty(l.id, 1)}><Text style={st.qbT}>＋</Text></Pressable>
            <Text style={st.linePrice}>{money(l.unitPrice * l.qty, cur)}</Text>
          </View>
        ))}
      </ScrollView>
      <View style={st.totRow}>
        <Text style={st.muted}>{count} 件</Text>
        <Text style={st.tot}>{money(total, cur)}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingBottom: 14 }}>
        {cart.length > 0 && <Btn label="清除" onPress={() => confirm('清除張單？', '', '清除', () => setCart([]))} />}
        <Btn label="落單 / 埋單" kind="red" big style={{ flex: 1 }} disabled={!cart.length} onPress={() => { setCartOpen(false); setCheckout(true); }} />
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', backgroundColor: c.page }}>
      <View style={{ flex: 1 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={st.cats}>
          {menu.categories.map((k) => <Chip key={k.id} label={k.name} on={k.id === cat?.id} onPress={() => setCatId(k.id)} />)}
          <Chip label="✏️ 自訂銀碼" onPress={() => setCustom(true)} />
        </ScrollView>
        <FlatList
          key={cols}
          data={cat?.items ?? []}
          numColumns={cols}
          keyExtractor={(i) => i.id}
          contentContainerStyle={{ padding: 8, paddingBottom: 24 }}
          ListEmptyComponent={<Text style={u.empty}>呢個類別未有菜式。去「菜單」加。</Text>}
          renderItem={({ item }) => {
            const inCart = cart.filter((l) => l.itemId === item.id).reduce((t, l) => t + l.qty, 0);
            return (
              <Pressable onPress={() => tapItem(item)} style={({ pressed }) => [st.tile, { maxWidth: `${100 / cols}%` as any }, item.soldOut && { opacity: 0.4 }, pressed && { transform: [{ scale: 0.97 }] }]}>
                <Text style={st.tileName}>{item.name}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={st.tilePrice}>{item.soldOut ? '售罄' : money(item.price, cur)}</Text>
                  {item.groupIds.length > 0 && <Text style={st.tileOpt}>有選項</Text>}
                </View>
                {inCart > 0 && <View style={st.tileBadge}><Text style={st.tileBadgeT}>{inCart}</Text></View>}
              </Pressable>
            );
          }}
        />
      </View>

      {wide ? (
        <View style={st.cartSide}>{cartList}</View>
      ) : (
        <Pressable style={st.cartBar} onPress={() => setCartOpen(true)}>
          <Text style={st.cartBarT}>{count ? `睇張單 · ${count} 件` : '未有嘢'}</Text>
          <Text style={st.cartBarTot}>{money(total, cur)}</Text>
        </Pressable>
      )}

      <Sheet visible={!wide && cartOpen} onClose={() => setCartOpen(false)} title="張單">
        <View style={{ height: 460, marginHorizontal: -14 }}>{cartList}</View>
      </Sheet>

      {picking && <OptionSheet menu={menu} item={picking} onClose={() => setPicking(null)} onAdd={(l) => { addLine(l); setPicking(null); }} />}

      {custom && <CustomSheet cur={cur} onClose={() => setCustom(false)} onAdd={(l) => { addLine(l); setCustom(false); }} />}

      {checkout && (
        <CheckoutSheet
          menu={menu}
          total={total}
          onClose={() => setCheckout(false)}
          onConfirm={async (info) => {
            const o = await ordersApi.create({ ...info, lines: cart, total });
            setCart([]);
            setCheckout(false);
            setPlaced(o);
          }}
        />
      )}

      <Sheet visible={!!placed} onClose={() => setPlaced(null)}>
        {placed && (
          <View style={{ alignItems: 'center', gap: 8 }}>
            <Text style={st.muted}>已落單</Text>
            <Text style={st.bigNo}>#{placed.number}</Text>
            <Text style={st.bigAmt}>{money(placed.total, cur)}</Text>
            {placed.pay === 'card' && <Text style={st.payHint}>💳 請喺卡機收 {money(placed.total, cur)}</Text>}
            {placed.pay === 'cash' && !!placed.cashReceived && placed.cashReceived >= placed.total && (
              <Text style={st.payHint}>💵 收 {money(placed.cashReceived, cur)}，找 {money(placed.cashReceived - placed.total, cur)}</Text>
            )}
            {placed.pay === 'unpaid' && <Text style={st.payHint}>未收錢，之後喺「記錄」改</Text>}
            <View style={{ flexDirection: 'row', gap: 8, alignSelf: 'stretch', marginTop: 8 }}>
              <Btn label="睇單" style={{ flex: 1 }} onPress={() => { const o = placed; setPlaced(null); onPlaced(o); }} />
              <Btn label="下一張單" kind="dark" style={{ flex: 2 }} onPress={() => setPlaced(null)} />
            </View>
          </View>
        )}
      </Sheet>
    </View>
  );
}

// ---------- pick options for one item ----------
function OptionSheet({ menu, item, onClose, onAdd }: { menu: Menu; item: Item; onClose: () => void; onAdd: (l: OrderLine) => void }) {
  const allGroups = item.groupIds.map((id) => menu.groups.find((g) => g.id === id)).filter(Boolean) as Menu['groups'];
  const [sel, setSel] = useState<Record<string, string[]>>({});
  // e.g. sweetness and ice only once a milk tea is picked as the set drink
  const groups = visibleGroups(allGroups, sel);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  const cur = menu.currency;

  const toggle = (gid: string, cid: string, max: number) =>
    setSel((p) => {
      const now = p[gid] ?? [];
      if (now.includes(cid)) return { ...p, [gid]: now.filter((x) => x !== cid) };
      if (max <= 1) return { ...p, [gid]: [cid] };
      if (now.length >= max) return p;
      return { ...p, [gid]: [...now, cid] };
    });

  const pickedG = groups.flatMap((g) =>
    (sel[g.id] ?? []).map((cid) => g.choices.find((x) => x.id === cid)).filter(Boolean).map((ch) => ({ gid: g.id, opt: { group: g.name, name: ch!.name, price: ch!.price } as PickedOption })),
  );
  const picked = pickedG.map((p) => p.opt);
  // Sets: one tick per part, with its options under it; an option no part claims gets its own tick.
  const parts: LinePart[] | undefined = item.parts?.length
    ? [
        ...item.parts.map((pt) => ({ name: pt.name, options: pickedG.filter((p) => pt.groupIds?.includes(p.gid)).map((p) => p.opt), done: false })),
        ...pickedG.filter((p) => !item.parts!.some((pt) => pt.groupIds?.includes(p.gid))).map((p) => ({ name: `${p.opt.group}：${p.opt.name}`, options: [], done: false })),
      ]
    : undefined;
  const missing = groups.filter((g) => (sel[g.id]?.length ?? 0) < g.min);
  const unit = item.price + picked.reduce((t, o) => t + o.price, 0);

  return (
    <Sheet visible onClose={onClose} title={item.name}>
      {groups.map((g) => (
        <View key={g.id} style={{ gap: 8 }}>
          <Text style={st.gTitle}>
            {g.name}
            <Text style={[st.gRule, g.min > 0 && (sel[g.id]?.length ?? 0) < g.min && { color: c.red }]}>
              {'  '}{g.min > 0 ? '必揀' : '可選'}{g.max > 1 ? ` · 最多 ${g.max} 樣` : ''}
            </Text>
          </Text>
          <View style={st.wrap}>
            {g.choices.map((ch) => {
              const on = sel[g.id]?.includes(ch.id);
              return (
                <Pressable key={ch.id} onPress={() => toggle(g.id, ch.id, g.max)} style={[st.opt, on && st.optOn]}>
                  <Text style={[st.optT, on && { color: '#fff' }]}>{ch.name}</Text>
                  {ch.price !== 0 && <Text style={[st.optP, on && { color: '#fff' }]}>{ch.price > 0 ? '+' : '−'}{money(Math.abs(ch.price), cur)}</Text>}
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
      <Text style={st.gTitle}>備註</Text>
      <Field value={note} onChangeText={setNote} placeholder="自己打備註" maxLength={60} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable style={st.qb} onPress={() => setQty((q) => Math.max(1, q - 1))}><Text style={st.qbT}>−</Text></Pressable>
        <Text style={[st.qty, { fontSize: 22 }]}>{qty}</Text>
        <Pressable style={st.qb} onPress={() => setQty((q) => q + 1)}><Text style={st.qbT}>＋</Text></Pressable>
        <Btn
          label={missing.length ? `請揀：${missing.map((g) => g.name).join('、')}` : `加入 ${money(unit * qty, cur)}`}
          kind="red"
          big
          style={{ flex: 1 }}
          disabled={missing.length > 0}
          onPress={() => onAdd({ id: uid(), itemId: item.id, name: item.name, unitPrice: unit, options: picked, ...(parts ? { parts } : {}), qty, note: note.trim(), done: false })}
        />
      </View>
    </Sheet>
  );
}

// ---------- special order: own amount + what it is ----------
function CustomSheet({ cur, onClose, onAdd }: { cur: string; onClose: () => void; onAdd: (l: OrderLine) => void }) {
  const [amount, setAmount] = useState('');
  const [what, setWhat] = useState('');
  const [qty, setQty] = useState(1);
  const price = parseMoney(amount);
  const ok = price > 0 && what.trim().length > 0;
  return (
    <Sheet visible onClose={onClose} title="自訂銀碼">
      <Field label={`銀碼（${cur}）`} value={amount} onChangeText={setAmount} placeholder="例如 12.00" keyboardType="decimal-pad" autoFocus />
      <Field label="備註：寫明係乜嘢" value={what} onChangeText={setWhat} placeholder="例如 Set A 走春卷、朋友價" maxLength={80} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable style={st.qb} onPress={() => setQty((q) => Math.max(1, q - 1))}><Text style={st.qbT}>−</Text></Pressable>
        <Text style={[st.qty, { fontSize: 22 }]}>{qty}</Text>
        <Pressable style={st.qb} onPress={() => setQty((q) => q + 1)}><Text style={st.qbT}>＋</Text></Pressable>
        <Btn
          label={!price ? '請入銀碼' : !what.trim() ? '請寫備註' : `加入 ${money(price * qty, cur)}`}
          kind="red"
          big
          style={{ flex: 1 }}
          disabled={!ok}
          onPress={() => onAdd({ id: uid(), itemId: `custom-${uid()}`, name: `✏️ ${what.trim()}`, unitPrice: price, options: [], qty, note: '', done: false })}
        />
      </View>
    </Sheet>
  );
}

// ---------- checkout ----------
type Info = { table: string; takeaway: boolean; note: string; pay: PayMethod; cashReceived?: number };
function CheckoutSheet({ menu, total, onClose, onConfirm }: { menu: Menu; total: number; onClose: () => void; onConfirm: (i: Info) => Promise<void> }) {
  const [takeaway, setTakeaway] = useState<boolean | null>(null); // must be chosen every order
  const [note, setNote] = useState('');
  const [pay, setPay] = useState<PayMethod>('card');
  const [recv, setRecv] = useState('');
  const [busy, setBusy] = useState(false);
  const cur = menu.currency;
  const received = parseMoney(recv);
  const quick = useMemo(() => {
    const steps = [500, 1000, 2000, 5000];
    return [total, ...steps.filter((v) => v > total)].slice(0, 4);
  }, [total]);

  return (
    <Sheet visible onClose={onClose} title="落單">
      <Text style={st.bigAmt2}>{money(total, cur)}</Text>
      <Text style={u.label}>而家食定攞走？</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[false, true].map((t) => (
          <Pressable key={String(t)} onPress={() => setTakeaway(t)} style={[st.pay, takeaway === t && st.payOn]}>
            <Text style={[st.payT, takeaway === t && { color: '#fff' }]}>{t ? '🥡 攞走' : '🍽 而家食'}</Text>
          </Pressable>
        ))}
      </View>
      <Field label="整張單備註" value={note} onChangeText={setNote} placeholder="可以唔填" maxLength={80} />
      <Text style={u.label}>付款</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {(['card', 'cash', 'unpaid'] as PayMethod[]).map((p) => (
          <Pressable key={p} onPress={() => setPay(p)} style={[st.pay, pay === p && st.payOn]}>
            <Text style={[st.payT, pay === p && { color: '#fff' }]}>{{ card: '💳 卡', cash: '💵 現金', unpaid: '遲啲收' }[p]}</Text>
          </Pressable>
        ))}
      </View>
      {pay === 'card' && <Text style={st.hint}>落單後喺卡機打 {money(total, cur)} 收錢</Text>}
      {pay === 'cash' && (
        <View style={{ gap: 8 }}>
          <Field value={recv} onChangeText={setRecv} placeholder="收咗幾多？（可以唔填）" keyboardType="decimal-pad" />
          <View style={st.wrap}>
            {quick.map((v) => <Pressable key={v} style={st.qn} onPress={() => setRecv((v / 100).toFixed(2))}><Text style={st.qnT}>{money(v, cur)}</Text></Pressable>)}
          </View>
          {received > 0 && <Text style={[st.change, received < total && { color: c.red }]}>{received >= total ? `找 ${money(received - total, cur)}` : '唔夠錢'}</Text>}
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
        <Btn label="返回" onPress={onClose} />
        <Btn
          label={takeaway === null ? '請揀：而家食定攞走' : '確認落單'}
          kind="red"
          big
          style={{ flex: 1 }}
          disabled={busy || takeaway === null || (pay === 'cash' && received > 0 && received < total)}
          onPress={async () => {
            setBusy(true);
            try {
              await onConfirm({ table: '', takeaway: !!takeaway, note: note.trim(), pay, cashReceived: pay === 'cash' && received ? received : undefined });
            } catch (e: any) {
              notify('落單失敗', String(e?.message ?? e));
              setBusy(false);
            }
          }}
        />
      </View>
    </Sheet>
  );
}

const st = StyleSheet.create({
  cats: { gap: 8, padding: 12 },
  tile: { flex: 1, margin: 4, minHeight: 92, padding: 12, borderRadius: 14, backgroundColor: c.bg, borderWidth: 1, borderColor: c.border, justifyContent: 'space-between' },
  tileName: { fontSize: 17, fontWeight: '700', color: c.text },
  tilePrice: { fontSize: 16, fontWeight: '900', color: c.red },
  tileOpt: { marginLeft: 'auto', fontSize: 12, color: c.muted },
  tileBadge: { position: 'absolute', top: -6, right: -6, backgroundColor: c.red, borderRadius: 13, minWidth: 26, height: 26, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  tileBadgeT: { color: '#fff', fontWeight: '900' },
  cartSide: { width: 380, backgroundColor: c.bg, borderLeftWidth: 1, borderColor: c.border, paddingTop: 8 },
  cartBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: c.red, paddingHorizontal: 18, minHeight: 60 },
  cartBarT: { color: '#fff', fontSize: 17, fontWeight: '700' },
  cartBarTot: { color: '#fff', fontSize: 22, fontWeight: '900' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10, borderBottomWidth: 1, borderStyle: 'dashed', borderColor: c.border },
  lineName: { fontSize: 16, fontWeight: '700', color: c.text },
  lineOpt: { fontSize: 13, color: c.red, marginTop: 2 },
  linePrice: { width: 72, textAlign: 'right', fontSize: 15, color: c.text },
  qb: { width: 40, height: 40, borderRadius: 20, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' },
  qbT: { fontSize: 20, fontWeight: '700', color: c.text },
  qty: { minWidth: 24, textAlign: 'center', fontWeight: '900', fontSize: 16, color: c.text },
  totRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', padding: 14, borderTopWidth: 1, borderColor: c.border },
  tot: { fontSize: 30, fontWeight: '900', color: c.text },
  muted: { color: c.muted, fontSize: 15 },
  gTitle: { fontSize: 17, fontWeight: '900', color: c.text },
  gRule: { fontSize: 13, fontWeight: '500', color: c.muted },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opt: { minHeight: 48, paddingHorizontal: 16, borderRadius: 12, borderWidth: 2, borderColor: c.border, backgroundColor: c.page, justifyContent: 'center', alignItems: 'center' },
  optOn: { backgroundColor: c.red, borderColor: c.red },
  optT: { fontSize: 16, fontWeight: '700', color: c.text },
  optP: { fontSize: 12, color: c.muted },
  qn: { paddingHorizontal: 12, minHeight: 38, borderRadius: 10, backgroundColor: c.soft, justifyContent: 'center' },
  qnT: { fontSize: 14, fontWeight: '700', color: c.text },
  pay: { flex: 1, minHeight: 60, borderRadius: 12, borderWidth: 2, borderColor: c.border, alignItems: 'center', justifyContent: 'center', backgroundColor: c.page },
  payOn: { backgroundColor: c.red, borderColor: c.red },
  payT: { fontSize: 17, fontWeight: '900', color: c.text },
  hint: { color: c.muted, textAlign: 'center' },
  change: { fontSize: 24, fontWeight: '900', textAlign: 'center', color: c.green },
  bigAmt2: { fontSize: 46, fontWeight: '900', textAlign: 'center', color: c.text },
  bigNo: { fontSize: 96, fontWeight: '900', color: c.red, lineHeight: 104 },
  bigAmt: { fontSize: 30, fontWeight: '900', color: c.text },
  payHint: { fontSize: 18, fontWeight: '700', color: c.text, textAlign: 'center' },
});
