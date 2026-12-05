import { Menu } from './types';

// In sets A–C, sweetness and ice only matter when the drink is changed to a milk tea.
export const BOBA_IN_SET = ['set-drink:classic-boba', 'set-drink:brown-sugar-boba', 'set-drink:jasmine-boba'];

// Pop Guys Kitchen menu (from the A3 print menu). Editable in the app (菜單 tab).
export const seedMenu: Menu = {
  currency: '£',
  migrations: ['drink-rules-1', 'set-parts-1', 'snack-bag-1', 'egg-rice-noodles-1', 'pork-rice-merge-1'],
  groups: [
    { id: 'set-drink', name: '套餐飲品', min: 1, max: 1, choices: [
      { id: 'soda', name: '罐裝汽水', price: 0 },
      { id: 'water', name: '支裝水', price: 0 },
      { id: 'classic-boba', name: '轉 經典波霸奶茶', price: 200 },
      { id: 'brown-sugar-boba', name: '轉 黑糖波霸奶茶', price: 200 },
      { id: 'jasmine-boba', name: '轉 茉香珍珠奶綠', price: 200 },
    ] },
    { id: 'boba-choice', name: '珍珠奶茶', min: 1, max: 1, choices: [
      { id: 'classic-boba', name: '經典波霸奶茶', price: 0 },
      { id: 'brown-sugar-boba', name: '黑糖波霸奶茶', price: 0 },
      { id: 'jasmine-boba', name: '茉香珍珠奶綠', price: 0 },
    ] },
    { id: 'set-d-main', name: '主食', min: 1, max: 1, choices: [
      { id: 'pork-rice', name: '滷肉飯', price: 0 },
      { id: 'knuckle-rice', name: '轉 豬腳飯', price: 250 },
      { id: 'knuckle-noodles', name: '轉 豬腳拌麵', price: 250 },
    ] },
    { id: 'soft-drink', name: '汽水 / 水', min: 1, max: 1, choices: [
      { id: 'soda', name: '罐裝汽水', price: 0 },
      { id: 'water', name: '支裝水', price: 0 },
    ] },
    { id: 'soda-flavour', name: '汽水', min: 1, max: 1, showWhen: ['set-drink:soda', 'soft-drink:soda'], choices: [
      { id: 'diet-coke', name: 'Diet Coke', price: 0 },
      { id: 'sprite', name: '雪碧', price: 0 },
      { id: 'fanta', name: '芬達', price: 0 },
    ] },
    { id: 'pork-rice-egg', name: '蛋', min: 1, max: 1, choices: [
      { id: 'braised-egg', name: '滷蛋', price: 0 },
      { id: 'onsen-egg', name: '溫泉蛋', price: 50 },
    ] },
    { id: 'egg', name: '蛋', min: 0, max: 1, choices: [
      { id: 'braised-egg', name: '滷蛋', price: 0 },
      { id: 'onsen-egg', name: '溫泉蛋', price: 0 },
    ] },
    { id: 'sweet', name: '甜度', min: 0, max: 1, showWhen: BOBA_IN_SET, choices: [
      { id: 'full', name: '全糖', price: 0 },
      { id: 'half', name: '半糖', price: 0 },
      { id: 'none', name: '走甜', price: 0 },
    ] },
    { id: 'ice', name: '冰', min: 0, max: 1, showWhen: BOBA_IN_SET, choices: [
      { id: 'full-ice', name: '全冰', price: 0 },
      { id: 'half-ice', name: '半冰', price: 0 },
      { id: 'no-ice', name: '走冰', price: 0 },
    ] },
  ],
  categories: [
    { id: 'sets', name: '套餐', items: [
      { id: 'set-a', name: 'Set A 滷肉飯 + 鹽酥雞3件 + 春卷3件 + 飲品', price: 1350, groupIds: ['egg', 'set-drink', 'soda-flavour', 'sweet', 'ice'],
        parts: [{ name: '滷肉飯', groupIds: ['egg'] }, { name: '小食袋' }, { name: '飲品', groupIds: ['set-drink', 'soda-flavour', 'sweet', 'ice'] }] },
      { id: 'set-b', name: 'Set B 豬腳飯 + 鹽酥雞3件 + 春卷3件 + 飲品', price: 1550, groupIds: ['egg', 'set-drink', 'soda-flavour', 'sweet', 'ice'],
        parts: [{ name: '豬腳飯', groupIds: ['egg'] }, { name: '小食袋' }, { name: '飲品', groupIds: ['set-drink', 'soda-flavour', 'sweet', 'ice'] }] },
      { id: 'set-c', name: 'Set C 豬腳拌麵 + 鹽酥雞3件 + 春卷3件 + 飲品', price: 1550, groupIds: ['egg', 'set-drink', 'soda-flavour', 'sweet', 'ice'],
        parts: [{ name: '豬腳拌麵', groupIds: ['egg'] }, { name: '小食袋' }, { name: '飲品', groupIds: ['set-drink', 'soda-flavour', 'sweet', 'ice'] }] },
      { id: 'set-d', name: 'Set D 滷肉飯 + 珍珠奶茶', price: 1200, groupIds: ['set-d-main', 'egg', 'boba-choice', 'sweet', 'ice'],
        parts: [{ name: '主食', groupIds: ['set-d-main', 'egg'] }, { name: '珍珠奶茶', groupIds: ['boba-choice', 'sweet', 'ice'] }] },
      { id: 'set-e', name: 'Set E 鹽酥雞 + 珍珠奶茶', price: 800, groupIds: ['boba-choice', 'sweet', 'ice'],
        parts: [{ name: '鹽酥雞' }, { name: '珍珠奶茶', groupIds: ['boba-choice', 'sweet', 'ice'] }] },
    ] },
    { id: 'a-la-carte', name: '單點', items: [
      { id: 'pork-trotter-noodles', name: '台式滷豬腳拌麵', price: 1300, groupIds: ['egg'] },
      { id: 'pork-knuckle-rice', name: '台式滷豬腳飯', price: 1300, groupIds: ['egg'] },
      // 滷蛋 £9.50, 溫泉蛋 £10.00
      { id: 'pork-rice', name: '台式滷肉飯', price: 950, groupIds: ['pork-rice-egg'] },
      { id: 'fried-chicken', name: '鹽酥雞', price: 600, groupIds: [] },
      { id: 'spring-rolls', name: '椒鹽春卷', price: 450, groupIds: [] },
    ] },
    { id: 'drinks', name: '飲品', items: [
      { id: 'classic-boba', name: '經典波霸奶茶', price: 400, groupIds: ['sweet', 'ice'] },
      { id: 'brown-sugar-boba', name: '黑糖波霸奶茶', price: 400, groupIds: ['sweet', 'ice'] },
      { id: 'jasmine-boba', name: '茉香珍珠奶綠', price: 400, groupIds: ['sweet', 'ice'] },
      { id: 'soft-drink', name: '罐裝汽水 / 支裝水', price: 100, groupIds: ['soft-drink', 'soda-flavour'] },
    ] },
  ],
};

