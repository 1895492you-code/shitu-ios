/* 拾途 · 推荐后台
 * 数据：清单 + 照片（dataURL）存在本机 IndexedDB（recs-db.js），App 同一浏览器里优先读它。
 * 发布：① GitHub Contents API 直接提交 recs/recs.js 和新照片；② 导出 recs.zip 手动替换。
 */
(() => {
const DB = window.SHITU_RECDB, $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TAGS = ['周末两天', '雨天', '看日落', '市集'];
let list = [], avatars = [], from = 'file', oldDraft = null, removed = [], edit = null, photo = null, tags = [];
let toastT;
function toast(m, ms = 2600) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
const newId = () => 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

/* ---------- 本机读写 ---------- */
async function load() {
  const c = await DB.current(); list = c.list; avatars = c.avatars || []; from = c.from; oldDraft = c.stale ? c.draft : null;
  $('staleBar').hidden = !oldDraft;
  if (oldDraft) $('staleTxt').textContent = `线上已经发布了新的推荐清单（${list.length} 条）。这台设备上还有一份之前没发布的草稿（${oldDraft.length} 条），现在先显示线上版本。`;
  removed = (await DB.get('removed')) || [];
  draw(); drawAv(); aiStat();
}
async function save() {
  try { if (from !== 'local' || oldDraft) await DB.set('base', DB.fileVer()); oldDraft = null; $('staleBar').hidden = true;
    await DB.set('list', list); await DB.set('avatars', avatars); await DB.set('removed', removed); from = 'local'; draw(); drawAv(); aiStat(); return true; }
  catch (e) { toast('存不进本机：' + (e.message || e) + '。可能是浏览器无痕模式或空间满了', 4200); return false; }
}

/* ---------- 表单 ---------- */
$('fTags').innerHTML = TAGS.map(t => `<button type="button" data-t="${t}" aria-pressed="false">${t}</button>`).join('');
$('fTags').addEventListener('click', e => {
  const b = e.target.closest('[data-t]'); if (!b) return;
  const t = b.dataset.t; tags = tags.includes(t) ? tags.filter(x => x !== t) : [...tags, t];
  b.setAttribute('aria-pressed', tags.includes(t));
});
function setPhoto(src) {
  photo = src;
  $('drop').querySelector('img')?.remove();
  if (src) { const im = new Image(); im.src = src; im.alt = ''; $('drop').append(im); }
}
function resetForm() {
  edit = null; setPhoto(null); tags = [];
  $('fName').value = $('fCity').value = $('fNote').value = '';
  $('fTags').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', 'false'));
  $('fTitle').textContent = '加一条推荐'; $('fSave').textContent = '保存到本机'; $('fCancel').hidden = true;
  draw();
}
function startEdit(id) {
  const e = list.find(x => x.id === id); if (!e) return;
  edit = id; setPhoto(e.photo); tags = [...(e.tags || [])];
  $('fName').value = e.name || ''; $('fCity').value = e.city || ''; $('fNote').value = e.note || '';
  $('fTags').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', tags.includes(b.dataset.t)));
  $('fTitle').textContent = '修改「' + e.name + '」'; $('fSave').textContent = '保存修改'; $('fCancel').hidden = false;
  draw(); scrollTo({ top: 0, behavior: 'smooth' });
}
// 照片缩到长边 1600、转 JPEG，避免手机原图太大
function readImage(file) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', 0.85));
    };
    im.onerror = () => { URL.revokeObjectURL(url); no(new Error('读不了这张图。iPhone 的 HEIC 请先转成 JPG，或用 Safari 打开后台')); };
    im.src = url;
  });
}
async function pick(file) {
  if (!file) return;
  if (!/^image\//.test(file.type) && !/\.(heic|heif)$/i.test(file.name)) return toast('请选图片文件');
  try { setPhoto(await readImage(file)); } catch (e) { toast(e.message, 4000); }
}
const drop = $('drop');
drop.addEventListener('click', () => $('file').click());
drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('file').click(); } });
$('file').addEventListener('change', e => { pick(e.target.files[0]); e.target.value = ''; });
drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); pick(e.dataTransfer.files[0]); });

