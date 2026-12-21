/**
 * 拾途 · Claude 代理（Cloudflare Worker）
 * 让网站访客不用填 key，用站长的 Claude key，每个 IP 有免费次数。
 *
 * 需要在 Cloudflare 里配置：
 *   Secret  ANTHROPIC_API_KEY   你的 Anthropic API key（只存在 Cloudflare，网页和仓库里都没有）
 *   Secret  ADMIN_PASSWORD      后台管理次数用的密码
 *   KV 绑定 QUOTA               存每个 IP 的已用次数、单独设置的次数、详情缓存
 *   变量    ALLOWED_ORIGINS     允许调用的网站，逗号分隔，如 https://1895492you-code.github.io
 *   变量    FREE_LIMIT          （可选）默认每个 IP 的免费次数，不填为 5；后台改过以后以后台为准
 *   变量    DAILY_CAP           （可选）全站每天最多调用多少次，防止被刷，不填为 300
 *
 * 接口：
 *   GET  /quota                         → { used, limit, left }
 *   POST /v1/messages                   → 转发给 Anthropic（流式），每次扣 1 次
 *        请求头 x-shitu-kind: rec       → 推荐详情：同样的内容全站只生成一次，之后直接读缓存，不扣次数
 *   GET  /admin/ips                     → 已用次数列表（要 Authorization: Bearer 密码）
 *   POST /admin/config  { limit }       → 改默认次数
 *   POST /admin/ip      { ip, limit, reset } → 给某个 IP 单独设次数（limit 为 null 恢复默认）、清零
 */
