// ============================================================================
//  ★ 伏黑惠（十种影法术） / 魔虚罗（八握剑异戒神将）★
//  新增角色的全部实现：式神实体、嵌合暗翳庭、适应之轮、魔虚罗降临演出，
//  以及两者共用的 canvas 绘制。函数声明在文件末尾也不会影响 SKILL 表引用
//  （函数声明会提升）；常量 MG / MAHO_ADAPT_TYPES 在 6850 行附近已先行声明。
// ============================================================================

// ---------- 通用：所属领域 / 对手列表 / 伤害入口 ----------
function mgOwnDomain(owner) {
  for (const d of domains) {
    if (d.type === 'megumi' && d.owner === owner && !d.collapsing) return true;
  }
  return false;
}
// 一方的对手：故事模式 = 宿傩 + 宿傩召唤出来的魔虚罗实体；
// 乱斗模式 = 对面的那名战士（3v3 其余队员不参与召唤物结算）。
function mgFoesOf(owner) {
  if (brawl()) {
    const f = foeOfF(owner);
    return (f && f.hp > 0) ? [f] : [];
  }
  const out = [];
  if (sukuna && sukuna.hp > 0) out.push(sukuna);
  if (mahoraga && mahoraga.alive) out.push(mahoraga);
  if(agitoTarget()&&sukuna!==agitoTarget())out.push(agitoTarget());
  return out;
}
function mgNearestFoe(owner, x) {
  let best = null, bd = Infinity;
  const from = (x === undefined || x === null) ? owner.x : x;
  for (const e of mgFoesOf(owner)) {
    const d = Math.abs(e.x - from);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
// 式神伤害统一入口：切到「召唤者」的阵营上下文结算；
// 施术方处在自己的嵌合暗翳庭里时，式神伤害 ×1.5。
function mgDamage(owner, target, base, type, opts) {
  opts = opts || {};
  if (!owner || !target || target.hp <= 0) return 0;
  // 暴君隐身：式神这一口咬空（返回 0，调用方就不会再给击飞 / 火花 / 音效）
  if (tbossGhost(target)) return 0;
  const o = { mult: (opts.mult || 1) * (mgOwnDomain(owner) ? MG.rBuff : 1) };
  if (opts.noAdapt) o.noAdapt = true;
  if (opts.instant) o.instant = true;
  if (!brawl() && target === mahoraga) {
    return withCast({ caster: owner, target: sukuna || target }, function () {
      return skillDamageMaho(base, type, o);
    });
  }
  return withCast({ caster: owner, target: target }, function () {
    return skillDamage(base, type, o);
  });
}
// 麻痹（鵺）：宿傩走 paralyze；玩家型实体没有这个字段，退化成眩晕
function mgParalyze(target, frames) {
  if (!target) return;
  if (!brawl() && target === sukuna) {
    target.paralyze = Math.max(target.paralyze || 0, frames);
    target.vx = 0;
    target.attacking = 0; target.telegraph = 0;
  } else {
    target.stun = Math.max(target.stun || 0, frames);
  }
}
// 眩晕（满象）：两边都走 stun
function mgStunFoe(target, frames) {
  if (!target) return;
  target.stun = Math.max(target.stun || 0, frames);
  if (!brawl() && target === sukuna) {
    target.vx = 0;
    target.attacking = 0; target.telegraph = 0;
  }
}

// ---------- 伏黑惠 · 技能 ----------
function megumiJ() {
  const g = gojo;
  setCd('atk', g.cdMax.atk);
  // 伤害由拳风本身结算（tickSlashes 用 J_DMG.megumi=24 → 类型 megumi_atk），
  // 与真人 / 漏瑚的普攻同一套，不再额外 instantStrike。
  slashes.push({
    type: 'punch', x: g.x + g.facing * 30, y: g.y - g.h * 0.55,
    dir: g.facing, t: 0, dur: 10, hitDone: {}, color: '#5f86c9',
  });
  for (let i = 0; i < 7; i++) {
    particles.push({
      x: g.x + g.facing * rand(20, 48), y: g.y - g.h * rand(0.35, 0.75),
      vx: g.facing * rand(1, 3.4), vy: rand(-1.8, 1), t: 0, life: rand(10, 20),
      color: rnd() < 0.5 ? '#7f9fd8' : '#15151f', size: rand(1.5, 3.4),
    });
  }
  sfx.melee();
}
function megumiQ() {
  const g = gojo;
  setCd('q', g.cdMax.q);
  const owner = g, cast = CAST || null;
  // 冲刺方向：面朝最近的敌人；没有敌人就沿当前朝向
  const t0 = mgNearestFoe(g, g.x);
  const dir = t0 ? (t0.x >= g.x ? 1 : -1) : g.facing;
  const bx = clamp(g.x + dir * 26, 30, W - 30);
  // 一黑一白：高速直线冲刺穿透，各结算一次 40（合计两段）
  // 两只同时出场；白犬站位略靠后（先入列，黑犬压在上面），最高速只有黑犬的 75%，越跑越拉开
  mgUnits.push({ kind: 'dog', tone: '#e8ecf4', owner, cast, x: clamp(bx - dir * 68, 30, W - 30), y: GROUND, facing: dir, t: 0, life: MG.dogLife, walkT: 0, spd: 0, spdMax: MG.dogSpeed * MG.dogSlow, spawnT: 0, hitSet: new Set() });
  mgUnits.push({ kind: 'dog', tone: '#12121a', owner, cast, x: bx, y: GROUND, facing: dir, t: 0, life: MG.dogLife, walkT: 0, spd: 0, spdMax: MG.dogSpeed, spawnT: 0, hitSet: new Set() });
  announce('玉犬', '「——上，玉犬。」', '#5f86c9', 110);
  floater(g.x, g.y - g.h - 30, '玉犬 · 黑白双犬', '#8fb0e0', 14);
  for (let i = 0; i < 18; i++) {
    const a = rand(-Math.PI, Math.PI);
    particles.push({
      x: bx + rand(-20, 20), y: GROUND - rand(4, 40),
      vx: Math.cos(a) * rand(1, 3), vy: Math.sin(a) * rand(1, 2) - 1, t: 0, life: rand(12, 26),
      color: rnd() < 0.5 ? '#0a0a12' : '#5f86c9', size: rand(1.6, 4),
    });
  }
  fxRings.push({ x: bx, y: GROUND - 20, t: 0, dur: 16, r0: 4, r1: 52, color: '#5f86c9', w: 2 });
  sfx.charge();
}
function megumiE() {
  const g = gojo;
  setCd('e', g.cdMax.e);
  const tgt = mgNearestFoe(g, g.x);
  const ax = clamp(tgt ? tgt.x : g.x + g.facing * 200, 110, W - 110);
  // 鵺：从高空坠入、在战场上空盘旋，之后每 2s 落一道雷
  mgUnits.push({
    kind: 'nue', owner: g, cast: CAST || null,
    x: ax, y: MG.nueY - 260, scale: MG.nueScale * 0.62,
    roll: -0.10, flap: 0.18, spread: 0.30, sway: 0, alpha: 0,
    headTilt: 0, claw: 0,
    t: 0, strikesDone: 0, boltT: 0, boltX: ax, boltY: GROUND - 60, boltSeed: 0,
    target: tgt, leaveX: null, leaveY: null,
  });
  announce('鵺', '「——盘旋吧。」', '#7fa8c8', 120);
  sfx.charge();
}
function megumiF() {
  const g = gojo;
  setCd('f', g.cdMax.f);
  const tgt = mgNearestFoe(g, g.x);
  const tx = clamp(tgt ? tgt.x : g.x + g.facing * 170, 120, W - 120);
  // 满象：蓄力 0.5 秒（落点先亮预警），之后才从画面之外砸下来；伏黑惠这 0.5 秒站定
  // house：彩蛋骰子，20% 把模型换成「倒过来的两层小楼」。伤害 / 半径 / 眩晕全走原来那套
  mgUnits.push({ kind: 'eleph', owner: g, cast: CAST || null, x: tx, t: 0, chg: MG.elephCharge,
    hitDone: false, house: mgHouseRoll(tx) });
  announce('满象', '「——蓄力，踏平它。」', '#8e96a4', 190);
  floater(g.x, g.y - g.h - 26, '满象 · 蓄力', '#8e96a4', 14);
  sfx.charge();
}
function megumiR() {
  const g = gojo;
  setCd('r', g.cdMax.r);
  domains.push({ type: 'megumi', t: 0, dur: MG.rDur, owner: g, cast: CAST || null });
  announce('领域展开 · 嵌合暗翳庭',
    '「——沉进影子里吧。」影子吞没战场，敌人的动作慢了一半，式神的獠牙锋利了一倍。', '#5f86c9', 200);
  doFlash('#0a0d18', .6); doShake(16); slowmo = 0.4;
  sfx.domainIn();
  burst(g.x, g.y - g.h / 2, 44, '#5f86c9', 9, 64);
  fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 30, r0: 8, r1: 240, color: '#5f86c9', w: 5 });
}
// 潜影：空中 = 影步瞬移；地面 = 沉进影子潜伏 1.5 秒（出影之后冷却才开始走）
function megumiBlink() {
  const g = gojo;
  // 乱斗模式里 AI 侧的伏黑惠不走潜影：那边没有跳跃键跃出的操作习惯，会一直卡在影子里
  // 但 2P 是真人，必须和 1P 用同一套潜影（否则双人对战时 P2 的伏黑惠少一个技能）
  const canShadow = !brawl() || g === A || p2On();
  if (g.mgShadow > 0) {                                          // 影中再按瞬移键不再出影：改用跳跃键跃出
    floater(g.x, g.y - g.h - 10, '潜影中 · 按跳跃键跃出', '#8fb0e0', 13);
    return;
  }
  if (canShadow && g.onGround && g.y >= GROUND - 2) { mgShadowIn(g); return; }
  setCd('blink', g.cdMax.blink);
  blinkMove(MG.blinkDist, MG.blinkInv, 60, '#5f86c9', '潜影');
}
// 潜入影子：无敌 + 不能行动，冷却冻结（出影那一刻才写回满冷却）
function mgShadowIn(g) {
  g.mgShadow = MG.shadowDur;
  g.mgShadowFx = 0;
  g.vx = 0; g.vy = 0; g.y = GROUND;
  g.cds.blink = 0;
  floater(g.x, g.y - g.h - 10, '潜影', '#5f86c9', 15);
  for (let i = 0; i < 18; i++) {
    particles.push({
      x: g.x + rand(-26, 26), y: GROUND - rand(0, 12),
      vx: rand(-0.8, 0.8), vy: rand(0.6, 2.6), t: 0, life: rand(14, 28),
      color: rnd() < 0.5 ? '#05060c' : '#2c3f66', size: rand(3, 8),
    });
  }
  fxRings.push({ x: g.x, y: GROUND - 4, t: 0, dur: 22, r0: 8, r1: 66, color: '#0a0d18', w: 5 });
  sfx.blink();
}
// 出影：这一刻起冷却开始计算；出影瞬间给一小段无敌，免得刚露头就被贴脸砍死
// （两个调用点都已经确认「人还在影中」，这里不再重复判 mgShadow —— 自动出影时它已减到 0）
function mgShadowOut(g, early) {
  if (!g) return;
  g.mgShadow = 0;
  g.blinkInvuln = Math.max(g.blinkInvuln || 0, MG.shadowExitInv);
  g.cds.blink = Math.max(1, g.cdMax.blink) + MG.shadowCdExtra;   // 冷却从出影起算，且潜入影子要多付 0.2 秒

  floater(g.x, g.y - g.h - 10, early ? '出影' : '潜影 · 结束', '#8fb0e0', 14);
  for (let i = 0; i < 16; i++) {
    particles.push({
      x: g.x + rand(-24, 24), y: GROUND - rand(0, 8),
      vx: rand(-2.2, 2.2), vy: -rand(1.4, 4.6), t: 0, life: rand(12, 26),
      color: rnd() < 0.5 ? '#0b0d18' : '#5f86c9', size: rand(2.5, 6),
    });
  }
  fxRings.push({ x: g.x, y: GROUND - 4, t: 0, dur: 18, r0: 10, r1: 58, color: '#0a0d18', w: 3 });
  sfx.blink();
}
// 影中的逐帧：贴着地面滑行（可以左右移动），倒数结束后自动出影
function mgShadowTick(g) {
  // 人已经化进影子里：锁在地面、不浮起来，但水平方向照常由移动输入推动
  g.y = GROUND; g.vy = 0;
  g.mgShadow--;
  if (frame % 8 === 0) {
    particles.push({
      x: g.x + rand(-30, 30), y: GROUND - rand(0, 4),
      vx: rand(-0.4, 0.4), vy: rand(0.8, 2.2), t: 0, life: rand(14, 26),
      color: rnd() < 0.6 ? '#05060c' : '#2c3f66', size: rand(2, 5),
    });
  }
  if (g.mgShadow <= 0) mgShadowOut(g, false);
}

