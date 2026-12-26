/* =====================================================================
   =====================  乱斗模式 3v3（Brawl）  ========================
   规格书：乱斗模式_开发规格书_v1.md

   · 故事模式零改动：所有新逻辑都挂在 brawl() / CAST 守卫之后。
   · A = 玩家侧战士，B = AI 侧战士；故事模式下 A/B 就是原来的 gojo / sukuna。
   · 出招时用 CAST 把 gojo / sukuna 临时指向「出招方 / 承受方」，
     于是 7 名角色的全部技能实现、演出、判定都能被 AI 侧原样复用。
   ===================================================================== */

// ---------- §4.1 模式专属血量表（只作用于 mode === 'brawl'）----------
const BRAWL_HP = {
  gojo: 1050, yuji: 1250, higuruma: 1150, kashimo: 900,
  toji: 1400, hakari: 1150, yuta: 1150,
  jogo: 1100,
  mahito: 1100,                        // 真人：和漏瑚同档，靠虚血 / 改造人撑场面
  ryomen: 1350,                       // 两面宿傩：体型与血量都在常规角色之上
};

// ---------- 血量倍率 / 时长档（编成界面选，双方同参）----------
// hpMul 只乘生命上限，不动伤害、技能、AI：×10 就是「同样的招、打十倍的血」。
// secs = 0 代表「不限时」——不是 0 秒，是整局都不读表，只能靠 KO 分胜负。
const BW_HP_MULS = [1, 2, 3, 5, 10];
const BW_SECS_OPTS = [60, 120, 0];
function bwHpMulOf(v) { const n = v | 0; return BW_HP_MULS.indexOf(n) >= 0 ? n : 1; }
function bwSecsOf(v) { const n = v | 0; return BW_SECS_OPTS.indexOf(n) >= 0 ? n : 60; }
// 计时相关公式（如琥珀时长）按「等效 60 秒」取参，别把 0 当真时长算
function brawlRoundSecs() { return BRAWL.secs > 0 ? BRAWL.secs : 60; }
function brawlNoTimer() { return !HY_DUEL.on && BRAWL.secs <= 0; }

// ---------- §4.4 模式开关常量 ----------
let BRAWL_RULES = {
  drawThresholdPct: 0.5,          // 平局判定阈值（HP%）
  sdSecs: 30,                     // 延长战时长
  sdDmgMult: [1.5, 2, 3],         // 延长战伤害倍率（封顶 3）
  sdStartHpPct: 30,               // 延长战起始血量百分比
  aiBlockRBelowSecs: 20,          // AI 在此剩余时间内不得放 R
  gojoLimitlessStart: 10,         // 乱斗模式无下限格数
  gojoLimitlessRegenFrames: 360,  // 回复周期 6 秒（原 300）
  kashimoAmberSecs: (rs) => Math.min(20, rs - 10),
  kashimoCollapseSecs: 5,         // 力竭持续
  kashimoCollapseDmgTaken: 2,   // 力竭期间受伤倍率
};
// 进场倒计时：3 秒（3-2-1）。这段时间局时不走、双方都出不了招，
// 让两边都看清对手、把手指放回技能键上，再一起开打。
const BW_INTRO_FRAMES = 180;

// ---------- §5.2 AI 四档参数（只改行为，不改数值）----------
const AI_PROFILES = {
  megumi: { label: '简单', react: 45, interval: 80, slots: ['atk', 'q'], dodge: 0.00, domain: false, combo: 1, predict: 0, taps: 4 },
  miwa:   { label: '普通', react: 28, interval: 55, slots: ['atk', 'q', 'e'], dodge: 0.15, domain: 'counter', combo: 2, predict: 0, taps: 6 },
  uraume: { label: '困难', react: 15, interval: 38, slots: ['atk', 'q', 'e', 'f'], dodge: 0.35, domain: 'active', combo: 3, predict: 0, taps: 8 },
  yorozu: { label: '疯狂', react: 7, interval: 26, slots: ['atk', 'q', 'e', 'f', 'r'], dodge: 0.70, domain: 'rush', combo: 4, predict: 9, taps: 11 },
};
const BW_ROLE = ['VAN', 'MID', 'ACE'];   // 先锋 / 中坚 / 大将：界面统一走三字母缩写（和 terminal 那套一致）
// 各角色的「理想交战距离」（AI 走位用，纯行为参数）
const BW_RANGE = { gojo: 210, yuji: 105, higuruma: 200, kashimo: 175, toji: 95, hakari: 110, yuta: 145, jogo: 210, ryomen: 125, megumi: 165, geto: 150 };
// —— 乱斗普攻的判定与贴身欲望 ——
// 普攻的判定圆心在「身前 34px」（见各角色 *J 里 slashes.push 的 x + facing*34）。
// 原来半径 42 → 实际只有脚下一段极窄的区间能命中（约 d < 76），
// 而 AI 出手门槛却写 110，于是 76~110 之间挥拳必空 —— 这就是「人机普攻打不到人」。
const BW_ATK_ADV = 34;          // 判定圆心的前移量（与各角色普攻一致）
const BW_ATK_W = 56;            // 乱斗模式水平判定半径（故事模式仍是 42）
const BW_ATK_DY = 84;           // 乱斗模式垂直判定半径（故事模式 ATK_DY = 76）
// 普攻垂直判定半径（故事模式）。原来 55，跳 5 帧（≈60px）就打空 ——
// 判定是 |敌人中心 y - sl.y| < ry，而 sl.y 是出手那一刻的身体中心，
// 起跳一段就把差值顶到 55 以上。76 能吃到 6 帧以内的短跳（≈73px），满跳（≈122px）仍然打空。
const ATK_DY = 76;
const BW_ATK_REACH = BW_ATK_ADV + BW_ATK_W - 8;   // ≈82：能打中人的最大距离（留 8px 余量，避免边缘空挥）
const BW_ATK_NEAR = 70;         // 普攻就绪时 AI 想贴到的距离（比射程再近一点，确保命中）

// ---------- §11 乱斗状态对象 ----------
let BRAWL = {
  myTeam: ['gojo', 'yuji', 'toji'],
  foeTeam: ['kashimo', 'hakari', 'yuta'],
  aiKey: 'miwa', secs: 60, carryOver: true,   // 残血继承默认开启（规格书 B1 已改为默认）
  hpMul: 1,                              // 血量倍率：×1 / ×2 / ×3 / ×5 / ×10（双方同乘）
  pickSecs: 60,                         // 玩家选的时长：剧情对战会把 secs 临时改成 9999，这份不被覆盖
  round: 0, myIdx: 0, foeIdx: 0,
  scoreMy: 0, scoreFoe: 0,
  matchWinner: null,   // 'A' / 'B'：全灭制下谁先被打空谁输（不再按 3 分判定）
  timerFrames: 0, timerMax: 0, overtime: 0,
  phase: 'idle',      // idle | intro | fight | roundEnd | matchEnd
  introT: 0, endT: 0,
  history: [],
  carry: null,
  // 「整个 3v3 只一次」类被动的使用标记，按阵营记：秤·强运 / 鹿紫云·术式解放 / 宿傩·诅咒之王。
  // 跨小局保留（带伤留场、换人上场都要记住），只有开新的一场 / 重开一场才清空。
  // 结构：{ A: { hakari:1, kashimo:1, ryomen:1 }, B: { ... } }
  onceUsed: { A: {}, B: {} },
  // 随机编成：myRnd/foeRnd = 这一队整队随机；hidden 才是真实阵容（入场前不显示）
  myRnd: false, foeRnd: false,
  myHidden: null, foeHidden: null,
  myKeep: null, foeKeep: null,
  reveal: { A: {}, B: {} },   // 已经登过场的顺位（随机队没登场的一律显示 ?）
};

// ---------- 死灭洄游 · 战场地图（新宿 + 怀玉剧情 2 张 + 随机地图）----------
// 独立于 BRAWL，纯视觉背景，不碰物理边界、碰撞平台与战斗随机数；
// 怀玉地图 1440×810 固定取正中 960×540（camX = 240, oy = 470 - 740 = -270），与新宿同尺寸同地面线。
const BRAWL_STAGES = [
  { id: 'shinjuku', name: '新宿夜景', short: '新宿夜景', tag: 'SHINJUKU · NIGHT',
    desc: '霓虹雨夜与破碎高楼 · 死灭洄游经典战场' },
  { id: 'kyoto-3',  name: '京都结界 · 咒符回廊', short: '咒符回廊', tag: 'KYOTO · CORRIDOR',
    desc: '怀玉篇 · 朱红鸟居与垂符木廊中段平地' },
  { id: 'bousei-2', name: '盘星教 · 光柱广场', short: '光柱广场', tag: 'BOUSEI · PLAZA',
    desc: '怀玉篇 · 光柱穿云而下的石柱广场中段' },
];
const BRAWL_STAGE_IDS = BRAWL_STAGES.map(s => s.id);
const BRAWL_STAGE_CACHE = {};
let BRAWL_STAGE = { pick: 'shinjuku', active: 'shinjuku' };
try {
  const savedStage = localStorage.getItem('xxjz.brawl.stage');
  if (savedStage === 'random' || BRAWL_STAGE_IDS.indexOf(savedStage) >= 0) BRAWL_STAGE.pick = savedStage;
} catch (e) {}

