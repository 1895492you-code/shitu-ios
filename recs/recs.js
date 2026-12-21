/* 拾途推荐 · 数据清单
 * 首页「拾途推荐」从这里随机挑卡片；点开后拾途按地点名称调 Claude 生成详情。
 * 加一条推荐：把照片放进 recs/photos/，再在下面加一行。也可以用后台页 admin.html 来加，它会自动改这个文件。
 *   id     英文或拼音，不重复（收藏、缓存靠它）
 *   name   地点名称（必填，Claude 按它生成）
 *   photo  照片路径（必填）
 *   city   城市或区域，比如「杭州 · 西湖区」
 *   note   想让拾途知道的话，可不填，比如「适合带爸妈」「傍晚去最好」
 *   tags   放进哪些首页分类：周末两天 / 雨天 / 看日落 / 市集，可不填
 */
window.SHITU_RECS = [
  { id: 'quyuan', name: '曲院风荷', photo: 'recs/photos/quyuan.jpg', city: '杭州 · 西湖区', note: '想慢慢走，拍拍照', tags: [] },
  { id: 'huxinting', name: '湖心亭', photo: 'recs/photos/huxinting.jpg', city: '杭州 · 西湖区', note: '坐船上岛，适合看日落', tags: ['看日落'] },
  { id: 'wuzhen', name: '乌镇西栅', photo: 'recs/photos/wuzhen.jpg', city: '嘉兴 · 桐乡', note: '想住一晚看夜景', tags: ['周末两天', '雨天'] }
];
