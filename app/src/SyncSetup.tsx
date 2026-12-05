import { ReactNode, createContext, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Backend, readJson } from './backend';
import { SyncConfig, checkAccess, createCloudBackend, loadSyncConfig, onUser, saveSyncConfig, signIn, signOut, startFirebase } from './cloud';
import { confirm, notify } from './dialog';
import { BackendContext } from './store';
import { c } from './theme';
import { Menu } from './types';
import { seedMenu, upgradeMenu } from './seedMenu';
import { Btn, Field } from './ui';

// The shop's Firebase project. A web config is public by design; access is limited by the
// sign-in and by firestore.rules (only the shop account's email may read or write).
const SHOP_FIREBASE = {
  apiKey: 'AIzaSyAFjjsVUaJN5JUwQ6IEAv19v8N6YxTEGrM',
  authDomain: 'lokdaan-31e79.firebaseapp.com',
  projectId: 'lokdaan-31e79',
  storageBucket: 'lokdaan-31e79.firebasestorage.app',
  messagingSenderId: '584546534858',
  appId: '1:584546534858:web:5c5c6fe263207a50d97b33',
};

type SyncCtx = { email: string; logout: () => void };
const Ctx = createContext<SyncCtx>({ email: '', logout: () => {} });
export const useSync = () => useContext(Ctx);

function errText(e: any) {
  const code = String(e?.code ?? e?.message ?? e);
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found') || code.includes('invalid-email')) return 'Email 或密碼唔啱';
  if (code.includes('too-many-requests')) return '試錯太多次，請等一陣再試';
  if (code.includes('network')) return '連唔到網絡';
  return code;
}

/** Everything lives in the shop's Firebase project, so every signed-in phone sees the same orders.
 *  Nothing is shown until someone signs in with the shop account. */
export function SyncProvider({ children }: { children: ReactNode }) {
  const [cfg, setCfg] = useState<SyncConfig | null>(null);
  const [backend, setBackend] = useState<Backend | null>(null);
  const [state, setState] = useState<'loading' | 'login' | 'ready' | 'broken'>('loading');
  const [problem, setProblem] = useState('');

  useEffect(() => {
    let stop = () => {};
    (async () => {
      const saved = await loadSyncConfig();
      const config: SyncConfig = { firebase: saved?.firebase ?? SHOP_FIREBASE, email: saved?.email ?? '' };
      setCfg(config);
      try {
        await startFirebase(config.firebase);
      } catch (e) {
        setProblem(errText(e));
        return setState('broken');
      }
      stop = onUser(async (u) => {
        if (!u) {
          setBackend(null);
          return setState('login');
        }
        const access = await checkAccess();
        if (access === 'denied') {
          notify('呢個帳號冇權限', `${u.email} 登入到，但係 Firebase 嘅 Rules 唔俾佢讀寫。請去 Firebase → Firestore → Rules，將入面嘅 email 改做 ${u.email}，再撳 Publish。`);
          await signOut();
          return;
        }
        const cloud = createCloudBackend();
        await ensureMenu(cloud);
        setBackend(cloud);
        setState('ready');
      });
    })();
    return () => stop();
  }, []);

  const ctx: SyncCtx = {
    email: cfg?.email ?? '',
    logout() {
      confirm('登出？', '登出之後要再輸入 email 同密碼先用得。', '登出', () => signOut());
    },
  };

  if (state === 'loading' || (state === 'ready' && !backend)) return <View style={st.page}><ActivityIndicator style={{ marginTop: 80 }} color={c.red} /></View>;
  if (state === 'broken') return <View style={st.page}><View style={st.login}><Text style={st.title}>開唔到</Text><Text style={st.help}>{problem}</Text></View></View>;
  if (state === 'login')
    return (
      <View style={st.page}>
        <LoginScreen
          email={cfg?.email ?? ''}
          onDone={async (email) => {
            const next = { firebase: cfg!.firebase, email };
            setCfg(next);
            await saveSyncConfig(next);
          }}
        />
      </View>
    );
  return (
    <Ctx.Provider value={ctx}>
      <BackendContext.Provider value={backend!}>{children}</BackendContext.Provider>
    </Ctx.Provider>
  );
}

/** First sign-in ever: the cloud has no menu yet, so bring this phone's (or the default) one. */
async function ensureMenu(cloud: Backend) {
  const cloudMenu = await new Promise<Menu | null | undefined>((res) => {
    let done = false;
    const un = cloud.watchMenu((m) => { if (!done) { done = true; res(m); setTimeout(un); } });
    setTimeout(() => { if (!done) { done = true; res(undefined); un(); } }, 8000); // offline: leave it
  });
  if (cloudMenu === null) {
    const local = await readJson<Menu | null>('pos.menu.v1', null);
    await cloud.saveMenu(local ? upgradeMenu(local) ?? local : seedMenu).catch(() => {});
  }
}

function LoginScreen({ email: email0, onDone }: { email: string; onDone: (email: string) => Promise<void> }) {
  const [email, setEmail] = useState(email0);
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  async function go() {
    if (!email.trim() || !pw) return;
    setBusy(true);
    try {
      await onDone(email.trim());
      await signIn(email.trim(), pw);
    } catch (e) {
      notify('登入失敗', errText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={st.login}>
      <Text style={st.title}>Pop Guys 落單</Text>
      <Text style={st.help}>請用舖頭帳號登入</Text>
      <Field value={email} onChangeText={setEmail} placeholder="Email" autoCapitalize="none" keyboardType="email-address" autoCorrect={false} autoComplete="email" />
      <Field value={pw} onChangeText={setPw} placeholder="密碼" secureTextEntry autoComplete="password" onSubmitEditing={go} />
      <Btn label={busy ? '登入中…' : '登入'} kind="red" big disabled={busy || !email.trim() || !pw} onPress={go} />
    </View>
  );
}

/** Shown in 菜單 → 設定: which account this phone uses, and sign out. */
export function SyncPanel() {
  const { email, logout } = useSync();
  return (
    <View style={st.card}>
      <Text style={st.cardTitle}>帳號</Text>
      <Text style={st.help}>已登入：{email}。所有用呢個帳號登入嘅手機都見到同一份菜單同單。</Text>
      <Btn label="登出" onPress={logout} />
    </View>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: c.page },
  login: { flex: 1, padding: 24, gap: 14, justifyContent: 'center', maxWidth: 460, width: '100%', alignSelf: 'center' },
  title: { fontSize: 28, fontWeight: '900', color: c.text },
  help: { fontSize: 14, color: c.muted },
  card: { backgroundColor: c.bg, borderRadius: 14, borderWidth: 1, borderColor: c.border, padding: 12, gap: 8 },
  cardTitle: { fontSize: 18, fontWeight: '900', color: c.text },
});
