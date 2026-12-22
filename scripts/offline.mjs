import { readdir, readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
const files = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile())
  .map((f) => (f.parentPath + '/' + f.name).replaceAll('\\', '/').replace(/^dist\//, '/'));
// Кеш хранит только статические файлы этой сборки. Данные API сюда не попадают.
await writeFile(
  'dist/sw.js',
  `
const version='pagesoul-${randomUUID()}'
const files=${JSON.stringify(files)}
self.addEventListener('install',event=>event.waitUntil(caches.open(version).then(c=>c.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('pagesoul-')&&key!==version)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(event.request.method!=='GET'||url.origin!==self.location.origin)return
 const path=event.request.mode==='navigate'?'/index.html':url.pathname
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
      `<script>if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js')</script></body>`,
    ),
);
