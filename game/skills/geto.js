/* ============================================================================
   ★ 夏油杰 · 咒灵操术 ★
   ----------------------------------------------------------------------------
   被动「百鬼夜行」：不需要资源，四个技能各召各的咒灵。
   Q 漩涡 / E 裂口女 / F 虹龙 / R 极之番·漩涡。
   召唤物全部走 gtUnits 一张表，tick 与绘制都是这一个入口。
   ============================================================================ */
// 5 格「咒灵玉」：漩涡 1 格 / 裂口女 2 格 / 虹龙 3 格
// 召唤物全部无限持续、全程无敌；虹龙召出时会自动收回其余咒灵。
const GT = {
  slots: 5,
  // ---- Q · 漩涡（1 格）----
  vortexCd: 60,          // 1 秒（离场不计，施放即转）
  vortexBack: 108,       // 固定落在夏油杰身后这么远（面朝方向的反侧）
  vortexHigh: 156,       // 漩涡最低离地高度：悬在身后上方，不贴地也不顶头
  vortexGap: 84,         // 漩涡之间的最小中心距（绝对不重叠）
  laserEvery: 45,        // 每 0.75 秒射出一道蓝激光
  laserDmg: 5,
  laserHeal: 2,          // 鱿鱼吸血：每命中一次给夏油杰回 2 血
  laserSpd: 15,
  laserLen: 96,          // 长条鱿鱼的长度（判定用）
  laserDraw: 0.74,       // 鱿鱼的绘制缩放（只是看着变小，判定仍按 laserLen 算）
  // ---- E · 裂口女（2 格）----
  ripperCd: 720,         // 12 秒（在场不计冷却，离场才开始转）
  // 裂口女只打一记登场斩，之后罩子纯防御（不再有减速 / 刀光 / 持续伤害）
  ripperHit: 150,        // 登场那一斩：对场上每名敌人各结算 150 点（一次性）
  ripperBind: 60,        // 登场斩之后的定身：1 秒
  ripperDomeR: 150,      // 简易领域半径（以她为中心、扣在地上的半球罩）
  ripperIntro: 34,       // 登场：整屏阴冷滤镜向内收拢的帧数（她在这段时间里渐渐显形）
  ripperDomeDur: 360,    // 简易领域寿命：6 秒（360 帧）—— 从登场那一刻就开始算，到点必崩
  lockHold: 180,         // 游云锁定：命中的目标被打上标记 3 秒，在场咒灵优先集火它
                         // ★ 必须与百鬼夜行同寿（都是 180 帧）—— 原来写 300，buff 结束后宿傩身上还挂 2 秒红印
  resonSpd: 1.5,         // 百鬼夜行：全队咒灵攻速 ×1.5（提示文案不写倍率）
  // ---- F · 虹龙（3 格）----
  dragonCd: 900,         // 15 秒（在场不计冷却，离场才开始转）
  sacPenalty: 480,       // 被极之番献祭：在原冷却上额外 +8 秒惩罚
  dragonDmg: 200,        // 一趟冲撞从头到尾贯穿目标的合计伤害（120 → 180 → 200）
  // 航道不再是固定跑道：每一趟都现算（画面外/地底进出），节奏固定 3 秒一趟
  // ---- R · 极之番·漩涡 ----
  rCharge: 60,           // 1 秒霸体蓄力
  rDur: 300,             // 大炮持续 5 秒
  rDmgRipper: 480,       // 献祭裂口女
  rDmgDragon: 800,       // 献祭虹龙
  rEndDmg: 120,          // 光束收尾的全屏冲击波追加伤害
};
let gtUnits = [];
let gtSeq = 0;

// 咒灵吸血：命中时给召唤者回血（满血 / 已阵亡时不回，返回实际回血量）
function gtHealOwner(owner, n) {
  if (!owner || !(n > 0) || owner.hp <= 0 || owner.hp >= owner.maxHp) return 0;
  const before = owner.hp;
  owner.hp = Math.min(owner.maxHp, owner.hp + n);
  const got = owner.hp - before;
  // 蓝激光回血很碎（每只 0.75 秒 2 点），飘字节流到 0.3 秒一次，免得满屏 +2
  if (got > 0 && (owner.gtHealFxAt === undefined || frame - owner.gtHealFxAt >= 18)) {
    owner.gtHealFxAt = frame;
    floater(owner.x + rand(-10, 10), owner.y - owner.h - 24, '+' + Math.round(got), '#8fd8ff', 14);
  }
  return got;
}
function gtSlotCost(u) { return u.kind === 'vortex' ? 1 : u.kind === 'ripper' ? 2 : u.kind === 'dragon' ? 3 : 0; }
function gtIsSummon(u) { return u.kind === 'vortex' || u.kind === 'ripper' || u.kind === 'dragon'; }
// 已占用的咒灵玉
function gtSlotsUsed(owner) {
  let n = 0;
  for (const u of gtUnits) {
    if (!gtIsSummon(u) || u.dead) continue;
    if (owner && u.owner !== owner) continue;
    n += gtSlotCost(u);
  }
  return n;
}
function gtFreeSlots(owner) { return Math.max(0, GT.slots - gtSlotsUsed(owner)); }
function gtOnField(owner, kind) {
  for (const u of gtUnits) if (!u.dead && u.kind === kind && (!owner || u.owner === owner)) return u;
  return null;
}
// 场上咒灵数量（HUD 用）
function gtSummonCount(owner) {
  let n = 0;
  for (const u of gtUnits) if (gtIsSummon(u) && !u.dead && (!owner || u.owner === owner)) n++;
  return n;
}
// 咒灵离场（收回 / 被顶掉 / 献祭）时才进入冷却；在场期间冷却不转
function gtUnitLeaveCd(u, penalty) {
  const owner = u && u.owner;
  if (!owner || !owner.cds) return;
  const slot = u.kind === 'vortex' ? 'q' : u.kind === 'ripper' ? 'e' : u.kind === 'dragon' ? 'f' : null;
  if (!slot) return;
  const base = u.kind === 'vortex' ? GT.vortexCd : u.kind === 'ripper' ? GT.ripperCd : GT.dragonCd;
  const frames = base + (penalty || 0);
  if (owner === gojo) setCd(slot, frames);
  else owner.cds[slot] = Math.max(1, frames);
}
// 被极之番献祭的咒灵：该召唤键本局永久封禁（不可逆，重开才恢复）
function gtSealSkill(u) {
  const owner = u && u.owner;
  const slot = u && (u.kind === 'vortex' ? 'q' : u.kind === 'ripper' ? 'e' : u.kind === 'dragon' ? 'f' : null);
  if (!owner || !slot) return;
  if (!owner.sacSealed) owner.sacSealed = {};
  if (owner.sacSealed[slot]) return;
  owner.sacSealed[slot] = true;
  // 乱斗：封禁要跨小局保留（整场 3v3 都不恢复），按阵营 + 角色记，换人上场不误封
  if (brawl() && (owner === A || owner === B)) {
    const side = owner === A ? 'A' : 'B';
    if (!BRAWL.sealed) BRAWL.sealed = { A: {}, B: {} };
    if (!BRAWL.sealed[side][owner.key]) BRAWL.sealed[side][owner.key] = {};
    BRAWL.sealed[side][owner.key][slot] = true;
  }
  const name = slot === 'q' ? '咒灵操术' : slot === 'e' ? '裂口女' : '虹龙';
  if (owner === gojo) {
    floater(owner.x, owner.y - owner.h - 30, '「' + name + '」已被献祭 · 本局封禁', '#b49cff', 15);
    announce('献祭', '「' + name + '」再也回不来了', '#b49cff', 90);
  }
}
// 召出后的「防误触」锁定：这段时间内再按同一个键不会把刚召出来的咒灵收回去
function gtLockRecall(owner, slot, frames) {
  if (!owner || !owner.cds) return;
  if (owner === gojo) setCd(slot, frames);
  else owner.cds[slot] = Math.max(owner.cds[slot] || 0, frames);
}
// 技能栏文案：咒灵在场时，E / F 显示「收回」
function gtSkillName(owner, slot, fallback) {
  if (owner && owner.key === 'geto' && gtOnField(owner, slot === 'e' ? 'ripper' : 'dragon')) return '收回';
  return fallback;
}
// 收回一只（带消散特效）
function gtRecallUnit(u, penalty) {
  const i = gtUnits.indexOf(u);
  if (i < 0) return;
  gtUnits.splice(i, 1);
  gtUnitLeaveCd(u, penalty);
  const y = u.kind === 'ripper' ? GROUND - 52 : u.y;
  burst(u.x, y, 10, '#c8b0e0', 4, 30);
  fxRings.push({ x: u.x, y, t: 0, dur: 16, r0: 6, r1: 54, color: '#c8b0e0', w: 2 });
}
// 腾出 need 格：按「最便宜、最旧」的顺序自动收回
function gtMakeRoom(owner, need) {
  let guard = 0;
  while (gtFreeSlots(owner) < need && guard++ < 8) {
    let pick = null;
    for (const u of gtUnits) {
      if (!gtIsSummon(u) || u.dead || u.owner !== owner) continue;
      if (!pick || gtSlotCost(u) < gtSlotCost(pick) ||
          (gtSlotCost(u) === gtSlotCost(pick) && u.seq < pick.seq)) pick = u;
    }
    if (!pick) break;
    gtRecallUnit(pick);
  }
}
// 简易领域：以裂口女为中心的半球罩（半径 150，扣在地上）
// owner 可选：只认属于某人的那一只罩（乱斗里两边可能各有一只裂口女）
// 成型后站在罩内的施术者一方「万法不侵」（玩家侧见 playerHitRaw 的无敌判定），
// 敌方必中斩不在罩内生成，敌人进不来、敌方弹道也会被罩壁碾碎。
// intro 期间（滤镜还在收拢、她正在显形）罩子尚未成型：斩先落，罩后成。
function gtSimpleDomainAt(x, y, owner) {
  for (const u of gtUnits) {
    if (u.kind !== 'ripper' || u.dead || u.intro > 0) continue;
    if (owner && u.owner !== owner) continue;
    const dx = x - u.x, dy = (y === undefined ? u.y : y) - u.y;
    if (dx * dx + dy * dy <= GT.ripperDomeR * GT.ripperDomeR) return u;
  }
  return null;
}
function gtInSimpleDomain(x, y) {
  if (gtSimpleDomainAt(x, y)) return true;
  return [A, B].some(f => miwaDomainActive(f)
    && Math.hypot(f.x - x, f.y - f.h / 2 - y) <= MIWA_DOMAIN_RADIUS);
}
// 施术者是不是玩家本人（乱斗里 AI 侧不蓄力，直接瞬发）
function gtHuman(g) { return !brawl() || g === A; }
// 百鬼夜行：近战命中宿傩 → 全部在场咒灵攻速提升，持续 3 秒（重复命中刷新）
function gtResonanceProc(g) {
  if (!g) return;
  g.gtResonT = 180;
  floater(g.x, g.y - g.h - 34, '百鬼夜行 · 攻速提升', '#ffd76a', 15);
  fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 18, r0: 8, r1: 72, color: '#b49cff', w: 3 });
}

