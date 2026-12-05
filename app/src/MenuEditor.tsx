import { useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Switch, Text, View } from 'react-native';
import { money, parseMoney, uid } from './store';
import { c } from './theme';
import { Category, Choice, Item, Menu, OptionGroup, ItemPart } from './types';
import { confirm, notify } from './dialog';
import { SyncPanel } from './SyncSetup';
import { seedMenu } from './seedMenu';
import { Btn, Chip, Field, Sheet, s as u } from './ui';

type ItemEdit = { item: Item; catId: string; isNew: boolean };

export function MenuEditor({ menu, save }: { menu: Menu; save: (m: Menu) => Promise<void> }) {
  const [tab, setTab] = useState<'items' | 'groups' | 'more'>('items');
  const [editItem, setEditItem] = useState<ItemEdit | null>(null);
  const [editGroup, setEditGroup] = useState<{ g: OptionGroup; isNew: boolean } | null>(null);
  const [editCat, setEditCat] = useState<{ cat: Category; isNew: boolean } | null>(null);
  const cur = menu.currency;
  const clone = (): Menu => JSON.parse(JSON.stringify(menu));

  const moveCat = (i: number, d: number) => {
    const m = clone();
    const j = i + d;
    if (j < 0 || j >= m.categories.length) return;
    [m.categories[i], m.categories[j]] = [m.categories[j], m.categories[i]];
    save(m);
  };
  const moveItem = (ci: number, ii: number, d: number) => {
    const m = clone();
    const arr = m.categories[ci].items;
    const j = ii + d;
    if (j < 0 || j >= arr.length) return;
    [arr[ii], arr[j]] = [arr[j], arr[ii]];
    save(m);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.page }}>
      <View style={st.bar}>
        <Chip label="菜式" on={tab === 'items'} onPress={() => setTab('items')} />
        <Chip label="選項" on={tab === 'groups'} onPress={() => setTab('groups')} />
        <Chip label="設定 / 匯入" on={tab === 'more'} onPress={() => setTab('more')} />
      </View>

      {tab === 'items' && (
        <ScrollView contentContainerStyle={{ padding: 12, gap: 14, paddingBottom: 40 }}>
          {menu.categories.map((cat, ci) => (
            <View key={cat.id} style={st.card}>
              <View style={st.catHead}>
                <Text style={st.catName}>{cat.name}</Text>
                <Pressable style={st.mini} onPress={() => moveCat(ci, -1)}><Text style={st.miniT}>↑</Text></Pressable>
                <Pressable style={st.mini} onPress={() => moveCat(ci, 1)}><Text style={st.miniT}>↓</Text></Pressable>
                <Pressable style={st.mini} onPress={() => setEditCat({ cat, isNew: false })}><Text style={st.miniT}>改名</Text></Pressable>
              </View>
              {cat.items.map((it, ii) => (
                <View key={it.id} style={st.itemRow}>
                  <Pressable style={{ flex: 1 }} onPress={() => setEditItem({ item: JSON.parse(JSON.stringify(it)), catId: cat.id, isNew: false })}>
                    <Text style={[st.itemName, it.soldOut && { color: c.muted }]}>{it.name}{it.soldOut ? '（售罄）' : ''}</Text>
                    <Text style={st.itemSub}>
                      {money(it.price, cur)}
                      {it.groupIds.length ? ' · ' + it.groupIds.map((g) => menu.groups.find((x) => x.id === g)?.name).filter(Boolean).join('、') : ''}
                    </Text>
                  </Pressable>
                  <Pressable style={st.mini} onPress={() => moveItem(ci, ii, -1)}><Text style={st.miniT}>↑</Text></Pressable>
                  <Pressable style={st.mini} onPress={() => moveItem(ci, ii, 1)}><Text style={st.miniT}>↓</Text></Pressable>
                </View>
              ))}
              <Btn label="＋ 加菜式" onPress={() => setEditItem({ item: { id: uid(), name: '', price: 0, groupIds: [] }, catId: cat.id, isNew: true })} />
            </View>
          ))}
          <Btn label="＋ 加類別" kind="dark" onPress={() => setEditCat({ cat: { id: uid(), name: '', items: [] }, isNew: true })} />
        </ScrollView>
      )}

      {tab === 'groups' && (
        <ScrollView contentContainerStyle={{ padding: 12, gap: 10, paddingBottom: 40 }}>
          <Text style={st.help}>選項組例如「冷熱」「甜度」「跟餐飲品」「加配」。建立之後，喺菜式度揀邊幾組適用。</Text>
          {menu.groups.map((g) => (
            <Pressable key={g.id} style={st.card} onPress={() => setEditGroup({ g: JSON.parse(JSON.stringify(g)), isNew: false })}>
              <Text style={st.catName}>{g.name}<Text style={st.itemSub}>  {g.min > 0 ? '必揀' : '可選'} · {g.max > 1 ? `最多 ${g.max} 樣` : '揀一樣'}{g.showWhen?.length ? ' · 有條件先顯示' : ''}</Text></Text>
              <Text style={st.itemSub}>{g.choices.map((ch) => ch.name + (ch.price ? ` +${money(ch.price, cur)}` : '')).join('、')}</Text>
            </Pressable>
          ))}
          <Btn label="＋ 加選項組" kind="dark" onPress={() => setEditGroup({ g: { id: uid(), name: '', min: 0, max: 1, choices: [] }, isNew: true })} />
        </ScrollView>
      )}

      {tab === 'more' && <MoreTab menu={menu} save={save} />}

      {editCat && (
        <CatSheet
          {...editCat}
          onClose={() => setEditCat(null)}
          onSave={(cat) => {
            const m = clone();
            if (editCat.isNew) m.categories.push(cat);
            else m.categories = m.categories.map((x) => (x.id === cat.id ? { ...x, name: cat.name } : x));
            save(m);
            setEditCat(null);
          }}
          onDelete={() => {
            const m = clone();
            m.categories = m.categories.filter((x) => x.id !== editCat.cat.id);
            save(m);
            setEditCat(null);
          }}
        />
      )}
      {editItem && (
        <ItemSheet
          menu={menu}
          edit={editItem}
          onClose={() => setEditItem(null)}
          onSave={(item, catId) => {
            const m = clone();
            m.categories.forEach((k) => (k.items = k.items.filter((x) => x.id !== item.id || k.id === catId)));
            const target = m.categories.find((k) => k.id === catId)!;
            const i = target.items.findIndex((x) => x.id === item.id);
            if (i >= 0) target.items[i] = item;
            else target.items.push(item);
            save(m);
            setEditItem(null);
          }}
          onDelete={() => {
            const m = clone();
            m.categories.forEach((k) => (k.items = k.items.filter((x) => x.id !== editItem.item.id)));
            save(m);
            setEditItem(null);
          }}
        />
      )}
      {editGroup && (
        <GroupSheet
          all={menu.groups}
          {...editGroup}
          cur={cur}
          onClose={() => setEditGroup(null)}
          onSave={(g) => {
            const m = clone();
            const i = m.groups.findIndex((x) => x.id === g.id);
            if (i >= 0) m.groups[i] = g;
            else m.groups.push(g);
            save(m);
            setEditGroup(null);
          }}
          onDelete={() => {
            const m = clone();
            m.groups = m.groups.filter((x) => x.id !== editGroup.g.id);
            m.categories.forEach((k) => k.items.forEach((it) => (it.groupIds = it.groupIds.filter((id) => id !== editGroup.g.id))));
            save(m);
            setEditGroup(null);
          }}
        />
      )}
    </View>
  );
}

