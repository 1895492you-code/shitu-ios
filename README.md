# 拾途 · iOS 手机版 HTML 原型

纯静态网页，打开 `index.html` 即可（只适配手机竖屏）。

- 首页「拾途推荐」的数据在 `recs/`，后台页 `admin.html` 可以上传照片、填地点名称并提交回这个仓库。
- AI：在「我的 → 关于拾途 → AI 接口」填自己的 Anthropic API key（只存在浏览器里）；不填就用示例数据。
- 天气来自 Open-Meteo（CC BY 4.0）。
- PWA：`manifest.webmanifest`（名称、图标）、`icons/`、`pwa.js`（注册）、`sw.js`（离线缓存，规则写在文件开头）。iPhone 用 Safari 打开网址，选「分享 → 添加到主屏幕」。
