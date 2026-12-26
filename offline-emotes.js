/* Offline emote system.
 *
 * Extracted from net/friend-room.js (the emote manager, loadout, in-battle
 * emote bubbles and emoji keyboard). The room/lobby/WebSocket code is not
 * included. Every emote is unlocked; the online shop and entitlement checks
 * are disabled. No network requests are made here.
 */
/* ================= 全模式表情系统（目录 + 拥有集合 + 8 槽位携带栏，零 UGC） =================
   图片路径：fx/emote/e1.png ~ fx/emote/e8.png（未来商店新增表情时只需往 EMOTE_CATALOG 末尾追加条目，
   老条目 id 永久不变，无需修改联机协议——服务端白名单已放宽至 0..255）。
   核心分层：
   - EMOTE_CATALOG（全局目录）：每个表情有永久唯一整数 id、文件名、名称、来源/价格（未来商店扩展）；
   - EMOTE_OWNED（已拥有集合）：免费表情默认全部拥有，后续商店解锁写入此处；
   - EMOTE_LOADOUT（携带栏，固定 8 槽）：存 8 个全局表情 id（支持留空 null），决定战斗面板 4×2 与快捷键 1–8 的顺序；
   - 联机消息传的是**全局表情 id**，不是槽位号：双方各自随意排布携带顺序甚至未购买某个表情，也能正确显示对方发的表情。 */
const EMOTE_SLOTS = 8;
const EMOTE_LOADOUT_STORE = 'shinjukuEmoteLoadout.v1';
const EMOTE_OWNED_STORE = 'shinjukuEmoteOwned.v1';
const EMOTE_CLEARS_STORE = 'shinjukuEmoteClears.v1';
const EMOTE_CLOUD_OWNED_KEY = 'emote_owned_v1';
const EMOTE_CLOUD_CLEARS_KEY = 'emote_clears_v1';
const EMOTE_CLOUD_BACKUP_KEY = 'xxjz_emote_progress_v2';
const EMOTE_DIFF_ORDER = { megumi: 1, miwa: 2, uraume: 3, yorozu: 4, abyss: 5 };
/* EMOTE_CATALOG 条目字段说明：
   - id: 永久唯一整数（0..255），老条目永不改动；联机消息传的是这个全局 id；
   - file: 图片路径（fx/emote/eN.png）；
   - name: 展示名称；
   - free: true 为默认免费解锁；
   - unlock: （可选）成就/条件解锁规则，例如：
       { type: 'storyClear', char: 'gojo', diff: 'yorozu', text: '使用五条悟通关「万」难度解锁' }
     其中 char 可为单个角色 key（如 'gojo'）、角色数组（如 ['gojo','yuji']）或 'any'（任意角色）；
     diff 可为 'megumi' | 'miwa' | 'uraume' | 'yorozu'（默认 'yorozu'，更高难度向下兼容）。
   以后新增需要「通关万难度解锁」的表情时，直接往 EMOTE_CATALOG 末尾追加即可，自动生效并同步 B站云存档。 */
/* @@EMOTE_CATALOG_START@@ */
const EMOTE_CATALOG = [
  { id: 8, file: 'fx/emote/e9.png', name: '虎杖加油', glyph: '😀', bg: '#203252', fg: '#7ecbff', free: true },
  { id: 10, file: 'fx/emote/e11.png', name: '钉崎生气', glyph: '😀', bg: '#203252', fg: '#7ecbff', free: true },
  { id: 11, file: 'fx/emote/e12.png', name: '真希微笑', glyph: '😀', bg: '#203252', fg: '#7ecbff', free: true },
  { id: 12, file: 'fx/emote/e13.png', name: '狗卷比耶', glyph: '😀', bg: '#203252', fg: '#7ecbff', free: true },
  { id: 16, file: 'fx/emote/e17.png', name: '摸头', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'follow', text: '关注 UP 主解锁' } },
  { id: 19, file: 'fx/emote/e20.png', name: '会赢的', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'medal', text: '拥有 UP 主粉丝徽章后解锁' } },
  { id: 13, file: 'fx/emote/e14.png', name: '熊猫咆哮', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'charge', text: 'UP 主包月充电（18 元档及以上）解锁' } },
  { id: 9, file: 'fx/emote/e10.png', name: '惠惠闹别扭', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'storyClear', char: 'any', diff: 'megumi', text: '使用任意角色通关「伏黑惠」难度解锁' } },
  { id: 14, file: 'fx/emote/e15.png', name: '靠谱的大人', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'storyClear', char: 'any', diff: 'miwa', text: '使用任意角色通关「三轮霞」难度解锁' } },
  { id: 5, file: 'fx/emote/e6.png', name: '咒力的核心', glyph: '💢', bg: '#4a1b24', fg: '#ff6a80', unlock: { type: 'storyClear', char: 'any', diff: 'uraume', text: '使用任意角色通关「里梅」难度解锁' } },
  { id: 0, file: 'fx/emote/e1.png', name: '你才是挑战者', glyph: '👍', bg: '#203252', fg: '#7ecbff', unlock: { type: 'storyClear', char: 'gojo', diff: 'yorozu', text: '使用五条悟通关「万」难度解锁' } },
  { id: 15, file: 'fx/emote/e16.png', name: '真好啊', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'storyClear', char: 'geto', diff: 'yorozu', text: '使用夏油杰通关「万」难度解锁' } },
  { id: 17, file: 'fx/emote/e18.png', name: '绝望', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'storyClear', char: 'yuji', diff: 'yorozu', text: '使用虎杖悠仁通关「万」难度解锁' } },
  { id: 4, file: 'fx/emote/e5.png', name: '头抬太高了', glyph: '😱', bg: '#1c3544', fg: '#80e8ff', unlock: { type: 'storyClear', char: 'ryomen', diff: 'yorozu', text: '使用两面宿傩通关「万」难度解锁' } },
  { id: 2, file: 'fx/emote/e3.png', name: '油嘎达', glyph: '⚡', bg: '#3e3214', fg: '#ffd76a', unlock: { type: 'storyClear', char: 'yuta', diff: 'yorozu', text: '使用乙骨忧太通关「万」难度解锁' } },
  { id: 6, file: 'fx/emote/e7.png', name: '真的假的', glyph: '😭', bg: '#1e2c44', fg: '#9bc4ff', unlock: { type: 'storyClear', char: 'toji', diff: 'yorozu', text: '使用伏黑甚尔通关「万」难度解锁' } },
  { id: 1, file: 'fx/emote/e2.png', name: '你没有人心吗', glyph: '🔥', bg: '#4a2028', fg: '#ff8a6a', unlock: { type: 'storyClear', char: 'naoya', diff: 'yorozu', text: '使用禅院直哉通关「万」难度解锁' } },
  { id: 3, file: 'fx/emote/e4.png', name: '挚友', glyph: '😎', bg: '#2b1e48', fg: '#c9a6ff', unlock: { type: 'storyClear', char: 'todo', diff: 'yorozu', text: '使用东堂葵通关「万」难度解锁' } },
  { id: 7, file: 'fx/emote/e8.png', name: '睁开双眼', glyph: '🤝', bg: '#1e3c34', fg: '#8affc0', unlock: { type: 'storyClear', char: 'higuruma', diff: 'yorozu', text: '使用日车宽见通关「万」难度解锁' } },
  { id: 18, file: 'fx/emote/e19.png', name: '这是什么？', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'storyClear', char: 'jogo', diff: 'yorozu', text: '使用漏瑚通关「万」难度解锁' } },
  { id: 21, file: 'fx/emote/e22.png', name: '真人狂笑', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'storyClear', char: 'mahito', diff: 'yorozu', text: '使用真人通关「万」难度解锁' } },
  { id: 31, file: 'fx/emote/e32.png', name: '咒术博士', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'storyClear', char: 'kashimo', diff: 'yorozu', text: '使用鹿紫云一通关「万」难度解锁' } },
  { id: 23, file: 'fx/emote/e24.png', name: '我的刀……', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'storyClear', char: 'miwa', diff: 'yorozu', text: '使用三轮霞通关「万」难度解锁' } },
  { id: 24, file: 'fx/emote/e25.png', name: '快夸我', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'storyClear', char: 'yuki', diff: 'yorozu', text: '使用九十九由基通关「万」难度解锁' } },
  { id: 26, file: 'fx/emote/e27.png', name: '里梅嫌弃', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'storyClear', char: 'uraume', diff: 'yorozu', text: '使用里梅通关「万」难度解锁' } },
  { id: 28, file: 'fx/emote/e29.png', name: '我可是大哥', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'storyClear', char: 'choso', diff: 'yorozu', text: '使用胀相通关「万」难度解锁' } },
  { id: 29, file: 'fx/emote/e30.png', name: '坐杀博徒', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'storyClear', char: 'hakari', diff: 'yorozu', text: '使用秤金次通关「万」难度解锁' } },
  { id: 37, file: 'fx/emote/e38.png', name: '独家秘方', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'event', text: '活动限定解锁' } },
  { id: 22, file: 'fx/emote/e23.png', name: '你真是无趣', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'event', text: '活动限定解锁' } },
  { id: 27, file: 'fx/emote/e28.png', name: '我来处刑', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'event', text: '活动限定解锁' } },
  { id: 34, file: 'fx/emote/e35.png', name: '没钱', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'event', text: '活动限定解锁' } },
  { id: 35, file: 'fx/emote/e36.png', name: '一码归一码', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'event', text: '活动限定解锁' } },
  { id: 20, file: 'fx/emote/e21.png', name: '无语', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'event', text: '活动限定解锁' } },
  { id: 25, file: 'fx/emote/e26.png', name: '自爆', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'event', text: '活动限定解锁' } },
  { id: 30, file: 'fx/emote/e31.png', name: '全部来吧', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'event', text: '活动限定解锁' } },
  { id: 32, file: 'fx/emote/e33.png', name: '到点下班', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'event', text: '活动限定解锁' } },
  { id: 33, file: 'fx/emote/e34.png', name: '什么玩意', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'event', text: '活动限定解锁' } },
  { id: 36, file: 'fx/emote/e37.png', name: '哦是吗', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'event', text: '活动限定解锁' } },
  { id: 38, file: 'fx/emote/e39.png', name: '猫猫惊喜', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'miwaYukata', text: '解锁三轮霞「夏祭猫影」时同步解锁' } },
  { id: 39, file: 'fx/emote/e40.png', name: '猫猫失败', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'miwaYukata', text: '解锁三轮霞「夏祭猫影」时同步解锁' } },
  { id: 40, file: 'fx/emote/e41.png', name: '猫猫得吃', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'miwaYukata', text: '解锁三轮霞「夏祭猫影」时同步解锁' } },
  { id: 41, file: 'fx/emote/e42.png', name: '全都是杂口', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'naokoSkin', text: '解锁禅院直子「全都是杂口」时同步解锁' } },
  { id: 42, file: 'fx/emote/e43.png', name: '哼', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'naokoSkin', text: '解锁禅院直子「全都是杂口」时同步解锁' } },
  { id: 43, file: 'fx/emote/e44.png', name: '笑死了', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'naokoSkin', text: '解锁禅院直子「全都是杂口」时同步解锁' } },
  { id: 44, file: 'fx/emote/e45.png', name: '不甘心', glyph: '😀', bg: '#203252', fg: '#7ecbff', unlock: { type: 'naokoSkin', text: '解锁禅院直子「全都是杂口」时同步解锁' } },
  { id: 45, file: 'fx/emote/e46.png', name: '困了喵', glyph: '🥱', bg: '#302548', fg: '#d6c5ff', unlock: { type: 'gojoCatSkin', text: '解锁五条悟皮肤「苍眸喵姬」时同步解锁' } },
  { id: 46, file: 'fx/emote/e47.png', name: '先睡了', glyph: '💤', bg: '#302548', fg: '#d6c5ff', unlock: { type: 'gojoCatSkin', text: '解锁五条悟皮肤「苍眸喵姬」时同步解锁' } },
  { id: 47, file: 'fx/emote/e48.png', name: '得意喵', glyph: '😼', bg: '#302548', fg: '#d6c5ff', unlock: { type: 'gojoCatSkin', text: '解锁五条悟皮肤「苍眸喵姬」时同步解锁' } },
  { id: 48, file: 'fx/emote/e49.png', name: '最强登场', glyph: '😎', bg: '#302548', fg: '#d6c5ff', unlock: { type: 'gojoCatSkin', text: '解锁五条悟皮肤「苍眸喵姬」时同步解锁' } },
  { id: 49, file: 'fx/emote/e50.png', name: '黑手', glyph: '🧤', bg: '#203252', fg: '#7ecbff', unlock: { type: 'event', text: '表情商店兑换' } },
  { id: 50, file: 'fx/emote/e51.png', name: '仅此一次哦', glyph: '🟣', bg: '#302548', fg: '#d6c5ff', unlock: { type: 'event', text: '表情商店兑换' } },
  { id: 51, file: 'fx/emote/e52.png', name: '我吃饱了', glyph: '😄', bg: '#203252', fg: '#7ecbff', unlock: { type: 'event', text: '表情商店兑换' } },
];
/* @@EMOTE_CATALOG_END@@ */
const EMOTE_BY_ID = new Map(EMOTE_CATALOG.map(item => [item.id, item]));
const FRIEND_EMOTES = EMOTE_CATALOG; // 兼容旧引用

