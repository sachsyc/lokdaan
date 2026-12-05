import { createContext, useContext, useEffect, useState } from 'react';
import { Backend, SyncStatus, createLocalBackend, today, uid } from './backend';
import { seedMenu, upgradeMenu } from './seedMenu';
import { Menu, Order } from './types';

export { today, uid };

export function hhmm(t: number) {
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
export function money(minor: number, cur: string) {
  return `${cur}${(Math.round(minor) / 100).toFixed(2)}`;
}
export function parseMoney(s: string) {
  const n = parseFloat(String(s).replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

export const localBackend = createLocalBackend();
export const BackendContext = createContext<Backend>(localBackend);
export const useBackend = () => useContext(BackendContext);

export function useMenu() {
  const be = useBackend();
  const [menu, setMenu] = useState<Menu | null>(null);
  useEffect(() => {
    setMenu(null);
    return be.watchMenu((m) => {
      const up = m && upgradeMenu(m);
      if (up) {
        setMenu(up);
        be.saveMenu(up).catch(() => {});
      } else setMenu(m ?? seedMenu);
    });
  }, [be]);
  return { menu, save: (m: Menu) => be.saveMenu(m) };
}

/** Live list of a day's orders (from this phone, or from every phone when synced). */
export function useOrders(day: string, onStatus?: (s: SyncStatus) => void) {
  const be = useBackend();
  const [orders, setOrders] = useState<Order[]>([]);
  useEffect(() => {
    setOrders([]);
    return be.watchOrders(day, setOrders, onStatus);
  }, [be, day]);
  return orders;
}

/** Use inside components: ordersApi(be).update(...) */
export function useOrdersApi() {
  const be = useBackend();
  return { create: be.createOrder, update: be.updateOrder, days: be.days };
}

/** Current local date, updating after midnight. */
export function useToday() {
  const [d, setD] = useState(today());
  useEffect(() => {
    const t = setInterval(() => setD(today()), 30000);
    return () => clearInterval(t);
  }, []);
  return d;
}

/** Re-render every 30 s (for "waiting N min" labels). */
export function useTick(ms = 30000) {
  const [, set] = useState(0);
  useEffect(() => {
    const t = setInterval(() => set((x) => x + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
}