// ---------- 抓鵺飞行 ----------
// 伏黑惠跳上盘旋中的鵺 → 一只手抓住它、吊在鸟腹下面随它一起飞：
// 不受重力，A/D 左右、按住跳跃键上升（松手缓慢下沉），一直飞到鵺离场为止。
// 抓着的时候鵺的落雷照常按自己的节拍打出，不受影响。
function mgNueLeaveAt() {
  return MG.nueSummon + MG.nueFirst + MG.nueGap * (MG.nueStrikes - 1) + MG.nueBoltDur;
}
// 满象蓄力中（落点还在聚影）：这 1 秒里召唤者站定，不能走 / 跳 / 出招
function mgElephCharging(g) {
  if (!g) return false;
  for (const u of mgUnits) if (u.kind === 'eleph' && u.owner === g && u.chg > 0) return true;
  return false;
}
function mgNueTryGrab(g) {
  if (brawlVoidLocked(g)) return;
  if (!g || g.mgRide || g.key !== 'megumi' || g.hp <= 0) return;
  if (g.onGround || g.mgShadow > 0 || g.charging > 0 || mgElephCharging(g) || g.ryoHeld > 0) return;
  for (const u of mgUnits) {
    if (u.kind !== 'nue' || u.ridden) continue;
    if (u.owner !== g) continue;                                  // 乱斗：只抓自己的鵺，抓不了对面的
    if (u.t <= MG.nueSummon || u.t >= mgNueLeaveAt()) continue;   // 还在坠入 / 已经起飞：抓不到
    if (Math.abs(u.x - g.x) > 74) continue;
    // 上下容差放宽：鵺盘旋得很高，跳满三段也够不着鸟腹，判定要按「够得着爪子」算
    if (Math.abs((g.y - g.h * 0.55) - u.y) > 150) continue;
    g.mgRide = u;
    u.ridden = true;
    g.y = u.y + MG.nueRideHang;
    g.vy = 0; g.vx = 0; g.onGround = false; g.jumps = 0;
    floater(g.x, g.y - g.h - 20, '抓取 · 鵺', '#7fa8c8', 15);
    fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 18, r0: 6, r1: 54, color: '#7fa8c8', w: 2 });
    sfx.jump2();
    return;
  }
}
function mgNueRideEnd(g, quiet) {
  if (!g || !g.mgRide) return;
  const u = g.mgRide;
  g.mgRide = null;
  if (u) u.ridden = false;
  g.vy = 1.6; g.onGround = false; g.jumps = 0;
  if (!quiet) floater(g.x, g.y - g.h - 20, '脱手', '#8fb0e0', 13);
}
// 抓着鵺时的「物理」：这里直接接管位置，不再走重力 / 落地那套
function mgNueRidePhysics(g) {
  const u = g.mgRide;
  if (!u || g.hp <= 0 || mgUnits.indexOf(u) < 0 || u.t >= mgNueLeaveAt()) {
    mgNueRideEnd(g);
    return;
  }
  const jumpHeld = ((g === B) && (P2.on || NETG.on)) ? downP2('jump') : down('jump');
  if (jumpHeld) g.y -= MG.nueRideSpeed;
  else g.y += MG.nueRideSpeed * 0.28;        // 松手就缓缓往下沉，不会一直悬着
  g.y = clamp(g.y, 118, GROUND - 6);
  g.x = clamp(g.x + g.vx, 34, W - 34);
  g.vx *= 0.88;
  g.vy = 0;
  g.onGround = false;
  g.jumps = 0;                               // 挂在鸟上时按满地跳，落地后照常能跳
  u.x = clamp(g.x, 40, W - 40);
  u.y = g.y - MG.nueRideHang;
  if (frame % 8 === 0) {
    particles.push({
      x: u.x + rand(-30, 30), y: u.y + rand(-10, 20),
      vx: rand(-1.2, 1.2), vy: rand(0.4, 1.8), t: 0, life: rand(12, 22),
      color: rnd() < 0.5 ? '#7fa8c8' : '#0a0d18', size: rand(1.6, 3.6),
    });
  }
}
// 手机上跳跃键是「点一下」，没有按住语义：抓鸟时点一次就往上窜一段
function mgNueRideUp(g) {
  if (!g || !g.mgRide) return;
  g.y = clamp(g.y - 40, 118, GROUND - 6);
  g.mgRide.y = g.y - MG.nueRideHang;
}

