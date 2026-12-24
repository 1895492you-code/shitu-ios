/* 拾途 · iOS 手机版交互 */
(() => {
const D = window.SHITU_DATA, AI = window.ShituAI, store = AI.store;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
let toastT;
function toast(m, ms = 2600) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
document.addEventListener('click', e => { const t = e.target.closest('[data-toast]'); if (t) toast(t.dataset.toast); });

/* ---------- 状态 ---------- */
const S = {
  loc: store.get('loc', { source:'定位', place:'杭州 · 西湖区', city:'杭州' }),
  geoOff: new URLSearchParams(location.search).get('geo') === 'off',
  chip: 'all', filter: 'all', sort: 'rec',
  favs: new Set(store.get('favs', null) ?? ['guzhen', 'meishu']),
  rec: null, trip: null, hist: [], answers: [],
  trips: store.get('trips', [])
};
const saveLoc = () => store.set('loc', S.loc);
const recById = id => D.RECS.find(r => r.id === id);

/* ---------- 页面栈 ---------- */
const TABS = { home:'s-home', guide:'s-guide', trip:'s-mytrips', me:'s-me' };
let stack = ['s-home'];
function show(id, replace) {
  if (replace) stack[stack.length - 1] = id; else if (stack[stack.length - 1] !== id) stack.push(id);
  render(id);
}
function back() { if (stack.length > 1) stack.pop(); render(stack[stack.length - 1]); }
function render(id) {
  const was = document.querySelector('.scr.on')?.id;
  document.querySelectorAll('.scr').forEach(s => s.classList.toggle('on', s.id === id));
  if (id === 's-home' && was && was !== 's-home') setTimeout(() => typeof playGreet === 'function' && playGreet(), 150);
  if (id === 's-home' && was && was !== 's-home' && typeof drawHome === 'function') { UORDER = null; drawHome(); $('homeCards').scrollLeft = 0; }  // 每次进首页重新随机 10 条推荐
  const scr = $(id), tab = scr.dataset.tab;
  $('tabbar').classList.toggle('off', !tab);
  document.querySelectorAll('.ti').forEach(b => {
    const on = b.dataset.tab === tab, t = b.dataset.tab, img = b.querySelector('img');
    on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
    // 选中蓝 #2F6BFF、未选中灰 #667085，用两套图标，不用滤镜（滤镜调出来的蓝不准）
    const src = `assets/tab-${t}${t === 'home' ? (on ? '' : '-off') : (on ? '-on' : '')}.svg`;
    if (img.getAttribute('src') !== src) img.setAttribute('src', src);
  });
  if (id === 's-home' && typeof updBell === 'function') updBell();
  if (id === 's-home' && typeof maybePromo === 'function') maybePromo();
  if (id === 's-mytrips') drawTrips();
  if (id === 's-me') drawMx();
  if (id === 's-dev') drawMe();
  if (id === 's-guide') drawGuide();
  if (id === 's-ask') drawAsk();
}
document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', back));
$('tabbar').addEventListener('click', e => {
  const b = e.target.closest('.ti'); if (!b) return;
  stack = ['s-home']; if (b.dataset.tab !== 'home') stack.push(TABS[b.dataset.tab]);
  render(stack[stack.length - 1]); $(stack[stack.length - 1]).scrollTop = 0;
});

/* ---------- 位置文字 ---------- */
/* 位置：真实坐标（定位或搜索得到）时按直线距离算，否则用示例数据 */
const REC_LL = { xihu: [30.255, 120.137], laocheng: [30.243, 120.172], guzhen: [30.742, 120.487], meishu: [30.236, 120.156], shiji: [30.247, 120.18], jiangbian: [30.209, 120.211], zaocan: [30.251, 120.167] };
const locName = () => S.loc.place || S.loc.city || '杭州';
const locWx = () => Number.isFinite(S.loc.lat) ? { name: S.loc.city || S.loc.place, lat: S.loc.lat, lon: S.loc.lon } : (S.loc.source === '定位' ? '杭州 · 西湖区' : S.loc.place);
function recLL(r) { if (Number.isFinite(r.lat)) return { lat: r.lat, lon: r.lon }; const a = REC_LL[r.id]; return a ? { lat: a[0], lon: a[1] } : null; }
function realKm(r) {
  const here = Number.isFinite(S.loc.lat) ? S.loc : r._user && S.loc.source === '定位' ? { lat: 30.259, lon: 120.13 } : null;
  if (!here) return null;
  const ll = recLL(r); if (!ll) return null;
  const k = SHITU_LOC.km(here, ll); return k < 10 ? Math.round(k * 10) / 10 : Math.round(k);
}
const kmOf = r => realKm(r) ?? (D.PLACE_KM[S.loc.place] ? D.PLACE_KM[S.loc.place](r) : r.km);
function distText(r) {
  const L = S.loc, n = r.stops.length, rk = realKm(r);
  if (rk != null && (!r._user || r._gen)) return `${L.source === '自选' ? `距${L.place.split(' · ').pop()}` : '距你'} ${rk} km · ${r.span} ${n} 站`;
  if (r._user) return r._gen && !r._demo && r.km ? `距你约 ${r.km} km · ${r.span} ${n} 站` : `${r.area || '拾途推荐'} · ${r._gen ? `${r.span} ${n} 站` : '点开看拾途整理'}`;
  const span = `${r.span} ${n} 站`;
  if (L.source === '自选') {
    const f = D.PLACE_KM[L.place];
    return f ? `距${L.place} ${f(r)} km · ${span}` : `${L.place}出发 · ${span}`;
  }
  return `距你 ${r.km} km · ${span}`;
}
function locShort() { const L = S.loc; return L.source === '定位' ? L.place.replace(' · ', '') : L.place; }
function drawLoc() {
  const L = S.loc;
  $('homeLocText').textContent = L.place;
  $('homeRange').textContent = `${L.city}周边 · 2 小时车程内`;
  $('listLocText').textContent = `${{ 定位:'定位', 自选:'自选', 上次:'上次' }[L.source] || '自选'} · ${locShort()}`;

  drawHome(); drawList(); drawWx();
}
/* ---------- 天气（Open-Meteo，拿不到用示例） ---------- */
const WX_SUNNY = t => /晴|多云/.test(t);
function drawWx() {
  SHITU_WX.get(locWx()).then(w => {
    if (!w?.now) return;
    $('homeWx').textContent = `${w.now.text} ${w.now.t}°`;
    $('homeWxBox').classList.toggle('nosun', !WX_SUNNY(w.now.text));
    $('homeWxBox').title = `${w.place}实时天气 · Open-Meteo`;
  });
}
const WD_DATE = { 周六: '2026-12-26', 周日: '2026-12-27' };

/* ---------- H-1b 首页 ---------- */
function heart(id) { return `<span class="hrt ${S.favs.has(id) ? 'on' : ''}" data-fav="${id}" role="button" aria-label="收藏"><img src="assets/ic-heart22-white.svg" width="22" height="22" alt=""></span>`; }
function drawHome() {
  $('homeChips').innerHTML = D.CHIPS.map(([k, n, ic]) => `<button class="chip" data-c="${k}" aria-pressed="${k === S.chip}"><img src="assets/${k === 'all' && k !== S.chip ? 'cat-all-ink.svg' : ic}" width="16" height="16" alt="">${n}</button>`).join('');
  const list = homeList();
  $('homeCards').innerHTML = list.map(r => `<button class="rc" data-r="${r.id}" aria-label="${esc(r.title)}">
    <img src="${r.img}" alt=""><i class="sh"></i>
    ${r.tag ? `<span class="tg">${esc(r.tag)}</span>` : ''}${heart(r.id)}
    <span class="tt"><b>${esc(r.title)}</b><small><img src="assets/ic-pin13-white.svg" width="13" height="13" alt="">${esc(distText(r))}</small></span>
    <span class="go"><img src="assets/ic-go18-white.svg" width="18" height="18" alt=""></span></button>`).join('') || '<p class="empty">这个玩法还没有推荐</p>';
  $('homeDots').innerHTML = list.length > 1 ? list.map((_, i) => `<i class="${i ? '' : 'on'}" data-i="${i}" role="button" aria-label="第 ${i + 1} 张"></i>`).join('') : '';
}
$('homeChips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; S.chip = b.dataset.c; drawHome(); $('homeCards').scrollLeft = 0; });
function cardIdx() {
  const c = $('homeCards'), cs = [...c.querySelectorAll('.rc')]; if (!cs.length) return 0;
  if (c.scrollLeft + c.clientWidth >= c.scrollWidth - 2) return cs.length - 1;
  let k = 0, best = 1e9; cs.forEach((el, i) => { const d = Math.abs(el.offsetLeft - 20 - c.scrollLeft); if (d < best) { best = d; k = i; } });
  return k;
}
function goCard(i) {
  const c = $('homeCards'), cs = c.querySelectorAll('.rc'); if (!cs.length) return;
  i = Math.max(0, Math.min(cs.length - 1, i));
  c.scrollTo({ left: cs[i].offsetLeft - 20, behavior: 'smooth' });
}
$('homeCards').addEventListener('scroll', () => {
  const k = cardIdx(); [...$('homeDots').children].forEach((d, i) => d.className = i === k ? 'on' : '');
}, { passive: true });
$('homeDots').addEventListener('click', e => { const d = e.target.closest('[data-i]'); if (d) goCard(+d.dataset.i); });
/* 鼠标拖动也能滑（手机上是原生手指滑动 + 吸附） */
(() => {
  const c = $('homeCards'); let x0 = 0, s0 = 0, down = false, moved = false, eat = false;
  c.addEventListener('click', ev => { if (eat) { ev.stopPropagation(); ev.preventDefault(); } }, true);
  c.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; down = true; moved = false; x0 = e.clientX; s0 = c.scrollLeft; });
  addEventListener('pointermove', e => {
    if (!down) return; const dx = e.clientX - x0;
    if (!moved && Math.abs(dx) > 5) { moved = true; c.classList.add('drag'); }
    if (moved) c.scrollLeft = s0 - dx;
  });
  addEventListener('pointerup', e => {
    if (!down) return; down = false; if (!moved) return;
    const dx = e.clientX - x0, k = cardIdx();
    c.classList.remove('drag');
    goCard(Math.abs(dx) > 40 ? (dx < 0 ? Math.max(k, idxAt(s0) + 1) : Math.min(k, idxAt(s0) - 1)) : idxAt(s0));
    eat = true; setTimeout(() => eat = false, 50);
  });
  function idxAt(left) { const cs = [...c.querySelectorAll('.rc')]; let k = 0, b = 1e9; cs.forEach((el, i) => { const d = Math.abs(el.offsetLeft - 20 - left); if (d < b) { b = d; k = i; } }); return k; }
  c.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); goCard(cardIdx() + (e.key === 'ArrowRight' ? 1 : -1)); } });
  c.addEventListener('dragstart', e => e.preventDefault());
})();
function cardClick(e) {
  const f = e.target.closest('[data-fav]');
  if (f) { e.stopPropagation(); const id = f.dataset.fav; S.favs.has(id) ? S.favs.delete(id) : S.favs.add(id); store.set('favs', [...S.favs]); f.classList.toggle('on'); toast(S.favs.has(id) ? '已收藏' : '已取消收藏'); return; }
  const c = e.target.closest('[data-r]'); if (c) openDetail(recById(c.dataset.r));
}
$('homeCards').addEventListener('click', cardClick);
$('seeAll').addEventListener('click', () => { show('s-list'); $('s-list').scrollTop = 0; });
$('askBar').addEventListener('click', () => openAsk());
$('midBtn').addEventListener('click', () => openAsk());
$('homeLoc').addEventListener('click', openLoc);
/* 标题装饰跳几下：进首页时播一次，点标题再播 */
function playGreet() { const g = document.querySelector('.greet'); if (!g) return; g.classList.remove('play'); void g.offsetWidth; g.classList.add('play'); }
document.querySelector('.greet')?.addEventListener('click', playGreet);
setTimeout(playGreet, 200);

/* ---------- H-7 全部推荐 ---------- */
function drawList() {
  $('listChips').innerHTML = D.FILTERS.map(([k, n]) => `<button class="fchip" data-f="${k}" aria-pressed="${k === S.filter}">${n}</button>`).join('');
  let list = D.RECS.filter(r => S.filter === 'all' || r.filters.includes(S.filter));
  if (S.sort === 'dist') list = [...list].sort((a, b) => kmOf(a) - kmOf(b));
  $('sortText').textContent = S.sort === 'dist' ? '按距离' : '按推荐度';
  $('listCards').innerHTML = list.map(r => `<button class="pc2c" data-r="${r.id}" aria-label="${esc(r.listTitle || r.title)}">
    <img src="${r.img}" alt=""><i class="sh"></i>
    <span class="tags">${r.tags.map(t => `<span>${esc(t)}</span>`).join('')}</span>${heart(r.id)}
    <span class="tt"><b>${esc(r.listTitle || r.title)}</b><small><img src="assets/ic-pin13-white.svg" width="13" height="13" alt="">${esc(distText(r))}${r.cost ? ` · 约 ¥${r.cost}/人` : ''}</small></span>
    <span class="go"><img src="assets/ic-go18-white.svg" width="18" height="18" alt=""></span></button>`).join('') || '<p class="empty">没有符合的推荐，换个筛选试试</p>';
}
$('listChips').addEventListener('click', e => { const b = e.target.closest('.fchip'); if (!b) return; S.filter = b.dataset.f; drawList(); });
const toggleSort = () => { S.sort = S.sort === 'rec' ? 'dist' : 'rec'; drawList(); toast(S.sort === 'dist' ? '按距离从近到远' : '按推荐度'); };
$('listSort').addEventListener('click', toggleSort); $('listSort2').addEventListener('click', toggleSort);
$('listCards').addEventListener('click', cardClick);
$('listLoc').addEventListener('click', openLoc);

/* ---------- 时间计算 ---------- */
const toMin = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
const toHM = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
function timeline(rec) {
  let t = toMin(rec.start);
  return rec.stops.map((s, i) => { if (i && s.leg) t += s.leg; const arrive = t; t += s.stay; return { ...s, arrive: toHM(arrive), leave: toHM(t) }; });
}

/* ---------- H-5 详情 ---------- */
function openDetail(r) {
  fillDetail(r);
  show('s-detail'); $('s-detail').scrollTop = 0;
  if (r._user && !r._gen) genUserRec(r);
}
function fillDetail(r) {
  S.rec = r; const tl = timeline(r);
  $('dImg').src = r.img; $('dHl').textContent = r.hl; $('dTitle').textContent = r.listTitle || r.title;
  $('dMeta').textContent = r._user ? [r.area, r._gen && !r._demo && r.km ? `距你约 ${r.km} km` : ''].filter(Boolean).join(' · ') : `${r.area} · ${distText(r).split(' · ')[0]}`;
  $('dTemp').textContent = r.wx[0]; $('dWx').textContent = r.wx[1]; $('dWxBox').classList.toggle('nosun', !WX_SUNNY(r.wx[1]));
  { const wd = r.wx[1].split(' · ')[0], iso = WD_DATE[wd];
    if (iso && (!r._user || (r.area && r.area.includes(SHITU_WX.coord(r.area).name)))) SHITU_WX.day(r.area, iso).then(d => { if (!d || S.rec !== r) return;
      $('dTemp').textContent = `${d.max}°`; $('dWx').textContent = `${wd} · ${d.text}`; $('dWxBox').classList.toggle('nosun', !WX_SUNNY(d.text)); }); }
  $('dWalk').textContent = `步行 ${r.walk} km`; $('dWhy').textContent = r.why;
  $('dHow').textContent = r.how; $('dDur').textContent = `${r.span} · ${r.stops.length} 站`;
  $('dBest').textContent = r.best; $('dTicket').textContent = r.ticket;
  $('dCount').textContent = `${r.stops.length} 站 · 可调整`;
  $('dTiles').className = 'tiles' + (tl.length > 4 ? ' more' : '');
  $('dTiles').innerHTML = tl.map(s => `<div class="tile"><div class="tp"><img src="${s.img}" alt=""><span>${s.arrive}</span></div><b>${esc(s.name)}</b><small>${esc(s.type)}</small></div>`).join('');
  $('dCost').textContent = r.cost ? `约 ¥${r.cost} / 人` : '花费待定'; $('dCostNote').textContent = r.costNote;
  $('dFav').classList.toggle('on', S.favs.has(r.id));
  setGenBtn();
}
$('dFav').addEventListener('click', () => { const id = S.rec.id; S.favs.has(id) ? S.favs.delete(id) : S.favs.add(id); store.set('favs', [...S.favs]); toast(S.favs.has(id) ? '已收藏' : '已取消收藏'); drawHome(); drawList(); });
$('dGen').addEventListener('click', () => { if (!S.rec._busy) generate({ rec: S.rec }); });

