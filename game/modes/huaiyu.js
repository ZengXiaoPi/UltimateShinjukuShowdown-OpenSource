// ---------- 怀玉篇 · 剧情对战（复用乱斗 1v1 引擎 + 怀玉地图）----------
// 剧情里的两场战斗不再单独写一套战斗逻辑：直接走乱斗模式的双方玩家型实体
// （同一套技能实现、同一套伤害 / 物理 / 受击 / 控制规则），只把队伍压成 1v1、
// 换掉背景地图并按剧情规则做一些收窄（封印技能 / 赫的失败率 / 反转术式封印 / 被偷袭扣血）。
let HY_DUEL = {
  on: false,
  mapId: null, map: null,     // 地图 id 与 huaiyu-maps 里的地图对象
  rules: null,                // { locked:[], herFail, reverse, foeHp }
  herMiss: 0,                 // 「赫」释放失败的伪随机计数：连着失败一次后，下一次必定成功（每局清零）
  hurt: false,                // 轮盘「未察觉杀气」→ 开局 -30%
  onEnd: null,                // 战斗结束回调：onEnd(win)
  train: false,               // 训练场模式：玩家不掉血、甚尔倒下会满血站起，不打结算
  over: false,                // 已定胜负，等剧情接回去：这段时间世界定格
  camX: W / 2,                // 镜头跟随的五条所在位置（世界坐标）
  wide: W,                    // 世界宽度 = 地图宽 × mapScale（比画面宽，人物真的能走出画面）
  mapScale: 0.95,             // 地图铺开比例：整张 1440 的地图只露出一部分（不再一眼看全）
  sprScale: 0.88,             // 地图变大后角色再收一点，避免人物相对场景过大
};
// 世界右边界：只有怀玉篇剧情对战会变宽（人物/特效可以真正离开镜头，不再被屏幕边缘拉回）。
// 用 var 提前声明，避免文件加载期调用时踩到 HY_DUEL 的 TDZ。
var hyDuelOn = false, hyDuelWide = W;
function duelRight(m) { return hyDuelOn ? hyDuelWide - m : W - m; }
// 弹体的出界线：只有真正飞出地图才消失 —— 普通模式就是屏幕外 30~40px；
// 怀玉篇世界比屏幕宽，右界跟着世界宽度走，所以远程攻击可以打到画面之外的对手
// （但绝不会在画面正中凭空消失，也不会一直留在场外）。
function projBounds(m) {
  return [-m, (hyDuelOn ? hyDuelWide : W) + m];
}

