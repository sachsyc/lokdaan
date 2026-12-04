import { ReactNode, createContext, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Backend, readJson } from './backend';
import { SyncConfig, createCloudBackend, loadSyncConfig, onUser, parseFirebaseConfig, saveSyncConfig, signIn, signOut, startFirebase } from './cloud';
import { notify, confirm } from './dialog';
import { BackendContext, localBackend } from './store';
import { c } from './theme';
import { Menu } from './types';
import { seedMenu } from './seedMenu';
import { Btn, Field } from './ui';

type SyncCtx = {
  config: SyncConfig | null;
  connect: (configText: string, email: string, password: string) => Promise<void>;
  disconnect: () => void;
};
// The shop's Firebase project. A web config is public by design; access is limited by the
// sign-in and by firestore.rules.
const SHOP_FIREBASE = {
  apiKey: 'AIzaSyAFjjsVUaJN5JUwQ6IEAv19v8N6YxTEGrM',
  authDomain: 'lokdaan-31e79.firebaseapp.com',
  projectId: 'lokdaan-31e79',
  storageBucket: 'lokdaan-31e79.firebasestorage.app',
  messagingSenderId: '584546534858',
  appId: '1:584546534858:web:5c5c6fe263207a50d97b33',
};

const Ctx = createContext<SyncCtx>({ config: null, connect: async () => {}, disconnect: () => {} });
export const useSync = () => useContext(Ctx);

function errText(e: any) {
  const code = String(e?.code ?? e?.message ?? e);
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'Email 或密碼唔啱';
  if (code.includes('network')) return '連唔到網絡';
  if (code.includes('api-key')) return 'firebaseConfig 唔啱（apiKey）';
  return code;
}

/** Chooses local or cloud storage and shows the sign-in screen when sync is set up but nobody is signed in. */
export function SyncProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<SyncConfig | null | undefined>(undefined);
  const [backend, setBackend] = useState<Backend | null>(null);
  const [needLogin, setNeedLogin] = useState(false);

  async function start(cfg: SyncConfig) {
    await startFirebase(cfg.firebase);
    return new Promise<void>((resolve) => {
      onUser((u) => {
        if (u) {
          setBackend(createCloudBackend());
          setNeedLogin(false);
        } else {
          setNeedLogin(true);
        }
        resolve();
      });
    });
  }

  useEffect(() => {
    loadSyncConfig().then(async (cfg) => {
      setConfig(cfg);
      if (!cfg) return setBackend(localBackend);
      try {
        await start(cfg);
      } catch (e) {
        notify('同步設定有問題', errText(e));
        setBackend(localBackend);
      }
    });
  }, []);

  const ctx: SyncCtx = {
    config: config ?? null,
    async connect(configText, email, password) {
      const cfg: SyncConfig = { firebase: configText.trim() ? parseFirebaseConfig(configText) : SHOP_FIREBASE, email: email.trim() };
      await startFirebase(cfg.firebase);
      await signIn(cfg.email, password);
      await saveSyncConfig(cfg);
      const cloud = createCloudBackend();
      // First phone to connect brings its menu to the cloud.
      const cloudMenu = await new Promise<Menu | null>((res) => {
        const un = cloud.watchMenu((m) => { un(); res(m); });
      });
      if (!cloudMenu) {
        const local = await readJson<Menu | null>('pos.menu.v1', null);
        await cloud.saveMenu(local ?? seedMenu);
      }
      setConfig(cfg);
      setBackend(cloud);
      setNeedLogin(false);
    },
    disconnect() {
      confirm('停止同步？', '呢部機會返用本機資料，雲端資料唔會刪除。', '停止同步', async () => {
        await signOut();
        await saveSyncConfig(null);
        setConfig(null);
        setNeedLogin(false);
        setBackend(localBackend);
      });
    },
  };

  if (config === undefined || (!backend && !needLogin)) return <View style={st.page}><ActivityIndicator style={{ marginTop: 80 }} color={c.red} /></View>;
  if (needLogin && config) return <Ctx.Provider value={ctx}><View style={st.page}><LoginScreen email={config.email} /></View></Ctx.Provider>;
  return (
    <Ctx.Provider value={ctx}>
      <BackendContext.Provider value={backend!}>{children}</BackendContext.Provider>
    </Ctx.Provider>
  );
}

function LoginScreen({ email }: { email: string }) {
  const { disconnect } = useSync();
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <View style={st.login}>
      <Text style={st.title}>登入舖頭帳號</Text>
      <Text style={st.help}>{email}</Text>
      <Field value={pw} onChangeText={setPw} placeholder="密碼" secureTextEntry autoFocus onSubmitEditing={() => go()} />
      <Btn label={busy ? '登入中…' : '登入'} kind="red" big disabled={busy || !pw} onPress={go} />
      <Btn label="唔用同步，用返本機資料" onPress={disconnect} />
    </View>
  );
  async function go() {
    setBusy(true);
    try {
      await signIn(email, pw);
    } catch (e) {
      notify('登入失敗', errText(e));
    } finally {
      setBusy(false);
    }
  }
}

/** Shown in 菜單 → 設定: connect this phone to the shared Firebase project. */
export function SyncPanel() {
  const { config, connect, disconnect } = useSync();
  const [cfgText, setCfgText] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [other, setOther] = useState(false);

  if (config)
    return (
      <View style={st.card}>
        <Text style={st.cardTitle}>同步：已開啟 ✅</Text>
        <Text style={st.help}>帳號 {config.email}（Firebase 項目 {config.firebase.projectId}）。所有登入咗呢個帳號嘅手機都會見到同一份菜單同單。</Text>
        <Btn label="停止同步" onPress={disconnect} />
      </View>
    );

  return (
    <View style={st.card}>
      <Text style={st.cardTitle}>多部手機同步</Text>
      <Text style={st.help}>輸入舖頭帳號 email 同密碼，撳「開啟同步」。每部手機都做一次。</Text>
      {!other && <Text style={st.link} onPress={() => setOther(true)}>用另一個 Firebase 項目…</Text>}
      {other && <Field value={cfgText} onChangeText={setCfgText} placeholder={'const firebaseConfig = {\n  apiKey: "…",\n  …\n};'} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 110, textAlignVertical: 'top', paddingTop: 10, fontSize: 13 }} />}
      <Field value={email} onChangeText={setEmail} placeholder="舖頭帳號 email" autoCapitalize="none" keyboardType="email-address" autoCorrect={false} />
      <Field value={pw} onChangeText={setPw} placeholder="密碼" secureTextEntry />
      <Btn
        label={busy ? '連接中…' : '開啟同步'}
        kind="red"
        disabled={busy || !email.trim() || !pw}
        onPress={async () => {
          setBusy(true);
          try {
            await connect(cfgText, email, pw);
            notify('同步已開啟', '而家呢部機會同其他手機共用菜單同單。');
          } catch (e) {
            notify('開啟同步失敗', errText(e));
          } finally {
            setBusy(false);
          }
        }}
      />
    </View>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: c.page },
  login: { flex: 1, padding: 24, gap: 14, justifyContent: 'center', maxWidth: 460, width: '100%', alignSelf: 'center' },
  title: { fontSize: 26, fontWeight: '900', color: c.text },
  help: { fontSize: 14, color: c.muted },
  card: { backgroundColor: c.bg, borderRadius: 14, borderWidth: 1, borderColor: c.border, padding: 12, gap: 8 },
  link: { fontSize: 13, color: c.muted, textDecorationLine: 'underline' },
  cardTitle: { fontSize: 18, fontWeight: '900', color: c.text },
});
