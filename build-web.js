// ============================================================
//  Сборка веб-версии → папка docs/ (для GitHub Pages)
//  Запуск: node build-web.js
// ============================================================
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = __dirname;
const DOCS = path.join(ROOT, 'docs');

// 1. очистка
fs.rmSync(DOCS, { recursive: true, force: true });
fs.mkdirSync(DOCS, { recursive: true });

// 2. копируем рендерер
fs.copySync = function (src, dest) {
  fs.cpSync(src, dest, { recursive: true });
};
fs.copySync(path.join(ROOT, 'renderer'), DOCS);

// 3. иконки (180 — apple-touch, 192/512 — PWA)
execSync(`node "${path.join(ROOT, 'gen-icon.js')}" 180 "${path.join(DOCS, 'icon-180.png')}"`);
execSync(`node "${path.join(ROOT, 'gen-icon.js')}" 192 "${path.join(DOCS, 'icon-192.png')}"`);
execSync(`node "${path.join(ROOT, 'gen-icon.js')}" 512 "${path.join(DOCS, 'icon-512.png')}"`);

// 4. manifest
const manifest = {
  name: 'Мой План — дела и цели',
  short_name: 'Мой План',
  description: 'Ту-ду и планирование жизни: задачи, цели, привычки',
  lang: 'ru',
  start_url: './',
  scope: './',
  display: 'standalone',
  background_color: '#f5f5f7',
  theme_color: '#f5f5f7',
  icons: [
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
  ]
};
fs.writeFileSync(path.join(DOCS, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2));

// 5. service worker (сеть прежде всего, офлайн — из кэша)
const stamp = Date.now().toString(36);
const sw = `// Service Worker: «Мой План» — сборка ${stamp}
const CACHE = 'myplan-${stamp}';
const ASSETS = [
  './', './index.html', './styles.css', './manifest.webmanifest',
  './icon-180.png', './icon-192.png', './icon-512.png',
  './js/env.js', './js/utils.js', './js/nlp.js', './js/store.js', './js/ui.js',
  './js/sync.js', './js/dashboard.js', './js/tasks.js', './js/goals.js',
  './js/habits.js', './js/stats.js', './js/settings.js', './js/app.js', './js/pwa.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => !k.startsWith('myplan-')).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // GitHub API — всегда сеть, не кэшируем
  if (url.hostname === 'api.github.com') return;
  if (e.request.method !== 'GET') return;
  // сеть прежде всего: свежие файлы при наличии сети, кэш — офлайн
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok && url.origin === location.origin) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return res;
    }).catch(() =>
      caches.match(e.request, { ignoreSearch: true })
        .then(hit => hit || caches.match('./index.html'))
    )
  );
});
`;
fs.writeFileSync(path.join(DOCS, 'sw.js'), sw);

// 6. .nojekyll — чтобы GitHub Pages не трогал underscore-файлы
fs.writeFileSync(path.join(DOCS, '.nojekyll'), '');

console.log('✅ Веб-версия собрана в docs/');
console.log('   Для локальной проверки:  cd docs && python -m http.server 8080');
