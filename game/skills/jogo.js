// ============================================================
// 漏瑚：火山咒灵
// 被动「火山咒灵」：所有攻击为目标叠 1 层灼烧（最多 10 层，8 秒）
// 灼烧每层每秒 1 点；Q/E/F/R 全部吃这套叠层
// ============================================================
const JOGO = {
  // 灼烧叠层供极之番引爆。
  burnDur: 480, burnMax: 10, burnTick: 60, burnPer: 1,
  // Q · 火烁虫：3 只，单体 30 + 命中点小范围溅射
  qCount: 3, qDmg: 30, qSpeed: 10.0, qLife: 210, qBoom: 62,
  qSpread: 0.52, qLane: 34,                        // 发射扇角 / 每只虫的道间距
  // E · 熔岩喷口：在地面种一座矮矮的小火山当陷阱 —— 待机不喷，有人踩上来才喷
  // 喷发 3 秒：定身 1 秒，每秒 50 点（拆成每 0.2 秒 10 点，跳字）+ 每秒叠 1 层；待机 10 秒没人踩就自己塌掉
  eDur: 186, eHitEvery: 12, eHitDmg: 10, eHitWindow: 180, eLaunch: 12, eW: 44, eH: 18,
  // 踩中判定用的收缩系数：只认脚底下真正压到喷口那一圈，擦着火柱边缘不算踩中
  eTrig: 0.3,
  // 岩浆柱：垂直 135（1/4 屏），横向走扇形 —— 贴地 eRadBot，柱顶摊到 eRadTop
  eColumn: 135, eRadBot: 104, eRadTop: 176, eBind: 60, eBindCool: 240,
  eArmDur: 600,
  // F · 极之番·陨：200 伤害 + 1 秒眩晕；火海 6 秒；引爆每层 30；地面往上 200px 命中
  // 陨石尺寸一路调过来的：420 基准 → 缩 30%（294）→ 再缩 20%（235）。
  // 想再调大小就只改这两个数：它们的比值一破，石块和判定就对不上了
  fDmg: 200, fRadius: 235, fHeight: 200, fStun: 60, fFireDur: 360, fFireDmg: 20, fDetonate: 30,
  // 石块半径：和冲击波保持一样大
  fRock: 235,
  // R · 盖棺铁围山：8 秒，100/秒，减速 30%
  rDur: 480, rDps: 100, rSlow: 0.7, rStackEvery: 60,
  // 魔虚罗适应持续伤害（灼烧 / 火柱 / 领域 / 火海）：按「时间」累计而不是按命中次数 ——
  // 领域一秒结算 80 次，按次数算三帧就适应、整个领域直接归零。每 dotAdaptWin 帧记 1 次，
  // 累计 3 次（约 3 秒）才适应，所以领域前 3 秒照打、之后才被扛住。
  dotAdaptWin: 60,
  atkDmg: 24, atkRange: 54, atkTall: 80,
};
// 漏瑚技能的「释放者」：出招期间以 CAST.caster 为准（乱斗里两边都能是漏瑚），
// 平时就是玩家侧 A。
function jogoOwner() { return (CAST && CAST.caster) || A; }
// 故事模式下能吃到灼烧 / 被喷口的瞄准对象：宿傩 + 魔虚罗；
// 乱斗模式两个玩家都可能带火，所以双方都要走一遍结算。
function jogoAllEntities() {
  if (brawl()) return [A, B].filter(e => e && e.hp > 0);
  const out = [];
  if (sukuna && sukuna.hp > 0) out.push(sukuna);
  if (mahoraga && mahoraga.hp > 0) out.push(mahoraga);
  if(agitoTarget())out.push(agitoTarget());
  return out;
}
function jogoFoesOf(owner) {
  owner = owner || jogoOwner();
  if (brawl()) {
    const foe = owner === A ? B : A;
    return foe && foe.hp > 0 ? [foe] : [];
  }
  return jogoAllEntities();
}
// 漏瑚的「持续伤害」类型：这些一口一口啃的血不走按次数累计的适应
function isJogoDot(type) {
  return /^jogo_(burn|e|domain|f_fire|f_explode)$/.test(type || '');
}

