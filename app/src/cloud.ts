// Shared storage through Firebase (Firestore), so every phone sees the same orders live.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FirebaseApp, FirebaseOptions, deleteApp, getApps, initializeApp } from 'firebase/app';
import * as FA from 'firebase/auth';
import { connectFirestoreEmulator } from 'firebase/firestore';
import {
  Firestore,
  FieldPath,
  arrayUnion,
  deleteField,
  collection,
  doc,
  getDoc,
  getDocFromCache,
  getDocFromServer,
  initializeFirestore,
  memoryLocalCache,
  onSnapshot,
  persistentLocalCache,
  persistentSingleTabManager,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Platform } from 'react-native';
import { Backend, NewOrder, today, uid } from './backend';
import { Menu, Order } from './types';

export type SyncConfig = { firebase: FirebaseOptions; email: string };
const KEY = 'pos.sync.v1';

export const loadSyncConfig = async (): Promise<SyncConfig | null> => {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};
export const saveSyncConfig = (c: SyncConfig | null) => (c ? AsyncStorage.setItem(KEY, JSON.stringify(c)) : AsyncStorage.removeItem(KEY));

/** Accepts the firebaseConfig snippet as Firebase shows it (JS object) or as JSON. */
export function parseFirebaseConfig(text: string): FirebaseOptions {
  const pick = (k: string) => text.match(new RegExp(`["']?${k}["']?\\s*:\\s*["']([^"']+)["']`))?.[1];
  const cfg: FirebaseOptions = {
    apiKey: pick('apiKey'),
    authDomain: pick('authDomain'),
    projectId: pick('projectId'),
    storageBucket: pick('storageBucket'),
    messagingSenderId: pick('messagingSenderId'),
    appId: pick('appId'),
  };
  if (!cfg.apiKey || !cfg.projectId || !cfg.appId) throw new Error('搵唔到 apiKey / projectId / appId，請貼上成段 firebaseConfig');
  return cfg;
}

let app: FirebaseApp | null = null;
let auth: FA.Auth | null = null;
let db: Firestore | null = null;

export async function startFirebase(cfg: FirebaseOptions) {
  for (const a of getApps()) await deleteApp(a);
  app = initializeApp(cfg);
  const emulator = !!cfg.projectId?.startsWith('demo-'); // local test project (Firebase emulator) only
  if (Platform.OS === 'web') {
    auth = FA.getAuth(app);
    if (emulator) FA.connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
    await FA.setPersistence(auth, FA.browserLocalPersistence);
  } else {
    // React Native build of firebase/auth provides this; keeps staff signed in after restarts.
    const rnPersistence = (FA as any).getReactNativePersistence?.(AsyncStorage);
    auth = FA.initializeAuth(app, rnPersistence ? { persistence: rnPersistence } : {});
    if (emulator) FA.connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
  }
  db = initializeFirestore(app, {
    ignoreUndefinedProperties: true,
    localCache: Platform.OS === 'web' ? persistentLocalCache({ tabManager: persistentSingleTabManager(undefined) }) : memoryLocalCache(),
    ...(Platform.OS === 'web' ? {} : { experimentalAutoDetectLongPolling: true }),
  });
  if (emulator) connectFirestoreEmulator(db, 'localhost', 8085);
  return auth;
}

/** After sign-in: can this account read the shop's data? 'offline' when the server can't be reached. */
export async function checkAccess(): Promise<'ok' | 'denied' | 'offline'> {
  try {
    await withTimeout(getDocFromServer(doc(db!, 'meta', 'menu')), 8000);
    return 'ok';
  } catch (e: any) {
    return String(e?.code ?? e).includes('permission-denied') ? 'denied' : 'offline';
  }
}

export const signIn = (email: string, password: string) => FA.signInWithEmailAndPassword(auth!, email.trim(), password);
export const signOut = () => (auth ? FA.signOut(auth) : Promise.resolve());
export const onUser = (cb: (u: FA.User | null) => void) => FA.onAuthStateChanged(auth!, cb);