$('fSave').addEventListener('click', async () => {
  const name = $('fName').value.trim();
  if (!photo) return toast('先选一张照片');
  if (!name) { $('fName').focus(); return toast('填一下地点名称'); }
  const base = { name, city: $('fCity').value.trim(), note: $('fNote').value.trim(), tags: [...tags] };
  if (edit) {
    const e = list.find(x => x.id === edit);
    if (photo !== e.photo) { if (e.file && !e.pending) removed.push(e.file); Object.assign(e, { photo, file: `recs/photos/${e.id}-${Date.now().toString(36)}.jpg`, pending: true }); }
    Object.assign(e, base);
  } else {
    const id = newId();
    list.unshift({ id, ...base, photo, file: `recs/photos/${id}.jpg`, pending: true });
  }
  const was = edit;
  if (await save()) { toast(was ? '已保存修改' : `已加上「${name}」，App 首页能看到了`); resetForm(); }
});
$('fCancel').addEventListener('click', resetForm);

/* ---------- 列表 ---------- */
let armed = null, armT;
function arm(btn, key, label) {
  if (armed === key) { armed = null; return true; }
  armed = key; btn.textContent = label; clearTimeout(armT);
  armT = setTimeout(() => { armed = null; draw(); }, 3000);
  return false;
}
function draw() {
  $('srcTag').className = 'src' + (from === 'local' ? ' local' : '');
  $('srcTag').textContent = from === 'local' ? '正在用本机草稿' : '正在用 recs/recs.js';
  $('cnt').textContent = `${list.length} 条 · 首页每次随机挑最多 8 条`;
  $('list').innerHTML = list.map((e, i) => `<div class="it${edit === e.id ? ' edit' : ''}">
    <img src="${esc(e.photo)}" alt="">
    <div><b>${esc(e.name)}${e.pending ? '<span class="bd">照片未发布</span>' : ''}${detBadge(e)}</b>
      <small>${esc([e.city, (e.tags || []).join('、')].filter(Boolean).join(' · ') || '只在「全部」里')}</small>
      ${e.note ? `<small>${esc(e.note)}</small>` : ''}</div>
    <div class="ops"><button data-up="${i}" aria-label="上移" ${i ? '' : 'disabled'}>↑</button><button data-ed="${e.id}">修改</button><button data-del="${e.id}">删除</button>${genBtn(e)}</div>
    ${openDet === e.id && e.detail ? detForm(e) : ''}
  </div>`).join('') || '<p class="empty">还没有推荐。上面加一条，首页就会显示；一条都没有时首页用内置示例。</p>';
}
$('list').addEventListener('click', async ev => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.ed) return startEdit(b.dataset.ed);
  if (b.dataset.gen) return genOne(list.find(x => x.id === b.dataset.gen));
  if (b.dataset.det) { openDet = openDet === b.dataset.det ? null : b.dataset.det; draw(); return; }
  if (b.dataset.dsave) return saveDet(b.dataset.dsave);
  if (b.dataset.dregen) return genOne(list.find(x => x.id === b.dataset.dregen), true);
  if (b.dataset.ddel) {
    const e = list.find(x => x.id === b.dataset.ddel);
    if (!arm(b, 'dd' + e.id, '再点删掉')) return;
    delete e.detail; delete e.dsig; delete e.trip; openDet = null; if (await save()) toast('已删掉预先生成的详情，App 会改成现场生成');
  }
  if (b.dataset.up) { const i = +b.dataset.up; [list[i - 1], list[i]] = [list[i], list[i - 1]]; await save(); return; }
  if (b.dataset.del) {
    const e = list.find(x => x.id === b.dataset.del);
    if (!arm(b, 'del' + e.id, '再点删除')) return;
    list = list.filter(x => x !== e); if (e.file && !e.pending) removed.push(e.file);
    if (edit === e.id) resetForm();
    if (await save()) toast(`已删除「${e.name}」`);
  }
});