function brawlNormStage(id, concreteOnly) {
  if (!concreteOnly && id === 'random') return 'random';
  return BRAWL_STAGE_IDS.indexOf(id) >= 0 ? id : 'shinjuku';
}
function brawlStageMeta(id) {
  if (id === 'random') {
    return { id: 'random', name: '随机地图', short: '随机地图', tag: 'RANDOM · STAGE',
      desc: '每次开战随机抽取一张战场地图（联机双方同步）' };
  }
  return BRAWL_STAGES.find(s => s.id === id) || BRAWL_STAGES[0];
}
function brawlResolveStage(pick) {
  const p = brawlNormStage(pick, false);
  if (p !== 'random') return p;
  let idx = 0;
  try {
    idx = crypto.getRandomValues(new Uint32Array(1))[0] % BRAWL_STAGE_IDS.length;
  } catch (e) {
    idx = Math.floor(Math.random() * BRAWL_STAGE_IDS.length);
  }
  return BRAWL_STAGE_IDS[idx] || 'shinjuku';
}
function brawlHyMapObj(id) {
  if (BRAWL_STAGE_CACHE[id]) return BRAWL_STAGE_CACHE[id];
  const HM = window.HuaiyuMaps;
  if (!HM || !Array.isArray(HM.MAPS)) return null;
  const raw = HM.MAPS.find(m => m.id === id);
  if (!raw) return null;
  // 去掉平台，保持死灭洄游纯平地一致规则；复用同一引用保证静态层离屏缓存命中
  const clean = Object.assign({}, raw, { platforms: [] });
  BRAWL_STAGE_CACHE[id] = clean;
  return clean;
}
function brawlAnyKey() {
  // 联机：两个人的动作都算。报幕加速会改 BRAWL.introT，而 introT 是确定性状态 ——
  // 只看本机键盘的话，一端跳过报幕、另一端没跳，第一帧起就分岔了。
  if (NETG.on) {
    for (const k in NETG.inA) if (NETG.inA[k]) return true;
    for (const k in NETG.inB) if (NETG.inB[k]) return true;
    return false;
  }
  for (const k in keys) if (keys[k]) return true;
  return false;
}
// 无量空处从展开起封锁行动，前 30 帧只允许用可对抗的领域反制。
function brawlVoidDomain(f) {
  if (!f || !brawl() || miwaDomainActive(f)) return null;
  return domains.find(d => d.type === 'void' && d.voidTarget === f && !d.collapsing && d.t <= d.dur) || null;
}
function brawlVoidLocked(f) { return !!brawlVoidDomain(f); }
function brawlVoidCounterAllowed(f, slot, domain) {
  if (!domain || !f || slot !== 'r' || clash || f.cds.r > 0 || domain.owner !== foeOfF(f)) return false;
  if (f.key === 'toji') return !f.tb;
  const cfg = DOMAIN_CLASH[f.key];
  return !domain.clashSettled && domain.t >= YUTA_DOM_IN && domain.t < YUTA_DOM_IN + DOMAIN_GRACE
    && !!cfg && !cfg.noClash && !(f.key === 'yuta' && f.trueDomain > 0);
}
function brawlDisabled(f) {
  if (uraumeFallFrozen(f) || yukiGarudaRestrained(f)) return true;
  if (naoyaRushCaught(f)) return true;
  if (brawlVoidLocked(f) || (f && f.collapse > 0)) return true;
  if (!f) return true;
  // 虎杖领域 · 音游判定期间：双方都被拽到两侧钉死，走不了、跳不了、出不了招
  // （位置由 yrTick 每帧写死，这里锁的是操作与 AI 决策）
  // 收束那 100 帧里施术者仍在后摇、对手已经松绑，所以按人判断。
  if (yrLocked(f)) return true;
  // 乱斗：冲击波 / 纯爱大炮 / 极之番释放期间，炮手被自己的光束定身 ——
  // 走 / 跳 / 瞬移 / 技能全部锁死（移动与无敌由光束 tick 每帧续，这里锁的是操作与 AI 决策）
  if (brawl() && (beamOf(f, 'amber') || beamOf(f, 'purity') || beamOf(f, 'geto'))) return true;
  // 开炮后撤期：免控 —— 已被控住也要立刻挣脱，去把距离拉满（免控状态本身由 brawlTickVictim 每帧清空）
  if (brawlPrepWard(f)) return false;
  // domainStun：无量空处「停滞」—— 故事模式里宿傩靠 sukunaAI 的 return 定住，
  // 乱斗没有那条分支，所以必须在这里算进锁定，否则「停滞」只剩一个 ×1.3 受伤加成。
  return (f.bind > 0) || (f.paralyze > 0) || (f.kotodamaLock > 0)
    || (f.stun > 0) || (f.beamLock > 0) || (f.domainStun > 0) || (f.ryoHeld > 0)
    || (f.redPin > 0);   // 赫「斥力压制」：专属控制，但不是定身（不影响领域斩击）
}
// 某一侧是否被锁住操作（局间报幕 / 束缚 / 定身 / 麻痹 / 硬直）
// 双人时两边各按各的：1P 被「苍」吸住不该连带 2P 也动不了。
function brawlSideLocked(f) {
  if (!brawl()) return false;
  if (BRAWL.phase !== 'fight') return true;
  if (!f || f.hp <= 0) return true;
  return brawlDisabled(f);
}
function brawlPlayerLocked() { return brawlSideLocked(A); }
// 血量百分比一律按「本局原始上限」算（残血继承会压低 maxHp，但判定用的 % 不能跟着变）
function brawlMaxOf(f) { return Math.max(1, (f && (f.maxHpBase || f.maxHp)) || 1); }
// 局时是否已经被冻结（Time Up 之后任何伤害都不得再结算）
function brawlLocked() {
  if (BRAWL.phase !== 'fight') return true;
  if (brawlNoTimer()) return false;        // 不限时：没有「时间到」，别把 0 帧当成已锁伤
  return BRAWL.timerFrames <= 0;
}
// 延长战伤害倍率
function brawlSdMult() {
  if (BRAWL.overtime <= 0) return 1;
  const i = Math.min(3, BRAWL.overtime) - 1;
  return BRAWL_RULES.sdDmgMult[i];
}
// 伤害记账：A 挨打算「受创」，B 挨打算「输出」；故事模式完全走原逻辑
function brawlAcct(g, amt) {
  if (!brawl()) { BATTLE.taken += amt; return; }
  if(window.ActivityProgress&&g===(netViewA()?B:A))ActivityProgress.hit(amt);
  if (g === A) BATTLE.taken += amt; else BATTLE.dealt += amt;
}
// 某一侧是否有领域正在持续（领域对抗的判定依据）
function brawlDomainUp(f) {
  if (!f) return false;
  if (f.key === 'yuta' && f.trueDomain > 0) return true;
  // 正在碎裂的结界不算「还立着」（与 ryoShrineUp 同一口径）——
  // 否则对面能对着一座已经碎掉的厨子发起领域对抗
  for (const d of domains) if (d.owner === f && d.type !== 'clash' && !d.collapsing) return true;
  return false;
}
// 不参与领域对抗的结界（按 domains[].type 记）：伏黑惠的嵌合暗翳庭。
// brawlDomainUp 仍要把它算成「有结界」（AI / 冷却逻辑要用），
// 但判断「能不能被后手接战」时走这个版本。
const NO_CLASH_DOMAIN = { megumi: 1 };
function brawlClashableUp(f) {
  if (!f) return false;
  if (f.key === 'yuta' && f.trueDomain > 0) return true;
  for (const d of domains) {
    if (d.owner !== f || d.type === 'clash' || d.collapsing) continue;
    if (NO_CLASH_DOMAIN[d.type]) continue;
    return true;
  }
  return false;
}
// ---------- 天逆鉾 · 刺穿对面正在展开的结界（乱斗）----------
// 故事模式那条走 clashDomain（只认宿傩的「伏魔御厨子」），乱斗里结界分属两个阵营，
// 归属只看 domains[].owner —— 只拆「对面」的，绝不碰自己的。
// 结算口径与「领域对抗败者」一致：结界碎、术式封绝、短暂硬直、R 归零重算。
const DOMAIN_LABEL = {
  yuki:'忉利天坠',
  void: '无量空处', yuji: '无名领域', court: '诛伏赐死',
  pachinko: '坐杀博徒', yuta: '真赝相爱', shrine: '伏魔御厨子',
  jogo: '盖棺铁围山', mahito: '自闭圆顿裹', megumi: '嵌合暗翳庭',
  ripper: '简易领域',
};
function brawlSpearBreak(opts) {
  const silent = !!(opts && opts.silent);   // 静默：不播这条专属音效，由调用方自己给报幕
  const me = gojo, foe = foeOfF(me);
  if (!foe) return false;
  let broke = null;
  let domainBroke = false;   // 是否真的拆掉了 domains[] 里的领域（决定要不要连带封术式 / 重算 R）
  for (let i = domains.length - 1; i >= 0; i--) {
    const d = domains[i];
    if (!d || d.type === 'clash' || d.owner !== foe) continue;
    if (!broke) broke = d.type;
    domainBroke = true;
    if (d.type === 'shrine') {
      // 神龛走碎裂动画，不要瞬间抽走（与领域对抗胜利时同一套表现）
      d.collapsing = true; d.collapseT = 0;
    } else {
      domains.splice(i, 1);
    }
    // 与结界绑定的演出对象一并收掉 —— 否则审判 / 摇奖会在结界没了之后继续跑
    if (d.type === 'pachinko') { slot = null; slotIntro = null; slotPending = null; foe.rolling = 0; }
    if (d.type === 'court') { court = null; foe.bind = 0; }
    if (d.type === 'yuta') { foe.trueDomain = 0; yutaClearDomain(); }
    if (d.type === 'yuji') {
      foe.field = 0; foe.fieldIntro = 0;
      if (YR.owner === foe) yrStop();
    }
  }
  // 裂口女的「简易领域」不是 domains[] 里的结界对象，而是挂在咒灵身上（gtUnits 里的 ripper）——
  // 天逆鉾照样能刺穿它：罩子当场崩碎，裂口女本人跟着一起消失（按「离场」结算 → 12 秒冷却）。
  let ripperX = 0;
  for (let i = gtUnits.length - 1; i >= 0; i--) {
    const u = gtUnits[i];
    if (!u || u.dead || u.kind !== 'ripper' || u.owner !== foe) continue;
    ripperX = u.x;
    gtDomeCollapseFx(u);     // 青色罩壁碎裂的表现（与 6 秒自崩时同一套）
    gtRecallUnit(u);         // 直接离场：咒灵消失、召唤键进入冷却
    if (!broke) broke = 'ripper';
  }
  if (!broke) return false;
  // 结界里还在飞的必中斩 / 自动「解」/ 残余弹幕：一起抹掉，别让它们在结界碎了之后继续结算
  for (let i = slashes.length - 1; i >= 0; i--) {
    const sl = slashes[i];
    if (!sl || !sl.cast || sl.cast.caster !== foe) continue;
    if (sl.type === 'ryoCut' || sl.type === 'shrineSlash') slashes.splice(i, 1);
  }
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    if (p && p.type === 'dismantle' && p.cast && p.cast.caster === foe) projectiles.splice(i, 1);
  }
  // 拆掉真正的领域才连带封印术式 / 硬直 / R 重算；只是刺碎裂口女的简易领域就只拆罩，不额外罚人
  if (domainBroke) {
    if (foe.key === 'ryomen') foe.ryoShrineAcc = 0;
    foe.domainActive = 0;
    foe.jutsuSealed = Math.max(foe.jutsuSealed || 0, 300);   // 术式强制解除 5 秒
    foe.domainStun = Math.max(foe.domainStun || 0, 60);
    foe.stun = Math.max(foe.stun || 0, 90);
    foe.cds.r = foe.cdMax.r;
  }
  // 表现：白光 + 玻璃碎片 + 冲击环（只碎简易领域时，把地面那圈罩子也点亮）
  const cx = (!domainBroke && ripperX) ? ripperX : ((me && foe) ? (me.x + foe.x) / 2 : W / 2);
  const cy = GROUND - 150;
  slowmo = 0.5;
  doFlash('#ffffff', .55); doShake(18);
  sfx.shatter();
  for (let i = 0; i < 34; i++) {
    const a = rand(-Math.PI, 0), sp = rand(2, 9);
    particles.push({
      x: cx + rand(-90, 90), y: cy + rand(-70, 70),
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.6, t: 0, life: rand(30, 60),
      color: rnd() < 0.5 ? '#ffffff' : '#c8d8e8', size: rand(2, 5),
    });
  }
  fxRings.push({ x: cx, y: cy, t: 0, dur: 26, r0: 10, r1: 220, color: '#ffffff', w: 6 });
  fxRings.push({ x: cx, y: cy, t: 0, dur: 34, r0: 4, r1: 140, color: '#e8e8e8', w: 3 });
  if (!silent) {
    if (broke === 'ripper') {
      announce('天逆鉾 · 简易领域破碎',
        '裂口女的「' + DOMAIN_LABEL.ripper + '」，解除 —— 连人带罩，一同消散。', '#a9ded4', 230);
    } else {
      announce('天逆鉾 · 结界刺穿',
        '「' + (DOMAIN_LABEL[broke] || '结界') + '」，解除 —— 术式与反转术式，一并封死。', '#e8e8e8', 230);
    }
  }
  return true;
}
// 乱斗：B 侧受击入口（代替 damageSukuna 的全部宿傩剧情机制）
function brawlStrike(t, amount, type, extraTrue, opts) {
  if (!t || t.hp <= 0) return;
  // 暴君隐身：人不在场上，任何来源的伤害（刀光 / 弹道 / 持续伤害 / 延迟效果）一律作废。
  // 挡在锁血与赌运累积之前 —— 连「命中次数」都不该记。
  if (type !== 'ryomen_space' && type !== 'miwa_counter' && tbossGhost(t)) return 0;
  if (brawlLocked()) return;
  // C11：伏黑甚尔「天与咒缚」—— 对方的领域「必中」对他是可闪避的
  // （暴君甚尔不吃这条被动）
  const ty = String(type || '');
  const domainish = (ty === 'domain' || ty === 'void_dot' || ty.indexOf('_domain') >= 0);
  if (domainish && t.key === 'toji' && !t.tb && rnd() < 0.15) {
    floater(t.x, t.y - t.h - 16, '天与咒缚 · 闪过必中', '#e8e8e8', 15);
    sfx.blocked();
    return;
  }
  // 秤「赌运」：每次命中对手都累积（故事模式写在 damageSukuna 里，这里对称补上）
  hakariAddLuck();
  let dmg = type === 'uraume_frostbite' ? amount : Math.round((amount || 0) * brawlSdMult()) + (extraTrue || 0);
  if (dmg <= 0) dmg = 1;
  const hpBefore = t.hp;
  const dealt = playerHit(t, dmg, ty || 'hit', opts);   // 返回实际掉血：被无敌 / 庇护挡下时为 0
  // 训练场 · 暴君甚尔：打在他身上的伤害进右上角统计（与木桩训练同一本账）
  if (HY_DUEL.on && HY_DUEL.train && t === B && dealt > 0) trainHit(dealt);
  // 暴君甚尔：50% / 10% 的「偷袭」阈值锁血 —— 伤害再高也压不过那条线，
  // 必须先放完这一次偷袭，血量才会继续往下走。
  if (t.tb) {
    tbossHpGuard(t);
    if (t.hp !== hpBefore) return Math.max(0, hpBefore - t.hp);
  }
  return dealt;
}
// C2：幻兽琥珀倒计时结束 → 力竭（不再自焚致死）
function brawlAmberExhaust(f) {
  if (!f) return;
  f.amber = 0;
  f.amberPendingDeath = false;
  f.amberHealAcc = 0;
  f.vx = 0;
  f.collapse = Math.max(f.collapse || 0, BRAWL_RULES.kashimoCollapseSecs * 60);
  f.cds.r = f.cdMax.r;
  doFlash('#c07aff', .7); doShake(18); slowmo = 0.4;
  burst(f.x, f.y - 40, 60, '#c8a0ff', 9, 70);
  fxRings.push({ x: f.x, y: f.y - f.h / 2, t: 0, dur: 30, r0: 8, r1: 190, color: '#c8a0ff', w: 7 });
  floater(f.x, f.y - f.h - 30, '力 竭', '#d0b0ff', 24);
  announce('术式解放 · 力竭',
    '咒力风暴退去 —— ' + BRAWL_RULES.kashimoCollapseSecs + ' 秒无法行动或回复，受到的伤害翻倍。', '#d0b0ff', 200);
  sfx.lose();
}
// 某名战士被 KO → 见下方 brawlOnKo（Part D，局流程区）
// =============== 出招：套上阵营上下文 + 给新生成的实体打标 ===============
// 阵营车道：AI 侧的「角色专属特效数组」走独立一份，免得和玩家侧互相污染
// （kashiTrails / yutaWords 这些数组是被故事模式的玩家区块逐帧推进的，AI 侧另开一条）
let BW_LANE = { trails: [], ghosts: [], links: [], blasts: [], words: [], orb: [], halo: [], press: [] };
let _bwLaneA = null, _bwLaneOn = true;
function bwLaneCapture() {
  _bwLaneA = {
    trails: kashiTrails, ghosts: kashiGhosts, links: kashiLinks, blasts: kashiBlasts,
    words: yutaWords, orb: yutaOrbFx, halo: yutaHalo, press: yutaPress,
  };
}
function bwLaneBind(mine) {
  if (!_bwLaneA) bwLaneCapture();
  _bwLaneOn = !!mine;
  const L = mine ? _bwLaneA : BW_LANE;
  kashiTrails = L.trails; kashiGhosts = L.ghosts; kashiLinks = L.links; kashiBlasts = L.blasts;
  yutaWords = L.words; yutaOrbFx = L.orb; yutaHalo = L.halo; yutaPress = L.press;
}
function bwLaneReset() {
  for (const k in BW_LANE) BW_LANE[k] = [];
  bwLaneCapture();
  bwLaneBind(true);
}
function withFoeLane(fn) {
  bwLaneBind(false);
  try { return fn(); } finally { bwLaneBind(true); }
}
function brawlFxSnapshot() {
  if (!brawl()) return null;
  return {
    p: projectiles.length, s: slashes.length, pa: particles.length,
    d: domains.length, pe: pending.length, pi: pillars.length, f: fxRings.length,
  };
}
function brawlStampFx(snap, cast) {
  if (!snap || !cast) return;
  const tag = (arr, n) => {
    for (let i = n; i < arr.length; i++) { const o = arr[i]; if (o && !o.cast) o.cast = cast; }
  };
  tag(projectiles, snap.p); tag(slashes, snap.s); tag(particles, snap.pa);
  tag(domains, snap.d); tag(pending, snap.pe); tag(pillars, snap.pi); tag(fxRings, snap.f);
  for (let i = snap.d; i < domains.length; i++) {
    if (domains[i] && !domains[i].owner) domains[i].owner = cast.caster;
  }
  if (slot && !slot.cast) slot.cast = cast;
  if (slotIntro && !slotIntro.cast) slotIntro.cast = cast;
  if (court && !court.cast) court.cast = cast;
  if (clash && !clash.cast) clash.cast = cast;
  for (const bb of BEAMS) if (!bb.cast) bb.cast = cast;   // 刚放出来的那道光束
  if (yutaWave && !yutaWave.cast) yutaWave.cast = cast;
}
// 「术式封绝」是否正在生效 —— 术式（Q/E/F/R）全封，普攻与瞬移不受影响。
// 与「没收术式」的区别：封绝只封术式，反转术式照旧（要停回复由 rctBlock 负责），
// 所以天逆鉾同时挂 jutsuSealed + rctBlock，虎杖领域只挂封绝。
// 甚尔是天与咒缚 · 零咒力，身上没有任何术式可封，咒具（天逆鉾 / 咒具全装）照用。
function jutsuSealedNow(f) {
  if (!f || !((f.jutsuSealed || 0) > 0)) return false;
  return f.key !== 'toji';
}
// 出招总入口：双方都走这里，内部一律调用与玩家完全相同的 _useSkillRaw
function castSkill(f, slot) {
  if(f && f.chosoBeam && slot!=='blink') return false;
  if (yukiWhipBlocksSkill(f, slot)) return false;
  if (uraumeFallFrozen(f)) return false;
  if (miwaActionLocked(f, slot)) return false;
  if (naoyaRushCaught(f)) return false;
  if (!f || f.hp <= 0 || f.collapse > 0) return false;
  if (brawl() && BRAWL.phase !== 'fight') return false;
  if (brawl() && f.skillSeal > 0 && slot !== 'atk' && slot !== 'blink') {
    floater(f.x, f.y - f.h - 30, '术式 · 没收中', '#8a8aff', 14);
    return false;
  }
  const voidDomain = brawlVoidDomain(f);
  if (voidDomain) {
    if (!brawlVoidCounterAllowed(f, slot, voidDomain)) return false;
    if (f.key === 'toji') {
      const cast = { caster: f, target: voidDomain.owner };
      const snap = brawlFxSnapshot();
      withCast(cast, tojiR);
      brawlStampFx(snap, cast);
      return true;
    }
    if (f.skillSeal > 0 || jutsuSealedNow(f)) return false;
    return brawlStartClash(f);
  }
  // 虎杖领域锁住普通出招，反制领域与天逆鉾走各自的 R 技能规则。
  if (brawl() && yrLocked(f) && !yrCounterAllowed(f, slot)) return false;
  // 乱斗：「术式封绝」—— 术式被切断（普攻与瞬移不受影响，反转术式另由 rctBlock 管）
  if (brawl() && jutsuSealedNow(f) && slot !== 'atk' && slot !== 'blink') {
    floater(f.x, f.y - f.h - 30, '术式 · 封绝中', '#e0d0ff', 14);
    return false;
  }
  // 怀玉篇剧情规则：问号槽（这个时期的五条悟还不会）与「赫」的 50% 释放失败（失败照样进冷却）
  if (HY_DUEL.on && f === A) {
    const R = HY_DUEL.rules || {};
    if (R.locked && R.locked.indexOf(slot) >= 0) {
      floater(f.x, f.y - f.h - 30, '未 领 悟', '#c9d4e8', 17);
      return false;
    }
  }
  const foe = foeOfF(f);
  const cast = { caster: f, target: foe };
  // C12：后手方在对方领域已展开时释放 R → 领域对抗（无领域角色 / noClash 领域不触发）
  if (slot === 'r' && brawl() && !(f.key === 'yuta' && f.trueDomain > 0) &&
      !(f.key === 'yuki' && yukiDomain(f)) && DOMAIN_CLASH[f.key] && !DOMAIN_CLASH[f.key].noClash
      && foe && brawlClashableUp(foe) && !clash && f.cds.r <= 0) {
    return brawlStartClash(f);
  }
  const snap = brawlFxSnapshot();
  const run = () => withCast(cast, () => _useSkillRaw(slot));
  if (f !== A) withFoeLane(run); else run();
  brawlStampFx(snap, cast);
  return true;
}

