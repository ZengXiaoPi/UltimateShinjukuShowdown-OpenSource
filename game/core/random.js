// ---------- 确定性随机数（回放功能的地基） ----------
// 一局一颗种子；update() 帧首按「种子 + 局内帧号」重播种。两个关键性质：
// ① update 的随机序列与「这一帧渲染了几次」彻底解耦 —— 重开补画 / 全屏切换多渲染几次也不会扰频；
// ② 帧间事件（keydown 里直接放出去的技能）消费掉的随机数，会被下一帧重播种洗掉，不影响后续帧。
// 于是「同种子 + 同输入事件流」⇒ 逐帧结果与实况完全一致，这就是回放的复现原理。
let RNG_BASE = 1;        // 本局种子（录制时生成并写进录像；不录制时也照常播种，行为只是换了一串随机数）
let RNG_S = 1;           // mulberry32 内部状态
function rngReseed(f) { RNG_S = (RNG_BASE + Math.imul(f + 1, 0x9E3779B1)) | 0; }
function seedBattleRng(base) { RNG_BASE = (base | 0) || 1; rngReseed(0); }   // 开局定种：录制时生成并写进录像
// 系统级随机（选歌 / 生成录像种子）：与战斗 RNG 彻底分流。
// 绝不能消费战斗流 —— 否则实况与回放的初始化随机序列会对不上。质量要求低，时间散列即可。
function sysRnd() { return (Math.imul(Date.now() >>> 0, 2654435761) >>> 0) / 4294967296; }
// 音效与每个逻辑帧的装饰粒子共用表现流。绘制只使用快照内的种子副本。
let FX_S = 0x5bf03635;
function fxStream(fn) {          // 在表现流里执行 fn：战斗随机流原样进、原样出
  const s = RNG_S; RNG_S = FX_S;
  try { return fn(); } finally { FX_S = RNG_S; RNG_S = s; }
}

function rnd() {
  RNG_S = (RNG_S + 0x6D2B79F5) | 0;
  let t = RNG_S;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function rand(a, b) { return a + rnd() * (b - a); }