/* ---------- 用户头像 ---------- */
let avGender = '女';
function drawAv() {
  const nf = avatars.filter(a => a.gender === '女').length, nm = avatars.length - nf;
  $('avCnt').textContent = `${avatars.length} 张 · 女 ${nf} / 男 ${nm}`;
  $('avList').innerHTML = avatars.map(a => `<div class="av"><img src="${esc(a.photo)}" alt=""><span class="g ${a.gender === '男' ? 'm' : 'f'}">${esc(a.gender)}${a.pending ? ' · 未发布' : ''}</span>
    <div class="ops"><button data-avg="${a.id}">改成${a.gender === '男' ? '女' : '男'}</button><button data-avdel="${a.id}">删除</button></div></div>`).join('')
    || '<p class="empty">还没有头像。没有头像时，App 里显示名字的第一个字。</p>';
}
// 裁成正方形 400px
function squareImage(file) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => { const s = Math.min(im.naturalWidth, im.naturalHeight), c = document.createElement('canvas'); c.width = c.height = 400;
      c.getContext('2d').drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, 400, 400); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.88)); };
    im.onerror = () => { URL.revokeObjectURL(url); no(new Error('读不了这张图，换成 JPG 或 PNG 试试')); };
    im.src = url;
  });
}
$('avAddF').addEventListener('click', () => { avGender = '女'; $('avFile').click(); });
$('avAddM').addEventListener('click', () => { avGender = '男'; $('avFile').click(); });
$('avFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const photo = await squareImage(f), id = 'a' + Date.now().toString(36);
    avatars.push({ id, photo, gender: avGender, file: `recs/avatars/${id}.jpg`, pending: true });
    if (await save()) toast(`已加一张${avGender}生头像，发布后新用户就可能分到它`); }
  catch (err) { toast(err.message, 4000); }
});
$('avList').addEventListener('click', async ev => {
  const b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.avg) { const a = avatars.find(x => x.id === b.dataset.avg); a.gender = a.gender === '男' ? '女' : '男'; await save(); return; }
  if (b.dataset.avdel) {
    const a = avatars.find(x => x.id === b.dataset.avdel);
    if (!arm(b, 'av' + a.id, '再点删除')) return;
    avatars = avatars.filter(x => x !== a); if (a.file && !a.pending) removed.push(a.file);
    if (await save()) toast('已删除。已经分到这张头像的用户，下次打开会重新随机一张');
  }
});