function startHuaiyuDuel(cfg) {
  cfg = cfg || {};
  // 怀玉篇剧情对战：如果未开启肉鸽，沿用怀玉图库；开启肉鸽时由 cfg.mapLib / cfg.mapObj 注入长卷轴地图
  HY_DUEL.on = true;
  HY_DUEL.rogue = !!cfg.rogue;
  HY_DUEL.mapLib = cfg.mapLib || null;
  HY_DUEL.mapId = cfg.map || null;
  HY_DUEL.map = cfg.mapObj || null;
  const activeLib = HY_DUEL.mapLib || window.HuaiyuMaps;
  if (!HY_DUEL.map && activeLib && HY_DUEL.mapId) {
    for (const m of activeLib.MAPS) {
      if (m.id === HY_DUEL.mapId) { HY_DUEL.map = m; break; }
    }
  }
  HY_DUEL.rules = cfg.rules || {};
  HY_DUEL.herMiss = 0;                  // 赫的「连败保护」每局重新计
  HY_DUEL.hurt = !!cfg.hurt;
  // 夏油杰线：AI 队友（五条悟）—— 同屏协助，暴君血量跌破 70% 时离场
  HY_DUEL.ally = cfg.ally || null;
  HY_DUEL.allyLeft = false;
  HY_DUEL.leaveTalk = null;             // 离场对白的头顶冒字队列 { i, t }（不停世界）
  HY_DUEL.allyOut = null;               // 起飞离场动画 { t }（说完对白才开始）
  HY_DUEL.onEnd = cfg.onEnd || null;
  HY_DUEL.train = !!cfg.train;
  HY_DUEL.over = false;
  // 世界比画面宽：宽度取地图实际铺开后的宽度，人物可以走到画面之外（由镜头跟过去）
  const libMetrics = activeLib ? (activeLib.HY || activeLib.SB) : null;
  HY_DUEL.wide = (HY_DUEL.map && libMetrics ? libMetrics.W : W) * HY_DUEL.mapScale;
  hyDuelWide = HY_DUEL.wide;
  hyDuelOn = true;


  HY_DUEL.camX = HY_DUEL.wide / 2;      // 镜头复位到场地中央
  hyDuelSprK = HY_DUEL.sprScale;        // 人物按大场景比例收一点

  mode = 'brawl';                       // 复用乱斗：双方都是玩家型实体，技能与机制一模一样
  BRAWL.myTeam = [resolvePlayerCharKey(cfg.my, 'gojo')];
  BRAWL.foeTeam = (cfg.foes && cfg.foes.length)
    ? cfg.foes.map(fk => resolvePlayerCharKey(fk, 'toji'))
    : [resolvePlayerCharKey(cfg.foe, 'toji')];
  BRAWL.myIdx = 0;
  BRAWL.foeIdx = 0;
  BRAWL.round = 0;
  BRAWL.overtime = 0;
  BRAWL.carry = null;
  BRAWL.carryOver = !!cfg.carryOver;
  BRAWL.scoreMy = 0;
  BRAWL.scoreFoe = 0;
  BRAWL.matchWinner = null;
  BRAWL.lastWinner = null;
  BRAWL.onceUsed = { A: {}, B: {} };
  BRAWL.history.length = 0;
  BRAWL.secs = 9999;                    // 剧情对战不计时
  BRAWL.aiKey = cfg.ai || 'uraume';     // 人机强度
  BRAWL.myRnd = BRAWL.foeRnd = false;
  BRAWL.myHidden = BRAWL.foeHidden = null;
  BRAWL.reveal = { A: {}, B: {} };
  brawlEnterRound(0);
  // 大场地：肉鸽从左侧区域起手向右推进；怀玉剧情从场地中段起手
  if (HY_DUEL.rogue) {
    if (A) A.x = cfg.startAX !== undefined ? cfg.startAX : 260;
    if (B) B.x = cfg.startBX !== undefined ? cfg.startBX : 860;
    HY_DUEL.camX = clamp(A ? A.x : 480, W / 2, Math.max(W / 2, HY_DUEL.wide - W / 2));
  } else {
    if (A) A.x = HY_DUEL.wide / 2 - 190;
    if (B) B.x = HY_DUEL.wide / 2 + 190;
    HY_DUEL.camX = HY_DUEL.wide / 2;
  }
  // 开局 R 就是好的：不沿用领域那 30 秒起手冷却（肉鸽由外部按房间规则接管）
  if (A && !HY_DUEL.rogue) A.cds.r = 0;
  if (HY_DUEL.rogue && window.ShibuyaRogue && window.ShibuyaRogue.onDuelReady) {
    window.ShibuyaRogue.onDuelReady(A, B);
  }
  // 剧情对战音乐：怀玉篇专用曲优先（同一首就接着放，不因开战被打断）；
  // 没被剧情接管时才退回乱斗的随机曲
  if (hyBgmKey) hyBgmApply(hyBgmKey, true);
  else if (typeof bgmStartBrawl === 'function') bgmStartBrawl();
  resetBattleClockAfterPaint();
}
window.startHuaiyuDuel = startHuaiyuDuel;   // 供怀玉篇剧情调用
// 供涩谷事变肉鸽安全访问真实战斗上下文与无缝换敌（不向联机/主线暴露全局副作用）
window.__rogueBridge = {
  getA: () => A,
  getB: () => B,
  getState: () => ({ mode, state, frame, W, H, GROUND, wide: HY_DUEL.wide, camX: HY_DUEL.camX, paused }),
  setPaused: (v) => { setPaused(!!v); },
  setRogueFreeze: (v) => {
    HY_DUEL.rogueFreeze = !!v;
    if (v) { keys = {}; for (const a in touchHold) touchHold[a] = false; }
  },
  floater: (x, y, txt, col, sz) => { floater(x, y, txt, col, sz); },
  announce: (t, s, col, dur) => { announce(t, s, col, dur); },
  burst: (x, y, n, col, spd, life) => { burst(x, y, n, col, spd, life); },
  ring: (x, y, r0, r1, col, w, dur) => { fxRings.push({ x, y, t: 0, dur: dur || 22, r0: r0 || 8, r1: r1 || 90, color: col || '#c48bff', w: w || 4 }); },
  flash: (col, a) => { doFlash(col, a); },
  shake: (v) => { doShake(v); },
  clearEnemyProjs: () => {
    for (let i = projectiles.length - 1; i >= 0; i--) {
      if (projectiles[i].owner !== A) projectiles.splice(i, 1);
    }
    slashes.length = 0;
  },
  spawnFoe: (charKey, opts) => {
    opts = opts || {};
    BRAWL.foeTeam = [charKey];
    BRAWL.foeIdx = 0;
    if (opts.ai) BRAWL.aiKey = opts.ai;
    B = makeBrawlFighter(charKey, 'B');
    if (opts.maxHp > 0) { B.maxHpBase = B.maxHp = B.hp = Math.round(opts.maxHp); }
    B.x = clamp(opts.x !== undefined ? opts.x : ((A ? A.x : 400) + 460), 90, duelRight(90));
    B.y = GROUND; B.vx = 0; B.vy = 0; B.onGround = true;
    B.facing = (A && A.x < B.x) ? -1 : 1;
    B.cds.r = opts.rCd !== undefined ? opts.rCd : Math.round(B.cdMax.r * 0.65);
    B.rogueHidden = !!opts.hidden;
    B.rogueTitle = opts.title || '';
    B.rogueScale = opts.scale || 1;
    if (opts.clearWorld) {
      projectiles.length = 0; slashes.length = 0; pending.length = 0;
      domains.length = 0; BEAMS.length = 0; BEAM_CLASH = null;
      jogoVents.length = 0; jogoMeteors.length = 0; jogoFires.length = 0;
      fugaFires.length = 0;
    }
    BRAWL.phase = 'fight';
    state = 'play';
    return B;
  },
  hideFoe: () => {
    if (B) {
      B.hp = 0;
      B.rogueHidden = true;
      B.x = -9999;
    }
    projectiles.length = 0; slashes.length = 0; pending.length = 0;
    domains.length = 0; BEAMS.length = 0; BEAM_CLASH = null;
    jogoVents.length = 0; jogoMeteors.length = 0; jogoFires.length = 0;
    fugaFires.length = 0;
  },
  setRulesLocked: (arr) => {
    HY_DUEL.rules = HY_DUEL.rules || {};
    HY_DUEL.rules.locked = arr || [];
  },
  exitDuelToMenu: () => {
    HY_DUEL.on = false; HY_DUEL.rogue = false; HY_DUEL.over = false;
    HY_DUEL.mapLib = null; HY_DUEL.map = null;
    hyDuelOn = false; hyDuelSprK = 1;
    tbossClearPlats();
    backToMenu();
  }
};

