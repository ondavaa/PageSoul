import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
const base = (process.env.EXPO_PUBLIC_SITE_PATH || '').replace(/\/$/, '');
if (base && !/^\/[A-Za-z0-9_-]+$/.test(base)) throw Error('Invalid site path');
const prefix = base ? 'pagesoul-web-' : 'pagesoul-';
const files = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile())
  .map((f) => base + (f.parentPath + '/' + f.name).replaceAll('\\', '/').replace(/^dist\//, '/'));
// Кеш хранит только статические файлы этой сборки. Данные API сюда не попадают.
await writeFile(
  'dist/sw.js',
  `
const version='${prefix}${randomUUID()}'
const files=${JSON.stringify(files)}
self.addEventListener('install',event=>event.waitUntil(caches.open(version).then(c=>c.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('${prefix}')&&key!==version)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(event.request.method!=='GET'||url.origin!==self.location.origin)return
 const path=event.request.mode==='navigate'?'${base}/index.html':url.pathname
 if(files.includes(path))event.respondWith(caches.open(version).then(async c=>(await c.match(path))||fetch(event.request)))
})
`,
);
const html = await readFile('dist/index.html', 'utf8');
await writeFile(
  'dist/index.html',
  html
    .replace('<html lang="en">', '<html lang="ru">')
    .replace(
      '</body>',
      `<script>if('serviceWorker' in navigator)navigator.serviceWorker.register('${base}/sw.js')</script></body>`,
    ),
);

if (base) {
  const entry = await readFile('dist/index.html');
  await writeFile('dist/.nojekyll', '');
  await writeFile('dist/404.html', entry);
  for (const page of ['stats', 'library', 'diary', 'profile', 'recs', 'twins']) {
    await mkdir('dist/' + page, { recursive: true });
    await writeFile('dist/' + page + '/index.html', entry);
  }
}
