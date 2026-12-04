import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { MenuEditor } from './src/MenuEditor';
import { OrderScreen } from './src/OrderScreen';
import { RecordsScreen } from './src/RecordsScreen';
import { TicketsScreen } from './src/TicketsScreen';
import { SyncProvider } from './src/SyncSetup';
import { useBackend, useMenu, useOrders, useToday } from './src/store';
import { SyncStatus } from './src/backend';
import { c } from './src/theme';

type Tab = 'order' | 'tickets' | 'records' | 'menu';
const TABS: [Tab, string][] = [
  ['order', '落單'],
  ['tickets', '單'],
  ['records', '記錄'],
  ['menu', '菜單'],
];

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.red }} edges={['top']}>
        <StatusBar style="light" />
        <SyncProvider>
          <Main />
        </SyncProvider>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Main() {
  const { menu, save } = useMenu();
  const day = useToday();
  const be = useBackend();
  const [sync, setSync] = useState<SyncStatus>('ok');
  const orders = useOrders(day, setSync);
  const [tab, setTab] = useState<Tab>('order');
  const [focusId, setFocusId] = useState<string>();
  const pending = orders.filter((o) => o.status === 'pending').length;

  return (
    <>
        <View style={st.top}>
          {TABS.map(([k, label]) => (
            <Pressable key={k} onPress={() => setTab(k)} style={[st.tab, tab === k && st.tabOn]}>
              <Text style={[st.tabT, tab === k && st.tabTOn]}>{label}</Text>
              {k === 'tickets' && pending > 0 && (
                <View style={st.badge}><Text style={st.badgeT}>{pending}</Text></View>
              )}
            </Pressable>
          ))}
        </View>
        {be.kind === 'cloud' && sync !== 'ok' && (
          <Text style={st.offline}>{sync === 'offline' ? '⚠ 離線中：可以照落單，返到網絡會自動同步' : '⚠ 同步出錯，請檢查網絡或重新登入'}</Text>
        )}
        <SafeAreaView style={{ flex: 1, backgroundColor: c.page }} edges={['bottom', 'left', 'right']}>
          {!menu ? (
            <ActivityIndicator style={{ marginTop: 60 }} color={c.red} />
          ) : (
            <>
              {tab === 'order' && <OrderScreen menu={menu} onPlaced={(o) => { setFocusId(o.id); setTab('tickets'); }} />}
              {tab === 'tickets' && <TicketsScreen menu={menu} day={day} focusId={focusId} />}
              {tab === 'records' && <RecordsScreen menu={menu} today={day} />}
              {tab === 'menu' && <MenuEditor menu={menu} save={save} />}
            </>
          )}
        </SafeAreaView>
    </>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', backgroundColor: c.red, paddingHorizontal: 4 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderBottomWidth: 4, borderColor: 'transparent', flexDirection: 'row', gap: 6 },
  tabOn: { borderColor: '#fff' },
  tabT: { color: 'rgba(255,255,255,0.75)', fontSize: 18, fontWeight: '700' },
  tabTOn: { color: '#fff', fontWeight: '900' },
  badge: { backgroundColor: '#ffd23f', borderRadius: 11, minWidth: 22, height: 22, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  offline: { backgroundColor: '#ffd23f', color: '#3a2a00', fontWeight: '700', paddingVertical: 6, paddingHorizontal: 12, fontSize: 14 },
  badgeT: { color: '#3a2a00', fontWeight: '900', fontSize: 13 },
});