// =============== 战士构造（双方同构）===============
function makeBrawlFighter(k, side) {
  const f = makePlayer(k);
  k = f.key;
  if (k === 'naoya' && !HY_DUEL.on) {
    f.cdMax.e = 330;
    f.cdMax.blink = 90;
  }
  if (k === 'kashimo') {
    f.cdMax.atk = 27;
    f.cdMax.q = 210;
  }
  const hpMul = HY_DUEL.on || (typeof NETG!=='undefined' && (NETG.room || NETG.on)) ? 1 : bwHpMulOf(BRAWL.hpMul);
  f.hp = f.maxHp = Math.round((BRAWL_HP[k] || CHARS[k].hp) * hpMul);
  f.maxHpBase = f.maxHp;      // 血量百分比的基准（残血继承会把 maxHp 压低，但 % 仍按本局原始上限算）
  f.maxCut = 0;               // 被真人缝掉的上限（血条灰段），每局重置
  f.side = side;
  // 玩家型实体补齐「宿傩形状」的通用状态字段 —— 技能实现里会读写这些键
  const extra = {
    stun: 0, domainStun: 0,
    blown: 0, blownDir: 1, blownTargetX: 0,
    attacking: 0, telegraph: 0, aiTimer: 26, aiLag: 0,
    kamutoke: false, jutsuSealed: 0, paralyze: 0, slowT: 0, bind: 0, kotodamaLock: 0,
    rctBlock: 0, chargeMark: 0, bleed: 0, daze: 0, crime: 0, atkDown: 0, dismantleSealed: 0,
    skillSeal: 0,     // 乱斗：「没收术式」刑 —— 技能与反转术式被封的倒计时（普攻 / 瞬移不受影响）
    bleedT: 0, bleedTicks: 0, beamLock: 0,
    domainCd: 0, domainActive: 0, healPool: 0, healed: true, mahoSummoned: true,
    hitCounts: {}, phase: 1, dmgMult: 1, atkMult: 1,
  };
  for (const kk in extra) if (f[kk] === undefined) f[kk] = extra[kk];
  f.x = side === 'A' ? 208 : W - 208;
  f.y = GROUND;
  f.facing = side === 'A' ? 1 : -1;
  // C3：五条悟无下限在乱斗里改为 8 格
  if (k === 'gojo') {
    f.limitless = BRAWL_RULES.gojoLimitlessStart;
    f.limitlessMax = BRAWL_RULES.gojoLimitlessStart;
    f.limitlessT = 0;
  }
  // C10：虎杖黑闪概率每局从 20% 起步（makePlayer 已经是 0.20，这里显式重置）
  if (k === 'yuji') f.bfChance = 0.20;
  // C5：秤的强运「整个 3v3 只一次」—— 这里只清每局该清的赌运/加成，
  // 「已用过」由 BRAWL.onceUsed 在 brawlResetWorld 里按阵营恢复（带伤留场不重置）
  if (k === 'hakari') { f.jackBonus = 0; f.luck = 0; }
  // C8：乙骨开局自带一层庇护
  if (k === 'yuta') { f.shieldReady = true; f.shieldCd = 0; f.yutaStore = []; f.yutaTimer = YUTA_MIMIC_PERIOD; }
  // 真人：乱斗开局即满格储备（之后每 3 秒自动补一格，不再从天上掉落人类，见 mahitoHumanTick）
  if (k === 'mahito') { f.mahitoStock = MAHITO.stockMax; f.mahitoSpawnT = MAHITO.humanEvery; }
  return f;
}
// =============== AI 侧战士：每帧通用 tick ===============
// 「被控状态」的计时器：故事模式里这些字段只写给宿傩（在他自己的计时区块里递减），
// 但乱斗模式下 A 侧同样会被对方的技能挂上它们 ——
// 只给不给减 = 玩家被束缚 / 定身 / 麻痹 / 硬直一次就永久不能动。
// 所以两方都走这一份递减（blinkInvuln / hurtT / charging / cds 等由各自的本体区块处理，不在这里）。
function brawlTickVictim(f) {
  if (!f) return;
  // 开炮后撤期（AI）：免控。控制一挂上就在这一帧被抹掉，并给一次视觉反馈
  if (brawlPrepWard(f)) {
    if (f.bind || f.paralyze || f.kotodamaLock || f.stun || f.beamLock || f.domainStun || f.slowT) {
      floater(f.x, f.y - f.h - 74, '免 控', '#bfe8ff', 16);
      fxRings.push({ x: f.x, y: f.y - f.h * 0.55, t: 0, dur: 14, r0: 8, r1: 58, color: '#bfe8ff', w: 3 });
      sfx.clashTap();
    }
    brawlPrepClearControl(f);
  }
  // 两面宿傩「诅咒之王」：免死后的 1 秒同样免控（双方都适用）
  if (f.key === 'ryomen' && f.ryoWardT > 0) ryoClearControl(f);
  if (f.paralyze > 0) f.paralyze--;
  if (f.bind > 0) f.bind--;
  if (f.kotodamaLock > 0) f.kotodamaLock--;
  if (f.beamLock > 0) f.beamLock--;
  if (f.stun > 0) f.stun--;
  if (f.redPin > 0) f.redPin--;
  if (f.domainStun > 0) f.domainStun--;
  if (f.rctBlock > 0) f.rctBlock--;
  if (f.skillSeal > 0) f.skillSeal--;
  if (f.jutsuSealed > 0) f.jutsuSealed--;   // 术式封绝：A / B 两侧同速递减（原先只写在 B 侧，A 侧会永不过期）
  if (f.pullHold > 0) f.pullHold--;   // 被「苍」吸住的标记：由引力每帧续期，这里只负责让它自然过期
  if (f.atkDown > 0) f.atkDown--;
  if (f.dismantleSealed > 0) f.dismantleSealed--;
  if (f.bleed > 0) f.bleed--;
  if (f.daze > 0) f.daze--;
  // slowT 由 physics() 自己递减（穿雷电流每帧续期），这里不能重复扣
}
// 「赫」推飞的纯位移：时停 / 领域演出期间其余逻辑全停，但斥力是纯物理推力，
// 被推的那位必须照常滑出去，否则停表窗口里命中会「推不动」（与故事模式宿傩 / 魔虚罗的放行规则一致）
function brawlRedGlide(u) {
  if (!u || !(u.blown > 0)) return;
  u.blown--;
  u.x = clamp(u.x + u.blownDir * RED_PUSH_SPD, 30, duelRight(30));
  const atWall = u.x <= 31 || u.x >= duelRight(31);
  const atRange = u.blownTargetX !== undefined &&
    ((u.blownDir > 0 && u.x >= u.blownTargetX) || (u.blownDir < 0 && u.x <= u.blownTargetX));
  if (atWall || atRange) {
    u.blown = 0; u.blownTargetX = 0;
    u.redPin = redPinTail(u, atWall);
  }
}
function brawlFoeTick() {
  const f = B, foe = A;
  if (!f || !foe) return;
  if (HY_DUEL.on && HY_DUEL.rogue && (f.rogueHidden || f.hp <= 0)) return;
  const castB = { caster: f, target: foe };
  const fw = timeFrozen() || domainOpeningNow();
  withCast(castB, () => {
    if (!fw) {
      if (f.blinkInvuln > 0) f.blinkInvuln--;
      if (f.dodgeInvuln > 0) f.dodgeInvuln--;
      if (f.chainInv > 0) f.chainInv--;
      if (f.fateInvuln > 0) f.fateInvuln--;
      if (f.amberWardT > 0) f.amberWardT--;
      if (f.hurtT > 0) f.hurtT--;
      if (f.ryoWardT > 0) f.ryoWardT--;
      if (f.ryoEHold > 0) f.ryoEHold--;
      if (f.ryoHeld > 0) f.ryoHeld--;
      if (f.field > 0) f.field--;
      if (f.spear > 0) f.spear--;
      if (f.blinkBuff > 0) f.blinkBuff--;
      if (f.bfCd > 0) f.bfCd--;
      if (f.fieldIntro > 0) f.fieldIntro--;
      if (f.execShow > 0) f.execShow--;
      if (f.execSword > 0) f.execSword--;
      if (f.eWind > 0) f.eWind--;
      if (f.qWind > 0) f.qWind--;
      stepMahoSwing(f);
      // 伏黑惠「潜影」：B 侧也要推进影子倒计时，否则 2P 沉进影子后永远浮不上来
      if (f.key === 'megumi' && f.mgShadow > 0) mgShadowTick(f);
      brawlTickVictim(f);
      // 冷却（真赝相爱之内：其余技能两倍速恢复；领域持续期间 R 不计冷却）
      // 进场倒计时期间整段冻住 —— 与 A 侧同一口径，读秒不该白送冷却。
      if (BRAWL.phase !== 'intro') {
        const domUp = brawlDomainUp(f);
        const cdStep = naoyaWardSlowsCooldown(f) ? .75 : (f.key === 'yuta' && f.trueDomain > 0) ? 2 : 1;
        for (const kk in f.cds) {
          if (f.cds[kk] <= 0) continue;
          if (kk === 'r' && domUp) continue;
          f.cds[kk] = Math.max(0, f.cds[kk] - cdStep * uraumeSlowRate(f));
        }
      }
      // 蓄力：到点自动放出（AI 不需要「松手」；2P 是真人，松手即放，与 1P 同一手感）
      const p2ChargeWalk = p2On() && f.key === 'ryomen' && f.chargeSkill === 'q';
      if (f.charging > 0 && !uraumeFallFrozen(f) && !naoyaFrozen(f) && !brawlVoidLocked(f)) {
        if (!clashActive() && !slotActive()) f.charging = Math.max(0, f.charging - uraumeSlowRate(f));
        // 两面宿傩「解」：蓄力时长决定斩几道 —— AI 也照这套算，不然它傻站着蓄 3 秒只斩一刀
        if (f.key === 'ryomen' && f.chargeSkill === 'q' && !clashActive() && !slotActive()) {
          f.ryoQT = (f.ryoQT || 0) + 1;
          if (p2ChargeWalk && !downP2('q')) f.charging = 0;   // 2P 松手 → 立刻放出
        }
        if (!p2ChargeWalk) f.vx *= 0.6;
        if (f.charging === 0 && f.hp > 0) {
          // 蓄力技真正放出的这一下也要带上阵营标记，否则弹体回到我方阵营去结算
          const snap2 = brawlFxSnapshot();
          fireCharged();
          brawlStampFx(snap2, castB);
        }
      }
      // C3：无下限回复周期
      if (f.key === 'gojo' && f.hp > 0) {
        if (f.limitless < f.limitlessMax) {
          if (++f.limitlessT >= BRAWL_RULES.gojoLimitlessRegenFrames) { f.limitlessT = 0; f.limitless++; gojoClearBurn(f); }
        } else f.limitlessT = 0;
      }
      // C2：鹿紫云 幻兽琥珀倒计时 → 力竭
      if (f.key === 'kashimo') {
        if (f.amber > 0) {
          f.amber--;
          f.amberHealAcc = (f.amberHealAcc || 0) + 1;
          if (f.amberHealAcc >= BRAWL_AMBER_HEAL_FRAME) {
            f.amberHealAcc -= BRAWL_AMBER_HEAL_FRAME;
            if (f.hp > 0 && f.hp < f.maxHp) f.hp = Math.min(f.maxHp, f.hp + AMBER_HEAL_AMT);
          }
          if (f.amber === 0) {
            const beamMine = !!beamOf(f, 'amber');
            if (beamMine || (f.charging > 0 && f.chargeSkill === 'r')) f.amberPendingDeath = true;
            else brawlAmberExhaust(f);
          }
        } else if (f.collapse > 0) f.collapse--;
      }
      // 秤：小奖的无敌免控 + 大奖
      if (f.key === 'hakari') {
        hakariWardTick(f);
        if (f.jackpot > 0) {
          f.jackpot--;
          f.healAcc = (f.healAcc || 0) + JP_HEAL_TOTAL / JP_DUR;
          if (f.healAcc >= 1) {
            const h = Math.floor(f.healAcc); f.healAcc -= h;
            f.hp = Math.min(f.maxHp, f.hp + h);
          }
          if (frame % 10 === 0) burst(f.x + rand(-24, 24), f.y - rand(0, 60), 2, '#5aff9a', 3, 24);
        }
      }
      // 乙骨：术式模仿 / 庇护重塑 / 真赝相爱
      if (f.key === 'yuta') {
        withFoeLane(() => yutaMimicTick());
        // 里香：AI 侧也有一份独立的状态机（虚影 / 挡伤 / 开炮），与玩家侧同速推进
        rikaAnimB.phantomAlpha = rikaPhantomOpacity(f);
        rikaAnimB.update(1 / 60);
        if (!f.shieldReady && f.shieldCd > 0) {
          f.shieldCd--;
          if (f.shieldCd === 0 && f.hp > 0) {
            f.shieldReady = true;
            floater(f.x, f.y - f.h - 30, '里香的庇护 · 已补充', '#a8d8ff', 16);
            fxRings.push({ x: f.x, y: f.y - f.h / 2, t: 0, dur: 20, r0: 6, r1: 78, color: '#a8d8ff', w: 4 });
          }
        }
        if (f.trueDomain > 0) {
          f.trueDomain--;
          if (f.trueDomain === 0) yutaClearDomain();
        }
      }
      // 常规回复（与故事模式同一套数值；力竭期间停止；「没收术式」刑期间反转术式被封）
      if (f.hp > 0 && f.hp < f.maxHp && f.collapse <= 0 && f.rctBlock <= 0) {
        if (f.key === 'gojo' && frame % 30 === 0) f.hp = Math.min(f.maxHp, f.hp + 3);
        if (f.key === 'yuta' && frame % 30 === 0) f.hp = Math.min(f.maxHp, f.hp + 1);
        if (f.key === 'higuruma' && frame % 12 === 0) f.hp = Math.min(f.maxHp, f.hp + 1);
        if (f.key === 'ryomen' && frame % 30 === 0) f.hp = Math.min(f.maxHp, f.hp + 1);   // 反转术式 2/秒（捌自带吸血，被动回复调低）
      }
      // 乙骨「袈裟斩」的流血：A 身上的流血由 B 这一侧推进
      yutaBleedTick(foe);
      // 冲刺型技能（虎杖冲拳 / 秤突进拳 / 甚尔释魂刀 / 日车处刑 / 乙骨突刺）
      if (!brawlVoidLocked(f)) brawlFoeDash();
      // BOSS 甚尔：钩锁 / 天逆鉾 / 隐身 / 投掷物的状态机（在 AI 决策之前推进）
      if (f.tb) tbossTick(f, foe);
      // AI 决策
      // 天逆鉾抢招：对面在「摇奖 / 开庭」这类演出期间 AI 整体停手（连 aiTimer 都不走），
      // 但甚尔手里的特级咒具正是用来刺穿结界的 —— 单独给一条抢招分支，
      // 否则敌方甚尔永远破不掉我方的坐杀博徒 / 诛伏赐死。
      // 用 frame 取模做节流（aiTimer 在这两段演出里不会递减，靠它当门禁会永久卡住）。
      // BOSS 版除外：他的 R 是「束缚后的天逆鉾」，由 tbossTick 的连段独占，不许抢。
      if (!f.tb && !p2On() && BRAWL.phase === 'fight' && f.key === 'toji' && !clashActive() &&
          (slotActive() || courtLocked()) && frame % 30 === 0 && f.cds.r <= 0 &&
          !(f.spear > 0) && brawlAllowR() && brawlDomainUp(foe) && rnd() < 0.5) {
        castSkill(f, 'r');
      }
      if (BRAWL.phase === 'fight' && !clashActive() && !slotActive() && !courtLocked()) {
        if (f.tb) tbossAI(f, foe);
        else if (p2On()) brawlP2Brain(f, foe);
        else fighterAI(f, foe, AI_PROFILES[BRAWL.aiKey]);
      }
      // 位移
      if (f.blown > 0) {
        f.blown--;
        f.vx = f.blownDir * RED_PUSH_SPD;
        f.y = Math.min(f.y, GROUND);
        f.x = clamp(f.x + f.vx, 30, duelRight(30));
        if (frame % 3 === 0) particles.push({
          x: f.x - f.blownDir * 12, y: GROUND - 2,
          vx: -f.blownDir * rand(0.5, 2), vy: -rand(0.4, 1.8), t: 0, life: 26,
          color: '#c9a08a', size: rand(2, 5)
        });
        const atWall = f.x <= 31 || f.x >= duelRight(31);
        const atRange = f.blownTargetX !== undefined &&
          ((f.blownDir > 0 && f.x >= f.blownTargetX) || (f.blownDir < 0 && f.x <= f.blownTargetX));
        if (atWall || atRange) {
          f.blown = 0; f.blownTargetX = 0;
          f.redPin = redPinTail(f, atWall);
          burst(f.x, f.y - f.h / 2, atWall ? 26 : 14, '#ff8a6a', 8, 40);
          doShake(atWall ? 12 : 6); sfx.red();
          floater(f.x, f.y - f.h - 16, atWall ? '撞墙！' : '排斥殆尽', '#ff8a6a', 18);
        }
      } else {
        // 减速不再在这里乘 vx —— physics() 已经按 slowT / hySlow / 领域把位移缩过一次，
        // 这里再乘一次就成了 1/4（A 侧只走 physics，B 侧原先慢一倍，双方手感不对称）。
        physics(f);
        if (f.onGround) f.jumps = 0;
        // 伏黑惠「骑鵺」：A 侧在玩家区块每帧都在试着抓鵺，B 侧原先漏了这一步
        // 只有 2P 真人时才抓 —— AI 不会按跳跃键拉升，抓上去只会挂在鸟下面
        if (p2On() && f.key === 'megumi') mgNueTryGrab(f);
      }
      // 被控期间清掉「走位残留」，但不要连击退冲量一起清：
      // 击退总是伴随 stun，而这里的物理推进（physics）在本行之前就已经结算过了，
      // 所以把 stun 一起清掉 = AI 侧只吃到 1 帧位移。实测：日车 E 的击飞
      // 玩家侧推 171px、AI 侧只有 24px；去掉 stun 排除项后两侧一致。
      if (brawlDisabled(f) && !(f.stun > 0) && !(f.redPin > 0)) f.vx = 0;
      if (!naoyaFrozen(f)) f.facing = f.naoyaRush ? f.naoyaRush.dir : miwaFacing(f, foe);
      // 对称补全：A 侧被「赫」推飞（故事模式里这段只写给宿傩）
      if (foe && foe.hp > 0 && foe.blown > 0) {
        foe.blown--;
        foe.x = clamp(foe.x + foe.blownDir * RED_PUSH_SPD, 30, duelRight(30));
        const aw = foe.x <= 31 || foe.x >= duelRight(31);
        const ar = foe.blownTargetX !== undefined &&
          ((foe.blownDir > 0 && foe.x >= foe.blownTargetX) || (foe.blownDir < 0 && foe.x <= foe.blownTargetX));
        if (aw || ar) {
          foe.blown = 0; foe.blownTargetX = 0;
          foe.redPin = redPinTail(foe, aw);
          burst(foe.x, foe.y - foe.h / 2, aw ? 26 : 14, '#ff8a6a', 8, 40);
          doShake(aw ? 12 : 6); sfx.red();
          floater(foe.x, foe.y - foe.h - 16, aw ? '撞墙！' : '排斥殆尽', '#ff8a6a', 18);
        }
      }
    } else {
      f.vx *= 0.7;
      brawlRedGlide(f);
      brawlRedGlide(foe);
    }
  });
  brawlFoeFxTick();
}

