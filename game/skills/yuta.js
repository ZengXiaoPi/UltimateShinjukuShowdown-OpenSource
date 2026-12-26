// ================= 乙骨忧太 · 术式模仿 =================
// 「模仿者」每 5 秒随机储存一个术式（咒言 / 宇守罗弹 / 雅各布天梯），存进队列里；
// F 键消耗队首那一个，蓄力后打出去 —— 队列空着的时候 F 是封禁的，且本身有 8 秒冷却。
// 领域「真赝相爱」期间储存速度翻倍，还能再按一次 R 放终结技「纯爱大炮」。
const YUTA_SPELLS = ['kotodama', 'usorodan', 'jaki'];
const YUTA_SPELL_NAME = { kotodama: '咒言', usorodan: '宇守罗弹', jaki: '雅各布天梯' };
// 三种术式各自的主题色：咒言白 / 宇守罗弹紫 / 雅各布天梯黄（储备光球、蓄力、特效统一用它）
const YUTA_SPELL_COL  = { kotodama: '#ffffff', usorodan: '#dfe6f0', jaki: '#ffd76a' };   // 宇守罗弹无色：只留一点冷白
const YUTA_SPELL_CORE = { kotodama: '#ffffff', usorodan: '#ffffff', jaki: '#fff6d0' };
function yutaSpellName(k) { return YUTA_SPELL_NAME[k] || '术式'; }
function yutaSpellCol(k)  { return YUTA_SPELL_COL[k] || '#ffffff'; }
// 储存光球专用配色：比术式本体的颜色更艳、更好认（术式本体可以无色，但储存球必须一眼分清）
const YUTA_ORB_COL  = { kotodama: '#ffffff', usorodan: '#b46cff', jaki: '#ffd23a' };
const YUTA_ORB_CORE = { kotodama: '#ffffff', usorodan: '#e8ccff', jaki: '#fff2b0' };
function yutaOrbCol(k)  { return YUTA_ORB_COL[k] || '#ffffff'; }
function yutaOrbCore(k) { return YUTA_ORB_CORE[k] || '#ffffff'; }
function yutaSpellCore(k) { return YUTA_SPELL_CORE[k] || '#ffffff'; }
// 当前是否立在「真赝相爱」之内
function inYutaDomain() { return !!gojo && gojo.key === 'yuta' && gojo.trueDomain > 0; }
// 模仿者：F 是否可用（队列里至少有一个储存术式）
function yutaFReady(f) {
  const g = f || gojo;   // 乱斗双人：2P 的乙骨看自己的储存，不是 1P 的
  return !!g && g.key === 'yuta' && g.yutaStore.length > 0;
}

