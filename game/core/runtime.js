/* ========================== 游戏本体（原 game.js） ========================== */
const cv = document.getElementById('cv');
const renderer = new GameRender.Renderer(cv);
let ctx = renderer.fallback;
/* ---- 手机端特效降级 ----
   Canvas2D 的 shadowBlur 是逐像素模糊，是整套画面里最贵的一笔开销（几十处角色 / 技能 / 领域都在用）。
   手机低档关闭主画布的模糊发光，原有描边和填充仍照常绘制。中高档不受影响。 */
let FX_LOW = false;
(function hookShadowBlur() {
  try {
    const P = CanvasRenderingContext2D.prototype;
    const d = Object.getOwnPropertyDescriptor(P, 'shadowBlur');
    if (!d || !d.set) return;
    Object.defineProperty(ctx, 'shadowBlur', {
      configurable: true,
      get() { return d.get.call(this); },
      set(v) { d.set.call(this, FX_LOW && Number.isFinite(v) && v >= 0 ? 0 : v); }
    });
  } catch (e) {}
})();
/* 老内核兜底：部分安卓 6 / 厂商内核的 WebView 没有 ctx.ellipse（或实现有坑），
   而角色身体、护盾、影子全靠它落笔 —— 缺了就会「背景正常、人物全空」且不报错。
   这里补一个等价实现（缩放后画圆），有的浏览器直接跳过。 */
(function polyfillEllipse() {
  const P = (typeof CanvasRenderingContext2D !== 'undefined') && CanvasRenderingContext2D.prototype;
  if (!P || typeof P.ellipse === 'function') return;
  P.ellipse = function (x, y, rx, ry, rot, a0, a1, ccw) {
    this.save();
    this.translate(x, y);
    if (rot) this.rotate(rot);
    const sx = Math.abs(rx) || 1e-6, sy = Math.abs(ry) || 1e-6;
    this.scale(sx, sy);
    this.arc(0, 0, 1, a0 || 0, a1 === undefined ? Math.PI * 2 : a1, !!ccw);
    this.restore();
  };
})();
/* 老内核兜底：ES2017 的 padStart / padEnd 在 Chromium < 57 的 WebView 上不存在。
   角色配色（tint / mix）全靠 toString(16).padStart(2,'0') 拼 hex ——
   少了它，整个人形在算第一笔颜色时就抛 TypeError，表现为「背景正常、人物全空」。 */
if (!String.prototype.padStart) {
  String.prototype.padStart = function (len, ch) {
    var s = String(this), c = ch === undefined ? ' ' : String(ch);
    len = len >> 0;
    if (s.length >= len || !c) return s;
    var pad = '';
    while (pad.length < len - s.length) pad += c;
    return pad.slice(0, len - s.length) + s;
  };
}
if (!String.prototype.padEnd) {
  String.prototype.padEnd = function (len, ch) {
    var s = String(this), c = ch === undefined ? ' ' : String(ch);
    len = len >> 0;
    if (s.length >= len || !c) return s;
    var pad = '';
    while (pad.length < len - s.length) pad += c;
    return s + pad.slice(0, len - s.length);
  };
}
/* 主画布的 save / restore 深度计数：任何绘制函数中途抛异常，都会把它自己的 restore() 一起跳过，
   留下的裁剪区 / 透明度 / 混合模式会一直生效到后面每一帧 —— 那正是「画面开始无限叠加」的起点。
   render() 每帧开头按这个计数把漏掉的 restore() 补回来。 */
let ctxDepth = 0;
(function trackCtxDepth(c) {
  const s0 = c.save, r0 = c.restore;
  c.save = function () { ctxDepth++; return s0.call(c); };
  c.restore = function () { if (ctxDepth > 0) ctxDepth--; return r0.call(c); };
})(ctx);
const W = 960, H = 540, GROUND = 470, GRAV = 0.8;
let SCALE = 2; // 画布物理分辨率随显示尺寸动态调整（逻辑坐标仍为 960×540），大屏也清晰

let state = 'start'; // start | play | win | lose
let mode = 'story';  // 'story' = 故事模式（原玩法） | 'brawl' = 乱斗模式 3v3 | 'train' = 训练场
let trainIntent = false;  // 主菜单点「训练场」后：选人界面的「开战」改为「开始训练」
let paused = false;  // 战斗中按 Esc 呼出暂停菜单
let resumeAt = 0, pauseReadyAt = 0, battleMenuPaused = false;
let keys = {};

