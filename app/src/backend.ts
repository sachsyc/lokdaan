import AsyncStorage from '@react-native-async-storage/async-storage';
import { Menu, Order } from './types';

export type NewOrder = Omit<Order, 'id' | 'number' | 'day' | 'createdAt' | 'status'>;
export type Unsub = () => void;

/** Where menu and orders live: this device only, or shared through Firebase. */
export interface Backend {
  kind: 'local' | 'cloud';
  watchMenu(cb: (m: Menu | null) => void): Unsub;
  saveMenu(m: Menu): Promise<void>;
  watchOrders(day: string, cb: (list: Order[]) => void, onStatus?: (s: SyncStatus) => void): Unsub;
  createOrder(o: NewOrder): Promise<Order>;
  updateOrder(day: string, id: string, fn: (o: Order) => void): Promise<void>;
  days(): Promise<string[]>;
}
export type SyncStatus = 'ok' | 'offline' | 'error';

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export function today(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

// ---------------- this device only ----------------
const K = {
  menu: 'pos.menu.v1',
  orders: (day: string) => `pos.orders.${day}`,
  counter: (day: string) => `pos.counter.${day}`,
  days: 'pos.days',
};

export function createLocalBackend(): Backend {
  let chain: Promise<unknown> = Promise.resolve();
  const serial = <T,>(fn: () => Promise<T>): Promise<T> => {
    const next = chain.then(fn, fn);
    chain = next.catch(() => {});
    return next;
  };
  const orderSubs = new Set<{ day: string; cb: (l: Order[]) => void }>();
  const menuSubs = new Set<(m: Menu | null) => void>();
  const emit = async (day: string) => {
    const list = await readJson<Order[]>(K.orders(day), []);
    orderSubs.forEach((s) => s.day === day && s.cb(list));
  };

  return {
    kind: 'local',
    watchMenu(cb) {
      menuSubs.add(cb);
      readJson<Menu | null>(K.menu, null).then(cb);
      return () => menuSubs.delete(cb);
    },
    async saveMenu(m) {
      await AsyncStorage.setItem(K.menu, JSON.stringify(m));
      menuSubs.forEach((cb) => cb(m));
    },
    watchOrders(day, cb, onStatus) {
      const s = { day, cb };
      orderSubs.add(s);
      readJson<Order[]>(K.orders(day), []).then(cb);
      onStatus?.('ok');
      return () => orderSubs.delete(s);
    },
    createOrder: (o) =>
      serial(async () => {
        const day = today();
        const n = (await readJson<number>(K.counter(day), 0)) + 1;
        const order: Order = { ...o, id: uid(), number: n, day, createdAt: Date.now(), status: 'pending' };
        const list = await readJson<Order[]>(K.orders(day), []);
        list.push(order);
        const days = await readJson<string[]>(K.days, []);
        if (!days.includes(day)) days.unshift(day);
        await AsyncStorage.multiSet([
          [K.orders(day), JSON.stringify(list)],
          [K.counter(day), JSON.stringify(n)],
          [K.days, JSON.stringify(days.slice(0, 400))],
        ]);
        emit(day);
        return order;
      }),
    updateOrder: (day, id, fn) =>
      serial(async () => {
        const list = await readJson<Order[]>(K.orders(day), []);
        const o = list.find((x) => x.id === id);
        if (!o) return;
        fn(o);
        await AsyncStorage.setItem(K.orders(day), JSON.stringify(list));
        emit(day);
      }),
    days: () => readJson<string[]>(K.days, []),
  };
}
