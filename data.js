/* 拾途 · 演示数据：首页 7 张推荐（文字取自 Figma H-1b / H-7 / H-5 / B-2w，西湖一条与稿子完全一致，其他 6 条按同样格式补的示例） */
window.SHITU_DATA = (() => {
  const A = n => 'assets/' + n;
  // tip.k: reminder 提醒（蓝）/ calm 慢慢走（灰）/ coral 早茶（米）
  const RECS = [
    { id:'xihu', title:'西湖 · 曲院风荷', tripTitle:'西湖半日游', img:A('p-quyuan.jpg'), tag:'清晨散步', tags:['清晨散步','全程平路'],
      km:3, east:11, span:'半天', cost:60, cats:['all','wk'], filters:['half','old'],
      hl:'清晨散步 · 全程平路', area:'杭州 · 西湖区', wx:['18°','周六 · 晴'],
      why:'沿湖走一段平路，清早人少。逛完曲院风荷，顺路去苏堤和孤山，最后到知味观吃早茶。',
      how:'地铁 25 分钟', best:'6:30–9:00', ticket:'成人 ¥30 · 儿童 ¥15', walk:3.6, costNote:'含交通和早茶 · 估算',
      sum:'沿湖 4 站，最后去知味观吃早茶', pill:'沿湖走 4 站', runSub:'按沿湖步行距离安排顺序', along:'西湖沿线', start:'06:30', mode:'步行',
      stops:[
        {name:'曲院风荷', img:A('p-quyuan.jpg'), type:'湖景', first:'沿湖散步', stay:60, tip:{k:'reminder', l:'提醒', t:'从北门进'}, open:'全天开放'},
        {name:'苏堤', img:A('p-jiangbian.jpg'), type:'散步', leg:30, stay:50, tip:{k:'calm', l:'慢慢走', t:'沿途有长椅'}, open:'全天开放'},
        {name:'孤山', img:A('p-gushan.jpg'), type:'拍照', leg:20, stay:30, open:'全天开放'},
        {name:'知味观', img:A('p-zaocan.jpg'), type:'早茶', leg:20, stay:45, tip:{k:'coral', l:'早茶', t:'{end} 结束'}, open:'07:00–21:00'} ] },
    { id:'laocheng', title:'老城日落', listTitle:'老城 · 看日落', tripTitle:'老城看日落', img:A('p-laocheng.jpg'), tag:null, tags:['傍晚散步','看日落'],
      km:4, east:8, span:'傍晚', cost:80, cats:['all','sun','wk'], filters:['half'],
      hl:'傍晚散步 · 看日落', area:'杭州 · 上城区', wx:['16°','周六 · 晴'],
      why:'下午先在老街慢慢逛，傍晚去河畔市集吃点东西，最后走到江边公园等日落，全程不用打车。',
      how:'公交 20 分钟', best:'15:30–17:30', ticket:'免费', walk:2.4, costNote:'含小吃和公交 · 估算',
      sum:'老街 → 市集 → 江边看日落', runSub:'按日落时间倒排顺序', along:'老城沿线', start:'15:30', mode:'步行',
      stops:[
        {name:'老街', img:A('p-laocheng.jpg'), type:'逛街', first:'老街慢逛', stay:60, tip:{k:'reminder', l:'提醒', t:'北口人少'}, open:'全天'},
        {name:'河畔市集', img:A('p-shiji.jpg'), type:'小吃', leg:10, stay:50, tip:{k:'calm', l:'周六', t:'开到 19:00'}, open:'周六 15:00–19:00'},
        {name:'江边公园', img:A('p-jiangbian.jpg'), type:'日落', leg:12, stay:40, tip:{k:'coral', l:'日落', t:'约 16:58'}, open:'全天'} ] },
    { id:'guzhen', title:'江南古镇慢一天', tripTitle:'古镇慢一天', img:A('p-guzhen.jpg'), tag:'适合爸妈', tags:['古镇漫游','适合爸妈'],
      km:85, east:78, span:'一天', cost:180, cats:['all','wk'], filters:['day','old'],
      hl:'古镇漫游 · 适合爸妈', area:'嘉兴 · 桐乡', wx:['15°','周六 · 多云'],
      why:'早上开车过去，先坐摇橹船看河道，中午吃农家菜，下午逛染坊和茶馆，傍晚看完夜景再回。',
      how:'自驾 1 小时 30 分', best:'09:30–19:00', ticket:'通票 ¥150', walk:5.2, costNote:'含门票和两餐 · 估算',
      sum:'古镇 6 站，傍晚看完夜景回', runSub:'按爸妈的步行节奏安排顺序', along:'古镇里', start:'09:30', mode:'步行',
      stops:[
        {name:'东栅老街', img:A('p-guzhen.jpg'), type:'老街', first:'先慢慢逛', stay:60, open:'08:00–17:30'},
        {name:'摇橹船', img:A('p-jiangbian.jpg'), type:'坐船', leg:8, stay:30, tip:{k:'reminder', l:'提醒', t:'码头现场排队'}, open:'08:30–17:00'},
        {name:'农家菜', img:A('p-zaocan.jpg'), type:'午饭', leg:10, stay:60, open:'11:00–14:00'},
        {name:'蓝印花布染坊', img:A('p-meishuguan.jpg'), type:'手作', leg:12, stay:40, open:'09:00–17:00'},
        {name:'河边茶馆', img:A('p-shiji.jpg'), type:'歇脚', leg:10, stay:60, tip:{k:'calm', l:'歇脚', t:'靠窗看河'}, open:'10:00–20:00'},
        {name:'西栅夜景', img:A('p-laocheng.jpg'), type:'夜景', leg:20, stay:60, tip:{k:'coral', l:'夜景', t:'{end} 结束'}, open:'到 22:00'} ] },
    { id:'meishu', title:'雨天逛美术馆', tripTitle:'雨天美术馆', img:A('p-meishuguan.jpg'), tag:'雨天也能去', tags:['室内为主','雨天也能去'],
      km:5, east:9, span:'半天', cost:50, cats:['all','rain'], filters:['half','rain','old'],
      hl:'室内为主 · 雨天也能去', area:'杭州 · 上城区', wx:['12°','周日 · 小雨'],
      why:'下雨也不怕，大部分时间在室内。看完展去面包店歇脚，再到有棚的市集逛一圈。',
      how:'地铁 18 分钟', best:'13:30–17:00', ticket:'¥40（需预约）', walk:1.6, costNote:'含门票和下午茶 · 估算',
      sum:'美术馆 → 面包店 → 市集', runSub:'按预约时段安排顺序', along:'老城', start:'13:30', mode:'步行',
      stops:[
        {name:'城市美术馆', img:A('p-meishuguan.jpg'), type:'看展', first:'14:00 场', stay:90, tip:{k:'coral', l:'需要你做', t:'提前约 14:00 场'}, open:'09:00–17:00 周日闭馆'},
        {name:'麦香面包 老街店', img:A('p-zaocan.jpg'), type:'歇脚', leg:10, stay:30, tip:{k:'reminder', l:'提醒', t:'先取号'}, open:'08:00–18:00'},
        {name:'河畔市集', img:A('p-shiji.jpg'), type:'逛逛', leg:8, stay:40, open:'周六 15:00–19:00'} ] },
    { id:'shiji', title:'河畔市集', tripTitle:'河畔市集', img:A('p-shiji.jpg'), tag:'周末限定', tags:['周末限定','逛吃'],
      km:6, east:7, span:'傍晚', cost:70, cats:['all','mkt','sun','wk'], filters:['half'],
      hl:'周末限定 · 逛吃', area:'杭州 · 上城区', wx:['16°','周六 · 晴'],
      why:'市集只在周六晚上开，先去江边看日落，再从北门进市集逛吃，最后去老街走走消食。',
      how:'公交 25 分钟', best:'16:00–19:00', ticket:'免费', walk:2.1, costNote:'含小吃 · 估算',
      sum:'江边日落 → 市集 → 老街', runSub:'按市集开放时间安排顺序', along:'江边', start:'16:00', mode:'步行',
      stops:[
        {name:'江边公园', img:A('p-jiangbian.jpg'), type:'日落', first:'等日落', stay:40, open:'全天'},
        {name:'河畔市集', img:A('p-shiji.jpg'), type:'逛吃', leg:12, stay:80, tip:{k:'reminder', l:'提醒', t:'北门进，南门周末不开'}, open:'周六 15:00–19:00'},
        {name:'老街', img:A('p-laocheng.jpg'), type:'散步', leg:10, stay:40, open:'全天'} ] },
    { id:'jiangbian', title:'江边公园', tripTitle:'江边轻松走', img:A('p-jiangbian.jpg'), tag:'轻松步行', tags:['轻松步行','全程平路'],
      km:3, east:10, span:'半天', cost:30, cats:['all','sun'], filters:['half','old'],
      hl:'轻松步行 · 全程平路', area:'杭州 · 滨江区', wx:['17°','周六 · 晴'],
      why:'沿江步道很平，走累了随时坐。中间在市集买点吃的，傍晚刚好看日落。',
      how:'地铁 30 分钟', best:'14:30–17:30', ticket:'免费', walk:3.0, costNote:'含小吃 · 估算',
      sum:'沿江 3 站，傍晚看日落', runSub:'按沿江步行距离安排顺序', along:'江边', start:'14:30', mode:'步行',
      stops:[
        {name:'江边公园', img:A('p-jiangbian.jpg'), type:'散步', first:'沿江走', stay:60, open:'全天'},
        {name:'河畔市集', img:A('p-shiji.jpg'), type:'小吃', leg:15, stay:40, open:'周六 15:00–19:00'},
        {name:'观景台', img:A('p-laocheng.jpg'), type:'日落', leg:15, stay:40, tip:{k:'coral', l:'日落', t:'约 16:58'}, open:'全天'} ] },
    { id:'zaocan', title:'老街早餐地图', tripTitle:'老街早餐', img:A('p-zaocan.jpg'), tag:'本地早餐', tags:['本地早餐','早起'],
      km:2, east:6, span:'上午', cost:40, cats:['all','mkt'], filters:['half'],
      hl:'本地早餐 · 早起', area:'杭州 · 上城区', wx:['14°','周六 · 晴'],
      why:'三家本地人常去的早餐，步行都在 10 分钟内。早点去不用排队，吃完在老街走走。',
      how:'步行 25 分钟', best:'07:00–09:30', ticket:'免费', walk:1.2, costNote:'三顿早餐 · 估算',
      sum:'老街 3 家早餐，9 点半前吃完', runSub:'按排队时间安排顺序', along:'老街', start:'07:00', mode:'步行',
      stops:[
        {name:'知味观', img:A('p-zaocan.jpg'), type:'小笼', first:'先吃小笼', stay:40, tip:{k:'reminder', l:'提醒', t:'7 点前到不排队'}, open:'07:00–21:00'},
        {name:'麦香面包 老街店', img:A('p-meishuguan.jpg'), type:'面包', leg:8, stay:25, open:'08:00–18:00'},
        {name:'老街', img:A('p-laocheng.jpg'), type:'散步', leg:5, stay:40, open:'全天'} ] }
  ];
  const CHIPS = [['all','全部','cat-all.svg'],['wk','周末两天','cat-weekend.svg'],['rain','雨天','cat-rain.svg'],['sun','看日落','cat-sunset.svg'],['mkt','市集','cat-market.svg']];
  const FILTERS = [['all','全部'],['half','半天'],['day','一天'],['rain','雨天也能去'],['old','带老人']];
  const CITIES_HOT = ['北京','上海','广州','深圳','南京','成都','厦门','西安'];
  const CITIES_HIST = ['杭州','上海','苏州','莫干山'];
  // 自选位置到各推荐的距离（km），H-7b 稿子用的是「杭州东站」
  const PLACE_KM = { '杭州东站': r => r.east };
  const QUICK = ['周六带爸妈逛老城，别太累','下雨天能去哪','两天一夜，想看日落和市集','只有半天，想吃本地早餐'];
  const DEMO_SRC = `老城周六半日：下午 1 点从酒店出发。先去城市美术馆，周日闭馆！要提前在公众号预约 14:00 那场。看完走到麦香面包老街店，要先取号，北门排队。再去河畔市集，周六晚上的专场开到 7 点，北门进，南门周末不开。最后去江边公园看日落。

周三请假去的河畔市集，下午五点就收摊了，去晚了啥也没有。附近的麦香面包排队很长。

【合作】麦香面包中山路店新品上线！绝绝子！私信我领优惠码 SHITU20，团购链接在评论区。`;
  // 803 稿：周六带爸妈逛老城（A-1a → H-6 → B-2a）的示例路线，没连上 Claude 时用
  const OLDTOWN = {
    req: '周六带爸妈逛老城，别太累，下午 5 点前回家。',
    att: { kind:'img', demo:true, src:A('p-zaocan.jpg'), name:'小红书截图', note:'已识别老街、美术馆等 4 个地点' },
    title: '老城半日游', walk: 1.8, back: '16:10 返程，预计 16:50 到家', foot: '17:00 前到家 · 已预留 10 分',
    summary: '周六 4 站，16:10 从江边公园返程，16:50 到家，比你要的 17:00 早 10 分钟。',
    stops: [
      { name:'晨光面包', sub:'老街店 · 停 40 分', arrive:'12:00', leave:'12:40', stay:40, tip:{k:'reminder', l:'提醒', t:'北门取号'}, open:'08:00–18:00' },
      { name:'城市美术馆', sub:'步行 8 分钟到 · 停 75 分', arrive:'13:00', leave:'14:15', stay:75, leg:8, tip:{k:'needs_you', l:'需要你做', t:'提前 1 天预约'}, open:'09:00–17:00 周日闭馆' },
      { name:'老街书店', sub:'步行 10 分钟到 · 停 30 分', arrive:'14:30', leave:'15:00', stay:30, leg:10, open:'10:00–21:00' },
      { name:'江边公园', sub:'步行 12 分钟到 · 停 50 分', arrive:'15:20', leave:'16:10', stay:50, leg:12, tip:{k:'coral', l:'返程', t:'16:10 出发 · 车程 40 分'}, open:'全天' } ],
    pins: [[48,52],[135,60],[222,47],[307,58]], labs: [[20,17],[101,77],[194,12],[279,75]]
  };

  /* 807：攻略 Tab 和整理结果页的示例（「周末 · 老城与北岸」已排成行程；「海边一日」整理到一半） */
  const ev = (sid, date, quote) => ({ source_id: sid, date, quote });
  const OLDNORTH = {
    task: 'organize', _demo: true, _title: '周末 · 老城与北岸', _cover: A('p-laocheng.jpg'), _hero: A('p-guzhen.jpg'),
    summary: '7 篇攻略整理出 14 个地点：建议去 7、可选 2、疑似广告 5。河畔市集周六收摊时间有两种说法。',
    sources: [1,2,3,4,5,6,7].map(i => ({ id: 's' + i, status: 'read' })),
    places: [
      { id:'p_market', name:'河畔市集', area:'江边 · 市集', img:A('p-hepan.jpg'), group:'recommended', location_status:'clear', mention_count:4, recommend_count:3,
        headline:'周六收摊时间有两种说法', _tag:{ k:'to_verify', t:'17:30 到可能赶不上' }, _act:'question' },
      { id:'p_museum', name:'城市美术馆', area:'老城 · 展馆', group:'recommended', location_status:'clear', mention_count:3,
        headline:'周日闭馆 · 建议周六去', _tag:{ k:'needs_you', t:'提前 1 天预约' } },
      { id:'p_bakery', name:'晨光面包', area:'老城 · 餐饮', group:'recommended', location_status:'clear', mention_count:3, recommend_count:2,
        reminders:[{ label:'reminder', text:'从北门取号' }],
        facts:[{ key:'branch', value:'老街店', label:'ai_judgment', reason:'3 篇里有 2 篇提到老街和北门，判断是老街店。', note:'老街店从北门取号，换分店后会重新核对提醒。',
          evidence:[ { source_id:'s4', date:'2026-11-28', quote:'北门排队取号', img:A('p-zaocan.jpg'), value:'老街店' }, { source_id:'s6', date:'2026-10-02', quote:'中山路那家人少', img:A('p-beian.jpg'), value:'中山路店' } ],
          alt:{ 中山路店:{ mention_count:1, recommend_count:0, reminders:[{ label:'to_verify', text:'取号方式待核实' }] } } }] },
      { id:'p_books', name:'老街书店', area:'老城 · 书店', group:'recommended', location_status:'clear', mention_count:2, headline:'2 篇提到 · 二楼能看江' },
      { id:'p_park', name:'江边公园', area:'江边 · 公园', group:'recommended', location_status:'clear', mention_count:3, headline:'傍晚人少 · 适合收尾' },
      { id:'p_pier', name:'北岸码头', area:'北岸 · 散步', img:A('p-beian.jpg'), group:'recommended', location_status:'clear', mention_count:2, headline:'早上 9 点前光线好' },
      { id:'p_wall', name:'老城城墙', area:'老城 · 日落', img:A('p-guzhen.jpg'), group:'recommended', location_status:'clear', mention_count:2, headline:'16:40 左右日落' },
      { id:'p_lane', name:'旧书巷', area:'老城 · 散步', img:A('p-shudian.jpg'), group:'optional', location_status:'clear', mention_count:1, headline:'1 篇提到',
        facts:[{ key:'group', value:'只有 1 篇提到，先放可选', label:'ai_judgment', evidence:[ev('s7','2026-10-30','顺路逛了旧书巷，十分钟就走完了')] }] },
      { id:'p_island', name:'江心岛', area:'北岸 · 公园', img:'collage:island', group:'optional', location_status:'unclear', mention_count:2, headline:'两篇地址不同 · 选好位置再加入',
        location_candidates:[ { name:'北岸 · 江心岛公园', note:'北岸码头东侧，步行 5 分钟', source_id:'s3', img:'collage:island2' }, { name:'南岸 · 江心岛步道', note:'滨江路渡口，需乘船到达', source_id:'s6', img:A('hero-xihu.jpg') } ] },
      { id:'p_rainbow', name:'彩虹打卡墙', area:'老城 · 拍照', img:A('p-caihong.jpg'), group:'suspected_ad', location_status:'clear', mention_count:1,
        ad_signals:[{ type:'strong', signal:'私信引流', quote:'文末让私信领优惠', source_id:'s5' }] },
      { id:'p_tea', name:'某连锁奶茶', area:'全城 · 餐饮', img:A('p-naicha.jpg'), group:'suspected_ad', location_status:'clear', mention_count:1,
        ad_signals:[{ type:'strong', signal:'团购链接、商家口吻', quote:'带团购链接，商家口吻', source_id:'s6' }] },
      { id:'p_bakery2', name:'晨光面包 · 中山路店', area:'老城 · 餐饮', img:A('p-zaocan.jpg'), group:'suspected_ad', location_status:'clear', mention_count:1,
        ad_signals:[{ type:'strong', signal:'商家自述', quote:'我们店新品上市，欢迎来打卡', source_id:'s6' }] },
      { id:'p_sausage', name:'网红烤肠摊', area:'老街 · 小吃', img:A('p-shiji.jpg'), group:'suspected_ad', location_status:'clear', mention_count:1,
        ad_signals:[{ type:'strong', signal:'优惠码', quote:'报暗号「拾途」立减 5 元', source_id:'s5' }] },
      { id:'p_bnb', name:'江景民宿下午茶', area:'北岸 · 下午茶', img:A('p-jiangbian.jpg'), group:'suspected_ad', location_status:'clear', mention_count:1,
        reminders:[{ label:'reminder', text:'周末要提前订位' }],
        ad_signals:[{ type:'strong', signal:'明确赞助', quote:'本次体验由民宿提供', source_id:'s7' }] }
    ],
    questions: [{ id:'q_market_close', place_id:'p_market', headline:'河畔市集几点收摊？', impact:'影响 12/26 周六傍晚能不能去',
      detail:'两篇攻略都写了周六。\n按 17:30 到访，第一种说法会晚到 30 分钟。',
      options:[ { value:'17:00', label:'17:00 收摊', after:'排路线时会提前去', evidence:{ source_id:'s5', date:'2026-11-30', quote:'周六 5 点就收了', img:A('p-dengjie.jpg') } },
                { value:'19:00', label:'19:00 收摊', after:'傍晚到也来得及', evidence:{ source_id:'s2', date:'2026-11-28', quote:'周六开到晚上 7 点', img:A('p-hepan.jpg') } } ],
      skip:{ text:'先跳过，市集放进可选', result:'按 6 站排' } }]
  };
  // ?market=clear：两篇里一篇写明周六专场、一篇只说工作日 → 拾途自己判断，不问（A-2f / A-3b）
  const MARKET_CLEAR = { key:'close_time', value:'19:00', label:'ai_judgment', text:'按 19:00 收摊安排', basis:'周六专场', title:'周六按 19:00 收摊',
    reason:'12 月 26 日是周六。\n第一篇写明周六专场，另一篇只适用于工作日。', note:'预计 17:30 到，逛 30 分钟，距收摊还有 1 小时。',
    evidence:[ { source_id:'s2', date:'2026-12-05', quote:'周六专场开到晚上 7 点', img:A('p-zhuanchang.jpg'), applies:'周六适用', value:'19:00' },
               { source_id:'s5', date:'2026-11-21', quote:'工作日下午 5 点收摊', img:A('p-dengjie.jpg'), applies:'工作日', value:'17:00' } ] };
  // 05（814）：周末 · 老城与北岸 两天版 / 三天版（B-1、B-1c、B-5b）
  const st = (name, arrive, leave, stay, img, extra) => ({ name, arrive, leave, stay_min: stay, img, ...extra });
  // 06（817）B-2 / B-5：站点副标题按稿子写死（_sub），地图按站点顺序取精确版（_map 自动匹配）
  const D1 = { date:'2026-12-26', weekday:'周六', area:'老城 · 江边', _cover:A('q-canal.jpg'), _walk:2.1, _lineTail:'13:15 首站到达', stops:[
    st('晨光面包', '13:15', '13:45', 30, A('p-zaocan.jpg'), { _area:'老城', _sub:'老城 · 停 30 分', next_leg:{ mode:'walk', minutes:8 }, _tip:{ k:'reminder', l:'提醒', t:'北门取号' }, _remind:'到店从北门取号' }),
    st('城市美术馆', '14:00', '15:30', 90, A('p-meishuguan.jpg'), { _area:'老城', _sub:'老城 · 步行 8 分钟到 · 停 90 分', next_leg:{ mode:'walk', minutes:12 }, _tip:{ k:'needs_you', l:'需要你做', t:'14:00 预约' },
      _info:{ kind:'展馆', open:'9:00–17:00', closed:'周日', price:'¥40（演示）', chip:'需提前 1 天预约', note:'周日闭馆，保留周六 14:00 的到访计划', noMove:'周日闭馆，无法挪入', todo:'周五前预约 · 周六 14:00 到访', today:'今天 14:00 入馆 · 请带好证件', when:'周六 12/26 · 14:00 入馆', live:'D1 第 2 站 · 14:00 预约' } }),
    st('江边公园', '16:25', '17:10', 45, A('q-park.jpg'), { _area:'江边', _sub:'江边 · 早到 40 分散步 · 停 45 分', next_leg:{ mode:'walk', minutes:6 } }),
    st('河畔市集', '17:30', '18:00', 30, A('p-hepan.jpg'), { _area:'江边', _sub:'步行 6 分钟到 · 停 30 分', _tip:{ k:'ai_judgment', l:'AI 判断', t:'19:00 收摊 · 可核对' } }) ] };
  const D2 = { date:'2026-12-27', weekday:'周日', area:'北岸', _cover:A('p-beian.jpg'), _walk:1.6, stops:[
    st('北岸植物园', '10:00', '11:30', 90, A('p-zhulin.jpg'), { _area:'北岸', _sub:'北岸 · 停 90 分', next_leg:{ mode:'walk', minutes:10 } }),
    st('岛屿书店', '11:50', '12:30', 40, A('p-shudian.jpg'), { _area:'北岸', _sub:'北岸 · 步行 10 分钟到 · 停 40 分', next_leg:{ mode:'walk', minutes:9 } }),
    st('灯塔咖啡', '13:00', '14:00', 60, A('q-sea.jpg'), { _area:'北岸', _sub:'北岸 · 步行 9 分钟到 · 停 60 分' }) ] };
  const JUDG = [
    { key:'branch', place:'p_bakery', img:A('p-zaocan.jpg'), t:'晨光面包 · 老街店', d:'两篇攻略提到老街和北门', btn:'换分店' },
    { key:'museum', place:'p_museum', img:A('p-meishuguan.jpg'), t:'美术馆放在周六', d:'周日闭馆，需提前一天预约', btn:'看详情' },
    { key:'close_time', place:'p_market', img:A('p-hepan.jpg'), t:'市集按 19:00 收摊', d:'周六专场 · 预计 17:30 到', btn:'看原文' } ];
  const OLDNORTH_TRIP = { task:'plan', _local:true, _v:820, _title:'周末 · 老城与北岸', _cover:A('p-laocheng.jpg'), _suggest:2, _judg:JUDG, _start:'2026-12-26', _preCover:A('p-muse.jpg'), _depart:'13:00 从江边酒店出发',
    _review:{ photos:[A('p-muse.jpg'), A('p-meishuguan.jpg'), A('q-park.jpg')], km:3.7, place:'杭州', adjusted:2 },
    _auto:{ k:'museum', text:'美术馆周日闭馆，已排在周六', undone:'美术馆回到周日，但周日闭馆', redo:'改回周六' },
    summary:'两天 7 站：周六老城和江边 4 站，周日北岸 3 站。',
    trip:{ days:[ D1, D2 ] } };
  // 撤销「美术馆排在周六」后的样子：美术馆回到周日（会撞上闭馆）
  const plain = d => { delete d._lineTail; delete d._walk; d.stops.forEach(x => delete x._sub); };
  const OLDNORTH_SUN = structuredClone(OLDNORTH_TRIP);
  { OLDNORTH_SUN.trip.days.forEach(plain); const m = OLDNORTH_SUN.trip.days[0].stops.splice(1, 1)[0]; m.arrive = '14:15'; m.leave = '15:15'; m.stay_min = 60; m._tip = { k:'to_verify', l:'待核对', t:'周日闭馆，到了进不去' };
    OLDNORTH_SUN.trip.days[0].stops[0].next_leg = { mode:'walk', minutes:20 }; OLDNORTH_SUN.trip.days[1].stops.splice(2, 0, m); OLDNORTH_SUN.trip.days[1].stops[1].next_leg = { mode:'walk', minutes:15 }; }
  // 按 3 天重排（B-1c）：公园移到周一，市集留在周六
  const OLDNORTH_3 = structuredClone(OLDNORTH_TRIP);
  { const d = OLDNORTH_3.trip.days; plain(d[0]); const park = d[0].stops.splice(2, 1)[0];
    d[0].stops[1].leave = '16:30'; d[0].stops[1].stay_min = 170; d[0].stops[1].next_leg = { mode:'walk', minutes:20 }; d[0]._sub = '含河畔市集';
    park.arrive = '16:00'; park.leave = '16:45'; park.stay_min = 45; park.headline = '沿江散步'; delete park.next_leg;
    d.push({ date:'2026-12-28', weekday:'周一', area:'江边', _cover:A('q-park.jpg'), _walk:0.8, _map:'riverside', stops:[park],
      note_card:{ t:'市集保留在周六', d:'攻略只写了周六的营业时间。\n周一先安排公园，避免白跑一趟。' } });
    OLDNORTH_3._banner = '公园移到周一，市集保留在周六'; OLDNORTH_3.summary = '三天 7 站：江边公园挪到周一傍晚，周六只留 3 站更松快。'; }
  // 去过的（H-2c）：江南古镇慢游，12/05–06
  const PAST = { id:'t-guzhen-past', past:true, title:'江南古镇慢游', recId:'guzhen', via:'demo', adjusted:2, savedAt: 0,
    json:{ task:'plan', _local:true, _start:'2026-12-05', _cover:A('p-guzhen.jpg'), _foot:[{ img:A('p-guzhen.jpg'), n:'码头' }, { img:A('p-tingge.jpg'), n:'湖心亭' }, { cg:'laojie', n:'老街' }],
      _review:{ photos:[A('p-shuixiang.jpg'), A('q-canal.jpg'), A('p-zhulin.jpg')], thumbs:[A('p-jiexiang2.jpg'), A('p-tingge.jpg'), A('p-shudian.jpg'), A('p-zhulin.jpg'), A('q-canal.jpg'), A('p-muse.jpg')], km:5.2, place:'水乡古镇', adjusted:2 }, summary:'两天 6 个地点，路上自动调整了 2 次。', trip:{ days:[
      { date:'2026-12-05', weekday:'周六', area:'古镇', _cover:A('p-guzhen.jpg'), stops:[
        st('摇橹船码头', '09:30', '10:30', 60, A('p-guzhen.jpg'), { next_leg:{ mode:'walk', minutes:8 } }),
        st('老街小吃', '11:00', '12:30', 90, A('p-jiexiang.jpg'), { next_leg:{ mode:'walk', minutes:10 } }),
        st('沿河灯火', '17:00', '18:30', 90, A('q-canal.jpg'), { _tip:{ k:'user_choice', l:'已调整', t:'下雨推迟到傍晚' } }) ] },
      { date:'2026-12-06', weekday:'周日', area:'北岸', _cover:A('p-zhulin.jpg'), stops:[
        st('北岸植物园', '09:30', '11:00', 90, A('p-zhulin.jpg'), { next_leg:{ mode:'walk', minutes:15 } }),
        st('染坊', '11:20', '12:20', 60, A('p-meishuguan.jpg'), { next_leg:{ mode:'walk', minutes:10 } }),
        st('茶馆', '13:00', '14:30', 90, A('p-zaocan.jpg'), { _tip:{ k:'user_choice', l:'已调整', t:'排队太久，换成隔壁茶馆' } }) ] } ] } } };
  const SEA = { title:'海边一日', total:5,
    atts:[
      { kind:'text', text:'海边一日｜灯塔步道 + 沙滩：早上先去灯塔，退潮的时候沙滩最好看，海鲜排档在码头边。' },
      { kind:'text', text:'灯塔观景台下午 4 点后逆光，拍照建议上午。环岛步道全程 3 公里。' },
      { kind:'img', demo:true, src:A('p-haibian.jpg'), name:'小红书截图', note:'沙滩 · 海鲜排档' },
      { kind:'link', url:'xhslink.com/a/3Hc9…', name:'小红书链接' },
      { kind:'text', text:'渔村咖啡要排队，工作日人少。' } ] };
  const SEA_RES = { task:'organize', _title:'海边一日', summary:'5 篇攻略认出 9 个地点：建议去 6、可选 2、疑似广告 1。示例结果。',
    places:[
      { id:'s_light', name:'灯塔观景台', area:'海岬 · 观景', img:'collage:sea', group:'recommended', location_status:'clear', mention_count:3, recommend_count:3, headline:'下午 4 点后逆光',
        facts:[{ key:'best_time', value:'上午去拍照', label:'ai_judgment', evidence:[ ev('s2','2026-12-02','灯塔观景台下午 4 点后逆光，拍照建议上午') ] }] },
      { id:'s_trail', name:'环岛步道', area:'海岬 · 步道', img:A('p-jiangbian.jpg'), group:'recommended', location_status:'clear', mention_count:2, headline:'全程 3 公里' },
      { id:'s_beach', name:'金沙滩', area:'海湾 · 沙滩', img:A('p-haibian.jpg'), group:'recommended', location_status:'clear', mention_count:3, headline:'退潮时最好看' },
      { id:'s_food', name:'码头海鲜排档', area:'码头 · 餐饮', img:A('p-shiji.jpg'), group:'recommended', location_status:'clear', mention_count:2, reminders:[{ label:'reminder', text:'现点现做，等 20 分钟' }] },
      { id:'s_cafe', name:'渔村咖啡', area:'渔村 · 咖啡', img:A('p-zaocan.jpg'), group:'recommended', location_status:'clear', mention_count:1, reminders:[{ label:'reminder', text:'周末要排队' }] },
      { id:'s_pier', name:'日落栈桥', area:'海湾 · 日落', img:A('p-laocheng.jpg'), group:'recommended', location_status:'clear', mention_count:2, headline:'16:50 左右日落' },
      { id:'s_rock', name:'礁石观景点', area:'海岬 · 观景', img:A('p-gushan.jpg'), group:'optional', location_status:'unclear', mention_count:1, headline:'只说在步道中段',
        location_candidates:[ { name:'步道中段 · 礁石观景点', note:'环岛步道 1.5 公里处' } ] },
      { id:'s_book', name:'海边书屋', area:'渔村 · 书店', img:A('p-shudian.jpg'), group:'optional', location_status:'clear', mention_count:1, headline:'1 篇提到' },
      { id:'s_swing', name:'网红秋千', area:'海湾 · 拍照', img:A('p-caihong.jpg'), group:'suspected_ad', location_status:'clear', mention_count:1, ad_signals:[{ type:'strong', signal:'团购链接', quote:'文末附团购链接', source_id:'s5' }] } ],
    questions:[] };
  const RET_EXAMPLE = { name:'文三路地铁站', sub:'杭州市 · 西湖区' };
  return { RECS, CHIPS, FILTERS, CITIES_HOT, CITIES_HIST, PLACE_KM, QUICK, DEMO_SRC, OLDTOWN, RET_EXAMPLE, OLDNORTH, OLDNORTH_TRIP, OLDNORTH_SUN, OLDNORTH_3, PAST, SEA, SEA_RES, MARKET_CLEAR };
})();
