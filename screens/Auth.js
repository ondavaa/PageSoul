import { useState } from 'react';
import { View, ScrollView, useWindowDimensions, Platform } from 'react-native';
import { ArrowRight, Orbit } from 'lucide-react-native';
import { Btn, C, Card, Field, Row, T, Sub } from '../ui';
import { supabase as db } from '../lib/supabase';
import { unwrap } from '../lib/store';
import { demo } from '../lib/demo';
import { MapView } from './Graph';
import storage from '../lib/cache';
export default function Auth({ login, recovery, complete, seedingRef }) {
  const [mode, change] = useState(recovery ? 'Новый пароль' : 'Вход'),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [passwordAgain, setPasswordAgain] = useState(''),
    [busy, wait] = useState(false),
    [message, say] = useState('');
  const redirectTo =
    Platform.OS === 'web'
      ? new URL(process.env.EXPO_PUBLIC_SITE_PATH || '/', window.location.origin).href
      : undefined;
  const wide = useWindowDimensions().width > 910;
  async function submit(action) {
    if (busy) return;
    wait(true);
    say('');
    try {
      if (action === 'local') {
        await storage.setItem('local-session', '1');
        login({ id: 'local' });
        return;
      }
      if (action === 'demo') {
        seedingRef.current = true;
        try {
          const auth = await unwrap(db.auth.signInAnonymously());
          await unwrap(db.rpc('seed_demo'));
          login(auth.user);
        } catch (error) {
          await db.auth.signOut({ scope: 'local' });
          throw error;
        } finally {
          seedingRef.current = false;
        }
        return;
      }
      const creds = { email: email.trim(), password };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(creds.email)) throw { code: 'invalid_email' };
      if (mode === 'Регистрация' && password.length < 8) throw { code: 'short_password' };
      if (mode === 'Регистрация' && password !== passwordAgain) throw { code: 'password_mismatch' };
      if (mode === 'Вход') await unwrap(db.auth.signInWithPassword(creds));
      if (mode === 'Регистрация') {
        const result = await unwrap(
          db.auth.signUp({ ...creds, options: { emailRedirectTo: redirectTo } }),
        );
        if (!result.session) say('Подтвердите адрес по ссылке из письма.');
      }
      if (mode === 'Восстановление') {
        await unwrap(
          db.auth.resetPasswordForEmail(creds.email, {
            redirectTo,
          }),
        );
        say('Проверьте почту и откройте ссылку из письма.');
      }
      if (mode === 'Новый пароль') {
        await unwrap(db.auth.updateUser({ password }));
        complete();
      }
    } catch (e) {
      say(
        e.status === 429
          ? 'Слишком много попыток. Попробуйте позже или откройте локальное демо.'
          : e.code === 'invalid_email'
            ? 'Введите корректный адрес электронной почты.'
            : e.code === 'short_password'
              ? 'Пароль должен содержать минимум 8 символов.'
              : e.code === 'password_mismatch'
                ? 'Пароли не совпадают.'
                : e.code === 'email_not_confirmed'
                  ? 'Подтвердите адрес по ссылке из письма.'
                  : 'Не удалось выполнить запрос. Проверьте адрес, пароль и подключение.',
      );
    } finally {
      wait(false);
    }
  }
  return (
    <ScrollView
      contentContainerStyle={{
        flexGrow: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 22,
      }}
      keyboardShouldPersistTaps="handled"
    >
      <Row style={{ width: '100%', maxWidth: 1140, gap: wide ? 72 : 22 }}>
        <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%', gap: 18 }}>
          <Row>
            <Orbit size={35} color={C.ac} />
            <T style={{ fontFamily: 'Space' }} size={30}>
              PageSoul
            </T>
          </Row>
          <T bold size={wide ? 52 : 32} style={{ lineHeight: wide ? 60 : 40 }}>
            Лаборатория идей
          </T>
          <Sub size={17}>Записывайте мысли о книгах и находите связи между ними.</Sub>
          {wide && <MapView notes={demo().insights} preview />}
        </View>
        <Card style={{ width: wide ? 396 : '100%', padding: wide ? 32 : 20, gap: 18 }}>
          <T bold size={24}>
            {db ? mode : 'Попробовать PageSoul'}
          </T>
          {db && (
            <>
              {!recovery && (
                <Field
                  label="Электронная почта"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={setEmail}
                />
              )}
              {mode !== 'Восстановление' && (
                <Field label="Пароль" secureTextEntry value={password} onChangeText={setPassword} />
              )}
              {mode === 'Регистрация' && (
                <Field
                  label="Повторите пароль"
                  secureTextEntry
                  value={passwordAgain}
                  onChangeText={setPasswordAgain}
                />
              )}
              <Btn
                t={
                  busy
                    ? 'Подождите…'
                    : {
                        Вход: 'Войти',
                        Регистрация: 'Создать аккаунт',
                        Восстановление: 'Отправить письмо',
                        'Новый пароль': 'Сохранить пароль',
                      }[mode]
                }
                onPress={() => submit()}
                disabled={busy}
              />
              {!recovery && (
                <>
                  <Row>
                    {['Вход', 'Регистрация', 'Восстановление']
                      .filter((x) => x !== mode)
                      .map((x) => (
                        <Btn
                          key={x}
                          quiet
                          small
                          t={x}
                          onPress={() => {
                            change(x);
                            say('');
                          }}
                        />
                      ))}
                  </Row>
                  {process.env.EXPO_PUBLIC_OAUTH === 'true' &&
                    Platform.OS === 'web' &&
                    ['google', 'apple'].map((provider) => (
                      <Btn
                        key={provider}
                        t={'Войти через ' + (provider === 'google' ? 'Google' : 'Apple')}
                        quiet
                        onPress={() => db.auth.signInWithOAuth({ provider })}
                      />
                    ))}
                  <Btn quiet t="Демо в Supabase" disabled={busy} onPress={() => submit('demo')} />
                  <Sub>
                    Книги и записи сохраняются в Supabase. После выхода гостевой доступ теряется.
                  </Sub>
                </>
              )}
            </>
          )}
          {!recovery && (
            <>
              <Btn t="Открыть демо" icon={ArrowRight} disabled={busy} onPress={() => submit('local')} />
              <Sub>
                Учебная библиотека на этом устройстве. Темы выделяются на устройстве. При выходе данные
                демо очищаются.
              </Sub>
            </>
          )}
          {!!message && <T>{message}</T>}
        </Card>
      </Row>
    </ScrollView>
  );
}
