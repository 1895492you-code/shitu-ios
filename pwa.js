/* 拾途 · PWA：注册离线缓存（sw.js）。
 * 只在正式网页里生效；claude.ai 的测试版在 iframe 里、本地双击打开是 file://，都会跳过。 */
(() => {
  if (!('serviceWorker' in navigator) || !window.isSecureContext || window.top !== window || !/^https?:$/.test(location.protocol)) return;
  addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
      const reg = await navigator.serviceWorker.ready;
      // 首屏加载完再慢慢存素材。开了省流量模式就只存看过的
      if (!navigator.connection?.saveData) setTimeout(() => reg.active?.postMessage({ type: 'warm' }), 3000);
    } catch (e) { console.warn('离线缓存没有启用', e); }
  });
})();