// 魔虚罗适应「持续伤害」：按时间窗口累计暴露次数（见 JOGO.dotAdaptWin）。
// 伤害本身仍走 noAdapt=true，所以不会因为一秒几十跳而在三帧内被适应 —— 到点才适应。
function mahoDotAdapt(type) {
  if (!mahoraga || !mahoraga.alive || !type || todoDuelBystander(mahoraga)) return;
  // 独立的计数表：观战学习（宿傩挨打时魔虚罗也在学）用的是 hits，
  // 领域每帧都打宿傩一次，混在同一张表里两下就被撑满、领域当场失效。
  const acc = mahoraga.dotAcc || (mahoraga.dotAcc = {});
  const hits = mahoraga.dotHits || (mahoraga.dotHits = {});
  const last = acc[type];
  // last > frame 说明 frame 被重置过（重新开局），这时候直接记一次
  if (last !== undefined && frame >= last && frame - last < JOGO.dotAdaptWin) return;
  acc[type] = frame;
  hits[type] = (hits[type] || 0) + 1;
  if (hits[type] >= 3 && !mahoraga.adapted[type]) {
    mahoraga.adapted[type] = true;
    turnAdaptWheel(mahoraga);
    unmuted(() => {
      announce('「适应」完成', '魔虚罗已适应 ' + typeLabel(type) + '！', '#ff6a6a', 150);
      doFlash('#ff5a5a', .3);
    });
    sfx.adapt();
  }
}