// 游云命中 → 给目标打上「锁定」标记：在场咒灵优先集火它。
// ★ 标记寿命 = 百鬼夜行那 3 秒（两者都是 180 帧，且同一帧被刷新），一起亮、一起灭。
//   曾经写死 300 帧（5 秒），buff 结束后宿傩身上还挂着红色咒印 2 秒，看着像「效果没了标记没清」。
//   代价：集火窗口跟着从 5 秒缩到 3 秒 —— 这是用户要的（印记属于百鬼夜行的表现）。
function gtLockOn(g, t) {
  if (!g || !t || t.hp <= 0) return;
  const fresh = !(t.gtLockT > 0);          // 只在「刚锁上」那一下给反馈，连打不会一直闪
  // ★ 同一时刻只允许一个锁定标记：锁新目标时把别人身上残留的旧标记就地清掉。
  //   原来各打各的 —— 普攻一发同时扫到宿傩和魔虚罗，两人就双双挂红印、咒灵分兵，等于锁定失效。
  for (const e of mgFoesOf(g)) {
    if (!e || e === t || !(e.gtLockT > 0)) continue;
    e.gtLockT = 0;
    e.gtLockMax = 0;
  }
  t.gtLockT = GT.lockHold;
  t.gtLockMax = GT.lockHold;
  t.gtLockBy = g;
  if (fresh) {
    floater(t.x, t.y - t.h - 30, '锁定', '#b49cff', 15);
    fxRings.push({ x: t.x, y: t.y - t.h / 2, t: 0, dur: 16, r0: 62, r1: 18, color: '#b49cff', w: 3 });
  }
}
// 锁定候选的距离（平方，越小越近）：施术者胸口 ↔ 目标胸口
function gtLockGap(g, t) {
  const dx = t.x - g.x, dy = (t.y - t.h / 2) - (g.y - g.h / 2);
  return dx * dx + dy * dy;
}
// 当前被锁的敌人（咒灵选目标时排在最前）
function gtLockedFoe(owner) {
  for (const e of mgFoesOf(owner)) {
    if (e && e.hp > 0 && e.gtLockT > 0) return e;
  }
  return null;
}
function gtTickLock() {
  for (const e of mgFoesOf(gojo)) {
    if (e && e.gtLockT > 0) e.gtLockT--;
  }
}

