import { chromium } from 'playwright';
import { mkdir, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser = await chromium.launch(process.env.PW_BUNDLED ? {} : { channel: 'chrome' });
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
p.on('pageerror', (e) => {
  errors.push(e.message);
  console.error(e.message.slice(0, 350));
});
p.setDefaultTimeout(5000);
const btn = (name) => p.getByRole('button', { name, exact: true }).first();
const click = (name) => btn(name).click();
const see = (text) => p.getByText(text, { exact: true }).first().waitFor();
const field = (name) => p.getByLabel(name, { exact: true }).first();
await mkdir('artifacts', { recursive: true });
try {
  await p.goto('http://127.0.0.1:4187');
  await see('Открыть демо');
  await p.screenshot({ path: 'artifacts/login.png' });
  await click('Открыть демо');
  await see('Карта мыслей');
  for (const [width, height] of [
    [375, 812],
    [390, 844],
    [430, 932],
    [768, 1024],
    [1920, 1080],
    [1440, 900],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(300);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await p.screenshot({ path: 'artifacts/map-' + width + '.png' });
  }
  await click('Фильтры');
  await click('30 дней');
  await click('Фильтры');
  await field('Инсайт 1').click();
  await see('Выбранный инсайт');
  await click('Увеличить');
  await click('Сбросить');
  await click('Открыть запись');
  await see('Записать');
  await click('Библиотека');
  await click('Добавить книгу');
  await field('Название').fill('Дюна');
  await field('Автор').fill('Фрэнк Герберт');
  await click('Сохранить книгу');
  await see('Книга уже есть в библиотеке');
  await field('Название').fill('Проверка');
  await click('Сохранить книгу');
  await click('Проверка');
  await click('Удалить книгу');
  await click('Отмена');
  await click('Закрыть');
  await click('Дневник');
  await click('Записать');
  await field('Моя мысль').fill('Свобода и память');
  await click('Закрыть');
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.context().setOffline(true);
  await p.reload();
  await see('Записать');
  await p.context().setOffline(false);
  await click('Записать');
  await see('Восстановлен черновик.');
  assert.equal(await field('Моя мысль').inputValue(), 'Свобода и память');
  await click('Сохранить инсайт');
  await see('Свобода и память');
  await click('Повторить анализ');
  await click('Изменить');
  await field('Моя мысль').fill('Выбор и память');
  await click('Сохранить инсайт');
  await see('Выбор и память');
  await click('Изменить');
  await click('Удалить инсайт');
  await click('Да, удалить');
  await p.locator('#root').getByText('Выбор и память', { exact: true }).waitFor({ state: 'hidden' });
  await click('Библиотека');
  await click('Проверка');
  await click('Удалить книгу');
  await click('Да, удалить');
  await click('Подбор');
  await click('Нравится');
  await click('Статистика');
  await see('Последние 28 дней');
  await click('Двойники');
  await see('Для поиска других читателей войдите в Supabase.');
  await click('Профиль');
  await field('Любимые авторы').fill('Лем');
  await click('Сохранить профиль');
  await see('Настройки сохранены.');
  const download = p.waitForEvent('download');
  await click('Экспорт данных');
  const downloaded = await download;
  assert.equal(downloaded.suggestedFilename(), 'PageSoul.json');
  const data = JSON.parse(await readFile(await downloaded.path(), 'utf8'));
  assert.equal(data.feedback.length, 1);
  assert.equal(data.profile.weights.length, 6);
  assert.equal(data.books.length, 5);
  assert.equal(data.insights.length, 12);
  await p.setViewportSize({ width: 390, height: 844 });
  await click('Меню');
  await click('Библиотека');
  await click('Дюна');
  await see('Версия ИИ · Тестовый режим');
  await click('Закрыть');
  await click('Меню');
  await click('Профиль');
  await click('Выйти');
  await see('Открыть демо');
  await click('Открыть демо');
  await see('Карта мыслей');
  await click('Меню');
  await click('Профиль');
  await see('Сохранить профиль');
  assert.equal(await field('Любимые авторы').inputValue(), '');
  assert.deepEqual(errors, []);
  console.log('E2E · успешно');
} catch (e) {
  console.error((await p.locator('body').innerText()).slice(0, 500));
  await p.screenshot({ path: 'artifacts/error.png', timeout: 3000 });
  throw e;
} finally {
  await browser.close();
}
