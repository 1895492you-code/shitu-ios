/* 拾途推荐 · 本机数据（App 和后台 admin.html 共用）
 * 后台保存的清单放在浏览器 IndexedDB（照片也在里面），同一浏览器打开 App 会优先用它；
 * 没有本机清单时，用 recs/recs.js 里的 window.SHITU_RECS。
 */
window.SHITU_RECDB = (() => {
  const DB = 'shitu-recs', ST = 'kv';
  let dbp = null;
  function open() {
    if (!dbp) dbp = new Promise((ok, no) => {
      if (!window.indexedDB) return no(new Error('这个浏览器不支持本机存储'));
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(ST);
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
    });
    return dbp;
  }
  function tx(mode, fn) {
    return open().then(db => new Promise((ok, no) => {
      const t = db.transaction(ST, mode), q = fn(t.objectStore(ST));
      t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); t.onabort = () => no(t.error);
    }));
  }
  const get = k => tx('readonly', s => s.get(k)).catch(() => undefined);
  const set = (k, v) => tx('readwrite', s => s.put(v, k));
  const del = k => tx('readwrite', s => s.delete(k));
  const fileList = () => (window.SHITU_RECS || []).map(x => ({ ...x, tags: [...(x.tags || [])], file: x.photo }));
  // 线上清单的版本号（recs.js 里的 SHITU_RECS_VER）。本机草稿记着它是基于哪一版改的（'base'），
  // 线上发布了更新的版本后，旧草稿不再盖过线上清单
  const fileVer = () => String(window.SHITU_RECS_VER || '');
  /** 当前生效的清单 { list, from: 'local' | 'file', stale: 本机有基于旧版的草稿 } */
  const fileAvatars = () => (window.SHITU_AVATARS || []).map(x => ({ ...x, file: x.photo }));
  async function current() {
    const local = await get('list');
    if (!Array.isArray(local)) return { list: fileList(), avatars: fileAvatars(), from: 'file' };
    if ((await get('base') || '') !== fileVer()) return { list: fileList(), avatars: fileAvatars(), from: 'file', stale: true, draft: local };
    const av = await get('avatars');
    return { list: local, avatars: Array.isArray(av) ? av : fileAvatars(), from: 'local' };
  }
  /** 推荐详情的提示词（App 现场生成和后台预先生成共用） */
  function prompt(e) {
  return `你是拾途 App 的推荐编辑。运营往推荐库里放了一个地点（附上了照片），请按地点名称为 App 的推荐详情页写内容。

地点：${e.name}
城市或区域：${e.city || '未填，请按地点名称判断'}
运营备注：${e.note || '无'}
计划日期：2026-12-26 周六

要求：
- 只写有把握的真实信息。营业时间、门票拿不准就写「以现场为准」，不要编具体价格和电话。
- stops 写 3 到 4 站：第一站就是这个地点本身，其余是附近步行或短途能到、真实存在的地方，按顺路排。
- 如果照片和地点名称明显对不上，在 why 里提一句。
- 中文，口语化，简短。

只输出一个 JSON 对象，不要代码块，不要其他文字。字段：
{"hl":"一句话亮点，12 字内","why":"为什么推荐，60 字内","how":"怎么去，20 字内","best":"最佳时间，如 上午、傍晚","ticket":"门票，如 免费、约 ¥80、以现场为准","span":"半天 或 一天 或 两天","walk":步行公里数,"cost":人均花费数字,"cost_note":"花费说明，20 字内","tags":["两个短标签"],"filters":["从 half day rain old 里选适用的"],"trip_title":"行程名，10 字内","along":"沿途概括，如 湖边和老街","start":"建议出发时间 HH:MM","lat":这个地点的纬度,"lon":这个地点的经度,"stops":[{"name":"地名","type":"类型，6 字内","stay":停留分钟,"leg":从上一站过来的分钟（第一站写 0）,"open":"营业时间或 以现场为准","tip":"一句提示"}]}`;
  }
  /** 资料签名：名称、城市、备注改了，预先生成的详情就该重新生成 */
  const sig = e => [e.name || '', e.city || '', e.note || ''].join('|');
  /** 由推荐详情排出一份完整行程（和 Skill 的 plan 输出同一结构），点「生成行程」时直接打开。
   *  测试数据：按详情里的顺路几站、停留和路程时间排，日期固定为 12/26（六）起 */
  function tripFromDetail(e) {
    const d = e && e.detail; if (!d || !Array.isArray(d.stops) || !d.stops.length) return null;
    const hm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const mins = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : 570; };
    const st = d.stops.filter(x => x && x.name), two = d.span === '两天' && st.length > 1, cut = two ? Math.ceil(st.length / 2) : st.length;
    const dates = [['2026-12-26', '周六'], ['2026-12-27', '周日']];
    const places = st.map((x, i) => ({ id: 'p' + (i + 1), name: x.name, area: [e.city ? String(e.city).split('·').pop().trim() : '', x.type].filter(Boolean).join(' · '),
      group: 'recommended', location_status: 'clear', headline: x.tip || x.type || '', reminders: x.open && !/现场/.test(x.open) ? [{ label: 'reminder', text: '开放 ' + x.open }] : [] }));
    const days = (two ? [st.slice(0, cut), st.slice(cut)] : [st]).map((list, di) => {
      let t = di ? 570 : mins(d.start);
      const stops = list.map((x, i) => {
        if (i) t += Math.max(0, Math.round(+x.leg || 15));
        const stay = Math.max(15, Math.round(+x.stay || 60)), arrive = t; t += stay;
        const nx = list[i + 1], leg = nx ? Math.max(0, Math.round(+nx.leg || 15)) : 0, idx = st.indexOf(x);
        return { order: i + 1, place_id: 'p' + (idx + 1), name: x.name, img: idx ? (x.img || undefined) : (x.img || e.file || e.photo), headline: x.tip || '', arrive: hm(arrive), stay_min: stay, leave: hm(t),
          next_leg: nx ? { mode: leg > 20 ? 'transit' : 'walk', minutes: leg } : null, idle_note: null, labels: /现场/.test(x.open || '') ? ['ai_judgment'] : [], booking: null };
      });
      return { date: dates[di][0], weekday: dates[di][1], area: d.along || e.city || '', note: null, stops };
    });
    const n = st.length;
    return { task: 'plan', _pre: true,
      summary: `按「${e.name}」排好${two ? ' 2 天' : ''} ${n} 站，${days[0].stops[0].arrive} 出发${d.best ? `，${d.best}最合适` : ''}。营业时间标「以现场为准」的出发前再确认。`,
      sources: [], places, questions: [], trip: { days, constraints_kept: [], return_point: { name: '当前位置', estimated: true } }, unplaced: [], warnings: [] };
  }
  return { get, set, del, current, fileList, fileAvatars, fileVer, prompt, sig, tripFromDetail };
})();
