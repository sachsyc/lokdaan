// Prices are stored in minor units (pence/cents): 1280 = 12.80

export type Choice = { id: string; name: string; price: number };
/** min 0 = optional, min 1 = must pick; max 1 = pick one, max >1 = pick several */
export type OptionGroup = { id: string; name: string; min: number; max: number; choices: Choice[] };
export type Item = { id: string; name: string; price: number; groupIds: string[]; soldOut?: boolean };
export type Category = { id: string; name: string; items: Item[] };
export type Menu = { currency: string; categories: Category[]; groups: OptionGroup[] };

export type PickedOption = { group: string; name: string; price: number };
export type OrderLine = {
  id: string;
  itemId: string;
  name: string;
  unitPrice: number; // base price + options
  options: PickedOption[];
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