/* ---------- 拾途推荐 · 数据文件夹（recs/recs.js 或后台 admin.html 存在本机的清单） ---------- */
const UCAT = { 周末两天: 'wk', 雨天: 'rain', 看日落: 'sun', 市集: 'mkt' };
const ukey = e => 'urec.' + (e.id || e.name);
const usig = e => [e.name, e.city, e.note, String(e.photo || '').length, String(e.photo || '').slice(-24)].join('|');
// 其他站没有照片：用一张浅色占位图，写上地名首字
function utile(name) {
  const ch = esc(String(name || '·').trim().charAt(0));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E7EEFF"/><stop offset="1" stop-color="#FFF0DC"/></linearGradient></defs><rect width="240" height="240" fill="url(#g)"/><text x="120" y="146" text-anchor="middle" font-family="PingFang SC, sans-serif" font-size="92" font-weight="600" fill="#2F6BFF" fill-opacity=".55">${ch}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
function userRec(e, i) {
  const name = String(e.name || '').trim() || '未命名地点', tags = (e.tags || []).filter(Boolean);
  const r = { id: 'u-' + (e.id || i), _user: true, _src: e, title: name, listTitle: name, tripTitle: name, img: e.photo || 'assets/hero-xihu.jpg',
    tag: '拾途推荐', tags: tags.slice(0, 2), km: 0, east: 0, span: '半天', cost: 0,
    cats: ['all', ...tags.map(t => UCAT[t]).filter(Boolean)], filters: [], hl: '拾途推荐', area: e.city || '',
    wx: ['14°', '周六 · 多云'], why: '', how: '整理中', best: '整理中', ticket: '整理中', walk: '—', costNote: '', sum: '',
    along: '', start: '09:30', mode: 'walk', stops: [{ name, img: e.photo, type: '目的地', stay: 120, leg: 0, open: '以现场为准' }] };
  r.why = `拾途正在根据「${name}」整理介绍、玩法和顺路的几站…`;
  // 后台预先生成过详情：直接用，不需要连 Claude，也不扣次数
  if (e.detail && typeof e.detail === 'object') { try { applyGen(r, e.detail); r._pre = true; return r; } catch {} }
  const g = store.get(ukey(e), null);
  if (g && g.sig === usig(e)) applyGen(r, g.data);
  return r;
}
function applyGen(r, d) {
  const e = r._src, num = (v, f) => Number.isFinite(+v) && +v > 0 ? Math.round(+v * 10) / 10 : f;
  const stops = (Array.isArray(d.stops) ? d.stops : []).filter(s => s && s.name).slice(0, 5);
  if (!stops.length) stops.push({ name: e.name, type: '目的地', stay: 120, leg: 0 });
  Object.assign(r, {
    hl: d.hl || '拾途推荐', why: d.why || '', how: d.how || '按当前位置出发', best: d.best || '白天', ticket: d.ticket || '以现场为准',
    span: ['半天', '一天', '两天'].includes(d.span) ? d.span : '半天', walk: num(d.walk, '—'), km: num(d.km, 0), cost: Math.round(num(d.cost, 0)),
    costNote: d.cost_note || '', tripTitle: d.trip_title || e.name, along: d.along || e.city || e.name, start: /^\d{1,2}:\d{2}$/.test(d.start || '') ? d.start : '09:30',
    filters: (d.filters || []).filter(f => ['half', 'day', 'rain', 'old'].includes(f)),
    tags: [...new Set([...(e.tags || []), ...(d.tags || [])])].slice(0, 2),
    sum: `按「${e.name}」排了 ${stops.length} 站`,
    stops: stops.map((s, i) => ({ name: String(s.name), type: String(s.type || '地点'), stay: Math.max(15, Math.round(+s.stay || 60)), leg: i ? Math.max(0, Math.round(+s.leg || 15)) : 0,
      open: s.open || '以现场为准', first: String(s.type || '从这里开始'), tip: s.tip ? { k: 'reminder', l: '提醒', t: String(s.tip) } : null, img: i ? (typeof s.img === 'string' && s.img ? s.img : utile(s.name)) : r.img }))
  });
  if (Number.isFinite(+d.lat) && Number.isFinite(+d.lon) && +d.lat) { r.lat = +d.lat; r.lon = +d.lon; }
  if (r.filters.includes('rain') && !r.cats.includes('rain')) r.cats.push('rain');
  r._gen = true; return r;
}
function demoGen(r) {
  const e = r._src;
  return { hl: '拾途推荐 · 示例', why: `「${e.name}」是放进推荐库的地点${e.note ? `，备注：${e.note}` : ''}。现在没连上 Claude，先显示简版；连上后拾途会按地点名称整理介绍、玩法和顺路的几站。`,
    how: '按当前位置出发', best: /日落|傍晚|夜/.test(e.note || '') ? '傍晚' : '白天', ticket: '以现场为准', span: '半天', walk: 2, km: 0, cost: 0,
    cost_note: '示例内容，连上 Claude 后生成', trip_title: e.name + '半日', start: '09:30',
    stops: [{ name: e.name, type: '目的地', stay: 150, leg: 0, open: '以现场为准', tip: '示例内容' }] };
}
function userRecPrompt(r) { return SHITU_RECDB.prompt(r._src); }
// 照片缩到 800px 再发给 Claude
function photoData(src) {
  return new Promise(ok => {
    if (!src) return ok([]);
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => { try { const k = Math.min(1, 800 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      ok([c.toDataURL('image/jpeg', 0.82)]); } catch { ok([]); } };
    im.onerror = () => ok([]); im.src = src;
  });
}
function setGenBtn() {
  const b = $('dGen'), busy = !!S.rec?._busy;
  b.disabled = busy; b.classList.toggle('busy', busy);
  b.lastChild.textContent = busy ? '拾途正在整理…' : '生成行程';
}
async function genUserRec(r) {
  if (r._busy) return;
  r._busy = true; setGenBtn();
  try {
    const out = await AI.ask(userRecPrompt(r), { images: await photoData(r.img), kind: 'rec' });
    if (out) { applyGen(r, out.json); r._demo = false; store.set(ukey(r._src), { sig: usig(r._src), data: out.json }); }
    else { await new Promise(ok => setTimeout(ok, 700)); applyGen(r, demoGen(r)); r._demo = true;
      toast(await demoHint('先显示简版示例'), 4200); }
  } catch (err) {
    applyGen(r, demoGen(r)); r._demo = true; toast('拾途整理失败，先显示简版。' + (err?.message || ''), 3600);
  }
  r._busy = false;
  if (S.rec === r && $('s-detail').classList.contains('on')) fillDetail(r); else setGenBtn();
  const sl = $('homeCards').scrollLeft; drawHome(); $('homeCards').scrollLeft = sl; drawList();
}
// 首页「拾途推荐」：库里有数据就随机挑 10 条（每次进入首页重新随机），少于 3 条时补上内置示例
let UORDER = null;
function homeList() {
  const all = D.RECS.filter(r => r.cats.includes(S.chip)), u = all.filter(r => r._user), d = all.filter(r => !r._user);
  if (!u.length) return d;
  if (!UORDER) UORDER = Object.fromEntries(D.RECS.filter(r => r._user).map(r => [r.id, Math.random()]));
  const us = u.sort((a, b) => (UORDER[a.id] ?? 1) - (UORDER[b.id] ?? 1)).slice(0, 10);
  return us.length >= 3 ? us : [...us, ...d];
}
function loadUserRecs(list) {
  for (let i = D.RECS.length - 1; i >= 0; i--) if (D.RECS[i]._user) D.RECS.splice(i, 1);
  D.RECS.unshift(...list.filter(e => e && e.name && e.photo).map(userRec));
  UORDER = null;
}
loadUserRecs(window.SHITU_RECDB ? SHITU_RECDB.fileList() : []);
// 用户头像：第一次打开随机分一张（后台配的男女头像），记在本机，之后不变；那张被后台删掉了就重新分
let AVATARS = window.SHITU_RECDB ? SHITU_RECDB.fileAvatars() : [];
function myAvatar() {
  if (!AVATARS.length) return null;
  let a = AVATARS.find(x => x.id === store.get('avatar', null));
  if (!a) { a = AVATARS[Math.floor(Math.random() * AVATARS.length)]; store.set('avatar', a.id); }
  return a;
}
function drawAvatar() {
  const a = myAvatar(), el = $('mxAv');
  if (a) { el.classList.add('img'); el.innerHTML = `<img src="${esc(a.photo)}" alt="我的头像">`; }
  else { el.classList.remove('img'); el.textContent = ($('mxName').textContent || '我').trim().slice(-1); }
}
window.SHITU_RECDB?.current().then(({ list, avatars, from }) => {
  if (Array.isArray(avatars)) { AVATARS = avatars; if ($('s-me').classList.contains('on')) drawAvatar(); }
  if (from === 'local') { loadUserRecs(list); drawHome(); drawList(); }
});

/* ---------- Skill 请求 ---------- */
function poiFor(recs) {
  const pois = {}, legs = {};
  recs.forEach(r => r.stops.forEach((s, i) => { pois[s.name] = { open: s.open || '未知' }; if (i) legs[`${r.stops[i - 1].name}→${s.name}`] = s.leg; }));
  return { trip_dates: ['2026-12-26 周六', '2026-12-27 周日'], pois, legs_minutes: legs, note: '演示数据，营业时间和路程为预设值' };
}
function wxPayload() {
  const w = SHITU_WX.cached(locWx());
  if (!w) return {};
  return { weather: { source: 'Open-Meteo 实时预报', place: w.place, days: w.days.filter(d => d.date >= '2026-12-26' && d.date <= '2026-12-28').map(d => ({ date: d.date, text: d.text, min: d.min, max: d.max, rain_probability: d.pop })) } };
}
function basePayload(task, request) {
  return {
    task, request,
    preferences: (P => ({ pace: P.pace, transport: P.transport === '步行为主' ? '步行为主 + 公共交通' : P.transport, budget: P.budget }))(prefs()),
    location: { name: locName(), source: S.loc.source, ...(Number.isFinite(S.loc.lat) ? { lat: +S.loc.lat.toFixed(4), lon: +S.loc.lon.toFixed(4) } : {}) },
    today: `${realToday()} ${SHITU_LOGIC.wdOf(realToday())}`,
    ...wxPayload()
  };
}
function recPayload(r) {
  const p = basePayload('plan', `周六（12/26）去「${r.listTitle || r.title}」，${r.span}，${r.start} 出发，节奏别太赶。按推荐的这几站排：${r.stops.map(s => s.name).join('、')}。`);
  p.sources = []; p.poi_data = { ...poiFor([r]), start: { name: p.location.name, time: `2026-12-26 ${r.start}` } };
  return p;
}
function askPayload(req, src) {
  const p = basePayload('plan', req);
  p.sources = src.split(/\n\s*\n/).map(t => t.trim()).filter(Boolean).map((t, i) => ({ id: 's' + (i + 1), date: null, text: t }));
  p.poi_data = poiFor(D.RECS);
  if (S.answers.length) p.user_choices = S.answers;
  return p;
}

/* ---------- 结果统一成页面用的结构 ---------- */
const LBL = { ai_judgment:'AI 判断', user_choice:'你选的', needs_you:'需要你做', reminder:'提醒', to_verify:'待核对' };
const MODE = { walk:'步行', transit:'公交', bus:'公交', metro:'地铁', taxi:'打车', drive:'自驾' };
const PIC = [[/书店|书屋|书局/,'p-shudian.jpg'],[/曲院|荷/,'p-quyuan.jpg'],[/苏堤|江边|公园|植物园|湖滨|船/,'p-jiangbian.jpg'],[/孤山|山|林/,'p-gushan.jpg'],[/知味|面包|早餐|小馆|餐|吃|茶|咖啡/,'p-zaocan.jpg'],[/老城|老街|日落|城墙|夜景/,'p-laocheng.jpg'],[/古镇|水乡/,'p-guzhen.jpg'],[/美术馆|博物馆|展|文创|染坊/,'p-meishuguan.jpg'],[/市集|夜市|集市/,'p-shiji.jpg']];
function picFor(name, rec) {
  const s = rec?.stops.find(x => x.name === name); if (s) return s.img;
  for (const [re, f] of PIC) if (re.test(name || '')) return 'assets/' + f;
  return rec?.img || 'assets/hero-xihu.jpg';
}
// 示例路线（没连上 Claude 时用）：和 Skill 输出同一结构
function localResult(r, note) {
  const tl = timeline(r);
  return {
    task: 'plan', summary: note || r.sum, _local: true,
    trip: { days: [{ date: '2026-12-26', weekday: '周六', area: r.along, stops: tl.map((s, i) => ({
      order: i + 1, name: s.name, headline: i ? s.type : s.first, arrive: s.arrive, stay_min: s.stay, leave: s.leave,
      next_leg: tl[i + 1] ? { mode: 'walk', minutes: tl[i + 1].leg } : null,
      _tip: s.tip ? { k: s.tip.k, l: s.tip.l, t: s.tip.t.replace('{end}', s.leave) } : null })) }],
      return_point: { name: '当前位置', estimated: true } }
  };
}
// Claude 偶尔不按 schema 的字段名写（days 放外层、stops 写成 items / route 等），这里统一读法
function tripDays(j) {
  const t = j?.trip, d = Array.isArray(t?.days) ? t.days : Array.isArray(t) ? t : Array.isArray(j?.days) ? j.days : [];
  return d.filter(x => x && typeof x === 'object');
}
function dayStops(d) {
  const a = [d.stops, d.items, d.route, d.schedule, d.plan].find(Array.isArray) || [];
  return a.filter(x => x && typeof x === 'object');
}
// 收到 Claude 的结果后统一成 schema 的写法（trip.days[].stops[]），后面的页面都按这个读
function normTrip(j) {
  if (!j || typeof j !== 'object') return j;
  const days = tripDays(j);
  if (!days.length) return j;
  const t = j.trip && !Array.isArray(j.trip) && typeof j.trip === 'object' ? j.trip : {};
  j.trip = { ...t, days: days.map(d => ({ ...d, stops: dayStops(d).map(x => ({ ...x,
    ...(x.arrive == null && (x.time || x.start) ? { arrive: x.time || x.start } : {}),
    ...(x.leave == null && x.end ? { leave: x.end } : {}),
    ...(x.name == null && (x.place_name || x.title) ? { name: x.place_name || x.title } : {}) })) })) };
  if (Array.isArray(j.days)) delete j.days;
  return j;
}
const aiStopCount = j => tripDays(j).reduce((n, d) => n + dayStops(d).length, 0);
// 没排出路线时说明原因：优先用 Claude 自己写的 summary / unplaced / 读取失败的攻略
function emptyReason(j, truncated) {
  if (truncated) return 'Claude 的回答太长被截断了，没拿到完整路线。';
  const bits = [];
  if (j.summary) bits.push(String(j.summary));
  (j.questions || []).slice(0, 1).forEach(q => q?.headline && bits.push('需要先确认：' + q.headline));
  const bad = (j.sources || []).filter(x => x?.status === 'failed').length;
  if (bad) bits.push(`有 ${bad} 篇攻略没读到内容。`);
  (j.unplaced || []).slice(0, 2).forEach(u => u?.reason && bits.push(`${u.name || (j.places || []).find(p => p.id === u.place_id)?.name || '有地点'}没排进去：${u.reason}`));
  return bits.join('\n') || 'Claude 返回的结果里没有站点。';
}
class EmptyRoute extends Error { constructor(j, truncated) { super('empty'); this.name = 'EmptyRoute'; this.j = j; this.truncated = truncated; } }
function viewDays(j, rec) {
  const pm = {}; (j.places || []).forEach(p => pm[p.id] = p.name);
  return tripDays(j).map(d => ({
    date: d.date, weekday: d.weekday || '', area: d.area || '', note: d.note, cover: d._cover, walk: d._walk, sub2: d._sub, card: d.note_card, map: d._map, line: d._line, lineTail: d._lineTail, noWalk: d._noWalk,
    stops: dayStops(d).map((s, i, arr) => {
      const name = s.name || pm[s.place_id] || s.place_name || s.title || s.place_id || `第 ${i + 1} 站`, prev = arr[i - 1]?.next_leg;
      const stay = s.stay_min != null ? `停 ${s.stay_min} 分` : '';
      const head = i === 0 || !prev ? (s.headline || '') : `${MODE[prev.mode] || prev.mode || '步行'} ${prev.minutes} 分钟到`;
      let tip = s._tip || null;
      if (!tip && s.booking) tip = { k: s.booking.label || 'needs_you', l: LBL[s.booking.label] || '需要你做', t: [s.booking.slot, s.booking.text].filter(Boolean).join(' ') };
      if (!tip && s.idle_note) tip = { k: 'calm', l: '提醒', t: s.idle_note };
      if (!tip && i > 0 && s.headline) { const lb = (s.labels || [])[0] || 'reminder'; tip = { k: lb, l: LBL[lb] || '提醒', t: s.headline }; }
      return { name, img: s.img || picFor(name, rec), arrive: s.arrive || s.time || s.start || '', leave: s.leave || s.end || '', sub: s._sub ?? [head, stay].filter(Boolean).join(' · '), tip, leg: s.next_leg, was: s._was, hl: s._hl, warn: s._warn, info: s._info, area: s._area, stay: s.stay_min, remind: s._remind };
    })
  }));
}

/* ---------- H-6 正在生成 ---------- */
let ctl = null, runTick = null;
function setRun(rec, title, n, steps) {
  const ims = (rec ? rec.stops.map(s => s.img) : []).concat(['assets/p-quyuan.jpg', 'assets/p-jiangbian.jpg', 'assets/p-gushan.jpg']);
  $('rP2').src = ims[0]; $('rP1').src = ims[1]; $('rP3').src = ims[2];
  $('rTitle').textContent = `正在排你的${title}…`;
  $('rSub').textContent = rec ? rec.runSub : '读懂你的需求，按距离和营业时间排顺序';
  $('rStops').textContent = rec ? (rec.pill || `${rec.along}走 ${n} 站`) : '交给拾途';
  $('rWalkP').hidden = !rec; if (rec) $('rWalk').textContent = `步行 ${rec.walk} km`;
  $('rInfo').textContent = '';
  S.steps = steps; progress(0); runFail = null; document.querySelector('#s-run h3').textContent = '拾途正在排'; $('s-run').classList.remove('failed'); $('rFail').hidden = true;
}
function progress(p) {
  p = Math.max(0, Math.min(100, p));
  $('rPct').textContent = Math.round(p) + '%'; $('rBar').style.width = p + '%'; $('rPlane').style.left = p + '%';
  const k = p >= 100 ? 4 : p < 22 ? 0 : p < 45 ? 1 : p < 82 ? 2 : 3;
  $('rSteps').innerHTML = S.steps.map((s, i) => `<div class="st ${i < k ? 'done' : i === k ? 'now' : 'todo'}"><i>${i < k ? '<img src="assets/ic-check14-white.svg" width="14" height="14" alt="">' : ''}</i><span>${esc(s)}</span>${i === k ? '<em>进行中</em>' : ''}</div>`).join('');
  $('rEta').textContent = p >= 70 ? '快好了，约 3 秒' : '正在排，稍等一下';
}
$('runClose').addEventListener('click', () => { if (runFail) { runFail = null; back(); return; } ctl?.abort(); });

/* 没排成：停在这一页说清原因，由用户决定重试还是看示例，不自动塞一条示例路线 */
let runFail = null;
const errText = e => /failed to fetch|networkerror|load failed|network/i.test(e?.message || '') ? '网络没连上，检查一下再试。' : /40[13]/.test(e?.message || '') ? 'AI 接口没通过验证，看看「关于拾途 → AI 接口」里的 key。' : /429|529|overload/i.test(e?.message || '') ? '现在用的人太多，稍等一会儿再试。' : `${e?.message || e}`;
function showRunFail(t, d, again, sample) {
  runFail = { again, sample }; $('s-run').classList.add('failed'); $('rFail').hidden = false;
  document.querySelector('#s-run h3').textContent = '没排成'; $('rTitle').textContent = '这次没排成'; $('rSub').textContent = '你写的要求和攻略都还在'; $('rFailT').textContent = t; $('rFailD').textContent = d;
  $('s-run').scrollTop = 0; clearTimeout(toastT); $('toast').classList.remove('on');
}
$('rRetry').addEventListener('click', () => { const f = runFail; runFail = null; f?.again(); });
$('rSample').addEventListener('click', () => { const f = runFail; runFail = null; f?.sample(); });
// 排好就存进「行程」。示例路线不算用户的行程，点「就这样走」才存
const tripSig = j => tripDays(j).map(d => d.date + dayStops(d).map(s => s.name + s.arrive).join()).join('|');
const isSaved = T => !!T && (T.past || S.trips.some(t => t.id === T.id));
function keepTrip(T) {
  const same = T.fromRec && S.trips.find(t => t.fromRec && t.recId === T.recId && tripSig(t.json) === tripSig(T.json));
  if (same) T.id = same.id;  // 同一条推荐重复生成、又没改过，不存成两份
  saveTrip(T);
}

// 推荐库里带了预生成行程（或有详情可以直接排）的推荐：不连 Claude，加载一下就打开
function preTrip(rec) {
  const e = rec?._user && rec._src; if (!e) return null;
  return e.trip && aiStopCount(e.trip) ? e.trip : e.detail ? SHITU_RECDB.tripFromDetail(e) : null;
}
function generate(o) { if (preTrip(o.rec)) { runGenerate(o); return; } aiGate('先看示例', () => runGenerate(o)); }
async function runGenerate({ rec, request, src = '', ask, sample }) {
  if (!sample) agentNote();
  const pre = preTrip(rec);
  const ch = pre || sample ? 'demo' : await AI.channel();
  const n = rec ? rec.stops.length : 0;
  const title = rec ? rec.tripTitle : ask ? askTitle(ask) : '这趟行程';
  const steps = rec
    ? [`已选${rec.along} ${n} 个地点`, `从${rec.stops[0].name}出发，在${rec.stops[n - 1].name}结束`, '正在排顺序和时间', '查天气和营业时间']
    : ask ? askSteps(ask, ch)
    : ['读懂你的需求', '挑地点、识别疑似广告', '正在排顺序和时间', '查天气和营业时间'];
  setRun(rec, title, n, steps);
  if (ask) setRunAsk(ask, ch);
  show('s-run'); $('s-run').scrollTop = 0;
  ctl = new AbortController(); const t0 = Date.now(); let got = 0;
  clearInterval(runTick);
  runTick = setInterval(() => {
    const s = (Date.now() - t0) / 1000;
    const p = ch === 'demo' ? Math.min(100, s / (pre ? 1.25 : 2.6) * 100) : Math.min(95, 90 * (1 - Math.exp(-s / 18)) + Math.min(10, got / 400));
    progress(p);
    if (ch !== 'demo' && s > 30) $('rInfo').textContent = `已经 ${s | 0} 秒，比平时久。可以继续等，或在「我的」换成更快的模型。`;
  }, 200);
  const fallbackRec = rec || pickRec(request || ask?.req);
  const askInfo = ask && !ask.guideId ? { req: ask.req, ret: ask.ret } : null;
  const mk = (j, via) => ({ id: 't' + Date.now(), recId: fallbackRec.id, fromRec: !!rec, ask: askInfo,
    title: rec ? rec.tripTitle : ask ? (j._title || askTitle(ask)) : (j.trip?.days?.[0]?.area ? j.trip.days[0].area : '我的行程'),
    request: rec ? null : (request || ask?.req), json: j, via, day: 0 });
  try {
    let j, via = ch;
    if (pre) {
      await new Promise((ok, no) => { const t = setTimeout(ok, 1300); ctl.signal.addEventListener('abort', () => { clearTimeout(t); no(new DOMException('', 'AbortError')); }); });
      j = structuredClone(pre); j._pre = true; via = 'pre';
    } else if (ch === 'demo') {
      await new Promise((ok, no) => { const t = setTimeout(ok, 2700); ctl.signal.addEventListener('abort', () => { clearTimeout(t); no(new DOMException('', 'AbortError')); }); });
      j = ask?.guideId === 'g-oldnorth' ? JSON.parse(JSON.stringify(D.OLDNORTH_TRIP)) : ask && isOldtown(ask) ? localOld() : localResult(fallbackRec, rec ? null : `按「${request || ask.req}」先用示例路线排了 ${fallbackRec.stops.length} 站`);
    } else {
      const payload = rec ? recPayload(rec) : ask ? askPlanPayload(ask) : askPayload(request, src);
      const r = await AI.run(payload, { signal: ctl.signal, onText: t => { got = t.length; }, images: ask ? askImages(ask) : [] });
      j = normTrip(r.json); j._raw = r.raw; j._poi = payload.poi_data;
      store.set('lastRaw', { at: Date.now(), via: r.via, truncated: !!r.truncated, raw: String(r.raw || '').slice(0, 60000) });
      if (!aiStopCount(j)) { console.warn('[拾途] 生成结果没有站点', r.raw); throw new EmptyRoute(j, r.truncated); }
      if (r.truncated) toast('回答被截断了，可以在「我的」换个模型再试');
    }
    clearInterval(runTick); progress(100);
    S.hist = []; S.trip = mk(j, via); S.trip.sample = via === 'demo' && !rec && !ask?.guideId; S.trip.showcase = !!sample;
    if (!S.trip.sample) keepTrip(S.trip); if (ask?.guideId) guidePlanned(ask.guideId);
    if (via === 'proxy') setTimeout(quotaNote, 900);
    if (ask) saveAskHist(ask);
    await new Promise(r => setTimeout(r, 350));
    openTripView(S.trip, true);
  } catch (e) {
    clearInterval(runTick);
    if (e.name === 'AbortError') { back(); toast('已取消，没有保存'); return; }
    const again = { rec, request, src, ask }, empty = e.name === 'EmptyRoute', fmt = e instanceof SyntaxError || /JSON/.test(e.message || '');
    showRunFail(empty ? '没有排出站点' : fmt ? 'Claude 的回答格式不对' : '没连上或中途断了',
      empty ? emptyReason(e.j, e.truncated) : fmt ? 'Claude 这次没按约定的格式回答，没法显示成路线。' : errText(e),
      () => runGenerate(again),
      () => { S.hist = []; S.trip = mk(ask && isOldtown(ask) ? localOld() : localResult(fallbackRec), 'demo'); S.trip.sample = !rec; if (rec) keepTrip(S.trip); if (!ask) S.trip.title = rec ? rec.tripTitle : '示例路线'; openTripView(S.trip, true); });
  }
}
function pickRec(req = '') {
  const rules = [[/雨/, 'meishu'], [/早餐|早饭|早茶/, 'zaocan'], [/古镇|水乡|两天|一天/, 'guzhen'], [/市集|夜市/, 'shiji'], [/日落|江边/, 'laocheng'], [/西湖|荷|苏堤/, 'xihu'], [/老城|爸妈|老人/, 'laocheng']];
  for (const [re, id] of rules) if (re.test(req)) return recById(id);
  return recById('xihu');
}

/* ---------- B-2w 路线 ---------- */
const XIHU_PINS = [[45, 45], [128, 57], [220, 55], [312, 45]], XIHU_LABS = [[17, 10], [112, 74], [204, 20], [290, 62]];
const MAPS = {
  xihu: { base:'assets/map-base.svg', route:'assets/map-route-xihu.svg', pins:XIHU_PINS, labs:XIHU_LABS },
  oldtown: { base:'assets/map-oldtown-base.svg', route:'assets/map-oldtown-route.svg', pins:D.OLDTOWN.pins, labs:D.OLDTOWN.labs }
};
function drawMap(stops, exactKey) {
  const M = MAPS[exactKey], exact = !!M;
  document.querySelector('#tMap .mb').src = exactKey === 'oldtown' ? MAPS.oldtown.base : 'assets/map-base.svg';
  $('tRouteImg').hidden = !exact; if (exact) $('tRouteImg').src = M.route;
  const svg = $('tRouteSvg'); svg.innerHTML = '';
  const n = stops.length; if (!n) { $('tPins').innerHTML = ''; return; }
  const pts = exact ? M.pins : stops.map((_, i) => [n === 1 ? 181 : 45 + i * (267 / (n - 1)), i % 2 ? 60 : 42]);
  if (!exact && n > 1) {
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 1; i < n; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], mx = (x0 + x1) / 2; d += ` C${mx},${y0} ${mx},${y1} ${x1},${y1}`; }
    svg.innerHTML = `<path d="${d}" fill="none" stroke="#2F6BFF" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
  }
  $('tPins').innerHTML = stops.map((s, i) => {
    const [x, y] = pts[i], [lx, ly] = exact ? M.labs[i] : [x - 22, y < 50 ? y - 34 : y + 14];
    return `<span class="mlab" style="left:${Math.max(4, lx) / 3.62}%;top:${Math.max(2, ly) / 1.16}%">${esc(s.name.length > 6 ? s.name.slice(0, 6) + '…' : s.name)}</span><span class="mpin" style="left:${x / 3.62}%;top:${y / 1.16}%">${i + 1}</span>`;
  }).join('');
}
function noteHtml(j) {
  let h = '';
  if (j.rejected) h += `<div class="note"><b>这次没改：${esc(j.rejected.reason)}</b><div class="opts">${(j.rejected.options || []).map(o => `<button data-say="${esc(o.text)}">${esc(o.text)}</button>`).join('')}</div></div>`;
  (j.questions || []).forEach((q, qi) => {
    h += `<div class="note blue"><b>${esc(q.headline)}</b>${esc(q.impact)}<div class="opts">${(q.options || []).map((o, i) => `<button data-q="${qi}" data-o="${i}">${esc(o.value)}<br><small style="color:var(--sec);font-weight:400">“${esc(o.evidence?.quote)}” ${esc(o.evidence?.date || '')}</small></button>`).join('')}${q.skip ? `<button data-q="${qi}" data-o="skip">${esc(q.skip.text)}</button>` : ''}</div></div>`;
  });
  (j.warnings || []).forEach(w => h += `<div class="note">${esc(typeof w === 'string' ? w : w.text || JSON.stringify(w))}</div>`);
  return h;
}
function drawTrip() {
  const T = S.trip; if (!T) return;
  const j = T.json, rec = recById(T.recId), days = viewDays(j, rec);
  if (T.day >= days.length) T.day = 0;
  const d = days[T.day] || { stops: [] }, st = d.stops;
  $('tTitle').textContent = T.title;
  const names = st.map(s => s.name).join();
  const exactKey = rec?.id === 'xihu' && T.fromRec && names === rec.stops.map(s => s.name).join() ? 'xihu' : names === D.OLDTOWN.stops.map(s => s.name).join() ? 'oldtown' : null;
  const exact = !!exactKey;
  drawMap(st, exactKey);
  const ask = T.ask, lastLeave = st[st.length - 1]?.leave;
  $('tSum').textContent = ask ? (j._back || (lastLeave && ask.ret ? `${lastLeave} 返程，${ask.ret} 前到家` : (j.summary || '按你的要求排好了'))) : (j.summary || rec?.sum || '');
  $('tSumEm').textContent = ask ? '改条件' : '看推荐';
  $('tNotes').innerHTML = (T.sample ? `<div class="note"><b>这是示例路线</b>${T.showcase ? `例子里的要求是「${esc(T.ask.req.replace(/。$/, ''))}」，没有存进「行程」。` : '不是按你的要求排的，也没有存进「行程」。'}${T.ask ? `<div class="opts"><button class="pri" data-reask>${T.showcase ? '说说我想去哪' : '回去按我的要求排'}</button></div>` : ''}</div>` : '') + noteHtml(j);
  $('tDays').innerHTML = days.length > 1 ? days.map((x, i) => `<button data-d="${i}" aria-pressed="${i === T.day}">D${i + 1} ${esc((x.date || '').slice(5).replace('-', '/'))} ${esc(x.weekday)}</button>`).join('') : '';
  const first = st[0]?.arrive, last = st[st.length - 1]?.leave;
  $('tLine').textContent = [d.weekday || '周六', `${st.length} 站`, first && last ? `${first}–${last}` : ''].filter(Boolean).join(' · ');
  const walkMin = st.reduce((a, s) => a + (s.leg && (s.leg.mode || 'walk') === 'walk' ? +s.leg.minutes || 0 : 0), 0);
  const km = exactKey === 'oldtown' && j._local ? D.OLDTOWN.walk : exact || (j._local && rec) ? rec.walk : (walkMin * 0.075).toFixed(1);
  $('tWalkWrap').hidden = !+km; $('tWalk').textContent = `步行 ${km} km`;
  $('tList').innerHTML = st.map((s, i) => `<div class="sp"><span class="tm">${esc(s.arrive)}</span><span class="no">${i + 1}</span>
    <div class="ph"><img src="${s.img}" alt=""></div>
    <div class="tx"><b>${esc(s.name)}</b><small>${esc(s.sub)}</small>${s.tip && s.tip.t ? `<p class="tip"><span class="${esc(s.tip.k)}">${esc(s.tip.l)}</span>${esc(s.tip.t)}</p>` : ''}</div></div>`).join('')
    + (d.note ? `<p class="lg" style="margin:4px 0 0 88px">${esc(d.note)}</p>` : '') || '<p class="empty">这次没有排出路线，先回答上面的问题</p>';
  let after = '';
  (j.unplaced || []).forEach(u => after += `<div class="note"><b>没排进去：${esc(u.name || (j.places || []).find(p => p.id === u.place_id)?.name || u.place_id)}</b>${esc(u.reason)}</div>`);
  $('tAfter').innerHTML = after;
  const nAll = days.reduce((a, x) => a + x.stops.length, 0);
  $('tFoot').textContent = rec && T.fromRec ? `${rec.span} ${nAll} 站 · 约 ¥${rec.cost} / 人` : j._foot || (ask?.ret ? `${ask.ret} 前到家 · ${days.length} 天 ${nAll} 站` : `${days.length} 天 ${nAll} 站`) + (T.via === 'demo' && !j._foot ? ' · 示例路线' : '');
  $('undo').hidden = !S.hist.length;
  $('tSaved').classList.toggle('sample', !isSaved(T)); $('tSavedT').textContent = isSaved(T) ? '已自动保存' : T.sample ? '示例，没有保存' : '还没保存';
}
$('tNotes').addEventListener('click', e => { if (!e.target.closest('[data-reask]')) return; if (!S.trip.showcase) S.ask.req = S.trip.ask.req; openAsk(); });
$('tDays').addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b) return; S.trip.day = +b.dataset.d; drawTrip(); });
$('tSumBtn').addEventListener('click', () => { const r = recById(S.trip?.recId); if (S.trip?.ask) { S.ask.req = S.trip.ask.req; show('s-ask'); return; } if (S.trip?.fromRec && r) openDetail(r); else toast(S.trip?.json?.summary || '这条路线来自你的需求', 4000); });
$('tGo').addEventListener('click', () => {
  const T = S.trip; if (!T) return;
  saveTrip(T);
  toast('就按这个走，出发前一晚会提醒你'); stack = ['s-home', 's-mytrips']; render('s-mytrips');
});
document.addEventListener('click', e => {
  const s = e.target.closest('[data-say]'); if (s) { $('say').value = s.dataset.say; $('say').focus(); return; }
  const o = e.target.closest('.note [data-q]'); if (!o || !S.trip) return;
  const q = S.trip.json.questions[+o.dataset.q];
  S.answers = S.answers.filter(a => a.question_id !== q.id);
  S.answers.push(o.dataset.o === 'skip' ? { question_id: q.id, place_id: q.place_id, choice: 'skip', label: 'user_choice' } : { question_id: q.id, place_id: q.place_id, choice: q.options[+o.dataset.o].value, label: 'user_choice' });
  edit(`用户回答了问题「${q.headline}」，按 user_choices 重排受影响的日期`);
});

/* 一句话修改 / 撤销 */
let editCtl = null;
async function edit(request) {
  const T = S.trip; if (!T) return null;
  if (await AI.channel() === 'demo') { aiGate(null); return null; }
  const p = basePayload('edit', request);
  p.trip = T.json.trip || null; p.places = T.json.places || null; p.poi_data = T.json._poi || poiFor([recById(T.recId)]);
  if (S.answers.length) p.user_choices = S.answers;
  if (S.hist.length) p.undo_history = `用户撤销过 ${S.hist.length} 次调整`;
  const onPlan = $('s-plan').classList.contains('on'), bz = onPlan ? 'pBusy' : 'tBusy';
  $(bz + 'Text').textContent = `正在改：${request.length > 14 ? request.slice(0, 14) + '…' : request}`; $(bz).hidden = false;
  editCtl = new AbortController();
  try {
    const r = await AI.run(p, { signal: editCtl.signal });
    const j = normTrip(r.json); j._raw = r.raw; j._poi = p.poi_data;
    const okTrip = aiStopCount(j) > 0;
    if (okTrip && !j.rejected) { S.hist.push(T.json); S.hist = S.hist.slice(-8); }
    else { if (!okTrip) { j.trip = T.json.trip; if (!j.rejected) j.rejected = { reason: j.summary || 'Claude 这次没给出调整后的路线，原路线没动', options: [] }; } if (!j.places && T.json.places) j.places = T.json.places; }
    if (j.focus_day && j.trip?.days) T.day = Math.max(0, j.trip.days.findIndex(d => d.date === j.focus_day));
    T.json = { ...j, _suggest: T.json._suggest }; T.via = r.via; if (isSaved(T)) saveTrip(T); onPlan ? drawPlan() : drawTrip();
    toast(j.rejected ? (onPlan ? `这次没改：${j.rejected.reason || ''}` : '这次没改，看看上面的选项') : (j.summary || '改好了'), 3600);
    return j;
  } catch (e) { toast(e.name === 'AbortError' ? '已取消，路线没动' : `没改成：${e.message || e}`); return null; }
  finally { $(bz).hidden = true; }
}
$('sayForm').addEventListener('submit', e => { e.preventDefault(); const v = $('say').value.trim(); if (!v) { $('say').focus(); return; } $('say').value = ''; $('say').blur(); edit(v); });
$('tBusyStop').addEventListener('click', () => editCtl?.abort());
$('undo').addEventListener('click', () => { if (!S.hist.length) return; S.trip.json = S.hist.pop(); if (isSaved(S.trip)) saveTrip(S.trip); drawTrip(); toast('已撤销，回到改之前的路线'); });

/* ---------- 我的 ---------- */
async function drawMe() {
  $('apiKey').value = store.get('apiKey', ''); $('model').value = store.get('model', 'claude-opus-5-5');
  $('skillTxt').value = AI.skillText();
  const L = store.get('lastRaw', null);
  $('rawBox').hidden = !L; if (L) { $('rawSum').textContent = `最近一次 Claude 原始回答（${new Date(L.at).toLocaleString('zh-CN', { hour12: false })}${L.truncated ? '，被截断' : ''}）`; $('rawTxt').value = L.raw; }
  const ch = await AI.channel();
  const q = AI.hasProxy ? await AI.getQuota() : null;
  $('aiStat').textContent = { claude: '已连上 claude.ai 自带的 Claude，不需要 key', api: '用你的 API key 直接调 Claude',
    proxy: `用拾途提供的免费额度，还剩 ${q?.left ?? '-'} / ${q?.limit ?? '-'} 次`,
    demo: q && q.left <= 0 ? `免费的 ${q.limit} 次用完了，填自己的 key 可以继续用` : '没连上 Claude，现在用示例路线演示' }[ch];
}
$('apiKey').addEventListener('change', () => { store.set('apiKey', $('apiKey').value.trim()); drawMe(); toast($('apiKey').value.trim() ? '已保存在这台手机' : '已清除 key'); });
$('model').addEventListener('change', () => store.set('model', $('model').value));
$('skillTxt').addEventListener('input', () => store.set('skill', $('skillTxt').value));
$('skillReset').addEventListener('click', () => { store.set('skill', null); $('skillTxt').value = window.SHITU_SKILL.skill; toast('已恢复起草版'); });
$('clearAll').addEventListener('click', () => { store.set('favs', []); ['trips', 'loc', 'pastMine', 'noti', 'prefs', 'agent'].forEach(k => store.set(k, null)); S.trips = []; S.past = []; store.set('pastOff', true); S.guides = []; saveGuides(); S.gTab = null; S.favs.clear(); S.loc = { source:'定位', place:'杭州 · 西湖区', city:'杭州' }; drawLoc(); toast('已清空行程、收藏和位置'); });

/* ---------- 弹层 ---------- */
let openSheet = null;
function sheet(id) {
  openSheet = id; $('mask').classList.add('on'); $(id).classList.add('on'); $(id).scrollTop = 0;
}
function closeSheet() { if (!openSheet) return; $(openSheet).classList.remove('on'); $('mask').classList.remove('on'); openSheet = null; document.activeElement?.blur(); }
$('mask').addEventListener('click', closeSheet);
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeSheet));
// 下拉关闭
document.querySelectorAll('.sheet').forEach(sh => {
  let y0 = null;
  sh.addEventListener('touchstart', e => { if (sh.scrollTop <= 0 && !e.target.closest('textarea,input')) y0 = e.touches[0].clientY; }, { passive: true });
  sh.addEventListener('touchmove', e => { if (y0 == null) return; const dy = e.touches[0].clientY - y0; if (dy > 0) sh.style.transform = `translateY(${dy}px)`; }, { passive: true });
  sh.addEventListener('touchend', e => { if (y0 == null) return; const dy = e.changedTouches[0].clientY - y0; sh.style.transform = ''; y0 = null; if (dy > 90) closeSheet(); });
});

/* L-1 / L-2 切换位置 */
function drawLocSheet() {
  const L = S.loc;
  $('locCur').hidden = S.geoOff; $('locOff').hidden = !S.geoOff;
  const using = L.source === '定位', last = store.get('geoLast', null);
  $('locCurName').textContent = using ? L.place : (last?.place || '定位当前位置');
  $('locCurSub').textContent = using || last ? '当前位置 · 推荐和距离按这里算' : '点一下获取你现在的位置';
  { const ln = (last?.place || '杭州').split(' · ')[0]; $('lastCity').textContent = ln; $('keepLast').textContent = `继续用${ln}`; }
  $('locUsing').classList.toggle('idle', !using);
  $('locUsing').innerHTML = using ? '<img src="assets/ic-check13-blue.svg" width="13" height="13" alt="">使用中' : '切回定位';
  const histSel = S.geoOff && L.source !== '自选' ? '杭州' : (L.source === '自选' ? L.place : '');
  const hist = [...new Set([...(store.get('locHist', []) || []).map(h => h.place), ...D.CITIES_HIST])].slice(0, 6);
  $('locHist').innerHTML = hist.map(c => `<button data-city="${esc(c)}" aria-pressed="${c === histSel}">${esc(c)}</button>`).join('');
  $('locHot').innerHTML = D.CITIES_HOT.map(c => `<button data-city="${c}" aria-pressed="${L.source === '自选' && c === L.place}">${c}</button>`).join('');
  $('locInput').value = ''; $('locRes').innerHTML = ''; $('locRes').hidden = true;
}
async function openLoc() {
  if (!S.geoOff && navigator.permissions?.query) { try { const p = await navigator.permissions.query({ name: 'geolocation' }); if (p.state === 'denied') S.geoOff = true; } catch {} }
  drawLocSheet(); sheet('locSheet');
}
// 没有可用的 AI 通道（不在 claude.ai、没填 key、没有免费额度）时，先提示去配置；b 为 null 表示没有示例可看
async function aiGate(b, go) {
  if (await AI.channel() !== 'demo') { go?.(); return; }
  const used = AI.hasProxy && await AI.why() === 'quota';
  clearTimeout(toastT); $('toast').classList.remove('on');
  openCf({ t: used ? '免费次数用完了' : '还没配置 AI 接口',
    d: (used ? '拾途提供的免费次数已经用完。' : '交给拾途要连上 Claude，才能按你的需求整理和排路线。')
      + '\n在「关于拾途 → AI 接口」填你自己的 Anthropic key 就能用，key 只存在这台手机；在 claude.ai 里打开也不用填。'
      + (b ? '\n不想配置的话，可以先看示例效果。' : ''),
    cards: '', a: '去配置', b: b || '先不改',
    A: () => { drawMe(); show('s-dev'); $('s-dev').scrollTop = 0; setTimeout(() => $('apiKey').focus(), 350); },
    B: () => go?.() });
}
async function demoHint(what) {
  if (AI.hasProxy && await AI.why() === 'quota') return `免费次数用完了，${what}。在「我的 → 关于拾途 → AI 接口」填自己的 Anthropic key 就能继续用`;
  return `没连上 Claude，${what}。在 claude.ai 打开，或在「我的 → 关于拾途 → AI 接口」填 key 就能用`;
}
async function quotaNote() { if (await AI.channel() !== 'proxy' && !AI.hasProxy) return; const q = await AI.getQuota(); if (q && q.left <= 2) toast(q.left ? `免费次数还剩 ${q.left} 次` : '免费次数用完了，下次可以填自己的 key', 3000); }
function locDone(msg) { saveLoc(); UORDER = null; drawLoc(); closeSheet(); if (msg) toast(msg, 3200); }
const farFromDemo = ll => ll && SHITU_LOC.km(ll, { lat: 30.25, lon: 120.16 }) > 150;
function setPlace(place, hit) {
  if (hit && Number.isFinite(hit.lat)) {
    S.loc = { source: '自选', place, city: hit.city || place, lat: hit.lat, lon: hit.lon };
    const h = (store.get('locHist', []) || []).filter(x => x.place !== place); h.unshift({ place, lat: hit.lat, lon: hit.lon, city: S.loc.city }); store.set('locHist', h.slice(0, 4));
    locDone(farFromDemo(hit) ? `已切到${place}。示例推荐都在杭州周边，距离会比较远` : `推荐和距离按「${place}」算`);
    return;
  }
  const city = /杭州|西湖|东站|滨江|上城|莫干山/.test(place) ? '杭州' : place.replace(/(市|站)$/, '');
  S.loc = { source: '自选', place, city };
  locDone(city === '杭州' ? `推荐和距离按「${place}」算` : `已切到${place}。示例数据只有杭州周边，推荐先不变`);
}
// 点城市：先查坐标（拿得到就按真实距离算），查不到按名称
async function pickCity(name) {
  const saved = (store.get('locHist', []) || []).find(h => h.place === name);
  if (saved) return setPlace(name, saved);
  const res = await SHITU_LOC.search(name);
  setPlace(name, res && res[0]);
}
$('locSheet').addEventListener('click', e => {
  const b = e.target.closest('[data-city]'); if (b) { pickCity(b.dataset.city); return; }
  const r = e.target.closest('[data-res]'); if (r) { const h = LOCRES[+r.dataset.res]; setPlace(!h.city || h.name.replace(/市$/, '') === h.city ? h.name.replace(/市$/, '') : `${h.city} · ${h.name}`, h); }
});
let LOCRES = [], locT = 0, locQ = '';
async function locSearch(q, submit) {
  q = q.trim(); locQ = q;
  if (!q) { $('locRes').hidden = true; $('locRes').innerHTML = ''; return; }
  $('locRes').hidden = false; $('locRes').innerHTML = '<p class="lrnote">正在搜索…</p>';
  const res = await SHITU_LOC.search(q);
  if (q !== locQ) return;
  if (res === null) {  // 网络不通（比如在 claude.ai 里打开）
    if (submit) setPlace(q);
    else $('locRes').innerHTML = '<p class="lrnote">现在连不上地点搜索，按回车直接用这个名字</p>';
    return;
  }
  LOCRES = res;
  $('locRes').innerHTML = res.length ? res.map((h, i) => `<button class="lres" data-res="${i}"><img src="assets/ic-pin16.svg" width="16" height="16" alt=""><span><b>${esc(h.name)}</b><small>${esc(h.sub || h.city || '')}</small></span></button>`).join('')
    : '<p class="lrnote">没找到这个地方，换个说法试试，比如「莫干山」「苏州」</p>';
  if (submit && res.length === 1) setPlace(res[0].name, res[0]);
}
$('locInput').addEventListener('input', e => { clearTimeout(locT); const v = e.target.value; locT = setTimeout(() => locSearch(v), 400); });
$('locSearch').addEventListener('submit', e => { e.preventDefault(); clearTimeout(locT); const v = $('locInput').value.trim(); if (v) locSearch(v, true); });
// 定位：浏览器定位 → 反查地名
async function useGeo() {
  const b = $('locCur'); if (b.classList.contains('busy')) return;
  b.classList.add('busy'); $('locCurSub').textContent = '正在定位…';
  try {
    const ll = await SHITU_LOC.locate();
    const nm = await SHITU_LOC.reverse(ll.lat, ll.lon);
    const place = nm?.place || '当前位置', city = nm?.city || '当前位置';
    S.geoOff = false; S.loc = { source: '定位', place, city, lat: ll.lat, lon: ll.lon };
    store.set('geoLast', { place, city, lat: ll.lat, lon: ll.lon });
    locDone(nm ? (farFromDemo(ll) ? `已定位到${place}。示例推荐都在杭州周边，距离会比较远` : `已定位到${place}`) : '已定位，暂时查不到地名');
  } catch (err) {
    if (/权限/.test(err.message)) { S.geoOff = true; drawLocSheet(); }
    toast(err.message, 3600);
  } finally { b.classList.remove('busy'); }
}
$('locCur').addEventListener('click', useGeo);
$('keepLast').addEventListener('click', () => { const l = store.get('geoLast', null); S.loc = l ? { source: '上次', ...l } : { source: '上次', place: '杭州', city: '杭州' }; locDone(); });
$('enableGeo').addEventListener('click', () => { S.geoOff = false; drawLocSheet(); useGeo(); });

/* ================= 803 · 交给拾途（A-1 / A-1a / A-1e / A-1f） ================= */
const COND = {
  time: { ic:'clock15', l:'时间', opts:[] },
  with: { ic:'users15', l:'同行', opts:['一个人', '和爸妈', '和朋友', '带孩子', '两个人'] },
  pace: { ic:'leaf15', l:'节奏', opts:['轻松', '适中', '紧凑'] },
  budget: { ic:'coin15', l:'预算', opts:[null, '¥100 内', '¥300 内', '不限'] }
};
const RET_OPTS = [null, '16:00', '17:00', '18:00', '20:00'];
S.ask = store.get('askDraft', null) || { req: '', atts: [], over: {}, retOver: undefined, retPlace: null };
// 旧草稿和历史里存的是「周六」这种字，或者日期已经过了：不再用
function cleanOver(o) { const x = { ...(o || {}) }; if (!x.time?.end || x.time.end < SHITU_LOGIC.isoOf(new Date())) delete x.time; return x; }
S.ask.over = cleanOver(S.ask.over);
S.ask.atts = (S.ask.atts || []).filter(a => a.kind !== 'img' || a.demo); // 截图不存本机，刷新后只留示例
let attSeq = 1;
const saveDraft = () => store.set('askDraft', { ...S.ask, atts: S.ask.atts.filter(a => a.kind !== 'img' || a.demo).map(a => a.kind === 'img' ? { ...a } : a) });

const realToday = () => SHITU_LOGIC.isoOf(new Date());
function parseReq(t = '') {
  const c = {};
  t = SHITU_LOGIC.num(t); c.time = SHITU_LOGIC.parseDate(t, realToday());
  c.with = /爸妈|父母|老人|爸爸|妈妈/.test(t) ? '和爸妈' : /孩子|娃|宝宝|小朋友|一家[三四3-5]口/.test(t) ? '带孩子' : /朋友|闺蜜|兄弟|同事/.test(t) ? '和朋友' : /对象|男朋友|女朋友|老婆|老公|约会/.test(t) ? '两个人' : /一个人|自己/.test(t) ? '一个人' : null;
  c.pace = /别太累|轻松|慢慢|不赶|休闲|悠闲/.test(t) ? '轻松' : /多去|紧凑|特种兵|多逛/.test(t) ? '紧凑' : '适中';
  const m = t.match(/(\d{2,5})\s*(?:元|块|以内)/) || t.match(/预算\s*(?:大概|大约|约|是|在)?\s*[¥￥]?\s*(\d{2,5})/); c.budget = m ? `¥${m[1]} 内` : /穷游|省钱|便宜/.test(t) ? '¥100 内' : null;
  const r = t.match(/(上午|中午|下午|傍晚|晚上)?\s*(\d{1,2})\s*(?:[:：](\d{2})|点\s*(半)?)?\s*(?:钟)?\s*(?:之)?前\s*(?:要|得)?\s*(?:回|到家|返)/);
  if (r) { let h = +r[2]; if (/下午|傍晚|晚上/.test(r[1] || '') && h < 12) h += 12; else if (!r[1] && h <= 9) h += 12; c.ret = `${String(h).padStart(2, '0')}:${r[3] || (r[4] ? '30' : '00')}`; } else c.ret = null;
  return c;
}
function askState() {
  const A = S.ask, p = parseReq(A.req), cond = {};
  for (const k in COND) cond[k] = k in A.over ? A.over[k] : p[k];
  const date = cond.time || null; cond.time = SHITU_LOGIC.dateLabel(date);
  const ret = A.retOver !== undefined ? A.retOver : p.ret;
  return { req: A.req.trim(), atts: A.atts, cond, date, ret, retBy: A.retOver !== undefined ? 'you' : p.ret ? 'text' : null, retPlace: A.retPlace };
}
const hm = t => { const [h, m] = t.split(':').map(Number); return `${h < 12 ? '上午' : h < 18 ? '下午' : '晚上'} ${h > 12 ? h - 12 : h} 点${m ? (m === 30 ? '半' : ` ${m} 分`) : ''}`; };

function attRows(atts) {
  const imgs = atts.filter(a => a.kind === 'img'), rows = [];
  if (imgs.length) {
    const demo = imgs.find(a => a.demo);
    rows.push(`<div class="att"><img class="th" src="${imgs[0].src}" alt=""><span><b>${demo ? '小红书截图' : '截图'} · ${imgs.length} 张</b><small>${esc(demo && imgs.length === 1 ? demo.note : '排的时候拾途会读取截图里的地点')}</small></span><button class="rm" data-rm="img" aria-label="移除截图"><img src="assets/ic-x14.svg" width="14" height="14" alt=""></button></div>`);
  }
  let li = 0;
  atts.forEach(a => {
    if (a.kind === 'text') rows.push(`<div class="att"><span class="th ic"><img src="assets/ic-doc14.svg" width="18" height="18" alt=""></span><span><b>分享文本</b><small>${esc(a.text.replace(/\s+/g, ' ').slice(0, 26))}</small></span><button class="rm" data-rm="${a.id}" aria-label="移除"><img src="assets/ic-x14.svg" width="14" height="14" alt=""></button></div>`);
    if (a.kind === 'link') { li++; rows.push(`<div class="att${a.text ? '' : ' bad'}"><span class="th ic"><img src="assets/ic-link20.svg" width="20" height="20" alt=""></span><span><b>链接 ${li}${a.text ? ' · 已补正文' : ''}</b><small>${esc(a.url.replace(/^https?:\/\//, '').slice(0, 30))}${a.text ? '' : ' · 整理时请你补正文'}</small></span><button class="rm" data-rm="${a.id}" aria-label="移除"><img src="assets/ic-x14.svg" width="14" height="14" alt=""></button></div>`); }
  });
  return rows.join('');
}
function drawAsk() {
  const st = askState(), hasReq = !!st.req, hasSrc = st.atts.length > 0;
  if ($('aReq').value !== S.ask.req) $('aReq').value = S.ask.req;
  fitReq();
  $('aAtt').innerHTML = attRows(st.atts);
  const ni = st.atts.filter(a => a.kind === 'img').length, nt = st.atts.length - ni;
  $('aCnt').textContent = hasSrc ? (ni && !nt ? `已添加 ${ni} 张截图` : `已添加 ${st.atts.length} 篇`) : '';
  $('aLead').textContent = hasReq ? '一句话、截图或小红书链接都行。排好后你再改。' : '可以先写要求再加截图，也可以只粘贴攻略。';
  $('aEmpty').hidden = hasReq; $('aFilled').hidden = !hasReq;
  if (hasReq) {
    $('aCond').innerHTML = Object.entries(COND).map(([k, c]) => `<button data-cond="${k}"><i><img src="assets/ic-${c.ic}.svg" width="15" height="15" alt="">${c.l}</i><b class="${st.cond[k] ? (k === 'time' ? 'sm' : '') : 'unset'}">${esc(st.cond[k] || (k === 'time' ? '选日期' : '未设置'))}</b></button>`).join('');
    const pd = 'time' in S.ask.over ? null : st.date, sat = SHITU_LOGIC.nextSat(realToday());
    $('aFrom').hidden = !!st.date && !pd; $('aFrom').textContent = pd ? `从「${pd.from}」认出 ${SHITU_LOGIC.dateLabel(pd)}，不对就点「时间」改` : `没看出哪天去。不选的话，先按最近的周六 ${SHITU_LOGIC.dateLabel({ start: sat, end: sat }).split(' ')[0]} 估算`;
    $('aRetTime').textContent = st.ret ? `${st.ret} 前到家` : '返程时间不限';
    $('aRetTag').textContent = st.ret ? (st.retBy === 'you' ? '你改的' : '你指定的') : '点这里设';
    $('aRetDesc').textContent = st.ret ? '安排最后一站时，预留回家路上的时间。' : '要按时回家就点一下，拾途会预留路上的时间。';
    $('aRetPlace').textContent = st.retPlace ? `返程地点  ·  ${st.retPlace}` : '返程先按当前位置估算 · 改';
  }
  const go = $('aGo');
  go.disabled = !hasReq && !hasSrc;
  $('aGoT').textContent = !hasReq && hasSrc ? '整理这些攻略' : '交给拾途排';
  $('aGoIc').src = go.disabled ? 'assets/ic-ai18-gray.svg' : 'assets/ic-ai18-white.svg';
  const n = st.atts.some(a => a.demo) ? 4 : 0;
  $('aHint').textContent = !hasReq ? (hasSrc ? '整理好后可以直接按建议排路线' : '只交攻略会自动整理，有出行要求再点「交给拾途排」')
    : st.retPlace ? `会先安排返程，再排${n ? ` ${n} 个地点` : '路线'}` : st.ret ? '先按当前位置估算返程，排好后也能改' : '排好后还能一句话改';
  saveDraft();
}
function fitReq() { const t = $('aReq'); t.style.height = 'auto'; t.style.height = Math.min(132, Math.max(44, t.scrollHeight)) + 'px'; }
function openAsk() { show('s-ask'); $('s-ask').scrollTop = 0; }
// 后写的话算数：新写的内容改了某个条件，就不再用之前手动选的
$('aReq').addEventListener('input', () => {
  const was = parseReq(S.ask.req), now = parseReq($('aReq').value), J = JSON.stringify;
  for (const k in COND) if (k in S.ask.over && now[k] && J(was[k] && { ...was[k], from: 0 }) !== J({ ...now[k], from: 0 })) delete S.ask.over[k];
  if (now.ret && now.ret !== was.ret) S.ask.retOver = undefined;
  S.ask.req = $('aReq').value; drawAsk();
});
$('aCond').addEventListener('click', e => {
  const b = e.target.closest('[data-cond]'); if (!b) return; const k = b.dataset.cond; if (k === 'time') { openDate(); return; } const o = COND[k].opts, cur = askState().cond[k];
  S.ask.over[k] = o[(o.indexOf(cur) + 1) % o.length]; drawAsk();
});
/* 哪天去：点一天是单日，再点一天是一段 */
let dtSel = null, dtHalf = false;
function openDate() { const d = askState().date; dtSel = d ? { start: d.start, end: d.end } : null; dtHalf = false; drawDate(); sheet('dateSheet'); }
function drawDate() {
  const L = SHITU_LOGIC, t = realToday(), sat = L.nextSat(t), wd = new Date(t + 'T12:00:00').getDay();
  const Q = [['今天', t, t], ['明天', L.addDays(t, 1), L.addDays(t, 1)], ['这周末', wd === 0 ? t : sat, wd === 0 ? t : L.addDays(sat, 1)], ['下周末', L.addDays(wd === 0 ? L.addDays(t, -1) : sat, 7), L.addDays(wd === 0 ? t : L.addDays(sat, 1), 7)]];
  $('dtQuick').innerHTML = Q.map(([l, a, b]) => `<button data-a="${a}" data-b="${b}" aria-pressed="${dtSel?.start === a && dtSel?.end === b}">${l}</button>`).join('');
  let h = ['一', '二', '三', '四', '五', '六', '日'].map(x => `<i>${x}</i>`).join(''), d = L.addDays(t, -((wd + 6) % 7)), mo = '';
  const last = [L.addDays(t, 41), dtSel?.end || t].sort()[1];
  for (; d <= last; d = L.addDays(d, 1)) {
    const m = d.slice(0, 7), col = (new Date(d + 'T12:00:00').getDay() + 6) % 7;
    if (m !== mo && (d >= t)) { mo = m; h += `<span class="mo">${+m.slice(0, 4)} 年 ${+m.slice(5)} 月</span>` + '<span></span>'.repeat(col); }
    if (d < t) continue;
    const s = dtSel?.start === d, e = dtSel?.end === d, mid = dtSel && d > dtSel.start && d < dtSel.end;
    h += `<button data-d="${d}" class="${[s || e ? 'on' : '', s ? 's' : '', e ? 'e' : '', mid ? 'dmid' : ''].join(' ')}" aria-pressed="${!!(s || e || mid)}" aria-label="${+d.slice(5, 7)} 月 ${+d.slice(8)} 日 ${L.wdOf(d)}">${+d.slice(8)}${d === t ? '<small>今天</small>' : ''}</button>`;
  }
  $('dtCal').innerHTML = h; $('dtGo').disabled = !dtSel; $('dtGo').textContent = dtSel ? `就去 ${L.dateLabel(dtSel)}` : '选好日期';
}
$('dtQuick').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; dtSel = { start: b.dataset.a, end: b.dataset.b }; dtHalf = false; drawDate(); });
$('dtCal').addEventListener('click', e => {
  const b = e.target.closest('[data-d]'); if (!b) return; const d = b.dataset.d;
  if (dtHalf && d !== dtSel.start) { const [a, z] = [dtSel.start, d].sort(); if (z > SHITU_LOGIC.addDays(a, 6)) { toast('最多排 7 天，已从这天重新选'); dtSel = { start: d, end: d }; } else { dtSel = { start: a, end: z }; dtHalf = false; } }
  else { dtSel = { start: d, end: d }; dtHalf = true; }
  drawDate(); $('dtCal').querySelector(`[data-d="${d}"]`)?.focus();
});
$('dtGo').addEventListener('click', () => { if (!dtSel) return; S.ask.over.time = { ...dtSel }; closeSheet(); drawAsk(); });
$('aRetT').addEventListener('click', () => { const cur = askState().ret; S.ask.retOver = RET_OPTS[(RET_OPTS.indexOf(cur) + 1) % RET_OPTS.length]; drawAsk(); });
$('aRetP').addEventListener('click', openRet);
$('aAtt').addEventListener('click', e => {
  const b = e.target.closest('[data-rm]'); if (!b) return;
  S.ask.atts = b.dataset.rm === 'img' ? S.ask.atts.filter(a => a.kind !== 'img') : S.ask.atts.filter(a => a.id !== b.dataset.rm); drawAsk();
});
// 截图：压到 1280 宽以内再存，交给 Claude 读
function readImg(file) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const k = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', .85));
    };
    im.onerror = () => { URL.revokeObjectURL(url); no(new Error('读不了这张图')); };
    im.src = url;
  });
}
async function addImgs(files) {
  let n = 0;
  for (const f of [...files].slice(0, 9)) { try { S.ask.atts.push({ id: 'a' + attSeq++, kind: 'img', src: await readImg(f), name: f.name }); n++; } catch {} }
  S.ask.atts = S.ask.atts.filter(a => !a.demo || n === 0);
  if (n) toast(`已添加 ${n} 张截图`); drawAsk();
}
$('aImg').addEventListener('change', e => { addImgs(e.target.files); e.target.value = ''; });
document.querySelector('#s-ask .srcImg').addEventListener('change', e => { addImgs(e.target.files); e.target.value = ''; });
$('aLink').addEventListener('click', () => openPaste('link'));
document.querySelectorAll('#s-ask [data-src]').forEach(b => b.addEventListener('click', () => openPaste(b.dataset.src)));
$('aFav').addEventListener('click', () => {
  const fav = D.RECS.filter(r => S.favs.has(r.id));
  if (!fav.length) { toast('还没有收藏。先去推荐里点个心'); show('s-list'); return; }
  S.ask.req = `周六去我收藏的「${fav.map(r => r.listTitle || r.title).join('」「')}」，挑顺路的排一天，别太累`; drawAsk();
});
$('aNear').addEventListener('click', () => { show('s-list'); $('s-list').scrollTop = 0; });
$('askHist').addEventListener('click', () => {
  const h = store.get('askHist', []), list = [...h, { req: D.OLDTOWN.req, demo: true }];
  $('histList').innerHTML = list.map((x, i) => `<button data-h="${i}">${esc(x.req)}<small>${x.demo ? '示例 · 带 1 张小红书截图' : new Date(x.at).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</small></button>`).join('');
  $('histList').onclick = e => {
    const b = e.target.closest('[data-h]'); if (!b) return; const x = list[+b.dataset.h];
    S.ask = { req: x.req, atts: x.demo ? [{ id: 'demo', ...D.OLDTOWN.att }] : S.ask.atts, over: cleanOver(x.over), retOver: x.retOver, retPlace: x.retPlace || null };
    closeSheet(); drawAsk();
  };
  sheet('histSheet');
});
function saveAskHist(ask) {
  if (ask.demoOnly) return;
  const h = store.get('askHist', []).filter(x => x.req !== ask.req);
  h.unshift({ req: ask.req, over: S.ask.over, retOver: S.ask.retOver, retPlace: S.ask.retPlace, at: Date.now() }); store.set('askHist', h.slice(0, 8));
}