// ---------- 技能 ----------
// 普攻 · 咒灵「蠕虫」：袖口钻出一只环节蠕虫向前刺出。
// 判定长度由 sl.r / sl.ry 单独指定（见 tickSlashes 的 punch 分支）：
// 圆心前移到 reach/2，所以背后不再有判定，触及距离 = reach（其他角色 34+42=76，3 倍 = 228）。
// 普攻 · 蜈蚣群：身后浮出一排蜈蚣尾巴，随机一条绕到身前刺出。
// 判定由 sl.r / sl.ry 单独指定（见 tickSlashes 的 punch 分支）：
// 圆心前移到 reach/2，所以背后不再有判定，触及距离 = reach（其他角色 34+42=76，3 倍 = 228）。
const GETO_CENTI = { reach: 228, root: 26, dur: 28, tails: 3, back: 92, hitAt: 15 };
function getoJ() {
  const g = gojo;
  setCd('atk', g.cdMax.atk);
  const hy = g.y - g.h * 0.55;
  // 伤害由 tickSlashes 结算
  slashes.push({
    type: 'punch', x: g.x + g.facing * GETO_CENTI.reach * 0.5, y: hy,
    dir: g.facing, t: 0, dur: GETO_CENTI.dur, hitDone: {}, color: '#b49cff',
    centi: 1, r: GETO_CENTI.reach * 0.62, ry: ATK_DY * 1.4,
    hitAt: GETO_CENTI.hitAt,                       // 动画 38 帧，刺到底才判定，不能一抬手就打中人
    gx: g.x, sx: g.x - g.facing * GETO_CENTI.root, sy: hy,
    idx: Math.floor(rnd() * GETO_CENTI.tails),      // 这次轮到哪一条出击
  });
  // 起手：身后漩涡里被挤出来的一撮暗红烟气
  const px = g.x - g.facing * GETO_CENTI.back;
  for (let i = 0; i < 6; i++) {
    particles.push({
      x: px + rand(-26, 26), y: GROUND - rand(0, 18),
      vx: rand(-0.8, 0.8), vy: -rand(0.5, 1.9), t: 0, life: rand(10, 18),
      color: rnd() < 0.35 ? '#ff9a7a' : '#c9322a', size: rand(1.4, 2.8),
    });
  }
  sfx.melee();
}
// Q · 召唤 1 只漩涡（占 1 格）；咒灵玉满格时不再召
function getoQ() {
  const g = gojo;
  if (gtFreeSlots(g) < 1) {
    floater(g.x, g.y - g.h - 30, '咒灵玉已满（' + gtSlotsUsed(g) + ' / ' + GT.slots + '）', '#c8b0e0', 14);
    return;
  }
  setCd('q', GT.vortexCd);
  // 找一处不会和已有漩涡叠在一起的位置
  // 固定落在夏油杰身后（面朝方向的反侧）：三处固定槽位循环使用，挤不下就整排上抬
  const backX = clamp(g.x - g.facing * GT.vortexBack, 60, W - 60);
  const VOFF = [[0, 0], [88, 18], [176, 2]];        // [身后的深度, 额外抬高]
  let x = backX, y = GROUND - GT.vortexHigh;
  for (let tries = 0; tries < 24; tries++) {
    const s = tries % 3;
    const lift = Math.floor(tries / 3) * 96;         // 贴墙挤成一团时，整排往上再抬一层
    x = clamp(backX - g.facing * VOFF[s][0], 60, W - 60);
    y = GROUND - (GT.vortexHigh + VOFF[s][1] + lift);
    let ok = true;
    for (const u of gtUnits) {
      if (u.kind !== 'vortex' || u.dead) continue;
      if (Math.hypot(x - u.x, y - u.y) < GT.vortexGap) { ok = false; break; }
    }
    if (ok) break;
  }
  gtUnits.push({
    kind: 'vortex', owner: g, cast: null, seq: ++gtSeq,
    x, y, dir: g.facing, t: 0, shotT: 0, spin: 0, dead: false,
  });
  fxRings.push({ x, y, t: 0, dur: 18, r0: 4, r1: 46, color: '#6fc8ff', w: 3 });
  burst(x, y, 8, '#b49cff', 3, 22);
  sfx.charge();
}
// E · 召唤 / 收回裂口女（占 2 格）
function getoE() {
  const g = gojo;
  const cur = gtOnField(g, 'ripper');
  if (cur) {                                  // 已在场 → 收回，腾出 2 格
    gtRecallUnit(cur);
    announce('裂口女', '「——回来吧。」', '#d8b0d0', 80);
    return;
  }
  gtMakeRoom(g, 2);                           // 位置不够：按最便宜、最旧自动收回
  const f = mgNearestFoe(g, g.x);
  const dir = f ? (f.x >= g.x ? 1 : -1) : g.facing;
  const x = clamp(g.x + dir * 70, 90, W - 90);
  const u = {
    kind: 'ripper', owner: g, cast: null, seq: ++gtSeq,
    x, y: GROUND, dir, t: 0, intro: GT.ripperIntro, lifeT: 0, dead: false,
  };
  gtUnits.push(u);
  gtLockRecall(g, 'e', 60);                   // 1 秒内不能立刻收回，避免手快误触
  // ---- 登场斩：两道交叉的斩痕从她身前撕过去 → 150 伤 + 定身 1 秒 ----
  // 这一斩属于「登场」本身：滤镜刚开始收拢、她还在雾里显形，先斩、后成罩。
  // 罩子成型之后她不再有任何攻击手段 —— 简易领域只负责扛对面的领域。
  const aim = (f && f.hp > 0) ? f : null;
  const ax = aim ? aim.x : x + dir * 90;
  const ay = aim ? (aim.y - aim.h * 0.5) : (GROUND - 60);
  for (const a0 of [-0.72, 0.86]) {           // 一记斜劈 + 一记反手，交叉成「裂口」
    const dx = Math.cos(a0), dy = Math.sin(a0);
    slashes.push({
      type: 'ryoCut', t: 0, dur: 26, delay: a0 < 0 ? 0 : 5,
      x0: ax - dx * 1400, y0: ay - dy * 1400, x1: ax + dx * 1400, y1: ay + dy * 1400,
      cx: ax, cy: ay, jx: 0, jy: 0, ang: a0, cast: { caster: g, target: aim || sukuna },
      dmg: 0, hitR: -1, hitDone: 1, dmgType: 'geto_e',   // 纯刀光：hitR=-1 → 永不结算（伤害下面直接给）
    });
  }
  for (const e of mgFoesOf(g)) {
    if (!e || e.hp <= 0) continue;
    mgStunFoe(e, GT.ripperBind);                                     // 定身 1 秒（不能动、不能出手）
    // 裂口女专属：只有这一记定身会让御厨子的必中斩停摆（普通眩晕已不再停斩）
    e.ripperLock = Math.max(e.ripperLock || 0, GT.ripperBind);
    mgDamage(u.owner, e, GT.ripperHit, 'geto_e');                    // 150 伤（会跳数字）
    floater(e.x, e.y - e.h - 44, '裂口 · 斩', '#a9ded4', 17);
    fxRings.push({ x: e.x, y: e.y - e.h / 2, t: 0, dur: 20, r0: 6, r1: 72, color: '#a9ded4', w: 3 });
  }
  // 登场斩的余波：一刀横扫整块战场 —— 此刻天上飞着的弹道、伏魔御厨子已经生成还没落下的斩击，
  // 一并碾碎（只在这一下，之后飞进来的照常飞）。判定是全屏，不再只看她脚下那个圆：
  // 她登场的那一瞬本该是「场面清空」，只清罩子附近反而像留了一地漏网的弹幕。
  // 特效给个上限：弹幕铺满屏的时候不至于一帧刷出上百个 burst。
  let fxCapped = 12;
  for (let k = projectiles.length - 1; k >= 0; k--) {
    const p = projectiles[k];
    if (fxCapped > 0) {
      fxCapped--;
      burst(p.x, p.y, 7, '#c8ece6', 4, 26);
      fxRings.push({ x: p.x, y: p.y, t: 0, dur: 14, r0: 3, r1: 24, color: '#a9ded4', w: 2 });
    }
    projectiles.splice(k, 1);
  }
  for (let k = slashes.length - 1; k >= 0; k--) {
    const sl = slashes[k];
    if (sl.type !== 'shrineSlash') continue;
    if (fxCapped > 0) {
      fxCapped--;
      burst(sl.x, sl.y, 8, '#ffb4c8', 4, 24);
    }
    slashes.splice(k, 1);
  }
  announce('裂口女', '「——微笑吧。」', '#a9ded4', 110);
  doFlash('#7fb8b4', .30);   // 整屏泛阴冷青绿：滤镜从这里开始收拢（见 drawGtRipperIntro）
  doShake(6);
  sfx.charge();
}
// F · 召唤 / 收回虹龙（占 3 格，召唤时自动收回其余全部咒灵）
function getoF() {
  const g = gojo;
  const cur = gtOnField(g, 'dragon');
  if (cur) {
    gtRecallUnit(cur);
    announce('虹龙', '「——回来吧。」', '#8fd8ff', 80);
    return;
  }
  gtMakeRoom(g, 3);
  const segs = [];
  for (let i = 0; i < GT_DRAGON_SEGS; i++) segs.push({ x: 0, y: 0, ang: 0 });
  const d = DRG;
  const u = {
    kind: 'dragon', owner: g, cast: null, seq: ++gtSeq,
    x: 0, y: 0, t: 0,
    trail: [], segs,
    segHits: new Map(), owed: new Map(), paid: new Map(),
    stage: 'charge', cycleT: 0, lp: null, lpS: 0, lpSpd: 12,
    sp: null, spS: 0, spDur: 56, aim: null,
    faceA: Math.PI, faceDir: -1, dead: false,
  };
  gtUnits.push(u);
  // 蓄力召唤：从玩家背后飞进来，在玩家身前悬停待命一下，然后才冲出去；
  // 这段时间玩家被锁住，放不出任何技能 / 位移
  const dir = g.facing >= 0 ? 1 : -1;
  const hy = Math.round(g.y - g.h * 0.55);          // 悬停高度：玩家胸口
  const hx = clamp(g.x + dir * 78, 70, W - 70);     // 身前一点，正好挡在弹道前面
  drgSpawn(u, dir > 0 ? -d.offX * 0.8 : W + d.offX * 0.8, hy, dir > 0 ? 0 : Math.PI);
  u.sx = u.x; u.sy = u.y;                           // 入场起点
  u.hx = hx; u.hy = hy;                             // 待命点
  u.a0 = u.faceA;                                   // 待命朝向
  u.chargeIn = 24;                                  // 滑到身前的帧数
  u.chargeDur = u.chargeIn + d.wait;                // 滑行 + 悬停 1 秒
  u.chargeT = 0;
  u.lp = null;
  startCharge('dragon', u.chargeDur, '虹龙 · 显现', '蓄力中 · 无法行动', '#8fd8ff');
}
function getoBlink() {
  setCd('blink', gojo.cdMax.blink);
  blinkMove(112, 20, 60, '#b49cff', '咒灵疾走');
}
// R 门禁：场上必须有裂口女或虹龙（漩涡是低等咒灵，不满足条件）
function getoRReady(g) { return !!(g && (gtOnField(g, 'ripper') || gtOnField(g, 'dragon'))); }
function getoR() {
  const g = gojo;
  if (g.charging > 0) return;
  if (!getoRReady(g)) {
    floater(g.x, g.y - g.h - 30, '极之番需要裂口女或虹龙在场', '#c8b0e0', 14);
    return;
  }
  setCd('r', g.cdMax.r);
  beamStance(g);                          // 与其他大炮一致：必须落地开炮
  // 献祭场上的高阶咒灵：裂口女 → 480，虹龙 → 800
  // 两只都在场时优先献祭裂口女，虹龙留着继续打
  const hi = gtOnField(g, 'ripper') || gtOnField(g, 'dragon');
  const which = hi.kind === 'dragon' ? 'white' : 'red';
  g.getoRSac = which;
  g.getoRDmg = hi.kind === 'dragon' ? GT.rDmgDragon : GT.rDmgRipper;
  // 只吞这一只高阶咒灵：漩涡不会被献祭
  {
    const u = hi;
    const y = u.kind === 'ripper' ? GROUND - 52 : u.y;
    for (let k = 0; k < 3; k++) {
      burst(u.x + rand(-18, 18), y + rand(-30, 30), 4, '#b49cff', 5, 26);
    }
    fxRings.push({ x: u.x, y, t: 0, dur: 26, r0: 8, r1: 96, color: '#b49cff', w: 4 });
    gtUnits.splice(gtUnits.indexOf(u), 1);
    gtUnitLeaveCd(u, GT.sacPenalty);        // 献祭：原冷却 + 8 秒惩罚
    gtSealSkill(u);                         // 献祭：该咒灵本局永久封禁
  }
  doShake(10);
  if (!gtHuman(g)) { getoRFire(); return; }
  // 虹龙版炮身更重：蓄力缩短到 0.6 秒
  const chargeFrames = which === 'white' ? 36 : GT.rCharge;
  startCharge('r', chargeFrames, '极之番 · 漩涡',
    which === 'white' ? '献祭虹龙 —— 800 伤 · 蓄力全程霸体。'
                      : '献祭裂口女 —— 480 伤 · 蓄力全程霸体。', '#b49cff');
}
function getoRFire() {
  const g = gojo;
  const which = g.getoRSac === 'white' ? 'white' : 'red';   // 虹龙 → 白闪电；裂口女 → 红闪电
  const dmg = g.getoRDmg || GT.rDmgRipper;
  g.getoRSac = null;
  g.getoRDmg = null;
  const dir = g.facing;
  BEAMS.push({
    kind: 'geto',
    t: 0, dur: GT.rDur, dir,
    y: beamMuzzleY(g),
    x0: g.x + dir * 40,
    x1: dir > 0 ? W + 60 : -60,
    shot: 0, cut: 0, clashing: false, done: false,
    owner: g, cast: null, acc: 0, palette: which, dmg,
  });
  announce('极 之 番 · 漩 涡', which === 'white' ? '「——虹龙，吞掉。」' : '「——裂口女，吞掉。」', '#b49cff', 190);
  doFlash('#0a0610', .9); doShake(26); slowmo = 0.36;
  // 入场：枪口先炸出一圈紫电冲击，再喷出一束黑色炮火
  const mx = g.x + dir * 44, my = g.y - g.h * 0.62;
  fxRings.push({ x: mx, y: my, t: 0, dur: 30, r0: 10, r1: 320, color: '#b49cff', w: 6 });
  fxRings.push({ x: mx, y: my, t: 0, dur: 20, r0: 6, r1: 160, color: '#f2eaff', w: 3 });
  burst(mx, my, 70, '#b49cff', 11, 66);
  for (let i = 0; i < 12; i++) {
    particles.push({
      x: mx + rand(-30, 30), y: my + rand(-40, 40),
      vx: dir * rand(2, 9), vy: rand(-4, 4),
      t: 0, life: rand(16, 30), color: '#d8c8ff', size: rand(2, 5),
    });
  }
  sfx.purple();
}
// 极之番的炮身：每帧累积、满一点结算一次，整段打完正好是献祭对应的总伤
function getoBeamTick(b) {
  if (!b || b.done) return;
  const g = b.owner;
  b.t++;
  if (g) {
    g.blinkInvuln = Math.max(g.blinkInvuln, 2);   // 开炮全程无敌
    g.vx = 0;
  }
  // 被炮火顶住的目标：每帧续期压制，无法还手，只能硬顶（炮一停就自然解除）
  if (!b.clashing && g) {
    for (const e of mgFoesOf(g)) {
      if (!e || e.hp <= 0) continue;
      if (!beamHits(b, e)) continue;
      if (!e.beamLock) floater(e.x, e.y - e.h - 46, '艰 难 抵 御', '#c8a0ff', 18);
      e.beamLock = 6;
      e.attacking = 0; e.telegraph = 0;
      e.facing = g.x >= e.x ? 1 : -1;
      e.vx = b.dir * (e === mahoraga ? BEAM_PUSH_MAHO : BEAM_PUSH_SPD);
      if (rnd() < BEAM_LIFT_CHANCE) e.vy = Math.min(e.vy, BEAM_LIFT_VY);
      if (e === mahoraga) e.stun = Math.max(e.stun || 0, 6);
    }
  }
  b.acc = (b.acc || 0) + (b.dmg || GT.rDmgRipper) / GT.rDur;
  const n = Math.floor(b.acc);
  if (n > 0) {
    b.acc -= n;
    if (!b.clashing && g) {
      for (const e of mgFoesOf(g)) {
        if (!e || e.hp <= 0) continue;
        if (!beamHits(b, e)) continue;
        const wheel=e.abyss&&e.abyss.wheel;
        const applied = mgDamage(g, e, n, 'geto_r', { noAdapt: true });   // 极之番：魔虚罗无法适应
        b.perFoe = b.perFoe || new Map();
        b.perFoe.set(e, (b.perFoe.get(e) || 0) + (wheel?Math.max(applied,n):applied));
      }
    }
  }
  if (b.t >= b.dur) {
    // 收尾：光束尽头炸开一圈全屏冲击波，追加 120 伤并把敌人击退
    if (!b.done && !b.clashing && g) {
      const ex = b.dir > 0 ? W - 26 : 26;
      fxRings.push({ x: ex, y: b.y, t: 0, dur: 34, r0: 18, r1: 820, color: '#c8a0ff', w: 8 });
      fxRings.push({ x: ex, y: b.y, t: 0, dur: 24, r0: 10, r1: 480, color: '#f4ecff', w: 4 });
      doFlash('#1a0a2a', .45); doShake(16); slowmo = 0.55;
      for (const e of mgFoesOf(g)) {
        if (!e || e.hp <= 0) continue;
        // 被光束照到过的目标：补足到标称总伤（开炮动画的头几帧不计），再吃 120 收尾冲击
        // 没被光束照到的目标只吃收尾的 120
        const got = (b.perFoe && b.perFoe.get(e)) || 0;
        const topUp = got > 0 ? Math.max(0, (b.dmg || GT.rDmgRipper) - got) : 0;
        mgDamage(g, e, topUp + GT.rEndDmg, 'geto_r', { noAdapt: true });
        e.vx = b.dir * 16;
        floater(e.x, e.y - e.h - 42, '吞 没', '#c8a0ff', 16);
      }
      burst(ex, b.y, 34, '#c8a0ff', 9, 48);
    }
    b.done = true;
  }
}