const MODELS = ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'];
const MAX_TOKENS = 16000;

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), origin = req.headers.get('origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
    const okOrigin = allowed.includes(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    const cors = {
      'access-control-allow-origin': okOrigin ? origin : (allowed[0] || ''),
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': 'content-type, authorization, x-shitu-kind',
      'access-control-expose-headers': 'x-shitu-left, x-shitu-limit',
      'vary': 'origin'
    };
    const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...cors, ...extra } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (!env.QUOTA) return json({ error: { message: 'Worker 还没绑定 KV（QUOTA）' } }, 500);

    const ip = req.headers.get('cf-connecting-ip') || '0.0.0.0';
    const defLimit = async () => { const v = await env.QUOTA.get('cfg:limit'); return v != null ? +v : +(env.FREE_LIMIT || 5); };
    const limitOf = async ip => { const v = await env.QUOTA.get('lim:' + ip); return v != null ? +v : defLimit(); };
    const usedOf = async ip => +(await env.QUOTA.get('use:' + ip) || 0);

    /* ---------- 管理 ---------- */
    if (url.pathname.startsWith('/admin/')) {
      const auth = req.headers.get('authorization') || '';
      if (!env.ADMIN_PASSWORD || !okOrigin && origin) return json({ error: { message: '不允许' } }, 403);
      if (!timingSafeEq(auth, 'Bearer ' + env.ADMIN_PASSWORD)) return json({ error: { message: '密码不对' } }, 401);
      if (url.pathname === '/admin/ips' && req.method === 'GET') {
        const rows = {}; let cursor;
        for (const pre of ['use:', 'lim:']) {
          cursor = undefined;
          do {
            const page = await env.QUOTA.list({ prefix: pre, cursor });
            for (const k of page.keys) { const ip = k.name.slice(pre.length); (rows[ip] ||= { ip })[pre === 'use:' ? 'used' : 'limit'] = +(await env.QUOTA.get(k.name) || 0); }
            cursor = page.list_complete ? undefined : page.cursor;
          } while (cursor);
        }
        const today = new Date().toISOString().slice(0, 10);
        return json({ default: await defLimit(), today: +(await env.QUOTA.get('day:' + today) || 0), dailyCap: +(env.DAILY_CAP || 300),
          ips: Object.values(rows).map(r => ({ ip: r.ip, used: r.used || 0, limit: r.limit ?? null })).sort((a, b) => b.used - a.used) });
      }
      if (req.method === 'POST') {
        let b; try { b = await req.json(); } catch { return json({ error: { message: '格式不对' } }, 400); }
        if (url.pathname === '/admin/config') {
          const n = Math.floor(+b.limit); if (!(n >= 0 && n <= 10000)) return json({ error: { message: '次数要是 0–10000 的整数' } }, 400);
          await env.QUOTA.put('cfg:limit', String(n)); return json({ ok: true, default: n });
        }
        if (url.pathname === '/admin/ip') {
          const ip = String(b.ip || '').trim(); if (!/^[0-9a-fA-F:.]{3,45}$/.test(ip)) return json({ error: { message: 'IP 格式不对' } }, 400);
          if (b.limit === null) await env.QUOTA.delete('lim:' + ip);
          else if (b.limit !== undefined) { const n = Math.floor(+b.limit); if (!(n >= 0 && n <= 10000)) return json({ error: { message: '次数要是 0–10000 的整数' } }, 400); await env.QUOTA.put('lim:' + ip, String(n)); }
          if (b.reset) await env.QUOTA.delete('use:' + ip);
          return json({ ok: true, ip, used: await usedOf(ip), limit: await limitOf(ip) });
        }
      }
      return json({ error: { message: '没有这个接口' } }, 404);
    }

    if (!okOrigin) return json({ error: { message: '这个网站不在允许名单里' } }, 403);

    /* ---------- 剩余次数 ---------- */
    if (url.pathname === '/quota' && req.method === 'GET') {
      const used = await usedOf(ip), limit = await limitOf(ip);
      return json({ used, limit, left: Math.max(0, limit - used) });
    }

    /* ---------- 转发 ---------- */
    if (url.pathname === '/v1/messages' && req.method === 'POST') {
      if (!env.ANTHROPIC_API_KEY) return json({ error: { message: 'Worker 还没配置 ANTHROPIC_API_KEY' } }, 500);
      let body; try { body = await req.json(); } catch { return json({ error: { message: '格式不对' } }, 400); }
      const clean = {
        model: MODELS.includes(body.model) ? body.model : MODELS[0],
        max_tokens: Math.min(MAX_TOKENS, Math.max(256, +body.max_tokens || 4000)),
        stream: true, messages: Array.isArray(body.messages) ? body.messages.slice(0, 4) : []
      };
      if (clean.model !== 'claude-haiku-5-5') { clean.output_config = { effort: 'medium' }; clean.fallbacks = 'default'; }
      if (!clean.messages.length || JSON.stringify(clean.messages).length > 6e6) return json({ error: { message: '内容太长或为空' } }, 400);

      const kind = req.headers.get('x-shitu-kind') === 'rec' ? 'rec' : 'gen';
      let cacheKey = null;
      if (kind === 'rec') {
        cacheKey = 'rec:' + await sha256(JSON.stringify(clean.messages));
        const hit = await env.QUOTA.get(cacheKey);
        if (hit) return sse(hit, cors, { 'x-shitu-left': String(Math.max(0, await limitOf(ip) - await usedOf(ip))) });
      }
      const used = await usedOf(ip), limit = await limitOf(ip);
      if (used >= limit) return json({ error: { type: 'quota', message: `免费次数用完了（${limit} 次）` }, used, limit, left: 0 }, 429, { 'x-shitu-left': '0', 'x-shitu-limit': String(limit) });
      const today = new Date().toISOString().slice(0, 10), dayUsed = +(await env.QUOTA.get('day:' + today) || 0);
      if (dayUsed >= +(env.DAILY_CAP || 300)) return json({ error: { type: 'busy', message: '今天的免费额度已经被用完了，明天再来，或填自己的 key' } }, 429);
      await env.QUOTA.put('use:' + ip, String(used + 1));
      await env.QUOTA.put('day:' + today, String(dayUsed + 1), { expirationTtl: 3 * 86400 });

      const headers = { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' };
      if (clean.fallbacks) headers['anthropic-beta'] = 'server-side-fallback-2026-07-01';
      const up = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers, body: JSON.stringify(clean) });
      const left = String(Math.max(0, limit - used - 1));
      if (!up.ok) {
        await env.QUOTA.put('use:' + ip, String(used));  // 出错不扣次数
        const t = await up.text();
        return new Response(t, { status: up.status, headers: { 'content-type': 'application/json', ...cors, 'x-shitu-left': String(limit - used) } });
      }
      if (!cacheKey) return new Response(up.body, { status: 200, headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store', ...cors, 'x-shitu-left': left, 'x-shitu-limit': String(limit) } });
      // 推荐详情：边转发边记下全文，结束后写进缓存
      const [a, b] = up.body.tee();
      const save = (async () => { const text = await collectText(b); if (text) await env.QUOTA.put(cacheKey, text, { expirationTtl: 30 * 86400 }); })();
      ctx.waitUntil(save);
      return new Response(a, { status: 200, headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store', ...cors, 'x-shitu-left': left, 'x-shitu-limit': String(limit) } });
    }
    return json({ error: { message: '没有这个接口' } }, 404);
  }
};

function timingSafeEq(a, b) { if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }
async function sha256(s) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join(''); }
async function collectText(stream) {
  const r = stream.getReader(), dec = new TextDecoder(); let buf = '', text = '', stop = null;
  for (;;) { const { value, done } = await r.read(); if (done) break; buf += dec.decode(value, { stream: true });
    let i; while ((i = buf.indexOf('\n\n')) >= 0) { const line = buf.slice(0, i).split('\n').find(l => l.startsWith('data:')); buf = buf.slice(i + 2); if (!line) continue;
      try { const ev = JSON.parse(line.slice(5)); if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') text += ev.delta.text; else if (ev.type === 'message_delta') stop = ev.delta?.stop_reason || stop; } catch {} } }
  return stop === 'end_turn' ? text : '';
}
// 缓存命中时，按 Anthropic 的流式格式返回，前端不用分两套
function sse(text, cors, extra) {
  const ev = (t, o) => `event: ${t}\ndata: ${JSON.stringify(o)}\n\n`;
  const out = ev('content_block_delta', { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } })
    + ev('message_delta', { type: 'message_delta', delta: { stop_reason: 'end_turn' } }) + ev('message_stop', { type: 'message_stop' });
  return new Response(out, { status: 200, headers: { 'content-type': 'text/event-stream', 'x-shitu-cache': 'hit', ...cors, ...extra } });
}