function confirmDelete(what: string, onYes: () => void) {
  confirm(`刪除「${what}」？`, '', '刪除', onYes);
}

function CatSheet({ cat, isNew, onClose, onSave, onDelete }: { cat: Category; isNew: boolean; onClose: () => void; onSave: (c: Category) => void; onDelete: () => void }) {
  const [name, setName] = useState(cat.name);
  return (
    <Sheet visible onClose={onClose} title={isNew ? '新類別' : '改類別'}>
      <Field label="類別名" value={name} onChangeText={setName} placeholder="例如 飲品" autoFocus />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {!isNew && <Btn label="刪除" onPress={() => confirmDelete(cat.name, onDelete)} />}
        <Btn label="儲存" kind="red" style={{ flex: 1 }} disabled={!name.trim()} onPress={() => onSave({ ...cat, name: name.trim() })} />
      </View>
      {!isNew && cat.items.length > 0 && <Text style={st.help}>刪除類別會連埋入面 {cat.items.length} 樣菜式一齊刪。</Text>}
    </Sheet>
  );
}

function ItemSheet({ menu, edit, onClose, onSave, onDelete }: { menu: Menu; edit: ItemEdit; onClose: () => void; onSave: (i: Item, catId: string) => void; onDelete: () => void }) {
  const [name, setName] = useState(edit.item.name);
  const [price, setPrice] = useState(edit.item.price ? (edit.item.price / 100).toFixed(2) : '');
  const [catId, setCatId] = useState(edit.catId);
  const [groupIds, setGroupIds] = useState(edit.item.groupIds);
  const [soldOut, setSoldOut] = useState(!!edit.item.soldOut);
  const [parts, setParts] = useState<ItemPart[]>(edit.item.parts ?? []);
  const setPart = (i: number, patch: Partial<ItemPart>) => setParts((p) => p.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  return (
    <Sheet visible onClose={onClose} title={edit.isNew ? '新菜式' : '改菜式'}>
      <Field label="名稱" value={name} onChangeText={setName} placeholder="例如 焗豬扒飯" autoFocus={edit.isNew} />
      <Field label={`價錢（${menu.currency}）`} value={price} onChangeText={setPrice} placeholder="12.80" keyboardType="decimal-pad" />
      <Text style={u.label}>類別</Text>
      <View style={st.wrap}>{menu.categories.map((k) => <Chip key={k.id} label={k.name} on={k.id === catId} onPress={() => setCatId(k.id)} />)}</View>
      <Text style={u.label}>適用選項（可以揀幾組）</Text>
      <View style={st.wrap}>
        {menu.groups.map((g) => (
          <Chip key={g.id} label={g.name} on={groupIds.includes(g.id)} onPress={() => setGroupIds((p) => (p.includes(g.id) ? p.filter((x) => x !== g.id) : [...p, g.id]))} />
        ))}
        {!menu.groups.length && <Text style={st.help}>未有選項組，去「選項」分頁加。</Text>}
      </View>
      <Text style={u.label}>餐嘅組成（執單時逐樣剔；單點唔使填）</Text>
      {parts.map((pt, i) => (
        <View key={i} style={{ gap: 6, padding: 8, borderRadius: 10, borderWidth: 1, borderColor: c.border }}>
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <Field value={pt.name} onChangeText={(v) => setPart(i, { name: v })} placeholder="例如 滷肉飯" style={{ flex: 1 }} />
            <Pressable style={st.mini} onPress={() => setParts((p) => p.filter((_, k) => k !== i))}><Text style={st.miniT}>✕</Text></Pressable>
          </View>
          {groupIds.length > 0 && <Text style={st.itemSub}>喺呢樣下面顯示嘅選項：</Text>}
          <View style={st.wrap}>
            {groupIds.map((gid) => {
              const g = menu.groups.find((x) => x.id === gid);
              const on = !!pt.groupIds?.includes(gid);
              return g ? <Chip key={gid} label={g.name} on={on} onPress={() => setPart(i, { groupIds: on ? pt.groupIds!.filter((x) => x !== gid) : [...(pt.groupIds ?? []), gid] })} /> : null;
            })}
          </View>
        </View>
      ))}
      <Btn label="＋ 加一樣" onPress={() => setParts((p) => [...p, { name: '', groupIds: [] }])} />
      <View style={st.switchRow}>
        <Text style={st.itemName}>售罄（暫停供應）</Text>
        <Switch value={soldOut} onValueChange={setSoldOut} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {!edit.isNew && <Btn label="刪除" onPress={() => confirmDelete(edit.item.name, onDelete)} />}
        <Btn label="儲存" kind="red" style={{ flex: 1 }} disabled={!name.trim()} onPress={() => onSave({ ...edit.item, name: name.trim(), price: parseMoney(price), groupIds, soldOut, parts: parts.filter((p) => p.name.trim()).map((p) => ({ name: p.name.trim(), groupIds: (p.groupIds ?? []).filter((g) => groupIds.includes(g)) })) }, catId)} />
      </View>
    </Sheet>
  );
}

function GroupSheet({ g, all, isNew, cur, onClose, onSave, onDelete }: { g: OptionGroup; all: OptionGroup[]; isNew: boolean; cur: string; onClose: () => void; onSave: (g: OptionGroup) => void; onDelete: () => void }) {
  const [name, setName] = useState(g.name);
  const [required, setRequired] = useState(g.min > 0);
  const [max, setMax] = useState(String(g.max));
  const [showWhen, setShowWhen] = useState<string[]>(g.showWhen ?? []);
  const flip = (k: string) => setShowWhen((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  const [choices, setChoices] = useState<(Choice & { priceText: string })[]>(
    g.choices.map((ch) => ({ ...ch, priceText: ch.price ? (ch.price / 100).toFixed(2) : '' })),
  );
  const set = (i: number, patch: Partial<Choice & { priceText: string }>) => setChoices((p) => p.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const valid = name.trim() && choices.some((ch) => ch.name.trim());
  return (
    <Sheet visible onClose={onClose} title={isNew ? '新選項組' : '改選項組'}>
      <Field label="組名" value={name} onChangeText={setName} placeholder="例如 甜度" />
      <View style={st.switchRow}>
        <Text style={st.itemName}>必須揀</Text>
        <Switch value={required} onValueChange={setRequired} />
      </View>
      <Field label="最多揀幾多樣（1 = 只揀一樣）" value={max} onChangeText={setMax} keyboardType="number-pad" />
      <Text style={u.label}>選擇（價錢係加幾多錢，唔使加錢就留空）</Text>
      {choices.map((ch, i) => (
        <View key={ch.id} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
          <Field value={ch.name} onChangeText={(v) => set(i, { name: v })} placeholder="例如 少甜" style={{ flex: 2 }} />
          <Field value={ch.priceText} onChangeText={(v) => set(i, { priceText: v })} placeholder={`+${cur}`} keyboardType="decimal-pad" style={{ flex: 1 }} />
          <Pressable style={st.mini} onPress={() => setChoices((p) => p.filter((_, k) => k !== i))}><Text style={st.miniT}>✕</Text></Pressable>
        </View>
      ))}
      <Btn label="＋ 加選擇" onPress={() => setChoices((p) => [...p, { id: uid(), name: '', price: 0, priceText: '' }])} />
      <Text style={u.label}>只喺揀咗以下選擇先顯示呢組（全部唔揀 = 一直顯示）</Text>
      {all.filter((o) => o.id !== g.id).map((o) => (
        <View key={o.id} style={{ gap: 4 }}>
          <Text style={st.itemSub}>{o.name}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {o.choices.map((ch) => <Chip key={ch.id} label={ch.name} on={showWhen.includes(`${o.id}:${ch.id}`)} onPress={() => flip(`${o.id}:${ch.id}`)} />)}
          </View>
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {!isNew && <Btn label="刪除" onPress={() => confirmDelete(g.name, onDelete)} />}
        <Btn
          label="儲存"
          kind="red"
          style={{ flex: 1 }}
          disabled={!valid}
          onPress={() =>
            onSave({
              id: g.id,
              name: name.trim(),
              min: required ? 1 : 0,
              max: Math.max(1, parseInt(max, 10) || 1),
              choices: choices.filter((ch) => ch.name.trim()).map((ch) => ({ id: ch.id, name: ch.name.trim(), price: parseMoney(ch.priceText) })),
              ...(showWhen.length ? { showWhen } : {}),
            })
          }
        />
      </View>
    </Sheet>
  );
}

function MoreTab({ menu, save }: { menu: Menu; save: (m: Menu) => Promise<void> }) {
  const [curr, setCurr] = useState(menu.currency);
  const [json, setJson] = useState('');
  return (
    <ScrollView contentContainerStyle={{ padding: 12, gap: 12, paddingBottom: 40 }}>
      <SyncPanel />
      <View style={st.card}>
        <Field label="貨幣符號" value={curr} onChangeText={setCurr} maxLength={4} />
        <Btn label="儲存" kind="dark" onPress={() => save({ ...menu, currency: curr.trim() || '£' })} />
      </View>
      <View style={st.card}>
        <Text style={st.catName}>Pop Guys 預設菜單</Text>
        <Text style={st.help}>用最新版本嘅 Pop Guys 菜單（包括蛋、甜度、冰選項），會取代而家個菜單。</Text>
        <Btn label="載入最新預設菜單" onPress={() => confirm('載入最新預設菜單？', '你自己改過嘅菜單會被取代', '載入', () => save(seedMenu))} />
      </View>
      <View style={st.card}>
        <Text style={st.catName}>備份 / 匯入菜單</Text>
        <Text style={st.help}>「匯出」會將成個菜單變成一段文字，可以 WhatsApp / email 俾自己備份，或者俾另一部機匯入。</Text>
        <Btn
          label="匯出菜單"
          onPress={async () => {
            const text = JSON.stringify(menu);
            try {
              await Share.share({ message: text });
            } catch {
              try {
                await (globalThis as any).navigator?.clipboard?.writeText(text);
                notify('已複製菜單', '可以貼去 WhatsApp / email 備份');
              } catch {
                notify('匯出失敗');
              }
            }
          }}
        />
        <Field value={json} onChangeText={setJson} placeholder="貼上菜單文字（JSON）" multiline style={{ minHeight: 100, textAlignVertical: 'top', paddingTop: 10 }} />
        <Btn
          label="匯入（會取代而家個菜單）"
          kind="red"
          disabled={!json.trim()}
          onPress={() => {
            try {
              const m = JSON.parse(json) as Menu;
              if (!Array.isArray(m.categories) || !Array.isArray(m.groups)) throw new Error('格式唔啱');
              confirm('取代而家個菜單？', `${m.categories.length} 個類別，${m.categories.reduce((t, k) => t + k.items.length, 0)} 樣菜式`, '匯入', () => { save({ currency: m.currency || menu.currency, categories: m.categories, groups: m.groups }); setJson(''); });
            } catch (e: any) {
              notify('匯入失敗', e.message);
            }
          }}
        />
      </View>
      <Text style={[st.help, { textAlign: 'center' }]}>版本 {(globalThis as any).__BUILD ?? 'dev'}</Text>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', gap: 8, padding: 12, flexWrap: 'wrap' },
  card: { backgroundColor: c.bg, borderRadius: 14, borderWidth: 1, borderColor: c.border, padding: 12, gap: 8 },
  catHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  catName: { flex: 1, fontSize: 18, fontWeight: '900', color: c.text },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, borderTopWidth: 1, borderColor: c.border },
  itemName: { fontSize: 16, fontWeight: '700', color: c.text },
  itemSub: { fontSize: 13, color: c.muted, fontWeight: '400' },
  mini: { minWidth: 40, height: 40, paddingHorizontal: 8, borderRadius: 10, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' },
  miniT: { fontSize: 14, fontWeight: '700', color: c.text },
  help: { fontSize: 14, color: c.muted },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
});