// AI 侧的冲刺推进（与故事模式玩家区块同一套距离 / 命中判定）
function brawlFoeDash() {
  const f = B, s = A;
  if (!f || !s) return;
  if (timeFrozen() || slotActive()) return;
  if (beamOf(f, 'amber') || beamOf(f, 'purity') || beamOf(f, 'geto')) return;   // 炮身在场上：位移技不推进（炮口不跟着人跑）
  const dk = dashKit();
  if (!uraumeFallFrozen(f) && dk && f.dash > 0) {
    f.dash--;
    if (f.key === 'todo' && f.dash === 0) todoRecoveryInvuln(f);
    f.x = clamp(f.x + f.dashDir * (dk.step || 15), 30, duelRight(30));
    f.vx = 0;
    f.blinkInvuln = Math.max(f.blinkInvuln, 2);
    const gy = f.y - f.h / 2;
    const kmult = dk.mult ? dk.mult(f) : 1;
    const kn = dk.knock || { vx: 26, vy: -13, stun: 46 };
    if (!f.dashHitS && s.hp > 0 && Math.abs(s.x - f.x) < 58 && Math.abs((s.y - s.h / 2) - gy) < 74) {
      f.dashHitS = true;
      if (f.key !== 'todo') f.dash = 0;
      const dealt = skillDamage(dk.dmg, dk.type, { mult: kmult });
      const linked = todoRushContact(f, s, dealt);
      if (!linked) { s.vx = f.dashDir * kn.vx; s.vy = kn.vy; }
      s.stun = Math.max(s.stun, kn.stun);
      if (dk.slash) slashes.push({ type: dk.slash, x: s.x, y: s.y - s.h / 2, dir: f.dashDir, t: 0, dur: 14 });
      dashImpactFx(s.x, s.y - s.h / 2, f.dashDir, dk);
      if (!linked) floater(s.x, s.y - s.h - 24, '击 飞', '#ffffff', 20);
    }
  }
  if (!uraumeFallFrozen(f) && f.key === 'higuruma' && f.dash > 0) {
    f.dash--;
    f.x = clamp(f.x + f.dashDir * EXEC_DASH_SPD, 30, duelRight(30));
    f.vx = 0;
    f.blinkInvuln = Math.max(f.blinkInvuln, 2);
    const gyv = f.y - f.h / 2;
    if (!f.dashHitS && s.hp > 0 && Math.abs(s.x - f.x) < 62 && Math.abs((s.y - s.h / 2) - gyv) < 78) {
      f.dashHitS = true;
      damageSukuna(brawl() ? BRAWL_EXEC_DMG : 1000, 'higu_f', 0, true);
      execStabFx(s.x, s.y - s.h / 2, f.dashDir);
      s.vx = f.dashDir * 18; s.vy = -8;
      floater(s.x, s.y - s.h - 30, (brawl() ? BRAWL_EXEC_DMG : 1000) + '　真实伤害', '#ffe9a8', 22);
    }
  }
  if (!uraumeFallFrozen(f) && f.key === 'yuta' && f.dash > 0) {
    f.dash--;
    const step = (f.yutaDashKind === 'q') ? YUTA_Q_STEP : YUTA_E_STEP;
    f.x = clamp(f.x + f.dashDir * step, 30, duelRight(30));
    f.vx = 0;
    f.blinkInvuln = Math.max(f.blinkInvuln, 2);
    const gyq = f.y - f.h / 2;
    if (!f.dashHitS && s.hp > 0 && Math.abs(s.x - f.x) < 64 && Math.abs((s.y - s.h / 2) - gyq) < 78) {
      f.dashHitS = true;
      if (f.yutaDashKind === 'q') yutaQHit(s, false);
      else { yutaEHit(s, false); f.dash = 0; }
    }
  }
  if (f.dash === 0) f.yutaDashKind = null;
}