// ---------- 每帧：资源 / 召唤物 / 炮 ----------
function gtTickAll() {
  // 百鬼夜行：3 秒全队攻速 +100%
  if (gojo && gojo.gtResonT > 0) gojo.gtResonT--;
  gtTickLock();          // 游云锁定：自己走自己的倒计时，不看百鬼夜行还在不在
  for (let i = gtUnits.length - 1; i >= 0; i--) {
    const u = gtUnits[i];
    u.t++;
    if (u.kind === 'vortex') gtTickVortex(u, i);
    else if (u.kind === 'ripper') gtTickRipper(u, i);
    else if (u.kind === 'dragon') gtTickDragon(u, i);
    else if (u.kind === 'laser') gtTickLaser(u, i);
  }
}
// Q · 漩涡：每 0.75 秒朝最近的敌人射出一道长条蓝激光（无限持续）
function gtTickVortex(u, i) {
  u.spin += 0.028;             // 约 3.7 秒一圈：黑烟团是沉的，转快了就成旋转圆盘
  // 百鬼夜行（近战命中后 3 秒）：漩涡膨胀 20%。用 0~1 的 grow 缓动，别一帧突然跳大
  const wantGrow = (u.owner && u.owner.gtResonT > 0) ? 1 : 0;
  u.grow = (u.grow || 0) + (wantGrow - (u.grow || 0)) * 0.18;
  if (u.grow < 0.01) u.grow = 0;                 // 收尾直接归零，0.2% 的尺寸差看不出来
  u.shotT++;
  const every = (u.owner && u.owner.gtResonT > 0) ? Math.round(GT.laserEvery / GT.resonSpd) : GT.laserEvery;
  if (u.shotT >= every) {
    u.shotT = 0;
    // 游云锁定优先：被锁的目标只要还活着，所有咒灵先集火它
    const lk = gtLockedFoe(u.owner);
    let best = lk, bd = lk ? -1 : Infinity;
    for (const e of mgFoesOf(u.owner)) {
      if (!e || e.hp <= 0) continue;
      const dx = e.x - u.x, dy = (e.y - e.h / 2) - u.y;
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = e; }
    }
    const dir = best ? (best.x >= u.x ? 1 : -1) : u.dir;
    // ★ 只在出膛这一帧取一次方向（瞄准目标当时的位置）；飞出去之后绝不再修正 ——
    //   目标走开就打空，所以「发射时会跟踪、发射后是直线」。
    const ang = best ? Math.atan2((best.y - best.h / 2) - u.y, best.x - u.x) : (dir > 0 ? 0 : Math.PI);
    gtUnits.push({
      kind: 'laser', owner: u.owner, cast: u.cast,
      x: u.x + dir * 16, y: u.y, dir, ang,
      t: 0, spd: GT.laserSpd, hit: new Set(), spawnT: 0,
    });
  }
}
// 蓝色激光 · 白鱿：从漩涡里渐显着钻出来，方向在出膛那一帧就定死，
// 之后笔直飞、不再转向，一路贯穿所有碰到的敌人（同一只只结算一次），飞出屏幕就消失。
function gtTickLaser(u, i) {
  if (u.ang === undefined) u.ang = u.dir > 0 ? 0 : Math.PI;
  u.spawnT = (u.spawnT || 0) + 1;
  // ★ 没有任何制导：方向只由出生时的 u.ang 决定，命中 / 错过都不改它
  u.x += Math.cos(u.ang) * u.spd;
  u.y += Math.sin(u.ang) * u.spd;
  // 贯穿：碰到谁就给谁结算一次，自己不消失（u.hit 挡住同一只的重复结算）
  for (const e of mgFoesOf(u.owner)) {
    if (!e || e.hp <= 0 || u.hit.has(e)) continue;
    if (Math.abs(e.x - u.x) < GT.laserLen / 2 + 18 && Math.abs((e.y - e.h / 2) - u.y) < 52) {
      u.hit.add(e);
      const dealt = mgDamage(u.owner, e, GT.laserDmg, 'geto_q', {});
      if (dealt > 0) gtHealOwner(u.owner, GT.laserHeal);   // 鱿鱼吸血：真打掉血才回，被无下限 / 无敌挡下的不回
      burst(e.x, e.y - e.h / 2, 8, '#8fd8ff', 3, 26);      // 特效落在被贯穿的身上，不是自己的位置
    }
  }
  // 飞出屏幕就消失（180 帧兜底，防止贴着边界一直飞不走）
  if (u.x < -GT.laserLen || u.x > W + GT.laserLen || u.y < -80 || u.y > H + 80 || u.t > 180) {
    gtUnits.splice(i, 1);
  }
}

// ================= 简易领域 · 寿命 =================
// 罩子不挂在敌方领域上：从登场那一刻起自己就在倒计时，GT.ripperDomeDur（6 秒 / 360 帧）
// 走满就崩 —— 罩碎、裂口女离场（进入 12 秒冷却）。对面开不开领域都不改这个数。
// ★ 旧版是「敌方领域展开后才开始撑 5 秒」，判定绕、还要去挑对手的领域对象；
//   用户改成纯计时（2026-11-07）：「登场之后就开始计算，6 秒后崩溃」。

// 罩子成型：intro 走完的这一帧，罩里如果还有没落下的伏魔御厨子斩击，一并清掉。
// ★ 登场那次「清全屏弹道」只清了那一瞬间的；罩子收拢的 34 帧里御厨子照样在长新斩，
//   斩的寿命 55 帧 > intro 34 帧，等罩子成型时它们正好还在罩里 —— 这就是「刚形成时罩内还有斩」。
function gtDomeFormFx(u) {
  const R = GT.ripperDomeR;
  for (let i = slashes.length - 1; i >= 0; i--) {
    const sl = slashes[i];
    if (!sl || sl.type !== 'shrineSlash') continue;
    const dx = sl.x - u.x, dy = sl.y - u.y;
    if (dx * dx + dy * dy <= R * R) slashes.splice(i, 1);
  }
  fxRings.push({ x: u.x, y: GROUND, t: 0, dur: 18, r0: R * 0.92, r1: R * 1.15, color: '#a9ded4', w: 2 });
}