// ---------- 十种影法术 · 式神逐帧 ----------
function mgTickDog(u, i) {
  u.t++;
  // 出场就位（保留 spawnT 供延迟出场时使用）
  if (u.spawnT > 0) { u.spawnT--; return; }
  if (!u.hitSet) u.hitSet = new Set();
  // 起步加速：速度线、步态都跟着当前速度走，跑到满速才最凶
  u.spd = Math.min(u.spdMax || MG.dogSpeed, (u.spd || 0) + MG.dogAccel);
  u.walkT += 0.0095 * u.spd;            // 满速时约 10 帧一个完整 gallop
  u.x += u.facing * u.spd;              // 直线冲，不寻敌、不停顿
  // 穿透判定：每名对手只结算一次，命中后继续往前冲
  for (const e of mgFoesOf(u.owner)) {
    if (u.hitSet.has(e)) continue;
    if (Math.abs(e.x - u.x) > MG.dogRange) continue;
    // 纵向也要判：玉犬是贴地冲刺，跳起来 / 悬空的人不该被咬到
    if (Math.abs((e.y - e.h / 2) - (GROUND - 26)) > MG.dogTall) continue;
    u.hitSet.add(e);
    const dmg = mgDamage(u.owner, e, MG.dogDmg, 'megumi_q');
    if (dmg > 0) {
      // 轻微击飞：顺着冲刺方向掀一下，增强受击反馈
      e.vx += u.facing * MG.dogKnock;
      e.vy = Math.min(e.vy, -5.5);
      burst(e.x, e.y - e.h * 0.5, 10, u.tone, 5, 22);
    }
    burst(u.x - u.facing * 18, GROUND - 26, 10, u.tone, 4, 20);
    sfx.melee();
  }
  // 到屏幕边缘：掉头再冲一趟（只折返一次）
  if (!u.bounced && u.t > 8 && ((u.facing < 0 && u.x < 30) || (u.facing > 0 && u.x > W - 30))) {
    u.bounced = true;
    u.bounceX = u.x;
    u.facing *= -1;
    u.spd = 0;
    u.walkT = 0;
    burst(u.x, GROUND - 26, 12, u.tone, 4, 20);
    fxRings.push({ x: u.x, y: GROUND - 24, t: 0, dur: 12, r0: 4, r1: 34, color: u.tone, w: 2 });
  }
  // 离开边缘一小段后再重新武装穿透判定，避免在边缘贴脸连击两次
  if (u.bounced && !u.rearmed && Math.abs(u.x - u.bounceX) > 46) { u.hitSet.clear(); u.rearmed = true; }
  // 冲出屏幕就消失
  if (u.x < -70 || u.x > W + 70) { mgUnits.splice(i, 1); return; }
  if (--u.life <= 0) mgUnits.splice(i, 1);
}
function mgTickNue(u, i) {
  u.t++;
  // 抓鸟的人已经脱手 / 倒下：解除挂载，让鵺恢复自己的盘旋
  if (u.ridden && (!u.owner || u.owner.hp <= 0 || u.owner.mgRide !== u)) u.ridden = false;
  // 目标：原目标还活着就继续锁它，否则换最近的敌人
  const t = (u.target && u.target.hp > 0) ? u.target : mgNearestFoe(u.owner, u.x);
  u.target = t || null;

  const T = MG.nueSummon;
  // 三个落雷时刻：召唤到位后 0.65s 第一击，此后每 1s 一次
  const strikes = [T + MG.nueFirst, T + MG.nueFirst + MG.nueGap, T + MG.nueFirst + MG.nueGap * 2];
  const lastStrike = strikes[MG.nueStrikes - 1];
  const leaveAt = lastStrike + MG.nueBoltDur;

  // ① 召唤：从高空坠下，收翼 → 展翼，边落边淡入
  if (u.t <= T) {
    const k = u.t / T;
    const e = 1 - Math.pow(1 - k, 2.2);
    u.y = (MG.nueY - 260) + 260 * e;
    u.scale = MG.nueScale * (0.62 + 0.38 * e);
    u.alpha = Math.min(1, k * 2.2);
    u.flap = 0.18 + Math.abs(Math.sin(u.t * 0.22)) * 0.82;
    u.spread = 0.30 + 0.70 * e;
    u.roll = -0.10 * (1 - e);
    u.sway = Math.sin(u.t * 0.10) * 0.10;
    return;
  }

  // ③ 三次落雷完毕 → 拔高飞离战场
  if (u.t >= leaveAt) {
    u.boltT = 0;
    if (u.leaveX === null) { u.leaveX = u.x; u.leaveY = u.y; }
    const e = Math.min(1, (u.t - leaveAt) / MG.nueLeave);
    u.x = u.leaveX + 250 * e;
    u.y = u.leaveY - 520 * e;
    u.scale = MG.nueScale * (1 - 0.26 * e);
    u.roll = -0.26 * e;
    u.flap = 0.92 - 0.60 * e;
    u.spread = 1 - 0.55 * e;
    u.alpha = e < 0.70 ? 1 : Math.max(0, 1 - (e - 0.70) / 0.30);
    if (e >= 1) mgUnits.splice(i, 1);
    return;
  }

  // ② 战场上空盘旋
  u.alpha = 1;
  u.spread = 1;
  u.flap = 0.55 + Math.sin(u.t * 0.16) * 0.30;
  u.sway = Math.sin(u.t * 0.07) * 0.16;
  u.headTilt = Math.sin(u.t * 0.04) * 0.06;
  u.claw = 0.35 + Math.sin(u.t * 0.12) * 0.30;
  u.roll = -Math.sin(u.t * 0.017) * 0.15;
  // 抓鸟飞行时这里只保留扑翼与落雷，位置完全由那个人控制（见 mgNueRidePhysics）
  const next = strikes.find(v => v >= u.t);
  if (!u.ridden) {
    u.y = MG.nueY + Math.sin(u.t * 0.05) * 10;

    const orbitX = clamp(W / 2 + Math.sin(u.t * 0.017) * 300, 110, W - 110);
    const lead = next === undefined ? 999 : next - u.t;
    if (t && lead <= 26) {
      // 临击前先把身体挪到目标头顶
      const k = 1 - lead / 26;
      u.x += (clamp(t.x, 110, W - 110) - u.x) * (0.08 + 0.18 * k);
    } else {
      u.x += (orbitX - u.x) * 0.06;
    }
  }

  // 雷击：一帧判定，落点附近的敌人吃 30 伤害 + 麻痹 0.5s
  if (u.boltT > 0) u.boltT = Math.max(0, u.boltT - 1);
  if (next !== undefined && u.t === next) {
    u.strikesDone++;
    u.boltT = MG.nueBoltDur;
    u.boltSeed = 977 * u.strikesDone;
    u.boltX = clamp(t ? t.x : u.x, 40, W - 40);
    u.boltY = t ? (t.y - (t.h || 90) * 0.55) : GROUND - 40;
    doShake(7); doFlash('#c9a8ff', .26); sfx.red();
    burst(u.boltX, clamp(u.boltY + 34, 60, GROUND - 6), 18, '#b48bff', 6, 36);
    for (const e of mgFoesOf(u.owner)) {
      if (Math.abs(e.x - u.boltX) > 96) continue;
      const dmg = mgDamage(u.owner, e, MG.nueDmg, 'megumi_e');
      if (dmg > 0) {
        mgParalyze(e, MG.nueParalyze);
        floater(e.x, e.y - e.h - 52, '麻痹', '#a97bff', 14);
      }
    }
  }
}
function mgTickEleph(u, i) {
  // 蓄力段：象还没出场，落点先聚影 —— 1 秒后转入正常坠落
  if (u.chg > 0) {
    u.chg--;
    if (u.chg % 3 === 0) {
      const a = rand(-Math.PI, Math.PI);
      particles.push({
        x: u.x + Math.cos(a) * rand(20, 120), y: GROUND - rand(0, 8),
        vx: -Math.cos(a) * rand(0.6, 1.8), vy: -rand(0.4, 1.6), t: 0, life: rand(12, 24),
        color: rnd() < 0.6 ? '#0a0d18' : '#2c3f66', size: rand(2, 5),
      });
    }
    if (u.chg === 0) {
      doShake(6);
      sfx.charge();
    }
    return;
  }
  u.t++;
  const T = MG.elephFall;
  // 下坠时震起的地面尘土
  if (u.t < T && u.t % 3 === 0) {
    particles.push({
      x: u.x + rand(-70, 70), y: GROUND - 2,
      vx: rand(-0.6, 0.6), vy: -rand(0.6, 2.2), t: 0, life: rand(10, 22),
      color: '#12151f', size: rand(1.4, 3.4),
    });
  }
  if (!u.hitDone && u.t >= T) {
    u.hitDone = true;
    doShake(22); slowmo = 0.45; sfx.shatter();
    burst(u.x, GROUND - 26, 62, '#d8bfc9', 11, 78);
    burst(u.x, GROUND - 8, 34, '#c8a24a', 8, 56);
    for (const e of mgFoesOf(u.owner)) {
      if (Math.abs(e.x - u.x) > MG.elephR) continue;
      if (Math.abs((e.y - e.h / 2) - (GROUND - 40)) > 190) continue;
      const dmg = mgDamage(u.owner, e, MG.elephDmg, 'megumi_f');
      if (dmg > 0) {
        mgStunFoe(e, MG.elephStun);
        e.vx += (Math.sign(e.x - u.x) || 1) * 5;
        e.vy = Math.min(e.vy, -4.5);
        floater(e.x, e.y - e.h - 50, '眩晕', '#e8c86a', 14);
      }
    }
  }
  // 溃散：把这一帧的满象烤进离屏，再一撮撮挖空 —— 边界参差，不是整只一起变淡
  const tS = T + MG.elephHold;
  // ★ 必须走表现流：取样点来自 getImageData（画布光栅化），不同浏览器 / 显卡抗锯齿不同，
  //   不透明像素数就不同 —— 若消费战斗随机数，同一帧后面的伤害浮动就会跟着两端各异（联机分岔）。
  //   跨引擎对跑实测：Chrome 1202 点 / Safari 内核 1199 点。溃散本身纯视觉，不参与任何判定。
  if (u.t === tS) fxStream(() => buildMgElephShatter(u));
  else if (u.t > tS && u.t <= tS + MG.elephFade) fxStream(() => updateMgElephShatter(u));
  if (u.t > T + MG.elephHold + MG.elephFade) mgUnits.splice(i, 1);
}