// =============== 怀玉篇 · AI 队友（五条悟）===============
// 夏油杰线专属：同屏协助的第三方实体。设定四条 ——
//   ① 只会「苍」与「牵引·苍」；
//   ② 他自己是无敌的：打到他身上的弹体会被消掉（见 tickProjectiles），但他**不替玩家挡刀**，
//      夏油杰该掉血就掉血 —— 这是用户明确要的（「无下限在五条悟身上，不在夏油杰身上」）；
//   ③ 暴君血量跌破 70% 时离场：头顶冒字说完、再飞走（全程动画不停，见 startAllyExit）；
//   ④ 「无下限」只在他自己说台词时提到，身上不挂这个标签。
// 队友不参与胜负判定，也不占 A/B 的车轮战位。
//
// 走位不跟人：每隔一两秒挑一个新落脚点，走过去 / 跳一下 / 再换点，
// 看起来像在场上自己找输出位，而不是一根牵着玩家的绳子。
const ALLY_LEAVE_LINES = [
  ['夏油杰', '悟，你撑不住了 —— 血一直在往下淌。'],
  ['夏油杰', '带天内和黑井先走。剩下的，我来应付。'],
  // 「无下限」只在台词里出现这一次：那是他自己的术式，不该挂成他头上的一行状态字
  ['五条悟', '……抱歉。无下限也快撑不住了。别死啊，杰。'],
  ['夏油杰', '你当我是谁。']
];
const ALLY_LINE_T = 120;         // 每句在头顶停留的帧数（说完自动换下一句）

