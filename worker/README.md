# 拾途 Claude 代理（Cloudflare Worker）

网站上的「交给拾途」、推荐详情等会经过这个 Worker 调 Claude。你的 key 只存在 Cloudflare 的 Secret 里，网页和 GitHub 仓库里都没有。每个 IP 默认免费 5 次，次数在后台 admin.html 的「免费额度」里改。

## 部署步骤（Cloudflare 免费版即可）

1. 登录 https://dash.cloudflare.com ，左侧「Workers 和 Pages」→「创建」→「创建 Worker」，名字填 `shitu-proxy`，点「部署」。
2. 部署后点「编辑代码」，把 `shitu-proxy.js` 的全部内容粘进去，替换原有代码，点「部署」。
3. 左侧「存储和数据库」→「KV」→「创建命名空间」，名字随意（如 `shitu-quota`）。
4. 回到 Worker →「设置」→「绑定」→「添加」→「KV 命名空间」，变量名填 `QUOTA`，选刚建的命名空间。
5. 「设置」→「变量和机密」→「添加」：
   - 类型「机密」，名称 `ANTHROPIC_API_KEY`，值填你的 Claude key（自己填，不要发给任何人）。
   - 类型「机密」，名称 `ADMIN_PASSWORD`，值自己定一个后台密码。
   - 类型「文本」，名称 `ALLOWED_ORIGINS`，值 `https://1895492you-code.github.io`
   - （可选）`FREE_LIMIT` 默认次数，不填就是 5；`DAILY_CAP` 全站每天上限，不填就是 300。
6. 保存后复制 Worker 地址（形如 `https://shitu-proxy.xxx.workers.dev`）。
7. 打开 https://1895492you-code.github.io/shitu-ios/admin.html ，在「免费额度」里填代理地址和后台密码，点「读取」能看到默认次数就通了；再点「把代理地址写进网站」（需要上面 GitHub 令牌），或者把地址告诉 Claude 来改 `config.js`。
8. 强烈建议：到 https://console.anthropic.com 给这个 key 设每月花费上限。按 IP 限制挡不住换 IP 的人，花费上限才是兜底。

## 规则

- 每次生成路线、改路线、生成推荐详情算 1 次；上游出错不扣次数。
- 推荐详情会全站缓存 30 天，第二个人点同一个推荐不扣次数。
- 次数用完：App 提示「免费次数用完了」，可以在「我的 → AI 接口」填自己的 key，或者继续看示例。
- 后台可以：改默认次数、给某个 IP 单独设次数（留空恢复默认）、清零某个 IP、看今天全站用了多少。
- 只允许 claude-opus-5-5 / sonnet-5-5 / haiku-5-5，max_tokens 最多 16000。
- claude.ai 的 Artifact 里不会走这个代理（页面不允许外部请求），那里用 claude.ai 自己的通道。