/* A-1e 返程地点 */
function retRow(name, sub) { return `<button class="rres" data-ret="${esc(name)}"><span class="pin40"><img src="assets/ic-pin20-white.svg" width="20" height="20" alt=""></span><span><b>${esc(name)}</b><small>${esc(sub)}</small></span><em>选这里</em></button>`; }
function openRet() {
  const st = askState();
  $('retQ').textContent = st.ret ? `${hm(st.ret)}前回到哪里？` : '这次回到哪里？';
  const used = store.get('retHist', []);
  $('retResults').innerHTML = (used.length ? used.slice(0, 2) : [D.RET_EXAMPLE]).map(x => retRow(x.name, x.sub)).join('');
  $('retInput').value = ''; sheet('retSheet');
}
$('retForm').addEventListener('submit', e => {
  e.preventDefault(); const v = $('retInput').value.trim(); if (!v) { $('retInput').focus(); return; }
  const sub = /市|区|县/.test(v) ? '按你输入的位置' : `${S.loc.city}市 · 大致位置`;
  $('retResults').innerHTML = retRow(v, sub); $('retInput').blur();
});
$('retResults').addEventListener('click', e => {
  const b = e.target.closest('[data-ret]'); if (!b) return; const name = b.dataset.ret, sub = b.querySelector('small').textContent;
  S.ask.retPlace = name; store.set('retHist', [{ name, sub }, ...store.get('retHist', []).filter(x => x.name !== name)].slice(0, 4));
  closeSheet(); drawAsk(); toast('返程按这里算，不会出现在分享长图里');
});
$('retCur').addEventListener('click', () => { S.ask.retPlace = null; closeSheet(); drawAsk(); });

/* A-1c 补正文 / 粘贴分享文本 / 粘贴链接 */
let pasteMode = null, pasteFor = null;
function openPaste(mode, att) {
  pasteMode = mode; pasteFor = att || null;
  const L = { text: ['粘贴攻略正文', '在小红书点「分享 → 复制链接」或复制正文，粘贴进来。<br>多篇可以分几次加。', '长按这里粘贴正文', '一篇一次，拾途会自动去重', '加进去'],
    link: ['粘贴攻略链接', '拾途会尽力读取链接正文；读不到时会请你补。<br>这台手机网页版读不了小红书正文。', '长按这里粘贴链接', '支持小红书、公众号、大众点评', '加进去'],
    fix: [`链接 ${att?.n || 1} 读不到，补一下正文`, '打开原帖复制正文粘贴进来，或者截一张图。<br>拾途会接着整理。', '长按这里粘贴正文', `${(att?.url || '').replace(/^https?:\/\//, '').slice(0, 22)}… · 需要登录才能看`, '粘贴正文'] }[mode];
  $('pTitle').textContent = L[0]; $('pDesc').innerHTML = L[1]; $('pText').placeholder = L[2]; $('pFrom').textContent = L[3]; $('pOkT').textContent = L[4];
  $('pText').value = ''; $('pSkip').hidden = mode !== 'fix';
  if (mode === 'fix') $('pSkip').textContent = `跳过这篇，先整理其他 ${Math.max(0, ORG.total - 1)} 篇`;
  sheet('pasteSheet');
}
$('pOk').addEventListener('click', () => {
  const v = $('pText').value.trim(); if (!v) { $('pText').focus(); toast('先粘贴内容'); return; }
  if (pasteMode === 'fix') { pasteFor.text = v; closeSheet(); orgResume('已补上，接着整理'); return; }
  const url = (v.match(/https?:\/\/\S+/) || [])[0];
  if (pasteMode === 'link' && !url) { toast('没认出链接。是正文的话，用「分享文本」加'); return; }
  // 小红书分享文本常带链接：有正文就当文本，只有链接就当链接
  const isLink = url && v.replace(url, '').replace(/[\s\p{P}]/gu, '').length < 12;
  S.ask.atts.push(isLink ? { id: 'a' + attSeq++, kind: 'link', url } : { id: 'a' + attSeq++, kind: 'text', text: v });
  S.ask.atts = S.ask.atts.filter(a => !a.demo);
  closeSheet(); drawAsk(); toast(isLink ? '已加链接' : '已加一篇文本');
});
$('pImg').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let src; try { src = await readImg(f); } catch { toast('读不了这张图'); return; }
  if (pasteMode === 'fix') { pasteFor.img = src; closeSheet(); orgResume('已补上截图，接着整理'); return; }
  S.ask.atts.push({ id: 'a' + attSeq++, kind: 'img', src }); S.ask.atts = S.ask.atts.filter(a => !a.demo); closeSheet(); drawAsk();
});
$('pSkip').addEventListener('click', () => { if (pasteFor) pasteFor.skip = true; closeSheet(); orgResume('已跳过这篇'); });

/* 交给拾途排 / 整理 */
$('aGo').addEventListener('click', () => {
  const st = askState(); if ($('aGo').disabled) return;
  if (!st.req) { aiGate('先看示例', () => startOrg()); return; }
  S.answers = []; $('askHint').textContent = st.req;
  generate({ ask: { ...st } });
});
const isOldtown = a => !a.guideId && a.atts.some(x => x.demo) || (/老城/.test(a.req) && /爸妈|父母|老人/.test(a.req));
function askTitle(a) {
  if (a.guideId) return guideById(a.guideId)?.title || '这趟行程';
  if (isOldtown(a)) return D.OLDTOWN.title;
  const m = a.req.match(/(西湖|老城|古镇|市集|美术馆|江边|灵隐|西溪|千岛湖|莫干山|乌镇)/);
  return m ? `${m[1]}${/一天|全天/.test(a.req) ? '一日游' : '半日游'}` : '这趟行程';
}
function askSteps(a, ch) {
  const ni = a.atts.filter(x => x.kind === 'img').length, nt = a.atts.length - ni, demo = isOldtown(a) && ch === 'demo';
  return [
    ni ? `已读取 ${ni} 张截图${demo ? '，识别出 4 个地点' : ''}` : nt ? `读 ${nt} 篇攻略` : '读懂你的需求',
    a.ret ? (demo ? '已预留 40 分钟返程时间' : `预留 ${a.ret} 前到家的返程时间`) : '挑地点、识别疑似广告',
    `按${a.cond.pace || '适中'}节奏安排${demo ? ' 4 站' : '顺序和时间'}`,
    a.ret ? '核对营业时间和返程路线' : '核对营业时间'
  ];
}
function setRunAsk(a, ch) {
  const ims = isOldtown(a) ? ['assets/p-laocheng.jpg', 'assets/p-zaocan.jpg', 'assets/p-meishuguan.jpg']
    : [...a.atts.filter(x => x.kind === 'img').map(x => x.src), picFor(a.req), 'assets/p-quyuan.jpg', 'assets/p-jiangbian.jpg'];
  $('rP2').src = ims[0]; $('rP1').src = ims[1]; $('rP3').src = ims[2];
  const c = a.cond;
  $('rSub').textContent = `${c.time ? c.time + ' ' : ''}${c.with && c.with !== '一个人' ? c.with : ''}${c.pace === '轻松' ? '轻松逛' : c.pace === '紧凑' ? '多逛几处' : '出门走走'}${a.ret ? `，${a.ret} 前到家` : ''}`;
  $('rStops').textContent = isOldtown(a) && ch === 'demo' ? '找到 4 个地点' : a.atts.length ? `交了 ${a.atts.length} 篇攻略` : '交给拾途';
  $('rWalkP').hidden = !a.ret; $('rWalkIc').src = 'assets/ic-clock14.svg'; $('rWalk').textContent = a.ret ? `${a.ret} 前到家` : '';
}
function localOld() {
  const O = D.OLDTOWN;
  return { task: 'plan', summary: O.summary, _local: true, _back: O.back, _foot: O.foot, _title: O.title,
    trip: { days: [{ date: '2026-12-26', weekday: '周六', area: '老城', stops: O.stops.map((s, i) => ({ order: i + 1, name: s.name, arrive: s.arrive, leave: s.leave, stay_min: s.stay,
      headline: i ? '' : s.sub.split(' · ')[0], next_leg: O.stops[i + 1] ? { mode: 'walk', minutes: O.stops[i + 1].leg } : null, _tip: s.tip || null })) }],
      return_point: { name: S.ask.retPlace || '当前位置', estimated: !S.ask.retPlace } } };
}
// 没说哪天就按最近的周六估算，并告诉 Claude 这是估算的
function askDate(a) {
  const L = SHITU_LOGIC, d = a.date, f = iso => `${iso} ${L.wdOf(iso)}`, s = d?.start || L.nextSat(realToday());
  return { date: d && d.end !== d.start ? `${f(d.start)} 至 ${f(d.end)}` : f(s), ...(d ? {} : { date_estimated: true, date_note: '用户没说哪天，先按最近的周六估算，在 summary 里说明' }) };
}
function srcList(atts) {
  let k = 0, li = 0;
  return atts.map((a, i) => {
    const id = 's' + (i + 1);
    if (a.kind === 'img') return { id, kind: 'screenshot', image_index: k++, text: null };
    if (a.kind === 'link') { li++; return a.skip ? null : a.text ? { id, kind: 'link', url: a.url, text: a.text } : a.img ? { id, kind: 'link', url: a.url, image_index: k++, text: null } : { id, kind: 'link', url: a.url, text: null, status: 'failed', reason: 'App 读不到网页正文' }; }
    return { id, kind: 'share_text', text: a.text };
  }).filter(Boolean);
}
function askImages(a) {
  const out = [];
  a.atts.forEach(x => { if (x.kind === 'img' && !x.demo) out.push(x.src); if (x.kind === 'link' && x.img && !x.skip && !x.text) out.push(x.img); });
  return out;
}
function askPlanPayload(a) {
  const p = basePayload('plan', a.req), c = a.cond;
  p.preferences = { pace: c.pace || '适中', transport: '步行 + 公共交通', budget: c.budget || '未设置', companions: c.with || '未设置' };
  p.constraints = { ...askDate(a), return_by: a.ret || null, return_point: a.retPlace ? { name: a.retPlace, estimated: false } : { name: p.location.name, estimated: true, note: '先按当前位置估算' } };
  p.sources = srcList(a.atts);
  if (a.atts.some(x => x.demo)) p.sources.push({ id: 'demo', kind: 'screenshot_text', text: '（示例截图的文字）老城周六半日：晨光面包老街店北门取号；城市美术馆要提前 1 天预约，周日闭馆；老街书店；最后去江边公园吹风。' });
  p.poi_data = poiFor(D.RECS);
  D.OLDTOWN.stops.forEach((s, i) => { p.poi_data.pois[s.name] = { open: s.open }; if (i) p.poi_data.legs_minutes[`${D.OLDTOWN.stops[i - 1].name}→${s.name}`] = s.leg; });
  p.poi_data.return_drive_minutes = { 老城: 40 };
  const g = a.guideId && guideById(a.guideId);
  if (g) { p.sources = []; p.places = g.res.places.filter(x => grpOf(x) === 'recommended'); p.note = '这些地点已经整理过（只含建议去），直接按它们排路线，不要再加别的地点'; p.constraints.date = '2026-12-26 周六 至 2026-12-27 周日'; }
  if (S.answers.length) p.user_choices = S.answers;
  return p;
}