// 固定伤害入口（不吃倍率）：灼烧 / 火海 / 领域这种小额持续伤害走这里
function jogoRawHit(e, dmg, type, owner) {
  if (!e || e.hp <= 0) return;
  owner = owner || jogoOwner();
  if (brawl()) {
    withCast({ caster: owner, target: e }, () => brawlStrike(e, dmg, type));
    return;
  }
  if (e === mahoraga) {
    // 持续伤害的「适应」单独按时间算（mahoDotAdapt）：这些类型每秒要结算几十上百次，
    // 按命中次数累计的话魔虚罗三帧就适应了，领域直接变零伤害。
    // 伤害入口仍传 noAdapt=true —— 它只挡「按次数累计」，已适应的判定照样生效。
    const dot = isJogoDot(type);
    if (dot) mahoDotAdapt(type);
    damageMahoraga(dmg, type, dot);
  }
  else if(e.key==='agito')hitAgito(e,dmg,type);
  else damageSukuna(dmg,type,0,true,type==='jogo_f'||type==='jogo_f_explode'||type==='jogo_f_fire'?{meteorOwner:owner}:undefined);
}
// 攻击命中入口（吃玩家伤害倍率，含领域增伤），命中后自动叠 1 层灼烧
function jogoHit(e, base, type, opts) {
  if (!e || e.hp <= 0) return;
  let dealt;
  if (brawl()) {
    dealt = withCast({ caster: jogoOwner(), target: e }, () => skillDamage(base, type, opts));
  } else if (e === mahoraga) {
    dealt = skillDamageMaho(base, type, opts);
  } else if(e.key==='agito'){
    dealt=hitAgito(e,base*playerDmgMult()*((opts&&opts.mult)||1),type);
  } else {
    dealt = skillDamage(base, type, opts);
  }
  jogoAddBurn(e, 1);
  return dealt;
}
// ---- 五条悟 · 隐藏被动「无下限 · 净火」----
// 刻意不写进技能描述：六眼把无下限织成一层滤网，火贴不上来。
// 只要身上还有一层无下限，灼烧就附加不上；回上一层的那一刻，把正烧着的火一起抹掉。
function gojoBurnShielded(e) {
  return !!(e && e.key === 'gojo' && e.hp > 0 && (e.limitless || 0) > 0);
}
function gojoClearBurn(e) {
  if (!e) return;
  e.jogoStacks = 0;
  e.jogoBurnT = 0;
  e.jogoBurnAcc = 0;
}
function jogoAddBurn(e, n, owner) {
  if (!e || e.hp <= 0) return;
  if (gojoBurnShielded(e)) return;      // 无下限还在：火挂不上去
  e.jogoStacks = Math.min(JOGO.burnMax, (e.jogoStacks || 0) + (n || 1));
  e.jogoBurnT = JOGO.burnDur;
  e.jogoBurnAcc = e.jogoBurnAcc || 0;
  e.jogoBurnFrom = owner || jogoOwner();
}
function jogoBurnFx(e) {
  if (frame % 4 !== 0) return;
  particles.push({
    x: e.x + rand(-13, 13), y: e.y - rand(6, e.h - 4),
    vx: rand(-0.9, 0.9), vy: -rand(1, 3.2), t: 0, life: rand(8, 18),
    color: rnd() < 0.5 ? '#ffca5a' : '#ff6a2a', size: rand(2, 4)
  });
}
// 被动 · 火山咒灵：更新灼烧层数和剩余时间。
function jogoBurnTickAll() {
  if (cutsceneHold()) return;
  for (const e of jogoAllEntities()) {
    if (e.jogoVentLock > 0) e.jogoVentLock--;
    if (!(e.jogoBurnT > 0)) {
      if (e.jogoStacks) { e.jogoStacks = 0; e.jogoBurnAcc = 0; }
      continue;
    }
    e.jogoBurnT--;
    jogoBurnFx(e);
    e.jogoBurnAcc = (e.jogoBurnAcc || 0) + 1;
    if (e.jogoBurnAcc < JOGO.burnTick) continue;
    e.jogoBurnAcc = 0;
    const st = Math.min(JOGO.burnMax, e.jogoStacks || 0);
    if (st <= 0) { e.jogoBurnT = 0; continue; }
    // 灼烧不跳字：每秒 2~10 点的小数字太吵，改成敌人头顶那条「燃烧条」说话
    const damage = st * JOGO.burnPer;
    if (damage >= 1) dotTick(() => mutedDamage(() => jogoRawHit(e, damage, 'jogo_burn', e.jogoBurnFrom)));
    // 烧满 8 秒当场清层，别留到下一帧
    if (e.jogoBurnT <= 0) { e.jogoStacks = 0; e.jogoBurnAcc = 0; }
  }
}
// ---- Q · 火烁虫 ----
function jogoQ() {
  const g = gojo;
  setCd('q', g.cdMax.q);
  // 三只虫各走一条道：扇形散开 + 错开出场（spawnWait），绝不从同一个点挤出去
  for (let i = 0; i < JOGO.qCount; i++) {
    const k = i - (JOGO.qCount - 1) / 2;                 // -1 / 0 / +1
    const ang = k * JOGO.qSpread;                        // 扇形扩散角
    const sp = JOGO.qSpeed * (1 + Math.abs(k) * 0.06);   // 两侧的略快一点，别被中间的兜住
    projectiles.push({
      type: 'jogoBug',
      x: g.x + g.facing * 26,
      y: g.y - g.h * 0.62 + k * 7,
      vx: g.facing * sp * Math.cos(ang),
      vy: Math.sin(ang) * sp,
      r: 7, t: 0, life: JOGO.qLife, homing: true, dir: g.facing,
      lane: k, wob: i * 2.1, spawnWait: i * 8, cast: CAST || null,
    });
  }
  burst(g.x + g.facing * 26, g.y - g.h * 0.6, 16, '#ff2f42', 5, 26);
  fxRings.push({ x: g.x + g.facing * 26, y: g.y - g.h * 0.6, t: 0, dur: 14, r0: 4, r1: 50, color: '#e6112e', w: 3 });
  sfx.blueHit();
  doShake(4);
}
// 火虫命中的小范围爆炸（纯表现；15 点伤害由弹道结算）
// 火虫命中的小范围爆炸：命中点周围的「其他」敌人也吃一发（直接命中的那个由弹道结算）
function jogoBugBoom(x, y, direct, owner) {
  owner = owner || jogoOwner();
  fxRings.push({ x: x, y: y, t: 0, dur: 16, r0: 4, r1: JOGO.qBoom, color: '#ff3346', w: 4 });
  for (let i = 0; i < 16; i++) {
    const a = rnd() * Math.PI * 2, sp = rand(1.5, 7);
    particles.push({
      x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1,
      t: 0, life: rand(8, 20),
      color: rnd() < 0.5 ? '#ff6a74' : '#c9102a', size: rand(2, 5)
    });
  }
  for (const e of jogoFoesOf(owner)) {
    if (!e || e === direct || e.hp <= 0) continue;
    if (Math.abs(e.x - x) > JOGO.qBoom) continue;
    if (Math.abs((e.y - e.h * 0.5) - y) > JOGO.qBoom) continue;
    jogoHit(e, JOGO.qDmg, 'jogo_q');
  }
  doShake(3);
}