// ---------- 魔虚罗 · 适应之轮 ----------
function mahoStageOf(t) {
  if (t >= MAHO_ADAPT_STAGES[2]) return 1;
  if (t >= MAHO_ADAPT_STAGES[1]) return 0.5;
  if (t >= MAHO_ADAPT_STAGES[0]) return 0.25;
  return 0;
}
// 受击时调用（playerHitRaw）：返回本次伤害的减伤比例（0 / .25 / .5 / 1）。
// 同一时间只解析一种：被另一种类型打中，之前的进度直接作废。
function mahoAdaptOnHit(g, srcType, mahoType) {
  if (!g || g.key !== 'mahoraga') return 0;
  // mahoType：宿傩的斩击对外一律记作 'slash'（各角色的减伤判定都吃这一套），
  // 但对魔虚罗的「适应之轮」必须区分 解 / 捌 —— 这里单独给一个术式标签
  const akey = mahoType || srcType;
  const label = MAHO_ADAPT_TYPES[akey];
  if (!label) {
    if (akey) g.mahoSeen[akey] = true;         // 其它类型只记录，不推进、不清零
    return 0;
  }
  if (g.mahoTypes[label]) return 1;            // 已 100% 解析：免疫
  if (!g.mahoAdapt || g.mahoAdapt.type !== label) {
    g.mahoAdapt = { type: label, t: 0 };
    floater(g.x, g.y - g.h - 30, '适应之轮 · 开始解析「' + label + '」', '#c9b878', 14);
    return 0;
  }
  return mahoStageOf(g.mahoAdapt.t);
}
function mahoRReady(g) {
  if (!g || g.key !== 'mahoraga') return false;
  for (const k in MAHO_ADAPT_TYPES) {
    if (!g.mahoTypes[MAHO_ADAPT_TYPES[k]]) return false;
  }
  return true;
}
function mahoragaSkillLocked(f, raw) {
  if (!f || f.key !== 'mahoraga' || raw !== 'r') return false;
  return !mahoRReady(f);
}
// 逐帧推进解析进度（update 的玩家计时里调用；测试也可以直接逐帧调用）
function mahoAdaptTick(g) {
  if (!g || g.key !== 'mahoraga' || !g.mahoAdapt) return;
  const a = g.mahoAdapt;
  a.t++;
  if (a.t === MAHO_ADAPT_STAGES[0] + 1) {
    floater(g.x, g.y - g.h - 34, '解析 25% · 减伤 25%', '#c9b878', 15);
    fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 18, r0: 6, r1: 64, color: '#c9b878', w: 3 });
    sfx.adapt();
  } else if (a.t === MAHO_ADAPT_STAGES[1] + 1) {
    floater(g.x, g.y - g.h - 34, '解析 50% · 减伤 50%', '#ffe28a', 16);
    fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 20, r0: 8, r1: 84, color: '#ffe28a', w: 4 });
    sfx.adapt();
  } else if (a.t >= MAHO_ADAPT_STAGES[2]) {
    g.mahoTypes[a.type] = true;
    turnAdaptWheel(g);
    g.mahoAdapt = null;
    g.mahoR = mahoRReady(g);
    announce('「适应」完成', '魔虚罗已完全解析「' + a.type + '」——此术式再难伤它分毫。', '#c9c2d8', 160);
    doFlash('#c9c2d8', .35); doShake(10);
    fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 26, r0: 10, r1: 120, color: '#ffe28a', w: 5 });
    sfx.adapt();
    if (g.mahoR) {
      announce('完全适应 · 终焉', '「解」「捌」「伏魔御厨子」—— 三种术式，全部解析完毕。', '#ffe28a', 220);
      doFlash('#ffffff', .5);
      sfx.mahoUnlock();
    }
  }
}