/* ================= A-1b / A-1c / A-1d 整理攻略 ================= */
const ORG = { total: 0, ctl: null, tick: null, res: null, running: false, t0: 0, p: 0, gen: 0 };
function orgCounts() {
  const atts = ORG.atts, links = atts.filter(a => a.kind === 'link');
  const pend = links.filter(a => !a.text && !a.img && !a.skip);
  return { atts, links, pend, readable: atts.length - pend.length - links.filter(a => a.skip).length };
}
function startOrg(g) {
  if (!g) { g = { id: 'g' + Date.now(), title: guideTitle(S.ask.atts), status: 'organizing', atts: S.ask.atts.map(a => ({ ...a })), created: Date.now() }; S.guides.unshift(g); saveGuides(); }
  ORG.gid = g.id; ORG.atts = g.atts; ORG.total = ORG.atts.length; ORG.res = null; S.answers = []; S.gTab = 'doing';
  let li = 0; ORG.atts.forEach(a => { if (a.kind === 'link') a.n = ++li; });
  $('s-org').classList.remove('done'); $('oBadge').innerHTML = '<img src="assets/ic-ai28-white.svg" width="28" height="28" alt="">';
  $('oNav').textContent = '拾途正在整理'; $('oGo').hidden = true;
  const ims = ORG.atts.filter(a => a.kind === 'img').map(a => a.src);
  const pcs = document.querySelectorAll('#oFan img');
  [ims[1] || 'assets/p-laocheng.jpg', ims[2] || 'assets/p-guzhen.jpg', ims[0] || 'assets/p-quyuan.jpg'].forEach((s, i) => pcs[i].src = s);
  show('s-org'); $('s-org').scrollTop = 0;
  runOrg();
}
async function runOrg() {
  const gen = ++ORG.gen; ORG.ctl?.abort(); ORG.ctl = new AbortController(); ORG.running = true; ORG.res = null; ORG.fail = null; ORG.t0 = Date.now();
  const ch = await AI.channel(); let got = 0;
  clearInterval(ORG.tick);
  ORG.tick = setInterval(() => { const s = (Date.now() - ORG.t0) / 1000; ORG.p = ch === 'demo' ? Math.min(92, s / 2.4 * 92) : Math.min(92, 88 * (1 - Math.exp(-s / 16)) + Math.min(4, got / 600)); drawOrg(); if ($('s-guide').classList.contains('on')) drawGuide(); }, 200);
  drawOrg();
  try {
    let j;
    if (ch === 'demo') {
      await new Promise((ok, no) => { const t = setTimeout(ok, 2500); ORG.ctl.signal.addEventListener('abort', () => { clearTimeout(t); no(new DOMException('', 'AbortError')); }); });
      j = localOrganize(ORG.atts);
    } else {
      const p = basePayload('organize', '整理这些攻略：去重、识别疑似广告、处理说法冲突，先不排路线');
      p.sources = srcList(ORG.atts); p.poi_data = poiFor(D.RECS);
      const r = await AI.run(p, { signal: ORG.ctl.signal, onText: t => { got = t.length; }, images: askImages({ atts: ORG.atts }) });
      j = r.json; j._via = r.via;
    }
    if (gen !== ORG.gen) return;
    ORG.res = j; ORG.running = false; clearInterval(ORG.tick); drawOrg(); orgSave();
  } catch (e) {
    if (gen !== ORG.gen) return;
    clearInterval(ORG.tick); ORG.running = false;
    if (e.name === 'AbortError') return;
    ORG.fail = e instanceof SyntaxError || /JSON/.test(e.message || '') ? 'Claude 这次没按约定的格式回答。' : errText(e); drawOrg(); orgSave();
  }
}
function orgResume(msg) {
  toast(msg);
  const pendingBefore = ORG.res == null;
  if (ORG.running || pendingBefore) { runOrg(); return; } // 还在读：带上新内容重来
  // 已读完：补上的正文要再读一遍；跳过的直接完成
  if (ORG.atts.some(a => a.kind === 'link' && (a.text || a.img) && !a._read)) runOrg(); else drawOrg();
}
function orgStats(j) {
  const pl = j.places || [];
  const dup = pl.reduce((n, p) => n + Math.max(0, (p.mention_count || 1) - 1), 0);
  const judged = pl.reduce((n, p) => n + (p.facts || []).filter(f => f.label === 'ai_judgment').length, 0) + (j.questions || []).length;
  return { places: pl.length, dup, judged, ask: (j.questions || []).length, ads: pl.filter(p => (p.ad_signals || []).length).length };
}
$('oRetry').addEventListener('click', () => runOrg());
$('oSample').addEventListener('click', () => { ORG.fail = null; ORG.res = { ...localOrganize(ORG.atts), _sample: true }; drawOrg(); });
function drawOrg() {
  $('s-org').classList.toggle('failed', !!ORG.fail); $('oFail').hidden = !ORG.fail;
  if (ORG.fail) { $('s-org').classList.remove('done'); $('oNav').textContent = '整理攻略'; $('oTitle').textContent = '你交的攻略都还在'; $('oSub').textContent = '可以再试一次，也可以稍后从「攻略」继续'; $('oFailD').textContent = ORG.fail; return; }
  const c = orgCounts(), done = !!ORG.res && !c.pend.length, j = ORG.res;
  const stt = j ? orgStats(j) : null;
  const ni = c.atts.filter(a => a.kind === 'img').length, nt = c.atts.filter(a => a.kind === 'text').length;
  if (j && !c.pend.length) ORG.atts.forEach(a => { if (a.kind === 'link' && (a.text || a.img)) a._read = true; });
  const p = done ? 100 : j ? 94 : ORG.p;
  $('oPct').textContent = Math.round(p) + '%'; $('oBar').style.width = p + '%'; $('oPlane').style.left = p + '%'; $('oPlane').hidden = done;
  $('s-org').classList.toggle('done', done);
  $('oNav').textContent = done ? '整理好了' : '拾途正在整理';
  $('oBadge').innerHTML = done ? '<img src="assets/ic-check28-white.svg" width="28" height="28" alt="">' : '<img src="assets/ic-ai28-white.svg" width="28" height="28" alt="">';
  $('oTitle').textContent = done ? `${ORG.total} 篇攻略整理好了` : `正在整理你交的 ${ORG.total} 篇攻略…`;
  $('oSub').textContent = done ? `${stt.places} 个地点 · ${stt.ask ? `只有 ${stt.ask} 处需要你选一次` : '没有要你选的'}` : '边读边去重，说法不一的地方先替你判断';
  $('oPlaces').textContent = stt ? `找到 ${stt.places} 个地点` : '正在找地点';
  $('oRead').textContent = `读完 ${done ? ORG.total : c.readable - (j ? 0 : 0)} 篇`;
  $('oEta').textContent = done ? '马上自动进入结果页' : c.pend.length && j ? `还差 ${c.pend.length} 篇` : c.pend.length ? `还差 ${c.pend.length} 篇` : '快好了';
  const row = (cls, t, em) => `<div class="st ${cls}"><i>${cls === 'done' ? '<img src="assets/ic-check14-white.svg" width="14" height="14" alt="">' : ''}</i><span>${esc(t)}</span>${em || ''}</div>`;
  let h = '';
  if (done) {
    const nl = c.links.length;
    h += row('done', `读完 ${ORG.total} 篇 · ${[nt && `${nt} 段文本`, ni && `${ni} 张截图`, nl && `${nl} 条链接`].filter(Boolean).join('、')}`);
    h += row('done', `找到 ${stt.places} 个地点${stt.dup ? `，合并 ${stt.dup} 处重复` : ''}`);
    h += row('done', stt.judged ? `判断了 ${stt.judged} 处说法不一 · ${stt.ask ? `${stt.ask} 处要你选` : '都替你定了'}` : `没有说法不一的地方${stt.ads ? ` · ${stt.ads} 处疑似广告` : ''}`);
    c.links.forEach(a => h += row('done', a.skip ? `链接 ${a.n} 已跳过` : `链接 ${a.n} 已补上，正文已读取`));
  } else {
    h += row('done', `收到 ${ORG.total} 篇 · 已读 ${c.readable} 篇${c.pend.length ? `，${c.pend.length} 篇待补` : ''}`);
    h += j ? row('done', `找到 ${stt.places} 个地点${stt.dup ? `，合并 ${stt.dup} 处重复` : ''}`) : row(ORG.p < 40 ? 'now' : 'done', ORG.p < 40 ? '正在找地点、合并重复' : '地点已找到，正在合并重复', ORG.p < 40 ? '<em>进行中</em>' : '');
    h += j ? row('done', stt.judged ? `判断了 ${stt.judged} 处说法不一` : '没有说法不一的地方') : row(ORG.p < 40 ? 'todo' : 'now', '正在判断说法不一的地方', ORG.p >= 40 ? '<em>进行中</em>' : '');
    c.pend.forEach(a => h += row('wn', `链接 ${a.n} 读不到正文 · 需要你补`, `<em class="w" data-fix="${a.id}">补一下</em>`));
  }
  $('oSteps').innerHTML = h;
  $('oHint').textContent = done ? '2 秒后自动进入 · 每个判断都能撤销' : c.pend.length ? '补上正文或跳过这篇，就能完成整理' : '';
  $('oGo').hidden = !done;
  if (done && !ORG.autoT) ORG.autoT = setTimeout(() => { ORG.autoT = null; if (stack[stack.length - 1] === 's-org') openGuide(); }, 2000);
}
$('oSteps').addEventListener('click', e => { const b = e.target.closest('[data-fix]'); if (!b) return; openPaste('fix', ORG.atts.find(a => a.id === b.dataset.fix)); });
$('oGo').addEventListener('click', () => { clearTimeout(ORG.autoT); ORG.autoT = null; openGuide(); });
$('orgClose').addEventListener('click', () => { if (!ORG.res) { ORG.gen++; ORG.ctl?.abort(); clearInterval(ORG.tick); ORG.running = false; } clearTimeout(ORG.autoT); ORG.autoT = null; orgSave(); stack = ['s-home', 's-guide']; render('s-guide'); });  // 规范：A-1 整理中 / A-1d 返回 → 攻略 Tab
// 记下这份攻略读到哪了（关掉整理页后，攻略 Tab 显示「继续整理」）
function orgSave() {
  const g = guideById(ORG.gid); if (!g) return; const c = orgCounts();
  g.read = ORG.res ? g.atts.length - c.pend.length : c.readable; g.found = ORG.res ? (ORG.res.places || []).length : g.found ?? null;
  if (ORG.res) g.res = ORG.res;
  saveGuides();
}
function openGuide() {
  const g = guideById(ORG.gid); if (!g) return;
  g.res = ORG.res; g.status = 'organized'; g.read = g.atts.length; g.found = (ORG.res.places || []).length;
  if (ORG.res._title && /^我的攻略/.test(g.title)) g.title = ORG.res._title;
  saveGuides(); ORG.gid = null; ORG.res = null;
  S.gres = { id: g.id, grp: 'recommended', more: false, moved: false, banner: null }; drawRes();
  stack = ['s-home', 's-guide', 's-gres']; render('s-gres'); $('s-gres').scrollTop = 0;
}
// 没连上 Claude 时的整理：只认得示例数据里的地点
function localOrganize(atts) {
  const known = [...D.RECS.flatMap(r => r.stops.map(s => s.name)), ...D.OLDTOWN.stops.map(s => s.name)];
  const txts = atts.map(a => a.text || ''), seen = {};
  known.forEach(n => { const k = n.split(' ')[0], m = txts.filter(t => t.includes(k)).length; if (m) seen[n] = Math.max(seen[n] || 0, m); });
  let places = Object.entries(seen).map(([name, m], i) => ({ id: 'p' + i, name, mention_count: m, group: 'recommended', headline: m > 1 ? `${m} 篇都提到` : '' }));
  if (atts.some(a => a.demo && /haibian/.test(a.src || ''))) return { ...D.SEA_RES, _local: true };
  if (atts.some(a => a.demo) || (!places.length && atts.some(a => a.kind === 'img'))) places = D.OLDTOWN.stops.map((s, i) => ({ id: 'o' + i, name: s.name, mention_count: 1, headline: s.tip?.t || '', group: 'recommended' }));
  return { task: 'organize', _local: true, places,
    summary: places.length ? `示例整理：认出 ${places.length} 个地点。没连上 Claude，只能认出示例数据里有的地点。` : '没连上 Claude，示例模式读不了你贴的内容。在 claude.ai 打开或在「我的」填 key 就能真整理。' };
}

/* ================= 807：攻略 Tab（H-3 / H-3b / H-3c）+ A-2 整理结果 ================= */
// 一份攻略 = 交给拾途的一批内容 + 整理结果 + （排好后）行程 id
const GRP = ['recommended', 'optional', 'suspected_ad'];
const grpOf = p => p.group === 'excluded' ? 'suspected_ad' : GRP.includes(p.group) ? p.group : 'recommended';
const slimAtts = atts => atts.map(a => ({ ...a, src: a.src && a.src.length > 300000 ? null : a.src, img: a.img && a.img.length > 300000 ? null : a.img }));
function seedGuides() {
  const tripId = 't-oldnorth';
  if (!S.trips.some(t => t.id === tripId)) {
    S.trips = [...S.trips, { id: tripId, recId: 'laocheng', fromRec: false, ask: null, title: '周末 · 老城与北岸', request: null, json: D.OLDNORTH_TRIP, via: 'demo', day: 0, savedAt: Date.now() }];
    store.set('trips', S.trips);
  }
  return [
    { id: 'g-sea', demo: true, title: D.SEA.title, status: 'organizing', atts: D.SEA.atts.map((a, i) => ({ id: 'sea' + i, ...a })), read: 3, found: 9, created: Date.now() - 3600e3 },
    { id: 'g-oldnorth', demo: true, title: '周末 · 老城与北岸', status: 'planned', srcN: 7, res: structuredClone(D.OLDNORTH), v: 810, mk: 'ask', tripId, created: Date.now() - 86400e3 * 2 }
  ];
}
S.guides = store.get('guides', null) || seedGuides();
if (new URLSearchParams(location.search).get('guides') === 'empty') S.guides = [];
// 810：示例攻略数据升级 / ?market=clear 换成「有明确依据」版（A-2f）
(() => {
  const g = S.guides.find(x => x.id === 'g-oldnorth'); if (!g) return;
  const clear = new URLSearchParams(location.search).get('market') === 'clear', want = clear ? 'clear' : 'ask';
  if (g.v === 810 && g.mk === want) return;
  const res = structuredClone(D.OLDNORTH);
  if (clear) { res.questions = []; const m = res.places.find(x => x.id === 'p_market'); delete m._tag; delete m.headline; m.facts = [structuredClone(D.MARKET_CLEAR)]; }
  Object.assign(g, { res, answers: [], v: 810, mk: want });
})();
const saveGuides = () => { try { store.set('guides', S.guides.map(g => ({ ...g, atts: g.atts && slimAtts(g.atts) }))); } catch { /* 图太大存不下就只留在内存里 */ } };
const guideById = id => S.guides.find(g => g.id === id);
S.gTab = null; S.gres = null;

function guideImgs(g) {
  const ims = (g.atts || []).filter(a => a.kind === 'img' && a.src).map(a => a.src);
  (g.res?.places || []).forEach(p => ims.push(placeImg(p).src));
  return ims;
}
function placeImg(p) {
  if (p.img && p.img.startsWith('collage:')) return { cls: 'cg cg-' + p.img.slice(8), src: 'assets/c-collage.jpg' };
  return { cls: '', src: p.img || picFor(p.name) };
}
const phEl = (p, cls = 'ph') => { const m = placeImg(p); return m.cls ? `<i class="${cls} ${m.cls}"></i>` : `<i class="${cls}" style="background-image:url('${esc(m.src)}');background-size:cover;background-position:center"></i>`; };

function drawGuide() {
  const doing = S.guides.filter(g => g.status !== 'planned'), done = S.guides.filter(g => g.status === 'planned');
  if (!S.gTab || (S.gTab === 'doing' && !doing.length && done.length && !S.gTabUser) ) S.gTab = doing.length || !done.length ? 'doing' : 'done';
  const hero = $('gHero'), img = $('gHeroImg');
  let h = '';
  if (S.guides.length) h += `<div class="gchips"><button data-gt="doing" aria-pressed="${S.gTab === 'doing'}">整理中 · ${doing.length}</button><button data-gt="done" aria-pressed="${S.gTab === 'done'}">已排成行程 · ${done.length}</button></div>`;
  if (S.gTab === 'doing' && doing.length) {
    hero.className = 'ghero'; img.src = 'assets/p-haibian.jpg';
    const g = doing[0];
    h += coverHtml(g) + progHtml(g);
    doing.slice(1).forEach(x => h += coverHtml(x) + progHtml(x));
    if (done[0] && !done[0].hintSeen) h += `<button class="gdone" data-gtrips="${done[0].id}"><img class="t" src="${esc(done[0].res?._cover || guideImgs(done[0])[0] || 'assets/p-laocheng.jpg')}" alt=""><span><b>「${esc(done[0].title)}」已排成行程</b><small>${done[0].srcN || (done[0].atts || []).length} 篇攻略已排成行程，仍可在这里查看</small></span><img src="assets/ic-right18.svg" width="18" height="18" alt=""></button>`;
  } else if (S.gTab === 'done' && done.length) {
    hero.className = 'ghero done'; img.src = done[0].res?._hero || 'assets/p-guzhen.jpg';
    done.forEach(g => h += plannedHtml(g));
    h += `<p class="gfoot"><img src="assets/ic-map16.svg" width="16" height="16" alt="">行程本身在「行程」Tab，两处打开的是同一份。</p>`;
  } else {
    hero.className = 'ghero empty'; img.src = 'assets/p-zhulin.jpg';
    h += `<div class="gill">
      <div class="card c1"><i class="cg cg-lantern-card" style="display:block;height:178px"></i></div>
      <div class="card c2"><img src="assets/p-laocheng.jpg" alt="" style="height:180px"></div>
      <div class="card c3"><img src="assets/p-zhulin.jpg" alt="" style="height:212px"></div>
      <div class="src"><i class="cg cg-src"></i><span><b>小红书 · 7 篇</b><small>粘贴或截图都行</small></span></div>
      <span class="gpin"><img src="assets/ic-pin16-white.svg" width="16" height="16" alt="">14 个地点</span></div>
    <div class="gempty"><h2>还没有在整理的攻略</h2><p>把小红书攻略交给拾途，它来整理</p>
      <button class="bigbtn" id="gAsk"><img src="assets/ic-ai18-white3.svg" width="18" height="18" alt="">交给拾途</button></div>
    <div class="gflow"><span><img src="assets/ic-link16-b.svg" width="16" height="16" alt="">粘贴攻略</span><img src="assets/ic-right14-g.svg" width="14" height="14" alt=""><span><img src="assets/ic-spark16-b.svg" width="16" height="16" alt="">拾途整理</span><img src="assets/ic-right14-g.svg" width="14" height="14" alt=""><span><img src="assets/ic-map16-b.svg" width="16" height="16" alt="">排成路线</span></div>`;
  }
  $('gMain').innerHTML = h;
}
function gProgress(g) {
  // 正在整理的那份用实时进度；其他按存下的状态
  const live = ORG.gid === g.id && (ORG.running || ORG.res);
  const total = g.atts?.length || g.srcN || 0;
  if (live) {
    const c = orgCounts(), res = ORG.res;
    return { total, read: res ? total - c.pend.length - c.links.filter(a => a.skip).length : c.readable, found: res ? (res.places || []).length : null,
      pend: c.pend, pct: Math.round(res && !c.pend.length ? 100 : res ? 94 : ORG.p), running: ORG.running };
  }
  if (g.status === 'organized') return { total, read: total, found: (g.res?.places || []).length, pend: [], pct: 100 };
  const links = (g.atts || []).filter(a => a.kind === 'link' && !a.text && !a.img && !a.skip);
  return { total, read: g.read ?? total - links.length, found: g.found ?? null, pend: links, pct: Math.min(g.found == null ? 50 : 90, Math.round(((g.read ?? 0) / Math.max(1, total)) * 100)) };
}
function coverHtml(g) {
  const P = gProgress(g), ims = guideImgs(g), org = g.status === 'organized';
  const ph = g.demo && g.id === 'g-sea' ? '<i class="ph cg cg-cover"></i>' : `<img class="ph" src="${esc(ims[0] || 'assets/p-laocheng.jpg')}" alt="">`;
  const avs = g.demo && g.id === 'g-sea' ? '<i class="cg cg-av1"></i><i class="cg cg-av2"></i><i class="cg cg-av3"></i>' : ims.slice(1, 4).map(s => `<i><img src="${esc(s)}" alt=""></i>`).join('');
  return `<button class="gcover" data-gopen="${g.id}">${ph}<i class="sh"></i>
    <span class="pill"><img src="assets/${org ? 'ic-check14-w2' : 'ic-spark14-white'}.svg" width="14" height="14" alt="">${org ? `已整理 · ${P.found} 个地点` : `整理中 · ${P.read} / ${P.total} 篇`}</span>
    <span class="avs">${avs}</span>
    <b>${esc(g.title)}</b><small>${P.total} 篇攻略 · ${org ? '等你排成路线' : `已整理 ${P.read} 篇 · ${P.found != null ? `认出 ${P.found} 个地点` : '正在认地点'}`}</small></button>`;
}
function progHtml(g) {
  const P = gProgress(g), org = g.status === 'organized';
  const row = (k, t, em) => `<div class="r ${k}"><i>${k === 'ok' ? '<img src="assets/ic-check14-w3.svg" width="14" height="14" alt="">' : k === 'wn' ? '!' : ''}</i><span>${esc(t)}</span>${em ? `<em>${em}</em>` : ''}</div>`;
  let rows = row('ok', `读完 ${P.read} 篇${P.found != null ? `，认出 ${P.found} 个地点` : ''}`);
  P.pend.forEach(a => rows += row('wn', `第 ${g.atts.indexOf(a) + 1} 篇链接读不到，补一下正文`, '需要你做'));
  rows += org ? row('ok', '合并重复地点、查营业时间') : row('todo', '合并重复地点、查营业时间');
  const pl = Math.min(100, P.pct);
  return `<div class="gprog"><p class="hd"><span>整理进度</span><em>${pl}%</em></p>
    <div class="bar"><i style="width:${pl}%"></i>${pl < 100 ? `<span class="deco" style="width:42px;height:21px;left:${pl}%"><i class="cb"><img src="assets/deco-contrail-prog.svg" alt=""></i><i class="pb"><img src="assets/deco-plane-prog.svg" alt=""></i></span>` : ''}</div>
    <div class="rows">${rows}</div>
    <button class="bigbtn wide" data-gopen="${g.id}">${org ? '看整理结果' : P.running ? '看整理过程' : '继续整理'}<img src="assets/ic-right18-white.svg" width="18" height="18" alt=""></button></div>`;
}
function plannedHtml(g) {
  const T = S.trips.find(t => t.id === g.tripId), days = T ? viewDays(T.json, recById(T.recId)) : [];
  const nPl = (g.res?.places || []).length, nSrc = g.srcN || (g.atts || []).length;
  const stops = days.flatMap(d => d.stops);
  const th = g.id === 'g-oldnorth'
    ? '<img src="assets/p-beian.jpg" alt=""><img src="assets/p-meishuguan.jpg" alt=""><i class="cg cg-thumb"></i><img src="assets/p-zaocan.jpg" alt="">'
    : stops.slice(0, 4).map(s => `<img src="${esc(s.img)}" alt="">`).join('');
  const more = g.id === 'g-oldnorth' ? 3 : Math.max(0, stops.length - 4);
  return `<button class="gcover tall" data-gtrip="${g.id}"><img class="ph" src="${esc(g.res?._cover || guideImgs(g)[0] || 'assets/p-laocheng.jpg')}" alt=""><i class="sh"></i>
    <span class="pill"><img src="assets/ic-check14-w2.svg" width="14" height="14" alt="">已排成 · ${days.length || 1} 天</span>
    <b>${esc(g.title)}</b><small>${nSrc} 篇攻略 · ${nPl} 个地点 · 已排成 ${days.length || 1} 天行程</small></button>
    <div class="gdays">${days.map((d, i) => `<span>D${i + 1} ${esc(d.weekday)} · ${d.stops.length} 站</span>`).join('')}</div>
    <div class="gthumbs">${th}${more ? `<span class="more">+${more}</span>` : ''}</div>
    <button class="bigbtn wide gwide" data-gtrip="${g.id}">查看行程<img src="assets/ic-right18-white.svg" width="18" height="18" alt=""></button>
    <button class="glink" data-gopen="${g.id}">看整理结果 · 核对来源和判断<img src="assets/ic-right15-action.svg" width="15" height="15" alt=""></button>`;
}
$('gMain').addEventListener('click', e => {
  const t = e.target.closest('[data-gt]'); if (t) { S.gTab = t.dataset.gt; S.gTabUser = true; drawGuide(); $('s-guide').scrollTop = 0; return; }
  if (e.target.closest('#gAsk')) { openAsk(); return; }
  const ts = e.target.closest('[data-gtrips]'); if (ts) { const g = guideById(ts.dataset.gtrips); g.hintSeen = true; saveGuides(); stack = ['s-home', 's-mytrips']; render('s-mytrips'); return; }  // 规范 H-3 #3：提示 → 行程 Tab，看过一次就不再显示
  const tr = e.target.closest('[data-gtrip]'); if (tr) { openGuideTrip(guideById(tr.dataset.gtrip)); return; }
  const o = e.target.closest('[data-gopen]'); if (!o) return;
  const g = guideById(o.dataset.gopen);
  if (g.status === 'organizing') { if (ORG.gid === g.id && (ORG.running || ORG.res)) { show('s-org'); drawOrg(); } else startOrg(g); return; }
  openRes(g);
});
$('gFilter').addEventListener('click', () => toast('按整理状态分在上面两栏，筛选稍后做'));
function openGuideTrip(g) {
  const T = S.trips.find(t => t.id === g.tripId);
  if (!T) { toast('这份行程已经删掉了，可以在整理结果里重新排'); openRes(g); return; }
  openTripView(T);
}
function guideTitle(atts) {
  const txt = [S.ask.req, ...atts.map(a => a.text || '')].join(' ');
  const m = txt.match(/(西湖|老城|古镇|市集|美术馆|江边|灵隐|西溪|千岛湖|莫干山|乌镇|海边|灯塔|北岸)/);
  return m ? `${m[1]}攻略` : `我的攻略 · ${new Date().getMonth() + 1}/${new Date().getDate()}`;
}

