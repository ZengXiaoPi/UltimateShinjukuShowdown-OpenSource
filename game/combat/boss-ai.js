// ---------- 宿傩 AI ----------
// 宿傩的攻击倍率（含「没收」刑带来的 -50% 攻击）
function sukunaAtkMul() {
  // 「没收」刑 -50%
  return (sukuna.atkMult || 1) * (sukuna.atkDown > 0 ? 0.5 : 1);
}
// 近战「捌」扇面判定的两个半轴（判定与刀光共用同一组数，看到多大就打到多大）：
//   RX = 身前 150 —— 原来是身前 55 的一条窄缝，现在整个人横着站都躲不开；
//   RY = 上下各 170 —— 一跳最高约 122（初速 14、重力 0.8），单跳一定在刀风里，
//   想空过这一刀只能把二段跳卡到最高点（+200 左右）或者拉开水平距离。
const RYO_MELEE_RX = 150, RYO_MELEE_RY = 170;

function sukunaAI() {
  if(sukuna.abyss && Abyss.tick(sukuna))return;
  if (bossDomainLocked(sukuna)) { sukuna.vx = 0; sukuna.attacking = sukuna.telegraph = 0; return; }
  if (yukiGarudaRestrained(sukuna)) return;
  if (uraumeFallFrozen(sukuna)) return;
  if (sukuna.todoDuelCaught || naoyaRushCaught(sukuna)) return;
  const s = sukuna;
  if (s.hp <= 0) return;
  // 虎杖领域 · 音游判定：双方都被钉死在两侧，宿傩这边只站着（位置由 yrTick 写死）
  if (yrLocked(s)) { s.vx = 0; s.attacking = 0; s.telegraph = 0; return; }   // 收束阶段宿傩已经能动 —— 那是留给领域对抗的窗口
  // 简注：简易领域改成全高直线带后不再阻挡宿傩（否则等于把地图劈成两半）
  if (s.domainStun > 0) return; // 停滞中
  if (s.bind > 0) { s.vx = 0; return; }        // 束缚（甚尔 万里锁 / 天逆鉾）：完全无法行动
  if (s.ryoHeld > 0) { s.vx = 0; return; }     // 被「捌」抬起：悬在半空，动不了也出不了手
  if (s.kotodamaLock > 0) { s.vx = 0; return; } // 咒言 · 定身：完全无法行动（表现与束缚不同）
  if (s.paralyze > 0) { s.vx = 0; return; }    // 麻痹（鹿紫云回授电击）：效果同束缚，表现不同
  // 眩晕 / 力竭硬直：不出手也不走位。只在「脚踩实地」时才把余速拖住 ——
  // 被甩飞、被击退的那段抛物线照常飞完，否则「捌」收刀的甩飞会被当场钉住。
  if (s.stun > 0) { s.stun--; if (s.onGround) s.vx *= 0.5; return; }
  // 赫「斥力压制」：被推开与落地余韵里不出手也不走位；
  // 它不是定身 —— 御厨子的必中斩不受影响（见 sukunaDomainTick 的暂停条件）
  if (s.redPin > 0) { if (s.onGround) s.vx *= 0.5; return; }
  // 被幻兽琥珀冲击波顶着：出手与领域一律停摆，只能艰难抵御
  // （推退与火花见 amberBeamTick；这里刻意不做 vx 衰减，否则推不动）
  if (s.beamLock > 0) return;
  // 追加技「灶·开」：魔虚罗每完全适应一种术式，整片战场就点着一次（最多三次）
  // 不是从宿傩身上发出来的，所以他不用起手，边打边放
  if (!fugaBoss && gojo && gojo.hp > 0 && gojo.key === 'mahoraga' && s.jutsuSealed <= 0 && !(s.skillSeal > 0)
      && mahoAdaptCount(gojo) > (s.fugaCount || 0)) {
    s.fugaCount = mahoAdaptCount(gojo);
    startBossFuga();
  }
  s.aiTimer -= uraumeSlowRate(s);
  s.domainCd -= uraumeSlowRate(s);

  // 领域展开（术式封绝期间无法发动）
  if (s.domainCd <= 0 && s.domainActive <= 0 && s.jutsuSealed <= 0 && !(s.skillSeal > 0)) {
    s.domainCd = Math.round(1500 * DIFF.aiMult);
    // 玩家的领域已经立起 —— 宿傩硬开「伏魔御厨子」，两个结界正面互削（玩家是先手，占主导）
    if (myDomainUp() && DOMAIN_CLASH[gojo.key] && gojo.hp > 0 && !slotActive()) {
      startDomainClash(true);
      return;
    }
    s.domainActive = 520;
    domains.push({ type: 'shrine', t: 0, dur: 520 });
    announce('领域展开 · 伏魔御厨子', s.abyss?'「好好品尝吧。」':'必中斩击的领域！不断移动躲避，或用你的领域／术式对撞！', '#ff9a6a', 200);
    doFlash('#ff7a4a', .4); doShake(10);
    return;
  }

  if (s.aiTimer > 0) {
    // 简单追踪
    if (dist(s, gojo) > 220 && rnd() < 0.03) s.vx += Math.sign(gojo.x - s.x) * 0.6;
    return;
  }

  const d = dist(s, gojo);
  if(s.abyss && Abyss.choose(s,d)) return;
  const roll = rnd();
  if (d < 110 && !(s.skillSeal > 0)) {
    // 近战「捌」
    s.todoLockedAim = null;
    s.telegraph = 26; s.attacking = 46; s.attackKind = 'melee';
    if(s.abyss) Abyss.rollBlack(s);
    s.aiTimer = Math.round(70 * DIFF.aiMult);
  } else if (roll < 0.55 && !(s.skillSeal > 0) && s.jutsuSealed <= 0 && s.dismantleSealed <= 0) {
    // 远程「解」（术式封绝 / 「解」被没收期间无法使用）
    s.todoLockedAim = null;
    s.attackKind = 'ranged'; s.attacking = 20; s.telegraph = 0;
    s.aiTimer = Math.round(75 * DIFF.aiMult);
  } else {
    // 突进
    s.vx = Math.sign(gojo.x - s.x) * 11;
    s.aiTimer = Math.round(60 * DIFF.aiMult);
    burst(s.x, s.y - 4, 8, '#ff9a6a', 4);
  }
}