// AI 侧角色专属特效的推进（鹿紫云残留电流 / 其余只做计时回收）
function brawlFoeFxTick() {
  const f = B;
  if (!f) return;
  withFoeLane(() => {
    withCast({ caster: f, target: A }, () => {
      for (let i = kashiTrails.length - 1; i >= 0; i--) {
        const tr = kashiTrails[i];
        tr.t++;
        if (tr.t <= tr.dur) {
          if (tr.t % TRAIL_TICK === 0) kashiTrailDamage(tr);
          if (tr.t % 60 === 0) kashiTrailCharge(tr);
        }
        if (tr.t > tr.dur) kashiTrails.splice(i, 1);
      }
      const age = (arr) => {
        for (let i = arr.length - 1; i >= 0; i--) {
          const o = arr[i]; o.t++;
          if (o.t > o.dur || (o.e && o.e.hp <= 0)) arr.splice(i, 1);
        }
      };
      age(kashiLinks); age(kashiBlasts); age(kashiGhosts);
      age(yutaWords); age(yutaOrbFx); age(yutaHalo); age(yutaPress);
    });
  });
}
// =============== §5 通用 AI（可操控任意角色，四档难度）===============
// 只改行为参数，绝不动数值：所有招式都走 castSkill → _useSkillRaw → SKILL[key][slot]
// =============== 2P（本地双人）的每帧输入 ===============
// 只做「人该做的事」：走位。出招 / 跳跃由 keydown 直接派发（与 1P 同一条路，见 p2KeyAction），
// 所以这里刻意不抄 fighterAI 的任何决策 —— 一个真人不需要 AI 帮他选招。
// 冷却 / 资源 / 蓄力倒计时仍然全在 brawlFoeTick 里推进，这里一个字都不碰。
function brawlP2Brain(f, foe) {
  if (!f || !foe) return;
  if (f.hp <= 0) { f.vx *= 0.6; return; }
  // 炮身在场上：炮手站定（与 1P 同一条规则）
  if (beamOf(f, 'amber') || beamOf(f, 'purity') || beamOf(f, 'geto')) { f.vx = 0; return; }
  // 被控：清掉走位残留，但保留击退冲量（stun / redPin 期间不动手，与 A 侧的取舍一致）
  if (brawlDisabled(f)) { if (!(f.stun > 0) && !(f.redPin > 0)) f.vx = 0; return; }
  // 蓄力：宿傩「解」可以边走边蓄，其余角色站定
  const chargeWalk = f.key === 'ryomen' && f.chargeSkill === 'q' && f.charging > 0;
  if (f.charging > 0 && !chargeWalk) { f.vx *= 0.6; return; }
  if (slotActive() || courtLocked() || clashActive() || domainOpeningNow()) return;
  if (f.ryoHeld > 0) return;                        // 被「捌」擒住：抬在半空，动不了
  let sp = CHARS[f.key].speed*(f.chosoSurge>0?1.3:1);
  if (f.chosoBeam) { f.vx = 0; return; }
  if (f.key === 'kashimo' && f.amber > 0) sp *= 1.5;   // 幻兽琥珀
  if (f.collapse > 0) sp *= 0.6;                       // 肉体崩溃
  if (f.mgShadow > 0) sp *= 1.8;                       // 伏黑惠「潜影」
  // 被「苍」吸住：不能直接改写速度，只能用 PULL_RESIST 的力量往外挣（与 1P 逐字同构）
  const rk = (f.pullHold > 0) ? PULL_RESIST : 0;
  if (downP2('left')) { if (rk) f.vx -= sp * rk; else f.vx = -sp; }
  if (downP2('right')) { if (rk) f.vx += sp * rk; else f.vx = sp; }
}
// 2P 的一次「按键动作」（keydown 里派发，非长按重复）
function p2KeyAction(act) {
  if (!p2On() || !B || B.hp <= 0 || naoyaRushCaught(B) || naoyaRushLocked(B)) return;
  if (BRAWL.phase !== 'fight') return;
  // 虎杖领域 · 音游判定：2P 是施术者时，瞬移键就是他的拍子
  if (clashActive()) { if (act === 'blink') brawlClashTap('B'); return; }
  if (brawlVoidLocked(B)) { useSkill(act, B); return; }
  if (yrCounterAllowed(B, act)) { useSkill(act, B); return; }
  if (yrActive()) { if (act === 'blink') yrJudgeFor('B'); return; }
  // 天逆鉾例外：特级咒具不认任何控制（与 1P 同一条规则）
  const spearFree = act === 'r' && B.key === 'toji';
  if (!spearFree && brawlSideLocked(B)) return;
  if (B.ryoHeld > 0) return;
  if (act === 'jump') { tryJump(B); return; }
  if (act === 'blink' || act === 'q' || act === 'e' || act === 'f' || act === 'r' || act === 'atk') {
    useSkill(act, B);
  }
}
function fighterAI(f, foe, p) {
  if (naoyaRushCaught(f) || naoyaRushLocked(f)) return;
  if (!p) p = AI_PROFILES.miwa;
  if (!brawl() || BRAWL.phase !== 'fight') return;
  if (!f || !foe || f.hp <= 0 || foe.hp <= 0) return;
  if (f.charging > 0) return;                 // 蓄力中不打断
  // 炮身在场上：炮手站定。物理层已经锁住 vx，这里把 AI 决策也一起停掉 ——
  // 否则 fighterAI 会在光束还没熄的时候重新走位（纯爱大炮 5 秒里一路小跑）。
  if (beamOf(f, 'amber') || beamOf(f, 'purity') || beamOf(f, 'geto')) { f.vx = 0; return; }
  const voidDomain = brawlVoidDomain(f);
  if (voidDomain) {
    if (brawlVoidCounterAllowed(f, 'r', voidDomain) && brawlCanDomain(f, foe, p)) castSkill(f, 'r');
    return;
  }
  if (brawlDisabled(f)) return;               // 硬直 / 束缚 / 麻痹 / 定身：不动
  if (f.aiTimer === undefined) f.aiTimer = Math.round(p.interval * 0.5);
  if (f.aiLag === undefined) f.aiLag = 0;
  if (f.dodgeCd === undefined) f.dodgeCd = 0;
  const d = Math.abs(f.x - foe.x);
  f.aiTimer--;
  if (f.aiLag > 0) f.aiLag--;
  if (f.dodgeCd > 0) f.dodgeCd--;
  const foeHeld = brawlDisabled(foe) || (foe.kotodamaLock > 0) || (foe.bind > 0) || (foe.paralyze > 0);

  // —— 收尾一击：优先级最高，压过闪避与常规决策 ——
  // 琥珀只剩 1 秒的鹿紫云、领域快闭的乙骨，必须在还能操作的第一帧把终结技按出去
  if (brawlFinisher(f, foe)) { f.aiTimer = Math.max(f.aiTimer, 10); return; }

  // —— 闪避：看得越远、反应越快，难度越高越会躲 ——
  // look 由 react 推导（行为参数），p.dodge 直接决定「躲不躲」
  const look = 10 + Math.max(0, 45 - (p.react || 45)) * 0.62 + (p.predict || 0) * 0.5;
  const incoming = brawlDangerNear(f, look);
  const swAt = brawlSpaceWarnAt(f);          // 被空间斩预警带罩住：只能瞬移拉开
  const foeWind = (foe.charging > 0) || (foe.swing > (foe.key === 'yuta' ? RIG_SWING_YUTA : RIG_SWING) - 4) || (foe.dash > 0);
  // 开炮准备期不闪避：瞬移会把刚拉开的炮位又打乱，这段时间专心后撤
  // （琥珀形态本就抗打，宁可吃一下也要把对波的距离让出来）
  if (!brawlBeamPrep(f) && f.dodgeCd <= 0 && f.aiLag <= 0 && !foeHeld && (incoming > 0 || (foeWind && d < 240))) {
    f.dodgeCd = (p.predict > 0) ? 12 : 20;
    const want = incoming > 0 ? p.dodge : p.dodge * 0.6;
    if (rnd() < want) {
      let away = (f.x <= foe.x) ? -1 : 1;
      // 被空间斩斜带罩住：沿法线朝带外挪才是最短路径（顺着斩带走等于原地不动）
      if (swAt) {
        const nx = -Math.sin(swAt.ang), ny = Math.cos(swAt.ang);
        const sgn2 = ((f.x - swAt.cx) * nx + ((f.y - f.h / 2) - swAt.cy) * ny) >= 0 ? 1 : -1;
        if (nx * sgn2 !== 0) away = (nx * sgn2) > 0 ? 1 : -1;
      }
      // 地面弹幕：起跳越过；贴身起手 / 冲锋：瞬移拉开
      if (incoming > 0 && !swAt && f.onGround && f.jumps < CHARS[f.key].jumps && rnd() < 0.55) {
        brawlJump(f);
        f.aiTimer = Math.max(f.aiTimer, 8);
        return;
      }
      if (f.cds.blink <= 0) {
        brawlDodgeBlink(f, away);
        f.aiLag = Math.round(p.react * 0.4);
        f.aiTimer = Math.max(f.aiTimer, 10);
        return;
      }
      if (f.onGround && f.jumps < CHARS[f.key].jumps) {
        brawlJump(f);
        f.aiTimer = Math.max(f.aiTimer, 8);
        return;
      }
    }
  }
  // —— 领域 / 术式解放 ——
  if (f.aiTimer <= 0 && brawlCanDomain(f, foe, p)) {
    castSkill(f, 'r');
    f.aiTimer = Math.round(p.interval * 1.4);
    return;
  }
  // —— 走位 ——
  brawlApproach(f, foe, d, p);
  // 开炮准备期：专心后撤，不出招 —— 位移技（穿雷 / 瞬移）会把刚拉开的炮位
  // 又冲回对手脸上，等于白退。
  if (brawlBeamPrep(f)) return;
  if (f.aiTimer > 0) return;
  // —— 出招（combo 决定一个决策窗口内最多串几个动作）——
  const maxAct = Math.max(1, p.combo | 0);
  let acted = false;
  for (let i = 0; i < maxAct; i++) {
    const slot = brawlPickSlot(f, foe, d, p);
    if (!slot) break;
    if (!castSkill(f, slot)) break;
    acted = true;
    if (slot === 'f' || slot === 'r') break;
    if (rnd() > 0.5) break;
  }
  // 对手被控住却没打出去（距离不够）→ 立刻缩短决策窗口压上去
  if (!acted && foeHeld && d > 90) f.aiTimer = 4;
  else if (foeHeld) f.aiTimer = Math.min(Math.round(p.interval * 0.6), 12);
  else f.aiTimer = Math.max(6, Math.round(p.interval * rand(0.85, 1.15)));
}
function brawlAllowR() { return brawlNoTimer() || BRAWL.timerFrames / 60 >= BRAWL_RULES.aiBlockRBelowSecs; }
function brawlCanDomain(f, foe, p) {
  if (!brawlAllowR()) return false;                      // 剩余 < 20 秒：禁止放 R
  if (jutsuSealedNow(f)) return false;                   // 术式封绝：结界立不起来
  if (f.cds.r > 0) return false;
  if (f.key === 'naoya') return naoyaRushInRange(f, foe) && naoyaRushTargetable(foe);
  const isDomain = !!DOMAIN_CLASH[f.key];
  const isAmber = (f.key === 'kashimo');
  const isSpear = (f.key === 'toji');
  if (!isDomain && !isAmber && !isSpear) return false;
  if (isAmber && f.amberUsed) return false;
  // 琥珀形态里再按 R 是「第二形态 · 冲击波」，时机与站位统一交给 brawlFinisher 处理
  // （否则常规 R 分支会在任意距离直接开炮，绕过「先拉开距离 / 先落地」的判定）
  if (isAmber && f.amber > 0) return false;
  // 乙骨领域已开时，R 变成「纯爱大炮」，同样交给 brawlFinisher（先拉开距离 / 先落地）
  if (f.key === 'yuta' && f.trueDomain > 0) return false;
  if (isSpear && f.spear > 0) return false;
  const foeDom = brawlDomainUp(foe);
  switch (p.domain) {
    case false: return false;
    case 'counter':
      if (isDomain) return !!foeDom;
      // 甚尔的天逆鉾：对面结界立着时优先去刺穿（这就是这把咒具存在的意义），
      // 场上没有结界才退回低概率的普通使用 —— 否则「反开」档位的 AI 永远想不起破领域。
      if (isSpear) return foeDom ? rnd() < 0.75 : rnd() < 0.22;
      // 没有领域的 R（鹿紫云·幻兽琥珀 / 甚尔·释魂刀）谈不上「反开」——
      // 原来这里一律返回 false，导致普通难度的鹿紫云整局都不会术式解放。
      // 给一个较低的主动概率：看得出他会用，但不至于一开局就交底。
      return rnd() < 0.22;
    case 'active': return !!foeDom || rnd() < 0.45;
    case 'rush': return true;
  }
  return false;
}
// —— 收尾一击：术式 / 领域的终结技（不是「可选技能」，是角色演出的收尾）——
// 这两招按「时机」强制释放，与难度档位无关：难度只调反应与出手频率，
// 不改变「该放的技能放不放」。受控（硬直 / 束缚 / 麻痹 / 定身 / 被炮顶着）时
// 由 fighterAI 开头的 brawlDisabled 拦掉，所以「能操作就一定会放」。
//   · 鹿紫云：幻兽琥珀倒计时 ≤1 秒 → 冲击波（蓄力 60 帧；放完才力竭 —— amberPendingDeath 已兜住）
//   · 乙骨　：真赝相爱剩 ≤2 秒 → 按 R 转纯爱大炮（蓄力 60 帧，炮身在领域收束后照常打完）
const BW_FIN_AMBER = 60;      // 琥珀剩余 1 秒
const BW_FIN_DOMAIN = 120;    // 领域剩余 2 秒（覆盖 1 秒蓄力，开炮时领域刚好开始收束）
// 开炮站位：贴脸对波看不清东西（火花挤在两个人中间），所以 AI 会先主动后撤，
// 把「两道炮口的中点」让到场地中央附近，再抬手。
const BW_BEAM_HUG_WALL = 56;  // 后撤终点：贴着远离对手那一侧的屏幕边缘（尽量拉到场地尽头）
const BW_BEAM_MIN_GAP = 330;  // 低于这个距离先不开炮，继续后撤
const BW_PREP_AMBER = 150;    // 琥珀剩 2.5 秒：进入「拉开距离」准备期
const BW_PREP_DOMAIN = 200;   // 领域剩约 3.3 秒：同上（纯爱炮蓄力长，留足后撤时间）
const BW_PREP_SPD = 2.2;      // 后撤期移速倍率（短暂爆发，只为把场地拉满）
// 是否处于「为开炮而拉开距离」的准备期（只影响走位，不改任何数值）
function brawlBeamPrep(f) {
  if (!f || f.hp <= 0 || f.charging > 0) return false;
  if (beamOf(f, 'amber') || beamOf(f, 'purity')) return false;      // 已经在放了
  if (f.key === 'kashimo') return f.amber > 0 && f.amber <= BW_PREP_AMBER;
  if (f.key === 'yuta') return f.trueDomain > 0 && f.trueDomain <= BW_PREP_DOMAIN && !f.yutaCannon && !yutaCannonMatchSpent(f);
  return false;
}
// 后撤免控：准备期里 AI 处于「不可阻挡的冲刺」，束缚 / 麻痹 / 定身 / 硬直 / 停滞 / 减速全部无效。
// 只给 AI 侧（f !== A）—— A 侧是玩家，白拿免疫不公平。
function brawlPrepWard(f) {
  if (!f || !brawl() || f === A) return false;
  return brawlBeamPrep(f);
}
// 清掉一切「不能动」的状态（免控期每帧调用，所以只会在挂上的那一帧被看见）
function brawlPrepClearControl(f) {
  f.bind = 0; f.paralyze = 0; f.kotodamaLock = 0;
  f.stun = 0; f.beamLock = 0; f.domainStun = 0; f.slowT = 0;
  f.redPin = 0;
}
function brawlFinisher(f, foe) {
  if (!f || !foe || f.hp <= 0 || foe.hp <= 0) return false;
  if (f.charging > 0) return false;                      // 正在蓄别的招：不打断
  if (clashActive() || slotActive() || courtLocked() || domainOpeningNow()) return false;
  if (f.key === 'kashimo' && f.amber > 0 && f.amber <= BW_FIN_AMBER) {
    const mine = !!beamOf(f, 'amber');
    if (mine) return false;                              // 已经在放
    if (f.cds.r > 0) return false;                       // 冷却没好（正常进不了这一支）
    if (!f.onGround) return false;                       // 先落地 —— 激光只在地面开
    // 距离还没拉开就再退两步；已经贴到场地尽头（退无可退）或琥珀只剩 16 帧，就不再等
    const atWall = f.x <= BW_BEAM_HUG_WALL + 12 || f.x >= W - BW_BEAM_HUG_WALL - 12;
    if (!atWall && Math.abs(f.x - foe.x) < BW_BEAM_MIN_GAP && f.amber > 16) return false;
    return castSkill(f, 'r');
  }
  if (f.key === 'yuta' && f.trueDomain > 0 && f.trueDomain <= BW_FIN_DOMAIN) {
    if (f.yutaCannon || yutaCannonMatchSpent(f)) return false;                      // 本场领域已经放过
    if (beamOf(f, 'purity')) return false;               // 正在放
    if (!f.onGround) return false;                       // 先落地
    return castSkill(f, 'r');
  }
  return false;
}
// C：不得连续两次用位移逃到屏幕边缘 / HP 很低也不许纯逃跑 —— 走位里只用「围绕理想距离」的漂移
function brawlApproach(f, foe, d, p) {
  // 减速（穿雷电流 / 牵引苍 / 领域）统一由 physics() 的位移缩放结算，这里只写「未被减速的走速」，
  // 否则同一次减速会被乘两遍（实测 600ms 位移 192 → 48，变成 1/4 而不是 1/2）。
  const sp = CHARS[f.key].speed*(f.chosoSurge>0?1.3:1);
  const dir = (foe.x >= f.x) ? 1 : -1;
  // 被「苍」吸住：与玩家同一套规则 —— 不能直接改写速度，只能用 PULL_RESIST 的力量往外挣
  if (f.pullHold > 0) { f.vx -= dir * sp * PULL_RESIST; return; }
  // 开炮准备：一路退到「远离对手那一侧的屏幕尽头」，把两道炮口的间距拉到最大值
  if (brawlBeamPrep(f)) {
    const wall = (dir > 0) ? BW_BEAM_HUG_WALL : W - BW_BEAM_HUG_WALL;
    const dx = wall - f.x;
    const arrived = (wall < W / 2) ? (f.x <= wall + 14) : (f.x >= wall - 14);
    const spd = sp * BW_PREP_SPD;                    // 后撤期短暂提速（免控见 brawlPrepWard）
    if (!arrived) {
      f.vx = Math.sign(dx) * spd;
      // 冲刺残影：脚下往后拖速度线，读起来是「爆发后撤」而不是滑行
      if (frame % 2 === 0) {
        particles.push({
          x: f.x - Math.sign(dx) * 16, y: GROUND - rand(8, 46),
          vx: -Math.sign(dx) * rand(0.8, 2.6), vy: rand(-1.4, 0.4),
          t: 0, life: rand(8, 16),
          color: (f.amber > 0) ? '#c8a0ff' : '#bfe8ff', size: rand(2, 5)
        });
      }
    } else {
      f.vx *= 0.72;                                  // 已经贴到墙：稳住站位，等开炮
    }
    f.facing = dir;                                   // 边退边盯着对手
    return;
  }
  // 对手被控住 → 压上去贴脸打；同时「所有招式都在 CD」时也主动靠近打普攻，别站着发呆
  const foeHeld = brawlDisabled(foe) || (foe.kotodamaLock > 0) || (foe.bind > 0) || (foe.paralyze > 0);
  const noSkill = (f.cds.q > 0) && (f.cds.e > 0) && (f.cds.f > 0);
  // 普攻就绪 → 主动贴到「一定能打中的距离」。原来这里盯着 BW_RANGE（五条 210 / 日车 200），
  // 人机一辈子停在中远距离甩技能，普攻判定永远够不着，看起来就是「不打人」。
  const atkReady = f.cds.atk <= 0;
  const near = foeHeld ? 62
    : (atkReady || noSkill ? BW_ATK_NEAR : Math.min(BW_RANGE[f.key] || 160, 165));
  const band = (atkReady || foeHeld) ? 8 : 45;         // 贴身期收紧死区，避免在射程边缘来回磨
  const nearWall = (dir < 0 && f.x < 80) || (dir > 0 && f.x > W - 80);
  if (d > near + band) {
    f.vx = dir * sp * (foeHeld ? 1.1 : 1);
  } else if (d < near - band - 16 && !nearWall) {
    f.vx = -dir * sp * 0.85;
  } else {
    const drift = Math.sin(frame * 0.045 + (f.aiTimer % 7)) * 0.20;
    f.vx = dir * sp * drift;
  }
  // 头顶有人：起跳追
  if (foe.y < f.y - 70 && f.jumps < CHARS[f.key].jumps && rnd() < 0.07) brawlJump(f);
  // 高难度会用跳跃接近 / 打断对方的节奏
  else if (p && p.predict > 0 && f.onGround && rnd() < 0.02 + p.dodge * 0.02) brawlJump(f);
}
// 敌方弹幕威胁评估：有几颗会在「可反应帧数」内打到自己
function brawlDangerNear(f, look) {
  if (!f) return 0;
  let n = 0;
  for (const p of projectiles) {
    if (!p) continue;
    if (p.cast && p.cast.caster === f) continue;
    const dx = f.x - p.x;
    const adx = Math.abs(dx);
    if (adx > 300) continue;
    if (Math.abs((f.y - f.h / 2) - p.y) > 78) continue;
    const vx = p.vx || 0;
    const towards = (dx > 0 && vx > 0) || (dx < 0 && vx < 0);
    if (!towards && !p.homing) continue;
    const eta = adx / Math.max(1, Math.abs(vx));
    if (eta <= look) n++;
  }
  // 乱斗「空间斩」的预警带：人还在斜带里就算危险（余量放宽，低难度也来得及按瞬移）
  for (const w of spaceWarns) {
    if (w.caster === f) continue;
    if (!ryoSpaceWarnHit(w, f)) continue;
    if ((w.dur - w.t) <= look + 12) n++;
  }
  return n;
}