/* ----- A-2 整理结果 ----- */
function openRes(g, grp) {
  S.gres = { id: g.id, grp: grp || 'recommended', more: false, moved: false, banner: null };
  drawRes(); show('s-gres'); $('s-gres').scrollTop = 0;
}
const curG = () => guideById(S.gres?.id);
const openQ = g => (g.res.questions || []).find(q => !(g.answers || []).some(a => a.question_id === q.id));
const qOf = (g, pid) => (g.res.questions || []).find(q => !pid || q.place_id === pid);
const ansOf = (g, q) => q && (g.answers || []).find(a => a.question_id === q.id);
const catOf = p => (p?.area || '').split(' · ')[1] || p?.name || '这个地点';
const factTxt = f => f.key === 'close_time' ? `按 ${f.value} 收摊安排` : f.value;
function tagsFor(p, g) {
  const out = [], q = qOf(g, p.id), ans = ansOf(g, q);
  if (grpOf(p) === 'suspected_ad' && (p.ad_signals || []).length) out.push({ k: 'ad', l: '疑似广告', t: p.ad_signals[0].quote || p.ad_signals[0].signal });
  if (q && !ans) out.push({ k: 'to_verify', l: '待核对', t: p._tag?.k === 'to_verify' ? p._tag.t : q.impact || q.headline });
  if (ans && ans.choice !== 'skip') { const o = q.options.find(x => x.value === ans.choice); out.push({ k: 'user_choice', l: '你选的', t: `按 ${o?.label || ans.choice}安排` }); }
  if (ans && ans.choice === 'skip') out.push({ k: 'to_verify', l: '待核对', t: '时间没定，先不排进路线' });
  if (p.location_status === 'unclear') out.push({ k: 'to_verify', l: '待核对', t: '地址不明，暂不排入路线' });
  if (p._tag && p._tag.k !== 'to_verify') out.push({ k: p._tag.k, l: LBL[p._tag.k] || '提醒', t: p._tag.t });
  (p.facts || []).forEach((f, i) => { if (f.label === 'ai_judgment') out.push({ k: 'ai_judgment', l: 'AI 判断', t: factTxt(f), fi: i }); else if (f.label === 'user_choice') out.push({ k: 'user_choice', l: '你选的', t: factTxt(f), fi: i }); });
  (p.reminders || []).slice().sort((a, b) => (a.label === 'needs_you' ? -1 : 0) - (b.label === 'needs_you' ? -1 : 0))
    .forEach(r => out.push(r.label === 'to_verify' ? { k: 'remind_v', l: '提醒', t: r.text } : { k: r.label || 'reminder', l: LBL[r.label] || '提醒', t: r.text }));
  return out.slice(0, 2);
}
// 返回 [说明 HTML, 右侧按钮 HTML]
function metaFor(p, g) {
  if (grpOf(p) === 'suspected_ad' && (p.ad_signals || []).length) return [esc(`${p.ad_signals[0].type === 'weak' ? '弱信号' : '强信号'} · ${p.ad_signals.map(s => s.signal).join('、')}`), ''];
  const q = qOf(g, p.id), ans = ansOf(g, q);
  if (q && !ans) return [esc(p.headline || q.headline), `<button class="pbtn" data-q="${q.id}">选时间</button>`];
  if (ans && ans.choice !== 'skip') return [esc(`两篇说法不同 · 你选了 ${ans.choice}`), `<button class="pbtn" data-q="${q.id}">改选</button>`];
  if (ans) return [esc('收摊时间有两种说法'), `<button class="pbtn" data-q="${q.id}">选时间</button>`];
  const fi = (p.facts || []).findIndex(f => f.key === 'close_time');
  if (fi > -1) { const f = p.facts[fi];
    return f.label === 'ai_judgment' ? [`<a class="mlink" data-ev="${p.id}:${fi}">${esc(f.basis || '查看依据')} · 查看${f.evidence.length > 1 ? '两篇' : ''}原文 ›</a>`, `<button class="pbtn" data-ev="${p.id}:${fi}">不对</button>`]
      : [esc(`两篇说法不同 · 你选了 ${f.value}`), `<button class="pbtn" data-ev="${p.id}:${fi}">改选</button>`]; }
  const bi = (p.facts || []).findIndex(f => f.key === 'branch' && f.label === 'user_choice');
  const n = p.mention_count || 1, cnt = `${n} 篇提到${p.recommend_count ? ` · ${p.recommend_count} 篇推荐` : ''}`;
  if (bi > -1) return [`<a class="mlink" data-ev="${p.id}:${bi}">${esc(cnt)} · 查看原文 ›</a>`, ''];
  return [esc(p.headline || cnt), ''];
}
function drawBanner() {
  const B = S.gres.banner, el = $('rBanner');
  el.hidden = !B; if (!B) return;
  el.className = 'rban' + (B.big ? ' big' : '');
  el.innerHTML = B.big
    ? `<i class="ph" style="background-image:url(${esc(B.img)})"></i><span><b>${esc(B.text)}</b><small>${esc(B.sub || '')}</small></span><button data-bact>${esc(B.btn)}</button>`
    : `<img src="assets/ic-check16-action.svg" width="16" height="16" alt=""><span>${esc(B.text)}</span><button data-bact>${esc(B.btn)}</button>`;
}
$('rBanner').addEventListener('click', e => { if (!e.target.closest('[data-bact]')) return; const B = S.gres.banner; B?.act?.(); });
function drawRes() {
  const g = curG(); if (!g) return;
  const R = S.gres, pl = (g.res.places || []), by = k => pl.filter(p => grpOf(p) === k);
  const q = qOf(g), ans = ansOf(g, q), qp = q && pl.find(p => p.id === q.place_id), cat = catOf(qp);
  const judged = pl.reduce((n, p) => n + (grpOf(p) === 'suspected_ad' ? 0 : (p.facts || []).filter(f => f.label === 'ai_judgment').length), 0);
  const hero = $('rHero'); hero.className = 'ghero rh' + (R.grp === 'optional' ? ' opt' : R.grp === 'suspected_ad' ? ' ad' : '');
  $('rgTitle').textContent = g.title;
  const nSrc = g.srcN || (g.atts || []).length;
  const closeF = pl.flatMap(p => p.facts || []).find(f => f.key === 'close_time');
  const st = q && !ans ? '1 处待核对' : ans ? (ans.choice === 'skip' ? `已跳过${cat}` : '已核对时间') : closeF?.label === 'user_choice' ? '已核对时间' : '已整理';
  $('rgSub').textContent = [nSrc && `${nSrc} 篇攻略`, `${pl.length} 个地点`, st].filter(Boolean).join(' · ');
  $('rJudge').hidden = !judged; $('rJudgeT').textContent = `${judged} 处判断`;
  document.querySelectorAll('#rTabs button').forEach(b => { b.setAttribute('aria-selected', b.dataset.g === R.grp); b.querySelector('em').textContent = by(b.dataset.g).length; });
  $('rAdNote').hidden = R.grp !== 'suspected_ad';
  drawBanner();
  $('rList').className = 'plist' + (R.grp === 'optional' ? ' opt' : '');
  const list = by(R.grp), lim = R.more ? list.length : Math.min(list.length, 3);
  const rows = list.slice(0, lim).map(p => {
    const tg = tagsFor(p, g), [meta, mbtn] = metaFor(p, g);
    let act = '';
    if (R.grp === 'recommended') act = `<button class="ib32" data-mv="${p.id}" data-to="optional" aria-label="移到可选"><img src="assets/ic-x16-dark.svg" width="16" height="16" alt=""></button>`;
    else if (R.grp === 'optional') act = p.location_status === 'unclear' ? `<button class="pbtn" data-loc="${p.id}">确认位置</button>` : `<button class="pbtn" data-mv="${p.id}" data-to="recommended"><img src="assets/ic-plus14-action.svg" width="14" height="14" alt="">加回来</button>`;
    else act = `<button class="pbtn w" data-mv="${p.id}" data-to="optional"><img src="assets/ic-undo14.svg" width="14" height="14" alt="">恢复</button>`;
    const tgh = tg.map(t => `<p class="tg"><span class="lb ${t.k}"${t.fi != null ? ` data-ev="${p.id}:${t.fi}"` : ''}>${t.k === 'ai_judgment' ? '<img src="assets/ic-ai12-action.svg" width="12" height="12" alt="">' : ''}${esc(t.l)}</span><span>${esc(t.t)}</span></p>`).join('');
    const mcls = mbtn ? 'mt b' : tg.length > 1 ? 'mt t2' : 'mt';
    return `<div class="prow2${R.grp === 'suspected_ad' ? ' ad' : ''}" id="pr-${p.id}" data-row="${p.id}">${phEl(p)}<div class="tx">
      <div class="top"><span><b>${esc(p.name)}</b><small>${esc(p.area || '')}</small></span>${act}</div>${tgh}
      <p class="${mcls}"><span>${meta}</span>${mbtn}</p></div></div><i class="sep"></i>`;
  }).join('');
  const rest = list.length - lim, nm = { recommended: '建议', optional: '可选', suspected_ad: '疑似广告' }[R.grp];
  $('rList').innerHTML = (rows || `<p class="pempty">${{ recommended: '建议去里没有地点了。去「可选」加回来几个再排路线。', optional: '可选里没有地点。', suspected_ad: '没发现疑似广告。' }[R.grp]}</p>`)
    + (rest > 0 ? `<button class="pmore" id="rMore">查看其余 ${rest} 个${nm}地点<img src="assets/ic-right15-action.svg" width="15" height="15" alt=""></button>` : '');
  const unclear = by('optional').find(p => p.location_status === 'unclear'), nRec = by('recommended').length, skipped = ans?.choice === 'skip';
  $('rRule').textContent = R.grp === 'optional' ? '可选里的地点不排进路线' : R.grp === 'suspected_ad' ? '疑似广告不排进路线 · 点「恢复」先放回可选'
    : qp && !ans && grpOf(qp) === 'recommended' ? (R.moved ? `先核对时间，或把${cat}放到可选` : `${cat}时间未定，排路线前会先问你一次`)
    : skipped ? `${cat}和位置不明的地点不进路线` : unclear ? `${unclear.name}位置不明，暂不加入路线` : `按建议去的 ${nRec} 个地点排路线`;
  $('rPlanT').textContent = skipped ? `按建议排 ${nRec} 站` : '按建议排路线';
  $('rPlan').disabled = !nRec;
}
$('rTabs').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; S.gres.grp = b.dataset.g; S.gres.more = false; drawRes(); });
let undoT = null, undoTick = null;
function moved(msg, undo) {
  const u = $('uToast'); clearTimeout(undoT); clearInterval(undoTick);
  let n = 5; $('uText').textContent = msg; $('uBtn').textContent = `撤销 · ${n} 秒`; u.hidden = false; u._undo = undo;
  undoTick = setInterval(() => { n--; $('uBtn').textContent = `撤销 · ${n} 秒`; if (n <= 0) { clearInterval(undoTick); u.hidden = true; } }, 1000);
}
$('uBtn').addEventListener('click', () => { const u = $('uToast'); clearInterval(undoTick); u.hidden = true; u._undo?.(); drawRes(); toast('已撤销'); });
$('rList').addEventListener('click', e => {
  const g = curG(); if (!g) return;
  if (e.target.closest('#rMore')) { S.gres.more = true; drawRes(); return; }
  const qb = e.target.closest('[data-q]'); if (qb) { openQSheet(g, false, true); return; }
  const ev = e.target.closest('[data-ev]'); if (ev) { const [pid, fi] = ev.dataset.ev.split(':'); openEv(g.res.places.find(x => x.id === pid), +fi); return; }
  const lb = e.target.closest('[data-loc]'); if (lb) { openIsl(g, g.res.places.find(p => p.id === lb.dataset.loc)); return; }
  const mv = e.target.closest('[data-mv]');
  if (!mv) { const row = e.target.closest('[data-row]'); if (!row || e.target.closest('button')) return;  // 卡片点开详情（规范 A-2：市集 → A-3，面包 → A-5）
    const p = g.res.places.find(x => x.id === row.dataset.row), q = qOf(g, p.id), fi = (p.facts || []).findIndex(f => f.evidence?.length);
    if (q) openQSheet(g, false, true); else if (fi > -1) openEv(p, fi); return; }
  const p = g.res.places.find(x => x.id === mv.dataset.mv), from = p.group, to = mv.dataset.to;
  p.group = to; p._user = true; S.gres.moved = true; saveGuides(); drawRes();
  const nm = { recommended: '建议去', optional: '可选' }[to];
  moved(`${p.name}已${from === 'suspected_ad' ? '恢复到' : '移到'}${nm}`, () => { p.group = from; saveGuides(); });
});
/* A-3b / A-5 判断依据：「N 处判断」直接打开分店那条（规范 A-2：判断提示 → A-5） */
$('rJudge').addEventListener('click', () => {
  const g = curG(), items = [];
  g.res.places.filter(p => grpOf(p) !== 'suspected_ad').forEach(p => (p.facts || []).forEach((f, i) => f.label === 'ai_judgment' && items.push({ p, i, f })));
  const it = items.find(x => x.f.key === 'branch') || items[0]; if (it) openEv(it.p, it.i);
});
let evAt = null;
const srcLine = (v, extra) => ['小红书', (v.date || '').slice(5), extra].filter(Boolean).join(' · ');
function openEv(p, fi) {
  const f = p.facts[fi]; evAt = { pid: p.id, fi }; const ai = f.label === 'ai_judgment';
  const sh = $('evSheet'); sh.className = 'sheet ev' + (f.key === 'branch' ? ' card' : ' list');
  if (f.key === 'branch') {
    const orig = f._orig || f.value, other = f.evidence.find(v => v.value !== f.value)?.value;
    $('evHead').innerHTML = `${phEl(p, 'ph evph')}<div><h2>${esc(p.name)} · ${esc(f.value)}</h2><p><span class="lb ${ai ? 'ai_judgment' : 'user_choice'}">${ai ? '<img src="assets/ic-ai12-action.svg" width="12" height="12" alt="">AI 判断 · 可改' : '你选的'}</span><span class="lb reminder">${esc(p.area || '')}</span></p></div>`;
    $('evReason').innerHTML = `<img src="assets/ic-ai16-blue.svg" width="16" height="16" alt=""><span>${esc(ai ? f.reason : `你改成了${f.value}，拾途已按${f.value}更新提醒。`)}</span>`;
    $('evH').innerHTML = `<b>攻略原图</b><small>${(p.mention_count || 1)} 篇提到 · ${p.recommend_count || 0} 篇推荐</small>`;
    $('evList').innerHTML = f.evidence.map(v => `<div class="evc"><i class="im" style="background-image:url(${esc(v.img)})"></i><small>${esc(srcLine(v))}</small><q>「${esc(v.quote)}」</q>${v.value === f.value ? `<em class="on"><img src="assets/ic-check13-action.svg" width="13" height="13" alt="">支持${esc(v.value)}</em>` : '<em>另一家</em>'}</div>`).join('');
    $('evNote').textContent = ai ? f.note : `${f.value}的取号方式攻略里没写，出发前再确认一下。`;
    $('evBtns').innerHTML = `<button class="wbtn" data-evalt="${esc(ai ? other : orig)}">${ai ? `不对，是${esc(other)}` : `改回${esc(orig)}`}</button><button class="bigbtn" data-close>知道了</button>`;
  } else {
    $('evHead').innerHTML = `<h2>${esc(f.title || `${p.name} · ${factTxt(f)}`)}</h2>`;
    $('evReason').innerHTML = `<span>${esc(f.reason || '')}</span>`;
    $('evH').innerHTML = '';
    $('evList').innerHTML = f.evidence.map(v => { const on = (v.value || f.value) === f.value;
      return `<div class="evr${on ? ' on' : ''}"><i class="im" style="background-image:url(${esc(v.img || placeImg(p).src)})"></i><span><b>「${esc(v.quote)}」</b><small>${esc(srcLine(v, v.applies))}</small></span>${on ? '<em class="on"><img src="assets/ic-check13-action.svg" width="13" height="13" alt="">已采用</em>' : v.value ? `<em data-evalt="${esc(v.value)}">改选</em>` : ''}</div>`; }).join('');
    $('evNote').textContent = f.note || '';
    $('evBtns').innerHTML = `<button class="bigbtn wide" data-close>${f.key === 'close_time' ? `保留 ${esc(f.value)}` : '知道了'}</button>`;
  }
  $('evNote').parentElement.hidden = !$('evNote').textContent;
  sheet('evSheet');
}
$('evSheet').addEventListener('click', e => {
  const b = e.target.closest('[data-evalt]'); if (!b || !evAt) return;
  const g = curG(), p = g.res.places.find(x => x.id === evAt.pid), f = p.facts[evAt.fi], val = b.dataset.evalt;
  const snap = structuredClone(p), restore = () => { Object.keys(p).forEach(k => delete p[k]); Object.assign(p, snap); S.gres.banner = null; saveGuides(); drawRes(); };
  const back2ai = val === f._orig;
  if (f.key === 'branch') {
    const was = f.value, alt = f.alt?.[val];
    if (!f._orig) f._orig = was;
    if (back2ai) { const o = f._origP; Object.assign(p, o); f.label = 'ai_judgment'; delete f._orig; delete f._origP; }
    else { f._origP = f._origP || { mention_count: p.mention_count, recommend_count: p.recommend_count, reminders: p.reminders }; f.label = 'user_choice';
      if (alt) Object.assign(p, { mention_count: alt.mention_count, recommend_count: alt.recommend_count, reminders: alt.reminders }); }
    f.value = val;
    S.gres.banner = back2ai ? null : { text: `已换成${val}，移除${was}${(snap.reminders || [])[0]?.text?.replace(/^从/, '') || '相关'}提醒`, btn: '撤销', act: restore };
  } else {
    if (!f._orig) f._orig = f.value;
    f.value = val; f.label = back2ai ? 'ai_judgment' : 'user_choice'; if (back2ai) delete f._orig;
    S.gres.banner = back2ai ? null : { text: `已选 ${val} 收摊，${val < '18:00' ? '排路线时会提前去' : '傍晚到也来得及'}`, btn: '撤销', act: restore };
  }
  saveGuides(); closeSheet(); drawRes(); $('s-gres').scrollTop = 0;
});
/* A-2g 确认位置 */
let locFor = null;
function openIsl(g, p) {
  locFor = p; $('islQ').textContent = `你说的是哪处${p.name}？`;
  const cs = p.location_candidates || [];
  $('islList').innerHTML = cs.length ? cs.map((c, i) => `<button class="lopt" data-li="${i}">${c.img && c.img.startsWith('collage:') ? `<i class="cg cg-${c.img.slice(8)}"></i>` : c.img === 'assets/hero-xihu.jpg' ? '<i class="boat"></i>' : `<i style="background:url(${esc(c.img || picFor(p.name))}) center/cover"></i>`}<span><b>${esc(c.name)}</b><small>${esc(c.note || '')}</small></span><em>选这里</em></button>`).join('')
    : '<p class="shdesc">攻略里没写清楚具体位置，先留在可选。</p>';
  sheet('islSheet');
}
$('islList').addEventListener('click', e => {
  const b = e.target.closest('[data-li]'); if (!b || !locFor) return; const p = locFor, c = p.location_candidates[+b.dataset.li];
  const old = { group: p.group, st: p.location_status, area: p.area };
  p.location_status = 'clear'; p.group = 'recommended'; p.area = c.name; p._user = true; saveGuides(); closeSheet(); drawRes();
  moved(`${p.name}按「${c.name}」加到建议去`, () => { p.group = old.group; p.location_status = old.st; p.area = old.area; saveGuides(); });
});
/* A-3 说法冲突：只问这一次（排路线前也会弹；已答过可以改选） */
let qThenPlan = false, qSel = null;
function openQSheet(g, thenPlan, again) {
  const q = again ? qOf(g) : openQ(g); if (!q) return false; qThenPlan = thenPlan;
  const p = g.res.places.find(x => x.id === q.place_id), a = ansOf(g, q); qSel = a && a.choice !== 'skip' ? a.choice : null;
  $('qQ').textContent = q.headline; $('qImpact').textContent = q.detail || q.impact || '';
  $('qOpts').innerHTML = q.options.map((o, i) => `<button class="qcard${qSel === o.value ? ' on' : ''}" data-qo="${i}"><i class="im" style="background-image:url(${esc(o.evidence?.img || placeImg(p).src)})"></i><small>${esc(srcLine(o.evidence || {}))}</small><q>「${esc(o.evidence?.quote || '')}」</q><i class="ln"></i><b>${esc(o.label || o.value)}</b><i class="rd"></i></button>`).join('');
  $('qSkip').textContent = q.skip?.text || `先跳过，${catOf(p)}放进可选`;
  sheet('qSheet'); return true;
}
function answerQ(choice) {
  const g = curG(), q = qOf(g); if (!q) return;
  const prevA = [...(g.answers || [])], p = g.res.places.find(x => x.id === q.place_id), prevGrp = p?.group;
  g.answers = [...prevA.filter(a => a.question_id !== q.id), { question_id: q.id, place_id: q.place_id, choice, label: 'user_choice' }];
  const undo = () => { g.answers = prevA; if (p) p.group = prevGrp; S.gres.banner = null; saveGuides(); drawRes(); };
  if (choice === 'skip') { if (p) { p.group = 'optional'; p._user = true; }
    const n = g.res.places.filter(x => grpOf(x) === 'recommended').length;
    S.gres.banner = { big: true, img: placeImg(p).src, text: `${p.name}已放入可选`, sub: `本次先排其余 ${n} 站，\n之后可在「可选」里核对时间。`, btn: '撤销', act: undo };
  } else { if (p && prevGrp === 'optional' && prevA.some(a => a.question_id === q.id && a.choice === 'skip')) p.group = 'recommended';
    const o = q.options.find(x => x.value === choice);
    S.gres.banner = { text: `已选 ${o?.label || choice}，${o?.after || '排路线时按这个来'}`, btn: '改选', act: () => openQSheet(g, false, true) }; }
  saveGuides(); closeSheet(); S.gres.grp = 'recommended'; drawRes(); $('s-gres').scrollTop = 0;
  if (qThenPlan) planGuide(g);
}
$('qOpts').addEventListener('click', e => { const b = e.target.closest('[data-qo]'); if (!b) return;
  document.querySelectorAll('#qOpts .qcard').forEach(x => x.classList.toggle('on', x === b));
  setTimeout(() => answerQ(qOf(curG()).options[+b.dataset.qo].value), 220); });
$('qSkip').addEventListener('click', () => answerQ('skip'));
/* 按建议排路线 / 路线 */
$('rPlan').addEventListener('click', () => { const g = curG(); if (!g) return; if (!openQSheet(g, true)) planGuide(g); });
$('rToRoute').addEventListener('click', () => { const g = curG(); if (g.tripId && S.trips.some(t => t.id === g.tripId)) openGuideTrip(g); else $('rPlan').click(); });
function guidePlanned(id) {
  const g = guideById(id); if (!g || !S.trip) return;
  S.trip.guideId = id; g.tripId = S.trip.id; g.status = 'planned'; saveGuides();
  S.trips = [{ ...S.trip, savedAt: Date.now() }, ...S.trips.filter(x => x.id !== S.trip.id)].slice(0, 50); store.set('trips', S.trips);
}
function planGuide(g) {
  const rec = g.res.places.filter(p => grpOf(p) === 'recommended');
  if (!rec.length) { toast('建议去里没有地点，先加回来几个'); return; }
  S.answers = [...(g.answers || [])];
  const ask = { req: `按整理好的「${g.title}」排路线：只排建议去的 ${rec.length} 个地点（${rec.map(p => p.name).join('、')}），周末两天，节奏适中。`,
    atts: g.atts || [], cond: { pace: '适中' }, ret: null, retPlace: null, guideId: g.id };
  generate({ ask });
}
/* ================= 814：H-2 行程 Tab + B-1 全程总览 / B-1b 改天数 / B-1c / B-1d / B-5b 当天 ================= */
const qs = new URLSearchParams(location.search);
if (qs.get('trips') === 'empty') S.trips = [];
S.past = qs.get('trips') === 'empty' ? [] : [...store.get('pastMine', []), ...(store.get('pastOff', false) ? [] : [structuredClone(D.PAST)])];
S.hTab = 'all'; S.plan = { tab: 0, banner: null };
// 旧缓存里的示例行程换成 05 版数据
S.trips.forEach(t => { if ((t.id === 't-oldnorth' || t.json._judg) && t.json._v !== 820) t.json = structuredClone(D.OLDNORTH_TRIP); });
const WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const mmdd = d => d ? d.slice(5).replace('-', '/') : '';
const isoOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoOf(d); };
const wdOf = iso => WD[new Date(iso + 'T12:00:00').getDay()];
const CN = ['零', '一', '两', '三', '四', '五', '六', '七'];
const startOf = T => T.json._start || T.json.trip?.days?.[0]?.date || '2026-12-26';
const tDays = T => viewDays(T.json, recById(T.recId));
const nStops = days => days.reduce((a, d) => a + d.stops.length, 0);
function rangeTxt(days) {
  const a = days[0]?.date, b = days[days.length - 1]?.date; if (!a) return '';
  if (days.length === 1) return `${mmdd(a)} ${days[0].weekday || wdOf(a)}`;
  return a.slice(5, 7) === b.slice(5, 7) ? `${mmdd(a)}–${b.slice(8)}` : `${mmdd(a)}–${mmdd(b)}`;
}
const imgTag = (src, cls = '') => `<img${cls ? ` class="${cls}"` : ''} src="${esc(src)}" alt="">`;
function tripCover(T) { const ds = tDays(T); return T.json._cover || ds[0]?.cover || recById(T.recId)?.img || ds[0]?.stops[0]?.img || 'assets/p-laocheng.jpg'; }
function saveTrip(T) {
  if (T.past) return;
  const { _raw, ...json } = T.json;  // 原始回答很长，只留在 lastRaw
  S.trips = [{ ...T, json, savedAt: Date.now() }, ...S.trips.filter(x => x.id !== T.id)].slice(0, 50); store.set('trips', S.trips);
}

/* ----- H-2 ----- */
function drawTrips() {
  const plan = S.trips, past = S.past, all = [...plan, ...past];
  $('hChips').hidden = !all.length;
  $('hChips').innerHTML = [['all', '全部', all.length], ['plan', '已排好', plan.length], ['past', '去过的', past.length]]
    .map(([k, l, n]) => `<button data-ht="${k}" aria-pressed="${S.hTab === k}">${l} · ${n}</button>`).join('');
  if (!all.length) {
    $('tripList').innerHTML = `<div class="h2empty"><div class="h2ill"><span class="pc"><img src="assets/p-quyuan.jpg" alt=""></span><span class="wish">“周末想去西湖边走走”</span>
      <span class="ok"><i><img src="assets/ic-check18-white.svg" width="18" height="18" alt=""></i><b>排好了 · 1 天 4 站</b><small>约 10 秒</small></span></div>
      <h2>还没有行程</h2><p>说一句想去哪，或交出攻略，拾途来排</p><button class="bigbtn" id="hAsk"><img src="assets/ic-ai18-white4.svg" width="18" height="18" alt="">交给拾途</button></div>`;
    return;
  }
  const list = S.hTab === 'plan' ? plan : S.hTab === 'past' ? past : all;
  let h = list.map(T => {
    const ds = tDays(T), ims = [...new Set(ds.flatMap(d => d.stops.map(s => s.img)))], lim = T.past ? 3 : 4, n = nStops(ds);
    const more = T.past ? 0 : Math.max(0, n - lim);
    const left = Math.round((new Date(startOf(T) + 'T12:00:00') - new Date(isoOf(new Date()) + 'T12:00:00')) / 864e5);
    const st = T.past ? `<span class="st light"><img src="assets/ic-check14-dark.svg" width="14" height="14" alt="">去过 · ${esc(rangeTxt(ds))}</span>`
      : `<span class="st"><img src="assets/ic-clock14-white.svg" width="14" height="14" alt="">已排好${left > 0 ? ` · 还有 ${left} 天` : left === 0 ? ' · 今天出发' : ''}</span>`;
    const meta = T.past ? `${ds.length} 天 · ${n} 个地点 · 自动调整 ${T.adjusted || 0} 次`
      : ds.length <= 2 && ds.length > 1 ? `${rangeTxt(ds)} · ${ds.map((d, i) => `D${i + 1} ${d.weekday} ${d.stops.length} 站`).join(' · ')}` : `${rangeTxt(ds)} · ${ds.length > 1 ? `${ds.length} 天 ` : ''}${n} 站`;
    return `<button class="tcard" data-trip="${esc(T.id)}"><span class="cv">${imgTag(tripCover(T))}${st}
      <span class="avs">${ims.slice(0, lim).map(s => imgTag(s)).join('')}${more ? `<span>+${more}</span>` : ''}</span></span>
      <b>${esc(T.title)}</b><small>${esc(meta)}</small><span class="go"><img src="assets/ic-right18-white.svg" width="18" height="18" alt=""></span></button><i class="tsep"></i>`;
  }).join('');
  if (!list.length) h = `<p class="h2none">${S.hTab === 'past' ? '还没有去过的行程。走完一趟会放到这里。' : '没有排好的行程。点中间的按钮交给拾途。'}</p>`;
  if (S.hTab === 'plan') {
    const todos = plan.flatMap(T => tDays(T).flatMap(d => d.stops.filter(s => s.tip?.k === 'needs_you').map(s => ({ T, s }))));
    if (todos.length) h += `<button class="todo" data-todo="${esc(todos[0].T.id)}">${imgTag(todos[0].s.img)}<span><b>出发前还有 ${todos.length} 件事要你做</b><small>${esc(todos[0].s.name)}要${esc(todos[0].s.tip.t)}</small></span><img src="assets/ic-right18-action.svg" width="18" height="18" alt=""></button>`;
  }
  $('tripList').innerHTML = h.replace(/<i class="tsep"><\/i>(?![\s\S]*<i class="tsep">)/, '');
}
$('hChips').addEventListener('click', e => { const b = e.target.closest('[data-ht]'); if (!b) return; S.hTab = b.dataset.ht; drawTrips(); $('s-mytrips').scrollTop = 0; });
$('hCal').addEventListener('click', () => toast('日历视图稍后做，先按状态筛选'));
$('tripList').addEventListener('click', e => {
  if (e.target.closest('#hAsk')) { openAsk(); return; }
  const td = e.target.closest('[data-todo]'); if (td) { openPre(S.trips.find(t => t.id === td.dataset.todo)); return; }
  const b = e.target.closest('[data-trip]'); if (!b) return;
  const T = [...S.trips, ...S.past].find(t => t.id === b.dataset.trip);
  if (T.past) openReview(T); else openTripView(T);
});

/* ----- 打开行程：多天走 B-1，单天沿用 B-2w ----- */
function openTripView(T, replace) {
  S.trip = structuredClone(T); S.hist = [];
  const multi = tDays(S.trip).length > 1 || S.trip.json._judg;
  if (!multi) { drawTrip(); show('s-trip', replace); $('s-trip').scrollTop = 0; return; }
  S.trip.json._suggest ??= tDays(S.trip).length;
  S.plan = { tab: 0, banner: null };
  drawPlan(); stack = ['s-home', 's-mytrips', 's-plan']; render('s-plan'); $('s-plan').scrollTop = 0;
}
const guideOfTrip = T => S.guides.find(g => g.id === T.guideId || g.tripId === T.id);

