/* 拾途 · 离线缓存
 * - 页面、JS、CSS、推荐清单（recs/recs.js）：有网先取最新的，取不到或 4 秒没回应才用缓存。
 *   所以改代码、后台发布推荐后不用改这里，下次有网打开就是新的。
 * - 界面素材（assets/、icons/）：先用缓存，同时在后台更新。
 * - 推荐照片（recs/ 里的图）：看过的存下来；离线又没看过的显示占位图。
 * - 后台 admin.html、天气、定位、AI 接口都不经过缓存。
 * 新增素材时更新清单：find assets icons -type f ! -name index.json | sort | jq -R . | jq -s . > assets/index.json
 * 新增 JS/CSS 时把文件名加进 CORE，第一次安装后就能离线用。只有缓存结构变了才需要改 V。
 */
const V = 'v1', CODE = 'shitu-code-' + V, ASSET = 'shitu-asset-' + V, PHOTO = 'shitu-photo-' + V;
const ROOT = new URL('./', self.location).href;
const CORE = ['./', 'app.css', 'skill.js', 'data.js', 'config.js', 'ai.js', 'recs/recs.js', 'recs-db.js', 'weather.js', 'loc.js', 'logic.js', 'app.js', 'hero-live-img.js', 'hero-slides-img.js', 'hero-live.js', 'pwa.js', 'manifest.webmanifest'];
const WAIT = 4000;
const offline = new Set(); // 这些页面是从缓存打开的，它们的 JS/CSS 也直接用缓存，避免新旧混用

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CODE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('shitu-') && ![CODE, ASSET, PHOTO].includes(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', e => { if (e.data?.type === 'warm') e.waitUntil(warm()); });

/** 把界面素材存齐，清单在 assets/index.json。漏写的素材在用到时也会存下来 */
async function warm() {
  const asset = await caches.open(ASSET);
  let urls; try { urls = (await (await fetch('assets/index.json', { cache: 'no-cache' })).json()).map(p => new URL(p, ROOT).href); } catch { return; }
  const todo = [];
  for (const u of urls) if (!await asset.match(u)) todo.push(u);
  const next = async () => { for (let u; (u = todo.shift());) { try { const r = await fetch(u); if (r.status === 200) await asset.put(u, r); } catch {} } };
  await Promise.all([next(), next(), next(), next()]);
}

const save = async (name, key, res) => { try { await (await caches.open(name)).put(key, res); } catch {} }; // 存不下（空间满）不影响显示
const PLACEHOLDER = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice"><rect width="400" height="400" fill="#E7EEFF"/><path d="M110 270l65-85 45 55 30-35 45 65z" fill="#B9CCFF"/><circle cx="265" cy="150" r="20" fill="#B9CCFF"/></svg>';

async function networkFirst(e, key, isPage) {
  const cached = () => caches.open(CODE).then(c => c.match(key));
  if (!isPage && offline.has(e.clientId)) { const c = await cached(); if (c) return c; }
  const net = fetch(isPage ? e.request.url : e.request, { cache: 'no-cache' }).then(r => {
    if (r.status === 200) e.waitUntil(save(CODE, key, r.clone()));
    return r;
  });
  e.waitUntil(net.catch(() => {})); // 超时先用缓存时，后台继续把新版存完
  let t; const slow = new Promise(ok => { t = setTimeout(ok, WAIT); });
  let r; try { r = await Promise.race([net, slow]); } catch {}
  clearTimeout(t);
  if (r && r.status < 500) return r;
  const c = await cached();
  if (c) { if (isPage && e.resultingClientId) offline.add(e.resultingClientId); return c; }
  return r || net;
}
async function assetFirst(e, key) {
  const c = await (await caches.open(ASSET)).match(key);
  const net = fetch(e.request).then(r => { if (r.status === 200) e.waitUntil(save(ASSET, key, r.clone())); return r; });
  if (c) { e.waitUntil(net.catch(() => {})); return c; }
  return net;
}
async function photoFirst(e, key) {
  const c = await (await caches.open(PHOTO)).match(key); if (c) return c;
  try { const r = await fetch(e.request); if (r.status === 200) e.waitUntil(save(PHOTO, key, r.clone())); return r; }
  catch { return new Response(PLACEHOLDER, { headers: { 'Content-Type': 'image/svg+xml' } }); }
}

self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || !u.href.startsWith(ROOT) || q.headers.has('range')) return;
  const path = u.pathname.slice(new URL(ROOT).pathname.length), key = ROOT + path;
  if (q.mode === 'navigate') { if (path === '' || path === 'index.html') e.respondWith(networkFirst(e, ROOT, true)); return; }
  if (/^(assets|icons)\//.test(path)) e.respondWith(assetFirst(e, key));
  else if (/^recs\/.+\.(svg|png|jpe?g|webp)$/i.test(path)) e.respondWith(photoFirst(e, key));
  else if (CORE.includes(path) || (/\.(js|css)$/.test(path) && !/^(admin|sw)\.js$/.test(path))) e.respondWith(networkFirst(e, key, false));
});
