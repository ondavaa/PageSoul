import { useEffect, useState, useRef } from 'react';
import { View, Pressable, ScrollView, useWindowDimensions, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Slot, router, usePathname } from 'expo-router';
import { useFonts } from 'expo-font';
import {
  Orbit,
  Network,
  LibraryBig,
  NotebookPen,
  ChartNoAxesCombined,
  Compass,
  Users,
  UserRound,
  Plus,
  Menu,
  RefreshCw,
} from 'lucide-react-native';
import { Data, useReader } from './lib/store';
import storage from './lib/cache';
import { supabase as db } from './lib/supabase';
import { C, Btn, T, Sub, Row, Sheet } from './ui';
import Auth from './screens/Auth';
import Onboarding from './screens/Onboarding';
const tabs = [
  ['/', 'Граф идей', Network],
  ['/library', 'Библиотека', LibraryBig],
  ['/diary', 'Дневник', NotebookPen],
  ['/recs', 'Подбор', Compass],
  ['/stats', 'Статистика', ChartNoAxesCombined],
  ['/twins', 'Двойники', Users],
  ['/profile', 'Профиль', UserRound],
];
function Workspace({ user, logout }) {
  const reader = useReader(user, logout);
  const path = usePathname(),
    wide = useWindowDimensions().width >= 980;
  const [menu, open] = useState(false);
  const { ready, local, offline, error, setError, refresh, profile, leave } = reader;
  const logo = (
    <Row>
      <Orbit size={31} color={C.ac} />
      <T size={25} style={{ fontFamily: 'Space' }}>
        PageSoul
      </T>
    </Row>
  );
  const nav = tabs.map(([href, title, Icon]) => {
    const active = path === href,
      color = active ? C.ac : C.mut;
    return (
      <Pressable
        key={href}
        accessibilityRole="button"
        accessibilityLabel={title}
        onPress={() => {
          open(false);
          router.replace(href);
        }}
        style={({ hovered }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 13,
          backgroundColor: active ? '#22291A' : hovered ? C.chip : 'transparent',
          padding: 14,
          borderRadius: 12,
        })}
      >
        <Icon color={color} size={20} />
        <T size={15} bold color={color}>
          {title}
        </T>
      </Pressable>
    );
  });
  const badge = local
    ? 'Демо · Тестовый анализ'
    : user.is_anonymous
      ? 'Демо · Supabase'
      : profile?.alias || 'Читатель';
  const content = !ready ? (
    <View style={{ margin: 32, gap: 16 }}>
      {!error ? (
        <ActivityIndicator color={C.ac} />
      ) : (
        <>
          <T>{error}</T>
          <Btn t="Повторить" onPress={refresh} />
          <Btn quiet t="Выйти" onPress={leave} />
        </>
      )}
    </View>
  ) : !profile && !user.is_anonymous && !local ? (
    <Onboarding uid={user.id} onDone={refresh} />
  ) : (
    <Data.Provider value={reader}>
      <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column' }}>
        {wide ? (
          <View
            style={{
              width: 232,
              borderRightWidth: 1,
              borderColor: C.ln,
              padding: 19,
              paddingTop: 30,
              gap: 24,
            }}
          >
            {logo}
            <View style={{ gap: 6 }}>{nav}</View>
            <View style={{ flex: 1 }} />
            <Sub>{badge}</Sub>
          </View>
        ) : (
          <Row style={{ justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 10 }}>
            {logo}
            <Btn label="Меню" icon={Menu} quiet small onPress={() => open(true)} />
          </Row>
        )}
        {menu && (
          <Sheet title="Разделы" close={() => open(false)}>
            {nav}
          </Sheet>
        )}
        <ScrollView
          style={{ flex: 1 }}
          key={path}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            maxWidth: 1540,
            alignSelf: 'center',
            width: '100%',
            padding: wide ? 36 : 16,
            paddingTop: wide ? 34 : 8,
            gap: 20,
            paddingBottom: 60,
          }}
        >
          {!wide && <Sub>{badge}</Sub>}
          <Row style={{ justifyContent: 'space-between' }}>
            <T bold size={wide ? 36 : 27}>
              {tabs.find((x) => x[0] === path)?.[1]}
            </T>
            <Row>
              {!local && <Btn label="Обновить" small icon={RefreshCw} quiet onPress={refresh} />}
              {path !== '/diary' && (
                <Btn
                  icon={Plus}
                  small={!wide}
                  t={wide ? 'Новый инсайт' : 'Инсайт'}
                  onPress={() => router.navigate({ pathname: '/diary', params: { new: 'yes' } })}
                />
              )}
            </Row>
          </Row>
          {offline && <Sub>Офлайн · Доступна последняя копия и локальный черновик.</Sub>}
          {!!error && (
            <Pressable onPress={() => setError('')}>
              <T color={C.ac}>{error}</T>
            </Pressable>
          )}
          <Slot />
        </ScrollView>
      </View>
    </Data.Provider>
  );
  return content;
}
export default function App() {
  const [fonts, err] = useFonts({
    Body: require('@expo-google-fonts/manrope/500Medium/Manrope_500Medium.ttf'),
    Bold: require('@expo-google-fonts/manrope/700Bold/Manrope_700Bold.ttf'),
    Space: require('@expo-google-fonts/space-grotesk/700Bold/SpaceGrotesk_700Bold.ttf'),
    Mono: require('@expo-google-fonts/jetbrains-mono/500Medium/JetBrainsMono_500Medium.ttf'),
  });
  const seedingRef = useRef(false);
  const [user, login] = useState(),
    [recovery, recover] = useState(false);
  useEffect(() => {
    let alive = true;
    const sub = db?.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') recover(true);
      if (event !== 'INITIAL_SESSION' && !seedingRef.current) login(session?.user || null);
    });
    async function start() {
      const local = await storage.getItem('local-session');
      const session = await db?.auth.getSession();
      if (alive) login(local ? { id: 'local' } : session?.data.session?.user || null);
    }
    start().catch(() => login(null));
    return () => {
      alive = false;
      sub?.data.subscription.unsubscribe();
    };
  }, []);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="light" />
      {(!fonts && !err) || user === undefined ? (
        <ActivityIndicator color={C.ac} />
      ) : user && !recovery ? (
        <Workspace key={user.id} user={user} logout={() => login(null)} />
      ) : (
        <Auth
          seedingRef={seedingRef}
          login={login}
          recovery={recovery}
          complete={() => recover(false)}
        />
      )}
    </SafeAreaView>
  );
}