// 领域崩溃：罩子当场碎掉（青色玻璃屑从半圆上崩下来）
function gtDomeCollapseFx(u) {
  const R = GT.ripperDomeR;
  for (let i = 0; i < 30; i++) {
    const a = rand(-Math.PI, 0), sp = rand(2, 8);
    const rr = R * rand(0.35, 1);
    particles.push({
      x: u.x + Math.cos(a) * rr, y: GROUND + Math.sin(a) * rr,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.2, t: 0, life: rand(26, 54),
      color: rnd() < 0.5 ? '#bfe8e0' : '#6fb0aa', size: rand(2, 5),
    });
  }
  fxRings.push({ x: u.x, y: GROUND, t: 0, dur: 26, r0: R, r1: R * 1.35, color: '#a9ded4', w: 5 });
  fxRings.push({ x: u.x, y: GROUND - 70, t: 0, dur: 20, r0: 8, r1: 130, color: '#e2f6f2', w: 3 });
}
// E · 裂口女：登场一斩之后收成一个阴冷的半圆简易领域（半径 210，扣在地上）
// ① 登场：清空全场弹道 + 两道交叉斩 → 对手各 150 伤 + 定身 1 秒（定身会连御厨子的必中斩一起停掉）；她在这段时间里从雾中渐渐显形
// ② 成型后她不再出手：罩子只做一件事 —— 敌方领域的必中斩打不进罩内，
//    同时敌人无法踏进罩内、敌方弹道也会被罩壁碾碎（见 gtRipperDomeWall）。没有减速、没有刀光、没有持续伤害。
// ③ 寿命 6 秒（GT.ripperDomeDur = 360 帧，从登场那帧就开始计）→ 到点罩碎、她离场。
function gtTickRipper(u, i) {
  if (u.dead) { gtUnits.splice(i, 1); return; }
  if (u.intro > 0) {
    u.intro--;
    if (u.intro === 0) gtDomeFormFx(u);          // 成罩那一帧：把还落在罩里的必中斩一并收掉
  }
  // ---- 寿命：登场即开算，走满 6 秒这口气就散了 ----
  // 不看敌方领域、不看站位、不抽签：她撑的是一座有寿命的小结界，时间一到自己就碎。
  // intro 那 34 帧也在走 —— 「登场之后就开始计算」就是字面意思，显形和倒计时同时开始。
  u.lifeT = (u.lifeT || 0) + 1;
  if (u.lifeT >= GT.ripperDomeDur) {
    u.lifeT = 0;
    doFlash('#6fa8a4', .5); doShake(18); sfx.shatter();
    gtDomeCollapseFx(u);
    gtRecallUnit(u);                      // 裂口女消失（离场进 12 秒冷却）
    return;
  }
  // 罩子成型后是堵墙：敌人进不来、敌方弹道也穿不进来
  if (u.intro <= 0) gtRipperDomeWall(u);
}
// 简易领域成型后：把敌人挡在罩外，罩内的敌方弹道全部碾碎。只困敌人 —— 夏油杰自己可以自由进出。
function gtRipperDomeWall(u) {
  const R = GT.ripperDomeR;
  // ① 敌人：踏进罩壁就被顶回去（罩子一边贴墙时改往另一侧推）
  for (const e of mgFoesOf(u.owner)) {
    if (!e || e.hp <= 0) continue;
    const dx = e.x - u.x;
    if (Math.abs(dx) >= R - 4) continue;
    let side = dx >= 0 ? 1 : -1;
    let tx = u.x + side * R;
    if (tx < 40 || tx > W - 40) { side = -side; tx = u.x + side * R; }
    if (Math.abs(tx - u.x) < R - 4) continue;   // 两边都推不出去（罩子贴墙）：不硬推，免得把人卡死
    e.x = clamp(tx, 34, W - 34);
    e.vx = side * Math.max(2.4, Math.abs(e.vx || 0));
    e.blown = 0;
    if (!e.domeBumpT || frame - e.domeBumpT > 18) {
      e.domeBumpT = frame;
      fxRings.push({ x: e.x, y: GROUND - 26, t: 0, dur: 16, r0: 8, r1: 46, color: '#a9ded4', w: 2 });
    }
  }
  // ② 弹道：进入罩内的敌方弹道直接撞碎
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    if (!p) continue;
    if ((p.cast && p.cast.caster) === u.owner) continue;   // 不吞自己人的弹道
    if (!higuSmashHostile(p, u.owner)) continue;
    const dx = p.x - u.x, dy = p.y - u.y;
    if (dx * dx + dy * dy > (R - 6) * (R - 6)) continue;
    burst(p.x, p.y, 5, '#cfeae4', 4, 18);
    fxRings.push({ x: p.x, y: p.y, t: 0, dur: 12, r0: 3, r1: 22, color: '#a9ded4', w: 2 });
    projectiles.splice(i, 1);
  }
}