// 有没有一条「空间斩」预警斜带正罩在这个人身上。
// 有 → 只能靠瞬移（或横向挪出带）：跳跃的抬升最多 ~140px，换算成垂直距离不够半宽 104，跳了也白跳。
function brawlSpaceWarnAt(f) {
  if (!f || !spaceWarns.length) return null;
  for (const w of spaceWarns) {
    if (w.caster === f) continue;
    if (ryoSpaceWarnHit(w, f)) return w;
  }
  return null;
}
// 朝「远离对手」的方向瞬移（AI 没有方向键，这里借 down() 的输入通道给它一个方向）
function brawlDodgeBlink(f, dir) {
  const k = (dir < 0) ? KEYMAP.left : KEYMAP.right;
  const was = keys[k];
  keys[k] = true;
  try { castSkill(f, 'blink'); } finally { keys[k] = was; }
}
function brawlJump(f) {
  if (f.chosoBeam) return;
  if (miwaActionLocked(f)) return;
  if (naoyaRushLocked(f) || naoyaRushCaught(f)) return;
  const maxJump = CHARS[f.key].jumps;
  if (f.jumps >= maxJump) return;
  f.vy = f.jumps === 0 ? -(CHARS[f.key].jumpSpeed || 14) : -12;
  f.jumps++;
  f.onGround = false;
}
// 夏油杰 AI：虹龙在场时不许碰 Q / E / F，让它长时间留在场上。
//   F 是开关（在场再按 = 收回）—— 原来 AI 看到 f 冷却为 0 就按，虹龙刚召出、
//   下一个决策窗口就被自己收回去了；
//   E 要 2 格 —— gtMakeRoom 腾格时会顶掉 3 格的虹龙，连 15 秒冷却一起还回来；
//   Q 在满格时根本放不出来，只留一句「咒灵玉已满」的白飘字，还白占一次决策窗口。
// 有龙在场时只给它留普攻 / 瞬移：虹龙自己会打，人压上去挥拳就行。
function brawlGetoKeepsDragon(f) {
  return !!f && f.key === 'geto' && !!gtOnField(f, 'dragon');
}
function brawlPickSlot(f, foe, d, p) {
  const near = BW_RANGE[f.key] || 160;
  const cands = [];
  // 术式封绝期间：术式槽（q/e/f/r）全部不可选，AI 只剩普攻 —— 否则它会每帧空按，
  // 屏幕上刷满「封绝中」还占住 aiTimer（瞬移由闪避分支单独处理，不经这里）
  // 夏油杰护龙同理：虹龙在场时也只留普攻 / 瞬移（见 brawlGetoKeepsDragon）
  const basicOnly = jutsuSealedNow(f) || brawlGetoKeepsDragon(f);
  const slots = basicOnly ? p.slots.filter(s => s === 'atk' || s === 'blink') : p.slots;
  for (const s of slots) {
    if (s === 'r') {
      if (f.cds.r > 0) continue;
      if (!brawlCanDomain(f, foe, p)) continue;
      cands.push({ s, w: 2 });
      continue;
    }
    if (s === 'f') {
      if (f.cds.f > 0) continue;
      if (f.key === 'kashimo' && !kashiFReady()) continue;
      if (f.key === 'yuta' && !yutaFReady()) continue;
      if (f.key === 'higuruma' && f.execSword <= 0 && !f.execArmed) continue;
      if (d > 360) continue;
      cands.push({ s, w: 4 });
      continue;
    }
    if (f.cds[s] > 0) continue;
    const foeHeld = brawlDisabled(foe) || (foe.kotodamaLock > 0) || (foe.bind > 0) || (foe.paralyze > 0);
    if (s === 'atk') {
      // 门槛 = 实际能命中人的距离（BW_ATK_REACH），不是拍脑袋的 110：
      // 110 会让 AI 在 76~110 的「够不着区」反复挥空。
      if (d > BW_ATK_REACH) continue;
      // 已经进到必中距离就重点用它（被控住的对手则权重最高，压起身）
      cands.push({ s, w: foeHeld ? 14 : (d <= BW_ATK_NEAR ? 10 : 6) });
      continue;
    }
    if (s === 'q') { if (d > 340) continue; cands.push({ s, w: 6 }); continue; }
    if (s === 'e') {
      // 两面宿傩的「捌」是擒拿技：够不着就别按（空放不进冷却，但会白占一次决策）
      if (f.key === 'ryomen' && d > RYO.eRange) continue;
      if (d > 380) continue;
      cands.push({ s, w: 5 }); continue;
    }
  }
  if (!cands.length) return null;
  // 疯狂：按「已就绪的最强技能」排序，优先释放
  if (p.domain === 'rush') {
    const order = { r: 5, f: 4, e: 3, q: 2, atk: 1 };
    cands.sort((a, b) => (order[b.s] || 0) - (order[a.s] || 0));
    return cands[0].s;
  }
  // 远距离优先远程，中距离优先突进
  if (d > near + 90) {
    const remote = cands.find(c => c.s === 'q' || c.s === 'e');
    if (remote) return remote.s;
  }
  let sum = 0;
  for (const c of cands) sum += c.w;
  let r = rnd() * sum;
  for (const c of cands) { r -= c.w; if (r <= 0) return c.s; }
  return cands[cands.length - 1].s;
}

