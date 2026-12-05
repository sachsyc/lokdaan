// Builds the home-screen web app (PWA) into ./dist-web:
//   node scripts/build-pwa.mjs
// Then upload the dist-web folder to any HTTPS static host (Netlify, Cloudflare Pages, GitHub Pages).
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const out = 'dist-web';
fs.rmSync(out, { recursive: true, force: true });
execSync(`npx expo export --platform web --output-dir ${out}`, { stdio: 'inherit' });

const files = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else files.push('./' + path.relative(out, p).split(path.sep).join('/'));
  }
})(out);
const version = Date.now().toString(36);

fs.writeFileSync(
  path.join(out, 'manifest.webmanifest'),
  JSON.stringify({
    name: 'Pop Guys 落單',
    short_name: 'Pop Guys 落單',
    start_url: './',
    scope: './',
    display: 'standalone',
    orientation: 'any',
    background_color: '#f3f1ec',
    theme_color: '#b8231b',
    icons: [
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
    ],
  }, null, 2),
);

// Offline: cache every file of this build; serve from cache first, refresh index.html from network when online.
fs.writeFileSync(
  path.join(out, 'sw.js'),
  `const CACHE = 'lokdaan-${version}';
const FILES = ${JSON.stringify(['./', ...files, './manifest.webmanifest'])};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    // no-cache: always ask the server (cheap if unchanged), so a new version shows on the next open
    e.respondWith(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put('./', copy)); return r; }).catch(() => caches.match('./')));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
`,
);

const indexPath = path.join(out, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');
html = html
  .replace(/<title>.*?<\/title>/, '<title>Pop Guys 落單</title>')
  .replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">')
  .replace(
    '</head>',
    `<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="theme-color" content="#b8231b">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="落單">
<script>window.__BUILD = '${new Date().toISOString().slice(0, 16).replace('T', ' ')}';
// Pick up a new version when the app comes back to the screen (not while an order is being taken).
async function checkUpdate() {
  try {
    if (window.__busy) return;
    const t = await (await fetch('./?v=' + Date.now(), { cache: 'no-store' })).text();
    const i = t.indexOf('/js/web/' + 'index-'), src = i < 0 ? '' : t.slice(i, t.indexOf('.js', i) + 3);
    if (src && !document.querySelector('script[src*="' + src + '"]')) location.reload();
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
setInterval(checkUpdate, 5 * 60 * 1000);
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js'));
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();</script>
</head>`,
  )
  // relative asset paths so it also works from a sub-folder (e.g. GitHub Pages)
  .replace(/(src|href)="\/(?!\/)/g, '$1="./');
fs.writeFileSync(indexPath, html);
// GitHub Pages would hide the _expo folder without this file.
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log(`\nPWA ready in ${out}/ (${files.length} files)`);
