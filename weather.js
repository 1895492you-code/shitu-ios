/* 天气：Open-Meteo（免费、不用 key、支持浏览器直接调用）
   https://open-meteo.com/en/docs
   拿不到（离线、超时、在 claude.ai 的 Artifact 里被拦截）时返回 null，页面退回示例天气。 */
window.SHITU_WX = (() => {
  // 常用城市坐标（WGS84）。找不到的城市按杭州查。
  const GEO = {
    杭州: [30.25, 120.16], 西湖区: [30.26, 120.13], 上城区: [30.24, 120.17], 滨江区: [30.21, 120.21],
    桐乡: [30.63, 120.56], 嘉兴: [30.75, 120.76], 乌镇: [30.74, 120.49], 绍兴: [30.0, 120.58], 湖州: [30.89, 120.09],
    宁波: [29.87, 121.55], 苏州: [31.3, 120.59], 上海: [31.23, 121.47], 南京: [32.06, 118.8], 北京: [39.9, 116.4],
    广州: [23.13, 113.26], 深圳: [22.54, 114.06], 成都: [30.57, 104.07], 重庆: [29.56, 106.55], 厦门: [24.48, 118.09]
  };
  // WMO 天气代码 → 中文
  const TEXT = c => c <= 1 ? '晴' : c === 2 ? '多云' : c === 3 ? '阴' : c <= 48 ? '雾' : c <= 55 ? '毛毛雨' : c <= 57 ? '冻雨'
    : c === 61 || c === 80 ? '小雨' : c === 63 || c === 81 ? '中雨' : c === 65 || c === 82 ? '大雨' : c <= 67 ? '冻雨'
    : c <= 77 || c === 85 || c === 86 ? '雪' : c <= 99 ? '雷阵雨' : '—';
  const rainy = c => c >= 51 && c !== 71 && c !== 73 && c !== 75 && c !== 77 && c !== 85 && c !== 86;
  const coord = place => {
    if (place && typeof place === 'object') {  // { name, lat, lon }：真实位置
      if (Number.isFinite(place.lat)) return { name: `${place.name || '当前位置'}@${place.lat.toFixed(2)},${place.lon.toFixed(2)}`, ll: [place.lat, place.lon] };
      place = place.name;
    }
    const parts = String(place || '').split(/\s*·\s*|\s+/).filter(Boolean).reverse();
    for (const p of parts) { const k = Object.keys(GEO).find(k => p.includes(k)); if (k) return { name: k, ll: GEO[k] }; }
    return { name: '杭州', ll: GEO.杭州 };
  };
  const mem = {}, fail = {};
  const KEY = 'shitu.wx.';
  async function get(place) {
    const { name, ll } = coord(place), hour = new Date().toISOString().slice(0, 13);
    if (mem[name]?.hour === hour) return mem[name].data;
    if (fail[name] > Date.now()) return null;
    try { const c = JSON.parse(localStorage.getItem(KEY + name) || 'null'); if (c?.hour === hour) { mem[name] = c; return c.data; } } catch {}
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${ll[0]}&longitude=${ll[1]}`
      + '&current=temperature_2m,weather_code,wind_speed_10m'
      + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max'
      + '&timezone=Asia%2FShanghai&forecast_days=16';
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 6000);
    try {
      const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error(r.status);
      const j = await r.json(), d = j.daily || {};
      const data = { place: name.split("@")[0],
        now: j.current ? { t: Math.round(j.current.temperature_2m), code: j.current.weather_code, text: TEXT(j.current.weather_code), wind: j.current.wind_speed_10m } : null,
        days: (d.time || []).map((date, i) => ({ date, code: d.weather_code[i], text: TEXT(d.weather_code[i]), rain: rainy(d.weather_code[i]),
          max: Math.round(d.temperature_2m_max[i]), min: Math.round(d.temperature_2m_min[i]), pop: d.precipitation_probability_max?.[i] ?? null, wind: d.wind_speed_10m_max?.[i] ?? null })) };
      mem[name] = { hour, data }; try { localStorage.setItem(KEY + name, JSON.stringify(mem[name])); } catch {}
      return data;
    } catch { fail[name] = Date.now() + 5 * 60e3; return null; } finally { clearTimeout(t); }
  }
  async function day(place, iso) { const w = await get(place); return w?.days.find(d => d.date === iso) || null; }
  // 已经查到的（同步读，给 Skill 的 poi_data 用）
  const cached = place => mem[coord(place).name]?.data || null;
  // 「晴，傍晚起风 · 12–18°」这样的一句
  const line = d => `${d.text}${d.wind >= 25 ? '，风大' : d.wind >= 15 ? '，有风' : ''}${d.pop >= 30 ? `，降水 ${d.pop}%` : ''} · ${d.min}–${d.max}°`;
  return { get, day, cached, line, coord, TEXT };
})();