// 表情限速：支持爽快连发（最小间隔 0.26 秒），每 5 秒滑动窗口最多连发 4 个，超限后短暂冷却
const EMOTE_MIN_GAP_MS = 260;
const EMOTE_BURST_MAX = 4;
const EMOTE_BURST_WIN_MS = 5000;
const EMOTE_DURATION_MS = 2800;
const EMOTE_BUMP_EXIT_MS = 340;
const EMOTE_MUTED_STORE = 'shinjukuEmoteMuted.v1';
const emoteHistory = { A: [], B: [] };
let emoteCoolTimer = 0;
let emoteMuted = false;
try { emoteMuted = localStorage.getItem(EMOTE_MUTED_STORE) === '1'; } catch (e) {}
const emoteTimers = { A: 0, B: 0 };
// 战斗中小人头顶气泡状态（纯表现层，不碰战斗状态和随机数）
const EMOTE_ACTIVE = { A: null, B: null };
const EMOTE_EXITING = { A: [], B: [] };
let emoteBumpSeq = 0;
const emoteImgs = new Map();       // id -> HTMLImageElement
const emoteFallbacks = new Map();  // id -> dataURL
let EMOTE_OWNED = new Set();       // 已拥有的全局表情 id
const EMOTE_BENEFITS = new Set();  // 粉丝徽章／包月权益由 SDK 核对，不写作永久解锁
let EMOTE_LOADOUT = [];            // 长度 EMOTE_SLOTS，元素为全局表情 id 或 null
let EMOTE_CLEARS = {};             // 剧情通关最高难度记录：{ [charKey]: 'megumi'|'miwa'|'uraume'|'yorozu' }
let emoteToastTimer = 0;