/* ---------- 预先生成详情 ---------- */
// 用当前能用的 AI 通道（claude.ai 里是订阅自带的 Claude，Pages / 本地用填好的 key）生成，存进清单，发布后 App 直接用
const AI = window.ShituAI;
let openDet = null, busy = new Set(), batch = false;
const stale = e => e.detail && e.dsig !== DB.sig(e);
function detBadge(e) {
  if (busy.has(e.id)) return '<span class="bd">生成中…</span>';
  if (!e.detail) return '';
  return stale(e) ? '<span class="bd old">资料改过，建议重新生成</span>' : '<span class="bd ok">详情已生成</span>';
}
function genBtn(e) {
  if (busy.has(e.id)) return '<button disabled>生成中…</button>';
  return e.detail ? `<button data-det="${e.id}">${openDet === e.id ? '收起详情' : '看 / 改详情'}</button>` : `<button class="gen" data-gen="${e.id}">生成详情</button>`;
}
const STOP_HINT = '每行一站：名称 | 类型 | 停留分钟 | 从上一站过来的分钟 | 营业时间 | 提示';
const stopLines = d => (d.stops || []).map(x => [x.name, x.type, x.stay, x.leg, x.open, x.tip].map(v => String(v ?? '').replace(/\|/g, '／')).join(' | ')).join('\n');
function detForm(e) {
  const d = e.detail, v = k => esc(d[k] ?? ''), f = (k, l) => `<label>${l}<input type="text" data-k="${k}" value="${v(k)}"></label>`;
  return `<div class="det" data-form="${e.id}">
    <p class="hd">App 打开这条推荐时直接显示下面的内容，不需要连 Claude。改完点「保存」，再到下面发布。</p>
    ${f('hl', '一句话亮点')}
    <label>为什么推荐<textarea data-k="why" rows="3">${v('why')}</textarea></label>
    <div class="two">${f('how', '怎么去')}${f('best', '最佳时间')}</div>
    <div class="two">${f('ticket', '门票')}<label>时长<select data-k="span">${['半天', '一天', '两天'].map(x => `<option${d.span === x ? ' selected' : ''}>${x}</option>`).join('')}</select></label></div>
    <div class="two">${f('cost', '人均花费（元）')}${f('walk', '步行公里')}</div>
    ${f('cost_note', '花费说明')}
    <div class="two">${f('trip_title', '行程名')}${f('start', '出发时间')}</div>
    <label>顺路几站 <i>${STOP_HINT}</i><textarea class="stops" data-k="stops">${esc(stopLines(d))}</textarea></label>
    <div class="row"><button class="btn" data-dsave="${e.id}">保存</button><button class="btn ghost" data-dregen="${e.id}">重新生成</button><button class="btn danger" data-ddel="${e.id}">删掉详情</button></div>
  </div>`;
}
async function saveDet(id) {
  const e = list.find(x => x.id === id), box = document.querySelector(`[data-form="${id}"]`); if (!e || !box) return;
  const d = { ...e.detail };
  box.querySelectorAll('[data-k]').forEach(el => {
    const k = el.dataset.k, val = el.value.trim();
    if (k === 'stops') {
      const st = val.split('\n').map(l => l.split('|').map(x => x.trim())).filter(a => a[0]).map(([name, type, stay, leg, open, tip], i) =>
        ({ name, type: type || '地点', stay: Math.max(15, Math.round(+stay) || 60), leg: i ? Math.max(0, Math.round(+leg) || 15) : 0, open: open || '以现场为准', tip: tip || '' }));
      if (st.length) { const old = Object.fromEntries((e.detail.stops || []).map(x => [x.name, x.img])); st.forEach(x => { if (old[x.name]) x.img = old[x.name]; }); d.stops = st; }
    } else if (k === 'cost' || k === 'walk') d[k] = +val || 0;
    else d[k] = val;
  });
  if (!d.stops?.length) return toast('至少留一站');
  e.detail = d; e.dsig = DB.sig(e); e.trip = DB.tripFromDetail(e);
  if (await save()) toast('详情和行程已保存到本机，发布后 App 就用这一版');
}
// 照片缩到 800px 再发给 Claude（和 App 现场生成一致）
function small(src) {
  return new Promise(ok => {
    if (!src) return ok([]);
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => { try { const k = Math.min(1, 800 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      ok([c.toDataURL('image/jpeg', 0.82)]); } catch { ok([]); } };
    im.onerror = () => ok([]); im.src = src;
  });
}
async function genOne(e, again) {
  if (!e || busy.has(e.id)) return false;
  if (!AI || await AI.channel() === 'demo') { noAi(); return false; }
  busy.add(e.id); draw();
  let ok = false;
  try {
    const out = await AI.ask(DB.prompt(e), { images: await small(e.photo), kind: 'rec' });
    if (!out) { noAi(); }
    else if (!out.json || !Array.isArray(out.json.stops) || !out.json.stops.length) toast(`「${e.name}」生成的内容不完整，再试一次`, 3600);
    else { e.detail = out.json; e.dsig = DB.sig(e); e.trip = DB.tripFromDetail(e); openDet = batch ? openDet : e.id; ok = true; }
  } catch (err) { toast(`「${e.name}」没生成成功：${err.message || err}`, 4200); }
  busy.delete(e.id);
  if (ok) { await save(); if (!batch) toast(again ? `已重新生成「${e.name}」` : `「${e.name}」的详情生成好了，可以直接改`); } else draw();
  aiStat();
  return ok;
}
function noAi() {
  toast(AI?.hasProxy ? '没有可用的 AI 通道。填自己的 key，或在 claude.ai 里打开后台' : '还没连上 Claude：在 claude.ai 里打开后台，或在上面填 Anthropic key', 4200);
  $('aiKeyRow').hidden = false; $('aiKey').focus();
}
async function aiStat() {
  const ch = AI ? await AI.channel() : 'demo', todo = list.filter(e => !e.detail || stale(e)).length, done = list.filter(e => e.detail && !stale(e)).length;
  $('aiStat').innerHTML = ({ claude: '<b>用 claude.ai 订阅自带的 Claude 生成</b>，不需要 key。',
    api: '<b>用你填的 Anthropic key 生成</b>（只存在这台设备）。',
    proxy: '<b>用免费额度代理生成</b>。',
    demo: '<b>还没连上 Claude。</b>在 claude.ai 里打开后台可以直接用订阅生成；在网站或本地打开要先填 key。' }[ch])
    + ` 已生成 ${done} / ${list.length} 条。生成好的详情随清单一起发布，App 打开就有，不用再连 Claude。`;
  $('aiKeyRow').hidden = ch !== 'demo' && ch !== 'api';
  $('aiKey').value = AI?.store.get('apiKey', '') || '';
  const g = $('genAll'); g.hidden = !todo || ch === 'demo'; g.disabled = batch;
  g.textContent = batch ? '正在生成…' : `生成没有详情的 ${todo} 条`;
}
$('aiKey').addEventListener('change', () => { AI.store.set('apiKey', $('aiKey').value.trim()); toast($('aiKey').value.trim() ? 'key 已保存在这台设备' : '已清除 key'); aiStat(); });
$('genAll').addEventListener('click', async () => {
  if (batch) return; batch = true; openDet = null; aiStat();
  const todo = list.filter(e => !e.detail || stale(e)); let n = 0;
  for (const e of todo) { toast(`正在生成「${e.name}」（${n + 1} / ${todo.length}）`, 60000); if (await genOne(e)) n++; else if (await AI.channel() === 'demo') break; }
  batch = false; toast(`生成好 ${n} 条${n < todo.length ? `，${todo.length - n} 条没成功` : ''}。记得到下面发布`, 4200); aiStat();
});

/* ---------- 生成 recs.js ---------- */
const newVer = () => new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
// 导出或提交后，本机草稿就等于这一版线上清单
async function markPublished(ver) { await DB.set('base', ver); window.SHITU_RECS_VER = ver; }
function recsJs(ver) {
  const rows = list.map(e => '  ' + JSON.stringify({ id: e.id, name: e.name, photo: e.file || e.photo, city: e.city || '', note: e.note || '', tags: e.tags || [], ...(e.detail ? { detail: e.detail, dsig: e.dsig || '' } : {}), ...(e.trip ? { trip: e.trip } : {}) }));
  return `/* 拾途推荐 · 数据清单（由推荐后台 admin.html 生成，${new Date().toLocaleString('zh-CN', { hour12: false })}）
 * 首页「拾途推荐」从这里随机挑卡片；点开后拾途按地点名称调 Claude 生成详情。
 * 也可以手动改：照片放进 recs/photos/，再加一行 { id, name, photo, city, note, tags }。
 * detail 是后台预先生成的详情（可选），有它 App 就直接显示，不用连 Claude。
 * tags 可选：周末两天 / 雨天 / 看日落 / 市集
 */
window.SHITU_RECS_VER = '${ver}';  // 每次发布换一个，旧的本机草稿就不会盖过新清单
// 用户头像：新用户第一次打开 App 时随机分到一张，之后固定
window.SHITU_AVATARS = [
${avatars.map(a => '  ' + JSON.stringify({ id: a.id, photo: a.file || a.photo, gender: a.gender })).join(',\n')}
];
window.SHITU_RECS = [
${rows.join(',\n')}
];
`;
}
const b64utf8 = s => { const b = new TextEncoder().encode(s); let t = ''; for (let i = 0; i < b.length; i += 0x8000) t += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(t); };
async function photoBytes(e) {
  if (e.photo.startsWith('data:')) { const bin = atob(e.photo.split(',')[1]); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  const r = await fetch(e.photo); if (!r.ok) throw new Error('读不到 ' + e.photo); return new Uint8Array(await r.arrayBuffer());
}

/* ---------- ② 导出 ---------- */
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = u => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
// 不压缩的 zip（照片本来就是 JPEG）
function zip(files) {
  const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name), data = f.data, crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
    parts.push(h.buffer, name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    cen.push(c.buffer, name);
    off += 30 + name.length + data.length;
  }
  const csize = cen.reduce((s, p) => s + (p.byteLength ?? p.length), 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...cen, e.buffer], { type: 'application/zip' });
}
$('xJs').addEventListener('click', () => {
  if (list.some(e => e.pending)) toast('有照片还没发布，记得把照片也放进 recs/photos/（用「下载 recs.zip」更省事）', 4200);
  download(new Blob([recsJs(newVer())], { type: 'text/javascript' }), 'recs.js');
});
$('xZip').addEventListener('click', async () => {
  const b = $('xZip'); b.disabled = true; b.textContent = '正在打包…';
  try {
    const ver = newVer(), files = [{ name: 'recs/recs.js', data: new TextEncoder().encode(recsJs(ver)) }];
    for (const e of [...list, ...avatars]) files.push({ name: e.file || e.photo, data: await photoBytes(e) });
    download(zip(files), 'recs.zip'); toast(`已打包 ${list.length} 条推荐和照片`);
  } catch (err) { toast('打包失败：' + (err.message || err), 4000); }
  b.disabled = false; b.textContent = '下载 recs.zip';
});

