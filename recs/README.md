# 拾途推荐 · 数据文件夹

首页「拾途推荐」从这里随机挑卡片（每次进入首页重新随机，最多 10 张；少于 3 条时补上内置示例）。
点开卡片，拾途按地点名称调 Claude 生成详情（亮点、介绍、怎么去、3–4 站顺序、花费），生成一次后存在浏览器里。
没连上 Claude 时显示一份简版示例。

## 加数据，两种方式

1. **后台页**：打开 `admin.html`，上传照片、填地点名称，保存后同一浏览器的 App 马上能看到。
   要让所有人看到：在后台「提交到 GitHub」（需要仓库的 fine-grained 令牌，Contents 读写），或「下载 recs.zip」后替换本文件夹。
2. **手动**：照片放进 `recs/photos/`，在 `recs/recs.js` 里加一行：
   `{ id: 'xihu', name: '西湖', photo: 'recs/photos/xihu.jpg', city: '杭州', note: '', tags: ['看日落'] }`
   tags 可选：周末两天 / 雨天 / 看日落 / 市集。

## 2026-12-22 新加 15 条的照片出处（Pexels，免费可商用）

| 推荐 | 文件 | Pexels 照片 |
| --- | --- | --- |
| 断桥 · 白堤 | baidi.jpg | https://www.pexels.com/photo/xi-lake-during-golden-hour-11798482/ |
| 胜利河美食街 | shengli.jpg | https://www.pexels.com/photo/people-eating-street-food-14095326/ |
| 南宋御街 | yujie.jpg | https://www.pexels.com/photo/people-in-alley-with-food-bars-in-town-15915265/ |
| 小河直街 | xiaohe.jpg | https://www.pexels.com/photo/traditional-street-scene-in-hangzhou-china-37436584/ |
| 雷峰塔 | leifeng.jpg | https://www.pexels.com/photo/autumn-view-of-leifeng-pagoda-at-west-lake-hangzhou-30629864/ |
| 飞来峰 · 灵隐寺 | lingyin.jpg | https://www.pexels.com/photo/stone-buddha-statue-15816401/ |
| 龙井村 | longjing.jpg | https://www.pexels.com/photo/aerial-view-of-lush-longjing-tea-plantations-in-hangzhou-32454737/ |
| 梅家坞 | meijiawu.jpg | https://www.pexels.com/photo/green-tea-fields-and-fog-covered-mountains-in-the-distance-16256383/ |
| 莫干山 | moganshan.jpg | https://www.pexels.com/photo/sunlight-filtering-through-bamboo-forest-41339766/ |
| 千岛湖 | qiandao.jpg | https://www.pexels.com/photo/aerial-view-of-islands-on-the-qiandao-lake-hangzhou-zhejiang-province-china-17754422/ |
| 西溪湿地 | xixi.jpg | https://www.pexels.com/photo/selective-focus-photography-of-bare-tree-with-body-of-water-background-905194/ |
| 湘湖 | xianghu.jpg | https://www.pexels.com/photo/egret-standing-in-marsh-by-lake-shore-20526533/ |
| 城市阳台 | yangtai.jpg | https://www.pexels.com/photo/stunning-night-skyline-of-hangzhou-china-with-reflections-34990938/ |
| 云栖竹径 | yunqi.jpg | https://www.pexels.com/photo/photo-of-a-bamboo-forest-15549131/ |
| 朱家角古镇 | zhujiajiao.jpg | https://www.pexels.com/photo/river-between-houses-4412615/ |

部分照片是同类场景的示意图（比如莫干山用的是浙江的竹林，胜利河、南宋御街用的是相似的小吃街），换成实拍可以在后台直接替换照片。

## 2026-12-23 又加 20 条的照片出处（Pexels，免费可商用）

| 推荐 | 文件 | Pexels 照片 |
| --- | --- | --- |
| 九溪十八涧 | jiuxi.jpg | https://www.pexels.com/photo/19011785/ |
| 杭州植物园 | zhiwuyuan.jpg | https://www.pexels.com/photo/16050156/ |
| 太子湾公园 | taiziwan.jpg | https://www.pexels.com/photo/16050142/ |
| 宋城 | songcheng.jpg | https://www.pexels.com/photo/9275457/ |
| 拱宸桥 · 大运河 | gongchen.jpg | https://www.pexels.com/photo/18239767/ |
| 浙江省博物馆 · 孤山馆 | zjbwg.jpg | https://www.pexels.com/photo/30810452/ |
| 中国茶叶博物馆 | chabo.jpg | https://www.pexels.com/photo/39405344/ |
| 河坊街 · 清河坊 | hefang.jpg | https://www.pexels.com/photo/18690948/ |
| 满觉陇 | manjuelong.jpg | https://www.pexels.com/photo/38407494/ |
| 宝石山 | baoshishan.jpg | https://www.pexels.com/photo/35416950/ |
| 六和塔 · 钱塘江 | liuhe.jpg | https://www.pexels.com/photo/30371594/ |
| 天目里 | tianmuli.jpg | https://www.pexels.com/photo/34725021/ |
| 良渚古城遗址公园 | liangzhu.jpg | https://www.pexels.com/photo/30685516/ |
| 径山寺 | jingshan.jpg | https://www.pexels.com/photo/15214153/ |
| 龙门古镇 | longmen.jpg | https://www.pexels.com/photo/33685973/ |
| 桐庐 · 瑶琳仙境 | tonglu.jpg | https://www.pexels.com/photo/18696101/ |
| 安吉竹海 | anji.jpg | https://www.pexels.com/photo/12736039/ |
| 绍兴 · 鲁迅故里 | shaoxing.jpg | https://www.pexels.com/photo/37015398/ |
| 西塘古镇 | xitang.jpg | https://www.pexels.com/photo/35769230/ |
| 武林夜市 | wulin.jpg | https://www.pexels.com/photo/30393392/ |

这 20 条每条都写好了详情和预排行程，每一站都有配图。部分是同类场景的示意图（比如良渚用的是航拍稻田，安吉用的是杭州的竹林），后台可以直接换成实拍。

## 站点配图（行程里每一站的照片）

recs/photos/stops/<Pexels 照片编号>.jpg，原图地址是 https://www.pexels.com/photo/<编号>/ 。其余站点用的是 App 自带的 assets/ 图片或推荐主图。都是同类场景的示意图，不一定是该地点实拍。
