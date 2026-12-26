// ---------- 实体 ----------
// 各角色的受击框（默认 34×66）；魔虚罗体型约常人 1.9 倍，判定框跟着放大
const PLAYER_BOX = {
  mahoraga: { w: 47, h: 117 },
};
function resolvePlayerCharKey(k, fallback) {
  if (k && CHARS[k]) return k;
  for (const key in CHARS) {
    if (CHARS[key] && CHARS[key].name === k) return key;
  }
  return (fallback && CHARS[fallback]) ? fallback : 'gojo';
}

function makePlayer(k) {
  k = resolvePlayerCharKey(k, 'gojo');
  const c = CHARS[k];
  const bx = PLAYER_BOX[k] || { w: 34, h: 66 };
  return {
    key: k,
    x: 200, y: GROUND, vx: 0, vy: 0, w: bx.w, h: bx.h,
    facing: 1, hp: c.hp, maxHp: c.hp,
    walkT: 0, swing: 0, mLock: 0, mFinal: 0, _rig: null,   // 模型：行走相位 / 普攻挥击 / 气压冲击定身 / 终焉蓄力 / 姿势缓存
    onGround: true, jumps: 0, blinkInvuln: 0, airBlink: false,
    chainInv: 0,                       // 甚尔：万里锁期间的无敌标记（只影响受击时的那句飘字）
    charging: 0, chargeMax: 0, chargeSkill: null,
    cds: { q: 0, e: 0, f: 0, r: 0, atk: 0, blink: 0 },
    cdMax: {
      q: c.skills.q.cd, e: c.skills.e.cd, f: c.skills.f.cd,
      r: c.skills.r.cd, atk: c.skills.atk.cd, blink: c.skills.blink.cd
    },
    hurtT: 0, healAcc: 0,
    chosoLife:k==='choso'?60:0,
    rctBlock: 0,                       // 反转术式封印（期间一切回复停止；宿傩侧由咒具全装设置，玩家侧目前恒为 0）
    dash: 0, dashDir: 1, dashHitS: false, dashHitM: false,   // 虎杖：冲拳冲刺
    bfCd: 0,                                                // 虎杖：黑闪回复的 1 秒内置冷却
    bfRecoveredHp: 0,
    bfChance: 0.20,                                         // 虎杖：初始黑闪概率 20%（每触发一次 +1%，上限 100%；概率越高黑闪越痛）
    fieldIntro: 0,                                          // 虎杖：领域开幕的渐入帧数
    charges: 0,                        // 鹿紫云：电荷层数（旧字段，保留兼容）
    amber: 0, collapse: 0,             // 鹿紫云：幻兽琥珀（30s 倒计时） / 肉体崩溃
    amberUsed: false,                  // 鹿紫云：术式解放是否已经用过（一生一次）
    amberWardT: 0,                     // 鹿紫云：致命伤被抵住时附带的 1 秒无敌
    amberHealAcc: 0, amberHealShow: 0, // 鹿紫云：风暴形态的逐帧回复累加
    amberPendingDeath: false,          // 鹿紫云：倒计时归零时冲击波还在放 —— 放完再死
    spear: 0,                          // 甚尔：天逆鉾
    jackpot: 0, rolling: 0, rollT: 0, rollCount: 0, luck: 0, jackBonus: 0, usedLuck: false,  // 秤
    fateInvuln: 0,                                          // 秤：强运发动的无敌时间
    jpWardT: 0,                                            // 秤：小奖的「无敌免控」窗口（3 秒，期间负面状态被逐帧抹掉）
    // ---- 乙骨忧太：术式模仿 ----
    yutaStore: [],                     // 模仿者：已储存的术式队列（最多 YUTA_STORE_MAX 个）
    yutaTimer: YUTA_MIMIC_PERIOD,      // 模仿者：距离下一次获得术式还有多少帧
    yutaCast: null,                    // 本次蓄力锁定的术式（咒言 / 宇守罗弹 / 雅各布天梯）
    yutaCannon: false,                 // 本次领域是否已经放过终结技「纯爱大炮」
    yutaEFilled: false,
    yutaQFilled: false,                // 这一发突刺是否已经填充过术式（必须命中才填，一次只填一个）
    shieldReady: k === 'yuta',         // 真爱：入场即持有一层「里香的庇护」
    shieldCd: 0,                       // 庇护被击碎后的重塑倒计时（8 秒）
    rikaWardUntil: 0,                  // 区分里香庇护的无敌与普通闪身
    yutaDashKind: null,                // 当前冲刺属于 Q「突刺」还是 E「袈裟斩」
    blinkBuff: 0, trueDomain: 0, field: 0,  // 乙骨领域 / 虎杖领域
    limitless: 10, limitlessMax: 10, limitlessT: 0,   // 五条悟「无下限」：10 格，每 5 秒回 1 格
    execSword: 0,                      // 日车：处刑人之剑解放倒计时（首次出剑后才开始走）
    execArmed: false,                  // 日车：已判处死刑、剑已备好但还没用过（此时不计时）
    execShow: 0,                       // 日车：剑的显现计时 —— 平时手上没有剑，只有刺击前后才凝出来
    execCast: false,                   // 日车：这一发蓄力已锁定（解放到期也不打断）
    eWind: 0,                          // 日车：断罪「举槌」动画计时
    qWind: 0,                          // 日车：法槌「甩臂投掷」起手计时

    todoBro: null,                     // 召唤出来的虎杖（参与战斗结算）
    todoBroSequence: null,
    // ---- 两面宿傩 ----
    ryoAwakeT: 0,                      // 诅咒之王：致命伤之后的「空间斩」窗口剩余帧（>0 时 Q 不是「解」）
    ryoQT: 0,                          // 解：本次蓄力已经蓄了多少帧
    ryoHeld: 0,                        // 被「捌」擒住：行动封锁帧数
    ryoFatalUsed: false,               // 诅咒之王：致命伤免死（每场一次）
    ryoWardT: 0,                       // 诅咒之王：免死后的 1 秒无敌 + 免控剩余帧
    cdPenalty: 0,                      // 空间斩的代价：主动技能冷却永久增加的帧数（q/e/f/r，可叠加）
    ryoBurnT: 0, ryoBurnTick: 0,       // 「开」的持续灼烧：剩余帧 / 跳伤计时
    ryoGrabRush: null,
    ryoEHold: 0,                       // 捌：擒拿起手表现
    ryoShrineAcc: 0,                   // 伏魔御厨子：距离下一次自动「解」的计帧
    // ---- 真人 ----
    mahitoStock: MAHITO.stockMax,      // 改造人储备：入场即满格（0 ~ MAHITO.stockMax）
    mahitoVoid: 0,                     // 虚血：待结算的伤害（任意时刻最多一段）
    mahitoVoidT: 0,                    // 虚血剩余帧数（归零即结算）
    mahitoSpawnT: MAHITO.humanEvery,   // 距离下一个「人类」出现的帧数
    // ---- 伏黑惠 / 魔虚罗 ----
    mgSlowT: 0,                        // 被嵌合暗翳庭拖慢：移速 ×0.55（领域每帧续期）
    mgShadow: 0,                       // 潜影：沉在影子里还剩多少帧（>0 即无敌、不可操作）
    mgShadowFx: 0,                     // 潜影：影中被打时提示的节流标记
    mahoSummoned: false,               // 本局是否已经召唤过魔虚罗（含变身完成后）
    mahoCocoon: 0,                     // 影之茧演出剩余帧数（期间玩家不能操作、不会死）
    mahoWarp: 0,                       // 魔虚罗降临：伏黑惠被打飞出屏的剩余帧数
    mahoWarpX: 0,                       // 变身落点（沿用原位置）
    mahoAdapt: null,                   // 适应之轮：当前正在解析的类型 { type, t }
    mahoTypes: {},                     // 已 100% 解析完的类型（解 / 捌 / 伏魔御厨子）
    mahoSeen: {},                      // 其它伤害类型只记录，不影响 R 解锁
    mahoR: false,                      // 完全适应·终焉是否已解禁
    // ---- 夏油杰 ----
    getoRSac: null,                    // 极之番这一次献祭的是裂口女还是虹龙
    getoRDmg: 0,                       // 极之番这一次的总伤（480 / 800）
    gtResonT: 0,                       // 百鬼夜行：全队咒灵攻速提升（GT.resonSpd）的剩余帧数
    sacSealed: {},                     // 被极之番献祭过的咒灵：对应召唤键本局永久封禁
  };
}
function makeSukuna() {
  const maxHp = DIFF.hp;
  return {
    x: 720, y: GROUND, vx: 0, vy: 0, w: 40, h: 72,
    facing: -1, hp: maxHp, maxHp: maxHp, maxHpBase: maxHp,   // maxHpBase：未被真人缝合的上限（只用于显示）
    onGround: true,
    phase: 1,            // 1 = 十影宿傩（伏黑惠之身） 2 = 原身宿傩
    dmgMult: DIFF.dmg,   // 难度伤害倍率（原身解放后在此基础上再 ×2）
    atkMult: 1,
    transforming: false, transformT: 0,
    spaceLock: false, spaceSlashUsed: false, spaceSlash: null,
    stun: 0, domainStun: 0,
    blown: 0, blownDir: 1, blownTargetX: 0,   // 被「赫」轰飞中
    aiTimer: Math.round(60 * DIFF.aiMult), attacking: 0, telegraph: 0,
    healed: false, healPool: 0, mahoSummoned: false,
    fugaCount: 0,                // BOSS「灶·开」：魔虚罗每完全适应一种术式就放一次（最多三次）
    domainCd: Math.round(900 * DIFF.aiMult), domainActive: 0,
    beamLock: 0,                 // 被幻兽琥珀冲击波顶着：无法出手，只能硬顶（每帧由 amberBeamTick 续期）
    hitCounts: { melee: 0, blue: 0, red: 0, purple: 0 },
    // ---- 角色技能带来的新增状态 ----
    kamutokeConfiscated: false,
    get kamutoke(){return this.phase===2&&!this.kamutokeConfiscated;},
    set kamutoke(value){if(this.phase===2)this.kamutokeConfiscated=!value;},
    jutsuSealed: 0,   // 术式封绝：术式（Q/E/F/R）全封，普攻与瞬移不受影响（乱斗两侧同规则；故事模式拦「解」与领域）
    paralyze: 0,      // 麻痹（鹿紫云回授电击）：效果同束缚，但表现为电流缠身
    slowT: 0,         // 泡在穿雷电流里：移动速度减半（电流每帧续期）
    bind: 0,          // 束缚（甚尔 万里锁 / 天逆鉾）：完全无法移动与攻击
    kotodamaLock: 0,  // 咒言「不准动」的定身（与束缚分开，表现也不同）
    rctBlock: 0,      // 反转术式封印（甚尔 咒具全装）：期间一切回复停止
    skillSeal: 0,    // 日车死刑：封禁全部术式
    chargeMark: 0,    // 电荷标记（鹿紫云，上限 10，不衰减）
    bleed: 0,         // 出血（虎杖穿血）
    daze: 0,          // 咒力效率下降（虎杖黑闪）
    crime: 0,         // 罪证层数（日车审判，上限 50）
    atkDown: 0,       // 「没收」刑：攻击力 -50% 的倒计时（10 层宣判）
    dismantleSealed: 0, // 「死刑」附带：术式「解」被没收的倒计时
    bleedT: 0, bleedTicks: 0,  // 乙骨「袈裟斩」：流血 —— 每 0.1 秒 2 点，共 30 跳
  };
}
function makeMahoraga() {
  return {
    x: 780, y: GROUND, vx: 0, vy: 0, w: 55, h: 96,   // 判定框跟着体型一起 ×1.2（原 46×80）
    hp: 600, maxHp: 600, facing: -1, alive: true,
    atkTimer: 90, telegraph: 0, stun: 0,
    blown: 0, blownDir: 1, blownTargetX: 0,   // 被「赫」轰飞中
    paralyze: 0,      // 麻痹（鹿紫云回授电击）
    slowT: 0,         // 泡在穿雷电流里：移动速度减半（电流每帧续期）
    chargeMark: 0,    // 电荷标记（鹿紫云，上限 10，不衰减）
    adapted: {}, hits: {},
    drgPen: 0, drgAdapt: false,  // 虹龙：被三次「全身贯穿」后适应，之后虹龙的伤害全部归零
    adaptWheel: null,
    bleedT: 0, bleedTicks: 0,  // 乙骨「袈裟斩」：流血
  };
}
// ---------- 双阵营抽象层（Stage 1）----------
// A = 玩家侧战士，B = AI 侧战士。
// 故事模式下 A/B 就是原来的 gojo / sukuna，行为与改造前完全一致；
// 乱斗模式下 A/B 都是 makePlayer() 产出的「玩家型」实体，双方可以互为主角。
// CAST = { caster, target }：出招 / 结算某个阵营的实体时，把 gojo 动态指向「出招方」、
// 把 sukuna 指向「承受方」。于是 7 名角色的全部技能实现都能被双方原样复用 ——
// 这是规格书 §10「最小侵入 + 别名」路线的落地方式。
let mahoraga = null;
// 怀玉篇 · 夏油杰线：AI 队友（五条悟）。独立的第三方实体，只同屏协助，
// 不占 A/B 的胜负位、不参与车轮战换人。见 allyTick / drawAlly。
let ALLY = null;
let CAST = null;
// A / B 与 gojo / sukuna 共用同一份存储：A 恒为玩家侧、B 恒为 AI 侧，
// 而 gojo / sukuna 在出招期间会被 CAST 暂时改成「出招方 / 承受方」。
let _gojoStore = null, _sukunaStore = null;
Object.defineProperty(window, 'gojo', {
  configurable: true,
  get() { return CAST ? CAST.caster : _gojoStore; },
  set(v) { _gojoStore = v; },
});
Object.defineProperty(window, 'sukuna', {
  configurable: true,
  get() { return CAST ? CAST.target : _sukunaStore; },
  set(v) { _sukunaStore = v; },
});
Object.defineProperty(window, 'A', {
  configurable: true, get() { return _gojoStore; }, set(v) { _gojoStore = v; },
});
Object.defineProperty(window, 'B', {
  configurable: true, get() { return _sukunaStore; }, set(v) { _sukunaStore = v; },
});
function brawl() { return mode === 'brawl'; }
function brawlThreeVsThree() {
  return brawl() && !HY_DUEL.on && BRAWL.myTeam.length === 3 && BRAWL.foeTeam.length === 3;
}
function train() { return mode === 'train'; }
// 用真实 B 侧取式神，不能跟随 withCast 临时切换的受击目标。
function agitoTarget(){return B && B.abyss && B.abyss.beast || null;}
function hitAgito(target,n,type){
  if(!target||target!==agitoTarget())return 0;
  return Abyss.hurt(B,n,type);
}
function skillAgito(base,type,opts){
  const target=agitoTarget();
  if(!target||todoDuelBystander(target))return 0;
  return withCast({caster:gojo,target},()=>skillDamage(base,type,opts));
}
function withCast(c, fn) {
  const p = CAST;
  CAST = c || null;
  try { return fn(); } finally { CAST = p; }
}
// 以某名战士作为「受击/防守方」执行一段故事模式的结算代码（内部读到的 gojo 即该战士）
function asDefender(t, fn) { return withCast({ caster: t, target: (t === A ? B : A) }, fn); }
function foeOfF(f) { return f === A ? B : A; }

// ---------- 工具 ----------
function dist(a, b) { return Math.abs(a.x - b.x); }

function battleEntitiesReady() {
  return brawl() ? !!(A && B) : !!(gojo && sukuna);
}