/* ----- B-1 / B-1c / B-5b ----- */
function drawPlan() {
  const T = S.trip; if (!T) return;
  const ds = tDays(T), n = ds.length, sug = T.json._suggest || n, P = S.plan;
  if (P.tab > n) P.tab = 0;
  const places = nStops(ds), areas = new Set(ds.map(d => (d.area || '').split(' · ')[0]).filter(Boolean)).size || n;
  $('pTitle').textContent = T.past ? T.title : n === sug ? `建议 ${n} 天` : `${n} 天 · 已重排`;
  $('pSub').textContent = `${places} 个地点，分在${CN[areas] || areas}个片区 · ${mmdd(ds[0]?.date)} 起`;
  const judg = judgOf(T);
  $('pJudge').hidden = !judg.length; $('pJudgeT').textContent = `${judg.length} 处 AI 判断`;
  $('pJudge2').textContent = judg.length ? `${judg.length} 处${P.diff ? '按 AI 判断安排' : ' AI 判断'} · 查看 ›` : `${n} 天 ${places} 站`;
  const kept = T.json._mk === 'kept' && P.tab && /已撤销调序/.test(tDays(T)[P.tab - 1]?.line || '');
  $('pGo').innerHTML = kept ? '<img src="assets/ic-ai18-white4.svg" width="18" height="18" alt="">调整市集' : '<img src="assets/ic-flag18-white.svg" width="18" height="18" alt="">就这样走';
  $('pGo').dataset.mk = kept ? '1' : '';
  $('pDiff').hidden = !P.diff;
  if (P.diff) $('pDiff').innerHTML = `<span class="said">${esc(P.diff.said)}</span><div class="card"><div class="hd"><img src="assets/ic-ai20-b4.svg" width="20" height="20" alt=""><b>${esc(P.diff.head)}</b><button id="pDiffUndo"><img src="assets/ic-undo14.svg" width="14" height="14" alt="">撤销</button></div>`
    + P.diff.rows.map(r => `<p class="row"><span>${esc(r.l)}</span><span>${r.from ? `${esc(r.from)}<img src="assets/ic-right14-sec.svg" width="14" height="14" alt="">` : ''}<em>${esc(r.to)}</em></span></p>`).join('') + '</div>';
  $('pDays').hidden = !!T.past;
  $('pDays').innerHTML = [1, 2, 3].map(k => `<button data-dn="${k}" aria-pressed="${n === k}">${k} 天</button>`).join('')
    + `<button class="cu" data-dn="c" aria-pressed="${n > 3}"><img src="assets/ic-cal16.svg" width="16" height="16" alt="">${n > 3 ? `${n} 天` : '自定义'}</button>`;
  $('pBan').hidden = !P.banner;
  if (P.banner) $('pBan').innerHTML = `<img src="assets/ic-check16-action.svg" width="16" height="16" alt=""><span>${esc(P.banner.text)}</span><button id="pBanUndo">撤销</button>`;
  $('pTabs').innerHTML = `<button data-pt="0" aria-selected="${P.tab === 0}">全程</button>` + ds.map((d, i) => `<button data-pt="${i + 1}" aria-selected="${P.tab === i + 1}">D${i + 1}${n <= 2 ? ` ${esc(d.weekday)}` : ''}</button>`).join('');
  $('pAll').hidden = P.tab !== 0; $('pDay').hidden = P.tab === 0;
  $('pHead').hidden = !!P.tab; $('pDays').hidden = !!P.tab || !!T.past; if (P.tab) $('pBan').hidden = true;  // 当天页（B-5b）只留分天切换
  $('pAll').className = n > 2 ? 'c3' : '';
  if (P.tab === 0) {
    $('pAll').innerHTML = ds.map((d, i) => {
      const st = d.stops, a = st[0]?.arrive, b = st[st.length - 1]?.leave;
      const tail = d.walk ? `步行 ${d.walk} km` : d.sub2 || (st.length === 1 ? st[0].name : '');
      const sub = [`${st.length} 站`, tail ? `${a}–${b}` : `${a} 出发`, tail || `${b} 结束`].join(' · ');
      return `<button class="dcard" data-pt="${i + 1}">${imgTag(d.cover || st[0]?.img || tripCover(T), 'cv')}<span class="tx"><b>D${i + 1} ${esc(d.weekday)}${d.area ? ` · ${esc(d.area)}` : ''}</b><small>${esc(sub)}</small>
        <span class="th">${st.slice(0, 4).map(s => imgTag(s.img)).join('')}</span></span><span class="gt"><img src="assets/ic-right16-action.svg" width="16" height="16" alt=""></span></button>`;
    }).join('<i class="dsep"></i>') + (T.json.unplaced || []).filter(u => u._stop).map(u => `<div class="note"><b>没排进去：${esc(u.name)}</b>${esc(u.reason)}。加一天就能放回来。</div>`).join('');
  } else drawPlanDay(ds[P.tab - 1], P.tab);
  const A = T.json._auto, showAuto = A && !P.banner && P.tab === 0;
  $('pAuto').hidden = !showAuto;
  if (showAuto) $('pAuto').innerHTML = `<img src="assets/ic-ai18-coral.svg" width="18" height="18" alt=""><span>${esc(T.json._autoUndone ? A.undone : A.text)}</span><button id="pAutoBtn">${T.json._autoUndone ? esc(A.redo) : '撤销'}</button>`;
}
/* ----- 06（817）当天路线 B-2 / B-5 / B-3 / B-3b / B-4 / B-7b ----- */
function drawPlanDay(d, k) {
  const P = S.plan, st = d.stops, a = st[0]?.arrive, b = st[st.length - 1]?.leave;
  const ban = P.dayBan && P.dayBan.day === k;
  $('pDBan').hidden = !ban;
  if (ban) $('pDBan').innerHTML = `<div class="h"><img src="assets/ic-ai14-action.svg" width="14" height="14" alt=""><b>AI 判断 · 已调整</b><button id="pDBanUndo">撤销</button></div><p>${esc(P.dayBan.text)}</p>`;
  drawPlanMap(st, d.map);
  $('pTrow').hidden = !!ban;  // B-3：横幅代替当天概要
  $('pLine').textContent = d.line || [`D${k} ${d.weekday}`.trim(), st.length ? `${st.length} 站` : '这天还没有站点', d.lineTail || (a && b ? `${a}–${b}` : '')].filter(Boolean).join(' · ');
  const walkMin = st.reduce((x, s) => x + (s.leg && (s.leg.mode || 'walk') === 'walk' ? +s.leg.minutes || 0 : 0), 0);
  const km = d.noWalk ? 0 : d.walk || (walkMin * 0.075).toFixed(1);
  $('pWalkWrap').hidden = !+km; $('pWalk').textContent = `步行 ${km} km`;
  $('pList').className = 'dtl' + (st.length <= 3 ? ' big' : '');
  $('pList').innerHTML = st.map((s, i) => `<div class="dr${s.hl ? ' hl' : ''}${s.warn ? ' wn' : ''}" data-si="${i}" role="button" tabindex="0">
    <span class="tm">${s.was ? `<b>${esc(s.arrive)}</b><s>${esc(s.was)}</s>` : esc(s.arrive)}</span><span class="no">${i + 1}</span>
    <img class="ph" src="${esc(s.img)}" alt="">
    <div class="tx"><b>${esc(s.name)}</b><small>${esc(s.sub)}</small>${s.tip && (s.tip.t || s.tip.l) ? `<p class="dtip"><i class="${esc(s.tip.k)}">${esc(s.tip.l)}</i>${esc(s.tip.t || '')}</p>` : ''}</div></div>`).join('');
  const del = P.delBar && P.delBar.day === k;
  $('pDel').hidden = !del;
  if (del) $('pDel').innerHTML = `<img src="assets/ic-trash18.svg" width="18" height="18" alt=""><span>${esc(P.delBar.text)}</span><button id="pDelUndo">撤销</button>`;
  $('pCard').hidden = !d.card;
  if (d.card) $('pCard').innerHTML = `<b><img src="assets/ic-ai18-blue.svg" width="18" height="18" alt="">${esc(d.card.t)}</b><p>${esc(d.card.d)}</p>`;
}
// 稿子里画好的地图：站点名和顺序都对上才用，其他情况画示意路线
const PMAPS = {
  d1: { h: 116, names: ['晨光面包', '城市美术馆', '江边公园', '河畔市集'], lab: [[21, 13], [100, 79], [197, 13], [284, 76]], pin: [[39.5, 38.5], [124.5, 52.5], [215.5, 38.5], [302.5, 49.5]] },
  d1s: { h: 86, s: true, names: ['晨光面包', '城市美术馆', '河畔市集', '江边公园'], lab: [[22, 8], [102, 57], [285, 54], [176, 51]], pin: [[40.5, 30.5], [125.5, 35.5], [303.5, 32.5], [216.5, 28.5]] },
  d1x: { h: 120, names: ['晨光面包', '江边公园', '河畔市集'], lab: [[21, 13], [197, 14], [284, 76]], pin: [[39.5, 38.5], [215.5, 39.5], [302.5, 49.5]] },
  d2: { h: 150, names: ['北岸植物园', '岛屿书店', '灯塔咖啡'], lab: [[28, 20], [146, 89], [271, 22]], pin: [[52.5, 45.5], [164.5, 62.5], [289.5, 47.5]] },
  riverside: { h: 150, names: ['江边公园'], lab: [[163, 28]], pin: [[181.5, 53.5]] }
};
function drawPlanMap(st, key) {
  const names = st.map(s => s.name).join('|');
  const id = Object.keys(PMAPS).find(k => PMAPS[k].names.join('|') === names), M = PMAPS[id];
  const map = $('pMap'); map.style.aspectRatio = `362/${M ? M.h : 150}`;
  map.querySelector('.mb').src = M ? `assets/map-${id}-base.svg` : 'assets/map-base.svg';
  $('pRouteImg').hidden = !M; if (M) $('pRouteImg').src = `assets/map-${id}-route.svg`;
  const svg = $('pRouteSvg'), n = st.length; svg.innerHTML = '';
  if (M) {
    const r = M.s ? 8.5 : 9.5, c = M.s ? ' s' : '';
    $('pPins').innerHTML = st.map((s, i) => `<span class="mlab${c}" style="left:${M.lab[i][0] / 3.62}%;top:${M.lab[i][1] / M.h * 100}%">${esc(s.name)}</span><span class="mpin${c}" style="left:${(M.pin[i][0] + r) / 3.62}%;top:${(M.pin[i][1] + r) / M.h * 100}%">${i + 1}</span>`).join('');
    return;
  }
  const pts = st.map((_, i) => [n === 1 ? 181 : 45 + i * (267 / (n - 1)), i % 2 ? 92 : 62]);
  if (n > 1) { let p = `M${pts[0][0]},${pts[0][1]}`; for (let i = 1; i < n; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], m = (x0 + x1) / 2; p += ` C${m},${y0} ${m},${y1} ${x1},${y1}`; }
    svg.innerHTML = `<path d="${p}" fill="none" stroke="#2F6BFF" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`; }
  $('pPins').innerHTML = st.map((s, i) => { const [x, y] = pts[i], ly = y < 70 ? y - 40 : y + 14;
    return `<span class="mlab" style="left:${Math.max(4, x - 26) / 3.62}%;top:${ly / 1.5}%">${esc(s.name.length > 6 ? s.name.slice(0, 6) + '…' : s.name)}</span><span class="mpin" style="left:${x / 3.62}%;top:${y / 1.5}%">${i + 1}</span>`; }).join('');
}
$('pTabs').addEventListener('click', e => { const b = e.target.closest('[data-pt]'); if (!b) return; S.plan.tab = +b.dataset.pt; S.plan.delBar = null; drawPlan(); $('s-plan').scrollTop = 0; });
$('pAll').addEventListener('click', e => { const b = e.target.closest('[data-pt]'); if (!b) return; S.plan.tab = +b.dataset.pt; drawPlan(); $('s-plan').scrollTop = 0; });
// 规范：B-1 / B-1c 返回行程 Tab；当天页返回 B-1
$('pBack').addEventListener('click', () => { if (S.plan.tab) { S.plan.tab = 0; drawPlan(); return; } stack = ['s-home', 's-mytrips']; render('s-mytrips'); });
$('pToOrg').addEventListener('click', () => { const g = guideOfTrip(S.trip); if (g?.res) openRes(g); else toast('这份行程不是从攻略排的，没有整理结果'); });
$('pGo').addEventListener('click', () => { if ($('pGo').dataset.mk) { adjustMarket(S.plan.tab); return; } if (S.trip.past) { toast('这趟已经走完了，回顾页稍后做'); return; } saveTrip(S.trip); toast('已存到「行程」，出发当天 8:00 提醒你'); openPre(S.trip); });
$('s-plan').addEventListener('click', e => {
  if (e.target.closest('#pBanUndo')) { const B = S.plan.banner; S.trip.json = B.prev; S.plan.banner = null; saveTrip(S.trip); drawPlan(); toast(`已撤销，回到 ${tDays(S.trip).length} 天`); return; }
  if (e.target.closest('#pAutoBtn')) { autoToggle(); return; }
});
function autoToggle() {
  const T = S.trip, undone = !T.json._autoUndone, keep = { _suggest: T.json._suggest };
  T.json = Object.assign(structuredClone(undone ? D.OLDNORTH_SUN : D.OLDNORTH_TRIP), keep, { _autoUndone: undone });
  saveTrip(T); drawPlan(); toast(undone ? '已撤销：美术馆回到周日' : '美术馆改回周六');
}

/* ----- B-1d 判断列表 ----- */
function judgOf(T) {
  if (T.json._judg) { const all = tDays(T).flatMap(d => d.stops.map(s => s.name)).join('|');
    return T.json._judg.filter(j => !(j.key === 'close_time' && T.json._mk === 'kept') && !(j.key === 'museum' && !/美术馆/.test(all)) && !(j.key === 'branch' && !/晨光面包/.test(all)) && !(j.key === 'close_time' && !/河畔市集/.test(all))); }
  return tDays(T).flatMap(d => d.stops.filter(s => s.tip?.k === 'ai_judgment').map(s => ({ img: s.img, t: s.name, d: s.tip.t, btn: '看依据' })));
}
function openPJ() {
  const J = judgOf(S.trip); if (!J.length) return;
  $('pjQ').textContent = `行程里的 ${J.length} 处判断`;
  $('pjList').innerHTML = J.map((j, i) => `<button class="pjit" data-pj="${i}">${imgTag(j.img)}<span><b>${esc(j.t)}</b><small>${esc(j.d)}</small></span><em>${esc(j.btn)}</em></button>`).join('');
  sheet('pjSheet');
}
$('pJudge').addEventListener('click', openPJ);
$('pJudge2').addEventListener('click', () => { if (judgOf(S.trip).length) openPJ(); });
$('pjList').addEventListener('click', e => {
  const b = e.target.closest('[data-pj]'); if (!b) return; const j = judgOf(S.trip)[+b.dataset.pj], g = guideOfTrip(S.trip);
  closeSheet();
  if (j.key === 'museum') { const i = tDays(S.trip).findIndex(d => d.stops.some(s => /美术馆/.test(s.name))); if (i > -1) { S.plan.tab = i + 1; drawPlan(); } toast('城市美术馆周日闭馆，排在周六，记得提前 1 天预约', 3400); return; }
  if (!g?.res || !j.place) { toast(j.d, 3000); return; }
  openRes(g); const p = g.res.places.find(x => x.id === j.place); if (!p) return;
  setTimeout(() => {
    const fi = (p.facts || []).findIndex(f => f.key === j.key);
    if (fi > -1) openEv(p, fi); else if (qOf(g, p.id)) openQSheet(g, false, true);
  }, 260);
});

/* ----- B-1b 改天数 → B-1c ----- */
let dPick = 3;
function drawDSheet() {
  const T = S.trip, ds = tDays(T), sug = T.json._suggest || ds.length, start = ds[0]?.date || '2026-12-26', end = addDays(start, dPick - 1);
  $('dN').textContent = `${dPick} 天`;
  $('dDate').textContent = dPick === 1 ? `${mmdd(start)} · ${wdOf(start)}` : `${mmdd(start)}–${start.slice(5, 7) === end.slice(5, 7) ? end.slice(8) : mmdd(end)} · ${wdOf(start)}到${wdOf(end)}`;
  $('dSugT').textContent = `拾途建议 ${sug} 天`; $('dSugD').textContent = `${nStops(ds)} 个地点，${sug} 天最松快`;
  $('dNote').textContent = dPick < ds.length ? '天数变少，放不下的地点会移到可选，可以撤销。' : '改完拾途重新分天，只列出变化，可以撤销。';
  $('dGoT').textContent = dPick === ds.length ? '天数没变' : `按 ${dPick} 天重排`; $('dGo').disabled = dPick === ds.length;
  $('dMinus').disabled = dPick <= 1; $('dPlus').disabled = dPick >= 7;
}
$('pDays').addEventListener('click', e => { const b = e.target.closest('[data-dn]'); if (!b) return; const n = tDays(S.trip).length;
  dPick = b.dataset.dn === 'c' ? Math.min(7, Math.max(4, n + 1)) : +b.dataset.dn; if (dPick === n) dPick = Math.min(7, n + 1); drawDSheet(); sheet('dSheet'); });
$('dMinus').addEventListener('click', () => { dPick = Math.max(1, dPick - 1); drawDSheet(); });
$('dPlus').addEventListener('click', () => { dPick = Math.min(7, dPick + 1); drawDSheet(); });
$('dGo').addEventListener('click', () => { closeSheet(); rearrange(dPick); });
async function rearrange(n) {
  const T = S.trip, prev = structuredClone(T.json), ds = tDays(T), sug = T.json._suggest || ds.length;
  if (T.json._local) {  // 示例行程：本地重排，2 / 3 天用稿子里的版本
    let j;
    if (T.json._judg && n === 3) j = structuredClone(D.OLDNORTH_3);
    else if (T.json._judg && n === 2) j = structuredClone(D.OLDNORTH_TRIP);
    else { const o = SHITU_LOGIC.splitDays(T.json, n); j = o.json;
      const got = j.trip.days.length, g = o.gone;
      j._banner = (got < n ? `地点只够排 ${got} 天` : `已按 ${n} 天重排`) + (g.length ? `，${g.map(x => x.name).join('、')}放不下，移到可选` : `，每天 ${j.trip.days.map(d => d.stops.length).join(' / ')} 站`); }
    j._suggest = sug; T.json = j;
    S.plan = { tab: 0, banner: { text: j._banner || `已按 ${n} 天重排，每天 ${tDays(T).map(d => d.stops.length).join(' / ')} 站`, prev } };
    saveTrip(T); drawPlan(); $('s-plan').scrollTop = 0; return;
  }
  const end = addDays(ds[0]?.date || '2026-12-26', n - 1);
  const j = await edit(`把行程改成 ${n} 天（${mmdd(ds[0]?.date)}–${mmdd(end)}），重新分天。天数变少时放不下的地点放进 unplaced；只在 diff 里列出变化。`);
  if (j && !j.rejected) { T.json._suggest = sug; S.plan = { tab: 0, banner: { text: (j.diff?.[0]?.text) || j.summary || `已按 ${n} 天重排`, prev } }; saveTrip(T); drawPlan(); }
}
$('pBusyStop').addEventListener('click', () => editCtl?.abort());

/* ----- 06（817）调整：B-3 市集冲突 / B-6 一句话 / B-4 跨天 / B-6b 改不了 / B-7 站点详情 ----- */
const tmin = t => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
const tstr = n => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
const isDemo = () => !!(S.trip?.json._local && S.trip.json._judg);
const rawDay = k => S.trip.json.trip.days[k - 1];
const findStop = (d, re) => d.stops.find(s => re.test(s.name));
const clearMarks = j => j.trip.days.forEach(d => d.stops.forEach(s => { delete s._was; delete s._hl; }));
function planBusy(text, ms = 800) { $('pBusyText').textContent = text; $('pBusy').hidden = false; return new Promise(r => setTimeout(() => { $('pBusy').hidden = true; r(); }, ms)); }
function commitPlan(P) { saveTrip(S.trip); S.plan = { tab: S.plan.tab, ...P }; drawPlan(); }

// B-3：市集提前到 16:30。调整记在行程里（_mk、_mkPrev），行程页和通知用的是同一条，撤销也是同一个
const mkSig = j => { const d = j.trip.days.find(x => x.stops.some(s => /河畔市集/.test(s.name))); return d ? d.date + d.stops.map(s => s.name + s.arrive + s.leave).join() : ''; };
const mkDay = j => j.trip.days.findIndex(d => d.stops.some(s => /河畔市集/.test(s.name)) && d.stops.some(s => /江边公园/.test(s.name))) + 1;
function mkApply(T) {
  const k = mkDay(T.json); if (!k) return 0;
  const prev = structuredClone(T.json), d = T.json.trip.days[k - 1], m = findStop(d, /河畔市集/), p = findStop(d, /江边公园/); delete prev._mkPrev;
  clearMarks(T.json); delete d._line; delete d._lineTail; [m, p].forEach(x => { delete x._warn; delete x._tip0; delete x._hours; });
  Object.assign(m, { arrive: '16:30', leave: '17:00', stay_min: 30, _was: '17:30', _hl: true, _sub: '停 30 分 · 17:00 收摊', _tip: { k: 'ai_judgment', l: 'AI 判断', t: '比原计划早 1 小时' } });
  Object.assign(p, { arrive: '17:20', leave: '18:05', stay_min: 45, _was: '16:25', _hl: true, _sub: '停 45 分 · 18:05 结束' });
  d.stops = [...d.stops.filter(s => s !== m && s !== p), m, p]; m.next_leg = { mode: 'walk', minutes: 20 }; delete p.next_leg;
  Object.assign(T.json, { _mk: 'adj', _mkPrev: prev }); T.json._mkSig = mkSig(T.json);
  return k;
}
function adjustMarket() {
  const T = S.trip, k = mkApply(T); if (!k) return;
  commitPlan({ tab: k, dayBan: { day: k, text: '市集提前至 16:30，14:00 的美术馆预约不变。' } });
  $('s-plan').scrollTop = 0; toast('市集今天 17:00 收摊，拾途已把它提前');
}
// B-3b：撤销调序，保留冲突，市集按 17:00 收摊标出来
function mkUndo(T) {
  if (T.json._mk !== 'adj' || !T.json._mkPrev) return 0;
  T.json = T.json._mkPrev; const k = mkDay(T.json), d = T.json.trip.days[k - 1], m = findStop(d, /河畔市集/);
  Object.assign(m, { _warn: true, _sub: '原顺序已恢复，可能赶不上', _tip: { k: 'to_verify', l: '赶不上', t: '17:00 收摊 · 晚到 30 分' } }); delete m._hl; delete m._was; delete m._hours;
  d._line = '已撤销调序 · 市集今天 17:00 收摊'; T.json._mk = 'kept';
  return k;
}
function undoMarket() {
  // 调整之后又改过别的，整份退回会丢掉后来的修改，所以不退
  if (S.trip.json._mkSig !== mkSig(S.trip.json)) { toast('后来又改过这一天，不能只撤销这一步'); return; }
  const k = mkUndo(S.trip); if (!k) return; commitPlan({ tab: k }); toast('已恢复，市集可能赶不上收摊');
}

// B-7：站点详情
let stAt = null;
function openStop(k, i) {
  const T = S.trip, d = tDays(T)[k - 1], s = d.stops[i], raw = T.json.trip.days[k - 1].stops[i], I = s.info;
  stAt = { k, i };
  $('stImg').src = s.img; $('stName').textContent = s.name;
  $('stSub').textContent = [s.area || (d.area || '').split(' · ')[0], I?.kind, `D${k} 第 ${i + 1} 站`].filter(Boolean).join(' · ');
  $('stChip').hidden = !I?.chip; if (I?.chip) $('stChip').querySelector('span').textContent = I.chip;
  $('stInfo').hidden = !I;
  if (I) $('stInfo').innerHTML = `<div><small>开放</small><b>${esc(I.open)}</b></div><div><small>闭馆</small><b class="bl">${esc(I.closed)}</b></div><div><small>票价</small><b>${esc(I.price)}</b></div>`;
  $('stNote').hidden = !I?.note; if (I?.note) $('stNote').querySelector('span').textContent = I.note;
  $('stBook').hidden = !(s.tip?.k === 'needs_you' || I?.chip);
  stAt.base = structuredClone(T.json.trip.days[k - 1]); $('stWarn').hidden = true;
  drawStay(raw);
  const days = tDays(T).length, other = k === 1 ? 2 : 1;
  $('stMove').hidden = days < 2;
  $('stMove').disabled = !!I?.noMove; $('stMove').textContent = I?.noMove || `挪到 D${other}`;
  sheet('stSheet');
}
function drawStay(raw) { $('stStay').textContent = `${raw.stay_min || 60} 分钟`; $('stMinus').disabled = (raw.stay_min || 60) <= 15; $('stPlus').disabled = (raw.stay_min || 60) >= 240; }
// 停留 ± 15 分：按打开时的样子重算这一天，赶不上收摊或预约当场说
function changeStay(delta) {
  const { k, i, base } = stAt, cur = rawDay(k).stops[i].stay_min || 60, v = Math.max(15, Math.min(240, cur + delta));
  if (v === cur) return;
  const R = SHITU_LOGIC.restay(base, i, v); S.trip.json.trip.days[k - 1] = R.day;
  saveTrip(S.trip); drawPlan(); drawStay(R.day.stops[i]);
  const b = R.bad.find(x => x.i === i) || R.bad[0]; stAt.bad = b || null; $('stWarn').hidden = !b;
  if (b) { $('stWarnT').textContent = `${b.i === i ? '' : `会影响${shortName(b.name)}：`}${b.why}`; $('stWarnB').textContent = b.i === i ? '改回去' : `${shortName(b.name)}移到可选`; }
  else if (R.moved) toast(`后面 ${R.moved} 站的时间已跟着改`, 1800);
}
$('stWarnB').addEventListener('click', () => {
  const { k, i, base, bad } = stAt; if (!bad) return;
  if (bad.i === i) { S.trip.json.trip.days[k - 1] = structuredClone(base); saveTrip(S.trip); drawPlan(); drawStay(base.stops[i]); $('stWarn').hidden = true; return; }
  closeSheet(); removeStop(k, bad.i, '可选');
});
$('stMinus').addEventListener('click', () => changeStay(-15));
$('stPlus').addEventListener('click', () => changeStay(15));
$('stBook').addEventListener('click', () => { closeSheet(); toast('真机会打开预约页，约好回来这里标成「已预约」', 3200); });
$('stDel').addEventListener('click', () => { closeSheet(); removeStop(stAt.k, stAt.i, '删'); });
$('stMove').addEventListener('click', async () => {
  const { k, i } = stAt, T = S.trip, s = rawDay(k).stops[i], to = k === 1 ? 2 : 1; closeSheet();
  if (!T.json._local) { const prev = structuredClone(T.json), j = await edit(`把${s.name}挪到第 ${to} 天，放在合适的位置`); if (j && !j.rejected) diffFromSkill(j, `把${s.name}挪到 D${to}`, prev); return; }
  const prev = structuredClone(T.json), d = rawDay(k), t = rawDay(to), last = t.stops[t.stops.length - 1];
  d.stops.splice(i, 1); clearMarks(T.json);
  const ar = last ? tmin(last.leave) + 20 : 600, st = s.stay_min || 60;
  if (last) last.next_leg = { mode: 'walk', minutes: 20 };
  t.stops.push(Object.assign(s, { arrive: tstr(ar), leave: tstr(ar + st), _hl: true, _sub: `从 D${k} 移来 · ${tstr(ar + st)} 结束` })); delete s.next_leg;
  delete d._lineTail; delete t._lineTail; delete d._walk; delete t._walk;
  const bad = SHITU_LOGIC.markDay(t).find(x => t.stops[x.i] === s);
  S.plan.tab = to; commitPlan({ tab: to, diff: { said: `把${s.name}挪到 D${to}`, head: '已改好，涉及 2 天', rows: [{ l: `D${to} 新增 · ${s.name}`, to: `${tstr(ar)} 到` }, ...(bad ? [{ l: '要留意', to: bad.why }] : [])], prev } });
});

// 删掉一站（B-7b）/ 移到可选：后面的站自动提前，可撤销
function removeStop(k, i, verb) {
  const T = S.trip, prev = structuredClone(T.json), d = rawDay(k), s = d.stops[i];
  clearMarks(T.json);
  const names = d.stops.map(x => x.name).join('|');
  d.stops.splice(i, 1);
  if (isDemo() && names === PMAPS.d1.names.join('|') && /美术馆/.test(s.name)) {  // 稿子 B-7b 的时间
    const p = findStop(d, /江边公园/), m = findStop(d, /河畔市集/);
    Object.assign(p, { arrive: '13:55', leave: '14:40', _was: '16:25', _hl: true, _sub: '江边 · 停 45 分' });
    Object.assign(m, { arrive: '15:10', leave: '15:40', _was: '17:30', _hl: true, _sub: '步行 6 分钟到 · 停 30 分', _tip: { k: 'ai_judgment', l: 'AI 判断', t: '15:40 离开 · 19:00 收摊' } }); delete m._warn; delete T.json._mk;
  } else {
    const prevStop = d.stops[i - 1], next = d.stops[i];
    if (prevStop && next) { const gap = tmin(next.arrive) - (tmin(prevStop.leave) + ((prevStop.next_leg?.minutes) || 15)); if (gap > 0) { const rest = d.stops.slice(i), cut = rest.findIndex(x => { const h = SHITU_LOGIC.hours(x); return h.slot != null || (h.open != null && tmin(x.arrive) - gap < h.open); });  // 有预约或还没开门的站不提前
      rest.slice(0, cut < 0 ? rest.length : cut).forEach(x => { x._was = x.arrive; x._hl = true; x.arrive = tstr(tmin(x.arrive) - gap); x.leave = tstr(tmin(x.leave) - gap); if (x._sub) x._sub = x._sub.replace(/\d+:\d+ 结束/, `${x.leave} 结束`); }); }
      SHITU_LOGIC.markDay(d); }
    else if (!prevStop && next) { /* 删的是第一站：后面时间不动 */ }
  }
  if (!d.stops.length) T.json.trip.days.splice(k - 1, 1);
  delete d._lineTail; delete d._line; d._noWalk = true;
  const end = d.stops[d.stops.length - 1]?.leave;
  if (verb === '可选') (T.json.unplaced ||= []).push({ place_id: s.place_id || s.name, name: s.name, reason: '你移到了可选', moved_to: 'optional' });
  commitPlan({ tab: d.stops.length ? k : 0, delBar: d.stops.length ? { day: k, prev, text: `${verb === '可选' ? '已移到可选' : '已删'}${s.name.replace(/^城市/, '')}${end ? `，今天 ${end} 结束` : ''}` } : null, banner: d.stops.length ? null : { text: `已删${s.name}，这一天空了`, prev } });
}

// B-6 / B-6b
const SAY_CHIPS = ['公园挪到第二天', '少走点路', '早点结束'];
let sayMode = 'say', rejOpts = [];
function openSay(text = '') {
  sayMode = 'say'; $('saySheet').classList.remove('rej');
  $('sayT').textContent = '想怎么改？'; $('sayIn').value = text; $('sayIn').readOnly = false;
  $('sayHint').textContent = '试试这样说';
  $('sayChips').innerHTML = SAY_CHIPS.map(c => `<button data-say="${esc(c)}">${esc(c)}</button>`).join('');
  $('sayNote').textContent = '说完直接改好，只列出变化，可以撤销。';
  $('saySend').innerHTML = '<img src="assets/ic-send18-white.svg" width="18" height="18" alt="">发送';
  sheet('saySheet');
}
function openRej(said, title, hint, opts, note) {
  sayMode = 'rej'; rejOpts = opts; $('saySheet').classList.add('rej');
  $('sayT').textContent = title; $('sayIn').value = said; $('sayIn').readOnly = true;
  $('sayHint').textContent = hint;
  $('sayChips').innerHTML = opts.map((o, i) => `<button data-rej="${i}">${esc(o.text)}</button>`).join('');
  $('sayNote').innerHTML = `<img src="assets/ic-clock16.svg" width="16" height="16" alt=""><span>${esc(note)}</span>`;
  $('saySend').textContent = '知道了';
  sheet('saySheet');
}
$('pSay').addEventListener('click', () => openSay());
$('pSayForm').addEventListener('submit', e => { e.preventDefault(); openSay(); });
$('pMic').addEventListener('click', () => openSay());
$('sayBox').addEventListener('submit', e => { e.preventDefault(); $('saySend').click(); });
$('saySend').addEventListener('click', () => {
  if (sayMode === 'rej') { closeSheet(); return; }
  const v = $('sayIn').value.trim(); if (!v) { $('sayIn').focus(); toast('先说一句想怎么改'); return; }
  closeSheet(); sayEdit(v);
});
$('sayChips').addEventListener('click', e => {
  const c = e.target.closest('[data-say]'), r = e.target.closest('[data-rej]');
  if (c) { closeSheet(); sayEdit(c.dataset.say); return; }
  if (!r) return; const o = rejOpts[+r.dataset.rej]; closeSheet();
  if (o.action === 'keep_original_day') { toast(o.done || '保留原来的安排，没有改动'); return; }
  if (o.action === 'move_to_optional' && o.at) { removeStop(o.at.k, o.at.i, '可选'); return; }
  sayEdit(o.text);
});
async function sayEdit(v) {
  const T = S.trip;
  if (isDemo()) {
    if (/美术馆/.test(v) && /(周日|第二天|D2|明天|星期天)/.test(v)) {
      const k = tDays(T).findIndex(d => d.stops.some(s => /美术馆/.test(s.name))) + 1, i = k ? rawDay(k).stops.findIndex(s => /美术馆/.test(s.name)) : -1;
      await planBusy(`正在改：${v.slice(0, 14)}`, 600);
      openRej(v, '周日美术馆闭馆', '已保留周六预约。还可以这样改', [
        { action: 'keep_original_day', text: '保留在周六', done: '美术馆保留在周六 14:00，没有改动' },
        { action: 'replace_stop', text: '换一站' },
        { action: 'move_to_optional', text: '移到可选', at: k ? { k, i } : null }], '不会自动取消已有预约，请到预约平台处理。');
      return;
    }
    if (/公园/.test(v) && /(第二天|周日|D2|明天|星期天)/.test(v)) { await planBusy(`正在改：${v.slice(0, 14)}`); parkToD2(v); return; }
  }
  const prev = structuredClone(T.json), j = await edit(v);
  if (!j) return;
  if (j.rejected) { const r = j.rejected; openRej(v, r.reason || '这次没改', '路线没动。还可以这样改', (r.options || []).slice(0, 3).map(o => ({ action: o.action, text: o.text })), r.note || '改不了的地方不会自动改，选一个做法再说一句也行。'); return; }
  diffFromSkill(j, v, prev);
}
// B-4：公园挪到第二天，周六早点结束
function parkToD2(v) {
  const T = S.trip, prev = structuredClone(T.json), d1 = rawDay(1), d2 = rawDay(2), p = findStop(d1, /江边公园/), m = findStop(d1, /河畔市集/);
  if (!p || !d2) { toast('江边公园已经不在周六了'); return; }
  const end1 = d1.stops[d1.stops.length - 1].leave, end2 = d2.stops[d2.stops.length - 1].leave;
  clearMarks(T.json); delete T.json._mk; delete d1._line;
  d1.stops.splice(d1.stops.indexOf(p), 1);
  if (m) { Object.assign(m, { arrive: '16:30', leave: '17:00', stay_min: 30, _sub: '步行 15 分钟到 · 停 30 分', _tip: { k: 'ai_judgment', l: 'AI 判断', t: '19:00 收摊 · 可核对' } }); delete m._warn; }
  const last = d2.stops[d2.stops.length - 1]; last.next_leg = { mode: 'walk', minutes: 20 };
  d2.stops.push(Object.assign(p, { arrive: '14:20', leave: '15:05', stay_min: 45, _hl: true, _sub: '从周六移来 · 15:05 结束', _tip: { k: 'new', l: '新加入', t: '' } })); delete p.next_leg;
  delete d2._walk; d1._walk = 1.7;
  S.plan.tab = 2;
  commitPlan({ tab: 2, diff: { said: v, head: '已改好，涉及 2 天', prev, rows: [
    { l: 'D1 结束时间', from: end1, to: d1.stops[d1.stops.length - 1].leave }, { l: 'D2 新增 · 江边公园', to: '14:20 到' }, { l: 'D2 结束时间', from: end2, to: '15:05' }] } });
  $('s-plan').scrollTop = 0;
}
// Skill 返回的 diff → B-4 摘要（只列 3 处）
function diffFromSkill(j, v, prev) {
  const ds = tDays(S.trip), FIELD = { arrive: '到达', leave: '离开', stay_min: '停留', day: '日期', added: '新增', removed: '移除' };
  const dayOf = date => { const i = ds.findIndex(d => d.date === date); return i > -1 ? `D${i + 1} ` : ''; };
  const pn = id => (j.places || []).find(p => p.id === id)?.name || id || '';
  const all = (j.diff || []).map(x => ({ l: `${dayOf(x.date)}${pn(x.place_id)} ${FIELD[x.field] || x.field || ''}`.trim(), from: x.old != null ? String(x.old) : '', to: x.new != null ? String(x.new) : (x.text || '') }));
  const rows = all.slice(0, 3); if (all.length > 3) rows.push({ l: `还有 ${all.length - 3} 处变化`, to: '' });
  const nd = new Set((j.diff || []).map(x => x.date).filter(Boolean)).size;
  const fi = j.focus_day ? ds.findIndex(d => d.date === j.focus_day) + 1 : S.plan.tab;
  S.plan.tab = fi; commitPlan({ tab: fi, diff: { said: v, head: nd > 1 ? `已改好，涉及 ${nd} 天` : '已改好', rows: rows.length ? rows : [{ l: j.summary || '改好了', to: '' }], prev } });
}

