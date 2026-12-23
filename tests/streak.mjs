import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
await mkdir('artifacts', { recursive: true });
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ timezoneId: 'Europe/Moscow', viewport: { width: 1440, height: 900 } });
p.setDefaultTimeout(7500);
const btn = (name) => p.getByRole('button', { name, exact: true }).first();
const see = async (text) => {
  await p.getByText(text, { exact: true }).first().waitFor();
  console.log(text);
};
const date = async (t) => {
  await p.clock.setFixedTime(new Date(t + '+03:00'));
  await p.evaluate(() => window.dispatchEvent(new Event('focus')));
};
try {
  await date('2026-12-31T23:59:55');
  await p.goto(process.argv[2] || 'http://127.0.0.1:4187/');
  await btn('Открыть демо').click();
  await btn('Статистика').click();
  await see('6 дней подряд');
  await p.screenshot({ path: 'artifacts/streak-year.png' });
  await btn('Отметить сегодня').click();
  await see('7 дней подряд');
  await date('2027-01-01T00:00:02');
  await see('Отметить сегодня');
  await btn('Отметить сегодня').click();
  await see('8 дней подряд');
  await date('2027-01-03T08:00:00');
  await see('0 дней подряд');
  await see('Рекорд · 8 дней');
  await btn('Отметить сегодня').click();
  await see('1 день подряд');
  await p.reload();
  await see('1 день подряд');
  await see('Рекорд · 8 дней');
} finally {
  await b.close();
}