// Ticks are kept in a map on the order (ticks.<lineId> / ticks.<lineId>~<part>), so each tick is its
// own field: it shows at once on this phone, works offline, and two phones ticking different things
// never overwrite each other.
type Ticks = Record<string, boolean>;
const tickKey = (lineId: string, part?: number) => (part === undefined ? lineId : `${lineId}~${part}`);
function applyTicks(raw: Order & { ticks?: Ticks }): Order {
  const t = raw.ticks;
  delete raw.ticks;
  if (t)
    for (const l of raw.lines) {
      if (t[l.id] !== undefined) l.done = t[l.id];
      l.parts?.forEach((p, i) => { const v = t[tickKey(l.id, i)]; if (v !== undefined) p.done = v; });
    }
  return raw;
}
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

export function createCloudBackend(): Backend {
  const d = db!;
  const lastLists = new Map<string, Order[]>();
  const orderRef = (id: string) => doc(d, 'orders', id);

  return {
    kind: 'cloud',
    watchMenu(cb) {
      return onSnapshot(doc(d, 'meta', 'menu'), (s) => cb(s.exists() ? (s.data() as Menu) : null), () => {});
    },
    saveMenu: (m) => setDoc(doc(d, 'meta', 'menu'), JSON.parse(JSON.stringify(m))),
    watchOrders(day, cb, onStatus) {
      return onSnapshot(
        query(collection(d, 'orders'), where('day', '==', day)),
        { includeMetadataChanges: true },
        (s) => {
          const list = s.docs.map((x) => applyTicks(x.data() as Order)).sort((a, b) => a.number - b.number || a.createdAt - b.createdAt);
          lastLists.set(day, list);
          cb(list);
          onStatus?.(s.metadata.fromCache ? 'offline' : 'ok');
        },
        () => onStatus?.('error'),
      );
    },
    async createOrder(o: NewOrder) {
      const day = today();
      const id = uid();
      let number: number;
      try {
        // One number per order across all phones: claim it in a transaction.
        number = await withTimeout(
          runTransaction(d, async (tx) => {
            const ref = doc(d, 'counters', day);
            const cur = await tx.get(ref);
            const n = ((cur.exists() ? (cur.data().n as number) : 0) || 0) + 1;
            tx.set(ref, { n });
            return n;
          }),
          6000,
        );
      } catch {
        // Offline: continue from the highest number this phone has seen; it syncs when back online.
        number = Math.max(0, ...(lastLists.get(day) ?? []).map((x) => x.number)) + 1;
      }
      const order: Order = { ...o, id, number, day, createdAt: Date.now(), status: 'pending' };
      // Don't wait for the server: offline writes are queued and sent later.
      setDoc(orderRef(id), JSON.parse(JSON.stringify(order))).catch(() => {});
      setDoc(doc(d, 'meta', 'days'), { list: arrayUnion(day) }, { merge: true }).catch(() => {});
      return order;
    },
    async updateOrder(day, id, fn) {
      // Work from what this phone already shows (kept live by watchOrders); no waiting for the server.
      let base = lastLists.get(day)?.find((x) => x.id === id);
      if (!base) {
        const s = (await getDocFromCache(orderRef(id)).catch(() => null)) ?? (await getDoc(orderRef(id)).catch(() => null));
        if (!s?.exists()) return;
        base = applyTicks(s.data() as Order);
      }
      const before = clone(base);
      const after = clone(base);
      fn(after);
      const pairs: unknown[] = [];
      after.lines.forEach((l, li) => {
        const b = before.lines[li];
        if (!b || b.id !== l.id) return;
        if (!!l.done !== !!b.done) pairs.push(new FieldPath('ticks', tickKey(l.id)), !!l.done);
        l.parts?.forEach((p, i) => { if (!!p.done !== !!b.parts?.[i]?.done) pairs.push(new FieldPath('ticks', tickKey(l.id, i)), !!p.done); });
      });
      for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
        if (k === 'lines') continue;
        const a = (after as any)[k], b = (before as any)[k];
        if (JSON.stringify(a) !== JSON.stringify(b)) pairs.push(k, a === undefined ? deleteField() : a);
      }
      if (!pairs.length) return;
      const [f, v, ...rest] = pairs;
      // Applied locally at once (the list updates straight away); sent to the server in the background.
      updateDoc(orderRef(id), f as string, v, ...rest).catch((e) => console.warn('update failed', e));
    },
    async days() {
      const s = await getDoc(doc(d, 'meta', 'days')).catch(() => null);
      const list = ((s?.exists() ? s.data().list : []) as string[]) ?? [];
      return [...list].sort().reverse();
    },
  };
}