$('pList').addEventListener('click', e => {
  const r = e.target.closest('[data-si]'); if (!r) return;
  const k = S.plan.tab, i = +r.dataset.si, s = rawDay(k).stops[i];
  // 规范 B-2 #5：示例里点河畔市集演示冲突自动调整
  if (isDemo() && /河畔市集/.test(s.name) && !S.trip.json._mk && rawDay(k).stops.map(x => x.name).join('|') === PMAPS.d1.names.join('|')) { adjustMarket(k); return; }
  openStop(k, i);
});
$('pList').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-si]')) e.target.click(); });
$('s-plan').addEventListener('click', e => {
  if (e.target.closest('#pDBanUndo')) { undoMarket(); return; }
  if (e.target.closest('#pDelUndo')) { const B = S.plan.delBar; S.trip.json = B.prev; commitPlan({ tab: B.day }); toast('已恢复这一站，后面的时间也改回来了'); return; }
  if (e.target.closest('#pDiffUndo')) { S.trip.json = S.plan.diff.prev; S.plan.tab = 0; commitPlan({ tab: 0 }); $('s-plan').scrollTop = 0; toast('两天都恢复到调整前了'); return; }
});

/* ----- 07（817-1762）B-8 出发前 / B-8b / B-8c / B-9 / B-9b / B-9c / B-10 / B-10b ----- */
const todayIso = () => qs.get('day') === '0' ? null : isoOf(new Date());
const daysLeft = T => { if (T.json._doneDays) return 0; const t = todayIso(); if (!t) return 0; return Math.round((new Date(startOf(T) + 'T12:00:00') - new Date(t + 'T12:00:00')) / 864e5); };
const shortName = n => n.replace(/^城市/, '');
const todosOf = T => tDays(T).flatMap((d, k) => d.stops.map((s, i) => ({ s, k: k + 1, i })).filter(x => x.s.tip?.k === 'needs_you' || x.s.info?.todo));
const bookOf = (T, n) => (T.json._book || {})[n] || 'todo';
function setBook(n, v) { const T = S.trip; T.json._book = { ...(T.json._book || {}), [n]: v }; saveTrip(T); }

/* B-8 / B-8c */
function openPre(T, replace) {
  S.trip = structuredClone(T); drawPre();
  stack = ['s-home', 's-mytrips', 's-pre']; render('s-pre'); $('s-pre').scrollTop = 0;
}
function drawPre() {
  const T = S.trip, ds = tDays(T), left = daysLeft(T), today = left <= 0, n = nStops(ds), J = T.json;
  $('prCnt').textContent = today ? '今天' : `还有 ${left} 天`;
  $('prCover').src = J._preCover || tripCover(T);
  $('prTitle').textContent = T.title || J._title || '我的行程';
  const s0 = ds[0];
  $('prSub').textContent = `${today ? '今天出发' : `${mmdd(s0?.date)} ${s0?.weekday || ''}出发`} · ${ds.length > 1 ? `${ds.length} 天 ` : ''}${n} 站`;
  const td = todosOf(T), open = td.filter(x => bookOf(T, x.s.name) !== 'done'), pend = td.filter(x => bookOf(T, x.s.name) === 'pending');
  $('prTodoH').textContent = today ? '出发准备' : '出发前待办';
  $('prTodoN').className = open.length ? '' : 'ok';
  $('prTodoN').innerHTML = !td.length || !open.length ? '<img src="assets/ic-check16-green.svg" width="16" height="16" alt="">已全部完成' : pend.length === open.length ? `${pend.length} 项待确认` : `${open.length} 项待完成`;
  $('prTodo').innerHTML = td.length ? td.map(x => { const b = bookOf(T, x.s.name), I = x.s.info || {};
    const sub = today && b === 'done' ? (I.today || `今天 ${x.s.arrive} 到 · 记得带好凭证`) : (I.todo || `${x.s.tip?.t || '需要你处理'} · ${ds[x.k - 1].weekday} ${x.s.arrive} 到访`);
    const btn = b === 'done' ? '<em class="ok">已预约</em>' : b === 'pending' ? '<em class="soft">待确认</em>' : '<em>去预约</em>';
    return `<div class="prtodo" data-tk="${x.k}" data-ti="${x.i}">${imgTag(x.s.img)}<span><b>${esc(x.s.name)}</b><small>${esc(sub)}</small></span><button data-bk="${esc(x.s.name)}">${btn}</button></div>`; }).join('')
    : '<p class="prnone">这趟没有需要你提前做的事。</p>';
  const rem = ds.flatMap(d => d.stops.filter(s => s.tip?.k === 'reminder' || s._remind)).slice(0, 2);
  const wd = (today ? ds[0] : ds[0])?.weekday || '';
  $('prRem').innerHTML = rem.map(s => `<div class="prrow">${imgTag(s.img)}<span><b>${esc(s.name)}</b><small>${esc(s.remind || `到店${s.tip?.t || ''}`)}</small></span><button class="g" data-later="${esc(s.name)}">到店再看</button></div>`).join('')
    + `<div class="prrow"><i class="sun"><img src="assets/ic-sun28.svg" width="28" height="28" alt=""></i><span><b>${esc(wd)}天气<em><img src="assets/ic-ai12-action.svg" width="12" height="12" alt="">AI 会盯着天气</em></b><small id="prWx">晴，傍晚起风 · 12–18°</small></span><button class="b" id="prRain">有雨换室内</button></div>`;
  const first = ds[0]?.stops[0];
  $('prSave').innerHTML = `<img src="assets/ic-check15-green.svg" width="15" height="15" alt="">${today ? esc(`今天 ${J._depart || `${first ? tstr(Math.max(0, tmin(first.arrive) - 15)) : '9:00'} 出发`}`) : '已自动保存 · 出发当天 8:00 提醒你'}`;
  { const iso = today ? isoOf(new Date()) : s0?.date, city = J._review?.place || T.city || '杭州', T0 = T;
    if (iso) SHITU_WX.day(city, iso).then(d => { if (!d || S.trip !== T0) return; const el = $('prWx'); if (el) { el.textContent = SHITU_WX.line(d); el.title = 'Open-Meteo 预报'; if (d.rain) { const ic = el.closest('.prrow')?.querySelector('.sun img'); if (ic) { ic.src = 'assets/cat-rain.svg'; ic.width = ic.height = 24; } } } }); }
  const allDone = (J._doneDays || 0) >= ds.length;
  $('prGo').innerHTML = allDone ? '<img src="assets/ic-check18-white.svg" width="18" height="18" alt="">看行程回顾' : today ? '<img src="assets/ic-flag18-white.svg" width="18" height="18" alt="">开始今天的路线' : '<img src="assets/ic-flag18-white.svg" width="18" height="18" alt="">查看首日路线';
}
$('prBack').addEventListener('click', () => { stack = ['s-home', 's-mytrips']; render('s-mytrips'); });
$('prShare').addEventListener('click', () => openExport(S.trip));
$('prEdit').addEventListener('click', () => openTripView(S.trip));
$('prGo').addEventListener('click', () => {
  const T = S.trip;
  if ((T.json._doneDays || 0) >= tDays(T).length) { openReview(T); return; }
  if (daysLeft(T) > 0) { openTripView(T); S.plan.tab = 1; drawPlan(); return; }
  openLive(T);
});
$('prRem').addEventListener('click', e => {
  if (e.target.closest('#prRain')) { toast('拾途会盯着天气：要下雨就把江边公园换成室内站，先问你再改', 3400); return; }
  const l = e.target.closest('[data-later]'); if (l) { toast(`到了${l.dataset.later}附近会再提醒你`); }
});
$('prTodo').addEventListener('click', e => {
  const row = e.target.closest('[data-tk]'); if (!row) return;
  const k = +row.dataset.tk, i = +row.dataset.ti, s = rawDay(k).stops[i], b = bookOf(S.trip, s.name);
  if (!e.target.closest('[data-bk]')) { S.plan = { tab: k }; openStop(k, i); return; }
  if (b === 'done') { toast(`${s.name}已标记预约，出发当天会提醒你带凭证`); return; }
  if (b === 'pending') { openBookAsk(k, i); return; }
  toast('正在打开预约平台（演示）…', 1400);
  setTimeout(() => { setBook(s.name, 'pending'); drawPre(); openBookAsk(k, i); }, 1500);
});
// B-8b：从预约平台回来，由用户确认，不自动勾选
let cfAct = null;
function cfCard(img, t, sub, act) { return `<div class="cfcard">${imgTag(img)}<span><b>${esc(t)}</b><small>${esc(sub)}</small></span>${act ? `<button data-cf="${act}">${act === 'more' ? '看详情' : esc(act)}</button>` : ''}</div>`; }
function openCf(o) {
  cfAct = o; $('cfT').textContent = o.t; $('cfD').textContent = o.d; $('cfCards').innerHTML = o.cards;
  $('cfA').textContent = o.a; $('cfB').textContent = o.b; $('cfB').hidden = !o.b; sheet('cfSheet');
}
function openBookAsk(k, i) {
  const s = rawDay(k).stops[i], I = s._info || {};
  openCf({ t: `${shortName(s.name)}预约成功了吗？`, d: '未收到预约结果。请以预约平台的成功通知为准，\n返回拾途不会自动勾选完成。',
    cards: cfCard(s.img, s.name, I.when || `${tDays(S.trip)[k - 1].weekday} ${s.arrive} 到访`, 'more'), a: '我已预约成功', b: '还没约好，保留提醒',
    more: () => openStop(k, i),
    A: () => { setBook(s.name, 'done'); drawPre(); toast('已标记预约成功，出发当天提醒你带凭证'); },
    B: () => { setBook(s.name, 'todo'); drawPre(); toast('保留提醒，周五晚上再提醒你一次'); } });
}
$('cfA').addEventListener('click', () => { const o = cfAct; closeSheet(); o?.A?.(); });
$('cfB').addEventListener('click', () => { const o = cfAct; closeSheet(); o?.B?.(); });
$('cfCards').addEventListener('click', e => { if (!e.target.closest('[data-cf]')) return; const o = cfAct; closeSheet(); setTimeout(() => o?.more?.(), 250); });

/* B-9 正在游览 */
const B9 = {  // 稿子 B-9 的地图（362 × 486，显示区域 352 高）
  names: ['晨光面包', '城市美术馆', '江边公园', '河畔市集'],
  lab: [[20.71, 81.95], [122.47, 174.7], [235.03, 250.34], [278.25, 325.08]],
  pin: [[41.87, 109.41], [88.7, 180.55], [202.16, 259.79], [272.4, 297.61]],
  chk: [[56.73, 104.46], [103.56, 175.6], [217.02, 254.84], [287.26, 292.66]],
  streets: [['青石巷', 123.37, 97.46, 33.075, 23.116, -17], ['老街路', 10.81, 160.88, 20.91, 32.463, -78], ['临江路', 61.23, 310.43, 32.972, 22.688, -16], ['映江桥', 157.34, 353, 33.259, 29.211, 34], ['南岸路', 262.95, 387.49, 31.977, 19.508, -9]]
};
function openLive(T) {
  S.trip = structuredClone(T);
  const k = (T.json._doneDays || 0) + 1, demo = isDemo() && k === 1 && rawDay(1)?.stops.map(s => s.name).join('|') === B9.names.join('|');
  const at = T.json._live?.k === k ? T.json._live : null, n = tDays(S.trip)[k - 1]?.stops.length || 1;
  S.live = at ? { k, i: Math.min(at.i, n - 1), stayed: at.stayed || 0, adj: !!at.adj, done: false } : { k, i: demo ? 1 : 0, stayed: demo ? 40 : 0, adj: demo, done: false };
  drawLive(); stack = ['s-home', 's-mytrips', 's-pre', 's-live']; render('s-live'); $('s-live').scrollTop = 0;
  if (S.geoOff) setTimeout(openGeo, 500);
}
// 走到第几站跟着行程存，离开再回来接着走
function saveLive() { const { k, i, stayed, adj } = S.live; S.trip.json._live = { k, i, stayed, adj }; saveTrip(S.trip); }
function drawLive() {
  const L = S.live, d = tDays(S.trip)[L.k - 1], st = d.stops, s = st[L.i], nx = st[L.i + 1];
  $('lvHead').innerHTML = L.done ? `<img src="assets/ic-check16-green2.svg" width="16" height="16" alt="">已走完 · D${L.k} ${esc(d.weekday)} · 共 ${st.length} 站`
    : `<img src="assets/ic-pin16.svg" width="16" height="16" alt="">进行中 · D${L.k} ${esc(d.weekday)} · 第 ${L.i + 1} / ${st.length} 站`;
  drawLiveMap(st);
  const plan = s.stay || 60, pct = Math.min(100, Math.round(L.stayed / plan * 100));
  $('lvNow').innerHTML = `<img src="${esc(s.img)}" alt=""><div><em>现在 · 第 ${L.i + 1} 站</em><b>${esc(s.name)}</b><i class="bar"><i style="width:${pct}%"></i></i><small>已停留 ${L.stayed} 分 / 计划 ${plan} 分</small></div>`;
  $('lvNext').hidden = !nx;
  if (nx) { const m = s.leg?.minutes || 10; $('lvNext').innerHTML = `${imgTag(nx.img)}<span><b>下一站 · ${esc(nx.name)}</b><small>${MODE[s.leg?.mode] || '步行'} ${m} 分钟 · ${esc(L.adj && L.i === 1 ? '16:35' : nx.arrive)} 到</small></span><button id="lvWalk" aria-label="路线"><img src="assets/ic-walk20.svg" width="20" height="20" alt=""></button>`; }
  $('lvAdj').hidden = !L.adj;
  if (L.adj) $('lvAdj').innerHTML = `<img src="assets/ic-ai16-b7.svg" width="16" height="16" alt=""><span>晚了 10 分钟，公园停留 45 → 35 分</span><button id="lvAdjUndo">撤销</button>`;
  $('lvGo').innerHTML = nx ? '<img src="assets/ic-right18-white.svg" width="18" height="18" alt="">导航到下一站' : '<img src="assets/ic-check18-white.svg" width="18" height="18" alt="">这一站逛完了';
}
function drawLiveMap(st) {
  const L = S.live, exact = st.map(s => s.name).join('|') === B9.names.join('|'), el = $('lvMap');
  if (!exact) {  // 其他行程：示意路线
    const n = st.length, pts = st.map((_, i) => [n === 1 ? 181 : 50 + i * (262 / Math.max(1, n - 1)), 90 + (i % 2) * 120 + i * 20]);
    let p = ''; if (n > 1) { p = `M${pts[0][0]},${pts[0][1]}`; for (let i = 1; i < n; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], m = (y0 + y1) / 2; p += ` C${x0},${m} ${x1},${m} ${x1},${y1}`; } }
    el.innerHTML = `<div class="lvin" style="top:0;height:352px"><img class="mb" src="assets/map-base.svg" alt=""><svg viewBox="0 0 362 352"><path d="${p}" fill="none" stroke="${L.done ? '#12B76A' : '#2F6BFF'}" stroke-width="4" stroke-linecap="round"/></svg>`
      + st.map((s, i) => `<span class="lab" style="left:${Math.max(6, pts[i][0] - 30)}px;top:${pts[i][1] - 40}px">${esc(s.name.slice(0, 6))}</span><span class="lpin${L.done || i < L.i ? ' ok' : ''}" style="left:${pts[i][0] - 10}px;top:${pts[i][1] - 10}px">${i + 1}</span>`).join('') + '</div>';
    return;
  }
  const done = i => L.done || i < L.i, green = L.done;
  let h = `<div class="lvin" style="top:${L.done ? -72 : -58}px"><img class="mb" src="assets/map-b9-base.svg" alt=""><img class="mb" src="assets/${L.done ? 'map-b9-route-done' : 'map-b9-route'}.svg" alt="">`;
  h += B9.streets.map(([t, x, y, w, hh, r]) => `<span class="vst" style="left:${x}px;top:${y}px;width:${w}px;height:${hh}px"><i style="transform:rotate(${r}deg)">${t}</i></span>`).join('');
  if (!L.done && L.i === 1) h += `<span class="ar" style="left:125.53px;top:231.79px;width:17.28px;height:17.28px"><img src="assets/ic-arr-a.svg" style="transform:rotate(13deg)" alt=""></span><span class="ar" style="left:157.51px;top:244.86px;width:18.155px;height:18.155px"><img src="assets/ic-arr-b.svg" style="transform:rotate(18deg)" alt=""></span>`
    + `<span class="walk" style="left:147.68px;top:210.72px">${MODE[st[1].leg?.mode] || '步行'} ${st[1].leg?.minutes || 12} 分钟</span>`
    + `<img class="rng" src="assets/loc-range.svg" style="left:67.99px;top:189.55px" alt=""><span class="dot" style="left:80.14px;top:201.71px"><img src="assets/loc-dot.svg" alt=""></span><span class="snd" style="left:80.56px;top:202.13px"><img src="assets/ic-send-loc.svg" alt=""></span>`;
  h += st.map((s, i) => `<span class="lab" style="left:${B9.lab[i][0]}px;top:${B9.lab[i][1]}px">${esc(s.name)}</span><span class="lpin${green ? ' g' : ''}" style="left:${B9.pin[i][0]}px;top:${B9.pin[i][1]}px">${i + 1}</span>`
    + (done(i) ? `<span class="chk" style="left:${B9.chk[i][0]}px;top:${B9.chk[i][1]}px"><img src="assets/ic-check-mini.svg" alt=""></span>` : '')).join('');
  el.innerHTML = h + '</div>';
}
$('lvBack').addEventListener('click', () => { closeSheet(); openPre(S.trip.id ? (S.trips.find(t => t.id === S.trip.id) || S.trip) : S.trip); });
$('lvAll').addEventListener('click', () => { closeSheet(); const k = S.live.k; openTripView(S.trip); S.plan.tab = k; drawPlan(); });
$('lvGo').addEventListener('click', () => {
  const L = S.live, st = tDays(S.trip)[L.k - 1].stops;
  if (L.i < st.length - 1) { L.i++; L.stayed = 0; L.adj = false; saveLive(); drawLive(); toast(`真机会打开地图导航；到了${st[L.i].name}自动打勾`, 2600); return; }
  L.done = true; drawLive(); openDayEnd();
});
$('s-live').addEventListener('click', e => {
  if (e.target.closest('#lvAdjUndo')) { S.live.adj = false; saveLive(); toast('已撤销，公园停留回到 45 分，后面的站顺延 10 分钟'); const k = S.live.k; openTripView(S.trip); S.plan.tab = k; drawPlan(); return; }
  if (e.target.closest('#lvWalk')) { toast('真机会打开步行导航'); return; }
  if (e.target.closest('.lvnow')) { const L = S.live; S.plan = { tab: L.k }; openStop(L.k, L.i); }
});
// B-9c 定位不可用
function openGeo() {
  const L = S.live, s = rawDay(L.k).stops[L.i], I = s._info || {};
  openCf({ t: '暂时无法定位', d: '路线和预约仍然保留。你可以手动标记到站，\n或者在系统设置里开启定位。',
    cards: cfCard(s.img, s.name, I.live || `D${L.k} 第 ${L.i + 1} 站 · ${s.arrive} 到`, 'more'), a: `我已到达${shortName(s.name)}`, b: '去设置',
    more: () => { S.plan = { tab: L.k }; openStop(L.k, L.i); },
    A: () => toast(`已标记到达${s.name}，后面的时间按现在算`),
    B: () => toast('到 设置 › 隐私与安全 › 定位服务 里打开拾途的定位', 3200) });
}
// B-9b 当天走完
function openDayEnd() {
  const T = S.trip, L = S.live, ds = tDays(T), d = ds[L.k - 1], nd = ds[L.k];
  T.json._doneDays = L.k; delete T.json._live; saveTrip(T);
  if (!nd) {
    openCf({ t: '这趟走完了', d: `${ds.length} 天 ${nStops(ds)} 站都走完了。\n拾途把沿途照片拼成了游记图。`, cards: '', a: '看行程回顾', b: '回到全程',
      A: () => openReview(S.trip), B: () => openTripView(S.trip) });
    return;
  }
  const f = nd.stops[0], rest = nd.stops.slice(1), area = a => (a || '').split(' · ')[0];
  openCf({ t: `${d.weekday}走完了`, d: `${(d.area || '').replace(' · ', '和')}的 ${d.stops.length} 站已经走完。\n明天换到${area(nd.area)}，第一站 ${f.arrive} 到。`,
    cards: cfCard(f.img, `明天 · ${f.name}`, `${f.arrive}–${f.leave} · 计划停留 ${f.stay || 60} 分钟`, '第 1 站')
      + (rest.length ? cfCard(rest[0].img, rest.map(x => x.name).join(' → '), `${rest[0].arrive} 到${rest[0].name.slice(-2)}，${rest[rest.length - 1].leave} 结束`, `共 ${rest.length} 站`) : ''),
    a: '查看明天的路线', b: '回到全程',
    A: () => { openTripView(S.trip); S.plan.tab = L.k + 1; drawPlan(); }, B: () => openTripView(S.trip) });
}

/* B-10 行程回顾 / B-10b 已归档 */
function openReview(T) {
  S.trip = structuredClone(T); drawReview();
  stack = T.past ? ['s-home', 's-mytrips', 's-review'] : ['s-home', 's-mytrips', 's-review']; render('s-review'); $('s-review').scrollTop = 0;
}
function drawReview() {
  const T = S.trip, ds = tDays(T), R = T.json._review || {}, all = ds.flatMap(d => d.stops);
  const ph = R.photos || [tripCover(T), ...all.map(s => s.img)].filter(Boolean).slice(0, 3);
  $('rvCol').innerHTML = `<img class="a" src="${esc(ph[0])}" alt=""><img class="b" src="${esc(ph[1] || ph[0])}" alt=""><img class="c" src="${esc(ph[2] || ph[0])}" alt="">`
    + '<span class="badge"><img src="assets/ic-ai14-white.svg" width="14" height="14" alt="">自动生成的游记图</span>';
  $('rvTitle').textContent = T.title || T.json._title || '我的行程';
  const a = ds[0]?.date, b = ds[ds.length - 1]?.date;
  $('rvSub').textContent = `${mmdd(a)}${b && b !== a ? `–${b.slice(5, 7) === a.slice(5, 7) ? b.slice(8) : mmdd(b)}` : ''} · ${R.place || S.loc?.city || '杭州'}`;
  const walkMin = all.reduce((x, s) => x + (s.leg && (s.leg.mode || 'walk') === 'walk' ? +s.leg.minutes || 0 : 0), 0);
  const km = R.km ?? (+ds.reduce((x, d) => x + (+d.walk || 0), 0).toFixed(1) || +(walkMin * 0.075).toFixed(1));
  $('rvStat').innerHTML = [[all.length, '站'], [ds.length, '天'], [km, '公里步行']].map(([v, l]) => `<div><b>${esc(String(v))}</b><small>${l}</small></div>`).join('');
  const adj = R.adjusted ?? T.adjusted ?? 0;
  $('rvAdj').hidden = !adj; $('rvAdj').innerHTML = `<img src="assets/ic-ai18-b10.svg" width="18" height="18" alt="">途中自动调整 ${adj} 次，你都保留了`;
  const th = R.thumbs || all.map(s => s.img), big = th.length < 7;
  $('rvTh').className = 'rvth' + (big ? ' big' : ''); $('rvTh').innerHTML = th.slice(0, 7).map(s => `<img src="${esc(s)}" alt="">`).join('');
  $('rvKeep').disabled = !!T.past;
  $('rvKeep').innerHTML = `<img src="assets/ic-check18.svg" width="18" height="18" alt="">${T.past ? '已归档' : '放进去过的'}`;
}
$('rvBack').addEventListener('click', () => { stack = ['s-home', 's-mytrips']; render('s-mytrips'); });
$('rvShare').addEventListener('click', () => { EX.fmt = 'img'; openExport(S.trip); });
$('rvKeep').addEventListener('click', () => {
  const T = S.trip; if (T.past) return;
  const P = { ...structuredClone(T), past: true, adjusted: T.json._review?.adjusted ?? 0, savedAt: Date.now() };
  S.trips = S.trips.filter(x => x.id !== T.id); store.set('trips', S.trips);
  const mine = store.get('pastMine', []).filter(x => x.id !== T.id); mine.unshift(P); store.set('pastMine', mine);
  S.past = [P, ...S.past.filter(x => x.id !== T.id)];
  S.hTab = 'past'; stack = ['s-home', 's-mytrips']; render('s-mytrips'); toast('已放进「去过的」');
});

/* ---------- 08 我的（H-4）· 通知（H-8）· 偏好（M-1）· 模型（M-2）· 关于（M-5） ---------- */
const PREF_OPTS = { pace: ['节奏', 'm8-ic-clock18b.svg', ['轻松', '适中', '紧凑']], transport: ['交通', 'm8-ic-walk18b.svg', ['步行为主', '公交地铁', '打车']], budget: ['预算', 'm8-ic-flag18b.svg', ['不限', '适中', '省钱']] };
const prefs = () => ({ pace: '适中', transport: '步行为主', budget: '适中', ...store.get('prefs', {}) });
const AGENTS = [['auto', '自动', '按任务挑最合适的模型，失败时自动换'], ['claude', 'Claude', '全程用 Claude，长文理解较稳', 'C'], ['codex', 'Codex', '全程用 Codex，排程和改顺序较快', 'X'], ['deepseek', 'DeepSeek', '全程用 DeepSeek，中文地点识别较好', 'D']];
const agentOf = () => store.get('agent', 'auto');
// 这个原型只接了 Claude：选了别的模型，生成时提示并换成 Claude（交互规范：不可用时提示并自动切换备用模型）
function agentNote() { const a = AGENTS.find(x => x[0] === agentOf()); if (a && (a[0] === 'codex' || a[0] === 'deepseek')) toast(`${a[1]} 暂不可用，这次换成 Claude`, 3000); }

function drawMx() {
  drawAvatar();
  const P = prefs(), past = S.past || [], plan = S.trips || [];
  $('mxStat').textContent = `去过 ${past.length} 次 · 排过 ${plan.length + past.length} 次行程`;
  $('mxPref').textContent = `${P.transport} · 节奏${P.pace}`;
  $('mxAgent').textContent = AGENTS.find(a => a[0] === agentOf())?.[1] || '自动';
  $('mxPast').textContent = `${past.length} 次`;
  $('mxFavs').textContent = `${S.favs.size} 条`;
  const T = past[0];
  $('mxFootWrap').hidden = false;
  if (!T) { $('mxFootT').textContent = ''; $('mxFoot').innerHTML = '<p class="mxfootnone">还没有足迹。走完一趟，照片会出现在这里。</p>'; return; }
  $('mxFootT').textContent = T.title; $('mxFootT').dataset.trip = T.id;
  const foot = T.json._foot || tDays(T).flatMap(d => d.stops).slice(0, 3).map(s => ({ img: s.img, n: shortName(s.name) }));
  $('mxFoot').innerHTML = foot.map(f => `<button data-trip="${esc(T.id)}" aria-label="${esc(f.n)}">${f.cg ? `<i class="cg ${f.cg}"></i>` : imgTag(f.img)}<span>${esc(f.n)}</span></button>`).join('');
}
$('mxFootWrap').addEventListener('click', e => { const b = e.target.closest('[data-trip]'); if (!b) return; const T = S.past.find(t => t.id === b.dataset.trip); if (T) openReview(T); });
$('mxLook').addEventListener('click', () => toast('深色外观还没做，先用浅色'));
$('mxList').addEventListener('click', e => {
  const b = e.target.closest('[data-mx]'); if (!b) return;
  const k = b.dataset.mx;
  if (k === 'pref') { drawPref(); show('s-pref'); }
  else if (k === 'agent') { drawAgent(); show('s-agent'); }
  else if (k === 'past') { S.hTab = 'past'; stack = ['s-home', 's-mytrips']; render('s-mytrips'); $('s-mytrips').scrollTop = 0; }
  else if (k === 'favs') { drawFavs(); show('s-favs'); }
  else if (k === 'export') openExport();
  else if (k === 'about') { drawAbout(); show('s-about'); }
  const id = stack[stack.length - 1]; $(id).scrollTop = 0;
});

/* M-1 出行偏好：点了即时保存，下一次排路线生效 */
function drawPref() {
  const P = prefs();
  $('pfGroups').innerHTML = Object.entries(PREF_OPTS).map(([k, [l, ic, opts]]) => `<p class="pfl"><img src="assets/${ic}" width="18" height="18" alt="">${l}</p>
    <div class="ptabs" role="radiogroup" aria-label="${l}">${opts.map(o => `<button role="radio" data-pk="${k}" data-pv="${o}" aria-selected="${P[k] === o}" aria-checked="${P[k] === o}">${o}</button>`).join('')}</div>`).join('');
}
$('pfGroups').addEventListener('click', e => {
  const b = e.target.closest('[data-pk]'); if (!b) return;
  const P = prefs(); if (P[b.dataset.pk] === b.dataset.pv) return;
  P[b.dataset.pk] = b.dataset.pv; store.set('prefs', P); drawPref(); toast('已保存，下次排路线生效');
});

/* M-2 智能体模型 */
function drawAgent() {
  const cur = agentOf();
  $('agList').innerHTML = AGENTS.map(([k, n, d, l]) => `<button class="agc" role="radio" data-ag="${k}" aria-checked="${k === cur}">
    <span class="aglg${l ? "" : " ai"}">${l || '<img src="assets/m8-ic-ai26w.svg" width="26" height="26" alt="">'}</span>
    <span class="tx"><b>${n}${l ? '' : '<em>推荐</em>'}</b><small>${d}</small></span>
    <span class="rd">${k === cur ? '<img src="assets/ic-check14-white.svg" width="14" height="14" alt="">' : ''}</span></button>`).join('');
}
$('agList').addEventListener('click', e => {
  const b = e.target.closest('[data-ag]'); if (!b || b.dataset.ag === agentOf()) return;
  store.set('agent', b.dataset.ag); drawAgent();
  const n = AGENTS.find(a => a[0] === b.dataset.ag)[1];
  toast(b.dataset.ag === 'codex' || b.dataset.ag === 'deepseek' ? `已选 ${n}。这个原型只接了 Claude，生成时会提示并换成 Claude` : `已选 ${n}，下一次生成生效`, 3200);
});

/* M-5 关于拾途 */
function drawAbout() {
  const live = SHITU_WX.cached('杭州');
  $('abData').textContent = live ? '地点、费用、时间为演示数据，天气来自 Open-Meteo' : '地点、费用、时间和天气均为演示数据';
}
$('s-about').addEventListener('click', e => {
  const b = e.target.closest('[data-ab]'); if (!b) return;
  const k = b.dataset.ab;
  if (k === 'ai') { drawMe(); show('s-dev'); $('s-dev').scrollTop = 0; }
  else if (k === 'data') openCf({ t: '数据说明', d: '推荐、地点、营业时间、路程和费用都是演示数据，不对应真实商家。\n天气接的是 Open-Meteo 免费接口（open-meteo.com，CC BY 4.0）：本地打开是实时预报；在 claude.ai 里页面不能访问外部网站，显示示例天气。', cards: '', a: '知道了' });
  else if (k === 'img') toast('配图来自免费图库，只做演示，出处列在项目文档里', 3000);
  else toast('拾途是个人概念项目，不是真实上线的产品', 3000);
});

