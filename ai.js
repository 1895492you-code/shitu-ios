/* 拾途 · 旅程助手 Skill 接口
 * 三种通道，按顺序自动选择：
 *   1. claude.ai 页面自带的 Claude（window.claude.use('sample')）：不需要 key，第一次会请你授权
 *   2. Anthropic Messages API：在「我的」填 API key，只存在本机浏览器
 *   3. 都没有：返回 null，App 用内置示例路线演示
 * Skill 规则 = 「我的」里可编辑的 SKILL.md + reference/output-schema.md，拼进提示词。
 */
window.ShituAI = (() => {
  const store = {
    get(k, d) { try { const v = localStorage.getItem('shitu-ios-' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('shitu-ios-' + k, JSON.stringify(v)); } catch {} }
  };
  let samplePromise = null;
  function getSample() {
    if (!samplePromise) samplePromise = (async () => {
      try { return window.claude?.use ? await window.claude.use('sample') : null; } catch { return null; }
    })();
    return samplePromise;
  }
  // 站长的 Claude 代理（Cloudflare Worker，每个 IP 有免费次数），地址在 config.js
  const PROXY = (window.SHITU_CONFIG?.proxy || '').replace(/\/+$/, '');
  let quota = null, quotaAt = 0;  // { used, limit, left }
  async function getQuota(force) {
    if (!PROXY) return null;
    if (!force && quota && Date.now() - quotaAt < 60e3) return quota;
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 5000);
      const r = await fetch(PROXY + '/quota', { signal: ctl.signal }); clearTimeout(t);
      if (!r.ok) throw 0; quota = await r.json(); quotaAt = Date.now();
    } catch { quota = null; quotaAt = Date.now(); }
    return quota;
  }
  async function channel() {
    if (await getSample()) return 'claude';
    if (store.get('apiKey', '')) return 'api';
    const q = await getQuota();
    if (q && q.left > 0) return 'proxy';
    return 'demo';
  }
  /** 没有通道的原因：'quota' = 免费次数用完；'none' = 没配置 */
  async function why() { const q = await getQuota(); return q && q.left <= 0 ? 'quota' : 'none'; }

  function skillText() { return store.get('skill', null) || window.SHITU_SKILL.skill; }

  function buildPrompt(payload) {
    return `你是拾途 App 背后的旅程助手。严格按下面的 Skill 规则处理这次请求。

${skillText()}

---
# reference/output-schema.md
${window.SHITU_SKILL.schema}

---
# 本次请求（App 传入）
\`\`\`json
${JSON.stringify(payload, null, 1)}
\`\`\`

补充：trip.days[].stops[] 里额外写一个 name 字段（地点名），方便 App 显示。sources 里 kind 为 screenshot 的，按 image_index 对应随消息附上的第几张图（从 0 数）。只输出一个 JSON 对象，不要用代码块包裹，不要有任何其他文字。`;
  }

  function parseJSON(t) {
    const a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a < 0 || b < a) throw new Error('回答里没有 JSON');
    return JSON.parse(t.slice(a, b + 1));
  }

  // Messages API，流式读取，用来推进进度条
  async function viaApi(prompt, { signal, onText, images: opts_images, proxy, kind }) {
    const model = store.get('model', 'claude-opus-5-5');
    const imgs = (opts_images || []).map(u => { const m = u.match(/^data:([^;]+);base64,(.*)$/); return m ? { type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } } : null; }).filter(Boolean);
    const body = { model, max_tokens: 16000, stream: true, messages: [{ role: 'user', content: imgs.length ? [...imgs, { type: 'text', text: prompt }] : prompt }] };
    if (model !== 'claude-haiku-5-5') { body.output_config = { effort: 'medium' }; body.fallbacks = 'default'; }
    const headers = proxy ? { 'content-type': 'application/json', 'x-shitu-kind': kind || 'gen' } : {
      'content-type': 'application/json',
      'x-api-key': store.get('apiKey', ''),
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true'
    };
    if (!proxy && body.fallbacks) headers['anthropic-beta'] = 'server-side-fallback-2026-07-01';
    const res = await fetch(proxy ? PROXY + '/v1/messages' : 'https://api.anthropic.com/v1/messages', { method: 'POST', headers, body: JSON.stringify(body), signal });
    if (proxy) { const left = res.headers.get('x-shitu-left'); if (left != null && quota) { quota = { ...quota, left: +left, used: quota.limit - +left }; quotaAt = Date.now(); } }
    if (!res.ok) {
      let msg = res.status + '', type = '';
      try { const j = await res.json(); msg = j.error?.message || msg; type = j.error?.type || ''; } catch {}
      if (proxy && type === 'quota') { quota = { ...(quota || {}), left: 0 }; quotaAt = Date.now(); }
      const e = new Error(res.status === 401 && !proxy ? 'API key 不对' : type ? msg : res.status === 429 ? '调用太频繁，稍等再试' : msg); e.status = res.status; e.type = type; throw e;
    }
    const reader = res.body.getReader(), dec = new TextDecoder();
    let buf = '', text = '', stop = null;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
        const line = chunk.split('\n').find(l => l.startsWith('data:'));
        if (!line) continue;
        let ev; try { ev = JSON.parse(line.slice(5)); } catch { continue; }
        if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') { text += ev.delta.text; onText?.(text); }
        else if (ev.type === 'message_delta') stop = ev.delta?.stop_reason || stop;
        else if (ev.type === 'error') throw new Error(ev.error?.message || '生成出错');
      }
    }
    if (stop === 'refusal') throw new Error('这次请求被安全规则拦下了，换个说法再试');
    return { text, truncated: stop === 'max_tokens' };
  }

  async function viaClaude(prompt, { signal, onText, images, plain }) {
    const sample = await getSample();
    const o = { signal, onText: ({ text }) => onText?.(text) };
    if (images?.length) {
      let ok = false; try { ok = !!(await sample.limits?.())?.images; } catch {}
      if (ok) o.images = images.map(u => { const [h, b] = u.split(','), bin = atob(b), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: h.slice(5).split(';')[0] }); });
      else prompt += plain ? '\n\n（照片没能传给你，只按文字信息写。）' : '\n\n（这次有 ' + images.length + ' 张截图没能传给你，按文字信息处理，并在 sources 里把截图标成 failed。）';
    }
    const r = await sample(prompt, o);
    return { text: r.text, truncated: !!r.truncated };
  }

  /** 调一次 Skill。返回 { json, raw, via } ；没有可用通道时返回 null */
  async function run(payload, opts = {}) {
    const ch = await channel();
    if (ch === 'demo') return null;
    const prompt = buildPrompt(payload);
    const r = ch === 'claude' ? await viaClaude(prompt, opts) : await viaApi(prompt, { ...opts, proxy: ch === 'proxy' });
    const json = parseJSON(r.text);
    return { json, raw: r.text, via: ch, truncated: r.truncated };
  }

  /** 直接发一段提示词（不拼 Skill），要求回 JSON。没有可用通道时返回 null */
  async function ask(prompt, opts = {}) {
    const ch = await channel();
    if (ch === 'demo') return null;
    const r = ch === 'claude' ? await viaClaude(prompt, { ...opts, plain: true }) : await viaApi(prompt, { ...opts, proxy: ch === 'proxy' });
    return { json: parseJSON(r.text), raw: r.text, via: ch };
  }

  return { run, ask, channel, why, getQuota, hasProxy: !!PROXY, store, skillText };
})();
