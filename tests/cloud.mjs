import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const address = process.argv[2];
if (!address) throw Error('Укажите адрес тестируемой сборки. Тест создаёт гостевую сессию в Supabase.');
const browser = await chromium.launch({ channel: 'chrome' });
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
p.setDefaultTimeout(18000);
const click = (n) => p.getByRole('button', { name: n, exact: true }).first().click();
const text = (n) => p.getByText(n, { exact: true }).first();
const field = (n) => p.getByLabel(n, { exact: true }).first();
const requests = [];
p.on('request', (req) => {
  const u = new URL(req.url());
  if (
    u.hostname === 'api.anthropic.com' ||
    u.pathname.endsWith('/analyze') ||
    u.pathname.endsWith('/summarize')
  )
    requests.push(u.hostname);
});
p.on('response', (r) => {
  if (r.status() >= 400) console.log(r.status(), new URL(r.url()).pathname);
});
try {
  await p.goto(address);
  await click('Демо в Supabase');
  await click('Библиотека');
  console.log('Cloud guest OK');
  await click('Добавить книгу');
  await field('Поиск по названию или автору').fill('Solaris Lem');
  await text('Solaris').click();
  await click('Сведения о книге');
  await p
    .getByText(/cult-classic|Polish Science fiction/i)
    .first()
    .waitFor();
  console.log('Open Library OK');
  await click('Сохранить книгу');
  await field('Название').waitFor({ state: 'hidden' });
  await click('Дневник');
  await click('Записать');
  // The newly added book is selected by default. The exported foreign key verifies it.
  const note = 'Память и свобода меняют выбор героя.';
  await field('Моя мысль').fill(note);
  await click('Сохранить инсайт');
  await text(note).waitFor();
  await click('Профиль');
  await field('Любимые авторы').fill('Лем');
  await click('Сохранить профиль');
  await text('Настройки сохранены.').waitFor();
  await p.evaluate(async () => {
    for (const entry of await indexedDB.databases()) {
      if (entry.name === 'keyval-store') {
        await new Promise((ok, fail) => {
          const req = indexedDB.deleteDatabase(entry.name);
          req.onsuccess = ok;
          req.onerror = fail;
          req.onblocked = ok;
        });
      }
    }
  });
  await p.reload();
  await click('Профиль');
  assert.equal(await field('Любимые авторы').inputValue(), 'Лем');
  const dl = p.waitForEvent('download');
  await click('Экспорт данных');
  const data = JSON.parse(await readFile(await (await dl).path(), 'utf8'));
  const row = data.insights.find((n) => n.body === note);
  assert.equal(data.books.find((b) => b.id === row.book_id).title, 'Solaris');
  assert.ok(row.topics.some((t) => t.name === 'память'));
  assert.ok(data.days.length > 0);
  assert.deepEqual(requests, []);
  console.log('Cloud export OK', data.books.length, data.insights.length, data.days.length);
  await click('Дневник');
  await click('Изменить');
  await click('Удалить инсайт');
  await click('Да, удалить');
  await text(note).waitFor({ state: 'hidden' });
  await click('Библиотека');
  await click('Solaris');
  await click('Удалить книгу');
  await click('Да, удалить');
  await field('Название').waitFor({ state: 'hidden' });
  await click('Профиль');
  await click('Выйти');
  await text('Открыть демо').waitFor();
  console.log('PASS');
} finally {
  await browser.close();
}
