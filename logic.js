/* 拾途 · 纯计算：出行日期识别 + 路线时间核对（不碰页面，方便单独测试） */
window.SHITU_LOGIC = (() => {
  /* ---------- 日期 ---------- */
  const WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const noon = iso => new Date(iso + 'T12:00:00');
  const isoOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const addDays = (iso, n) => { const d = noon(iso); d.setDate(d.getDate() + n); return isoOf(d); };
  const wdOf = iso => WD[noon(iso).getDay()];
  const md = iso => `${+iso.slice(5, 7)}/${+iso.slice(8)}`;

  // 中文数字转阿拉伯数字，只换「数字 + 单位」，不碰「周六」「一家三口」这类
  const DIG = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
  function cn(s) {
    if (/^\d+$/.test(s)) return +s;
    let n = 0, cur = 0;
    for (const c of s) {
      if (c in DIG) cur = DIG[c];
      else { n += (cur || 1) * { 十: 10, 百: 100, 千: 1000 }[c]; cur = 0; }
    }
    return n + cur;
  }
  const num = t => String(t || '')
    .replace(/(?<!周|星期|礼拜)([零一二两三四五六七八九十]+)(?=\s*(?:点|月|号|日(?!落|出|本)|天|晚))/g, (_, s) => cn(s))
    .replace(/([零一二两三四五六七八九十百千]*[百千])(?=\s*(?:元|块|以内|左右|$|[，。,.、\s]))/g, (_, s) => cn(s));

  const HOLIDAY = { 元旦: [1, 1], 五一: [5, 1], 劳动节: [5, 1], 国庆: [10, 1], 十一假期: [10, 1], 圣诞: [12, 25], 跨年: [12, 31] };
  const valid = (y, m, d) => { const x = new Date(y, m - 1, d, 12); return x.getMonth() === m - 1 && x.getDate() === d ? isoOf(x) : null; };

  /** 从一句话里认出行日期。认不出返回 null，不猜。{ start, end, from } */
  function parseDate(raw, today) {
    const t = num(raw), y = +today.slice(0, 4), hits = [];
    const ymd = (m, d) => { const a = valid(y, m, d); return a && a >= today ? a : valid(y + 1, m, d); };
    const add = (i, len, iso, arriveOnly) => { if (iso && !hits.some(h => i < h.i + h.len && h.i < i + len)) hits.push({ i, len, iso, arriveOnly }); };
    let m, re;
    re = /(\d{1,2})\s*(?:月|[\/.])\s*(\d{1,2})\s*(?:号|日)?(?:\s*(?:到|至|-|–|~)\s*(?:(\d{1,2})\s*(?:月|[\/.])\s*)?(\d{1,2})\s*(?:号|日)?(?!\s*[点:：]))?/g;
    while ((m = re.exec(t))) {
      if (/^\s*(?:公里|km|元|块|折|分)/i.test(t.slice(re.lastIndex)) || /\d$/.test(t.slice(0, m.index))) continue;
      const a = ymd(+m[1], +m[2]); if (!a) continue;
      add(m.index, m[0].length, a);
      if (m[4]) { const mm = m[3] ? +m[3] : +a.slice(5, 7); let b = valid(+a.slice(0, 4), mm, +m[4]); if (b && b < a) b = valid(+a.slice(0, 4) + 1, mm, +m[4]); if (b) hits.push({ i: m.index, len: 0, iso: b }); }
    }
    re = /(?<![\d月\/.])(\d{1,2})\s*(?:号(?!线|门|楼|店|馆)|日(?!落|出|游|本|元))/g;
    while ((m = re.exec(t))) { let a = valid(y, +today.slice(5, 7), +m[1]); if (!a || a < today) { const n = new Date(y, +today.slice(5, 7), 1, 12); a = valid(n.getFullYear(), n.getMonth() + 1, +m[1]); } add(m.index, m[0].length, a); }
    for (const k in HOLIDAY) { const i = t.indexOf(k); if (i > -1) add(i, k.length, ymd(...HOLIDAY[k])); }
    re = /大后天|后天|明(?:天|早|晚)|今(?:天|早|晚)|当天就走/g;
    while ((m = re.exec(t))) add(m.index, m[0].length, addDays(today, { 大: 3, 后: 2, 明: 1, 今: 0, 当: 0 }[m[0][0]]));
    // 周几：「下周五…周六周日」里没写「下」的，跟着前面那一周走
    const mon = addDays(today, -((noon(today).getDay() + 6) % 7));
    let week = null;
    re = /(下下|下个|下|这个|这|本)?\s*(?:(周|星期|礼拜)\s*([一二三四五六日天末])|(周末))/g;
    while ((m = re.exec(t))) {
      const p = m[1] || '', d = m[4] ? '末' : m[3], k = d === '末' ? 5 : '一二三四五六'.indexOf(d) > -1 ? '一二三四五六'.indexOf(d) : 6;
      if (p) week = p === '下下' ? 14 : p[0] === '下' ? 7 : 0;
      let a = addDays(mon, k + (week || 0));
      if (week == null && a < today && d !== '末') a = addDays(a, 7);
      if (d === '末') { const e = addDays(a, 1); if (a < today) a = today; add(m.index, m[0].length, a); hits.push({ i: m.index, len: 0, iso: e }); }
      else add(m.index, m[0].length, a, /^\s*(?:晚上?|夜里|深夜|傍晚)?\s*(?:\d{1,2}\s*点\s*)?(?:才)?到(?!处)/.test(t.slice(re.lastIndex)));
      const pair = /^\s*([一二三四五六日天])(?=\s|，|,|两|2|去|到|$|[和、])/.exec(t.slice(re.lastIndex));  // 「周六日」
      if (pair && d !== '末' && !/^\s*[一二三四五六]\s*(?:个|人|家|起|点)/.test(t.slice(re.lastIndex))) { const kk = '一二三四五六'.indexOf(pair[1]); const b = addDays(a, ((kk < 0 ? 6 : kk) - k + 7) % 7); if (b > a) hits.push({ i: m.index, len: 0, iso: b }); }
    }
    let use = hits.filter(h => !h.arriveOnly); if (!use.length) use = hits;
    if (!use.length) return null;
    const all = use.map(h => h.iso).sort(), start = all[0]; let end = all[all.length - 1];
    const dur = /(?<![\d第前])(\d)\s*(?:天|日游)(?!\s*(?:前|后|内))/.exec(t.replace(/[今明后]天/g, '  '));
    if (dur && start === end && !/提前\s*$/.test(t.slice(0, dur.index))) end = addDays(start, Math.max(1, +dur[1]) - 1);
    if ((noon(end) - noon(start)) / 864e5 > 6) end = start;  // 最多 7 天；跨度太大多半是提到了别的日子
    const p = use.filter(h => h.len), from = p.length ? t.slice(Math.min(...p.map(h => h.i)), Math.max(...p.map(h => h.i + h.len))) : '';
    return { start, end, from: from.length > 14 ? from.slice(0, 14) + '…' : from };
  }
  const dateLabel = x => !x ? null : x.start === x.end ? md(x.start) + ' ' + wdOf(x.start) : `${md(x.start)}–${x.start.slice(5, 7) === x.end.slice(5, 7) ? +x.end.slice(8) : md(x.end)}`;
  const nextSat = today => addDays(today, (6 - noon(today).getDay() + 7) % 7);

  /* ---------- 路线时间 ---------- */
  const mins = t => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
  const hm = n => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
  const LATE = 22 * 60, GAP = 20;
  const stay = s => +s.stay_min || Math.max(15, mins(s.leave) - mins(s.arrive)) || 60;
  // 换过说明之后也要记得原来的营业信息，所以第一次读到就存进 _hours
  function hours(s) {
    if (s._hours) return s._hours;
    const h = {}, tip = '_tip0' in s ? s._tip0 : s._tip, o = /(\d{1,2}:\d{2})\s*[–—\-~至到]\s*(\d{1,2}:\d{2})/.exec(s._info?.open || '');
    if (o) { h.open = mins(o[1]); h.close = mins(o[2]); h.word = '关门'; }
    const c = /(\d{1,2}:\d{2})\s*(收摊|关门|闭馆|打烊)/.exec([tip?.t, s._sub, s.headline].filter(Boolean).join(' '));
    if (c) { h.close = mins(c[1]); h.word = c[2]; }
    const b = s.booking?.slot || (tip?.k === 'needs_you' ? (/(\d{1,2}:\d{2})\s*预约/.exec(tip.t || '') || [])[1] : null);
    if (b && /\d{1,2}:\d{2}/.test(b)) h.slot = mins(/\d{1,2}:\d{2}/.exec(b)[0]);
    if (s._info?.closed) h.closed = s._info.closed;
    return h;
  }
  function trouble(s, weekday) {
    const h = hours(s), a = mins(s.arrive), b = a + stay(s);
    if (h.closed && weekday && h.closed.includes(weekday)) return `${weekday}闭馆`;
    if (h.slot != null && a > h.slot) return `赶不上 ${hm(h.slot)} 的预约`;
    if (h.close != null && a >= h.close) return `${hm(h.close)} ${h.word}，到时已经结束`;
    if (h.close != null && b > h.close) return `${hm(h.close)} ${h.word}，停不满 ${stay(s)} 分钟`;
    if (b > LATE) return '排到晚上 10 点以后了';
    return null;
  }
  // 标出这天赶不上的站；恢复正常的把原来的说明放回去
  function markDay(d) {
    const bad = [];
    d.stops.forEach((s, i) => {
      s._hours = hours(s);
      const why = trouble(s, d.weekday);
      if (why) { if (!('_tip0' in s)) s._tip0 = s._tip ?? null; s._warn = true; s._tip = { k: 'to_verify', l: '赶不上', t: why }; bad.push({ i, name: s.name, why }); }
      else if ('_tip0' in s) { s._tip = s._tip0; delete s._tip0; delete s._warn; }
    });
    return bad;
  }
  const put = (s, a) => { s.arrive = hm(a); s.leave = hm(a + stay(s)); };
  const setSub = (s, v) => { if (s._sub) s._sub = s._sub.replace(/停 \d+ 分/, `停 ${v} 分`).replace(/\d+:\d+ 结束/, `${s.leave} 结束`); };
  /** 改第 i 站停留：在 base（打开面板时的样子）上算，来回加减能回到原样。返回受影响的站和赶不上的站 */
  function restay(base, i, v) {
    const d = structuredClone(base), was = base.stops.map(s => mins(s.arrive)), s = d.stops[i], dd = v - stay(s);
    s.stay_min = v; s.leave = hm(mins(s.arrive) + v); setSub(s, v);
    let stop = false;
    for (let k = i + 1; k < d.stops.length; k++) {
      const x = d.stops[k], prev = d.stops[k - 1], soon = mins(prev.leave) + (+prev.next_leg?.minutes || 0), h = hours(x);
      if (dd < 0 && h.slot != null) stop = true;  // 有预约的站不提前，后面的也不动
      const a = dd >= 0 ? Math.max(was[k], soon) : stop ? was[k] : Math.max(soon, was[k] + dd, h.open ?? 0);
      if (a !== was[k]) { put(x, a); setSub(x, stay(x)); if (x._sub) x._sub = x._sub.replace(/早到 \d+ 分散步 · /, ''); }
      else if (dd > 0 && x._sub && k === i + 1) x._sub = x._sub.replace(/早到 \d+ 分散步/, () => { const n = was[k] - soon; return n >= 10 ? `早到 ${n} 分散步` : '到得刚好'; });
    }
    if (dd) delete d._lineTail;
    return { day: d, moved: d.stops.filter((x, k) => k > i && mins(x.arrive) !== was[k]).length, bad: markDay(d) };
  }
  // 一天里按时间放站点：每加一站就核对营业时间和后面的预约，放不下就交出来
  function fit(list, date, crossDay) {
    const weekday = wdOf(date), out = [], drop = [];
    const run = arr => {  // 依次排时间，返回第一个出问题的站
      let prev = null;
      for (const x of arr) {
        const s = x.s, h = hours(s), leg = prev ? (prev.next === s.name ? prev.leg : GAP) : 0;
        let a = Math.max(x.t0, h.open ?? 0); if (prev) a = Math.max(a, prev.end + leg); if (h.slot != null && a < h.slot) a = h.slot;
        x.a = a; const why = trouble({ ...s, arrive: hm(a), _hours: h }, weekday); if (why) return { x, why };
        prev = { end: a + stay(s), next: x.next, leg: x.leg };
      }
      return null;
    };
    const order = crossDay ? [...list].sort((p, q) => p.t0 - q.t0) : list;
    // 有预约的先占位，其余按原来的时间插进去
    const seq = [...order.filter(x => hours(x.s).slot != null), ...order.filter(x => hours(x.s).slot == null)];
    for (const x of seq) {
      const tryArr = [...out, x].sort((p, q) => order.indexOf(p) - order.indexOf(q)), bad = run(tryArr);
      if (bad) drop.push({ x, why: bad.x === x ? bad.why : `排进来会让${bad.x.s.name}${bad.why.replace(/^赶不上/, '赶不上')}` });
      else { out.length = 0; out.push(...tryArr); }
    }
    run(out);
    return { out, drop };
  }
  /** 改天数：按顺序分到 n 天，逐天核对时间，放不下的先试别的天，再不行放进 unplaced */
  function splitDays(json, n) {
    const j = structuredClone(json), src = j.trip.days || [], first = src[0]?.date || '2026-12-26';
    const all = src.flatMap((d, k) => d.stops.map((s, i) => ({ s, k, date: d.date, area: s._area || (d.area || '').split(' · ')[0], t0: mins(s.arrive), next: d.stops[i + 1]?.name, leg: +s.next_leg?.minutes || GAP, mode: s.next_leg?.mode || 'walk', cover: d._cover })));
    // 之前放不下的，天数变了再试一次
    (j.unplaced || []).filter(u => u._stop).forEach(u => all.push(structuredClone(u._stop)));
    j.unplaced = (j.unplaced || []).filter(u => !u._stop);
    const nd = Math.min(n, all.length) || 1, per = Math.floor(all.length / nd), extra = all.length % nd, days = [];
    let at = 0; for (let i = 0; i < nd; i++) { const len = per + (i < extra ? 1 : 0); days.push({ date: addDays(first, i), list: all.slice(at, at + len) }); at += len; }
    const multi = l => new Set(l.map(x => x.k)).size > 1;
    let left = [];
    days.forEach(D => { const r = fit(D.list, D.date, multi(D.list)); D.list = r.out; left.push(...r.drop.map(x => ({ ...x, from: D }))); });
    left = left.filter(L => {
      for (const D of days) { if (D === L.from) continue; const r = fit([...D.list, L.x], D.date, true); if (!r.drop.length) { D.list = r.out; return false; } }
      return true;
    });
    j.trip.days = days.filter(D => D.list.length).map(D => {
      const areas = [...new Set(D.list.map(x => x.area).filter(Boolean))], weekday = wdOf(D.date);
      const same = src.find(d => d.date === D.date && d.stops.length === D.list.length && d.stops.every((s, i) => s.name === D.list[i].s.name && mins(s.arrive) === D.list[i].a));
      if (same) return structuredClone(same);
      return { date: D.date, weekday, area: areas.slice(0, 2).join(' · '), _cover: D.list[0].s.img || D.list[0].cover, stops: D.list.map((x, i) => {
        const s = structuredClone(x.s), nx = D.list[i + 1], prev = D.list[i - 1], h = hours(s);
        s._hours = h; delete s._was; delete s._hl; delete s._warn; if ('_tip0' in s) { s._tip = s._tip0; delete s._tip0; }
        delete s._sub; put(s, x.a);
        s.next_leg = nx ? (x.next === nx.s.name ? x.s.next_leg : { mode: 'transit', minutes: GAP }) : null;
        const idle = prev ? x.a - (prev.a + stay(prev.s) + (prev.next === s.name ? prev.leg : GAP)) : 0;
        if (idle >= 30 && !s._tip) s._tip = { k: 'calm', l: '提醒', t: `会早到 ${idle} 分钟` };
        if (x.date !== D.date && s._info?.when) { s._info = { ...s._info }; ['when', 'todo', 'today', 'live', 'note', 'noMove'].forEach(k => delete s._info[k]); }
        if (x.date !== D.date && h.close != null && !s._info?.open) s._tip = { k: 'to_verify', l: '待核对', t: `${weekday}几点${h.word || '关门'}要再确认` };
        return s; }) };
    });
    const gone = left.map(L => ({ place_id: L.x.s.place_id || L.x.s.name, name: L.x.s.name, reason: L.why, moved_to: 'optional', _stop: L.x }));
    j.unplaced = [...(j.unplaced || []), ...gone];
    ['_auto', '_autoUndone', '_banner', '_mk', '_mkPrev', '_mkSig', '_live'].forEach(k => delete j[k]);
    return { json: j, gone, short: nd < n };
  }
  return { parseDate, dateLabel, nextSat, num, isoOf, addDays, wdOf, mins, hm, stay, hours, markDay, restay, splitDays };
})();