function startAllyLeave() {
  if (HY_DUEL.allyLeft || HY_DUEL.leaveTalk || HY_DUEL.allyOut) return;
  // i = -1 表示「还没开口」：下一帧立刻把第一句冒出来
  HY_DUEL.leaveTalk = { i: -1, t: 0 };
  doFlash('#8fc9ff', .16);
  sfx.blocked();
}
// 离场对白：不停世界、不压暗、不弹黑条 —— 直接在说话人头顶冒字。
// 关键：说完之前他照常走位 / 跳跃 / 放苍，一秒都不许冻住（冻住就是「很生硬」）。
function updateAllyLeave() {
  const L = HY_DUEL.leaveTalk;
  if (!L) return;
  L.t--;
  if (L.t > 0) return;
  L.i++;
  if (L.i >= ALLY_LEAVE_LINES.length) {
    HY_DUEL.leaveTalk = null;
    startAllyExit();                   // 说完不走「凭空消失」，改成起飞离场
    return;
  }
  const ln = ALLY_LEAVE_LINES[L.i];
  L.t = ALLY_LINE_T;
  // 停留 + 淡出必须短于一句话的周期，否则上一句还在淡、下一句就冒出来，两块底板叠成一坨
  // （ALLY_LINE_T 120 = 停留 94 + 淡出 22 + 4 帧空档）
  const holdT = ALLY_LINE_T - 26;
  // 谁说话谁头顶冒字；五条悟已经飞走了就只剩夏油杰自己在说
  if (ln[0] === '五条悟') { if (ALLY) speechAt(ALLY, ln[1], '#a8dcff', holdT); }
  else speechAt(A, ln[1], '#dcc4ff', holdT);
}
// 起飞离场：斜上方掠出去，大致沿镜头外侧飞出画面 —— 不原地 pop，也不定格。
// 用「离开镜头」而不是「离开场地」当结束条件：场地比画面宽得多（HY_DUEL.wide），
// 打飞到场地边缘要好几秒，中间早就掉到地平线以下了（试过，人会从地面穿下去）。
function startAllyExit() {
  const a = ALLY;
  HY_DUEL.allyOut = { t: 0 };
  if (!a) { finishAllyExit(); return; }
  // 朝「离镜头中心更近的那一侧」飞，保证几帧之内就出画
  const dir = a.x >= HY_DUEL.camX ? 1 : -1;
  a.onGround = false;
  a.vy = -7.0;
  a.vx = dir * 8.5;   // 约 1.1 秒出画：能看清是「飞出去」而不是一闪就没
  a.swing = 0;
  a.atkTimer = 99999;                  // 飞的时候别再放苍
  burst(a.x, a.y - 4, 20, '#bfe4ff', 4);
  fxRings.push({ x: a.x, y: a.y - a.h / 2, t: 0, dur: 24, r0: 10, r1: 92, color: '#8fc9ff', w: 3 });
  sfx.blink();
  announce('五条悟 · 撤离', '带着天内理子退向天元大人', '#8fc9ff', 120);
}
function finishAllyExit() {
  HY_DUEL.allyOut = null;
  HY_DUEL.allyLeft = true;
  ALLY = null;                         // 已经飞出画面，这时候摘掉不会有人看见
}
function allyTick() {
  updateAllyLeave();                   // 先推进头顶对白（他在说话时也照常打）
  const a = ALLY;
  if (!a || !HY_DUEL.on || HY_DUEL.allyLeft || a.hp <= 0) return;

  // ---- 离场飞行：只跑物理与动画，不再走位 / 出手 ----
  if (HY_DUEL.allyOut) {
    const o = HY_DUEL.allyOut; o.t++;
    a.vy += 0.10;                      // 很轻的重力：是一条掠出的弧线，不是掉下去
    a.x += a.vx; a.y += a.vy;
    a.y = Math.min(a.y, GROUND - 6);   // 兜底：绝不许钻到地平线以下
    a.facing = a.vx >= 0 ? 1 : -1;
    a.walkT += Math.abs(a.vx) * 0.0034;   // 腿一直在动，别僵成一根棍
    if (frame % 2 === 0) burst(a.x, a.y - a.h / 2, 1, '#8fc9ff', 2.5, 16);
    // 出画即摘：镜头跟着玩家，所以看的是「离镜头中心多远」，不是场边
    if (o.t > 90 || Math.abs(a.x - HY_DUEL.camX) > 566) finishAllyExit();
    return;
  }

  if (!B || B.hp <= 0) return;
  // 离场触发：暴君血量 ≤ 70%（按本局原始上限算）。只开口一次，之后照常打，不再每帧 return
  if (B.maxHpBase > 0 && B.hp / B.maxHpBase <= 0.7) startAllyLeave();

  const lo = 40, hi = duelRight(40);
  const foeX = clamp(B.x, lo, hi);
  const pX = A ? A.x : foeX;

  // ---- 挑落脚点：自己在场上找角度，不跟着玩家走 ----
  a.roamT = (a.roamT || 0) - 1;
  if (a.roamX === undefined || a.roamT <= 0) {
    const mid = (foeX + pX) / 2;
    const pick = rnd();
    let nx;
    if (pick < 0.34) nx = foeX + (foeX >= mid ? 1 : -1) * (110 + rnd() * 130);  // 绕到暴君另一侧
    else if (pick < 0.68) nx = mid + (rnd() - 0.5) * 190;                        // 中场游走
    else nx = pX + (foeX >= pX ? -1 : 1) * (120 + rnd() * 90);                   // 玩家外侧
    nx = clamp(nx, lo, hi);
    // 别和暴君 / 玩家叠在一起：贴太近就横向推开一档，三个人始终分得开
    if (Math.abs(nx - foeX) < 96) nx = clamp(foeX + (nx < foeX ? -96 : 96), lo, hi);
    if (Math.abs(nx - pX) < 64) nx = clamp(pX + (nx < pX ? -64 : 64), lo, hi);
    a.roamX = nx;
    a.roamT = 50 + Math.floor(rnd() * 70);       // 0.8~2 秒换一次点
    a.roamSpd = 2.4 + rnd() * 1.6;
  }

  // ---- 走过去（空中转向慢一档，落点差一点点就收力）----
  const dh = a.roamX - a.x;
  const spd = a.roamSpd || 3;
  a.vx = clamp(a.vx + Math.sign(dh) * (a.onGround ? 0.34 : 0.16), -spd, spd);
  if (Math.abs(dh) < 14) a.vx *= a.onGround ? 0.62 : 0.9;
  a.x = clamp(a.x + a.vx, 26, duelRight(26));

  // 别叠到人身上：横穿玩家或暴君时往外挤一档。只挪位置、不改落脚点，
  // 否则会被「目标点」和「挤开」两头拉扯，在原地抖
  const sepFrom = (other, min) => {
    if (!other) return;
    const d = a.x - other.x;
    if (Math.abs(d) >= min) return;
    const dir = d === 0 ? (a.x < duelRight(0) / 2 ? -1 : 1) : (d > 0 ? 1 : -1);
    a.x = clamp(a.x + dir * Math.min(1.8, (min - Math.abs(d)) * 0.22), 26, duelRight(26));
  };
  sepFrom(A, 56);
  sepFrom(B, 74);

  // ---- 跳跃：落地后倒计时，到点就窜一下（横向带一点推力，不是直上直下）----
  if (a.onGround) {
    a.hopT = (a.hopT === undefined ? 70 : a.hopT) - 1;
    if (a.hopT <= 0) {
      a.vy = -13.6; a.onGround = false; a.jumps = 1;
      a.vx = clamp(a.vx + (rnd() < 0.5 ? -1 : 1) * 1.5, -4.6, 4.6);
      a.hopT = 100 + Math.floor(rnd() * 120);
      burst(a.x, a.y + 2, 8, '#cfe6ff', 3);
    } else {
      a.vy = 0;
    }
  } else {
    a.vy += GRAV;
  }
  a.y += a.vy;
  if (a.y >= GROUND) { a.y = GROUND; a.vy = 0; a.onGround = true; a.jumps = 0; }

  // ---- 动画相位：这两行不写，rigPose 永远取第 0 帧（看起来像一块立牌）----
  if (a.onGround && Math.abs(a.vx) > 0.55) a.walkT += Math.abs(a.vx) * 0.0034;
  if (a.swing > 0) a.swing--;

  // ---- 朝向：跑起来朝运动方向，站住朝暴君 ----
  const dx = B.x - a.x;
  if (a.onGround && Math.abs(a.vx) > 1.1) a.facing = a.vx >= 0 ? 1 : -1;
  else if (Math.abs(dx) > 4) a.facing = dx >= 0 ? 1 : -1;

  // ---- 出手：以苍为主；场上已有苍时，偶尔把它转成「牵引·苍」----
  a.atkTimer--;
  if (a.atkTimer > 0) return;
  a.atkTimer = 150 + Math.floor(rnd() * 60);
  a.facing = dx >= 0 ? 1 : -1;         // 施法前一定转向暴君（苍是按 facing 飞的）
  a.swing = swingFrames(a.key);        // 出招动画：rigPose 靠这个切到攻击姿势
  a.vx *= 0.35;                        // 站定一下再放，别边滑边打
  const orbs = projectiles.filter(pj => pj.type === 'blue' && !pj.boost);
  if (orbs.length && rnd() < 0.35) {
    for (const pj of orbs) {
      if (pj.baseR === undefined) { pj.baseR = pj.r; pj.basePull = pj.pullR; }
      pj.boost = true; pj.r = pj.baseR * HY_PULL_SCALE; pj.t = 0;
      pj.life = HY_PULL_LIFE; pj.vx = 0; pj.endX = pj.x;
      fxRings.push({ x: pj.x, y: pj.y, t: 0, dur: 26, r0: 10, r1: pj.r * 1.6, color: '#7ecbff', w: 5 });
    }
    floater(a.x, a.y - a.h - 34, '牵引 · 苍', '#9fd8ff', 15);
  } else {
    const px = clamp(a.x + a.facing * 70, 60, duelRight(60)), py = a.y - a.h / 2;
    const endX = clamp(px + a.facing * BLUE_DRIFT_RANGE, 30, duelRight(30));
    projectiles.push({ type: 'blue', x: px, y: py, vx: a.facing * BLUE_DRIFT_SPD, vy: 0, r: 16, t: 0, life: 240, pullR: 140, blastR: 175, endX: endX });
    floater(a.x, a.y - a.h - 34, '苍', '#7ecbff', 15);
    burst(px, py, 12, '#7ecbff', 4);
  }
  sfx.blue();
}
// 队友本体绘制（世界层，跟随相机平移）。
// 离场对白已经改成头顶冒字（speechAt），这里不再有黑条 / 压暗那一套。

function tickDuelCamera() {
  // 镜头缓慢跟住玩家（死亡后跟对手），避免瞬移时背景跟着一顿一顿
  const halfW = W / 2, wide = HY_DUEL.wide || W;
  const rawT = (A && A.hp > 0) ? A.x : ((B && B.hp > 0) ? B.x : wide / 2);
  // 镜头只在世界范围内平移：人物可以走到画面外，镜头再跟过去（不是被屏幕边缘夹住）
  const camTarget = clamp(rawT, halfW, Math.max(halfW, wide - halfW));
  HY_DUEL.camX += (camTarget - HY_DUEL.camX) * 0.18;
}