/* ---------- ③ 恢复 ---------- */
$('staleDraft').addEventListener('click', async () => {
  if (!oldDraft) return; await DB.set('base', DB.fileVer()); await load(); toast('已换回本机草稿，发布后线上就是这一版');
});
$('staleDrop').addEventListener('click', async ev => {
  if (!arm(ev.currentTarget, 'stale', '再点一次，确认丢弃草稿')) return;
  await DB.del('list'); await DB.del('avatars'); await DB.del('removed'); await DB.del('base'); await load(); toast('已丢弃旧草稿');
});
$('xReset').addEventListener('click', async ev => {
  if (from !== 'local') return toast('现在用的就是线上版本');
  if (!arm(ev.currentTarget, 'reset', '再点一次，确认丢弃')) return;
  await DB.del('list'); await DB.del('avatars'); await DB.del('removed'); await DB.del('base');
  resetForm(); await load(); toast('已恢复为 recs/recs.js 的版本');
  $('xReset').textContent = '恢复为线上版本';
});

/* ---------- ① GitHub ---------- */
const GKEY = 'shitu-admin-gh';
const gh = (() => { try { return JSON.parse(localStorage.getItem(GKEY)) || {}; } catch { return {}; } })();
$('gRepo').value = gh.repo || (location.hostname === '1895492you-code.github.io' ? '1895492you-code/shitu-ios' : ''); $('gBranch').value = gh.branch || ''; $('gDir').value = gh.dir || ''; $('gTok').value = gh.tok || '';
['gRepo', 'gBranch', 'gDir', 'gTok'].forEach(id => $(id).addEventListener('change', () => {
  localStorage.setItem(GKEY, JSON.stringify({ repo: $('gRepo').value.trim(), branch: $('gBranch').value.trim(), dir: $('gDir').value.trim(), tok: $('gTok').value.trim() }));
}));
function log(m, cls) { const l = $('gLog'); l.classList.add('on'); l.insertAdjacentHTML('beforeend', `<div${cls ? ` class="${cls}"` : ''}>${esc(m)}</div>`); }
$('gPub').addEventListener('click', async () => {
  const repo = $('gRepo').value.trim().replace(/^https:\/\/github\.com\//, '').replace(/\.git$|\/$/g, ''), branch = $('gBranch').value.trim() || 'main';
  const dir = $('gDir').value.trim().replace(/^\/+|\/+$/g, ''), tok = $('gTok').value.trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return toast('仓库写成 owner/仓库名');
  if (!tok) return toast('填一下 GitHub 令牌');
  const b = $('gPub'); b.disabled = true; b.textContent = '正在提交…'; $('gLog').innerHTML = '';
  const H = { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  const url = p => `https://api.github.com/repos/${repo}/contents/${(dir ? dir + '/' : '') + p}`.split('/').map((s, i) => i < 3 ? s : encodeURIComponent(s)).join('/');
  async function call(method, p, body) {
    let r;
    try { r = await fetch(url(p) + (method === 'GET' ? `?ref=${encodeURIComponent(branch)}` : ''), { method, headers: H, body: body && JSON.stringify(body) }); }
    catch { throw new Error('连不上 GitHub。在 claude.ai 里打开的后台不能联网，请在 GitHub Pages 或本地打开 admin.html'); }
    if (method === 'GET' && r.status === 404) return null;
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error({ 401: '令牌无效或过期了', 403: '令牌没有这个仓库的写权限（要 Contents: Read and write）', 404: '找不到仓库或分支，检查仓库名、分支和子文件夹', 409: '分支有冲突，稍后再试', 422: '内容被 GitHub 拒收：' + (j.message || '') }[r.status] || `GitHub 返回 ${r.status}：${j.message || ''}`);
    return j;
  }
  try {
    const pend = [...list, ...avatars].filter(e => e.pending);
    for (const e of pend) {
      const bytes = await photoBytes(e); let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const old = await call('GET', e.file);
      await call('PUT', e.file, { message: `推荐：加照片 ${e.name}`, content: btoa(bin), branch, ...(old?.sha ? { sha: old.sha } : {}) });
      e.pending = false; log('✓ 照片 ' + e.file);
    }
    const cur = await call('GET', 'recs/recs.js');
    const ver = newVer();
    await call('PUT', 'recs/recs.js', { message: `推荐：更新清单（${list.length} 条）`, content: b64utf8(recsJs(ver)), branch, ...(cur?.sha ? { sha: cur.sha } : {}) });
    await markPublished(ver);
    log('✓ recs/recs.js（' + list.length + ' 条）');
    const still = [];
    for (const f of [...new Set(removed)]) {
      if (list.some(e => e.file === f) || avatars.some(e => e.file === f)) continue;
      try { const o = await call('GET', f); if (o?.sha) await call('DELETE', f, { message: '推荐：删掉不用的照片', sha: o.sha, branch }); log('✓ 删掉 ' + f); }
      catch (err) { still.push(f); log('没删掉 ' + f + '：' + err.message, 'err'); }
    }
    removed = still; await save();
    log('都提交好了。GitHub Pages 大约 1 分钟后更新，之后所有人打开网站都能看到。', 'ok');
    toast('已提交到 GitHub');
  } catch (err) {
    await save(); log(err.message, 'err'); toast('提交没完成：' + err.message, 4200);
  }
  b.disabled = false; b.textContent = '提交到 GitHub';
});

load();
})();