// 火虫的「软转向」：只顺着弯过去，不像雷枪那样一帧对准目标。
// 三条虫子各守一条道（lane 给目标高度加偏移），彼此靠太近还会互相让开 ——
// 这是「三只虫不许叠成一坨」的兜底：光靠发射角度散开，飞一段就又汇到一起了。
function jogoBugSteer(p, s) {
  const lane = p.lane || 0;
  const sp = JOGO.qSpeed * (1 + Math.abs(lane) * 0.06);
  const ty = (s.y - s.h / 2) + lane * JOGO.qLane;
  let ax = s.x - p.x, ay = ty - p.y;
  const ad = Math.hypot(ax, ay) || 1;
  ax = ax / ad * sp; ay = ay / ad * sp;
  // 避让：和同批的其它火虫别挤在一条线上
  let px = 0, py = 0;
  for (const o of projectiles) {
    if (o === p || o.type !== 'jogoBug') continue;
    const dx = p.x - o.x, dy = p.y - o.y;
    const dd = Math.hypot(dx, dy);
    if (dd < 0.8 || dd > 40) continue;
    const w = (1 - dd / 40) * sp * 1.05;
    px += dx / dd * w; py += dy / dd * w;
  }
  p.vx += (ax - p.vx) * 0.09 + px;
  p.vy += (ay - p.vy) * 0.09 + py;
  p.vy += Math.sin(frame * 0.15 + (p.wob || 0)) * 0.14;   // 萤火虫似的上下飘
  const v = Math.hypot(p.vx, p.vy) || 1, cap = sp * 1.35;
  if (v > cap) { p.vx = p.vx / v * cap; p.vy = p.vy / v * cap; }
}