// =============== §6 C12 领域对抗（对称两方）===============
function brawlStartClash(f) {
  if (clash) return false;
  const foe = foeOfF(f);
  const mine = DOMAIN_CLASH[f.key];
  if (!mine) return false;
  // 先展开的一方天然占据主导（故事模式同一条规则）：
  // 后手按 R 触发对抗的人是「挑战方」，起始处于劣势。
  // val 恒表示「我方（A）的压制量」，所以 A 挑战时从 38 起、B 挑战时从 62 起。
  clash = {
    t: 0, val: (f === A) ? 38 : 62, first: false,
    cfg: mine, tapT: 0, pulse: 0, resolved: false, result: 0,
    shatter: 0, shards: [], rings: [],
    cast: { caster: f, target: foe },
    side: (f === A) ? 'A' : 'B',
    challenger: f,
    aiAcc: 0, tapTB: 0,
  };
  // 本地双人：改轮盘判定（各 50%）。胜负此刻就用战斗随机流定好 ——
  // 动画只负责把结果演出来，不能等停下来了再抽（否则指针位置和结果对不上）。
  if (p2On()) {
    // ★ 胜负不用 rnd()，用「帧号派生的哈希」。理由：轮盘结果必须在两台机器上
    //   逐位一致，而帧号是两端唯一天然相同的量。战斗随机流虽然也被验证同步，
    //   但那是「到目前为止没人多消费一次」的结论 —— 这里不再依赖它，
    //   以后谁在 update 里多加一个 rnd() 都不会把轮盘搞成「我这边赢了对面没赢」。
    const zh = (Math.imul(battleFrame + 1, 0x9E3779B1) ^ Math.imul(battleFrame + 9, 0x85EBCA6B)) >>> 0;
    const winA = (zh & 0x20000) !== 0;
    // 指针恒在 12 点（世界角 -π/2）。1P 扇区本地角 (-π, 0)、中点 -π/2；
    // 2P 扇区本地角 (0, π)、中点 π/2。反推盘该转到哪个角度，指针对上胜者扇区。
    // off 决定指针离扇区中点多远：0 = 正中间，π/2 = 正好压在分界线上。
    // 三成概率抽「险胜」—— 停在离分界线 3°~7° 的位置，指针几乎贴住那条线，
    // 其余仍在扇区内随机（±79°）。两种都严格落在赢家那一半，指针位置与结果永远一致。
    const z2 = (Math.imul(battleFrame + 5, 0xC2B2AE35) ^ Math.imul(battleFrame + 13, 0x27D4EB2F)) >>> 0;
    const close = (z2 % 100) < 34;
    const off = close
      ? (Math.PI / 2 - (0.052 + ((z2 >>> 16) % 70) / 1000)) * (((z2 >>> 4) & 1) ? 1 : -1)
      : ((((z2 >>> 8) % 2760) / 1000) - 1.38);
    const base = winA ? -off : (-Math.PI - off);
    clash.val = 50;                                   // 轮盘不看这个值，留个中性数
    clash.wheel = {
      win: winA, rot: 0, from: 0, close: close,
      to: base - Math.PI * 2 * CLASH_WHEEL_SPIN,
      dur: CLASH_WHEEL_DUR,
    };
  }
  f.cds.r = f.cdMax.r;
  if (foe) foe.vx = 0;
  doShake(14);
  sfx.clash();
  const foeName = DOMAIN_CLASH[foe.key] ? DOMAIN_CLASH[foe.key].name : '无领域';
  announcements.length = 0;      // 清掉上一条领域报幕，避免两边文字叠在一起
  if (clash.wheel) {
    announce('领 域 对 抗 · 轮 盘', '转 盘 定 胜 负 —— 转 到 谁 就 是 谁', '#ffd76a', 200);
  } else {
    announce('领 域 对 抗', mine.name + '　VS　' + foeName, mine.color, 200);
  }
  return true;
}
// 玩家连点：把接缝往对方推（val 越大越是我方占优）
function brawlClashTap(side) {
  const c = clash;
  if (!c || c.resolved || c.wheel) return;   // 轮盘：没有连点这回事
  // val 恒表示「A 的压制量」：1P 连点加压，2P 连点减压，两边各走各的冷却
  if (side === 'B') {
    if (c.tapTB > 0) return;
    c.tapTB = CLASH_TAP_CD;
    c.val = clamp(c.val - CLASH_GAIN, 2, 98);
  } else {
    if (c.tapT > 0) return;
    c.tapT = CLASH_TAP_CD;
    c.val = clamp(c.val + CLASH_GAIN, 2, 98);
  }
  c.pulse = 1;
  doShake(2.2);
  sfx.clashTap();
}
// AI 连点注入（简单 4 / 普通 6 / 困难 8 / 疯狂 11 次每秒）
function brawlClashAITick() {
  const c = clash;
  if (!c || c.resolved || p2On()) return;   // 双人：对面是真人，AI 不许帮它连点
  const prof = AI_PROFILES[BRAWL.aiKey] || AI_PROFILES.miwa;
  c.aiAcc = (c.aiAcc || 0) + prof.taps / 60;
  if (c.aiAcc >= 1) {
    c.aiAcc -= 1;
    c.val = clamp(c.val - 0.5, 2, 98);
    c.pulse = Math.max(c.pulse, 0.3);
  }
}
function brawlResolveClash() {
  const c = clash;
  if (!c || c.resolved) return;
  c.playerOnLeft = clashPlayerOnLeft();
  c.resolved = true;
  clashHoldBeats = 0;
  // 轮盘看起手定好的结果；连点版才比压制量
  const aWin = c.wheel ? !!c.wheel.win : (c.val >= 50);
  c.result = aWin ? 1 : -1;
  const winner = aWin ? A : B, loser = aWin ? B : A;
  const col = c.cfg.color;
  doFlash(aWin ? col : '#ff5a3a', .8);
  doShake(22); slowmo = 0.28;
  sfx.shatter();
  // 败者的领域被顶碎
  for (let i = domains.length - 1; i >= 0; i--) {
    if (domains[i].owner === loser) domains.splice(i, 1);
    else if (domains[i].owner === winner && !domains[i].collapsing) domains[i].clashSettled = true;
  }
  if (loser.key === 'yuta') { loser.trueDomain = 0; yutaClearDomain(); }
  if (loser.key === 'yuji') {
    loser.field = 0; loser.fieldIntro = 0;
    if (YR.owner === loser) yrStop();
  }
  loser.stun = Math.max(loser.stun || 0, 90);
  loser.domainStun = Math.max(loser.domainStun || 0, 60);
  loser.jutsuSealed = Math.max(loser.jutsuSealed || 0, 180);
  loser.cds.r = loser.cdMax.r;
  c.shards = makeShards(W / 2 + (aWin ? 150 : -150), GROUND - 150, 32, col, 120);
  c.rings = [
    { x: W / 2 + (aWin ? 140 : -140), y: GROUND - 150, r: 18, spd: 9.5, t: 0 },
    { x: W / 2 + (aWin ? 140 : -140), y: GROUND - 150, r: 0, spd: 6.5, t: 0 },
  ];
  if (c.wheel) {
    announce(aWin ? '轮 盘 · 1P 压 制' : '轮 盘 · 2P 压 制',
      '「' + (DOMAIN_CLASH[loser.key] ? DOMAIN_CLASH[loser.key].name : '对手结界') + '」被压碎',
      aWin ? col : '#ff5a3a', 220);
  } else {
    announce(aWin ? '领域对抗 · 胜' : '领域对抗 · 败',
      aWin ? ('「' + (DOMAIN_CLASH[loser.key] ? DOMAIN_CLASH[loser.key].name : '对手结界') + '」被压碎') : '结界被对手顶碎',
      aWin ? col : '#ff5a3a', 220);
  }
  if (winner === c.challenger) c.domainHandoff = 'challenger';
}
// =============== §3 局流程 / 计时 / 判定 ===============
function brawlFrameTick() {
  if (!brawl()) return;
  // 移动处按受控状态拦截，保留仍按住的摇杆方向，解除控制后可继续移动。
  // 领域对抗期间 AI 也在注入连点
  if (clash && !clash.resolved) brawlClashAITick();

  if (BRAWL.phase === 'intro') {
    // 倒计时不准跳过：读秒是给双方同时进入状态的，谁都不能提前出手
    BRAWL.introT--;
    if (BRAWL.introT <= 0) {
      BRAWL.phase = 'fight';
      if (A && B && !HY_DUEL.on) announce('开 战', matchDisplayName(A.key, 'A') + '　VS　' + matchDisplayName(B.key, 'B'), '#ffffff', 80);
      sfx.clash();
    }
    return;
  }
  if (BRAWL.phase === 'roundEnd') {
    BRAWL.endT--;
    if (BRAWL.endT <= 0) brawlNextRound();
    return;
  }
  if (BRAWL.phase !== 'fight') return;
  // 鹿紫云：先放完冲击波，再进入力竭
  for (const f of [A, B]) {
    if (f && f.amberPendingDeath && !beamOf(f, 'amber') && f.charging <= 0) {
      f.amberPendingDeath = false;
      brawlAmberExhaust(f);
    }
  }
  // §7 停表规则：演出 / 对抗 / 法庭 / 摇奖期间局时不走
  if (timeFrozen() || slotActive() || courtLocked() || domainOpeningNow()) return;
  // A 侧（玩家）的「被控状态」计时 —— 不减的话被束缚/定身/麻痹/硬直一次就永久不能动
  brawlTickVictim(A);
  if (brawlNoTimer()) return;             // 不限时：只跑战斗，不读表、不判 Time Up
  BRAWL.timerFrames--;
  const secs = BRAWL.timerFrames / 60;
  if (secs <= 10 && secs > 0 && BRAWL.timerFrames % 60 === 0) sfx.clashTap();   // 最后 10 秒滴答
  if (BRAWL.timerFrames <= 0) {
    BRAWL.timerFrames = 0;
    brawlTimeUp();
  }
}
// §3.4 Time Up 冻结处理：倒计时归零后不得再有任何伤害进入结算
function brawlTimeUp() {
  if (BRAWL.phase !== 'fight') return;
  const aPct = (A.hp / brawlMaxOf(A)) * 100;
  const bPct = (B.hp / brawlMaxOf(B)) * 100;
  projectiles.length = 0;
  slashes.length = 0;
  domains.length = 0;
  pending.length = 0;
  fugaFires.length = 0;                 // 时间到：地面的火海也一并熄灭
  jogoVents.length = 0; jogoMeteors.length = 0; jogoFires.length = 0;
  ryoGrabs.length = 0; ryoDim = null; spaceWarns.length = 0;   // 擒拿、切屏演出与乱斗预警带同样就地终止
  if (A) { A.charging = 0; A.bleedTicks = 0; A.bleed = 0; A.bleedT = 0; }
  if (B) { B.charging = 0; B.bleedTicks = 0; B.bleed = 0; B.bleedT = 0; }
  yutaWave = null;
  BEAMS.length = 0; BEAM_CLASH = null; _clashWas = false;
  for (const k in BW_LANE) BW_LANE[k] = [];
  kashiTrails.length = 0;
  BRAWL.lastPct = { a: aPct, b: bPct };
  const diff = Math.abs(aPct - bPct);
  if (diff < BRAWL_RULES.drawThresholdPct) { brawlTimeUpDraw(); return; }
  brawlEndRound(aPct > bPct ? 'A' : 'B', 'time');
}
// §3.5 平局 → 延长战
function brawlTimeUpDraw() {
  BRAWL.overtime++;
  if (BRAWL.overtime > 3) {
    // 兜底判定链：本局累计伤害高者 → 血量绝对值高者 → 判定玩家方获胜
    let winner = 'A';
    if (BATTLE.dealt > BATTLE.taken + 0.5) winner = 'A';
    else if (BATTLE.taken > BATTLE.dealt + 0.5) winner = 'B';
    else winner = (A.hp >= B.hp) ? 'A' : 'B';
    brawlEndRound(winner, 'sudden');
    return;
  }
  const n = Math.min(3, BRAWL.overtime);
  const mult = BRAWL_RULES.sdDmgMult[n - 1];
  for (const f of [A, B]) {
    if (!f) continue;
    f.hp = Math.max(1, Math.round(f.maxHp * BRAWL_RULES.sdStartHpPct / 100));
    for (const k in f.cds) f.cds[k] = Math.round(f.cds[k] / 2);
    f.bind = 0; f.paralyze = 0; f.kotodamaLock = 0; f.stun = 0;
    f.bleed = 0; f.bleedTicks = 0; f.bleedT = 0; f.domainStun = 0;
  }
  BRAWL.timerMax = BRAWL_RULES.sdSecs * 60;
  BRAWL.timerFrames = BRAWL.timerMax;
  doFlash('#ffd76a', .6); doShake(14);
  announce('SUDDEN  DEATH',
    '延长战 · 第 ' + n + ' 阶段　双方回复至 ' + BRAWL_RULES.sdStartHpPct + '%　受伤 ×' + mult,
    '#ffd76a', 190);
  sfx.domain();
}
function brawlEndRound(winner, reason) {
  if (!brawl() || BRAWL.phase !== 'fight') return;
  if (HY_DUEL.on && HY_DUEL.rogue && B && B.rogueHidden) return;
  if (!A || !B) return;
  // 涩谷肉鸽：由肉鸽引擎接管单波击败与探索期（无间断在 2400px 长地图里推进刷下一波或开右侧闸门）
  if (HY_DUEL.on && HY_DUEL.rogue && window.ShibuyaRogue && window.ShibuyaRogue.onKoEvent) {
    if (window.ShibuyaRogue.onKoEvent(winner, reason) === true) return;
  }
  // 训练场 · 暴君甚尔：谁倒下谁满血站起来，不进入局间 / 结算
  if (HY_DUEL.on && HY_DUEL.train) {
    const loser = winner === 'A' ? B : A;
    if (loser) { loser.hp = brawlMaxOf(loser); loser.blown = 0; }
    doFlash('#ffd76a', .45);
    announce('训练场 · 霸体', '倒下的那一方会满血站起来 —— 这一场不会结束。', '#8affc0', 130);
    sfx.blocked();
    return;
  }
  if(window.ActivityProgress)ActivityProgress.end(false);
  BRAWL.phase = 'roundEnd';
  BRAWL.endT = 80;
  BRAWL.lastWinner = winner;
  const myKey = BRAWL.myTeam[BRAWL.myIdx], foeKey = BRAWL.foeTeam[BRAWL.foeIdx];
  const myHpPct = clamp((A.hp / brawlMaxOf(A)) * 100, 0, 100);
  const foeHpPct = clamp((B.hp / brawlMaxOf(B)) * 100, 0, 100);
  BRAWL.history.push({
    n: BRAWL.round + 1, my: myKey, foe: foeKey, myIdx: BRAWL.myIdx, foeIdx: BRAWL.foeIdx,
    winner, reason, secs: brawlNoTimer() ? battleSecs() : Math.max(0, (BRAWL.timerMax - BRAWL.timerFrames) / 60),
    myHpPct, foeHpPct, dealt: Math.round(BATTLE.dealt), taken: Math.round(BATTLE.taken),
    overtime: BRAWL.overtime,
  });
  if (winner === 'A') BRAWL.scoreMy++;
  else if (winner === 'B') BRAWL.scoreFoe++;
  // 胜方带伤留场：继承上一局的剩余血量比例（原样，不封顶），下一局以该血量作为上限
  BRAWL.carry = BRAWL.carryOver
    ? { side: winner, pct: clamp(winner === 'A' ? myHpPct : foeHpPct, 0, 100) }
    : null;
  // 剧情对战：胜负音效留到 brawlMatchEnd 统一播一次（否则单局结束 + 整场结束会响两遍）
  if (winner === 'A') { doFlash('#9fd8ff', .55); if (!HY_DUEL.on) sfx.win(); }
  else if (winner === 'B') { doFlash('#ff5a5a', .5); if (!HY_DUEL.on) sfx.lose(); }
  else { doFlash('#ffffff', .35); }
  const myTag = netViewA() ? 'A' : 'B', foeTag2 = (myTag === 'A') ? 'B' : 'A';
  const tag = (winner === myTag) ? (NETG.on ? '你 胜' : '我 方 胜')
    : (winner === foeTag2) ? (NETG.on ? '对 手 胜' : '敌 方 胜') : '平 局';
  const why = (reason === 'ko') ? 'K.O.' : (reason === 'time') ? '时间到 · 血量判定' : '延长战 · 兜底判定';
  if (!HY_DUEL.on) {
    announce('第 ' + (BRAWL.round + 1) + ' 局 · ' + tag,
      why + '　（' + BRAWL.scoreMy + ' : ' + BRAWL.scoreFoe + '）',
      winner === 'A' ? '#9fd8ff' : winner === 'B' ? '#ff8a8a' : '#ffffff', 110);
  }
}
function brawlNextRound() {
  // 全灭制，不限制人数：每队 1~3 人（1V1 / 3V1 / 1V3 都可以），谁先被打空谁输。
  // 残血继承：胜方留在场上（顺位不推进），败方换下一位；败方后面没人了就是全灭。
  const keepA = !!(BRAWL.carry && BRAWL.carry.side === 'A');
  const keepB = !!(BRAWL.carry && BRAWL.carry.side === 'B');
  if (!keepA) BRAWL.myIdx++;
  if (!keepB) BRAWL.foeIdx++;
  const myOut = BRAWL.myIdx >= BRAWL.myTeam.length;
  const foeOut = BRAWL.foeIdx >= BRAWL.foeTeam.length;
  if (myOut || foeOut) {
    // 1V1 时双方会同时出局：以本局胜者为准，不能一律判我方赢
    BRAWL.matchWinner = (myOut && foeOut) ? (BRAWL.lastWinner || 'A')
      : (foeOut ? 'A' : 'B');
    brawlMatchEnd();
    return;
  }
  brawlEnterRound(BRAWL.round + 1, BRAWL.carry ? BRAWL.carry.side : undefined);
}
function brawlEnterRound(n, survivingSide, keepMusic = false) {
  if(window.ActivityProgress)ActivityProgress.begin(true);
  BRAWL.round = n;
  BRAWL.overtime = 0;
  // 怀玉篇：赫的「连败保护」不跨局延续（重开 / 换人上场都重新从「有可能失败」开始）
  if (HY_DUEL.on) HY_DUEL.herMiss = 0;
  BRAWL.phase = 'intro';
  BRAWL.introT = HY_DUEL.on ? 1 : BW_INTRO_FRAMES;   // 剧情对战：不报幕，直接开打
  mode = 'brawl';
  // 进战斗前把所有菜单收起来，保证战场不会被 DOM 面板盖住
  for (const id of ['titleScreen', 'start', 'end', 'brawlSetup', 'sharePanel']) {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  }
  brawlResetWorld(survivingSide);
  state = 'play';
  pushBackGuard();
  fitCanvas();
  if (n===0) render();         // 首次进入全屏前补画，后续换人交给主循环
  tryFullscreen();
  fitTouchScale();
  applyCharLabels();
  // 随机队伍：轮到这个顺位上场时才揭晓（HUD 上从此不再显示 ?）
  BRAWL.reveal = BRAWL.reveal || { A: {}, B: {} };
  BRAWL.reveal.A[BRAWL.myIdx] = 1;
  BRAWL.reveal.B[BRAWL.foeIdx] = 1;
  const my = CHARS[A.key], foe = CHARS[B.key];
  if (!HY_DUEL.on) {
    announce('第 ' + (n + 1) + ' 局',
      '我方 ' + my.name + '（' + BW_ROLE[Math.min(2, BRAWL.myIdx)] + '）　VS　敌方 ' + foe.name,
      '#ffd76a', 110);
    bgmStartBrawl(keepMusic); // 每局开场随机换一首（公告排在「第 N 局」之后播）
  }
  // 联机：只有**开局**要预填前 delay 帧（那时两边的 battleFrame 都刚从 0 起步、还没发过包）。
  // 换人（n > 0）什么都不做 —— battleFrame 不归零（见 resetGame 里的注释），
  // 输入流是接着走的：谁先跑到新回合都不会卡住对方。
  if (NETG.on) {
    if (n === 0) netRoundEnter(0);
    else {
      NETG.wait = 0;
      // 换人瞬间两端可能差一两帧才重建实体（谁先跑完 endT 谁先），这一两帧的血量 / 坐标
      // 天生不同 —— 哈希对账会把它误报成「分岔」。静默 8 帧，等新回合的 intro 稳定下来再对。
      NETG.hashMute = battleFrame + 8;
      NETG.hash = {};
    }
  }
}
// ---------- 「整个 3v3 只一次」的被动词条 ----------
// 秤金次「强运」/ 鹿紫云「术式解放（死后二阶段）」/ 两面宿傩「诅咒之王（免死 + 空间斩）」
// 这三条在乱斗里都是「整场 3v3 一次」：标记按阵营记，跨小局保留，
// brawlResetWorld 重建实体时再写回新实体（换人上场、带伤留场都不重置）。
function brawlOnceKey(f) { return (f && f.side === 'B') ? 'B' : 'A'; }
function brawlMarkOnce(f, name) {
  if (!brawl() || !f || !name) return;
  if (!BRAWL.onceUsed) BRAWL.onceUsed = { A: {}, B: {} };
  const box = BRAWL.onceUsed[brawlOnceKey(f)] || (BRAWL.onceUsed[brawlOnceKey(f)] = {});
  box[name] = 1;
}
function brawlOnceUsed(f, name) {
  if (!f || !BRAWL.onceUsed) return false;
  const box = BRAWL.onceUsed[brawlOnceKey(f)];
  return !!(box && box[name]);
}
function brawlResetWorld(survivingSide) {
  // 只有同一场内带伤留场的虎杖，才能把黑闪概率折半传给下一小局。
  const survivor = survivingSide === 'A' ? A : survivingSide === 'B' ? B : null;
  const bfCarry = survivor && survivor.key === 'yuji' && survivor.hp > 0
    ? Math.floor(Math.round(survivor.bfChance * 100) / 2) / 100
    : 0;
  if (beforeLocalDuel === null && localBrawlTwoPlayers()) beforeLocalDuel = charKey;
  charKey = BRAWL.myTeam[BRAWL.myIdx];
  resetGame();                                    // 清场 + 战场复位（复用故事模式的开局复位）
  A = makeBrawlFighter(BRAWL.myTeam[BRAWL.myIdx], 'A');
  B = makeBrawlFighter(BRAWL.foeTeam[BRAWL.foeIdx], 'B');
  // 夏油杰线：AI 队友（五条悟）。同屏第三方实体，只协助、不占胜负位。
  //   · 无下限「无限层」—— 挡伤永不耗尽（这是他被安排来「替玩家挡刀」的设定）
  //   · 生命只作展示（不参与胜负），离场由暴君血量 70% 触发
  ALLY = null;
  if (HY_DUEL.on && HY_DUEL.ally) {
    ALLY = makeBrawlFighter(HY_DUEL.ally, 'A');
    ALLY.isAlly = true;
    ALLY.limitless = 9999; ALLY.limitlessMax = 9999; ALLY.limitlessT = 0;
    ALLY.hp = ALLY.maxHp = ALLY.maxHpBase = 2400;
    ALLY.x = clamp(A.x - 90, 30, duelRight(30));
    ALLY.y = GROUND; ALLY.onGround = true; ALLY.vx = 0; ALLY.vy = 0;
    ALLY.atkTimer = 100;
    ALLY.allyCast = 0;
    // 自由走位 / 跳跃的调度字段（见 allyTick）
    ALLY.roamX = undefined; ALLY.roamT = 0; ALLY.roamSpd = 3;
    ALLY.hopT = 60; ALLY.swing = 0;
    HY_DUEL.allyLeft = false;
    HY_DUEL.leaveTalk = null;
    HY_DUEL.allyOut = null;
  }
  const returning = survivingSide === 'A' ? A : survivingSide === 'B' ? B : null;
  if (returning && returning.key === 'yuji') returning.bfChance = Math.max(returning.bfChance, bfCarry);
  // 「整个 3v3 只一次」的三个被动：带伤留场 / 换人上场都要记住「已经用过了」
  // （秤·强运 / 鹿紫云·术式解放 / 宿傩·诅咒之王 + 空间斩；见 brawlMarkOnce）
  for (const f of [A, B]) {
    if (!f) continue;
    if (f.key === 'hakari' && brawlOnceUsed(f, 'hakari')) f.usedLuck = true;
    if (f.key === 'kashimo' && brawlOnceUsed(f, 'kashimo')) f.amberUsed = true;
    if (f.key === 'ryomen' && brawlOnceUsed(f, 'ryomen')) f.ryoFatalUsed = true;
  }
  // 被极之番献祭过的咒灵：整场 3v3 都不恢复（换人上场也带着自己的封禁记录）
  BRAWL.sealed = BRAWL.sealed || { A: {}, B: {} };
  [[A, 'A'], [B, 'B']].forEach(([f, side]) => {
    if (!f) return;
    const s = BRAWL.sealed[side][f.key];
    f.sacSealed = s ? Object.assign({}, s) : {};
  });
  mahoraga = null;
  bwLaneReset();
  // 每小局的 R 开局充能使用各自的基础冷却。
  A.cds.r = A.cdMax.r;
  B.cds.r = B.cdMax.r;
  // 怀玉篇的 R 是「牵引·苍」，没有领域那种开局蓄能：进场 / 重开都必须立刻可用
  // （startHuaiyuDuel 里那句 A.cds.r = 0 只在进场那次生效，重开走的是这里）
  if (HY_DUEL.on) { A.cds.r = 0; B.cds.r = 0; }
  // 剧情对战规则：甚尔带伤（上限 80%）/ 被偷袭开局 -30%
  if (HY_DUEL.on) {
    const R = HY_DUEL.rules || {};
    // BOSS 版甚尔：生命基准 1500（乱斗里的甚尔仍是 BRAWL_HP 的 1400）
    // 放在 foeHp 之前，第二场的「带伤 80%」才是在 1500 上打折
    if (R.boss && B && B.key === 'toji') {
      B.maxHpBase = B.maxHp = 1500;
      B.hp = 1500;
    }
    if (R.foeHp > 0) {
      const m = Math.max(1, Math.round(B.maxHpBase * R.foeHp));
      B.maxHpBase = B.maxHp = m;
      B.hp = m;
      B.carryIn = false;
    }
    if (HY_DUEL.hurt) {
      A.hp = Math.max(1, Math.round(A.maxHp * 0.7));
      HY_DUEL.hurtT = 0;     // 每秒失血的计时（重开也从头算）
    }
    // 无下限：与主线一致按 10 格算（乱斗默认 8 格）
    if (A.key === 'gojo') { A.limitlessMax = 10; A.limitless = 10; A.limitlessT = 0; }
    // BOSS 版甚尔：怀玉篇两场对战专用的「天与暴君」形态
    // （六招状态机 + 50%/10% 两道锁血；平台由地图数据决定，两张 BOSS 图现在都是空的。
    //  乱斗里的甚尔完全不受影响）
    // 涩谷肉鸽：在长地图里启用平台碰撞（不依赖暴君甚尔）
    if (HY_DUEL.rogue) {
      tbossBuildPlats();
    } else if (R.boss && B && B.key === 'toji') {
      tbossInit(B);
      tbossBuildPlats();
    } else {
      tbossClearPlats();
    }
  } else {
    tbossClearPlats();
  }
  // 残血继承：上一局剩多少就继承多少（不封顶、也不额外回血）。
  // 「新血量 = 新上限」：反转术式 / 自动回复也补不回被打掉的那部分，
  // 否则带伤留场反而成了回血优势。血量百分比一律按「本局原始上限」算（maxHpBase）。
  if (BRAWL.carryOver && BRAWL.carry) {
    const w = (BRAWL.carry.side === 'A') ? A : B;
    const pct = clamp(BRAWL.carry.pct, 0, 100);
    const hp0 = Math.max(1, Math.round(w.maxHpBase * pct / 100));
    w.hp = hp0;
    w.maxHp = hp0;
    w.carryIn = true;
  }
  BRAWL.timerMax = BRAWL.secs * 60;
  BRAWL.timerFrames = BRAWL.timerMax;
  BRAWL.lastPct = null;
  playerDomWas = false;
  playerDomWho = null;
  applyCharLabels();
}
function brawlMatchEnd() {
  // 剧情对战：不走乱斗结算卡，交回怀玉篇剧情节点
  if (HY_DUEL.on) {
    const dWin = BRAWL.matchWinner === 'A';
    BRAWL.phase = 'matchEnd';
    state = 'win';
    if (dWin) { doFlash('#9fd8ff', .6); sfx.win(); } else { doFlash('#ff5a5a', .55); sfx.lose(); }
    const cb = HY_DUEL.onEnd;
    HY_DUEL.onEnd = null;
    HY_DUEL.over = true;                 // 胜负已定：冻结世界，别让后台继续对打、继续出招音
    // 白闪这段时间里保持怀玉地图与定格画面，等剧情页接回来再一起切走
    if (cb) setTimeout(function () {
      HY_DUEL.on = false;
      HY_DUEL.over = false;
      hyDuelOn = false;                      // 世界右边界恢复成普通战场
      hyDuelSprK = 1;                        // 回到剧情，人物恢复到原尺寸
      tbossClearPlats();                     // BOSS 场地平台撤掉
      mode = 'story';
      cb(dWin);
    }, 420);
    return;
  }
  // 全屏由玩家自己决定：乱斗打完、回结算也不自动退出
  BRAWL.phase = 'matchEnd';
  state = 'win';
  // 全灭制：matchWinner 在 brawlNextRound 里定好；兜底才用比分比较
  // 视角：联机客机的「我方」是 B 侧（BRAWL.myTeam 恒为 A 队，那是屏幕左边那一队）
  const myTag = netViewA() ? 'A' : 'B';
  const win = BRAWL.matchWinner ? (BRAWL.matchWinner === myTag)
    : (netViewA() ? BRAWL.scoreMy >= BRAWL.scoreFoe : BRAWL.scoreFoe >= BRAWL.scoreMy);
  if (NETG.on && typeof netOnMatchFinished === 'function') {
    const wSide = BRAWL.matchWinner || (BRAWL.scoreMy >= BRAWL.scoreFoe ? 'A' : 'B');
    netOnMatchFinished(wSide);
  }
  if (win) { doFlash('#9fd8ff', .6); sfx.win(); } else { doFlash('#ff5a5a', .55); sfx.lose(); }
  showBrawlCardEnd(win);
}
function brawlOnKo(f) {
  if (!brawl() || BRAWL.phase !== 'fight') return;
  doFlash('#ffffff', .65); doShake(18);
  brawlEndRound(f === B ? 'A' : 'B', 'ko');
}

