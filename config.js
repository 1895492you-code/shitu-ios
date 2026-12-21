/* 拾途 · 网站配置（会公开，不要放 key）
 * proxy：Cloudflare Worker 代理地址。填了以后，访客不用填 key，每个 IP 有免费次数（次数在后台改）。
 *        不填就只有「claude.ai 里打开」和「自己填 key」两种方式。
 */
window.SHITU_CONFIG = {
  proxy: 'https://shitu-proxy.1895492you.workers.dev'
};