// ---- 被动 · 模仿者 ----
const YUTA_MIMIC_PERIOD = 900;  // 每 15 秒随机获得一个储存术式（领域内 5 秒）
const YUTA_STORE_MAX = 3;       // 最多同时储存 3 个术式
// ---- 突刺 / 袈裟斩 ----
// 冲刺距离系数：帧数与距离同比缩放，每帧速度不变 —— 冲刺手感不变，只是距离缩短
const YUTA_DASH_K = 0.5;                       // 0.5 = 冲刺距离减半
const YUTA_Q_STEP = 24;    // 10 帧 × 24 = 240px（四分之一屏幕）
const YUTA_E_STEP = 20;    // 9 帧 × 20 = 180px
const YUTA_Q_FRAMES = Math.round(20 * YUTA_DASH_K);   // 10 帧 × 16px = 160px（原 320px 的一半）
const YUTA_E_FRAMES = 9;    // 9 帧 × 20px = 180px
const YUTA_Q_DMG = 55;          // 突刺：55 点
const YUTA_E_DMG = 60;          // 袈裟斩：60 点
// 袈裟斩 · 流血：每 0.1 秒（6 帧）掉 2 点，持续 3 秒 —— 共 30 跳、60 点
const YUTA_BLEED = 2;           // 每一跳的伤害
const YUTA_BLEED_TICK = 6;      // 跳伤间隔（0.1 秒）
const YUTA_BLEED_TICKS = 30;    // 总跳数（3 秒）
// ---- 术式模仿（F）----
const YUTA_F_CHARGE = 60;       // 兜底蓄力
// 三种术式蓄力各不相同：咒言是一句短话，宇守罗弹要收拢空间，天梯是长吟唱
const YUTA_F_CHARGE_BY = { kotodama: 40, usorodan: 29, jaki: 42 };
const YUTA_BIND_FRAMES = 180;   // 咒言「不准动」：定身 3 秒
const YUTA_KOTODAMA_DMG = 150;  // 咒言伤害
const YUTA_JAKI_RCT = 300;      // 雅各布天梯：反转术式封禁 5 秒
const YUTA_JAKI_SUKU_PCT = 0.10;   // 对宿傩：10% 最大生命的圣光伤害
const YUTA_JAKI_MAHO_PCT = 0.50;   // 对魔虚罗：50% 最大生命的圣光伤害
const YUTA_ORB_R = 46;          // 宇守罗弹：扭曲空间的半径
const YUTA_ORB_SPEED = 3.2;     // 飞行速度（较慢，但不再是蜗牛）
const YUTA_CANNON_CHARGE = 60;  // 纯爱大炮：蓄力 1 秒
// ---- 被动 · 真爱 ----
const YUTA_SHIELD_CD = 480;     // 庇护被击碎后 8 秒重塑
const YUTA_SHIELD_INV = 60;     // 挺身挡下伤害时附带的 1 秒「真爱」（无敌）
// ---- 领域 · 真赝相爱 ----
const YUTA_DOMAIN_DUR = 900;    // 15 秒
// 每把刀剑在场上停留 6~10 秒（每把各自摇，长短不一）—— 纯布景，不可拾取
const YUTA_SWORD_LIFE_MIN = 360;    // 6 秒
const YUTA_SWORD_LIFE_MAX = 600;    // 10 秒
const YUTA_SWORD_MAX  = 5;      // 场上同时最多 5 把
// 刀剑整体尺寸（相对基准造型的缩放）：收得小一些，别把人物压住
const YUTA_SWORD_SC_MIN = 0.54, YUTA_SWORD_SC_RAND = 0.20;
// 刷新节奏：0.7 秒是基准，每次上下浮动（不要整齐划一）
const YUTA_SWORD_GAP_MIN = 30, YUTA_SWORD_GAP_RAND = 26;   // 0.5s ~ 0.93s
// 刀剑之间的横向间距：也是随机的，保证彼此不叠加
const YUTA_SWORD_SPACE_MIN = 86, YUTA_SWORD_SPACE_RAND = 84;
const YUTA_SWORD_RISE = 34;     // 从地面升起的帧数
let yutaSwords = [];            // { x, t, life, style, sink, tilt, sc, flip }（纯布景）
let yutaSwordTimer = 0;
let yutaSwordGap = YUTA_SWORD_GAP_MIN + 12;
// 术式特效：咒言的大字与重力压制线 / 填充术式时周身环绕的光球 / 雅各布天梯的天使光环
let yutaWords = [];             // { text, x, y, t, dur, color, dir }
let yutaPress = [];             // { e, t, dur } 定身期间压在敌人身上的重力线条
let yutaOrbFx = [];             // { kind, t, dur } 填充术式时在乙骨周身环绕的光球
let yutaHalo = [];              // { x, y, t, dur, color } 雅各布天梯的天使翅膀与光环
// ---- 终结技 · 纯爱大炮 ----
const PURITY_DUR = 300;         // 炮身持续 5 秒
const PURITY_TOTAL = 510;       // 整炮总伤：与极之番一样按帧累积结算，收炮时补齐尾数
const PURITY_FX_TICK = 6;       // 火花 / 震屏的表现节奏（伤害本身每帧都在结算）
const PURITY_HALF = 78;         // 判定半高
let rikaShow = 0;               // 里香完全显形的剩余帧数（蓄力 + 开炮）