/** Brings a menu saved before the drink rules up to date: sweetness/ice only for milk tea in sets,
 *  and a soda flavour choice. Runs once per menu; returns null when nothing changes. */
export function upgradeMenu(m: Menu): Menu | null {
  let changed = false;
  const x: Menu = JSON.parse(JSON.stringify(m));
  if (!x.migrations?.includes('drink-rules-1')) { drinkRules(x); changed = true; }
  if (!x.migrations?.includes('set-parts-1')) { setParts(x); changed = true; }
  if (!x.migrations?.includes('snack-bag-1')) { snackBag(x); changed = true; }
  if (!x.migrations?.includes('egg-rice-noodles-1')) { eggRiceNoodles(x); changed = true; }
  if (!x.migrations?.includes('pork-rice-merge-1')) { porkRiceMerge(x); changed = true; }
  return changed ? x : null;
}

/** The two braised pork rice dishes become one, where the egg is picked: 滷蛋 £9.50, 溫泉蛋 £10.00. */
function porkRiceMerge(x: Menu) {
  x.migrations = [...(x.migrations ?? []), 'pork-rice-merge-1'];
  for (const cat of x.categories) {
    const a = cat.items.findIndex((i) => i.id === 'onsen-pork-rice');
    const b = cat.items.findIndex((i) => i.id === 'pork-rice');
    if (a < 0 || b < 0) continue;
    if (!x.groups.some((g) => g.id === 'pork-rice-egg')) {
      const g = seedMenu.groups.find((g) => g.id === 'pork-rice-egg')!;
      const at = x.groups.findIndex((g) => g.id === 'egg');
      x.groups.splice(at >= 0 ? at : x.groups.length, 0, JSON.parse(JSON.stringify(g)));
    }
    const merged = { id: 'pork-rice', name: '台式滷肉飯', price: 950, groupIds: ['pork-rice-egg'] };
    cat.items[Math.min(a, b)] = merged;
    cat.items.splice(Math.max(a, b), 1);
  }
}

