import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, StatusBar as RNStatusBar, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { supabase } from './lib/supabase';
import { notify } from './lib/notify';
import { Btn, C, s } from './ui';
import Library from './screens/Library';
import Diary from './screens/Diary';
import Streak from './screens/Streak';
import Recs from './screens/Recs';
import Profile from './screens/Profile';
import Onboarding from './screens/Onboarding';

const TABS = [['Книги', Library], ['Дневник', Diary], ['Стрик', Streak], ['Подбор', Recs], ['Профиль', Profile]];
const TOP = Platform.OS === 'android' ? RNStatusBar.currentHeight : Platform.OS === 'ios' ? 54 : 0; // отступ под статус-бар

export default function App() {
  const [session, setSession] = useState(null);
  const [tab, setTab] = useState(0);
  const [books, setBooks] = useState([]); // библиотека общая для вкладок
  const [profile, setProfile] = useState(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');

  // ФТ.01: сессия хранится на телефоне, повторный вход не нужен
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, ses) => setSession(ses));
    return () => data.subscription.unsubscribe();
  }, []);

  const loadBooks = useCallback(async () => {
    const { data } = await supabase.from('books').select('*').order('created_at', { ascending: false });
    setBooks(data ?? []);
  }, []);
  const loadProfile = useCallback(async () => {
    const { data } = await supabase.from('profiles').select('*').maybeSingle();
    setProfile(data);
    setProfileLoaded(true);
  }, []);
  useEffect(() => {
    if (session) { loadBooks(); loadProfile(); } else { setBooks([]); setProfile(null); setProfileLoaded(false); }
  }, [session, loadBooks, loadProfile]);

  async function auth(signUp) {
    const creds = { email: email.trim(), password: pass };
    const { error } = signUp ? await supabase.auth.signUp(creds) : await supabase.auth.signInWithPassword(creds);
    if (error) notify('Ошибка входа', error.message);
  }

  // ФТ.18: демо без регистрации. Анонимный пользователь Supabase + демо-данные
  async function startDemo() {
    const { error } = await supabase.auth.signInAnonymously();
    if (error) return notify('Демо недоступно', error.message);
    const { error: e2 } = await supabase.rpc('seed_demo');
    if (e2) notify('Не удалось загрузить демо-данные', e2.message);
    loadBooks();
  }

  const Screen = TABS[tab][1];
  // ФТ.18: онбординг показывается новому пользователю без профиля, демо-пользователю не показывается
  const showOnb = session && !session.user.is_anonymous && profileLoaded && !profile;
  const body = !session ? (
    <View style={s.screen}>
      <Text style={s.h2}>PageSoul</Text>
      <Text style={s.mut}>Читательский дневник и подбор книг по вкусу.</Text>
      <View style={[s.card, { marginTop: 16 }]}>
        <TextInput style={s.input} placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
        <TextInput style={s.input} placeholder="Пароль (от 6 символов)" secureTextEntry value={pass} onChangeText={setPass} />
        <Btn t="Войти" onPress={() => auth(false)} />
        <Btn t="Создать аккаунт" onPress={() => auth(true)} style={{ backgroundColor: C.mut }} />
        <Btn t="Попробовать без регистрации" onPress={startDemo} tc={C.ac} style={{ backgroundColor: 'transparent', borderWidth: 1, borderColor: C.ac }} />
      </View>
    </View>
  ) : showOnb ? (
    <Onboarding uid={session.user.id} onDone={loadProfile} />
  ) : (
    <>
      {session.user.is_anonymous && (
        <View style={{ backgroundColor: C.chip, padding: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: C.ink, flex: 1, fontSize: 13 }}>Демо: данные не сохранятся после выхода.</Text>
          <Pressable onPress={() => supabase.auth.signOut()}><Text style={{ color: C.ac, fontWeight: '600', fontSize: 13 }}>Создать аккаунт</Text></Pressable>
        </View>
      )}
      <View style={{ flex: 1 }}><Screen uid={session.user.id} books={books} reload={loadBooks} profile={profile} reloadProfile={loadProfile} anon={!!session.user.is_anonymous} /></View>
      <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: C.ln, backgroundColor: C.card, paddingBottom: Platform.OS === 'ios' ? 20 : 0 }}>
        {TABS.map(([name], i) => (
          <Pressable key={name} onPress={() => setTab(i)} style={{ flex: 1, paddingVertical: 14, alignItems: 'center' }}>
            <Text style={{ color: i === tab ? C.ac : C.mut, fontWeight: '600', fontSize: 13 }}>{name}</Text>
          </Pressable>
        ))}
      </View>
    </>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center', paddingTop: TOP }}>
        <StatusBar style="dark" />
        {body}
      </View>
    </View>
  );
}