function yutaClearDomain() { yutaSwords = []; yutaSwordTimer = 0; yutaSwordGap = YUTA_SWORD_GAP_MIN + 12; }
// ================= 被动 · 模仿者 =================
// 每 5 秒随机拿到一个储存术式；「真赝相爱」之内这个间隔减半（速度提升一倍）。
// 队列上限 3 个，满了就不再累积。
function yutaMimicPeriod() { return inYutaDomain() ? 300 : YUTA_MIMIC_PERIOD; }   // 领域内 5 秒
// 已拥有的术式权重只有 0.22：33% → 约 10%，避免老是重复同一种
const YUTA_DUP_W = 0.22;
function yutaPickSpell() {
  const g = gojo;
  const w = YUTA_SPELLS.map(k => (g.yutaStore.indexOf(k) >= 0 ? YUTA_DUP_W : 1));
  let sum = 0;
  for (const x of w) sum += x;
  let r = rnd() * sum;
  for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return YUTA_SPELLS[i]; }
  return YUTA_SPELLS[YUTA_SPELLS.length - 1];
}
function yutaStorePush(kind, quiet) {
  const g = gojo;
  if (!g || g.key !== 'yuta') return false;
  // 满仓：顶掉最早获得的那一个
  let bumped = null;
  if (g.yutaStore.length >= YUTA_STORE_MAX) {
    bumped = g.yutaStore.shift();
    if (!quiet) floater(g.x, g.y - g.h - 30, '顶掉 ' + yutaSpellName(bumped), '#8fb8d8', 13);
  }
  const k = kind || yutaPickSpell();
  g.yutaStore.push(k);
  const col = yutaOrbCol(k);
  floater(g.x, g.y - g.h - (quiet ? 18 : 34), '模仿 · ' + yutaSpellName(k) +
    '（' + g.yutaStore.length + '/' + YUTA_STORE_MAX + '）', col, quiet ? 14 : 16);
  fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 16, r0: 4, r1: 54, color: col, w: 3 });
  // 一颗对应颜色的光球从身前升起，绕着乙骨转一圈再收进队列
  yutaOrbFx.push({ kind: k, t: 0, dur: 46 });
  burst(g.x, g.y - g.h / 2, 14, col, 5, 30);
  return true;
}
// 领域内计时：每满 5 秒随机储存一个术式（领域外不再自动填充）
function yutaMimicTick() {
  const g = gojo;
  if (!g || g.key !== 'yuta' || g.hp <= 0) return;
  if (!inYutaDomain()) return;                              // 领域外：模仿者不工作
  g.yutaTimer--;
  if (g.yutaTimer > 0) return;
  g.yutaTimer = yutaMimicPeriod();
  yutaStorePush(null, true);                                // 满仓也会顶掉最早的一个
  sfx.blink();
}
// 为一把新刀找位置：与场上每一把都保持一段随机间距，避免刀剑叠在一起。
// 找不到够宽的空档就这一轮不刷（下一轮再试），宁缺勿叠。
function yutaSwordSpot(minGap) {
  let bestX = null, bestRoom = -1;
  for (let tryN = 0; tryN < 14; tryN++) {
    const x = clamp(gojo.x + rand(-360, 360), 62, W - 62);
    let room = 1e9;
    for (const sw of yutaSwords) room = Math.min(room, Math.abs(sw.x - x));
    if (room >= minGap) return x;
    if (room > bestRoom) { bestRoom = room; bestX = x; }
  }
  return bestRoom >= YUTA_SWORD_SPACE_MIN ? bestX : null;
}
// 真赝相爱：插满刀剑的废墟 —— 刀剑自地面缓缓升起，纯布景，不能拾取
function yutaDomainTick() { /* 刀剑现在是固定布景，不再动态生成 */ }
// ================= 术式模仿 · 三种术式 =================
// 雅各布天梯：从天而降的华丽金色光柱（三层光束 + 底部光环 + 碎光）
function holyPillar(x, w) {
  const fromY = -40, h = GROUND - fromY + 40;
  const col = yutaSpellCol('jaki');
  const wid = w || 46;
  // 三层光束：外层柔光最宽最淡，中层金色，内芯近白
  pillars.push({ x: x, y: fromY, w: wid * 2.3, h: h, t: 0, dur: 34, color: '#8a6a14', core: null });
  pillars.push({ x: x, y: fromY, w: wid * 1.35, h: h, t: 0, dur: 30, color: col, core: '#fffdf2' });
  pillars.push({ x: x, y: fromY, w: wid * 0.5, h: h, t: 0, dur: 26, color: '#fff6d0', core: '#ffffff' });
  // 落地处炸开的光环与上升的圣光碎屑
  fxRings.push({ x: x, y: GROUND - 6, t: 0, dur: 24, r0: 8, r1: 168, color: col, w: 6 });
  fxRings.push({ x: x, y: GROUND - 6, t: 0, dur: 32, r0: 6, r1: 120, color: '#ffffff', w: 3 });
  for (let i = 0; i < 44; i++) {
    const up = rnd() < 0.7;                      // 七成往上飘，三成下落
    particles.push({
      x: x + rand(-wid * 0.9, wid * 0.9), y: up ? rand(GROUND - 160, GROUND) : rand(fromY, GROUND * 0.6),
      vx: rand(-1.2, 1.2), vy: up ? rand(-3.6, -0.8) : rand(1.4, 4),
      t: 0, life: rand(16, 34), color: rnd() < 0.5 ? col : '#fffdf2', size: rand(2, 5)
    });
  }
  doFlash('#fff3c4', .24); doShake(7);
  sfx.domain();
}
// 雅各布天梯 · 落在敌人身上：打断并封禁反转术式 3 秒 + 圣光伤害（10% 最大生命 / 魔虚罗 50%）
function yutaJaki(e, isMaho) {
  const col = yutaSpellCol('jaki');
  // 六道金色光索：独立画在世界层之上（见 drawYutaFx），不再有天使之翼 / 光环 / 旧光柱
  yutaHalo.push({ e: e, x: e.x, y: e.y, h: e.h, t: 0, dur: 66, color: col });
  const hy = e.y - e.h / 2;
  // 落地只有一圈贴地冲击环
  floater(e.x, hy - 50, '雅各布天梯', col, 18);
  // 伤害 = 200 + 目标已损生命的 10%
  const lost = Math.max(0, (e.maxHp || 0) - e.hp);
  const dmg = Math.round(200 + lost * 0.10);
  if(e.key==='agito')hitAgito(e,dmg,'yuta_jaki');
  else if (isMaho) skillDamageMaho(dmg, 'yuta_jaki', {});
  else damageSukuna(dmg, 'yuta_jaki', 0, true, { ignoreLock: false });
  floater(e.x, hy - 72, '圣光 · ' + dmg + '（200 + 已损 10%）', col, 15);
  if (!isMaho && e.key!=='agito') {
    // 顺便把反转术式禁 5 秒
    sukuna.healPool = 0;
    sukuna.rctBlock = Math.max(sukuna.rctBlock || 0, YUTA_JAKI_RCT);
    floater(e.x, hy - 94, '反转术式 · 封禁 5 秒', '#8aff8a', 15);
  }
  doShake(9); sfx.cut();
}
// 咒言 · 定身：效果同束缚（完全无法操作），另配一套重力压制特效
// 返回 false = 这一发没压住（魔虚罗免疫控制）
function yutaBind(e, frames) {
  // 魔虚罗免疫控制：言灵压不住它 —— 不定身，也不给它挂重力压制线
  if (e === mahoraga) {
    // 咒言第一次压得住魔虚罗，第二次它就适应了
    if (mahoraga.adapted && mahoraga.adapted.kotodama) {
      floater(e.x, e.y - e.h - 34, '咒言 · 无效（已适应）', '#e8e0ff', 16);
      return false;
    }
    mahoraga.adapted = mahoraga.adapted || {};
    mahoraga.adapted.kotodama = true;
    turnAdaptWheel(mahoraga);
    floater(e.x, e.y - e.h - 34, '咒言 · 定身（首次）', '#e8e0ff', 16);
  }
  if (e === sukuna) {
    sukuna.kotodamaLock = Math.max(sukuna.kotodamaLock || 0, frames);
    sukuna.vx = 0;
    sukuna.attacking = 0; sukuna.telegraph = 0;
    sukuna.aiTimer = Math.max(sukuna.aiTimer, frames);
  } else if (e === mahoraga) {
    // 魔虚罗：第一次真正被压住（独立字段，不会被「免疫一切控制」的清零逻辑吃掉）
    mahoraga.kotodamaLock = Math.max(mahoraga.kotodamaLock || 0, frames);
    mahoraga.vx = 0;
  } else if (e) {
    e.paralyze = Math.max(e.paralyze || 0, frames);
    e.stun = Math.max(e.stun || 0, frames);
    e.vx = 0;
  }
  // 重力线条：一条独立的压制特效，持续到定身结束
  let found = null;
  for (const pr of yutaPress) if (pr.e === e) found = pr;
  if (found) { found.t = 0; found.dur = Math.max(found.dur, frames); }
  else yutaPress.push({ e: e, t: 0, dur: frames });
  return true;
}
// 咒言「不准动」：前方炸出大字的音浪（白色），全场敌人一起定身
// 咒言「不准动」：一口气喷出白色音浪 —— 浪里没有字，字要等浪打到人身上才出现
let yutaWave = null;         // { t, dur, hit }
function yutaKotodama() {
  yutaWave = { t: 0, dur: 34, hit: false };
  doFlash('#dfeaff', .16); doShake(10); sfx.domain();
  announce('咒言 · 不准动', '「—— 不准动。」', yutaSpellCol('kotodama'), 190);
}
function yutaWaveTick() {
  const w = yutaWave;
  if (!w) return;
  w.t++;
  // 浪头抵达目标：这一瞬间才定身、才浮现文字
  if (!w.hit && w.t >= 20) {
    w.hit = true;
    const col = yutaSpellCol('kotodama');
    const targets = [];
    // 隐身的暴君不在场上：咒言既伤不到也定不住
    if (sukuna && sukuna.hp > 0 && !tbossGhost(sukuna)) targets.push(sukuna);
    if (mahoraga && mahoraga.alive) targets.push(mahoraga);
    if(agitoTarget())targets.push(agitoTarget());
    for (const e of targets) {
      // 咒言现在带 150 点伤害（先结算，再判定定身）
      if (e === mahoraga) skillDamageMaho(YUTA_KOTODAMA_DMG, 'yuta_kotodama', {});
      else if(e.key==='agito')hitAgito(e,YUTA_KOTODAMA_DMG*playerDmgMult(),'yuta_kotodama');
      else skillDamage(YUTA_KOTODAMA_DMG, 'yuta_kotodama');
      if (!yutaBind(e, YUTA_BIND_FRAMES)) continue;
      yutaWords.push({ text: '不 准 动', x: e.x, y: e.y - e.h - 46, t: 0, dur: 74, color: col, dir: 1 });
      floater(e.x, e.y - e.h - 34, '定 身 3 秒', col, 17);
    }
    doFlash('#dfeaff', .3); doShake(15);
    for (let i = 0; i < 22; i++) {
      const a = rand(-1.3, 1.3), sp = rand(3, 12);
      particles.push({
        x: gojo.x + gojo.facing * 60 + rand(-10, 10), y: gojo.y - gojo.h * 0.62 + rand(-24, 24),
        vx: gojo.facing * Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.5,
        t: 0, life: rand(10, 22), color: rnd() < 0.5 ? '#ffffff' : '#dfeaff', size: rand(2, 4)
      });
    }
  }
  if (w.t > w.dur + 30) yutaWave = null;
}