/** Egg only with rice or noodles: not in Set E (fried chicken + milk tea); added to the noodles. */
function eggRiceNoodles(x: Menu) {
  x.migrations = [...(x.migrations ?? []), 'egg-rice-noodles-1'];
  for (const cat of x.categories)
    for (const it of cat.items) {
      if (it.id === 'set-e') {
        it.groupIds = it.groupIds.filter((g) => g !== 'egg');
        it.parts?.forEach((p) => { if (p.groupIds) p.groupIds = p.groupIds.filter((g) => g !== 'egg'); });
      }
      if (it.id === 'pork-trotter-noodles' && !it.groupIds.includes('egg') && x.groups.some((g) => g.id === 'egg')) it.groupIds = ['egg', ...it.groupIds];
    }
}

/** Set D can switch to pork knuckle noodles (+£2.50); the chicken and spring rolls of sets A–C are packed
 *  together as one 小食袋. */
function snackBag(x: Menu) {
  x.migrations = [...(x.migrations ?? []), 'snack-bag-1'];
  const main = x.groups.find((g) => g.id === 'set-d-main');
  if (main && !main.choices.some((c) => c.id === 'knuckle-noodles')) {
    const at = main.choices.findIndex((c) => c.id === 'knuckle-rice');
    main.choices.splice(at >= 0 ? at + 1 : main.choices.length, 0, { id: 'knuckle-noodles', name: '轉 豬腳拌麵', price: 250 });
  }
  for (const cat of x.categories)
    for (const it of cat.items) {
      if (!it.parts) continue;
      const i = it.parts.findIndex((p) => p.name === '鹽酥雞 3件');
      const j = it.parts.findIndex((p) => p.name === '椒鹽春卷 3件');
      if (i >= 0 && j >= 0) {
        it.parts[Math.min(i, j)] = { name: '小食袋' };
        it.parts.splice(Math.max(i, j), 1);
      }
      if (it.id === 'set-d') it.parts.forEach((p) => { if (p.name === '飯') p.name = '主食'; });
    }
}

/** Sets get their parts (rice, chicken, spring rolls, drink…) so each can be ticked when packing. */
function setParts(x: Menu) {
  x.migrations = [...(x.migrations ?? []), 'set-parts-1'];
  const seedItems = seedMenu.categories.flatMap((c) => c.items);
  for (const cat of x.categories)
    for (const it of cat.items) {
      const from = seedItems.find((s) => s.id === it.id);
      if (!from?.parts || it.parts?.length) continue;
      it.parts = from.parts.map((p) => ({ name: p.name, groupIds: (p.groupIds ?? []).filter((g) => it.groupIds.includes(g)) }));
    }
}

function drinkRules(x: Menu) {
  x.migrations = [...(x.migrations ?? []), 'drink-rules-1'];
  const setDrink = x.groups.find((g) => g.id === 'set-drink');
  if (setDrink) {
    for (const g of x.groups) if ((g.id === 'sweet' || g.id === 'ice') && !g.showWhen?.length) g.showWhen = BOBA_IN_SET;
    const hasSoda = (gid: string) => x.groups.find((g) => g.id === gid)?.choices.some((c) => c.id === 'soda');
    if (!x.groups.some((g) => g.id === 'soda-flavour') && hasSoda('set-drink')) {
      const flavour = seedMenu.groups.find((g) => g.id === 'soda-flavour')!;
      const idx = x.groups.findIndex((g) => g.id === 'soft-drink');
      x.groups.splice(idx >= 0 ? idx + 1 : x.groups.length, 0, JSON.parse(JSON.stringify(flavour)));
      for (const cat of x.categories)
        for (const it of cat.items) {
          const at = Math.max(it.groupIds.indexOf('set-drink'), hasSoda('soft-drink') ? it.groupIds.indexOf('soft-drink') : -1);
          if (at >= 0 && !it.groupIds.includes('soda-flavour')) it.groupIds.splice(at + 1, 0, 'soda-flavour');
        }
    }
  }
}