// =============== §9 战斗统计（各角色输出 / 承伤 / K-D / 评分） ===============
// 评分口径（个人 10 分制，3.0~12.0）：
//   输出占比 0.36 + 抗压 0.24 + 胜局占比 0.22 + 出场占比 0.18
//   四项都是 0~1 的「队内占比」，天然不会出现「打一局赢了就满分」
//   抗压 = 场均承伤只有队均一半时满分，达到队均两倍时为 0
//   合成分数 / 0.65（满分线）后映射到 3.0~12.0
const BW_RATE = { out: 0.36, tank: 0.24, win: 0.22, serve: 0.18, full: 0.65 };
function brawlRankOf(r) {
  if (r >= 10.5) return ['S+', '#ffd76a'];
  if (r >= 9.0) return ['S', '#ffd76a'];
  if (r >= 7.5) return ['A', '#9fe0ff'];
  if (r >= 6.0) return ['B', '#8affc0'];
  if (r >= 5.0) return ['C', '#c8b8ff'];
  return ['D', '#9aa4b8'];
}
function brawlSummary() {
  // 视角：联机时「我方」= 本机控制的那一方（主机 A / 客机 B）。
  // history 里的 my/foe、dealt/taken、winner 全是 A 侧口径，客机必须整体对调，
  // 否则战绩卡上写的是对手的输出、对手的 MVP。
  const va = netViewA();
  const myTag = va ? 'A' : 'B', foeTag = va ? 'B' : 'A';
  let dealt = 0, taken = 0, secs = 0;
  const byChar = {};
  const slot = (k) => byChar[k] || (byChar[k] = {
    dealt: 0, taken: 0, serve: 0, win: 0, kill: 0, death: 0, hp: 0, hpN: 0
  });
  for (const h of BRAWL.history) {
    const d = va ? h.dealt : h.taken, t = va ? h.taken : h.dealt;
    dealt += d; taken += t; secs += h.secs;
    const c = slot(va ? h.my : h.foe);
    c.dealt += d; c.taken += t; c.serve++;
    if (h.winner === myTag) { c.win++; if (h.reason === 'ko') c.kill++; }
    else if (h.winner === foeTag && h.reason === 'ko') c.death++;
    c.hp += va ? h.myHpPct : h.foeHpPct; c.hpN++;
  }
  // 按「我方」阵容顺位汇总：击杀只看 KO（时间到算「判定胜」，对手没死，不计击杀）
  const myLine = (va ? BRAWL.myTeam : BRAWL.foeTeam) || [];
  const chars = myLine.map((k, i) => {
    const c = (k && byChar[k]) || { dealt: 0, taken: 0, serve: 0, win: 0, kill: 0, death: 0, hp: 0, hpN: 0 };
    return {
      key: k, name: matchDisplayName(k, va ? 'A' : 'B'), role: BW_ROLE[i], serve: c.serve,
      kill: c.kill, death: c.death, win: c.win,
      dealt: Math.round(c.dealt), taken: Math.round(c.taken),
      hpPct: c.hpN ? c.hp / c.hpN : 0,
      rating: null, rank: '—', rankColor: '#9aa4b8', mvp: false
    };
  });
  const totalServe = chars.reduce((a, x) => a + x.serve, 0);
  const totalWin = chars.reduce((a, x) => a + x.win, 0);
  const avgTaken = totalServe > 0 ? taken / totalServe : 0;
  for (const c of chars) {
    if (!c.serve) continue;                       // 没上场：不评分，卡上显示 —
    const sOut = dealt > 0 ? c.dealt / dealt : 0;
    const tank = avgTaken > 0 ? clamp(1 - (c.taken / c.serve) / avgTaken / 2, 0, 1) : 1;
    const sWin = totalWin > 0 ? c.win / totalWin : 0;
    const sServe = totalServe > 0 ? c.serve / totalServe : 0;
    const contrib = BW_RATE.out * sOut + BW_RATE.tank * tank
      + BW_RATE.win * sWin + BW_RATE.serve * sServe;
    c.rating = Math.round((3 + 9 * clamp(contrib / BW_RATE.full, 0, 1)) * 10) / 10;
    const rk = brawlRankOf(c.rating);
    c.rank = rk[0]; c.rankColor = rk[1];
  }
  // MVP（我方胜）/ SVP（我方败）：有分的人里取最高，同分看击杀
  const rated = chars.filter(c => c.rating != null);
  rated.sort((a, b) => (b.rating - a.rating) || (b.kill - a.kill));
  if (rated[0]) rated[0].mvp = true;
  const win = BRAWL.matchWinner ? (BRAWL.matchWinner === myTag)
    : (va ? BRAWL.scoreMy >= ((BRAWL.foeTeam || []).filter(Boolean).length || 1)
      : BRAWL.scoreFoe >= ((BRAWL.myTeam || []).filter(Boolean).length || 1));
  return {
    dealt: Math.round(dealt), taken: Math.round(taken), secs, chars,
    dpm: secs > 0 ? Math.round(dealt / (secs / 60)) : 0,
    win, mvp: rated[0] || null, mvpTag: win ? 'MVP' : 'SVP',
    kills: chars.reduce((a, x) => a + x.kill, 0),
    deaths: chars.reduce((a, x) => a + x.death, 0)
  };
}
// 比赛结束 → 直接把战绩卡弹出来（与剧情模式一致，不再有独立的结算面板）
function showBrawlCardEnd(win) {
  const s = brawlSummary();
  const dif = AI_PROFILES[BRAWL.aiKey] || AI_PROFILES.miwa;
  // 视角：联机客机的「我方」是 B 队（BRAWL.myTeam 恒为 A 队，那是屏幕左边那一队）
  const va = netViewA();
  const myLine = (va ? BRAWL.myTeam : BRAWL.foeTeam).filter(Boolean);
  const foeLine = (va ? BRAWL.foeTeam : BRAWL.myTeam).filter(Boolean);
  const sMy = va ? BRAWL.scoreMy : BRAWL.scoreFoe;
  const sFoe = va ? BRAWL.scoreFoe : BRAWL.scoreMy;
  const myDisplayNames = myLine.map(k => matchDisplayName(k, va ? 'A' : 'B'));
  const foeDisplayNames = foeLine.map(k => matchDisplayName(k, va ? 'B' : 'A'));
  const myNames = myDisplayNames.join(' / ');
  const foeNames = foeDisplayNames.join(' / ');
  const k0 = myLine[0] || BRAWL.myTeam[0] || charKey;
  // 战绩卡数据：一次性快照，之后即使 BRAWL 被重置也不影响
  LAST_END = {
    win: !!win, r: { secs: s.secs, taken: s.taken, dealt: s.dealt },
    line: {
      t: NETG.on ? (win ? '你 赢 了' : '你 输 了')
        : (humanP2() ? (win ? '1P 胜 利' : '2P 胜 利') : (win ? '全 灭 胜 利' : '败 北')),
      s: (NETG.on ? '你 ' : (humanP2() ? '1P ' : '我方 ')) + myNames +
        (NETG.on ? '　VS　对手 ' : (humanP2() ? '　VS　2P ' : '　VS　敌方 ')) + foeNames
    },
    charKey: (s.mvp && s.mvp.key) || k0,
    skin: matchCharacterSkin((s.mvp && s.mvp.key) || k0, va ? 'A' : 'B'),
    taken: s.taken, dealt: s.dealt,
    brawl: {
      score: sMy + ' : ' + sFoe,
      my: myNames,
      foe: foeNames,
      foeNames: foeDisplayNames,
      myNames: myDisplayNames,
      chars: s.chars,
      team: s.chars.map(row => ({ ...row, model: characterSkinField(matchCharacterSkin(row.key, va ? 'A' : 'B'), 'model') })),
      ai: NETG.on ? '联机对战' : (P2.on ? '本地双人' : dif.label),
      // 联机战绩卡标题旁的小字：谁战胜了谁（名字取短一点，别顶到卡片右边）
      vs: (() => {
        if (!NETG.on) return '';
        const me = String(netMyNick() || '你').slice(0, 10);
        const pe = String(netPeerName() || '对手').slice(0, 10);
        return (win ? me : pe) + ' 战胜了 ' + (win ? pe : me);
      })(),
      secs: s.secs, dpm: s.dpm, singleSecs: BRAWL.secs,
      hpMul: bwHpMulOf(BRAWL.hpMul),
      dealt: s.dealt, taken: s.taken,
      kills: s.kills, deaths: s.deaths,
      mvpTag: s.mvpTag,
      mvpKey: (s.mvp && s.mvp.key) || k0,
      mvpName: (s.mvp && s.mvp.name) || matchDisplayName(k0, va ? 'A' : 'B'),
      mvpRating: s.mvp ? s.mvp.rating : null
    },
  };
  const sb = document.getElementById('stDiff');
  if (sb) sb.textContent = '死灭洄游 · ' + (NETG.on ? '联机对战' : (P2.on ? '本地双人' : dif.label));
  document.getElementById('end').style.display = 'none';
  document.getElementById('titleScreen').style.display = 'none';
  document.getElementById('start').style.display = 'none';
  document.getElementById('brawlSetup').style.display = 'none';
  shareToBrawl = true;                    // 关掉卡片 = 回编成界面
  openShare(true, '返 回 编 成');
}
