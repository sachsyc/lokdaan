// Prices are stored in minor units (pence/cents): 1280 = 12.80

export type Choice = { id: string; name: string; price: number };
/** min 0 = optional, min 1 = must pick; max 1 = pick one, max >1 = pick several */
/** showWhen: 'groupId:choiceId' entries. The group appears only once one of them is picked.
 *  Entries naming a group the item doesn't have are ignored (so the group always shows there). */
export type OptionGroup = { id: string; name: string; min: number; max: number; choices: Choice[]; showWhen?: string[] };

/** The item's groups that should be shown, given what has been picked so far. */
export function visibleGroups(groups: OptionGroup[], sel: Record<string, string[]>): OptionGroup[] {
  const shown: OptionGroup[] = [];
  for (const g of groups) {
    const refs = (g.showWhen ?? []).filter((r) => groups.some((x) => x.id === r.split(':')[0]));
    if (!refs.length || refs.some((r) => { const [gid, cid] = r.split(':'); return shown.some((x) => x.id === gid) && (sel[gid] ?? []).includes(cid); })) shown.push(g);
  }
  return shown;
}
/** A part of a set (e.g. rice, fried chicken, drink) that is ticked on its own when packing the order.
 *  groupIds: options shown under this part (e.g. the drink choice under 飲品). */
export type ItemPart = { name: string; groupIds?: string[] };
export type Item = { id: string; name: string; price: number; groupIds: string[]; soldOut?: boolean; parts?: ItemPart[] };
export type Category = { id: string; name: string; items: Item[] };
export type Menu = { currency: string; categories: Category[]; groups: OptionGroup[]; migrations?: string[] };

export type PickedOption = { group: string; name: string; price: number };
export type LinePart = { name: string; options: PickedOption[]; done: boolean };
export type OrderLine = {
  id: string;
  itemId: string;
  name: string;
  unitPrice: number; // base price + options
  options: PickedOption[];
  parts?: LinePart[]; // sets: each part ticked separately
  qty: number;
  note: string;
  done: boolean;
};
export type PayMethod = 'card' | 'cash' | 'unpaid';
export type Order = {
  id: string;
  number: number;
  day: string; // YYYY-MM-DD (local)
  createdAt: number;
  table: string;
  takeaway: boolean;
  note: string;
  lines: OrderLine[];
  total: number;
  pay: PayMethod;
  cashReceived?: number;
  status: 'pending' | 'done' | 'void';
  doneAt?: number;
};

export const PAY_LABEL: Record<PayMethod, string> = { card: '卡', cash: '現金', unpaid: '未收錢' };