// ---- E · 熔岩喷口 ----
// 在面前的地上种下一座小火山（造型照漏瑚的脑袋来）当陷阱。
// 待机时它只是趴在地上、火山口一明一暗地呼吸；有敌人踩上去才当场喷发：
// 岩浆从火山口向上喷到约 1/4 屏高、越高越散，踩中的人先被定住 1 秒，
// 之后能走开就躲得掉，站着不动才吃满。喷完 3 秒收掉；没人踩 10 秒自己塌。
function jogoE() {
  const g = gojo;
  setCd('e', g.cdMax.e);
  announce('熔岩喷口', '「——踩上来试试。」', '#ff7a3a', 140);
  const owner = jogoOwner();
  // 同一时间只留自己的一个喷口 —— 重放即搬走，不做「叠两个」
  for (let i = jogoVents.length - 1; i >= 0; i--) {
    if (jogoVents[i].owner === owner) { jogoVentBreak(jogoVents[i], false); jogoVents.splice(i, 1); }
  }
  // 贴着身前种下去；人在空中就种到正下方；地面施放且有敌人在普攻范围内时，直接种到最近敌人脚下
  const air = !g.onGround || g.y < GROUND - 6;
  let targetX = air ? g.x : g.x + g.facing * (g.w * 0.5 + JOGO.eW * 0.5 + 3);
  if (!air) {
    const hy = g.y - g.h / 2;
    const rx = JOGO.atkRange + (brawl() ? 30 : 18);
    const ry = JOGO.atkTall + 10;
    let best = null, bestD = Infinity;
    for (const e of jogoFoesOf(owner)) {
      if (tbossGhost(e)) continue;
      const dx = Math.abs(e.x - g.x);
      if (dx < rx && Math.abs((e.y - e.h / 2) - hy) < ry && dx < bestD) {
        best = e; bestD = dx;
      }
    }
    if (best) targetX = best.x;
  }
  const x = clamp(targetX, 56, duelRight(56));
  jogoVents.push({
    x: x, owner: owner, dir: g.facing,
    t: 0, dur: JOGO.eDur, acc: 0, burst: 0,
    fired: false,              // 还没被踩到：待机中
    w: JOGO.eW, h: JOGO.eH,
  });
  // 落土：碎石 + 一圈地裂（不是喷发，动静要小）
  for (let i = 0; i < 18; i++) {
    particles.push({
      x: x + rand(-30, 30), y: GROUND - rand(0, 8),
      vx: rand(-2.2, 2.2), vy: -rand(1.2, 4), t: 0, life: rand(14, 30),
      color: rnd() < 0.62 ? '#5d3a2a' : '#ff7a3a', size: rand(3, 6)
    });
  }
  fxRings.push({ x: x, y: GROUND - 4, t: 0, dur: 20, r0: 4, r1: 74, color: '#ffb04a', w: 4 });
  doShake(4);
  sfx.red();
}
// 目标是否站在岩浆柱里（出事之后才谈伤害）
function jogoInVent(v, e, scale) {
  if (!e || e.hp <= 0) return false;
  const y = e.y || GROUND;
  const k = clamp((GROUND - y) / JOGO.eColumn, 0, 1);
  // 扇形：贴地这一层最宽，越往上越往外摊开
  const halfW = (JOGO.eRadBot + (JOGO.eRadTop - JOGO.eRadBot) * k * k) * (scale || 1);
  if (Math.abs(e.x - v.x) > halfW) return false;
  return GROUND - y < 60;
}
// 踩没踩到：同一套扇形，但整体再收一圈 —— 只有脚真的压到喷口上方才算「踩中」，
// 擦着火柱边上路过不该被顶上天。触发之后火柱照常按完整半径烧人，所以只会更严，不会漏判伤害。
function jogoOnVent(v, e) {
  return jogoInVent(v, e, JOGO.eTrig);
}
function jogoVentBreak(v, big) {
  burst(v.x, GROUND - v.h * 0.9, big ? 30 : 16, '#ff7a3a', 7, 34);
  fxRings.push({ x: v.x, y: GROUND - 6, t: 0, dur: 18, r0: 4, r1: big ? 120 : 70, color: '#ffd08a', w: 4 });
  doShake(big ? 9 : 4);
}
function jogoVentTickAll() {
  for (let i = jogoVents.length - 1; i >= 0; i--) {
    const v = jogoVents[i];
    v.t++;

    // ---- 待机：趴在地上等人踩 ----
    if (!v.fired) {
      let hit = null;
      for (const e of jogoFoesOf(v.owner)) { if (jogoOnVent(v, e)) { hit = e; break; } }
      if (!hit) {
        if (v.t > JOGO.eArmDur) { jogoVentBreak(v, false); jogoVents.splice(i, 1); }
        continue;                             // 没人踩：不喷、不结算
      }
      // 踩中了：当场引爆
      v.fired = true; v.t = 0; v.acc = 0; v.burnAcc = 0;
      // 第一次踩中：被岩浆顶上天 + 眩晕。眩晕把滞空帧数也算进去，落地那一下仍剩满 1 秒
      const airF = Math.round(2 * JOGO.eLaunch / GRAV);
      hit.stun = Math.max(hit.stun || 0, JOGO.eBind + airF);
      hit.vy = Math.min(hit.vy || 0, -JOGO.eLaunch);
      hit.onGround = false;
      hit.jogoVentLock = JOGO.eBindCool;
      doShake(9); sfx.red();
      burst(v.x, GROUND - 6, 26, "#ffb04a", 6, 26);
      fxRings.push({ x: v.x, y: GROUND - 4, t: 0, dur: 20, r0: 5, r1: 96, color: "#ffb04a", w: 5 });
      for (let k = 0; k < 16; k++) {
        particles.push({
          x: v.x + rand(-26, 26), y: GROUND - rand(0, 8),
          vx: rand(-2.6, 2.6), vy: -rand(2, 6), t: 0, life: rand(12, 30),
          color: rnd() < 0.5 ? "#5d3a2a" : "#ff7a3a", size: rand(3, 7)
        });
      }
    }

    // ---- 触发之后才开始计时 3 秒 ----
    if (v.t > v.dur) { jogoVentBreak(v, false); jogoVents.splice(i, 1); continue; }
    // 前 8 帧蓄势，之后 16 帧把喷发强度推到满
    v.burst = clamp((v.t - 8) / 16, 0, 1);
    const colH = JOGO.eColumn;
    const mouth = GROUND - v.h * 0.86;          // 火山口高度

    // ---- 岩浆柱粒子：从火山口向上冲，越高越往两边散 ----
    if (frame % 2 === 0) {
      const k = rnd();                   // 0 = 口边，1 = 柱顶
      const spread = 6 + k * JOGO.eRadTop * 0.52;     // 跟着扇形一起往外摊
      particles.push({
        x: v.x + rand(-spread, spread),
        y: mouth - k * colH * v.burst,
        vx: rand(-1.5, 1.5) * (0.3 + k * 1.6),
        vy: -rand(2.5, 7.5) * (1 - k * 0.55),
        t: 0, life: rand(10, 26),
        color: rnd() < 0.45 ? '#ffe2a0' : (rnd() < 0.55 ? '#ff8a3a' : '#ff4a12'),
        size: rand(2, 6)
      });
    }
    // 柱顶的热浪烟（慢，往外飘）
    if (frame % 5 === 0) {
      particles.push({
        x: v.x + rand(-JOGO.eRadTop * 0.45, JOGO.eRadTop * 0.45), y: mouth - colH * rand(0.55, 1.0),
        vx: rand(-1.6, 1.6), vy: -rand(0.4, 1.4), t: 0, life: rand(22, 44),
        color: '#5d3a2a', size: rand(4, 9)
      });
    }

    // ---- 踩进来：定身 1 秒（每个目标只触发一次，冷却走完才会再定） ----
    for (const e of jogoFoesOf(v.owner)) {
      if (!jogoInVent(v, e)) continue;
      if ((e.jogoVentLock || 0) > 0) continue;
      e.stun = Math.max(e.stun || 0, JOGO.eBind);
      e.jogoVentLock = JOGO.eBindCool;
      burst(e.x, GROUND - 6, 14, '#ffb04a', 4, 20);
    }

    // 灼烧：每满 60 帧叠 1 层（用独立计数器，避免被 6 帧一次的伤害跳动错开）
    v.burnAcc = (v.burnAcc || 0) + 1;
    if (v.burnAcc >= 60) {
      v.burnAcc = 0;
      for (const e of jogoFoesOf(v.owner)) { if (jogoInVent(v, e)) jogoAddBurn(e, 1, v.owner); }
    }
    // ---- 伤害：每 0.2 秒一次（12 点 × 每秒 5 次 = 60/秒，总量不变），跳字 ----
    // 跳字是为了让玩家看得出在输出；节奏压到 5 次/秒才不至于糊成一片。
    v.acc = (v.acc || 0) + 1;
    if (v.acc < JOGO.eHitEvery) continue;
    v.acc = 0;
    if (v.t > JOGO.eHitWindow) continue;          // 3 秒窗口走完就不再扣，每秒 50 点
    const foesIn = jogoFoesOf(v.owner);
    for (const e of foesIn) {
      if (!jogoInVent(v, e)) continue;
      dotTick(() => jogoRawHit(e, JOGO.eHitDmg, "jogo_e", v.owner));
      if (rnd() < 0.35) burst(e.x, e.y - e.h * 0.5, 3, "#ffb04a", 3, 12);
    }
  }
}