// 宇守罗弹：向前射出一颗玻璃般透明的巨大光弹 —— 贯穿、强击飞
function yutaUsorodan() {
  const g = gojo;
  const col = yutaSpellCol('usorodan');                        // 宇守罗弹 = 紫
  const px = g.x + g.facing * 46, py = g.y - g.h * 0.55;
  const endX = clamp(px + g.facing * W, 30, W - 30);            // 射程：整个屏幕
  projectiles.push({
    type: 'yutaUsorodan', x: px, y: py, vx: g.facing * YUTA_ORB_SPEED, vy: 0,
    r: YUTA_ORB_R, t: 0, life: 900, hitS: 0, hitM: 0, endX: endX,
    dir: g.facing, hold: 0
  });
  // 出手几乎看不见：只有一圈被扭开的光
  burst(px, py, 14, '#ffffff', 5, 22);
  fxRings.push({ x: px, y: py, t: 0, dur: 20, r0: 8, r1: 96, color: '#ffffff', w: 2 });
  if (sfx && sfx.blink) sfx.blink();
  doShake(8);
  announce('宇守罗弹', '「—— 空间，会歪。」　看不见的扭曲碾过前方，贯穿一切。', '#e8eef8', 190);
}
// 流血：每 0.1 秒掉 2 点，持续 3 秒（共 30 跳）—— 流血期间敌人身上一直飞溅红色血沫
// （宿傩「捌」的流血走同一套框架，只是不跳字，见 applyBleedTo）
function yutaBleed(e) {
  applyBleedTo(e, 'yuta', false);
}
// 流血跳伤：每 0.1 秒一跳，共 30 跳；不到跳伤帧的时候也在持续喷血
function yutaBleedTick(e) {
  if (!e || e.hp <= 0 || !(e.bleedTicks > 0)) return;
  // 挂在敌人身上的红色血沫：每两帧溅一次，贯穿整个流血过程
  if (frame % 2 === 0) {
    const ax = rnd() < 0.5 ? -1 : 1;
    particles.push({
      x: e.x + rand(-16, 16), y: e.y - rand(8, Math.max(10, e.h - 2)),
      vx: ax * rand(0.8, 3.4), vy: -rand(0.6, 3.2), t: 0, life: rand(14, 30),
      color: rnd() < 0.45 ? '#8a0018' : '#c41030', size: rand(2, 4)
    });
  }
  e.bleedT++;
  if (e.bleedT < YUTA_BLEED_TICK) return;
  e.bleedT = 0;
  e.bleedTicks--;
  const kind = e.bleedKind || 'yuta';
  const btype = (kind === 'ryomen') ? 'ryomen_bleed' : 'yuta_bleed';
  // 乱斗：走统一的受击入口 —— 不能靠「e === sukuna」判断敌我（CAST 上下文在 tick 时未必成立，
  // 原来 A 侧中流血时 e 永远不等于 sukuna，伤害会落到 damageMahoraga 上，等于白挂）
  const bleedHit = () => {
    if (brawl()) brawlStrike(e, YUTA_BLEED, btype, 0, { noAmp: true });
    else if (e === sukuna) damageSukuna(YUTA_BLEED, btype, 0, true);
    else if(e.key==='agito')hitAgito(e,YUTA_BLEED,btype);
    else damageMahoraga(YUTA_BLEED, btype, true);
  };
  if (e.bleedSilent) mutedDamage(bleedHit); else bleedHit();
  if (e.hp <= 0) return;
  // 跳伤数字太密会糊住画面：每三跳报一次累计（宿傩的流血要求不跳字，见 bleedSilent）
  if (!e.bleedSilent && e.bleedTicks % 3 === 0) {
    floater(e.x + rand(-14, 14), e.y - e.h - 16, '-' + (YUTA_BLEED * 3), '#ff5a6a', 13);
  }
  for (let i = 0; i < 3; i++) {
    const a = rnd() * Math.PI * 2, sp = rand(1, 4);
    particles.push({
      x: e.x + rand(-14, 14), y: e.y - rand(6, Math.max(8, e.h)), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      t: 0, life: rand(12, 24), color: rnd() < 0.5 ? '#8a0018' : '#c41030', size: rand(2, 4)
    });
  }
}
// —— 突刺命中：固定 50 点，并填充一个储存术式（必须命中才填）——
function yutaQHit(e, isMaho) {
  const g = gojo;
  const col = '#a8d8ff';
  if(e.key==='agito')skillAgito(YUTA_Q_DMG,'yuta_q');
  else if (isMaho) skillDamageMaho(YUTA_Q_DMG, 'yuta_q', {}); else skillDamage(YUTA_Q_DMG, 'yuta_q');
  const hy = e.y - e.h / 2;
  fxRings.push({ x: e.x, y: hy, t: 0, dur: 20, r0: 6, r1: 98, color: col, w: 5 });
  for (let i = 0; i < 22; i++) {
    const a = rand(-1.1, 1.1), sp = rand(3, 12);
    particles.push({
      x: e.x + rand(-6, 6), y: hy + rand(-14, 14),
      vx: Math.cos(a) * sp * 0.5 + g.facing * Math.abs(Math.sin(a)) * sp,
      vy: Math.sin(a) * sp - 1.2, t: 0, life: rand(14, 30),
      color: rnd() < 0.5 ? '#ffffff' : col, size: rand(2, 5)
    });
  }
  floater(e.x, hy - 44, '突 刺', col, 18);
  doShake(8); sfx.cut();
  // 命中才会填充术式：一次突刺只填一个，贯穿命中多个目标也不重复填
  if (!g.yutaQFilled) {
    g.yutaQFilled = true;
    yutaStorePush(null, false);
  }
}
// —— 袈裟斩命中：固定 60 点 + 流血（每 0.1 秒 2 点、持续 3 秒）+ 红色血沫 ——
function yutaEHit(e, isMaho) {
  const g = gojo;
  const col = '#a8d8ff';
  const hy = e.y - e.h / 2;
  if(e.key==='agito')skillAgito(YUTA_E_DMG,'yuta_e');
  else if (isMaho) skillDamageMaho(YUTA_E_DMG, 'yuta_e', {}); else skillDamage(YUTA_E_DMG, 'yuta_e');
  floater(e.x, hy - 46, '袈 裟 斩', col, 18);
  doShake(9); sfx.cut();
  for (let i = 0; i < 26; i++) {
    const a2 = rand(-1.5, 0.4), sp2 = rand(3, 14);
    particles.push({
      x: e.x + rand(-10, 10), y: hy + rand(-14, 14),
      vx: g.facing * Math.cos(a2) * sp2, vy: Math.sin(a2) * sp2 - 1.6,
      t: 0, life: rand(16, 36), color: rnd() < 0.5 ? '#c41030' : '#8a0018', size: rand(2, 6)
    });
  }
}
// ================= 终结技 · 纯爱大炮 =================
// 表现沿用鹿紫云一的「幻兽琥珀冲击波」：同样的锥形光束与电弧丝，
// 换成里香与乙骨的青白色；持续压制与伤害判定一并照搬。
function firePurityBeam() {
  const g = gojo, dir = g.facing;
  // 炮口就是里香的嘴：横向位置按她此刻的俯身角度换算，纵向一律用「冲击波同款」高度
  // （里香的俯角在 yutaCannon 里已经反解成正好把嘴压在这个高度上）
  const mouth = rikaMouthWorld();
  const by = beamMuzzleY(g);
  BEAMS.push({
    kind: 'purity', startFrame: battleFrame,
    t: 0, dur: PURITY_DUR, dir: dir,
    y: by,
    x0: mouth.x + dir * 10,
    x1: dir > 0 ? W + 60 : -60,
    shot: 0,
    cut: 0, clashing: false, done: false,
    total: PURITY_TOTAL * playerDmgMult(),   // 整炮标称总伤（随伤害加成走）
    acc: 0, dealt: 0, dealtM: 0, hitFoe: false,
    closeDomain: true,        // 这一炮放完 → 收束「这具身体」的真赝相爱（镜面局各算各的）
    owner: g,
  });
  rikaShow = Math.max(rikaShow, PURITY_DUR + 24);
  // 纯爱炮期间领域保持开着；等炮彻底放完再收束（见 purityBeamTick）
  doFlash('#e2ccff', .85); doShake(20); slowmo = 0.45;
  const eye = rikaWorkshopEye(g, by);
  burst(eye ? eye.x : mouth.x + dir * 10, by, 60, '#c07aff', 11, 70);
  announce('纯 爱 大 炮', '「我们可是纯爱。」', '#c07aff', 190);
  sfx.purple();
}
function purityHits(b, e) {
  if (!b || !e) return false;
  const lo = Math.min(b.x0, b.x1), hi = Math.max(b.x0, b.x1);
  return e.x > lo - 30 && e.x < hi + 30 && Math.abs((e.y - e.h / 2) - b.y) < PURITY_HALF + e.h * 0.35;
}
function purityBeamTick(b) {
  const g = gojo;
  if (!b || b.done) return;
  b.t++;
  g.blinkInvuln = Math.max(g.blinkInvuln, 2);      // 开炮全程无敌
  g.vx = 0;
  const pushed = [];
  // 对波期间：炮身顶在中间，谁也照不到谁
  if (!b.clashing) {
  if (sukuna.hp > 0 && !tbossGhost(sukuna) && purityHits(b, sukuna)) pushed.push(sukuna);
  if (mahoraga && mahoraga.alive && purityHits(b, mahoraga)) pushed.push(mahoraga);
  if(agitoTarget()&&purityHits(b,agitoTarget()))pushed.push(agitoTarget());
  }
  // 只有「正在被炮火顶着」的目标才被压制：每帧续期，炮一停就自然解除
  for (const e of pushed) {
    e.beamLock = 3;                                 // 压制：无法出手，只能原地颤抖着硬顶
    e.attacking = 0; e.telegraph = 0;
    e.facing = g.x >= e.x ? 1 : -1;
    e.vx = b.dir * (e === sukuna ? BEAM_PUSH_SPD : BEAM_PUSH_MAHO);
    if (rnd() < BEAM_LIFT_CHANCE) e.vy = Math.min(e.vy, BEAM_LIFT_VY);
    if (e === mahoraga) e.stun = Math.max(e.stun || 0, 6);   // 连魔虚罗也被顶住，没法绕回炮口
  }
  // 伤害频率与夏油杰「极之番」一致：把 510 摊到每一帧累积结算（不再 0.3 秒一跳）
  b.acc += (b.total || PURITY_TOTAL * playerDmgMult()) / b.dur;
  const n = Math.floor(b.acc);
  if (n > 0) {
    b.acc -= n;
    if (!b.clashing) {
      if (sukuna.hp > 0 && !tbossGhost(sukuna) && purityHits(b, sukuna)) {
        const wheel=sukuna.abyss&&sukuna.abyss.wheel;
        const applied=damageSukuna(n,'yuta_rika',0,false,{purityShot:b})||0;
        b.dealt+=wheel?Math.max(applied,n):applied; // 收尾补伤不能把法轮减掉的部分补回去
        b.hitFoe = true;
      }
      if(agitoTarget()&&pushed.includes(agitoTarget()))hitAgito(agitoTarget(),n,'yuta_rika');
      if (mahoraga && mahoraga.alive && purityHits(b, mahoraga)) {
        b.dealtM += damageMahoraga(n, 'yuta_rika', true) || 0;
      }
    }
  }
  if (!b.clashing && (b.t % PURITY_FX_TICK) === 1) {
    doShake(5);
    for (let i = 0; i < 8; i++) {
      const px = rand(Math.min(b.x0, b.x1), Math.max(b.x0, b.x1));
      particles.push({
        x: px, y: b.y + rand(-PURITY_HALF, PURITY_HALF),
        vx: b.dir * rand(1, 5), vy: rand(-3, 3), t: 0, life: rand(10, 24),
        color: rnd() < 0.5 ? '#c07aff' : '#f0dcff', size: rand(2, 6)
      });
    }
  }
  if (b.t >= b.dur) {
    // 收炮：把压制一并撤掉 —— 没被顶着的人立刻就能还手
    b.done = true;
    // 记账补齐：整炮总伤保持 510（被锁血 / 短暂脱离光束的帧也补回来，与极之番同款）
    if (b.hitFoe && sukuna && sukuna.hp > 0) {
      const rest = Math.round((b.total || PURITY_TOTAL * playerDmgMult()) - b.dealt);
      if (rest > 0) damageSukuna(rest, 'yuta_rika',0,false,{purityShot:b});
    }
    if (mahoraga && mahoraga.alive && b.dealtM > 0) {
      const restM = Math.round((b.total || PURITY_TOTAL * playerDmgMult()) - b.dealtM);
      if (restM > 0) damageMahoraga(restM, 'yuta_rika', true);
    }
    // 纯爱炮放完了，这时候真赝相爱才开始收束
    if (b.closeDomain) {
      b.closeDomain = false;
      for (const dd of domains) {
        if (dd.type === 'yuta') { dd.dur = Math.min(dd.dur, dd.t + YUTA_DOM_OUT); break; }
      }
      if (gojo.trueDomain > 0) gojo.trueDomain = 0;
    }
    if (sukuna) sukuna.beamLock = 0;
    if (mahoraga) mahoraga.beamLock = 0;
  }
}
// Q · 突刺 —— 无敌突进 50 点伤害，并立刻填充一个储存术式
function yutaQ() {
  const g = gojo;
  setCd('q', g.cdMax.q);
  const col = '#a8d8ff';
  g.dash = YUTA_Q_FRAMES; g.dashDir = g.facing;              // 距离已在常量里减半
  g.dashHitS = false; g.dashHitM = false;
  g.dashHitAgi=false;g.yutaDashKind = 'q';
  g.vx = 0; g.vy = 0;
  g.blinkInvuln = Math.max(g.blinkInvuln, YUTA_Q_FRAMES + 8);   // 冲刺全程无敌
  burst(g.x - g.facing * 16, g.y - g.h / 2, 18, col, 7);
  fxRings.push({ x: g.x - g.facing * 18, y: g.y - g.h / 2, t: 0, dur: 16, r0: 4, r1: 48, color: col, w: 4 });
  doShake(5);
  announce('突刺', '「—— 一寸长，一寸强。」', col, 70);
  sfx.melee();
  g.yutaQFilled = false;                                      // 这一发还没填过术式：命中才填
}
// E · 袈裟斩 —— 踏步挥砍 60 点伤害 + 流血（每 0.1 秒 2 点，3 秒）
function yutaE() {
  const g = gojo;
  setCd('e', g.cdMax.e);
  const col = '#a8d8ff';
  g.dash = YUTA_E_FRAMES; g.dashDir = g.facing;
  g.dashHitS = false; g.dashHitM = false;
  g.yutaDashKind = 'e';
  g.vx = 0; g.vy = 0;
  g.blinkInvuln = Math.max(g.blinkInvuln, YUTA_E_FRAMES + 6);
  slashes.push({ type: 'tojiSlash', x: g.x + g.facing * 34, y: g.y - g.h / 2, dir: g.facing, t: 0, dur: 14 });
  burst(g.x + g.facing * 26, g.y - g.h / 2, 16, col, 6);
  fxRings.push({ x: g.x + g.facing * 26, y: g.y - g.h / 2, t: 0, dur: 14, r0: 4, r1: 40, color: col, w: 3 });
  doShake(5);
  announce('袈裟斩', '「—— 斩。」', col, 70);
  sfx.cut();
}
// F · 术式模仿 —— 消耗一个储存术式蓄力发动；没有储存术式时封禁，本身冷却 8 秒
function yutaF() {
  const g = gojo;
  if (!yutaFReady()) {                                       // 封禁（useSkill 里也会拦一道）
    floater(g.x, g.y - g.h - 30, '术式模仿 · 封禁中', '#7fa8c8', 15);
    return;
  }
  setCd('f', g.cdMax.f);                                      // 8 秒冷却
  const kind = g.yutaStore.shift();
  g.yutaCast = kind;
  const col = yutaSpellCol(kind);
  // 每种术式蓄力不同，真赝相爱之内蓄力速度翻倍
  const baseChg = YUTA_F_CHARGE_BY[kind] || YUTA_F_CHARGE;
  const chg = inYutaDomain() ? Math.round(baseChg / 2) : baseChg;
  startCharge('f', chg, '术式模仿 · ' + yutaSpellName(kind),
    '「—— 借你的术式一用。」', col);
}
// F 蓄力完成：按锁定的术式打出对应效果
function yutaFireF() {
  const g = gojo;
  const kind = g.yutaCast;
  g.yutaCast = null;
  if (!kind) return;                                         // 兜底：没有锁定则不发射
  if (kind === 'kotodama') yutaKotodama();
  else if (kind === 'usorodan') yutaUsorodan();
  else if (kind === 'jaki') yutaJakiTargets();
}
// 先点名存活的颚吐，防止同帧其他目标跨阶段或被祓除后漏掉它。
function yutaJakiTargets() {
  let hit = false;
  if(agitoTarget()){yutaJaki(agitoTarget(),false);hit=true;}
  if (sukuna && sukuna.hp > 0 && !tbossGhost(sukuna)) { yutaJaki(sukuna, false); hit = true; }
  if (mahoraga && mahoraga.alive) { yutaJaki(mahoraga, true); hit = true; }
  if (hit) announce('雅各布天梯', '「—— 从天而降的光。」　反转术式被封死 5 秒。', yutaSpellCol('jaki'), 190);
}
// R · 领域展开 · 真赝相爱 —— 插满刀剑的废墟，模仿者储术速度翻倍
function yutaR() {
  const g = gojo;
  setCd('r', g.cdMax.r);
  yutaClearDomain();
  g.yutaCannon = false;                                      // 新的一场领域：终结技重新可用
  doFlash('#a8d8ff', .32); doShake(11);   // 闪白压淡一点，别盖住领域从一个点展开的过程
  if (sukuna.domainActive > 0) {
    clashDomain('「真赝相爱」与「伏魔御厨子」互相削磨 —— 双领域同时崩解！', { seal: 300 });
    g.trueDomain = YUTA_DOMAIN_DUR;
  } else {
    g.trueDomain = YUTA_DOMAIN_DUR;
    domains.push({ type: 'yuta', t: 0, dur: YUTA_DOMAIN_DUR + 20, intro: 40, owner: g, cast: CAST || null });
    announce('领域展开 · 真赝相爱', '插满刀剑的废墟在脚下铺开 —— 模仿者的速度，翻倍。', '#a8d8ff', 210);
    sfx.domain(); sfx.domainIn();
  }
  g.yutaTimer = Math.min(g.yutaTimer, yutaMimicPeriod());     // 展开瞬间按加速后的节奏重排
}
// R 二段 · 终结技「纯爱大炮」—— 领域期间再按一次 R，里香完全显形抱住乙骨开炮
function yutaCannonMatchSpent(f) {
  return brawl() && !HY_DUEL.on && brawlOnceUsed(f, 'yutaCannon');
}
function yutaCannonLocked(f, slot) {
  return f.key === 'yuta' && slot === 'r' && f.trueDomain > 0 && yutaCannonMatchSpent(f);
}
function yutaCannon() {
  const g = gojo;
  if (g.trueDomain <= 0) return;
  if (g.yutaCannon || yutaCannonMatchSpent(g)) {
    floater(g.x, g.y - g.h - 30, yutaCannonMatchSpent(g) ? '纯爱大炮 · 本场已用' : '纯爱大炮 · 本场领域已放', '#8fb8d8', 15);
    return;
  }
  if (g.charging > 0 || beamOf(g, 'purity')) return;
  g.yutaCannon = true;
  if (brawl() && !HY_DUEL.on) brawlMarkOnce(g, 'yutaCannon');
  beamStance(g);                                              // 纯爱大炮同样只在地面开
  // 里香同步进入纯爱炮动作：蓄力时长 = 炮的蓄力帧数，喷射时长 = 炮身持续帧数
  // 第三个参数是俯角：反解成「嘴正好落在冲击波炮口高度上」的那个角度
  rikaAnimOf(g).startBeam(YUTA_CANNON_CHARGE / 60, PURITY_DUR / 60, rikaBowForBeam(g));
  startCharge('r', YUTA_CANNON_CHARGE, '终结技 · 纯爱大炮', '「忧太，交给我。」', '#a8d8ff');
}
// 纯爱炮蓄力完成：开炮（领域继续走，不再提前结束）
function yutaFireR() {
  const g = gojo;
  if (!g.yutaCannon) return;                                 // 兜底：没有锁定则不发射
  if (g.charging > 0) return;
  firePurityBeam();
}
// J · 太刀斩击 —— 普攻一段，没有特殊效果
function yutaJ() {
  const g = gojo;
  setCd('atk', g.cdMax.atk);
  const hx = g.x + g.facing * 34, hy = g.y - g.h / 2;
  slashes.push({ type: 'punch', x: hx, y: hy, dir: g.facing, t: 0, dur: 10, hitDone: {}, color: '#a8d8ff' });
  sfx.melee();
}
function yutaBlink() {
  setCd('blink', gojo.cdMax.blink);
  blinkMove(230, 24, 95, '#a8d8ff', '里香转移');
  gojo.blinkBuff = 60;
}