function emoteVisible(item) {
  return !!item;
}
function emoteById(id) {
  return EMOTE_BY_ID.get(id) || null;
}
function emoteBenefitType(id) {
  const item = emoteById(id);
  const type = item && item.unlock && item.unlock.type;
  return type === 'medal' || type === 'charge' ? type : '';
}
function emoteSkinLinked(id) {
  const item = emoteById(id);
  const type = item && item.unlock && item.unlock.type;
  return type === 'miwaYukata' || type === 'naokoSkin' || type === 'gojoCatSkin' ? type : '';
}
function defaultEmoteLoadout() {
  const arr = [];
  const freeItems = EMOTE_CATALOG.filter(item => item.free || isEmoteOwned(item.id));
  for (let i = 0; i < EMOTE_SLOTS; i++) {
    arr.push(freeItems[i] ? freeItems[i].id : null);
  }
  return arr;
}
function emoteDiffRank(diffKey) {
  return typeof diffKey === 'string' && Object.prototype.hasOwnProperty.call(EMOTE_DIFF_ORDER, diffKey) ? EMOTE_DIFF_ORDER[diffKey] : 0;
}
function emoteCharDisplayName(charKey) {
  if (!charKey || charKey === 'any') return '任意角色';
  if (typeof CHARS !== 'undefined' && CHARS[charKey] && CHARS[charKey].name) return CHARS[charKey].name;
  return String(charKey);
}
function emoteDiffDisplayName(diffKey) {
  if (typeof DIFFICULTIES !== 'undefined' && DIFFICULTIES[diffKey] && DIFFICULTIES[diffKey].name) {
    return DIFFICULTIES[diffKey].name;
  }
  const map = { megumi: '伏黑惠', miwa: '三轮霞', uraume: '里梅', yorozu: '万' };
  return map[diffKey] || String(diffKey || '万');
}
function emoteUnlockText(item) {
  if (!item || !item.unlock) return '未解锁，可在表情商店获取';
  if (item.unlock.type === 'gojoCatSkin') return '包月充电满 18 元，随「苍眸喵姬」解锁';
  const day = window.CheckinRewards && window.CheckinRewards.emoteDay(item.id);
  if (day && item.unlock.type === 'event') return '在「活动」累计签到 ' + day + ' 天解锁';
  if (window.ActivityProgress && ActivityProgress.catalog().some(x=>x.id===item.id)) return '在「活动 · 表情商店」用 10 枚咒力结晶兑换';
  if (item.unlock.text) return item.unlock.text;
  if (item.unlock.type === 'storyClear') {
    const ch = Array.isArray(item.unlock.char)
      ? item.unlock.char.map(emoteCharDisplayName).join(' / ')
      : emoteCharDisplayName(item.unlock.char);
    const dn = emoteDiffDisplayName(item.unlock.diff || 'yorozu');
    return `使用${ch}通关「${dn}」难度解锁`;
  }
  return '达成指定条件后解锁';
}
function emoteRuleMatchedByClears(rule, clears) {
  if (!rule || rule.type !== 'storyClear' || !clears) return false;
  const needRank = emoteDiffRank(rule.diff || 'yorozu');
  if (!needRank) return false;
  const target = rule.char;
  if (!target || target === 'any') {
    return Object.values(clears).some(d => emoteDiffRank(d) >= needRank);
  }
  if (Array.isArray(target)) {
    return target.some(ck => emoteDiffRank(clears[ck]) >= needRank);
  }
  return emoteDiffRank(clears[target]) >= needRank;
}
function loadEmoteClears() {
  try {
    const saved = JSON.parse(localStorage.getItem(EMOTE_CLEARS_STORE) || 'null');
    mergeEmoteClears(saved);
  } catch (e) {}
}
function saveEmoteClears() {
  try { localStorage.setItem(EMOTE_CLEARS_STORE, JSON.stringify(EMOTE_CLEARS)); } catch (e) {}
}
function mergeEmoteClears(extra) {
  if (!extra || typeof extra !== 'object' || Array.isArray(extra)) return false;
  let changed = false;
  for (const [ck, dk] of Object.entries(extra)) {
    if (!/^[a-z][a-z0-9_-]{0,39}$/.test(ck) || ck === 'constructor' || ck === 'prototype') continue;
    if (emoteDiffRank(dk) > emoteDiffRank(EMOTE_CLEARS[ck])) {
      EMOTE_CLEARS[ck] = dk;
      changed = true;
    }
  }
  return changed;
}
// 根据通关记录回溯补发：即使玩家先打通万难度、以后才上线该角色的新表情，也能自动解锁
function reconcileEmoteUnlocksFromClears() {
  const newly = [];
  for (const item of EMOTE_CATALOG) {
    if (EMOTE_OWNED.has(item.id)) continue;
    if (item.free || emoteRuleMatchedByClears(item.unlock, EMOTE_CLEARS)) {
      EMOTE_OWNED.add(item.id);
      newly.push(item);
    }
  }
  return newly;
}
function loadEmoteOwned() {
  loadEmoteClears();
  try {
    const saved = JSON.parse(localStorage.getItem(EMOTE_OWNED_STORE) || 'null');
    if (Array.isArray(saved)) {
      for (const id of saved) {
        if (Number.isInteger(id) && EMOTE_BY_ID.has(id) && !emoteBenefitType(id) && !emoteSkinLinked(id)) EMOTE_OWNED.add(id);
      }
    }
  } catch (e) {}
  if (reconcileEmoteUnlocksFromClears().length) saveEmoteOwned();
}
function saveEmoteOwned() {
  try { localStorage.setItem(EMOTE_OWNED_STORE, JSON.stringify(Array.from(EMOTE_OWNED))); } catch (e) {}
}
function emoteEncodeOwnedCloud() {
  const arr = Array.from(EMOTE_OWNED).filter(id => EMOTE_BY_ID.has(id) && !EMOTE_BY_ID.get(id).free && !emoteBenefitType(id) && !emoteSkinLinked(id)).sort((a, b) => a - b);
  return JSON.stringify(arr);
}
function emoteEncodeClearsCloud() {
  const clean = {};
  for (const ck of Object.keys(EMOTE_CLEARS).sort()) {
    if (emoteDiffRank(EMOTE_CLEARS[ck]) > 0) clean[ck] = EMOTE_CLEARS[ck];
  }
  return JSON.stringify(clean);
}
function saveEmoteCloud() {
  if(window.ToyProfileSync)window.ToyProfileSync.notify();
}
function parseEmoteCloud(raw) {
  try { return typeof raw === 'string' ? JSON.parse(raw) : null; } catch (e) { return null; }
}
window.ToyEmoteArchive={keys:[EMOTE_CLOUD_OWNED_KEY,EMOTE_CLOUD_CLEARS_KEY,EMOTE_CLOUD_BACKUP_KEY],
  snapshot(){return {owned:JSON.parse(emoteEncodeOwnedCloud()).filter(id=>!(window.activityShopIds||[]).includes(id)),clears:JSON.parse(emoteEncodeClearsCloud())};},
  merge(res,payload){
    const rawOwned = parseEmoteCloud(res[EMOTE_CLOUD_OWNED_KEY]);
    const rawClears = parseEmoteCloud(res[EMOTE_CLOUD_CLEARS_KEY]);
    const backup = parseEmoteCloud(res[EMOTE_CLOUD_BACKUP_KEY]) || {};
    let localChanged = false;
    // 暂不在当前目录的 ID 也保留在云端，避免旧版本回写时清掉新版奖励。
    const ids = new Set();
    for (const source of [rawOwned, backup.owned]) {
      if (!Array.isArray(source)) continue;
      for (const id of source) {
        if (!Number.isInteger(id) || id < 0 || id > 255 || emoteBenefitType(id) || emoteSkinLinked(id)) continue;
        if (!EMOTE_BY_ID.has(id) || !EMOTE_BY_ID.get(id).free) ids.add(id);
        if (EMOTE_BY_ID.has(id) && !EMOTE_OWNED.has(id)) { EMOTE_OWNED.add(id); localChanged = true; }
      }
    }
    if (mergeEmoteClears(rawClears)) localChanged = true;
    if (mergeEmoteClears(backup.clears)) localChanged = true;
    if(window.Dec24&&window.Dec24.winningIds){
      for(const id of window.Dec24.winningIds())if(mergeEmoteClears({[id]:'abyss'}))localChanged=true;
    }
    if (reconcileEmoteUnlocksFromClears().length) localChanged = true;

    if (localChanged) {
      saveEmoteOwned();
      saveEmoteClears();
      rebuildEmoteMenu();
      renderEmoteConfig();
    }

    for (const id of JSON.parse(emoteEncodeOwnedCloud())) ids.add(id);
    const owned = Array.from(ids).sort((a,b) => a-b), clears = JSON.parse(emoteEncodeClearsCloud());
    if (owned.length || Object.keys(clears).length) {
      const values = { [EMOTE_CLOUD_OWNED_KEY]:JSON.stringify(owned), [EMOTE_CLOUD_CLEARS_KEY]:JSON.stringify(clears),
        [EMOTE_CLOUD_BACKUP_KEY]:JSON.stringify({owned, clears}) };
      for (const key of Object.keys(values)) if (res[key] !== values[key]) payload[key] = values[key];
    }
}};
function showEmoteUnlockToast(items) {
  if (!items || !items.length) return;
  let el = document.getElementById('emoteUnlockToast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'emoteUnlockToast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  const names = items.map(it => it.name).join('、');
  el.textContent = '';
  const img = makeEmoteImg(items[0].id);
  const txt = document.createElement('div');
  txt.className = 'eut-txt';
  const b = document.createElement('strong');
  b.textContent = items.length > 1 ? `解锁 ${items.length} 个新表情` : '解锁新表情';
  const s = document.createElement('span');
  s.textContent = `${names} · 可在「表情管理」中装备`;
  txt.append(b, s);
  const go = document.createElement('button');
  go.type = 'button';
  go.textContent = '去装备';
  go.onclick = () => {
    el.classList.remove('on');
    openEmoteConfig('loadout');
  };
  el.append(img, txt, go);
  el.classList.add('on');
  clearTimeout(emoteToastTimer);
  emoteToastTimer = setTimeout(() => { el.classList.remove('on'); }, 5600);
}
// 外部通用解锁接口（商店购买 / 活动 / 成就均可复用）
function unlockEmote(id, opts) {
  if (!Number.isInteger(id) || !EMOTE_BY_ID.has(id) || emoteBenefitType(id) || emoteSkinLinked(id)) return false;
  if (EMOTE_OWNED.has(id)) return false;
  EMOTE_OWNED.add(id);
  saveEmoteOwned();
  if (!opts || opts.cloud !== false) saveEmoteCloud();
  rebuildEmoteMenu();
  renderEmoteConfig();
  if (!opts || opts.toast !== false) showEmoteUnlockToast([EMOTE_BY_ID.get(id)]);
  return true;
}
// 剧情胜利结算入口：记录该角色通关的最高难度，并检查是否有对应表情满足解锁条件
function onEmoteStoryWin(info) {
  if (!info || !info.charKey) return [];
  const ck = String(info.charKey);
  const dk = String(info.diffKey || '');
  const clearUpdated = mergeEmoteClears({ [ck]: dk });
  if (clearUpdated) saveEmoteClears();
  const newly = reconcileEmoteUnlocksFromClears();
  if (newly.length) {
    saveEmoteOwned();
    rebuildEmoteMenu();
    renderEmoteConfig();
    showEmoteUnlockToast(newly);
  }
  if (clearUpdated || newly.length) saveEmoteCloud();
  return newly;
}
function isEmoteOwned(id) {
  // Offline build: every emote in the catalog is unlocked by default.
  return Number.isInteger(id) && EMOTE_BY_ID.has(id);
}
function loadEmoteLoadout() {
  loadEmoteOwned();
  let arr = defaultEmoteLoadout();
  try {
    const saved = JSON.parse(localStorage.getItem(EMOTE_LOADOUT_STORE) || 'null');
    if (Array.isArray(saved) && saved.length) {
      const next = [];
      const used = new Set();
      for (let i = 0; i < EMOTE_SLOTS; i++) {
        const id = saved[i];
        // 保留槽位选择，实际显示和发送仍需当前账号具备权益。
        if (Number.isInteger(id) && EMOTE_BY_ID.has(id) && !used.has(id)) {
          next.push(id);
          used.add(id);
        } else {
          next.push(null);
        }
      }
      arr = next;
    }
  } catch (e) {}
  EMOTE_LOADOUT = arr;
}
function saveEmoteLoadout() {
  try { localStorage.setItem(EMOTE_LOADOUT_STORE, JSON.stringify(EMOTE_LOADOUT)); if (window.ToyProfileSync) window.ToyProfileSync.notify('slots'); } catch (e) {}
}
function resetEmoteLoadout() {
  EMOTE_LOADOUT = defaultEmoteLoadout();
  saveEmoteLoadout();
  rebuildEmoteMenu();
  renderEmoteConfig();
}
// 槽位操作（全部去重：若把已装备的表情放入另一个槽位，与原槽位互换）
function setEmoteSlot(slot, emoteId) {
  if (slot < 0 || slot >= EMOTE_SLOTS) return false;
  if (emoteId === null || emoteId === undefined) {
    EMOTE_LOADOUT[slot] = null;
  } else {
    if (!EMOTE_BY_ID.has(emoteId) || !isEmoteOwned(emoteId)) return false;
    const prevIdx = EMOTE_LOADOUT.indexOf(emoteId);
    if (prevIdx !== -1 && prevIdx !== slot) {
      EMOTE_LOADOUT[prevIdx] = EMOTE_LOADOUT[slot];
    }
    EMOTE_LOADOUT[slot] = emoteId;
  }
  saveEmoteLoadout();
  rebuildEmoteMenu();
  renderEmoteConfig();
  return true;
}
function swapEmoteSlots(a, b) {
  if (a < 0 || a >= EMOTE_SLOTS || b < 0 || b >= EMOTE_SLOTS || a === b) return false;
  const tmp = EMOTE_LOADOUT[a];
  EMOTE_LOADOUT[a] = EMOTE_LOADOUT[b];
  EMOTE_LOADOUT[b] = tmp;
  saveEmoteLoadout();
  rebuildEmoteMenu();
  renderEmoteConfig();
  return true;
}
function emoteSlotOf(emoteId) {
  return isEmoteOwned(emoteId) ? EMOTE_LOADOUT.indexOf(emoteId) : -1;
}
function emoteIdAtSlot(slot) {
  if (slot < 0 || slot >= EMOTE_SLOTS) return null;
  const id = EMOTE_LOADOUT[slot];
  return Number.isInteger(id) && isEmoteOwned(id) ? id : null;
}

function emoteBattleActive() {
  return typeof state !== 'undefined' && state === 'play' && !paused && !replayOn;
}
function emoteDraftActive() {
  return false;
}
function emoteOnlineActive() {
  return false;
}
function emoteFallbackUrl(item) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">`
    + `<rect width="128" height="128" rx="14" fill="${item.bg}"/>`
    + `<rect x="4" y="4" width="120" height="120" rx="11" fill="none" stroke="${item.fg}" stroke-width="4" stroke-opacity=".75"/>`
    + `<text x="64" y="70" text-anchor="middle" dominant-baseline="central" font-size="56">${item.glyph}</text>`
    + `<text x="64" y="112" text-anchor="middle" font-size="14" font-family="Consolas,sans-serif" fill="${item.fg}" fill-opacity=".85">E${item.id + 1}</text>`
    + `</svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
function ensureEmoteAsset(id) {
  const item = emoteById(id);
  if (!item) return null;
  if (emoteImgs.has(id)) return emoteImgs.get(id);
  const fb = emoteFallbackUrl(item);
  emoteFallbacks.set(id, fb);
  const img = new Image();
  img.dataset.fallback = '0';
  img.onerror = () => {
    if (img.dataset.fallback === '1') return;
    img.dataset.fallback = '1';
    img.src = fb;
    document.querySelectorAll(`img[data-emote-id="${id}"]`).forEach(el => {
      if (el.src !== fb) el.src = fb;
    });
  };
  img.src = item.file;
  emoteImgs.set(id, img);
  return img;
}
function ensureEmoteAssets() {
  EMOTE_CATALOG.filter(emoteVisible).forEach(item => ensureEmoteAsset(item.id));
}
function emoteSrcOf(id) {
  const item = emoteById(id);
  if (!item) return '';
  const img = ensureEmoteAsset(id);
  return (img && img.dataset.fallback === '1') ? emoteFallbacks.get(id) : item.file;
}
function makeEmoteImg(id) {
  const item = emoteById(id);
  const img = document.createElement('img');
  img.alt = item ? item.name : '';
  img.dataset.emoteId = String(id);
  img.src = emoteSrcOf(id);
  img.onerror = () => {
    const fb = emoteFallbacks.get(id);
    if (fb && img.src !== fb) img.src = fb;
  };
  return img;
}
function emoteWheelLayout(x, y, w, h) {
  const size = Math.max(64, Math.min(204, w - 12, h - 12));
  const half = size / 2, inset = half + 6;
  return { x: Math.min(w - inset, Math.max(inset, x)), y: Math.min(h - inset, Math.max(inset, y)), size };
}
function emoteWheelSlot(dx, dy, dead) {
  if (Math.hypot(dx, dy) < dead) return -1;
  return (Math.round((Math.atan2(dy, dx) + Math.PI / 2) * 4 / Math.PI) + EMOTE_SLOTS) % EMOTE_SLOTS;
}
function layoutEmoteMenu() {
  const dock = document.getElementById('friendEmoteDock');
  const btn = document.getElementById('friendEmoteBtn');
  const menu = document.getElementById('friendEmoteMenu');
  if (!dock || !btn || !menu || menu.hidden || dock.hidden) return;
  const d = dock.getBoundingClientRect(), b = btn.getBoundingClientRect();
  const p = emoteWheelLayout(b.left + b.width / 2, b.top + b.height / 2,
    document.documentElement.clientWidth, document.documentElement.clientHeight);
  menu.style.left = (p.x - d.left - p.size / 2) + 'px';
  menu.style.top = (p.y - d.top - p.size / 2) + 'px';
  menu.style.width = menu.style.height = p.size + 'px';
}
let emoteWheelTouch = null;
function clearEmoteWheelTouch() {
  emoteWheelTouch = null;
  const menu = document.getElementById('friendEmoteMenu');
  const lit = menu && menu.querySelector('.em-aim');
  if (lit) lit.classList.remove('em-aim');
}
function emoteCooldownRemain(side, now) {
  const hist = emoteHistory[side] || (emoteHistory[side] = []);
  while (hist.length && now - hist[0] >= EMOTE_BURST_WIN_MS) hist.shift();
  const gapWait = hist.length ? (EMOTE_MIN_GAP_MS - (now - hist[hist.length - 1])) : 0;
  const burstWait = hist.length >= EMOTE_BURST_MAX ? (EMOTE_BURST_WIN_MS - (now - hist[0])) : 0;
  return Math.max(0, gapWait, burstWait);
}
function syncEmoteMuteUI() {
  const btn = document.getElementById('friendEmoteBtn');
  const menu = document.getElementById('friendEmoteMenu');
  const muteBtn = document.getElementById('friendEmoteMuteBtn');
  if (btn) {
    btn.classList.toggle('muted', emoteMuted);
    btn.setAttribute('aria-label', emoteMuted ? '表情（已屏蔽）' : '表情');
  }
  if (menu) menu.classList.toggle('em-muted', emoteMuted);
  if (muteBtn) {
    muteBtn.classList.toggle('on', emoteMuted);
    muteBtn.setAttribute('aria-pressed', String(emoteMuted));
    muteBtn.textContent = emoteMuted ? '恢复表情' : '屏蔽表情';
  }
  syncEmoteKeyBadges();
}
function setEmoteMuted(muted) {
  emoteMuted = !!muted;
  try { localStorage.setItem(EMOTE_MUTED_STORE, emoteMuted ? '1' : '0'); } catch (e) {}
  if (emoteMuted) hideFriendEmotes();
  syncEmoteMuteUI();
}
function toggleEmoteMuted() {
  setEmoteMuted(!emoteMuted);
}
function syncEmoteKeyBadges() {
  const btn = document.getElementById('friendEmoteBtn');
  const menuKey = typeof keyLabel === 'function' ? keyLabel('emoteMenu') : '';
  if (btn) {
    const muteTag = emoteMuted ? ' · 已屏蔽' : '';
    btn.title = menuKey
      ? `表情面板${muteTag}（快捷键 ${menuKey}，可在设置里改键）`
      : `表情面板${muteTag}（可在键位设置里绑定快捷键）`;
  }
  const menu = document.getElementById('friendEmoteMenu');
  if (menu) {
    for (let slot = 0; slot < EMOTE_SLOTS; slot++) {
      const b = menu.querySelector(`button[data-slot="${slot}"]`);
      if (!b) continue;
      const eid = emoteIdAtSlot(slot);
      const item = eid !== null ? emoteById(eid) : null;
      const lbl = typeof keyLabel === 'function' ? keyLabel('emote' + (slot + 1)) : '';
      b.title = emoteMuted
        ? '已屏蔽表情（点击下方按钮恢复）'
        : (item ? (lbl ? `${item.name}（槽位 ${slot + 1} · 快捷键 ${lbl}）` : `${item.name}（槽位 ${slot + 1}）`) : `空槽位 ${slot + 1}（可在表情配置中装备）`);
      const kbd = b.querySelector('kbd');
      if (kbd) {
        kbd.textContent = lbl;
        kbd.hidden = !lbl;
      }
    }
  }
  if (emoteConfigOpen()) renderEmoteConfig();
}
function closeFriendEmoteMenu() {
  const menu = document.getElementById('friendEmoteMenu');
  const btn = document.getElementById('friendEmoteBtn');
  if (!menu || menu.hidden) return false;
  clearEmoteWheelTouch();
  menu.hidden = true;
  if (btn) btn.setAttribute('aria-expanded', 'false');
  return true;
}
function toggleFriendEmoteMenu(force) {
  if (typeof touchEditOpen !== 'undefined' && touchEditOpen) return false;
  const menu = document.getElementById('friendEmoteMenu');
  const btn = document.getElementById('friendEmoteBtn');
  if (!menu || !btn) return false;
  const nextOpen = force === undefined ? menu.hidden : !!force;
  if (!nextOpen) return closeFriendEmoteMenu();
  menu.hidden = !nextOpen;
  btn.setAttribute('aria-expanded', String(nextOpen));
  if (nextOpen) layoutEmoteMenu();
  return true;
}
function pickFriendEmoteSlot(slot) {
  if (typeof touchEditOpen !== 'undefined' && touchEditOpen) return;
  if (emoteMuted) return;
  sendEmoteSlot(slot);
  closeFriendEmoteMenu();
}
let emoteMenuBound = false;
function rebuildEmoteMenu() {
  ensureEmoteAssets();
  const menu = document.getElementById('friendEmoteMenu');
  if (!menu) return;
  menu.textContent = '';
  for (let slot = 0; slot < EMOTE_SLOTS; slot++) {
    const eid = emoteIdAtSlot(slot);
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.slot = String(slot);
    const theta = (slot - 2) * Math.PI / 4;
    b.style.left = (50 + 36 * Math.cos(theta)) + '%';
    b.style.top = (50 + 36 * Math.sin(theta)) + '%';
    const kbd = document.createElement('kbd');
    if (eid !== null) {
      b.dataset.eid = String(eid);
      b.append(kbd, makeEmoteImg(eid));
      b.onclick = e => {
        e.stopPropagation();
        pickFriendEmoteSlot(slot);
      };
    } else {
      b.className = 'em-empty';
      b.disabled = true;
      const span = document.createElement('span');
      span.textContent = '空';
      b.append(kbd, span);
    }
    menu.append(b);
  }
  const foot = document.createElement('div');
  foot.className = 'em-menu-foot';
  const muteBtn = document.createElement('button');
  muteBtn.type = 'button';
  muteBtn.id = 'friendEmoteMuteBtn';
  muteBtn.className = 'em-mute-btn';
  muteBtn.onclick = e => {
    e.stopPropagation();
    if (typeof touchEditOpen !== 'undefined' && touchEditOpen) return;
    toggleEmoteMuted();
  };
  foot.append(muteBtn);
  menu.append(foot);
  syncEmoteMuteUI();
}
function initEmoteMenu() {
  if (!EMOTE_LOADOUT.length) loadEmoteLoadout();
  const dock = document.getElementById('friendEmoteDock');
  const menu = document.getElementById('friendEmoteMenu');
  const btn = document.getElementById('friendEmoteBtn');
  if (!dock || !menu || !btn) return;
  if (!menu.childElementCount) rebuildEmoteMenu();
  if (emoteMenuBound) return;
  emoteMenuBound = true;
  btn.onclick = e => {
    e.stopPropagation();
    if (typeof touchEditOpen !== 'undefined' && touchEditOpen) return;
    if (e.detail > 0 && window.PointerEvent) return; // 鼠标已由按下/松手处理；键盘 click 仍可展开
    toggleFriendEmoteMenu();
  };
  // 副触点在部分 WebView 不会生成 click。和技能键一样在触下时响应，
  // 只处理这次新按下的表情触点，不改变仍按住的摇杆、方向键或技能键。
  dock.addEventListener('touchstart', e => {
    if (dock.hidden || (typeof touchEditOpen !== 'undefined' && touchEditOpen)) return;
    const target = e.target && e.target.closest && e.target.closest('button');
    if (!target || !dock.contains(target) || target.disabled) return;
    e.preventDefault(); // 阻止主触点再合成一次 click，避免重复开关或发送
    if (emoteWheelTouch) return;
    if (target === btn || (!menu.hidden && target.hasAttribute('data-slot'))) {
      const t = e.changedTouches[0];
      if (!t) return;
      const wasOpen = !menu.hidden;
      toggleFriendEmoteMenu(true);
      emoteWheelTouch = { id: t.identifier, x: t.clientX, y: t.clientY, wasOpen, dragged: false,
        slot: target === btn ? -1 : Number(target.dataset.slot) };
    } else if (!menu.hidden && target.id === 'friendEmoteMuteBtn') toggleEmoteMuted();
  }, { passive: false });
  function aimWheel(e) {
    const p = emoteWheelTouch;
    if (!p || menu.hidden || !!p.mouse !== !!e.mouse) return null;
    for (const t of Array.from(e.changedTouches)) {
      if (t.identifier !== p.id) continue;
      const travel = Math.hypot(t.clientX - p.x, t.clientY - p.y);
      if (travel >= 15) p.dragged = true;
      const r = menu.getBoundingClientRect();
      const slot = travel < 15 ? (p.dragged ? -1 : p.slot) : emoteWheelSlot(t.clientX - r.left - r.width / 2,
        t.clientY - r.top - r.height / 2, r.width * .19);
      const b = slot < 0 ? null : menu.querySelector('button[data-slot="' + slot + '"]');
      const lit = menu.querySelector('.em-aim');
      if (lit) lit.classList.remove('em-aim');
      if (b && !b.disabled && !emoteMuted) b.classList.add('em-aim');
      return { slot, p };
    }
    return null;
  }
  dock.addEventListener('touchmove', aimWheel, { passive: true });
  function finishWheel(e) {
    const aim = aimWheel(e);
    if (!aim) return;
    clearEmoteWheelTouch();
    if (aim.slot >= 0 && emoteIdAtSlot(aim.slot) !== null && !emoteMuted) pickFriendEmoteSlot(aim.slot);
    else if (aim.p.slot < 0 && aim.p.wasOpen && !aim.p.dragged) closeFriendEmoteMenu();
  }
  dock.addEventListener('touchend', finishWheel, { passive: true });
  dock.addEventListener('touchcancel', e => {
    if (emoteWheelTouch && !emoteWheelTouch.mouse && Array.from(e.changedTouches).some(t => t.identifier === emoteWheelTouch.id)) closeFriendEmoteMenu();
  }, { passive: true });
  btn.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || dock.hidden || emoteWheelTouch ||
        (typeof touchEditOpen !== 'undefined' && touchEditOpen)) return;
    e.preventDefault();
    e.stopPropagation();
    const wasOpen = !menu.hidden;
    toggleFriendEmoteMenu(true);
    emoteWheelTouch = { id: e.pointerId, x: e.clientX, y: e.clientY, wasOpen, dragged: false, slot: -1, mouse: true };
    btn.setPointerCapture(e.pointerId);
  });
  const mouseSample = e => ({ mouse: true, changedTouches: [{ identifier: e.pointerId, clientX: e.clientX, clientY: e.clientY }] });
  btn.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') aimWheel(mouseSample(e)); });
  btn.addEventListener('pointerup', e => { if (e.pointerType === 'mouse' && e.button === 0) finishWheel(mouseSample(e)); });
  for (const type of ['pointercancel', 'lostpointercapture']) btn.addEventListener(type, e => {
    if (emoteWheelTouch && emoteWheelTouch.mouse && emoteWheelTouch.id === e.pointerId) closeFriendEmoteMenu();
  });
  window.addEventListener('blur', closeFriendEmoteMenu);
  window.addEventListener('resize', layoutEmoteMenu);
  document.addEventListener('click', e => {
    if (!menu.hidden && !e.target.closest('#friendEmoteDock')) closeFriendEmoteMenu();
  });
}
function syncEmoteDock() {
  initEmoteMenu();
  const dock = document.getElementById('friendEmoteDock');
  const menu = document.getElementById('friendEmoteMenu');
  if (!dock) return;
  const editing = typeof touchEditOpen !== 'undefined' && touchEditOpen;
  const inDraft = !editing && emoteDraftActive();
  const visible = editing || inDraft || emoteBattleActive();
  dock.hidden = !visible;
  dock.classList.toggle('in-draft', inDraft);
  if ((!visible || editing) && menu) {
    closeFriendEmoteMenu();
  }
  if (typeof layoutEmoteBtn === 'function') layoutEmoteBtn();
  if (inDraft) layoutEmoteMenu();
  // 进入战斗或离开选人时收起选人界面角落气泡
  if (!inDraft) {
    for (const s of ['A', 'B']) {
      const el = document.getElementById('friendEmotePop' + s);
      if (el) el.hidden = true;
    }
  }
}
function hideFriendEmotes() {
  EMOTE_ACTIVE.A = null;
  EMOTE_ACTIVE.B = null;
  EMOTE_EXITING.A.length = 0;
  EMOTE_EXITING.B.length = 0;
  for (const s of ['A', 'B']) {
    clearTimeout(emoteTimers[s]);
    const el = document.getElementById('friendEmotePop' + s);
    if (el) el.hidden = true;
  }
  document.querySelectorAll('.fr-emote-pop.exiting').forEach(el => el.remove());
}
// 按携带栏槽位 0..7 发送（映射到全局表情 id；空槽位直接忽略）
function sendEmoteSlot(slot, sideOverride) {
  const eid = emoteIdAtSlot(slot);
  if (eid === null) return false;
  return sendFriendEmote(eid, sideOverride);
}
// 按全局表情 id 发送（联机消息传的也是全局 id，不依赖对方槽位顺序）
function sendFriendEmote(id, sideOverride) {
  if (emoteMuted) return false;
  const online = emoteOnlineActive();
  const battle = emoteBattleActive();
  if (!online && !battle) return false;
  if (!Number.isInteger(id) || !EMOTE_BY_ID.has(id) || !isEmoteOwned(id)) return false;
  const side = sideOverride === 'B' ? 'B' : (online ? (ROOM.side || 'A') : 'A');
  const now = Date.now();
  const waitMs = emoteCooldownRemain(side, now);
  if (waitMs > 0) return false;
  emoteHistory[side].push(now);
  const mySide = online ? (ROOM.side || 'A') : 'A';
  if (side === mySide) {
    ROOM.lastEmoteAt = now;
    const btn = document.getElementById('friendEmoteBtn');
    if (btn) {
      clearTimeout(emoteCoolTimer);
      if (emoteHistory[side].length >= EMOTE_BURST_MAX) {
        const nextWait = emoteCooldownRemain(side, now);
        btn.classList.add('cool');
        emoteCoolTimer = setTimeout(() => btn.classList.remove('cool'), Math.max(200, nextWait));
      } else {
        btn.classList.remove('cool');
      }
    }
  }
  if (online && side === ROOM.side) netSend({ t: 'emote', id });
  // 只记真正发出的表情，存全局 ID 而不是快捷槽位；回放不依赖当前配装或权益。
  if (battle && !online && typeof recEvent === 'function') recEvent('emote', side, id);
  showFriendEmote(side, id);
  return true;
}
function emoteEvalActive(em, now) {
  const elapsed = now - em.at;
  const remain = em.until - now;
  const inDur = em.pushed ? 155 : 180;
  let scale = 1, alpha = 1, lift = 0;
  if (elapsed < inDur) {
    const t = Math.max(0, elapsed / inDur);
    if (em.pushed) {
      // 连发顶替：从下方更有力地弹顶上来，衔接被顶飞的旧气泡
      if (t < 0.68) {
        const u = t / 0.68;
        scale = 0.52 + 0.62 * Math.sin(u * Math.PI * 0.5);
      } else {
        const u = (t - 0.68) / 0.32;
        scale = 1.14 - 0.14 * u;
      }
      lift = -14 * Math.pow(1 - t, 2);
      alpha = Math.min(1, t * 2.8);
    } else {
      scale = 0.45 + 0.65 * Math.sin(t * Math.PI * 0.68);
      if (t > 0.72) scale = 1.08 - 0.08 * ((t - 0.72) / 0.28);
      alpha = Math.min(1, t * 2.2);
    }
  } else if (remain < 320) {
    const t = Math.max(0, remain / 320);
    alpha = t;
    lift = (1 - t) * 12;
  }
  return { scale, alpha, lift };
}
function spawnDraftEmoteBumpOut(el) {
  if (!el || el.hidden || !el.parentElement) return;
  const ghost = el.cloneNode(true);
  ghost.removeAttribute('id');
  ghost.classList.add('exiting');
  ghost.style.animation = '';
  el.parentElement.insertBefore(ghost, el);
  setTimeout(() => ghost.remove(), 340);
}
function showFriendEmote(side, id, replayAt) {
  if (emoteMuted) return;
  const item = emoteById(id);
  if (!item) return;
  ensureEmoteAsset(id);
  const fromReplay = Number.isFinite(replayAt);
  const now = fromReplay ? replayAt : performance.now();
  const prev = EMOTE_ACTIVE[side];
  const pushed = !!(prev && now < prev.until);
  const list = EMOTE_EXITING[side];
  // 快进时不绘制，但已结束的退场动画仍需清掉，不能被后续连发重新顶起。
  for (let i = list.length - 1; i >= 0; i--) {
    if (now >= list[i].exitAt + list[i].exitDur) list.splice(i, 1);
  }
  if (pushed) {
    // 仍在退场中的更老气泡再被往上顶一把、剩余动画再加速，形成连发一串上飘感
    for (const ex of list) {
      const p = Math.min(1, Math.max(0, (now - ex.exitAt) / ex.exitDur));
      const eOut = 1 - Math.pow(1 - p, 4);
      ex.startLift = ex.startLift + eOut * (108 + ex.bump * 28);
      ex.startScale = ex.startScale * (1 - 0.28 * eOut);
      ex.startAlpha = ex.startAlpha * Math.pow(1 - p, 1.35);
      ex.startDx = ex.startDx + eOut * ex.driftX;
      ex.startRot = ex.startRot + eOut * ex.rot;
      ex.exitAt = now;
      ex.exitDur = Math.max(140, Math.round(ex.exitDur * (1 - p) * 0.72));
      ex.bump = Math.min(3, ex.bump + 1);
    }
    const cur = emoteEvalActive(prev, now);
    const dir = (emoteBumpSeq++ % 2 === 0) ? 1 : -1;
    list.push({
      id: prev.id,
      exitAt: now,
      exitDur: EMOTE_BUMP_EXIT_MS,
      startScale: Math.max(0.75, cur.scale),
      startAlpha: Math.max(0.65, cur.alpha),
      startLift: cur.lift,
      startDx: 0,
      startRot: 0,
      driftX: dir * 28,
      rot: dir * 0.14,
      bump: 0,
    });
    if (list.length > 4) list.splice(0, list.length - 4);
  }
  EMOTE_ACTIVE[side] = { id, at: now, until: now + EMOTE_DURATION_MS, pushed };
  // 战斗中由 Canvas 在小人头顶画对话气泡，不弹角落 DOM；只在联机选人界面弹角落 DOM
  if (fromReplay || !emoteDraftActive()) return;
  const el = document.getElementById(side === 'A' ? 'friendEmotePopA' : 'friendEmotePopB');
  if (!el) return;
  if (!el.hidden) spawnDraftEmoteBumpOut(el);
  const who = side === ROOM.side ? (friendDisplayNick(friendNick()) || '你') : (friendDisplayNick(ROOM.peerNick) || (side === 'A' ? '1P' : '2P'));
  el.textContent = '';
  const sm = document.createElement('small');
  sm.textContent = who;
  el.append(sm, makeEmoteImg(id));
  el.hidden = false;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  clearTimeout(emoteTimers[side]);
  emoteTimers[side] = setTimeout(() => { el.hidden = true; }, EMOTE_DURATION_MS);
}
function drawEmoteBubble(cx, tipY, id, accent, scale, alpha, rot, tailRatio) {
  if (alpha <= 0.01) return;
  const pad = 8, imgSz = 84, boxSz = imgSz + pad * 2, tailH = 12 * tailRatio;
  const bx = cx - boxSz / 2;
  const by = tipY - tailH - boxSz;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, tipY);
  if (rot) ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -tipY);
  // 气泡外框 + 底部小尖角（被顶飞时尖角迅速收短，显得脱离头顶飘走）
  ctx.shadowColor = 'rgba(0,0,0,.55)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = 'rgba(18, 14, 34, .92)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5;
  const r = 12;
  ctx.beginPath();
  ctx.moveTo(bx + r, by);
  ctx.lineTo(bx + boxSz - r, by);
  ctx.quadraticCurveTo(bx + boxSz, by, bx + boxSz, by + r);
  ctx.lineTo(bx + boxSz, by + boxSz - r);
  ctx.quadraticCurveTo(bx + boxSz, by + boxSz, bx + boxSz - r, by + boxSz);
  if (tailH > 1.2) {
    const tw = 10 * tailRatio;
    ctx.lineTo(cx + tw, by + boxSz);
    ctx.lineTo(cx, tipY);
    ctx.lineTo(cx - tw, by + boxSz);
  }
  ctx.lineTo(bx + r, by + boxSz);
  ctx.quadraticCurveTo(bx, by + boxSz, bx, by + boxSz - r);
  ctx.lineTo(bx, by + r);
  ctx.quadraticCurveTo(bx, by, bx + r, by);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.stroke();
  // 方形静态表情图（按圆角裁剪）
  const img = emoteImgs.get(id);
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.save();
    bwRR(bx + pad, by + pad, imgSz, imgSz, 7);
    ctx.clip();
    ctx.drawImage(img, bx + pad, by + pad, imgSz, imgSz);
    ctx.restore();
  }
  ctx.restore();
}
/* 战斗画面内：从小人头顶冒出的方形对话气泡（挂在世界层渲染末尾，全模式可用、纯视觉） */
function drawFriendEmotes() {
  const figA = brawl() ? A : gojo;
  const figB = brawl() ? B : null;
  if (!figA && !figB) return;
  const now = typeof replayOn !== 'undefined' && replayOn ? battleFrame * 1000 / 60 : performance.now();
  const camLeft = (typeof hyDuelOn !== 'undefined' && hyDuelOn && typeof HY_DUEL !== 'undefined')
    ? (HY_DUEL.camX - W / 2) : 0;
  const pad = 8, imgSz = 84, boxSz = imgSz + pad * 2, tailH = 12;
  const minX = camLeft + boxSz / 2 + 10;
  const maxX = camLeft + W - boxSz / 2 - 10;
  const pairs = [['A', figA, '#7ecbff'], ['B', figB, '#ff7b7b']];
  for (const [side, f, accent] of pairs) {
    if (!f) continue;
    const baseCx = Math.max(minX, Math.min(maxX, f.x));
    const baseTipY = Math.max(boxSz + tailH + 56, f.y - 98);

    // 1. 先绘制被顶飞退场中的旧气泡（在后层向上加速冲出淡出）
    const exiting = EMOTE_EXITING[side];
    for (let i = exiting.length - 1; i >= 0; i--) {
      if (now >= exiting[i].exitAt + exiting[i].exitDur) exiting.splice(i, 1);
    }
    for (const ex of exiting) {
      const p = Math.min(1, Math.max(0, (now - ex.exitAt) / ex.exitDur));
      const eOut = 1 - Math.pow(1 - p, 4);
      const lift = ex.startLift + eOut * (108 + ex.bump * 28);
      const scale = ex.startScale * (1 - 0.28 * eOut);
      const alpha = ex.startAlpha * Math.pow(1 - p, 1.35);
      const dx = ex.startDx + eOut * ex.driftX;
      const rot = ex.startRot + eOut * ex.rot;
      const tailRatio = Math.max(0, 1 - p * 3.0);
      drawEmoteBubble(baseCx + dx, baseTipY - lift, ex.id, accent, scale, alpha, rot, tailRatio);
    }

    // 2. 再绘制当前活跃表情（在前层弹顶到位）
    const em = EMOTE_ACTIVE[side];
    if (!em) continue;
    if (now >= em.until) { EMOTE_ACTIVE[side] = null; continue; }
    const { scale, alpha, lift } = emoteEvalActive(em, now);
    drawEmoteBubble(baseCx, baseTipY - lift, em.id, accent, scale, alpha, 0, 1);
  }
}

/* ---------- 独立「表情配置 / 商店」弹窗（8 槽位携带 + 自由排序 + 图库装备） ---------- */
let emoteCfgSelSlot = 0;
let emoteCfgTab = 'loadout';
let emoteCfgDragSlot = -1;

function emoteConfigOpen() {
  const el = document.getElementById('emoteConfigModal');
  return !!(el && !el.hidden);
}
let emoteFollowChecking = false;
async function verifyEmoteFollow() { return false; }
const emoteBenefitChecks = new Map();
const emoteBenefitLast = new Map();
function setEmoteBenefitStatus(text) {
  const el = document.getElementById('ecBenefitStatus');
  if (el) { el.textContent = text; el.hidden = !text; }
}
function verifyEmoteBenefit(id, manual = false) {
  const type = emoteBenefitType(id);
  if (!type) return Promise.resolve(false);
  if (emoteBenefitChecks.has(id)) {
    const check = emoteBenefitChecks.get(id);
    if (manual) check.manual = true;
    return check;
  }
  if (!manual && emoteBenefitLast.has(id) && Date.now() - emoteBenefitLast.get(id) < 3000) return Promise.resolve(false);
  const api = window.ToyUnlock;
  if (!api || typeof api.checkEmoteBenefit !== 'function') {
    if (manual) setEmoteBenefitStatus('请在 B 站 App 内验证表情权益');
    return Promise.resolve(false);
  }
  emoteBenefitLast.set(id, Date.now());
  const task = Promise.resolve().then(async () => {
    try {
      const result = await api.checkEmoteBenefit(type);
      const owned = isEmoteOwned(id);
      if (result.known || result.status === 'unauthorized') {
        if (result.ok) EMOTE_BENEFITS.add(id);
        else EMOTE_BENEFITS.delete(id);
        if (owned !== isEmoteOwned(id)) {
          rebuildEmoteMenu();
          renderEmoteConfig();
          if (result.ok) showEmoteUnlockToast([emoteById(id)]);
        }
      }
      if (task.manual) {
        const status = result.status;
        setEmoteBenefitStatus(result.ok ? emoteById(id).name + '已解锁'
          : status === 'unauthorized' ? '请先登录 B 站账号（未登录）'
          : status === 'denied' ? 'B 站未授权查询权益，请允许授权后重试（未授权）'
          : type === 'charge' && status === 'charge_api_missing' ? '未加载到 B 站充电查询接口。请退出游戏后重新进入再验证（charge_api_missing）'
          : type === 'charge' && status === 'unsupported' ? '当前 B 站客户端不支持充电查询。请更新 B 站 App 后再验证（unsupported）'
          : type === 'charge' && status === 'toy_context_unavailable' ? '充电接口未取得 Toy 游戏上下文。请从 B 站 App 的正式游戏入口重新进入（toy_context_unavailable）'
          : status === 'unsupported' || status === 'toy_context_unavailable' ? '请从 B 站 App 打开正式发布的游戏验证权益（环境不支持）'
          : result.known && type === 'charge' ? 'B 站未查到符合条件的包月充电。请确认是给本 UP 主的有效包月，并用充电账号打开游戏（未查到包月）'
          : result.known ? emoteUnlockText(emoteById(id))
          : '暂时无法核对表情权益，请稍后重试（查询失败）');
      }
      return !!result.ok;
    } catch (e) {
      if (task.manual) setEmoteBenefitStatus('暂时无法核对表情权益，请稍后重试');
      return false;
    } finally { emoteBenefitChecks.delete(id); }
  });
  task.manual = manual;
  emoteBenefitChecks.set(id, task);
  return task;
}
function refreshEmoteBenefits() { return; }
function openEmoteFollowProfile() { return; }
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (emoteConfigOpen()) void verifyEmoteFollow();
  refreshEmoteBenefits();
});
window.addEventListener('focus', () => {
  if (emoteConfigOpen()) void verifyEmoteFollow();
  refreshEmoteBenefits();
});
document.addEventListener('DOMContentLoaded', refreshEmoteBenefits);
window.addEventListener('xxjz-toy-ready', refreshEmoteBenefits);
window.addEventListener('xxjz-author-preview-change', () => {
  rebuildEmoteMenu();
  renderEmoteConfig();
});
function refreshSkinEmotes() {
  rebuildEmoteMenu();
  renderEmoteConfig();
}
window.addEventListener('xxjz-miwa-yukata-unlock-change', refreshSkinEmotes);
window.addEventListener('xxjz-shop-emotes', refreshSkinEmotes);
window.addEventListener('xxjz-naoko-unlock-change', refreshSkinEmotes);
window.addEventListener('xxjz-toy-profile-applied', e => {
  if (!e.detail.includes('slots')) return;
  loadEmoteLoadout();
  rebuildEmoteMenu();
  renderEmoteConfig();
});
function fitEmoteConfigViewport() {
  const modal = document.getElementById('emoteConfigModal');
  if (!modal || modal.hidden) return;
  const root = document.documentElement;
  let width = root.clientWidth || window.innerWidth;
  let height = root.clientHeight || window.innerHeight;
  let left = 0, top = 0;
  const toyScreen = window.ToyScreen && window.ToyScreen.get();
  // Toy 沉浸横屏时复用画布修正后的尺寸，避免 WebView 还报着转屏前的竖屏尺寸。
  if (toyScreen && toyScreen.immersive && toyScreen.orientation === 'landscape') {
    const host = toyScreen.viewport;
    const box = host && Number.isFinite(host.width) && Number.isFinite(host.height) &&
      host.width > host.height && host.height > 0 ? host : window.__gameViewportFit;
    if (box && box.width > box.height && box.height > 0) {
      width = box.width;
      height = box.height;
    }
  }
  const vv = window.visualViewport;
  if (vv && vv.width > 0 && vv.height > 0 && (vv.width >= vv.height) === (width >= height)) {
    width = Math.min(width, vv.width);
    height = Math.min(height, vv.height);
    left = vv.offsetLeft || 0;
    top = vv.offsetTop || 0;
  }
  modal.style.left = left + 'px';
  modal.style.top = top + 'px';
  modal.style.width = width + 'px';
  modal.style.height = height + 'px';
  modal.classList.toggle('ec-compact', height < 420 || width < 600);
}
if (window.visualViewport && window.visualViewport.addEventListener) {
  window.visualViewport.addEventListener('scroll', fitEmoteConfigViewport);
}
function openEmoteConfig(tab) {
  if (!EMOTE_LOADOUT.length) loadEmoteLoadout();
  ensureEmoteAssets();
  const modal = document.getElementById('emoteConfigModal');
  if (!modal) return;
  emoteCfgTab = 'loadout';
  // 移到页面浮层，避免 #wrap 的合成变换把 fixed 弹窗定位到游戏画布上。
  if (modal.parentNode !== document.body) document.body.appendChild(modal);
  modal.hidden = false;
  fitEmoteConfigViewport();
  setEmoteBenefitStatus('');
  renderEmoteConfig();
}
function closeEmoteConfig() {
  const modal = document.getElementById('emoteConfigModal');
  if (!modal || modal.hidden) return false;
  modal.hidden = true;
  emoteCfgDragSlot = -1;
  return true;
}
function setEmoteConfigTab(tab) {
  emoteCfgTab = 'loadout';
  renderEmoteConfig();
}
function moveSelectedEmoteSlot(delta) {
  const next = emoteCfgSelSlot + delta;
  if (next < 0 || next >= EMOTE_SLOTS) return;
  swapEmoteSlots(emoteCfgSelSlot, next);
  emoteCfgSelSlot = next;
  renderEmoteConfig();
}
function clearSelectedEmoteSlot() {
  setEmoteSlot(emoteCfgSelSlot, null);
}
function renderEmoteConfig() {
  const modal = document.getElementById('emoteConfigModal');
  if (!modal || modal.hidden) return;
  const tabLoadout = document.getElementById('ecTabLoadout');
  const tabShop = document.getElementById('ecTabShop');
  const paneLoadout = document.getElementById('ecPaneLoadout');
  const paneShop = document.getElementById('ecPaneShop');
  if (tabLoadout) tabLoadout.setAttribute('aria-selected', String(emoteCfgTab === 'loadout'));
  if (tabShop) tabShop.setAttribute('aria-selected', String(emoteCfgTab === 'shop'));
  if (paneLoadout) paneLoadout.hidden = emoteCfgTab !== 'loadout';
  if (paneShop) paneShop.hidden = emoteCfgTab !== 'shop';

  const slotsBox = document.getElementById('ecSlots');
  const libBox = document.getElementById('ecLibrary');
  const hint = document.getElementById('ecSelHint');
  const countEl = document.getElementById('ecCount');
  const btnPrev = document.getElementById('ecMoveLeft');
  const btnNext = document.getElementById('ecMoveRight');
  const btnClear = document.getElementById('ecClearSlot');

  const equippedCount = EMOTE_LOADOUT.filter(isEmoteOwned).length;
  const visibleCatalog = EMOTE_CATALOG.filter(emoteVisible);
  if (countEl) countEl.textContent = `已携带 ${equippedCount}/${EMOTE_SLOTS} · 已拥有 ${visibleCatalog.filter(item => isEmoteOwned(item.id)).length}/${visibleCatalog.length}`;
  if (btnPrev) btnPrev.disabled = emoteCfgSelSlot <= 0;
  if (btnNext) btnNext.disabled = emoteCfgSelSlot >= EMOTE_SLOTS - 1;
  if (btnClear) btnClear.disabled = EMOTE_LOADOUT[emoteCfgSelSlot] === null;

  if (hint) {
    const curId = emoteIdAtSlot(emoteCfgSelSlot);
    const curItem = curId !== null ? emoteById(curId) : null;
    const k1 = typeof keyLabel === 'function' ? keyLabel('emote' + (emoteCfgSelSlot + 1)) : '';
    hint.textContent = `当前选中：槽位 ${emoteCfgSelSlot + 1}${k1 ? '（键 ' + k1 + '）' : ''} · ${curItem ? curItem.name : '空槽位'} — 点击下方表情替换，或拖到其他槽位互换`;
  }

  if (slotsBox) {
    slotsBox.textContent = '';
    for (let slot = 0; slot < EMOTE_SLOTS; slot++) {
      const eid = emoteIdAtSlot(slot);
      const item = eid !== null ? emoteById(eid) : null;
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'ec-slot' + (slot === emoteCfgSelSlot ? ' sel' : '') + (item ? '' : ' empty');
      cell.dataset.slot = String(slot);
      cell.draggable = true;

      const idxBadge = document.createElement('span');
      idxBadge.className = 'ec-num';
      idxBadge.textContent = String(slot + 1);
      cell.append(idxBadge);

      const k1 = typeof keyLabel === 'function' ? keyLabel('emote' + (slot + 1)) : '';
      if (k1) {
        const kbd = document.createElement('kbd');
        kbd.textContent = k1;
        cell.append(kbd);
      }

      if (item) {
        cell.append(makeEmoteImg(eid));
        const nm = document.createElement('em');
        nm.textContent = item.name;
        cell.append(nm);
      } else {
        const emp = document.createElement('em');
        emp.className = 'ec-empty-lbl';
        emp.textContent = '空槽位';
        cell.append(emp);
      }

      cell.onclick = () => {
        emoteCfgSelSlot = slot;
        renderEmoteConfig();
      };
      cell.ondragstart = e => {
        emoteCfgDragSlot = slot;
        emoteCfgSelSlot = slot;
        cell.classList.add('dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', String(slot));
        }
      };
      cell.ondragend = () => {
        emoteCfgDragSlot = -1;
        cell.classList.remove('dragging');
        slotsBox.querySelectorAll('.drop-over').forEach(n => n.classList.remove('drop-over'));
      };
      cell.ondragover = e => {
        e.preventDefault();
        if (emoteCfgDragSlot !== -1 && emoteCfgDragSlot !== slot) cell.classList.add('drop-over');
      };
      cell.ondragleave = () => cell.classList.remove('drop-over');
      cell.ondrop = e => {
        e.preventDefault();
        cell.classList.remove('drop-over');
        const from = emoteCfgDragSlot;
        emoteCfgDragSlot = -1;
        if (from !== -1 && from !== slot) {
          swapEmoteSlots(from, slot);
          emoteCfgSelSlot = slot;
          renderEmoteConfig();
        }
      };
      slotsBox.append(cell);
    }
  }

  if (libBox) {
    libBox.textContent = '';
    visibleCatalog.forEach(item => {
      const owned = isEmoteOwned(item.id);
      const eqSlot = emoteSlotOf(item.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'ec-item' + (eqSlot !== -1 ? ' equipped' : '') + (owned ? '' : ' locked');
      card.dataset.eid = String(item.id);
      const followLocked = !owned && item.unlock && item.unlock.type === 'follow';
      const benefitLocked = !owned && emoteBenefitType(item.id);
      card.disabled = !owned && !followLocked && !benefitLocked;
      const unlockMsg = emoteUnlockText(item);
      card.title = owned
        ? (eqSlot !== -1 ? `${item.name}（已装备在槽位 ${eqSlot + 1}，点击与槽位 ${emoteCfgSelSlot + 1} 互换）` : `${item.name}（点击装备到槽位 ${emoteCfgSelSlot + 1}）`)
        : `${item.name}（${unlockMsg}）`;
      if (eqSlot !== -1) {
        const tag = document.createElement('span');
        tag.className = 'ec-eq-tag';
        tag.textContent = '槽 ' + (eqSlot + 1);
        card.append(tag);
      } else if (!owned) {
        const lock = document.createElement('span');
        lock.className = 'ec-lock-tag';
        const ut = item.unlock && item.unlock.type;
        lock.textContent = emoteSkinLinked(item.id) ? '联动' : ut === 'follow' ? '关注' : ut === 'medal' ? '徽章' : ut === 'charge' ? '充电' : ut === 'storyClear' ? '成就' : (ut === 'shop' ? '商店' : (ut === 'event' ? '限定' : '未解锁'));
        card.append(lock);
      }
      card.append(makeEmoteImg(item.id));
      const nm = document.createElement('em');
      nm.textContent = item.name;
      card.append(nm);
      if (!owned && !followLocked) {
        const req = document.createElement('small');
        req.className = 'ec-req';
        req.textContent = unlockMsg;
        card.append(req);
      }
      card.onclick = () => {
        if (followLocked) {
          openEmoteFollowProfile();
          return;
        }
        if (benefitLocked) {
          void verifyEmoteBenefit(item.id, true);
          return;
        }
        if (!owned) return;
        setEmoteSlot(emoteCfgSelSlot, item.id);
      };
      libBox.append(card);
    });
  }
}

function emoteNeedsConfirm() {
  return typeof settings === 'undefined' || settings.emoteConfirm !== false;
}
/* 表情快捷键总入口（由 game.js 的 keydown 统一调用，读 KEY2ACT / KEY2ACT2 自定义表）：
   - 1P 可随时按自定义的「表情面板」键开关面板；
   - 开启「表情快捷键二级确认」（默认）时，必须先展开表情面板再按表情 1–8 快捷键发送（防误触）；
     关闭后无需展开面板，直接按表情快捷键即可立即发送；
   - 面板展开且非本地双人时，按主键盘数字 1–8（若没被 1P 战斗键占用）也可直接点选对应携带槽位；
   - 本地双人乱斗时 2P 按「2P 键位」里的「表情 1–8」遵循同一二级确认开关。 */
function handleEmoteKeydown(event, k) {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return false;
  if (typeof keysPanelOpen === 'function' && keysPanelOpen()) return false;
  if (emoteConfigOpen()) return false;
  if (typeof touchEditOpen !== 'undefined' && touchEditOpen) return false;
  const tag = event.target && event.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return false;
  const inBattle = emoteBattleActive();
  const inDraft = emoteDraftActive();
  if (!inBattle && !inDraft) return false;

  const menu = document.getElementById('friendEmoteMenu');
  const menuOpen = !!(menu && !menu.hidden);
  const canFireKey = !emoteNeedsConfirm() || menuOpen;

  const localP2 = inBattle && !NETG.on && typeof P2 !== 'undefined' && P2.on && brawl();
  const a1 = typeof KEY2ACT !== 'undefined' ? KEY2ACT[k] : null;
  const a2 = localP2 && typeof KEY2ACT2 !== 'undefined' ? KEY2ACT2[k] : null;

  // 仅本地双人：若 2P 的战斗键和 1P 表情键撞车（如 1–5），优先保障 2P 战斗技能。
  if (a2 && typeof isEmoteAction === 'function' && !isEmoteAction(a2)) return false;

  // 1P 表情面板开关（任何时候都可直接开关，包括已屏蔽时用于展开取消屏蔽）
  if (a1 === 'emoteMenu') {
    event.preventDefault();
    toggleFriendEmoteMenu();
    return true;
  }

  // 已屏蔽表情：禁止快捷键直接发送表情
  if (emoteMuted) return false;

  // 2P 表情快捷键（本地双人）
  if (localP2 && a2 && /^emote([1-8])$/.test(a2)) {
    if (!canFireKey) return false;
    event.preventDefault();
    sendEmoteSlot(Number(a2.slice(5)) - 1, 'B');
    if (menuOpen) closeFriendEmoteMenu();
    return true;
  }

  // 1P 表情快捷键
  if (a1 && /^emote([1-8])$/.test(a1)) {
    if (!canFireKey) return false;
    event.preventDefault();
    sendEmoteSlot(Number(a1.slice(5)) - 1);
    closeFriendEmoteMenu();
    return true;
  }

  // 面板展开且非本地双人：按主键盘 1–8（且没被 1P 绑定为战斗键）快速选择
  if (menuOpen && !localP2 && !a1) {
    const m = /^Digit([1-8])$/.exec(event.code || '');
    if (m) {
      event.preventDefault();
      sendEmoteSlot(Number(m[1]) - 1);
      closeFriendEmoteMenu();
      return true;
    }
  }
  return false;
}
loadEmoteLoadout();
syncEmoteMuteUI();