function sukunaAttackTick() {
  if (yukiGarudaRestrained(sukuna)) return;
  if (uraumeFallFrozen(sukuna)) return;
  if (naoyaRushCaught(sukuna)) return;
  const s = sukuna;
  if (s.attacking <= 0) return;
  if (s.skillSeal > 0) { s.attacking = s.telegraph = 0; return; }
  if (s.bind > 0 || s.paralyze > 0 || s.kotodamaLock > 0 || s.stun > 0 || s.redPin > 0) { s.attacking = 0; s.telegraph = 0; return; } // 束缚 / 麻痹 / 定身 / 眩晕 / 斥力压制：攻击被强制打断
  const attackBefore = s.attacking;
  const rate = uraumeSlowRate(s);
  s.attacking = Math.max(0, s.attacking - rate);
  if (s.telegraph > 0) {
    s.telegraph = Math.max(0, s.telegraph - rate);
    if (s.telegraph === 0 && s.attackKind === 'melee') {
      // 捌：身前一大片扇形斩。
      // 判定原来是「腰线 ±60 × 身前 55」的一条窄缝，而玩家一跳能跃起 122px ——
      // 在起手这 0.43 秒里按一下跳，整刀必然落空，「跳」成了近战的万能解。
      // 现在改成半椭圆扇面（前 150 / 上 170 / 下 170）：跳起来也在刀风里，
      // 想躲只能拉开到扇面外，或者用无敌帧 / 闪避 / 无下限硬吃。
      // 判定与刀光用同一组 rx / ry，看到多大就打到多大。
      const cx = s.x + s.facing * 8;
      const cy = s.y - s.h / 2;
      const rx = RYO_MELEE_RX + gPadX(), ry = RYO_MELEE_RY + gPadY();
      const dx = (gojo.x - cx) * s.facing;
      const dy = (gojo.y - gojo.h / 2) - cy;
      const hit = gojo.hp > 0 && dx > -24 && (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1;
      slashes.push({ type: 'enemyMelee', x: cx, y: cy, dir: s.facing, t: 0, dur: 16, rx: rx, ry: ry });
      burst(cx + s.facing * 44, cy, 18, '#ff6a6a', 6);
      sfx.enemySlash();
      if (hit) {
        const black = s.abyss && s.abyss.black;
        const dealt = damageGojo(85 * (black?2.5:1) * s.dmgMult * sukunaAtkMul() * (s.daze > 0 ? 0.75 : 1), 'slash', { mahoType: 'ryomen_e' });
        if(black && dealt>0) Abyss.blackHit(s);
      } else {
        floater(cx + s.facing * 44, cy - 10, '斩 空', '#9a8fb8', 13);   // 打空要有反馈，玩家才知道自己怎么躲开的
      }
    }
  }
  if (s.attackKind === 'ranged' && attackBefore > 10 && s.attacking <= 10) {
    // 解：瞄准玩家当前高度与位置的追踪角度斩击
    const n = 2 + (rnd() < 0.5 ? 1 : 0);
    const sx0 = s.x + s.facing * 30, sy0 = s.y - s.h / 2;
    const aim = s.todoLockedAim ? s.todoLockedAim.angle : Math.atan2((gojo.y - gojo.h / 2) - sy0, gojo.x - sx0);
    for (let i = 0; i < n; i++) {
      const ang = aim + rand(-0.14, 0.14);
      const spd = rand(7, 8.6);
      projectiles.push({
        type: 'dismantle', x: sx0, y: sy0 + rand(-12, 12),
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        r: 10, t: 0, life: 160
      });
    }
    announce('「解」', '', '#ff9a6a', 40);
    sfx.enemySlash();
  }
}

// ---------- BOSS 宿傩 · 追加技「灶·开」 ----------
// 魔虚罗已经完全解析了几种术式（0 ~ 3）
function mahoAdaptCount(g) {
  if (!g || g.key !== 'mahoraga' || !g.mahoTypes) return 0;
  let n = 0;
  for (const k in MAHO_ADAPT_TYPES) if (g.mahoTypes[MAHO_ADAPT_TYPES[k]]) n++;
  return n;
}
// 起手：不是宿傩出招，是整片战场被点着 —— 一条横贯全屏的粗红线
function startBossFuga(noGroundFire=false) {
  fugaBoss = { t: 0, y: gojo.y - gojo.h / 2, locked: false, noGroundFire };
  announce('灶 · 开', '「—— 燃尽吧。」', '#ff8a5a', 180);
  sfx.charge();
}
// 放出去：红线化作横贯全屏的火斩（横向无处可躲，只能靠纵向位移躲）
function fireBossFuga(f) {
  fugaBeam = { y: f.y, t: 0, dur: 28 };
  doFlash('#ff8a3a', .55); doShake(18); slowmo = 0.35;
  burst(gojo.x, f.y, 26, '#ffb06a', 10, 60);
  sfx.enemySlash(); sfx.mahoArrive();
  // 原身常规版300；魔虚罗适应触发的追加版仍为1000并铺地火。
  if (gojo && gojo.hp > 0
      && Math.abs((gojo.y - gojo.h / 2) - f.y) < FUGA_BOSS.band + 34 + gPadY()) {
    damageGojo(f.noGroundFire?300:FUGA_BOSS.dmg, 'fire',{bossFuga:true});
    fxRings.push({ x: gojo.x, y: gojo.y - gojo.h / 2, t: 0, dur: 26, r0: 10, r1: 170, color: '#ff8a3a', w: 6 });
  }
  if(f.noGroundFire)return;
  // 全场地火：铺满整条地面，每簇 10 秒、每秒 120（间距 96，刚好接上、不会叠着烧）
  for (let fx = 48; fx < W; fx += 96) {
    fugaFires.push({ x: fx, t: 0, dur: FUGA_BOSS.fireDur, acc: 0, dmg: FUGA_BOSS.fireDmg, victim: gojo });
  }
}
// 每帧推进：3 秒蓄力，前 2.5 秒红线纵向跟着魔虚罗走，最后 0.5 秒锁定
function fugaBossTick() {
  const f = fugaBoss;
  if (!f || sukuna.skillSeal > 0) return;
  if (!f.locked) {
    // 粗红线的纵向位置始终跟着魔虚罗：他跳起来整条线抬、落地整条线落
    const ty = gojo.y - gojo.h / 2;
    f.y += (ty - f.y) * 0.4;
    if (f.t >= FUGA_BOSS.lockAt) {
      f.locked = true;                   // 发射前 0.5 秒：红线钉死，只给这半秒的闪避窗
      floater(gojo.x, gojo.y - gojo.h - 40, '锁 定', '#ff5a3a', 18);
    }
  }
  f.t++;
  if (f.t >= FUGA_BOSS.aim) { fireBossFuga(f); fugaBoss = null; }
}
// 火斩残影的淡出（放在全局推进里，宿傩被打死也不影响这一层画面的收尾）
function fugaBeamTick() {
  if (!fugaBeam) return;
  fugaBeam.t++;
  if (fugaBeam.t >= fugaBeam.dur) fugaBeam = null;
}

// 伏魔御厨子内的斩击
let shrineTick = 0;
// 场上是否有伏黑惠的「嵌合暗翳庭」（还在、没在收拢）：御厨子的斩击节奏要跟着一起放慢
function mgDomainUp() {
  for (const d of domains) if (d.type === 'megumi' && !d.collapsing) return true;
  return false;
}
function sukunaDomainTick() {
  const s = sukuna;
  if (s.domainActive <= 0) return;
  s.domainActive--;
  if (s.skillSeal > 0 || bossDomainLocked(s) || todoActiveDuel() || naoyaFrozen(s) || uraumeFallFrozen(s)) return;
  // 只有「结界级」的硬控能让御厨子的必中斩停摆：束缚 / 裂口女定身 / 麻痹 / 咒言锁定。
  // 普通眩晕（stun）不再停斩 —— 眩晕来源太多、时长又长，斩击会被压得几乎打不出来。
  if (s.bind > 0 || s.ripperLock > 0 || s.paralyze > 0 || s.kotodamaLock > 0 || miwaLateCutActive(s)) return;
  // 嵌合暗翳庭：必中斩击的间隔也翻倍（26 帧 → 约 52 帧）—— 每两帧才推进一格
  if (!(mgDomainUp() && frame % 2 === 0)) shrineTick += uraumeSlowRate(s);
  if (shrineTick >= 26 - 1e-9) {
    shrineTick = Math.max(0, shrineTick - 26);
    // 必中领域：玩家附近 + 随机位置生成延迟斩击
    const spots = [
      { x: gojo.x + rand(-30, 30), y: gojo.y - gojo.h / 2 },
      { x: rand(80, W - 80), y: GROUND - rand(10, 90) },
    ];
    for (const sp of spots) {
      if (todoBlocksDomainSlash(gojo, sp.x, sp.y)) continue;
      if (gtInSimpleDomain(sp.x, sp.y)) continue;   // 简易领域内不生成伏魔御厨子的斩击
      slashes.push({
        type: 'shrineSlash', x: sp.x, y: sp.y, t: 0, dur: 55, r: 46,
        triggerAt: 32, hitDone: {}
      });
    }
  }
}

// ---------- 魔虚罗 AI ----------
function mahoragaAI() {
  if (yukiGarudaRestrained(mahoraga)) return;
  if (uraumeFallFrozen(mahoraga)) return;
  if (naoyaRushCaught(mahoraga)) return;
  const m = mahoraga;
  if (!m || !m.alive) return;
  /* 虎杖领域 · 音游判定：被结界钉在原地跟着拍子蹦，不出手也不走。
     位置由 yrTick 每帧按住（管位置），这里管决策 —— 两道门缺一不可：
     只锁位置的话，它还会对着已经被拽走的玩家抬手出拳。 */
  if (yrLocked(m)) { m.vx = 0; m.telegraph = 0; m.attacking = 0; return; }
  if (m.paralyze > 0) { m.paralyze--; m.vx = 0; m.telegraph = 0; return; }  // 麻痹（回授电击）
  if (m.stun > 0) { m.stun--; return; }
  // 赫「斥力压制」：魔虚罗同样会被斥力顶住，但它的领域/斩击无关，只是不能出手
  if (m.redPin > 0) { m.redPin--; if (m.onGround) m.vx *= 0.5; return; }
  m.atkTimer--;
  // 目标：玩家与在场多魂异性体里更近的那一个 —— 几魂挡在面前时，魔虚罗会转而揍它
  let tgt = gojo, bestD = Math.abs(gojo.x - m.x);
  for (const k of mahitoKikons) {
    if (!k || !k.alive) continue;
    const kd = Math.abs(k.x - m.x);
    if (kd <= bestD) { bestD = kd; tgt = k; }
  }
  const dxT = tgt.x - m.x;
  if (Math.abs(dxT) > 4) m.facing = dxT >= 0 ? 1 : -1;   // 转身面向目标，重拳才会砸对方向
  const d = Math.abs(dxT);
  if (d > 70) {
    m.vx = clamp(m.vx + Math.sign(dxT) * 0.35, -3.2, 3.2);
  } else {
    m.vx *= 0.8;
    if (m.atkTimer <= 0) {
      m.atkTimer = 110; m.telegraph = 24;
    }
  }
  if (m.telegraph > 0) {
    m.telegraph = Math.max(0, m.telegraph - uraumeSlowRate(m));
    if (m.telegraph === 0) {
      if (typeof MAHORAGA_MODEL !== 'undefined') MAHORAGA_MODEL.impact(m, frame);
      const hx = m.x + m.facing * 52, hy = m.y - m.h / 2;
      slashes.push({ type: 'mahoPunch', x: hx, y: hy, dir: m.facing, t: 0, dur: 16, hitDone: {} });
      doShake(8);
      sfx.mahoAtk();
      burst(hx, hy, 18, '#ffffff', 7);
      if (Math.abs(gojo.x - hx) < 60 + gPadX() && Math.abs((gojo.y - gojo.h / 2) - hy) < 65 + gPadY()) {
        // 已适应无限的重拳：无视无下限
        damageGojo(100, 'maho');
        floater(gojo.x, gojo.y - gojo.h - 30, '魔虚罗重拳！', '#ff6a6a', 14);
      }
    }
  }
}