// F · 虹龙：泰拉瑞亚「星尘龙」式的分段长龙 —— 把原来那条白龙沿身长切成若干节，逐节跟链
// 造型、配色、鳍与眼都不变，只是一节一节地拆开，转弯时每节自己转向，形成柔软的弯曲
// 每 3 秒先落地、再贴地冲锋贯穿；整趟冲锋对同一目标合计只结算 180 伤
const GT_DRAGON_SEGS = 13;     // 整条龙切成的节数（第 0 节是完整的头）
// 头部整块保留（角 / 长吻 / 下颚 / 金眼都在这一节里），只把颈部之后的身体切成若干节
const GT_DRAGON_HEAD_X0 = 228;  // 原模型头部最左端（角尖）
const GT_DRAGON_HEAD_X1 = 904;  // 颈部切缝（头部形状到这里结束）
// 每节的模型 x 区间、段心与段间应有的间距（纯数学，tick 与绘制共用）
let GT_DRAGON_GEOM = null;
function gtDragonGeom() {
  if (GT_DRAGON_GEOM) return GT_DRAGON_GEOM;
  const D = GT_DRAGON;
  const s = D.span / (D.x1 - D.x0);
  const xs = [[GT_DRAGON_HEAD_X0, GT_DRAGON_HEAD_X1]];
  const bw = (D.x1 - GT_DRAGON_HEAD_X1) / (GT_DRAGON_SEGS - 1);
  for (let i = 1; i < GT_DRAGON_SEGS; i++) {
    xs.push([GT_DRAGON_HEAD_X1 + (i - 1) * bw, GT_DRAGON_HEAD_X1 + i * bw]);
  }
  const centers = xs.map(a => (a[0] + a[1]) / 2);
  // 段间间距按原模型的段宽给：直行时正好把原图拼回去
  const gaps = centers.map((c, i) => i === 0 ? 0 : (c - centers[i - 1]) * s);
  GT_DRAGON_GEOM = { s, xs, centers, gaps };
  return GT_DRAGON_GEOM;
}
// ---- 虹龙航道：不再是一条固定跑道，而是「每 3 秒一次的自由冲撞」----
// 每一趟都现算一条曲线：从画面外（或者地底）冲进来 → 从目标身上穿过去 → 再从画面外飞走。
// 两趟之间它就待在画面外 / 地底下，谁也看不见，所以走位不会再每次都一模一样。
const DRG = {
  cycle: 180,      // 每 3 秒必定冲撞一次（帧）
  offX: 320,       // 左右出屏余量
  offY: 300,       // 上下出屏余量
  under: 55,       // 钻地深度：只穿到地面以下一点点，太深就整条沉到画面外（玩家看不见龙）
  tailNeed: 390,   // 穿过去之后还得再飞这么远，整条尾巴才来得及从目标身上过完（龙身 347）
  seat: 600,       // 冲撞开始时铺在身后当身体的那段「来路」长度
  minDur: 56,      // 一趟冲撞的最少 / 最多帧数（按路程折算，速度大致恒定）
  maxDur: 110,
  spd: 20,         // 冲撞的参考速度（像素 / 帧），20 ≈ 每秒横穿一次屏幕
  arcMin: 1.3,     // 起手角差超过这个值（≈75°）就改走圆弧，别用贝塞尔（会打环掉头）
  arcR: 130,       // 圆弧起手半径：再小身体转弯跟不上（每节最多 10.3°），再大绕得太远
  lockLead: 0,     // 锁定提前量（帧）：0 = 就锁敌人「此刻」站的位置，跑动即空
  aimJitter: 18,   // 落点随机偏移（px）：不保证每趟都正对目标中心，擦身更容易漏节
  wait: 60,        // 滑到玩家身前后悬停待命的帧数（1 秒）
};
// 两段二次贝塞尔拼一条 C1 连续的曲线：p0 → aim → p3
// 在 aim 处两段共用同一条切线，所以从目标身上穿过去时不会「拐一下」
function drgCurve(p0, aim, p3) {
  const l1 = Math.hypot(aim.x - p0.x, aim.y - p0.y) || 1;
  const l2 = Math.hypot(p3.x - aim.x, p3.y - aim.y) || 1;
  let tx = (aim.x - p0.x) / l1 + (p3.x - aim.x) / l2;
  let ty = (aim.y - p0.y) / l1 + (p3.y - aim.y) / l2;
  const tl = Math.hypot(tx, ty) || 1;
  tx /= tl; ty /= tl;                            // aim 处的公共切线（前进方向）
  const c1 = { x: aim.x - tx * l1 * 0.5, y: aim.y - ty * l1 * 0.5 };
  const c2 = { x: aim.x + tx * l2 * 0.5, y: aim.y + ty * l2 * 0.5 };
  const out = [];
  const N = 90;
  for (let i = 0; i <= N; i++) {
    const t = i / N, it = 1 - t;
    out.push({ x: it * it * p0.x + 2 * it * t * c1.x + t * t * aim.x,
               y: it * it * p0.y + 2 * it * t * c1.y + t * t * aim.y });
  }
  for (let i = 1; i <= N; i++) {
    const t = i / N, it = 1 - t;
    out.push({ x: it * it * aim.x + 2 * it * t * c2.x + t * t * p3.x,
               y: it * it * aim.y + 2 * it * t * c2.y + t * t * p3.y });
  }
  return out;
}
// 点列 → 弧长表：之后按「走了多远」匀速推进，快慢才均匀
function drgArc(pts) {
  const n = pts.length, acc = new Float64Array(n);
  for (let i = 1; i < n; i++) {
    acc[i] = acc[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return { pts, acc, total: Math.max(1, acc[n - 1]) };
}
// 弧长 s 处的位置与切线角（开放曲线，不绕圈）
function drgAt(P, s) {
  s = Math.max(0, Math.min(P.total, s));
  let lo = 0, hi = P.pts.length - 1;
  while (lo < hi) {
    const m = (lo + hi + 1) >> 1;
    if (P.acc[m] <= s) lo = m; else hi = m - 1;
  }
  // 落在最后一个点上时 a / b 会重合，atan2(0,0) 会把方向瞬间归零 —— 所以往前退一格取方向
  const i0 = Math.max(0, Math.min(P.pts.length - 2, lo));
  const i1 = i0 + 1;
  const a = P.pts[i0], b = P.pts[i1];
  const seg = (P.acc[i1] - P.acc[i0]) || 1;
  const t = Math.max(0, Math.min(1, (s - P.acc[i0]) / seg));
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    ang: Math.atan2(b.y - a.y, b.x - a.x),
  };
}
// 一次冲撞的出口：从 aim 沿 (ux,uy) 飞出去，刚越过画面边 / 钻到地底就停
function drgEdgeDist(p, ux, uy) {
  let t = 1500;
  if (ux > 1e-4) t = Math.min(t, (W + DRG.offX - p.x) / ux);
  else if (ux < -1e-4) t = Math.min(t, (-DRG.offX - p.x) / ux);
  if (uy > 1e-4) t = Math.min(t, (GROUND + DRG.under - p.y) / uy);
  else if (uy < -1e-4) t = Math.min(t, (-DRG.offY - p.y) / uy);
  return Math.max(DRG.tailNeed, Math.min(1500, t));
}
// 游弋：龙平时就在场上飞，每段换一个新落点，用一条「起始切线 = 当前飞行方向」的弧连过去，
// 所以换段时不会被掰头。段与段首尾相接，看起来就是它自己在游
function drgPlanLoiter(u) {
  const x0 = u.x, y0 = u.y, a0 = u.faceA || 0;
  const c0 = Math.cos(a0), s0 = Math.sin(a0);
  // 以当前飞行方向为中心、左右各偏 ±31°，这样它总是往前游，不会原地掉头
  let a2 = a0 + rand(-0.55, 0.55);
  // 偏得太竖就往最近的水平方向多拉一把：不然从画面外飞回来之后会一直竖着挂在天上
  const vert = Math.abs(Math.sin(a0));
  if (vert > 0.45) {
    const horiz = Math.cos(a0) >= 0 ? 0 : Math.PI;
    let dd = horiz - a0;
    while (dd > Math.PI) dd -= Math.PI * 2;
    while (dd < -Math.PI) dd += Math.PI * 2;
    a2 = a0 + dd * 0.55 + rand(-0.3, 0.3);
  }
  // ★ 软回归：离画面越远，方向越往画面中心拉（最多约 80°）。
  // 早先用「把目标点硬夹回画面」来防止跑丢，结果目标常常落到龙的身后，
  // 龙就在画面边上反复折返、原地打转，trail 跟着打结、身体各节朝向混乱 ——
  // 俯冲时那排「一节朝左一节朝右」的锯齿就是这么来的。
  // 现在目标点放它自由，只用转向把它劝回画面，路径始终是顺向的。
  const cx0 = W * 0.5, cy0 = (215 + GROUND) * 0.5;
  // 离画面边 190 就开始往回劝，所以绝大多数时间整条龙都在画面里；
  // 真正飞出屏幕靠冲撞段和偶尔的钻地，游弋段不负责「跑出去」
  const outX = x0 < 190 ? 190 - x0 : (x0 > W - 190 ? x0 - (W - 190) : 0);
  const outY = y0 < 215 ? 215 - y0 : (y0 > GROUND - 90 ? y0 - (GROUND - 90) : 0);
  const edge = Math.max(outX / 240, outY / 200);
  if (edge > 0.02) {
    let dc = Math.atan2(cy0 - y0, cx0 - x0) - a2;
    while (dc > Math.PI) dc -= Math.PI * 2;
    while (dc < -Math.PI) dc += Math.PI * 2;
    a2 += dc * Math.min(1, edge) * 0.9;
  }
  // 在画面外时用更长的弧：转角大但半径也大，曲率不变，回场快又不会折
  const dist = edge > 0.5 ? rand(520, 760) : rand(340, 560);
  let tx = x0 + Math.cos(a2) * dist;
  let ty = y0 + Math.sin(a2) * dist;
  // 钻地：整段走地下，别再被高度上限夹回空中（那是「穿过地面」的观感来源）
  const dive = rnd() < 0.10;             // ★ 必须走战斗随机流：Math.random 不受种子控制，重演时分岔
  if (dive) ty = GROUND + rand(10, 45);
  // 只挡「跑到几屏之外」的极端值，不再把点夹进画面
  tx = Math.max(-W, Math.min(W * 2, tx));
  ty = Math.max(195, Math.min(dive ? GROUND + 45 : GROUND - 110, ty));
  // 单段转角上限 54°：超过就只转 54°。
  // 宁可绕大弯飞出画面（下一段再兜回来），也不要 U 形折返把轨迹打结
  const TURN = edge > 0.5 ? 1.9 : 1.35;   // 界外允许更大转角（配长弧），界内收在 77°
  let da = Math.atan2(ty - y0, tx - x0) - a0;
  while (da > Math.PI) da -= Math.PI * 2;
  while (da < -Math.PI) da += Math.PI * 2;
  if (Math.abs(da) > TURN) {
    const aG = a0 + (da >= 0 ? TURN : -TURN);
    tx = x0 + Math.cos(aG) * dist;
    ty = Math.max(195, Math.min(dive ? GROUND + 45 : GROUND - 110, y0 + Math.sin(aG) * dist));
    da = aG - a0;
  }
  let d = Math.hypot(tx - x0, ty - y0);
  if (d < 190) {
    // 太近：沿当前朝向硬挪一段，同样不夹回画面（夹回去又会被拽到身后）
    tx = x0 + c0 * 340;
    ty = Math.max(195, Math.min(GROUND - 110, y0 + s0 * 340));
    d = Math.hypot(tx - x0, ty - y0);
    da = Math.atan2(ty - y0, tx - x0) - a0;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
  }
  d = Math.max(d, 170);
  // 起始切线一律用半程长度：二次贝塞尔在 0.5 处曲率最小、最平缓。
  // （以前「转角大就把切线收短」是反的 —— 切线越短曲率越大，轨迹在起点急折，
  //   身体采样到那个折点就会前后两截朝相反方向，看着像断成两段）
  const ct = Math.min(d, 340) * 0.5;
  // 起始切线 = 当前飞行方向；但控制点不能落到地面以下或画面顶上，
  // 否则「朝下飞」的起手会先把身体带进地底（那是钻地帧偏多的来源）
  const cx = x0 + c0 * ct;
  const cy = Math.max(195, Math.min(dive ? GROUND + 45 : GROUND - 35, y0 + s0 * ct));
  const pts = [];
  const N = 54;
  for (let i = 0; i <= N; i++) {
    const t = i / N, it = 1 - t;
    pts.push({ x: it * it * x0 + 2 * it * t * cx + t * t * tx,
               y: it * it * y0 + 2 * it * t * cy + t * t * ty });
  }
  u.lp = drgArc(pts);
  u.lpS = 0;
  u.lpSpd = rand(9, 15);
}
// 每 3 秒一趟：从当前位置直接锁目标冲过去，穿身而过，再一路冲出画面 / 钻进地底。
// 之后由游弋段从画面外把它兜回来 —— 全程连续，没有瞬移，也不会原地掉头
function drgStartStrike(u) {
  const foes = mgFoesOf(u.owner).filter(e => e && e.hp > 0);
  let aim = null;
  if (foes.length) {
    // 游云锁定优先：锁住谁这一趟就先冲谁；没锁才按最近的挑
    const lk = gtLockedFoe(u.owner);
    let best = lk, bd = lk ? -1 : Infinity;
    for (const e of foes) {
      const d = Math.hypot(e.x - u.x, e.y - u.y);
      if (d < bd) { bd = d; best = e; }
    }
    // ★ 锁定：只取「此刻」的位置（提前量见 DRG.lockLead）。锁定之后这一趟的
    // 落点就定死了，冲锋途中不再看敌人一眼 —— 所以敌人跑开就会空。
    aim = { x: best.x + (best.vx || 0) * DRG.lockLead,
            y: (best.y - best.h / 2) + (best.vy || 0) * (DRG.lockLead * 0.4) };
  }
  if (!aim) aim = { x: W / 2, y: GROUND - 90 };
  // 落点带一点随机偏移：正对碾压依旧能打满，但不再保证每趟都精准穿过身体正中
  aim.x += rand(-DRG.aimJitter, DRG.aimJitter);
  aim.y += rand(-DRG.aimJitter * 0.6, DRG.aimJitter * 0.6);
  aim.x = Math.max(40, Math.min(W - 40, aim.x));         // 别整趟都打在画外
  aim.y = Math.max(70, Math.min(GROUND - 8, aim.y));
  const x0 = u.x, y0 = u.y, a0 = u.faceA || 0;
  let dl = Math.hypot(aim.x - x0, aim.y - y0);
  if (dl < 80) dl = 80;
  // 第一段：从当前位置拐向目标。
  // 目标在前方（角差小）时用「三次贝塞尔」，两端切线都控住，曲线最顺。
  // 但目标偏到侧后方时，两端切线夹角接近 180°，三次贝塞尔会在中间打一个
  // 自交的环 —— 运动方向在环里整个翻过去，就是「往左下冲」那一下的抽搐
  // （实测 20 趟里有 13 次单帧翻转，全部发生在冲撞起手后 4~5 帧）。
  // 这种角度改走「定半径圆弧 + 直线」：圆弧转多大角度都不会折返，
  // 龙顺着弯把身子转过来再扑，方向全程连续。
  const aimAng = Math.atan2(aim.y - y0, aim.x - x0);
  let dAng = aimAng - a0;
  while (dAng > Math.PI) dAng -= Math.PI * 2;
  while (dAng < -Math.PI) dAng += Math.PI * 2;
  const pts = [];
  if (Math.abs(dAng) <= DRG.arcMin) {
    const kk = Math.min(dl * 0.45, 240);
    const p1x = x0 + Math.cos(a0) * kk, p1y = y0 + Math.sin(a0) * kk;
    const p2x = aim.x - Math.cos(aimAng) * kk, p2y = aim.y - Math.sin(aimAng) * kk;
    const N = 80;
    for (let i = 0; i <= N; i++) {
      const t = i / N, it = 1 - t;
      const b0 = it * it * it, b1 = 3 * it * it * t, b2 = 3 * it * t * t, b3 = t * t * t;
      pts.push({ x: b0 * x0 + b1 * p1x + b2 * p2x + b3 * aim.x,
                 y: b0 * y0 + b1 * p1y + b2 * p2y + b3 * aim.y });
    }
  } else {
    const R = DRG.arcR;
    const mkArc = (dir, sw) => {
      const qx = x0 - dir * Math.sin(a0) * R;
      const qy = y0 + dir * Math.cos(a0) * R;
      const th0 = Math.atan2(y0 - qy, x0 - qx);
      const n = Math.max(10, Math.round(R * sw / 8));
      const arr = [];
      for (let i = 0; i <= n; i++) {
        const th = th0 + dir * sw * (i / n);
        arr.push({ x: qx + Math.cos(th) * R, y: qy + Math.sin(th) * R });
      }
      return arr;
    };
    // 不转满：留 0.45rad(26°) 给后面的直线段补上，弧短一截，整趟不会绕太远
    const ad = Math.abs(dAng);
    const sw1 = Math.max(0.25, ad - 0.45);
    let arc = mkArc(dAng > 0 ? 1 : -1, sw1);
    // 目标几乎在正后方时，正反两个方向都能绕到（转 ad 或转 2π-ad）。
    // 这时优先挑「弧不会沉到地面以下」的那一侧 —— 从地面附近起飞时，
    // 往低处绕那一趟会整条埋进地里，玩家看不到龙，回来还得费劲爬。
    if (ad > 1.5) {
      // 反向绕：净转角要等于 -(ad - 0.45)，所以弧扫过的角度是 (2π-ad) + 0.45
      const sw2 = Math.max(0.25, (Math.PI * 2 - ad) + 0.45);
      const A2 = mkArc(dAng > 0 ? -1 : 1, sw2);
      const low = A => A.reduce((m, p) => Math.max(m, p.y), -1e9);
      if (low(A2) + 24 < low(arc)) arc = A2;
    }
    for (const p of arc) pts.push(p);
    // 弧尾的方向已经正对目标，再直线补到目标
    const la = pts[pts.length - 1];
    const dl2 = Math.hypot(aim.x - la.x, aim.y - la.y);
    const nL = Math.max(2, Math.round(dl2 / 8));
    for (let i = 1; i <= nL; i++) {
      const t = i / nL;
      pts.push({ x: la.x + (aim.x - la.x) * t, y: la.y + (aim.y - la.y) * t });
    }
  }
  // 第二段：穿过目标后继续飞，直到越过画面边或钻进地底。
  // 出口方向朝下时要压平：地底只有 55px 空间，但尾巴过完目标需要 347px，
  // 照原方向硬飞就会整条沉到地下两三百像素、在画面外翻个身再上来 ——
  // 玩家看到的就是龙突然消失、回来时身体扭成一团。
  let ex = Math.cos(aimAng), ey = Math.sin(aimAng);
  // 出口不许太陡。以前写成「ey = 0.35 再整体归一化」，cos≈0 时归一化会把 ey
  // 又抬回 1 —— 垂直向下那一趟就整条扎进地底 300 多 px，在画面外消失好几秒。
  if (ey > 0.35) {
    ey = 0.35;
    const sgn = Math.abs(ex) > 0.05 ? (ex > 0 ? 1 : -1) : (Math.cos(a0) >= 0 ? 1 : -1);
    ex = sgn * Math.sqrt(1 - ey * ey);
  }
  const et = drgEdgeDist(aim, ex, ey);
  const M = 46;
  for (let i = 1; i <= M; i++) {
    const t = i / M;
    pts.push({ x: aim.x + ex * et * t, y: aim.y + ey * et * t });
  }
  // 锁定标记：在冲撞落点上收一个环，让玩家看清「它锁的是这里、这一趟不会改」
  fxRings.push({ x: aim.x, y: aim.y, t: 0, dur: 26, r0: 74, r1: 6, color: '#8fd8ff', w: 3 });
  fxRings.push({ x: aim.x, y: aim.y, t: 0, dur: 18, r0: 30, r1: 2, color: '#eaf8ff', w: 2 });
  u.sp = drgArc(pts);
  u.spS = 0;
  u.aim = aim;
  u.spDur = Math.max(DRG.minDur, Math.min(DRG.maxDur, Math.round(u.sp.total / DRG.spd)));
  u.stage = 'strike';
  u.cycleT = 0;
  u.lp = null;
  u.segHits = new Map();
  u.owed = new Map();
  u.paid = new Map();
}
// 出场 / 重新摆位：把身体沿「来路」排好，全部放在画面外，玩家看不到对齐那一下
function drgSpawn(u, x, y, ang) {
  const bx = -Math.cos(ang), by = -Math.sin(ang);
  const tr = u.trail;
  tr.length = 0;
  for (let d = DRG.seat; d > 0; d -= 16) tr.push({ x: x + bx * d, y: y + by * d });
  tr.push({ x, y });
  u.x = x; u.y = y; u.faceA = ang;
  u.faceDir = Math.cos(ang) >= 0 ? 1 : -1;
  const G = gtDragonGeom();
  let off = 0;
  for (let i = 0; i < u.segs.length; i++) {
    if (i > 0) off += G.gaps[i];
    const sg = u.segs[i];
    sg.x = x + bx * off;
    sg.y = y + by * off;
    sg.ang = ang;
  }
}
// 身体节是一串首尾相接的关节：轨迹只用来决定「往哪弯」，位置永远按间距递推
const GT_DRAGON_TRAIL_MAX = 900;   // 轨迹点上限（足够容纳整条龙的长度）
// 身体节排成一条「关节夹角受限的骨架」：
// 先在轨迹上取引导点决定这一节「想朝哪」，再把转角限制在前一节朝向的 ±BEND 之内，
// 最后严格按固定间距从上一节往后摆。位置永远等于间距，所以节与节是连着的；
// 再急的弯也只是身体顺着弯过去，不会甩成一堆浮在空中各自乱转的碎片。
const GT_DRAGON_BEND = 0.18;   // 单关节最大夹角 ≈10.3°：弯得再急也只顺着折，不会折成碎片
function gtDragonChain(u) {
  const G = gtDragonGeom();
  const tr = u.trail;
  const last = tr[tr.length - 1];
  if (!last || last.x !== u.x || last.y !== u.y) tr.push({ x: u.x, y: u.y });
  while (tr.length > GT_DRAGON_TRAIL_MAX) tr.shift();
  const h = u.segs[0];
  h.x = u.x; h.y = u.y;
  // 龙头朝飞行方向；之后每一节都从上一节推出来，头不会插进自己身体里
  let pan = (typeof u.faceA === 'number' && isFinite(u.faceA)) ? u.faceA : (h.ang || 0);
  if (!isFinite(pan)) pan = 0;
  h.ang = pan;
  let px = h.x, py = h.y;
  let idx = tr.length - 1;
  let acc = 0;
  let want = 0;
  for (let i = 1; i < u.segs.length; i++) {
    want += G.gaps[i];
    // 引导点：轨迹上距龙头 want 弧长的那一点 —— 身体本来该从这里经过
    let gx = null, gy = null;
    while (idx > 0) {
      const a = tr[idx], b = tr[idx - 1];
      const step = Math.hypot(a.x - b.x, a.y - b.y);
      if (acc + step >= want) {
        const t = step > 1e-6 ? (want - acc) / step : 0;
        gx = a.x + (b.x - a.x) * t;
        gy = a.y + (b.y - a.y) * t;
        break;
      }
      acc += step;
      idx--;
    }
    let na = pan;                       // 默认顺着前一节直着走（轨迹还没铺开时）
    if (gx !== null) {
      const dx = px - gx, dy = py - gy; // 引导点 -> 前一节 = 该处的身体切线（朝前）
      if (dx * dx + dy * dy > 4) na = Math.atan2(dy, dx);
    }
    // 关节夹角限幅：单节最多转 BEND，身体才是一整条而不是一堆碎片
    let d = na - pan;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    if (d > GT_DRAGON_BEND) d = GT_DRAGON_BEND;
    else if (d < -GT_DRAGON_BEND) d = -GT_DRAGON_BEND;
    pan += d;
    const s = u.segs[i];
    s.ang = pan;
    // 严格按间距摆：本节中心 = 前一节中心 - 朝向 × 间距，相邻节永远首尾相接
    const gap = G.gaps[i] || 0;
    s.x = px - Math.cos(pan) * gap;
    s.y = py - Math.sin(pan) * gap;
    px = s.x; py = s.y;
  }
}
// 当前帧贴到目标的节（位掩码）：头 + 每一节身体，谁扫过就记谁
function gtDragonSegMask(u, e) {
  const cy = e.y - e.h / 2;
  let mask = 0;
  for (let i = 0; i < u.segs.length; i++) {
    const s = u.segs[i];
    // 判定略微收紧（头 46→38 / 身 34→28，身高补偿 0.28→0.22）：
    // 正对碾压仍然全中，但擦身而过的那几节更容易落空 —— 整体命中率降一档
    const r = (i === 0 ? 38 : 28) + e.h * 0.22;
    if (Math.hypot(e.x - s.x, cy - s.y) < r) mask |= (1 << i);
  }
  return mask;
}
// 虹龙全程拦弹：龙头与整条身体都会挡住敌方弹道（待命 / 冲撞 / 游弋都一样）
function gtDragonBlockShots(u) {
  let n = 0;
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    if (!p || p.dead) continue;
    if ((p.cast && p.cast.caster) === u.owner) continue;   // 不吞自己人的弹道
    if (!higuSmashHostile(p, u.owner)) continue;
    let hit = Math.hypot(p.x - u.x, p.y - u.y) < 46;
    if (!hit) {
      for (const s of u.segs) {
        if (Math.hypot(p.x - s.x, p.y - s.y) < 36) { hit = true; break; }
      }
    }
    if (!hit) continue;
    burst(p.x, p.y, 7, '#dff2ff', 5, 24);
    fxRings.push({ x: p.x, y: p.y, t: 0, dur: 12, r0: 2, r1: 28, color: '#e8f6ff', w: 2 });
    projectiles.splice(i, 1);
    n++;
  }
  if (n > 0) sfx.melee();
  return n;
}
// 悬停待命：身体沿正后方铺开，只在横向加一道很缓的蛇行起伏（不然整条龙是根直棍）；
// 轨迹与身体共用同一条曲线，待命结束接上冲撞时不会跳帧
function gtDragonWaitPose(u) {
  const G = gtDragonGeom();
  const ang = u.faceA || 0;
  const bx = -Math.cos(ang), by = -Math.sin(ang);
  const nx = -by, ny = bx;                        // 垂直于身轴的方向
  const t = u.t || 0;
  const amp = 8;
  const wave = dd => Math.sin(dd * 0.032 - t * 0.06) * amp;
  const at = dd => [u.x + bx * dd + nx * wave(dd), u.y + by * dd + ny * wave(dd)];
  const tr = u.trail;
  tr.length = 0;
  for (let dd = DRG.seat; dd > 0; dd -= 16) { const p = at(dd); tr.push({ x: p[0], y: p[1] }); }
  tr.push({ x: u.x, y: u.y });
  const h = u.segs[0];
  h.x = u.x; h.y = u.y; h.ang = ang;
  let off = 0;
  for (let i = 1; i < u.segs.length; i++) {
    off += G.gaps[i];
    const a = at(off), b = at(off + 2);
    const s = u.segs[i];
    s.x = a[0]; s.y = a[1];
    s.ang = Math.atan2(a[1] - b[1], a[0] - b[0]);  // 沿波面的切线（朝前）
  }
}
function gtTickDragon(u, i) {
  if (u.dead) { gtUnits.splice(i, 1); return; }
  u.t++;
  u.cycleT++;
  // 百鬼夜行：虹龙的「攻速」就是冲撞节奏，攻速提升 → 冲撞间隔相应缩短；
  // 但它的移动速度本来就是瓶颈，节奏加快时飞不到下一个落点，
  // 所以共鸣期间飞行速度同步按同一倍率提升（游弋段和冲撞段都加快）
  const resonating = !!(u.owner && u.owner.gtResonT > 0);
  const res = resonating ? GT.resonSpd : 1;
  if (u.stage === 'charge') {
    // 召唤蓄力：先滑到玩家身前，再贴着玩家待命 1 秒（像原作里悬停的那一下），
    // 进度直接读玩家的蓄力条 —— 领域对抗之类把蓄力挂起时，龙也跟着停
    const own = u.owner;
    const locked = !!(own && own.chargeSkill === 'dragon' && own.charging > 0);
    if (locked) u.chargeT = clamp(u.chargeDur - own.charging, 0, u.chargeDur);
    else u.chargeT++;
    if (u.chargeT <= u.chargeIn) {
      const k = u.chargeT / u.chargeIn;
      const ease = 1 - (1 - k) * (1 - k);
      u.x = u.sx + (u.hx - u.sx) * ease;
      u.y = u.sy + (u.hy - u.sy) * ease;
      u.faceA = u.a0;
    } else {
      const ph = u.chargeT - u.chargeIn;
      const amp = clamp(ph / 20, 0, 1);     // 起伏幅度渐入，避免刚到位那一下跳帧
      u.x = u.hx + Math.sin(ph * 0.09) * 10 * amp;
      u.y = u.hy + Math.cos(ph * 0.07) * 7 * amp;
      u.faceA = u.a0 + Math.sin(ph * 0.06) * 0.06 * amp;
    }
    gtDragonWaitPose(u);
    gtDragonBlockShots(u);                 // 待命时挡子弹
    gtDragonTouch(u);                      // 待命时蹭到敌人一样碾压
    if (u.chargeT >= u.chargeDur) { u.cycleT = 0; drgStartStrike(u); gtLockRecall(u.owner, 'f', 60); }   // 召出后 1 秒内不能立刻收回
    gtDragonGhostTick(u, false);           // 蓄力悬停时龙几乎不动，残影会叠成一圈脏边，不采样
    return;
  }
  if (u.stage === 'strike') {
    // 冲撞段：只读锁定那一刻算好的曲线（u.sp），绝不在这里重新取目标 —— 敌人躲开就是空。
    // 路径长度固定，跑完即结束，不追、不续、不提前收。
    u.spS += u.sp.total / u.spDur * res;
    const q = drgAt(u.sp, u.spS);
    u.x = q.x; u.y = q.y; u.faceA = q.ang;
    gtDragonChain(u);
    // 身体每一节都算一次独立的撞击（冲撞途中蹭到也算），累计正好 GT.dragonDmg
    gtDragonTouch(u);
    if (u.spS >= u.sp.total) { u.stage = 'loiter'; u.lp = null; u.lpS = 0; }
  } else {
    // 到点就冲：节奏是死的 180 帧（百鬼夜行时攻速 ×1.5 → 120 帧），不管上一趟游了多久
    if (u.cycleT >= (resonating ? DRG.cycle / GT.resonSpd : DRG.cycle)) {
      drgStartStrike(u);
    } else {
      // 平时就在场上飞 —— 一段一段换落点，看起来是自己在游，不是在跑固定航线
      if (!u.lp) drgPlanLoiter(u);
      u.lpS += u.lpSpd * res;
      const q = drgAt(u.lp, u.lpS);
      u.x = q.x; u.y = q.y; u.faceA = q.ang;
      gtDragonChain(u);
      gtDragonTouch(u);                    // 游弋时蹭到敌人也会碾压
      if (u.lpS >= u.lp.total) { u.lp = null; u.lpS = 0; }
    }
  }
  // 虹龙在任何阶段（待命 / 冲撞 / 游弋）都挡弹：敌方弹道撞到龙头或身体会被撞碎
  gtDragonBlockShots(u);
  // 整条龙共用一个镜像状态，只在明显偏左 / 偏右时才改，正上正下时不会来回抖。
  // 用身体排出来的龙头角（而不是路径切线），路径打结时也不会整条翻过去
  const cf = Math.cos(u.segs[0].ang || 0);
  if (cf > 0.15) u.faceDir = 1;
  else if (cf < -0.15) u.faceDir = -1;
  // 百鬼夜行：虹龙拖一条红色残影（不再给咒灵本体整体染红）
  gtDragonGhostTick(u, resonating);
}
// 虹龙身体碾压：待命 / 冲撞 / 游弋三个阶段都生效 —— 只要身体碰到敌人就掉血。
// 每一节身体算一次独立撞击，整条从头碾到尾累计正好 GT.dragonDmg；
// 同一目标完全离开身体 30 帧后清账，下一次再碰到可以重新累计。
function gtDragonTouch(u) {
  if (!u.segHits) u.segHits = new Map();
  if (!u.owed) u.owed = new Map();
  if (!u.paid) u.paid = new Map();
  if (!u.touchOff) u.touchOff = new Map();
  const per = GT.dragonDmg / u.segs.length;
  const all = (1 << u.segs.length) - 1;
  for (const e of mgFoesOf(u.owner)) {
    if (!e || e.hp <= 0) continue;
    const now = gtDragonSegMask(u, e);
    if (!now) {
      const off = (u.touchOff.get(e) || 0) + 1;
      u.touchOff.set(e, off);
      if (off >= 30) { u.segHits.delete(e); u.owed.delete(e); u.paid.delete(e); u.touchOff.delete(e); }
      continue;
    }
    u.touchOff.set(e, 0);
    const old = u.segHits.get(e) | 0;
    const mask = old | now;
    if (mask === old) continue;
    let bits = mask & ~old, add = 0;
    while (bits) { add++; bits &= bits - 1; }
    u.segHits.set(e, mask);
    // 用累计值取整结算，保证 13 节加起来刚好是 GT.dragonDmg（不会 13×13=169）
    const owed = (u.owed.get(e) || 0) + add * per;
    u.owed.set(e, owed);
    const paid = u.paid.get(e) || 0;
    const dmg = Math.round(owed) - paid;
    if (dmg > 0) {
      u.paid.set(e, paid + dmg);
      // noAdapt：虹龙是「碰到就撞伤」的持续碾压，不走 300/600/900 帧那根解析条；
      // 魔虚罗改由「三次全身贯穿」单独适应（见下面的 mask === all 分支），适应后这 13 节全部归零。
      if (!(e === mahoraga && e.drgAdapt)) mgDamage(u.owner, e, dmg, 'geto_f', { noAdapt: true });
    }
    if (mask === all) {
      // 魔虚罗的适应：读完三次「全身贯穿」，它就摸透虹龙的冲撞了 —— 之后整条龙碾上去 0 伤。
      // 计数在敌人身上（drgPen），魔虚罗每次被重新召唤都是新对象，自然从 0 开始。
      if (e === mahoraga && !e.drgAdapt) {
        e.drgPen = (e.drgPen || 0) + 1;
        if (e.drgPen >= 3) {
          e.drgAdapt = true;
          turnAdaptWheel(e);
          announce('「适应」完成', '魔虚罗已适应虹龙的「贯穿」—— 再碾过来也伤不到它。', '#c9c2d8', 170);
          doFlash('#c9c2d8', .35); doShake(10); sfx.adapt();
          fxRings.push({ x: e.x, y: e.y - e.h / 2, t: 0, dur: 26, r0: 10, r1: 120, color: '#ffe28a', w: 5 });
        } else {
          floater(e.x, e.y - e.h - 54, '贯穿 ' + e.drgPen + '/3 · 魔虚罗开始解析虹龙', '#c9b878', 14);
        }
      }
      const immune = (e === mahoraga && e.drgAdapt);
      floater(e.x, e.y - e.h - 30, immune ? '适应 · 贯穿无效' : '全身贯穿', immune ? '#c9c2d8' : '#eaf8ff', 16);
      if (!immune) {
        // 虹龙出手极快，一趟来回能连穿好几次 —— 不再闪屏，只保留震屏
        doShake(12);
        slowmo = Math.min(slowmo, 0.6);
        sfx.melee();
        for (let n = 0; n < 10; n++) {
          burst(e.x + rand(-40, 40), e.y - e.h / 2 + rand(-30, 30), 2, '#eaf8ff', 6, 24);
        }
      }
    }
  }
}
// 虹龙全程拦弹：龙头与每一节身体都会把敌方弹道撞碎
// 残影采样：共鸣期间每 2 帧记一份骨链（坐标 + 朝向 + 镜像态），6 份 ≈ 最近 12 帧的轨迹。
// 效果结束后不再一份一份往外抽（那样会突然少一道），而是整条拖影原地快速渐隐：
// ghostFade 从 1 线性掉到 0，约 12 帧（0.2 秒）全部散尽。
function gtDragonGhostTick(u, on) {
  if (!u.ghost) u.ghost = [];
  u.ghostT = (u.ghostT || 0) + 1;
  if (on) {
    u.ghostFade = 1;
    if (u.ghostT % 2 === 0) {
      u.ghost.push({
        segs: u.segs.map(sg => ({ x: sg.x, y: sg.y, ang: sg.ang })),
        flip: u.faceDir > 0,
      });
      if (u.ghost.length > 6) u.ghost.shift();
    }
  } else if (u.ghost.length || u.ghostFade > 0) {
    u.ghostFade = Math.max(0, (u.ghostFade == null ? 1 : u.ghostFade) - 1 / 12);
    if (u.ghostFade <= 0) { u.ghost.length = 0; u.ghostFade = 0; }
  }
}