/* ---------- 免费额度（Cloudflare Worker 代理）管理 ---------- */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const QK = 'shitu-admin-proxy';
  const saved = (() => { try { return JSON.parse(localStorage.getItem(QK)) || {}; } catch { return {}; } })();
  $('qUrl').value = saved.url || window.SHITU_CONFIG?.proxy || ''; $('qPwd').value = saved.pwd || '';
  const keep = () => localStorage.setItem(QK, JSON.stringify({ url: $('qUrl').value.trim(), pwd: $('qPwd').value }));
  $('qUrl').addEventListener('change', keep); $('qPwd').addEventListener('change', keep);
  const base = () => $('qUrl').value.trim().replace(/\/+$/, '');
  const say = (m, err) => { const l = $('qLog'); l.classList.add('on'); l.innerHTML = `<div class="${err ? 'err' : 'ok'}">${esc(m)}</div>`; };
  async function api(path, body) {
    if (!/^(https:\/\/|http:\/\/localhost)/.test(base())) throw new Error('先填代理地址（https 开头）');
    if (!$('qPwd').value) throw new Error('填一下管理密码');
    let r;
    try { r = await fetch(base() + path, { method: body ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + $('qPwd').value, 'content-type': 'application/json' }, body: body && JSON.stringify(body) }); }
    catch { throw new Error('连不上代理。在 claude.ai 里打开的后台不能联网，请在网站上打开 admin.html'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error?.message || '代理返回 ' + r.status);
    return j;
  }
  async function load() {
    try {
      const j = await api('/admin/ips'); keep();
      $('qBody').hidden = false; $('qDef').value = j.default;
      $('qStat').textContent = `每个 IP 默认 ${j.default} 次 · 今天全站已用 ${j.today} / ${j.dailyCap} 次 · 记录了 ${j.ips.length} 个 IP`;
      $('qList').innerHTML = j.ips.map(x => `<div class="qi"><b>${esc(x.ip)}</b><small>已用 ${x.used} / ${x.limit ?? j.default}${x.limit != null ? '（单独设置）' : ''}</small>
        <button data-edit="${esc(x.ip)}" data-n="${x.limit ?? ''}">改次数</button><button data-reset="${esc(x.ip)}">清零</button></div>`).join('') || '<p class="empty">还没有人用过</p>';
      $('qLog').classList.remove('on');
    } catch (e) { say(e.message, true); }
  }
  $('qLoad').addEventListener('click', load);
  $('qDefSave').addEventListener('click', async () => { try { await api('/admin/config', { limit: +$('qDef').value }); say('默认次数已保存'); load(); } catch (e) { say(e.message, true); } });
  $('qIpSave').addEventListener('click', async () => {
    const ip = $('qIp').value.trim(), n = $('qIpN').value.trim();
    try { await api('/admin/ip', { ip, limit: n === '' ? null : +n }); say(n === '' ? `${ip} 恢复默认次数` : `${ip} 设为 ${n} 次`); $('qIp').value = $('qIpN').value = ''; load(); } catch (e) { say(e.message, true); }
  });
  $('qList').addEventListener('click', async e => {
    const ed = e.target.closest('[data-edit]'), rs = e.target.closest('[data-reset]');
    if (ed) { $('qIp').value = ed.dataset.edit; $('qIpN').value = ed.dataset.n; $('qIpN').focus(); return; }
    if (rs) { try { await api('/admin/ip', { ip: rs.dataset.reset, reset: true }); say(`${rs.dataset.reset} 已清零`); load(); } catch (err) { say(err.message, true); } }
  });
  // 把代理地址写进网站的 config.js（用上面「提交到 GitHub」那组设置）
  $('qSite').addEventListener('click', async () => {
    const url = base(); if (!/^https:\/\//.test(url)) return say('先填代理地址（https 开头）', true);
    const repo = $('gRepo').value.trim(), branch = $('gBranch').value.trim() || 'main', dir = $('gDir').value.trim().replace(/^\/+|\/+$/g, ''), tok = $('gTok').value.trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !tok) return say('先在下面「发布 → 提交到 GitHub」里填好仓库和令牌', true);
    const path = (dir ? dir + '/' : '') + 'config.js', H = { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json' };
    const text = `/* 拾途 · 网站配置（会公开，不要放 key）\n * proxy：Cloudflare Worker 代理地址，由推荐后台写入。\n */\nwindow.SHITU_CONFIG = {\n  proxy: ${JSON.stringify(url)}\n};\n`;
    const b64 = btoa(String.fromCharCode(...new TextEncoder().encode(text)));
    try {
      const cur = await fetch(`https://api.github.com/repos/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`, { headers: H }).then(r => r.ok ? r.json() : null);
      const r = await fetch(`https://api.github.com/repos/${repo}/contents/${path}`, { method: 'PUT', headers: H, body: JSON.stringify({ message: '配置：写入 Claude 代理地址', content: b64, branch, ...(cur?.sha ? { sha: cur.sha } : {}) }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || r.status);
      keep(); say('已写进网站，大约 1 分钟后访客就能用免费次数了');
    } catch (e) { say('写入失败：' + (e.message || e), true); }
  });
})();
