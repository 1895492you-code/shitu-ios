/* 位置：免费、不用 key 的接口
 *   搜索城市/地址：Open-Meteo Geocoding（https://open-meteo.com/en/docs/geocoding-api，language=zh 返回中文名）
 *   定位：浏览器 navigator.geolocation
 *   坐标反查地名：BigDataCloud 客户端反查（https://www.bigdatacloud.com/free-api/free-reverse-geocode-to-city-api）
 * 在 claude.ai 的 Artifact 里外部请求会被拦截，这时返回 null，页面退回按名称设置。
 */
window.SHITU_LOC = (() => {
  async function getJSON(url, ms = 6000) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
    try { const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); }
    finally { clearTimeout(t); }
  }
  /** 搜索：返回 [{ name, sub, city, lat, lon }]；网络不通返回 null */
  async function search(q) {
    q = String(q || '').trim(); if (!q) return [];
    try {
      const j = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=zh&format=json`);
      return (j.results || []).map(x => {
        const sub = [x.admin1, x.admin2 && x.admin2 !== x.name ? x.admin2 : '', x.country !== '中国' ? x.country : ''].filter(Boolean).join(' · ');
        const city = (x.admin2 && /市$/.test(x.admin2) ? x.admin2 : x.feature_code?.startsWith('PPL') ? x.name : (x.admin2 || x.admin1 || x.name)).replace(/市$/, '');
        return { name: x.name, sub, city, lat: x.latitude, lon: x.longitude };
      });
    } catch { return null; }
  }
  /** 定位：返回 { lat, lon }；拒绝或不支持时抛出带中文说明的错误 */
  function locate() {
    return new Promise((ok, no) => {
      if (!navigator.geolocation) return no(new Error('这个浏览器不支持定位'));
      navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lon: p.coords.longitude }),
        e => no(new Error(e.code === 1 ? '没拿到定位权限，可以在 iPhone「设置 → 隐私与安全性 → 定位服务」里给浏览器打开' : '暂时定位不到，稍后再试')),
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
    });
  }
  /** 坐标 → { city, district, place }；网络不通返回 null */
  async function reverse(lat, lon) {
    try {
      const j = await getJSON(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=zh`);
      const adm = (j.localityInfo?.administrative || []).sort((a, b) => (a.order || 0) - (b.order || 0));
      const pick = re => adm.find(a => re.test(a.name || ''))?.name || '';
      const city = (pick(/市$/) || j.city || j.principalSubdivision || '').replace(/市$/, '');
      const district = pick(/(区|县)$/) || (j.locality !== j.city ? j.locality : '') || '';
      return { city: city || '当前位置', district, place: [city, district].filter(Boolean).join(' · ') || '当前位置' };
    } catch { return null; }
  }
  /** 两点直线距离（km） */
  function km(a, b) {
    const R = 6371, r = d => d * Math.PI / 180, dLat = r(b.lat - a.lat), dLon = r(b.lon - a.lon);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  return { search, locate, reverse, km };
})();
