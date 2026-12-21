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
  /** 当前生效的清单 { list, from: 'local' | 'file' } */
  async function current() {
    const local = await get('list');
    return Array.isArray(local) ? { list: local, from: 'local' } : { list: fileList(), from: 'file' };
  }
  return { get, set, del, current, fileList };
})();