// ---- F · 极之番·陨 ----
function jogoF() {
  startCharge('f', 25, '极之番 · 陨', '蓄力 —— 巨型陨石正在天上成形。', '#ff7a3a');
}
function jogoFireF() {
  const g = gojo;
  setCd('f', g.cdMax.f);
  const owner = jogoOwner();
  const foe = foeOfF(owner);
  const tx = clamp(foe ? foe.x : g.x + g.facing * 220, 70, W - 70);
  jogoMeteors.push({
    x: tx, y: -JOGO.fRock * 1.05, vy: 5.5, t: 0, owner: owner, targetX: tx, cast: CAST || null,
  });
  announce('极之番 · 陨',
    '巨型陨石坠落 —— 重创并眩晕 1 秒，落点留下 6 秒火海。带着灼烧的敌人会被引爆，每层追加伤害。',
    '#ff7a3a', 170);
  doFlash('#ff7a3a', .45); doShake(12); slowmo = 0.4;
  sfx.charge();
}
function jogoMeteorTickAll() {
  for (let i = jogoMeteors.length - 1; i >= 0; i--) {
    const m = jogoMeteors[i];
    m.t++;
    m.vy += 0.42;
    m.y += m.vy;
    if (frame % 2 === 0) {
      particles.push({
        x: m.x + rand(-38, 38), y: m.y + rand(-34, 34),
        vx: rand(-2, 2), vy: rand(-4.5, -1), t: 0, life: rand(10, 26),
        color: rnd() < 0.5 ? '#ffca5a' : '#ff6a2a', size: rand(9, 24)
      });
    }
    if (m.y >= GROUND - JOGO.fRock * 0.54) {
      jogoMeteorImpact(m);
      jogoMeteors.splice(i, 1);
    }
  }
}
function jogoMeteorImpact(m) {
  const owner = m.owner || gojo;
  const foes = jogoFoesOf(owner).filter(e => !tbossGhost(e) && e.y >= GROUND - JOGO.fHeight && Math.abs(e.x - m.x) < JOGO.fRadius);
  doFlash('#ffb04a', .8); doShake(32); slowmo = 0.3;
  sfx.purple();
  for (let i = 0; i < 90; i++) {
    const a = rand(-0.4, Math.PI + 0.4), sp = rand(3, 19);
    particles.push({
      x: m.x + rand(-34, 34), y: GROUND - rand(0, 50),
      vx: Math.cos(a) * sp, vy: -Math.abs(Math.sin(a) * sp) - 1,
      t: 0, life: rand(22, 56),
      color: rnd() < 0.4 ? '#ffd08a' : (rnd() < 0.5 ? '#ff6a2a' : '#5d3a2a'),
      size: rand(9, 27)
    });
  }
  for (let i = 0; i < 34; i++) {
    particles.push({
      x: m.x + rand(-118, 118), y: GROUND - rand(0, 19),
      vx: rand(-5, 5), vy: -rand(3, 9), t: 0, life: rand(22, 50),
      color: '#ffca5a', size: rand(6, 18)
    });
  }
  fxRings.push({ x: m.x, y: GROUND - 8, t: 0, dur: 32, r0: 32, r1: 526, color: '#ffd08a', w: 18 });
  fxRings.push({ x: m.x, y: GROUND - 8, t: 0, dur: 24, r0: 13, r1: 370, color: '#ffffff', w: 12 });
  for (const e of foes) {
    const stacks = Math.min(JOGO.burnMax, e.jogoStacks || 0);
    jogoRawHit(e, JOGO.fDmg, 'jogo_f', owner);
    if (e.hp > 0) {
      e.stun = Math.max(e.stun || 0, JOGO.fStun);
      e.vx += Math.sign(e.x - m.x) * 7;
      e.vy = Math.min(e.vy || 0, -7);
    }
    if (stacks > 0) {
      e.jogoStacks = 0; e.jogoBurnT = 0; e.jogoBurnAcc = 0;
      jogoTickPointSilent(e, stacks * JOGO.fDetonate, owner);
      floater(e.x, e.y - e.h - 44, '引 爆 · ' + stacks + ' 层', '#ffd76a', 18);
      burst(e.x, e.y - e.h / 2, 28, '#ffca5a', 9, 42);
      fxRings.push({ x: e.x, y: e.y - e.h / 2, t: 0, dur: 20, r0: 6, r1: 110, color: '#ff7a3a', w: 5 });
    }
  }
  jogoFires.push({ x: m.x, t: 0, dur: JOGO.fFireDur, owner: owner, acc: 0, r: JOGO.fRadius });
}
function jogoTickPointSilent(e, n, owner) {
  mutedDamage(() => jogoRawHit(e, n, 'jogo_f_explode', owner));
}
function jogoFireTickAll() {
  for (let i = jogoFires.length - 1; i >= 0; i--) {
    const fr = jogoFires[i];
    fr.t++;
    if (frame % 3 === 0) {
      particles.push({
        x: fr.x + rand(-(fr.r || 120) * 0.8, (fr.r || 120) * 0.8), y: GROUND - rand(0, 8),
        vx: rand(-1.4, 1.4), vy: -rand(1.6, 5.4), t: 0, life: rand(10, 26),
        color: rnd() < 0.45 ? '#ffca5a' : (rnd() < 0.5 ? '#ff7a2a' : '#ff3a1a'),
        size: rand(2, 6)
      });
    }
    if (fr.t > fr.dur) { jogoFires.splice(i, 1); continue; }
    fr.acc = (fr.acc || 0) + 1;
    if (fr.acc < 60) continue;
    fr.acc = 0;
    for (const e of jogoFoesOf(fr.owner)) {
      const fh = 90 * ((fr.r || 294) / 420);      // 火焰有多高就烧多高，跟视觉同比
      if (e.onGround && Math.abs(e.x - fr.x) < (fr.r || 294) && e.y > GROUND - fh) {
        jogoRawHit(e, JOGO.fFireDmg, 'jogo_f_fire', fr.owner);
        jogoAddBurn(e, 1, fr.owner);
      }
    }
  }
}