/* ---------- 本地双人对战（乱斗模式） ----------
   on    本局是双人。开启后 B 侧不再由 fighterAI 驱动，改由 2P 的键位驱动；
         作弊面板整套失效 —— 同一块屏幕上给一侧开挂，这局就没得玩了。
   step  编成流程：'p1' 编 1P → 'p2' 编 2P。只影响界面提示，不碰任何战斗数据。 */
let P2 = { on: false, step: 'p1' };
// 「此刻 2P 是否真的在操作角色」：乱斗限定 —— 故事模式里 P2.on 可能还留着上次的值
function p2On() { return (P2.on || NETG.on) && mode === 'brawl'; }
// 「2P 位此刻由真人操作」：本地双人 或 联机。显示文案 / 键盘分派都用这一条。
function humanP2() { return P2.on || NETG.on; }
// 联机时「我方」= 本机控制的那一方（主机 A / 客机 B）。单机与本地双人恒为 A 侧。
// 战斗统计（BATTLE.dealt/taken）与 history 里的 my/foe 天生都是 A 侧口径，
// 客机的战绩卡必须整体对调，否则它看到的是对手的数据。
function netViewA() { return !(NETG.on && NETG.mySide === 'B'); }

/* ---------- 联机对战（输入锁步） ----------
   原理一句话：两端各跑一份完整模拟，只交换「输入」。游戏的随机数本来就按
   「种子 + 帧号」逐帧重播种（rngReseed），所以只要帧号相同、输入相同，两端
   每一帧的结果都会一致 —— 这正是回放能复现的原理，联机只是把录像换成了网线。
   on      对战中（编成界面里是 false，此时照常走单机 / 本地双人那套逻辑）
   mySide  本端是 A（主机 / 1P）还是 B（客机 / 2P）
   delay   输入延迟帧数：本地输入提前 delay 帧就发出去，给对面的包留到达时间
   buf     帧号 → { A: 动作集, B: 动作集 }，两端各自填自己那一份
   inA/inB 当前这一帧真正生效的双方输入（down / downP2 只读这里）
   本端只产生自己那一方的输入，另一方的永远来自网络 —— 这是「改键、作弊都
   影响不到对面」的根：输入在源头就被换成了纯动作位图。 */
const NETG = {
  /* delay = 输入提前量（帧）。锁步里这一帧要等对面那一帧的输入到了才能跑，
     所以它同时是「抖动缓冲」：网络抖一下（Wi-Fi / 手机切网）超过 delay 就走不动，画面定格一次。
     原来 4 帧（67ms）在手机 + Wi-Fi 的组合下偏紧，稍微抖一下就卡一下；放到 6 帧（100ms）
     能盖掉大部分抖动，代价是操作延迟多 33ms。 */
  on: false, seed: 0, mySide: 'A', delay: 6,
  buf: {}, inA: {}, inB: {}, prevA: {}, prevB: {},
  sent: {},            // 本端发出去的每帧位图：后两包拿它做冗余，丢包时对面能补回
  waitFrames: 0,       // 累计「因为等对面输入而停住的帧数」，联机诊断里看这个判断卡的程度
  wait: 0, hash: {}, desync: 0, tick: 0,
  pendingRound: -1, peerRound: -1,   // 开局闸门：本端已到达的回合号 / 对面报来的回合号
  hashMute: -1,        // 这个帧号之前不做哈希对账（换人瞬间两端重建实体差一两帧，会误报分岔）
  peerPaused: false,   // 对面按了暂停：本端停在原地是正常的，不是掉线
  ax: 0, axd: 0, touch: {}, tap: {},
  myTeam: null, started: false, peerTeam: null,
  /* 对局中「本机视角」的两队（ownTeam = 我控制的三人，theirTeam = 对面那三人）。
     ★ BRAWL.myTeam / foeTeam 在整局里都是 **A 侧口径**（客机端 myTeam 其实是 A 队 = 对面），
       界面上靠 netViewA() 翻。断线收场回到编成时要按本机视角还原，只能靠这两个数组。 */
  ownTeam: null, theirTeam: null,
  peerRnd: false,       // 对面在编成界面里有没有开整队随机（随 t:'bw' 实时同步）
  /* ★ peerTeam 是「实时预览」，编辑到一半也会变（可能只有 1 个人）。
     主机开打只能认 peerReadyTeam —— 由 ready 消息写入的最终 3 人阵容。
     两者混用会让主机在对手还没选完时就开局，拿到一队 null。 */
  peerReadyTeam: null,
  room: false,          // 已连上对手（还没开打）：编成界面据此换一套文案
};