/* H-8 通知：全部已读；分类 全部 / 行程 / 拾途判断；AI 改动带「撤销」 */
S.ntTab = 'all';
const ntState = () => ({ read: [], mk: 'new', ...store.get('noti', {}) });
const ntSave = st => store.set('noti', st);
function ntItems() {
  const st = ntState(), out = [];
  const T = S.trips.find(t => !t.past) || null;
  if (T) {
    const ds = tDays(T), n = nStops(ds), td = todosOf(T).filter(x => bookOf(T, x.s.name) !== 'done'), J = T.json;
    const dep = (J._depart || '').match(/\d{1,2}:\d{2}/)?.[0] || (ds[0]?.stops[0] ? tstr(Math.max(0, tmin(ds[0].stops[0].arrive) - 15)) : '9:00');
    out.push({ id: 'dep', cat: 'trip', day: 'today', T, title: `${ds[0]?.weekday || ''} ${dep} 出发 · ${String(T.title).replace(/^周末\s*·\s*/, '')}`, time: '10 分钟前',
      desc: `${n} 站${td.length ? ` · 记得提前预约${td[0].s.name}` : ' · 待办都做完了'}` });
  }
  const NT = S.trips.find(t => t.id === 't-oldnorth') || S.trips.find(t => t.json?._judg);
  if (NT && (st.mkSeen || NT.json._mk || qs.get('noti') === 'stale')) {
    // 通知只照着行程的实际状态说：还是这次调整 / 已撤销 / 后来又改过
    const J = NT.json, kind = qs.get('noti') === 'stale' ? 'stale' : J._mk === 'kept' ? 'undone' : J._mk === 'adj' && J._mkSig === mkSig(J) ? (st.mkOk ? 'ok' : 'new') : 'stale';
    out.push({ id: 'mk', cat: 'trip ai', day: 'today', T: NT, kind, moved: !!tDays(NT)[1]?.stops.some(s => /江边公园/.test(s.name)) });
  }
  const g = (S.guides || []).find(g => g.id === 'g-oldnorth') || (S.guides || []).find(g => g.status === 'done');
  if (g) out.push({ id: 'org', cat: 'ai', day: 'today', g });
  const r = recById('xihu'); if (r) out.push({ id: 'rec', cat: 'rec', day: 'early', r });
  return out.map(x => ({ ...x, unread: !st.read.includes(x.id) && x.id === 'rec' }));
}
function ntRender(x) {
  if (x.id === 'dep') return `<div class="ntit" data-nt-id="dep"><span class="ic"><img src="assets/m8-ic-clock20.svg" width="20" height="20" alt=""></span>
    <div class="bd"><div class="tt"><b>${esc(x.title)}</b><time>${x.time}</time></div><p>${esc(x.desc)}</p><button class="ntbtn first" data-na="trip">查看行程</button></div></div>`;
  if (x.id === 'mk') {
    const old = x.kind === 'stale';
    const st = old ? '已被替代' : x.kind === 'undone' ? '已撤销 · 市集按原时间排' : x.kind === 'ok' ? 'AI 自动调整 · 已确认' : 'AI 自动调整';
    const acts = old || x.kind !== 'new' ? '<button class="ntbtn s" data-na="cur">看当前路线</button>' : x.kind === 'new' ? '<button class="ntbtn w" data-na="undo">撤销</button><button class="ntbtn" data-na="ok">好的</button>' : '';
    return `<div class="ntai${old ? ' old' : ''}" data-nt-id="mk"><div class="row"><span class="ic"><img src="assets/m8-ic-ai18-${old ? 'gray' : 'coral'}.svg" width="18" height="18" alt=""></span>
      <div class="bd"><div class="tt" style="display:flex;gap:8px"><b style="flex:1;font-size:15px;line-height:22px;font-weight:500">${old ? '这次调整已有更新' : x.kind === 'undone' ? '市集 17:00 收摊，按你的意思没提前' : '市集 17:00 收摊，已提前到 16:30'}</b><time style="font-size:12px;line-height:18px;color:var(--sec);margin-top:2px;white-space:nowrap">1 小时前</time></div>
      <p style="font-size:13px;line-height:20px;color:var(--muted)">${old ? (x.moved ? '公园已移到周日，这条旧通知的调整已失效。' : '这天的安排后来又改过，这条旧通知的调整已失效。') : x.kind === 'undone' ? '市集仍是 17:30 到，可能赶不上收摊。' : '公园改到 17:20，14:00 的美术馆预约不受影响。'}</p></div></div>
      <div class="ft"><span class="st2"><img src="assets/m8-ic-ai15-${old ? 'gray' : 'coral'}.svg" width="15" height="15" alt="">${st}</span><span class="acts">${acts}</span></div></div>`;
  }
  if (x.id === 'org') {
    const n = x.g.atts?.length || 7, places = x.g.res?.places?.length || x.g.places || 14;
    return `<div class="ntit" data-nt-id="org"><span class="ic g"><img src="assets/m8-ic-check22.svg" width="22" height="22" alt=""></span>
      <div class="bd"><div class="tt"><b>${n} 篇攻略整理好了</b><time>3 小时前</time></div><p>${places} 个地点，市集时间需要你核对</p>
      <div class="ntthumbs"><img src="assets/p-hepan.jpg" alt=""><img src="assets/p-gushan.jpg" alt=""><img src="assets/p-meishuguan.jpg" alt=""><button class="ntbtn s" data-na="org">去看看</button></div></div></div>`;
  }
  return `<button class="ntit ntrec" data-nt-id="rec" data-na="rec"><img src="${esc(x.r.img)}" alt=""><div class="bd"><div class="tt"><b>新推荐：${esc(x.r.title)}</b></div><p>${esc((x.r.tag || '清晨散步'))} · 距你 ${x.r.km} km · 昨天</p></div>${x.unread ? '<i class="ntdot" aria-label="未读"></i>' : ''}</button>`;
}
function updBell() { try { $('bellDot').hidden = !ntItems().some(x => x.unread); } catch {} }
function drawNoti() {
  const all = ntItems(), f = S.ntTab;
  document.querySelectorAll('#ntTabs [data-nt]').forEach(b => b.setAttribute('aria-selected', b.dataset.nt === f));
  const list = all.filter(x => f === 'all' || x.cat.split(' ').includes(f));
  const today = list.filter(x => x.day === 'today'), early = list.filter(x => x.day === 'early');
  let h = '';
  if (today.length) h += `<h2 class="nth">今天</h2>${today.map(ntRender).join('')}`;
  if (early.length) h += `${today.length ? '<i class="ntsep"></i>' : ''}<h2 class="nth">更早</h2>${early.map(ntRender).join('')}`;
  $('ntList').innerHTML = h || '<p class="ntnone">这里暂时没有通知。</p>';
  $('ntAll').disabled = !all.some(x => x.unread);
}
// 收摊时间变化是演示数据：第一次打开通知时算「刚发生」，先把行程真的调好，再告诉用户
function mkArrive() {
  const st = ntState(), i = S.trips.findIndex(t => t.id === 't-oldnorth'); if (st.mkSeen || i < 0 || qs.get('noti') === 'stale') return;
  const T = structuredClone(S.trips[i]), names = T.json.trip.days[0]?.stops.map(s => s.name).join('|');
  if (!T.json._mk) { if (names !== PMAPS.d1.names.join('|') || !mkApply(T)) return; S.trips[i] = T; store.set('trips', S.trips); }
  st.mkSeen = true; ntSave(st);
}
function openNoti() { mkArrive(); drawNoti(); show('s-noti'); $('s-noti').scrollTop = 0; }
$('bell').addEventListener('click', openNoti);
$('ntTabs').addEventListener('click', e => { const b = e.target.closest('[data-nt]'); if (!b) return; S.ntTab = b.dataset.nt; drawNoti(); });
$('ntAll').addEventListener('click', () => { const st = ntState(); st.read = ntItems().map(x => x.id); ntSave(st); drawNoti(); toast('都标为已读了'); });
$('ntList').addEventListener('click', e => {
  const b = e.target.closest('[data-na]'); if (!b) return;
  const a = b.dataset.na, items = ntItems(), st = ntState();
  const read = id => { if (!st.read.includes(id)) st.read.push(id); ntSave(st); };
  if (a === 'trip') { read('dep'); openPre(items.find(x => x.id === 'dep').T); }
  else if (a === 'cur') { const T = items.find(x => x.id === 'mk').T, k = tDays(T).findIndex(d => d.stops.some(s => /河畔市集/.test(s.name))) + 1; openTripView(T); S.plan.tab = k; drawPlan(); }
  else if (a === 'undo') { openTripView(items.find(x => x.id === 'mk').T); undoMarket(); }
  else if (a === 'ok') { st.mkOk = true; ntSave(st); drawNoti(); toast('好的，就按调整后的走'); }
  else if (a === 'org') { const g = items.find(x => x.id === 'org').g; stack = ['s-home', 's-noti']; openRes(g); }
  else if (a === 'rec') { read('rec'); openDetail(items.find(x => x.id === 'rec').r); }
});

/* ---------- 09 收藏的推荐（M-3 / M-3b） ---------- */
let fvUndoT = null, fvLast = null;
function drawFavs() {
  const list = [...S.favs].map(recById).filter(Boolean);
  $('fvList').innerHTML = list.length ? list.map((r, i) => `${i ? '<i class="fvsep"></i>' : ''}<div class="fvc" data-fv="${r.id}">
    <button class="cv" data-fv-open aria-label="${esc(r.listTitle || r.title)}">${imgTag(r.img)}<span class="tag">演示数据</span></button>
    <button class="ht" data-fv-off aria-label="取消收藏"><i><img src="assets/m8-ic-heart20c.svg" width="20" height="20" alt=""></i></button>
    <div class="ft"><div><b>${esc(r.listTitle || r.title)}</b><small>${esc(r.span)} · ${r.stops.length} 个地点 · ${esc(distText(r).split(' · ')[0])}</small></div>
    <button class="go" data-fv-go><img src="assets/m8-ic-ai16w.svg" width="16" height="16" alt="">交给拾途</button></div></div>`).join('')
    : '<div class="fvnone">还没有收藏。首页推荐卡片右上角的心形可以收藏。<button class="bigbtn" id="fvHome">去首页看看</button></div>';
}
$('fvList').addEventListener('click', e => {
  if (e.target.closest('#fvHome')) { stack = ['s-home']; render('s-home'); return; }
  const c = e.target.closest('[data-fv]'); if (!c) return; const r = recById(c.dataset.fv);
  if (e.target.closest('[data-fv-off]')) {
    S.favs.delete(r.id); store.set('favs', [...S.favs]); fvLast = r.id; drawFavs(); drawHome(); drawList();
    $('fvUndoT').textContent = `已取消收藏「${r.listTitle || r.title}」`; $('fvUndo').hidden = false;
    clearTimeout(fvUndoT); fvUndoT = setTimeout(() => { $('fvUndo').hidden = true; }, 5000); return;
  }
  if (e.target.closest('[data-fv-go]')) { generate({ rec: r }); return; }
  openDetail(r);
});
$('fvUndoB').addEventListener('click', () => { if (!fvLast) return; S.favs.add(fvLast); store.set('favs', [...S.favs]); fvLast = null; $('fvUndo').hidden = true; drawFavs(); drawHome(); drawList(); toast('已恢复收藏'); });

/* ---------- 09 导出行程（M-4 / M-4b / M-4c） ---------- */
const EX = { trip: null, fmt: 'img', failed: false, busy: false, failOnce: qs.get('export') === 'fail' };
const FMT = {
  img: { n: '长图', info: '长图含每日路线、站点和配图，不含私人返程地址。', fail: '请检查相册写入权限。' },
  ics: { n: '日历', info: '每一站是一条日程，带地址和预约提醒，可以导入手机日历。', fail: '请检查文件保存权限。' },
  pdf: { n: 'PDF', info: 'PDF 含每日路线、站点和配图，适合打印或发给同行人。', fail: '请检查文件保存权限。' }
};
function openExport(T) {
  const all = [...S.trips, ...(S.past || [])];
  EX.trip = T ? (all.find(t => t.id === T.id) || T) : all[0] || null; EX.failed = false;
  drawExport(); show('s-export'); $('s-export').scrollTop = 0;
}
function drawExport() {
  const all = [...S.trips, ...(S.past || [])], T = EX.trip, empty = !T;
  $('exMain').hidden = empty; $('exEmpty').hidden = !empty;
  if (empty) { $('exGo').innerHTML = '<img src="assets/ic-ai18-white4.svg" width="18" height="18" alt="">交给拾途排'; $('exGo').disabled = false; return; }
  const list = all.some(t => t.id === T.id) ? all : [T, ...all];
  $('exTrips').innerHTML = list.slice(0, 6).map(t => { const ds = tDays(t), on = t.id === T.id;
    return `<button class="extc" role="radio" data-ex="${esc(t.id)}" aria-checked="${on}">${imgTag(tripCover(t))}<div><b>${esc(t.title)}</b><small>${esc(rangeTxt(ds))} · ${ds.length > 1 ? `${ds.length} 天 ` : ''}${nStops(ds)} 站</small></div><span class="rd">${on ? '<img src="assets/ic-check14-white.svg" width="14" height="14" alt="">' : ''}</span></button>`; }).join('');
  const ds = tDays(T), firsts = ds.map(d => d.stops[0]?.img).filter(Boolean), ims = [...new Set(ds.flatMap(d => d.stops.map(s => s.img)))];
  $('exPvC').src = tripCover(T); $('exPvA').src = ims[1] || ims[0] || tripCover(T); $('exPvB').src = firsts[1] || ims[2] || ims[0] || tripCover(T);
  // 日历预览：当月格子，行程那几天标蓝
  const d0 = new Date(ds[0].date + 'T12:00:00'), lead = (new Date(d0.getFullYear(), d0.getMonth(), 1).getDay() + 6) % 7, days = new Set(ds.map(d => +d.date.slice(8)));
  const cells = []; for (let i = 0; i < 35; i++) { const day = i - lead + 1; cells.push(`<i${days.has(day) ? ' class="on"' : ''}></i>`); }
  $('exGrid').innerHTML = cells.join('');
  document.querySelectorAll('#exFmts [data-fmt]').forEach(b => b.setAttribute('aria-checked', b.dataset.fmt === EX.fmt));
  const F = FMT[EX.fmt];
  $('exInfo').textContent = F.info;
  $('exErr').hidden = !EX.failed; $('exErrT').textContent = `${F.n}未能保存`; $('exErrD').textContent = `${F.fail}\n已保留所选行程和格式，可以直接重试。`;
  $('exGo').innerHTML = `<img src="assets/m8-ic-dl18w.svg" width="18" height="18" alt="">${EX.busy ? '正在生成…' : EX.failed ? '重新导出' : `导出${F.n}`}`;
  $('exGo').disabled = EX.busy;
}
$('exTrips').addEventListener('click', e => { const b = e.target.closest('[data-ex]'); if (!b) return; EX.trip = [...S.trips, ...(S.past || [])].find(t => t.id === b.dataset.ex) || EX.trip; EX.failed = false; drawExport(); });
$('exFmts').addEventListener('click', e => { const b = e.target.closest('[data-fmt]'); if (!b) return; EX.fmt = b.dataset.fmt; EX.failed = false; drawExport(); });
$('exGo').addEventListener('click', async () => {
  if (!EX.trip) { openAsk(); return; }
  if (EX.busy) return;
  EX.busy = true; drawExport();
  const T = EX.trip, name = String(T.title).replace(/[\\/:*?"<>|\s·]+/g, '') || '拾途行程';
  try {
    if (EX.failOnce) { EX.failOnce = false; throw { code: 'demo' }; }
    let file;
    if (EX.fmt === 'ics') file = { filename: `${name}.ics`, data: new Blob([tripIcs(T)], { type: 'text/calendar' }) };
    else { const c = await tripCanvas(T); file = EX.fmt === 'img' ? { filename: `${name}.png`, data: await new Promise(r => c.toBlob(r, 'image/png')) } : { filename: `${name}.pdf`, data: await canvasPdf(c) }; }
    const r = await saveFile(file);
    EX.busy = false;
    if (r === 'declined') { drawExport(); toast('你取消了保存，行程和格式都还在'); return; }
    EX.failed = false; back(); toast(`${FMT[EX.fmt].n}已保存`, 2600);
  } catch (err) {
    EX.busy = false; EX.failed = true; drawExport(); $('s-export').scrollTop = 9999;
  }
});
async function saveFile({ filename, data }) {
  if (window.claude?.use) {
    const dl = await window.claude.use('downloads');
    if (!dl) throw { code: 'unavailable' };
    try { await dl.save({ filename, data }); return 'saved'; } catch (e) { if (e?.code === 'declined') return 'declined'; throw e; }
  }
  // 从主屏幕打开时没有浏览器的下载栏，改用系统分享面板（可存到相册、文件或日历）
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) {
    const files = [new File([data], filename, { type: data.type })];
    if (navigator.canShare?.({ files })) {
      try { await navigator.share({ files }); return 'saved'; } catch (e) { if (e?.name === 'AbortError') return 'declined'; }
    }
  }
  const u = URL.createObjectURL(data), a = document.createElement('a');
  a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  return 'saved';
}
function tripIcs(T) {
  const ds = tDays(T), pad = n => String(n).padStart(2, '0'), stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const dt = (date, hm) => `${date.replace(/-/g, '')}T${hm.split(':').map(pad).join('')}00`;
  const tx = s => String(s || '').replace(/\\/g, '\\\\').replace(/[,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
  const ev = [];
  ds.forEach((d, k) => d.stops.forEach((s, i) => {
    const note = [s._sub || s.sub, s.tip?.t, s.remind].filter(Boolean).join(' · ');
    ev.push(['BEGIN:VEVENT', `UID:${T.id}-${k}-${i}@shitu.demo`, `DTSTAMP:${stamp}`, `DTSTART;TZID=Asia/Shanghai:${dt(d.date, s.arrive)}`, `DTEND;TZID=Asia/Shanghai:${dt(d.date, s.leave || s.arrive)}`,
      `SUMMARY:${tx(`${s.name} · ${T.title}`)}`, `LOCATION:${tx(s.area || d.area || '')}`, `DESCRIPTION:${tx(`D${k + 1} 第 ${i + 1} 站${note ? ' · ' + note : ''}（拾途演示数据）`)}`,
      ...(s.tip?.k === 'needs_you' ? ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + tx(`${s.name}：${s.tip.t}`), 'TRIGGER:-P1D', 'END:VALARM'] : []), 'END:VEVENT'].join('\r\n'));
  }));
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//shitu//demo//CN', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${tx(T.title)}`, 'BEGIN:VTIMEZONE', 'TZID:Asia/Shanghai', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0800', 'TZOFFSETTO:+0800', 'TZNAME:CST', 'END:STANDARD', 'END:VTIMEZONE', ...ev, 'END:VCALENDAR', ''].join('\r\n');
}
const loadImg = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
function coverDraw(g, im, x, y, w, h, rad) {
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, rad); g.clip();
  if (im) { const s = Math.max(w / im.width, h / im.height), iw = im.width * s, ih = im.height * s; g.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); }
  else { g.fillStyle = '#F6F8FC'; g.fillRect(x, y, w, h); }
  g.restore();
}
async function tripCanvas(T) {
  const ds = tDays(T), W = 1080, P = 64, F = '"PingFang SC","Noto Sans SC","Microsoft YaHei",sans-serif';
  let H = P + 540 + 40 + 72 + 48 + 40; ds.forEach(d => { H += 90 + d.stops.length * 176; }); H += 120;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  const srcs = [tripCover(T), ...ds.flatMap(d => d.stops.map(s => s.img))], ims = {};
  await Promise.all([...new Set(srcs)].map(async s => { ims[s] = await loadImg(s); }));
  let y = P; coverDraw(g, ims[tripCover(T)], P, y, W - 2 * P, 540, 40); y += 540 + 64;
  g.fillStyle = '#101828'; g.font = `700 60px ${F}`; g.fillText(T.title, P, y + 40); y += 72;
  g.fillStyle = '#526178'; g.font = `400 32px ${F}`; g.fillText(`${rangeTxt(ds)} · ${ds.length > 1 ? `${ds.length} 天 ` : ''}${nStops(ds)} 站`, P, y + 30); y += 88;
  ds.forEach((d, k) => {
    g.fillStyle = '#E4E7EC'; g.fillRect(P, y, W - 2 * P, 2); y += 34;
    g.fillStyle = '#1D54CC'; g.font = `500 36px ${F}`; g.fillText(`D${k + 1} · ${mmdd(d.date)} ${d.weekday || ''}`, P, y + 30); y += 56;
    d.stops.forEach((s, i) => {
      coverDraw(g, ims[s.img], P, y, 144, 144, 24);
      g.fillStyle = '#101828'; g.font = `500 38px ${F}`; g.fillText(`${s.arrive}  ${s.name}`, P + 176, y + 50);
      g.fillStyle = '#667085'; g.font = `400 28px ${F}`; const sub = String(s._sub || s.sub || s.type || '').slice(0, 26); g.fillText(sub, P + 176, y + 98);
      if (s.tip?.t) { g.fillStyle = s.tip.k === 'needs_you' ? '#FF7A59' : '#1D54CC'; g.font = `500 26px ${F}`; g.fillText(String(s.tip.t).slice(0, 24), P + 176, y + 136); }
      y += 176;
    });
  });
  g.fillStyle = '#98A2B3'; g.font = `400 26px ${F}`; g.fillText('拾途 · 演示数据，地点和时间不对应真实商家', P, y + 50);
  return c;
}
// 把长图包成单页 PDF（JPEG 原样嵌入，不需要第三方库）
async function canvasPdf(c) {
  const jpg = new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9))).arrayBuffer());
  const pw = 595.28, ph = +(pw * c.height / c.width).toFixed(2), enc = new TextEncoder(), parts = [], offs = [];
  let len = 0; const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, body, stream) => { offs[n] = len; push(`${n} 0 obj\n${body}\n`); if (stream) { push('stream\n'); push(stream); push('\nendstream\n'); } push('endobj\n'); };
  push('%PDF-1.4\n'); push(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));
  const content = enc.encode(`q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`);
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  obj(4, `<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>`, jpg);
  obj(5, `<< /Length ${content.length} >>`, content);
  const xref = len;
  push(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map(n => String(offs[n]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

/* ---------- 原生 App 式滚动：每页顶栏固定，滑动后变不透明 ---------- */
document.querySelectorAll('.scr').forEach(scr => {
  const nav = scr.querySelector('header.nav, header.gnav'); if (!nav || nav.closest('.sheet')) return;
  const pos = getComputedStyle(nav).position;
  if (pos === 'static' || pos === 'relative') {  // 原来占位的顶栏，留一个同高的空位
    const pad = document.createElement('div'); pad.className = 'pinpad'; pad.style.height = `calc(var(--st) + ${nav.offsetHeight}px)`;
    nav.before(pad);
  }
  nav.classList.add('pin');
  if (nav.parentElement !== scr) scr.prepend(nav);  // 挪到页面最外层，下拉时不跟内容一起移动
  const photo = scr.querySelector(':scope > .hero, :scope > .cover, :scope > .ghero');
  const at = () => photo ? Math.max(4, photo.offsetHeight - nav.getBoundingClientRect().bottom + scr.getBoundingClientRect().top - 60) : 4;
  const fades = [...scr.querySelectorAll(':scope > .hero > .greet, :scope > .cover > .hl, :scope > .cover > h1, :scope > .cover > .dmeta, :scope > .cover > .wbox')];
  const upd = () => { const y = scr.scrollTop; scr.classList.toggle('solid', y > at()); bgSet(scr, y);
    fades.forEach(el => el.style.opacity = y > 0 ? Math.max(0, 1 - y / 110) : ''); };
  scr.addEventListener('scroll', upd, { passive: true }); upd();
});
/* 顶部背景图固定不动：图片反向位移抵消滚动，并从下往上裁掉，看起来是内容从图上滑过去；下拉时图片往下拉伸填满 */
function bgLayers(scr) {
  if (!scr._bg) scr._bg = [...scr.querySelectorAll(':scope > .hero > .hero-img, :scope > .cover > img, :scope > .cover > .fade, :scope > .ghero, :scope > .skyhead')];
  return scr._bg;
}
function bgSet(scr, y, pull = 0) {
  bgLayers(scr).forEach(el => {
    const H = el.offsetHeight || 1, inMover = el.parentElement !== scr;
    if (pull > 0) {
      el.style.transformOrigin = '50% 0'; el.style.clipPath = '';
      el.style.transform = `translateY(${inMover ? -pull : 0}px) scale(${(H + pull) / H})`;
    } else {
      const k = Math.max(0, Math.min(y, H));
      el.style.transform = k ? `translateY(${k}px)` : ''; el.style.clipPath = k ? `inset(0 0 ${k}px 0)` : '';
    }
  });
}
document.querySelectorAll('.scr').forEach(scr => { const l = bgLayers(scr); l.forEach(el => el.classList.add('bgfix')); if (l.length) scr.classList.add('hasbg'); });

/* ---------- 下拉刷新（中间内容区下拉，顶栏不动，iOS 系统样式菊花） ---------- */
(() => {
  const ptr = document.createElement('div'); ptr.className = 'ptr'; ptr.setAttribute('aria-hidden', 'true');
  ptr.innerHTML = Array.from({ length: 8 }, (_, i) => `<i style="transform:rotate(${i * 45}deg)"></i>`).join('');
  $('app').append(ptr);
  const ticks = [...ptr.children], TRIG = 64, HOLD = 52;
  let scr = null, cur = null, y0 = 0, pull = 0, busy = false, parts = [];
  const movers = s => [...s.children].filter(el => !el.classList.contains('pin') && !el.classList.contains('bgfix') && getComputedStyle(el).position !== 'fixed');
  function paint(d) {
    parts.forEach(el => el.style.transform = d ? `translateY(${d}px)` : '');
    if (cur) bgSet(cur, 0, d);
    const k = Math.min(1, d / TRIG);
    ptr.style.opacity = d > 4 ? 1 : 0; ptr.style.marginTop = `${Math.max(6, d / 2 - 14)}px`;
    ticks.forEach((t, i) => t.style.opacity = busy ? (0.25 + 0.75 * ((i + 1) / 8)) : (k * 8 > i ? 0.25 + 0.75 * ((i + 1) / 8) : 0));
  }
  function refresh(id) {
    if (id === 's-home') { UORDER = null; drawHome(); drawWx(); $('homeCards').scrollLeft = 0; }
    else if (id === 's-list') drawList();
    else render(id);
  }
  document.addEventListener('touchstart', e => {
    if (busy || e.touches.length > 1) return;
    const s = e.target.closest('.scr.on'); if (!s || e.target.closest('.pin, .sheet, .cards, .chips, .fchips, .days, input, textarea')) return;
    if (s.scrollTop > 0) return;
    scr = cur = s; y0 = e.touches[0].clientY; pull = 0; parts = movers(s);
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!scr || busy) return;
    const dy = e.touches[0].clientY - y0;
    if (dy <= 0 || scr.scrollTop > 0) { if (pull) { pull = 0; paint(0); } return; }
    e.preventDefault();
    pull = dy < TRIG ? dy * 0.6 : TRIG * 0.6 + (dy - TRIG) * 0.3;
    scr.classList.add('pulling'); paint(pull);
  }, { passive: false });
  document.addEventListener('touchend', () => {
    if (!scr || busy) return;
    const s = scr; scr = null; s.classList.remove('pulling'); s.classList.add('ptrback');
    if (pull < TRIG * 0.6) { pull = 0; paint(0); ptr.style.opacity = 0; setTimeout(() => s.classList.remove('ptrback'), 320); return; }
    busy = true; pull = HOLD; paint(HOLD); ptr.classList.add('spin');
    setTimeout(() => {
      refresh(s.id); busy = false; ptr.classList.remove('spin'); paint(0); ptr.style.opacity = 0;
      setTimeout(() => s.classList.remove('ptrback'), 320);
    }, 900);
  });
})();

/* ---------- 启动 ---------- */
drawLoc();
updBell();
render('s-home');
AI.channel();

/* ---------- 首页弹窗：新人福利（898:55） ----------
   首次进首页弹一次；之后从首次进入的时间算，每满 12 小时一个周期，每个周期进首页最多弹一次。
   「立即领取」→ 交给拾途；× 关闭。?promo=1 强制弹，?promo=off 不弹。 */
var PROMO_GAP = 12 * 3600 * 1000, PROMO_VER = '20261223-2';
/* 次数限制只在公开网址（github.io）生效；测试版（Artifact、本地）每次打开都弹一次，切回首页不重复弹 */
var PROMO_LIMIT = /\.github\.io$/.test(location.hostname), promoOpen = false;
function promoDue() {
  const q = new URLSearchParams(location.search).get('promo');
  if (q === 'off') return false;
  // 改 PROMO_VER 就是让所有用户重新弹一次（12 小时周期从这次重新算），不动别的本地数据
  if (store.get('promoVer', '') !== PROMO_VER) { store.set('promoVer', PROMO_VER); store.set('promoFirst', 0); store.set('promoPeriod', -1); }
  if (!PROMO_LIMIT) return promoOpen ? false : (promoOpen = true);
  const now = Date.now(); let first = store.get('promoFirst', 0);
  if (!first) { first = now; store.set('promoFirst', first); }
  const period = Math.floor((now - first) / PROMO_GAP);
  if (q === '1') return true;
  if (store.get('promoPeriod', -1) >= period) return false;
  store.set('promoPeriod', period); return true;
}
// 免费次数要等代理接通才有；没接通就只说能做到的：看一条示例
const promoFree = AI.hasProxy;
if (!promoFree) { $('promo').classList.add('nofree'); $('pmSub').textContent = '不用注册，几秒看完'; $('pmTitle').textContent = '看看拾途怎么排'; $('promoGo').textContent = '立即查看'; }
else $('promo').setAttribute('aria-label', '新人福利');
function promoDemo() {
  const O = D.OLDTOWN, st = parseReq(O.req);
  runGenerate({ sample: true, ask: { req: O.req, atts: [{ id: 'demo', ...O.att }], cond: { ...st, time: '周六' }, date: null, ret: st.ret, retPlace: null, demoOnly: true } });
}
function promoFit() { const box = $('app').getBoundingClientRect(); $('promo').style.setProperty('--pmk', Math.min(1, (box.width - 12) / 375, (box.height - 40) / 520)); }
var promoT = 0;
function maybePromo() {
  clearTimeout(promoT);
  promoT = setTimeout(() => {
    if (!$('s-home').classList.contains('on') || document.querySelector('.sheet.on') || !$('promo').hidden) return;
    if (!promoDue()) return;
    promoFit(); $('promo').hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => $('promo').classList.add('on')));
  }, 700);
}
function closePromo(then) { const p = $('promo'); p.classList.remove('on'); setTimeout(() => { p.hidden = true; then?.(); }, 250); }
$('promoX').addEventListener('click', () => closePromo());
$('promoGo').addEventListener('click', () => closePromo(promoFree ? openAsk : promoDemo));
if ($('s-home').classList.contains('on')) maybePromo();
})();