// ---- R · 领域展开 · 盖棺铁围山 ----
function jogoR() {
  const g = gojo;
  setCd('r', g.cdMax.r);
  const owner = jogoOwner();
  domains.push({ type: 'jogo', t: 0, dur: JOGO.rDur, owner: owner, cast: CAST || null, acc: 0 });
  announce('领域展开 · 盖棺铁围山',
    '「火山与熔岩的牢笼」—— 敌人被岩浆持续灼烧、移速大减，自身的火也烧得更旺。',
    '#ff7a3a', 200);
  doFlash('#ff5a2a', .6); doShake(16); slowmo = 0.35;
  sfx.domainIn();
  burst(g.x, g.y - g.h / 2, 50, '#ff7a3a', 9, 60);
}
function jogoDomainTickAll() {
  if (cutsceneHold()) return;
  for (const d of domains) {
    if (d.type !== 'jogo' || d.collapsing) continue;
    const owner = d.owner || A;
    const foes = jogoFoesOf(owner).filter(e => e && !gtInSimpleDomain(e.x, e.y - e.h / 2));   // 简易领域里不受盖棺铁围山影响
    for (const e of foes) e.jogoSlowT = Math.max(e.jogoSlowT || 0, 3);
    // 按帧累计领域伤害，避免小数逐帧取整导致伤害丢失。
    d.acc = (d.acc || 0) + JOGO.rDps;
    const n = Math.floor(d.acc / 60);
    if (n > 0 && foes.length) {
      d.acc -= n * 60;
      // 静默结算：不跳字，看起来就是高频 1 点 1 点往下掉
      dotTick(() => mutedDamage(() => { for (const e of foes) jogoRawHit(e, n, "jogo_domain", owner); }));
      if(!domains.includes(d))continue;
    }
    if (d.t > 0 && d.t % JOGO.rStackEvery === 0) for (const e of foes) jogoAddBurn(e, 1, owner);
    if (frame % 4 === 0) {
      for (const e of foes) {
        particles.push({
          x: e.x + rand(-24, 24), y: GROUND - rand(0, 10),
          vx: rand(-1, 1), vy: -rand(2, 5), t: 0, life: rand(10, 22),
          color: rnd() < 0.5 ? '#ffca5a' : '#ff4a1a', size: rand(2, 5)
        });
      }
    }
  }
}

// ---- 普攻 / 位移 ----
function jogoJ() {
  const g = gojo;
  setCd('atk', g.cdMax.atk);
  const hx = g.x + g.facing * 36, hy = g.y - g.h / 2;
  slashes.push({ type: 'punch', x: hx, y: hy, dir: g.facing, t: 0, dur: 10, hitDone: { s: 1, m: 1 }, color: '#ff7a3a' });
  const owner = jogoOwner();
  for (const e of jogoFoesOf(owner)) {
    if (Math.abs(e.x - g.x) < JOGO.atkRange + (brawl() ? 30 : 18) &&
        Math.abs((e.y - e.h / 2) - hy) < JOGO.atkTall + 10) {
      if (jogoHit(e, JOGO.atkDmg, 'jogo_atk') > 0) applyBasicKnockback(e, g.facing);
      burst(e.x, e.y - e.h * 0.55, 8, '#ffb04a', 4, 18);
    }
  }
  sfx.melee();
}
function jogoBlink() {
  setCd('blink', gojo.cdMax.blink);
  blinkMove(200, 22, 96, '#ff7a3a', '熔岩步');
}
