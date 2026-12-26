// ---------- 日车宽见 ----------
// 「罪证」(crime) 由 Q / E 命中宿傩叠加，上限 50 层；每 1 层为日车提供 +1% 伤害（被动「正义」）。
// 「诛伏赐死」开庭时按最高档宣判（10 / 20 / 50 层），宣判之后罪证一律清空。

// —— Q 法槌：甩臂起手 → 法槌直线飞出 → 到射程极限原地旋转一圈 → 再直线飞回手中。
// 甩出 / 滞空 / 折返各结算一段伤害（10），并各叠 1 层罪证 —— 一次完整的投掷共叠 3 层。
// 飞行高度恒定（直线弹道），沿途留下发光轨迹带与旋转残影。
const GAVEL_RANGE = W / 3;  // 三分之一战场（W / 3 = 320）
const GAVEL_SPD = 16;       // 16px/帧：320 ÷ 16 = 20 帧，法槌精确停在射程极限（不溢出）
const Q_WIND = 9;           // 甩臂起手帧数：这一小段结束后法槌才真正离手
const GAVEL_TURN = 46;      // 到达射程极限后「原地旋转」的帧数（原 16，加 30 帧 = 多滞空 0.5 秒）
const GAVEL_DMG = 20;
const GAVEL_TURN_PAD = 12;  // 仅扩大滞空段横、纵各 12 个逻辑像素
const GAVEL_SPIN = 0.42;        // 飞行途中的自转角速度（rad / 帧）
const GAVEL_TURN_SPIN = 0.95;   // 折返旋转的角速度：明显转得更快
const GAVEL_BACK_SPD = 13;      // 回程速度：比去程略慢一点，更有"飞回来"的实感（同时给追踪留出转向余量）
const GAVEL_CATCH = 26;         // 回程接住判定：法槌与玩家当前位置的距离小于此值即收回手中
function higuQ() {
  const g = gojo;
  setCd('q', g.cdMax.q);
  g.qWind = Q_WIND;                    // 起手：甩臂蓄势
  sfx.charge();
  later(Q_WIND, () => {                // 甩到最前端的一瞬，法槌脱手
    if (state !== 'play' || gojo.hp <= 0) return;
    if (courtLocked() || slotActive() || clashActive()) return;
    throwGavel();
  });
}
// 法槌离手：生成投射物（直线去程 → 极限处原地旋转 → 直线回程），并开始记录可视化弹道
function throwGavel() {
  const g = gojo;
  const px = clamp(g.x + g.facing * 34, 20, W - 20), py = g.y - g.h / 2;
  const maxX = clamp(px + g.facing * GAVEL_RANGE, 30, W - 30);
  projectiles.push({
    type: 'gavelFly', x: px, y: py, vx: g.facing * GAVEL_SPD, vy: 0, r: 14, t: 0, life: 400,
    startX: px, maxX: maxX, dir: g.facing, phase: 'out', turnT: 0,
    hitOut: false, hitTurn: false, hitBack: false, hitM1: false, hitM2: false, hitM3: false, spin: 0,
    trail: [{ x: px, y: py, back: false }], ghosts: []
  });
  burst(px, py, 16, '#ffd76a', 5);
  fxRings.push({ x: px, y: py, t: 0, dur: 14, r0: 4, r1: 34, color: '#ffd76a', w: 3 });
  sfx.melee();
}
function gavelHitFx(x, y) {
  burst(x, y, 14, '#ffd76a', 6, 26);
  fxRings.push({ x: x, y: y, t: 0, dur: 12, r0: 3, r1: 26, color: '#fff2c8', w: 3 });
  sfx.melee();
}

// 断罪落槌的余波：一槌把身前的敌方弹道砸碎。
// 归属判定：乱斗下每一发弹道都带 p.cast（castSkill / brawlStampFx 打的标记），按施术方区分敌我；
// 故事模式下日车自己的弹道只有「法槌」一种，其余一律视为敌方（宿傩的「解」等）。
const HIGU_SMASH_X0 = -24;    // 身后一点也算：贴脸飞过去的那发也能扫到
const HIGU_SMASH_X1 = 300;    // 前沿与断罪的伤害判定同宽
const HIGU_SMASH_DY = 150;    // 上下范围：法槌抡的是一个大圆弧
function higuSmashHostile(p, g) {
  if (!p || p.type === 'gavelFly') return false;      // 自己的法槌不砸
  if (brawl()) {
    const owner = (p.cast && p.cast.caster) || A;      // 与 tickProjectiles 的归属口径保持一致
    return owner !== g;
  }
  return true;
}
function higuSmashProjectiles(g) {
  if (!g) return 0;
  const hy = g.y - g.h / 2;
  let n = 0;
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    if (!p || p.dead) continue;
    if (!higuSmashHostile(p, g)) continue;
    const dx = (p.x - g.x) * g.facing;
    if (dx < HIGU_SMASH_X0 || dx > HIGU_SMASH_X1) continue;
    if (Math.abs(p.y - hy) > HIGU_SMASH_DY) continue;
    // 砸碎：金色碎屑 + 一圈小震波，然后把弹体从弹幕表里摘掉
    burst(p.x, p.y, 10, '#ffd76a', 6, 26);
    burst(p.x, p.y, 6, '#fff2c8', 4, 20);
    fxRings.push({ x: p.x, y: p.y, t: 0, dur: 14, r0: 2, r1: 34, color: '#fff2c8', w: 2 });
    projectiles.splice(i, 1);
    n++;
  }
  if (n > 0) {
    sfx.melee();
    floater(g.x + g.facing * 58, g.y - g.h - 62, '弹道 · 击碎 ×' + n, '#ffd76a', 16);
  }
  return n;
}
// —— E 断罪：高高举起并放大法槌蓄势，然后重重向前抡砸。
// 前方大范围：击飞 + 眩晕 1.5 秒；命中造成 90 伤害并叠 5 层罪证；落槌瞬间击碎身前的敌方弹道。
const E_WINDUP = 20;        // 举槌帧数
const E_STUN = 90;          // 1.5 秒眩晕
function higuE() {
  const g = gojo;
  setCd('e', g.cdMax.e);
  g.eWind = E_WINDUP;
  announce('断罪', '法槌高举 —— 「罪无可赦。」', '#ffd76a', 70);
  sfx.charge();
  later(E_WINDUP, () => {
    if (state !== 'play' || gojo.hp <= 0) return;
    if (courtLocked() || slotActive() || clashActive()) return;   // 期间开庭 / 摇奖 / 对抗：抡砸取消
    gojo.eWind = 0;
    higuEImpact();
  });
}
function higuEImpact() {
  const g = gojo;
  const hx = g.x + g.facing * 118, hy = g.y - g.h / 2;
  // 抡砸落点：金色冲击环 + 尘埃
  fxRings.push({ x: hx, y: hy + 26, t: 0, dur: 26, r0: 8, r1: 138, color: '#ffd76a', w: 7 });
  fxRings.push({ x: hx, y: hy + 26, t: 0, dur: 18, r0: 2, r1: 84, color: '#fff2c8', w: 4 });
  burst(hx, hy, 40, '#ffd76a', 9, 50);
  burst(hx, hy + 34, 22, '#c9a86a', 7, 42);
  doFlash('#ffd76a', .35); doShake(15); sfx.red();
  // 落槌瞬间：身前的敌方弹道被一并砸碎（判定与伤害同一次结算）
  higuSmashProjectiles(g);
  // 大范围判定：前方约 300px、上下 ±130px
  let hit = false;
  if (sukuna.hp > 0 && !tbossGhost(sukuna)) {
    const dx = (sukuna.x - g.x) * g.facing;
    if (dx > -60 && dx < 300 && Math.abs((sukuna.y - sukuna.h / 2) - hy) < 130) {
      skillDamage(150, 'higu_e');
      sukuna.stun = Math.max(sukuna.stun, E_STUN);
      sukuna.vx = g.facing * 24; sukuna.vy = -11;         // 击飞
      sukuna.attacking = 0; sukuna.telegraph = 0;
      sukuna.aiTimer = Math.max(sukuna.aiTimer, E_STUN);
      floater(sukuna.x, sukuna.y - sukuna.h - 24, '击飞 · 眩晕 1.5s', '#ffffff', 18);
      addCrime(5);
      hit = true;
    }
  }
  const beast=agitoTarget();
  if(beast && (beast.x-g.x)*g.facing>-60 && (beast.x-g.x)*g.facing<312 && Math.abs(beast.y-beast.h/2-hy)<140){
    hitAgito(beast,150*playerDmgMult(),'higu_e');beast.stun=Math.max(beast.stun,E_STUN);beast.vx=g.facing*24;beast.vy=-11;hit=true;
  }
  if (mahoraga && mahoraga.alive) {
    const dx = (mahoraga.x - g.x) * g.facing;
    if (dx > -60 && dx < 312 && Math.abs((mahoraga.y - mahoraga.h / 2) - hy) < 140) {
      skillDamageMaho(150, 'higu_e', {});
      mahoraga.stun = Math.max(mahoraga.stun, E_STUN);   // 魔虚罗免疫控制，这句只会触发「操控·无效」提示
      // 击退照常，但一旦它适应了这个技能，连推也推不动了
      if (!mahoraga.adapted['higu_e']) mahoraga.vx = g.facing * 18;
      hit = true;
    }
  }
  announce('断罪 · 抡砸', hit ? '「判决 —— 成立。」' : '「……被躲过了吗。」', '#ffd76a', 130);
}

// —— F 处刑人之剑：默认无法使用；须先经「诛伏赐死」判处死刑，方可解放 12 秒。
// 攻击方式：向前【冲刺刺击】—— 突进三分之一屏幕，刺击途中全程无敌；
// 金色十字星长剑贯穿前方一切目标，命中造成 1000 真实伤害（无视适应与防御）。
// 持剑期间剑身流光；行动（移动 / 腾空）时拖出金色尾迹。
const EXEC_SWORD_DUR = 720;   // 死刑解放持续 12 秒
const EXEC_DASH_DUR = 20;     // 冲刺刺击的帧数
const EXEC_DASH_SPD = 16;     // 16px/帧 × 20 帧 = 320px（三分之一屏幕，精确整除）
function higuCulling() { return brawl() && !HY_DUEL.on && !train(); }
function higuF() {
  const g = gojo;
  if (g.execSword <= 0 && !g.execArmed && !g.execCast) {
    floater(g.x, g.y - g.h - 26, '尚未判处死刑', '#ffd76a', 15);
    announce('处刑人之剑 · 未解放', '须先以「诛伏赐死」判处宿傩死刑，方能持剑。', '#ffd76a', 150);
    return;
  }
  // 蓄力开始即锁定这一发：即便解放时间在蓄力过程中走完，也照常打完（见 higuFireF）
  g.execCast = true;
  const charge = curChar().skills.f.charge;
  startCharge('f', higuCulling() ? charge / 2 : charge, '处刑人之剑', '「有罪 —— 死刑。」', '#ffd76a');
}
function higuFireF() {
  const g = gojo;
  if (g.execSword <= 0 && !g.execArmed && !g.execCast) return;   // 没解放、也不是蓄力中的剑
  // 死刑判决后的第一次出剑：从这里才开始计解放时间（宣判到出剑之间不占用；乱斗 10 秒 / 故事 12 秒）
  if (g.execArmed) { g.execArmed = false; g.execSword = brawl() ? BRAWL_EXEC_SWORD_DUR : EXEC_SWORD_DUR; }
  g.execCast = false;
  setCd('f', g.cdMax.f);
  const dir = g.facing;
  // 起手：向前冲刺刺击（位移与命中判定在 update 的日车冲刺块中逐帧结算）
  g.dash = EXEC_DASH_DUR;
  g.dashDir = dir;
  g.dashHitS = false; g.dashHitM = false;
  g.vx = 0; g.vy = 0;
  g.blinkInvuln = Math.max(g.blinkInvuln, EXEC_DASH_DUR + 8);   // 冲刺全程无敌（+缓冲）
  g.execShow = EXEC_DASH_DUR + 14;                              // 剑的显现：刺击全程 + 14 帧消散
  doFlash('#ffffff', .5); doShake(13); slowmo = 0.55;
  announce('处刑人之剑 · 刺', '「碰到剑刃的，即刻处刑。」', '#ffd76a', 170);
  sfx.cut();
  burst(g.x + dir * 34, g.y - g.h / 2, 24, '#ffe9a8', 8, 40);
  fxRings.push({ x: g.x + dir * 30, y: g.y - g.h / 2, t: 0, dur: 18, r0: 4, r1: 66, color: '#ffe9a8', w: 4 });
}
// 刺击命中特效：白色爆闪 + 双层金色冲击环 + 沿刺入方向的飞散火星
function execStabFx(x, y, dir) {
  doShake(18); doFlash('#ffffff', .5); slowmo = 0.34;
  fxRings.push({ x: x, y: y, t: 0, dur: 24, r0: 6, r1: 172, color: '#ffffff', w: 7 });
  fxRings.push({ x: x, y: y, t: 0, dur: 30, r0: 4, r1: 130, color: '#ffe9a8', w: 9 });
  fxRings.push({ x: x, y: y, t: 0, dur: 16, r0: 2, r1: 92, color: '#ffd76a', w: 5 });
  // 刺击十字星
  fxRings.push({ x: x, y: y, t: 0, dur: 20, r0: 3, r1: 74, color: '#fffaf0', w: 3 });
  for (let i = 0; i < 54; i++) {
    const a = rand(-1.25, 1.25), spd = rand(3, 17);
    particles.push({
      x: x + rand(-6, 6), y: y + rand(-14, 14),
      vx: dir * Math.cos(a) * spd, vy: Math.sin(a) * spd - 1.6,
      t: 0, life: rand(18, 40), color: rnd() < 0.55 ? '#ffffff' : '#ffe9a8', size: rand(2, 6)
    });
  }
  sfx.purpleHit();
}

// —— R 领域展开 · 诛伏赐死：法庭开庭，审判者依罪证数量宣判。
function higuR() {
  const g = gojo;
  setCd('r', g.cdMax.r);
  if (sukuna.domainActive > 0) {
    // 与「伏魔御厨子」对撞：规则优先 —— 先压碎对方结界，再开庭
    clashDomain('「诛伏赐死」的规则压过了「伏魔御厨子」—— 力量，败给了规则。', { seal: 300 });
    later(34, () => { if (state === 'play' && gojo.hp > 0 && sukuna.hp > 0) startCourt(); });
    return;
  }
  startCourt();
}

// ================= 领域展开 · 诛伏赐死 —— 法庭开庭 =================
// 日车宽见与宿傩被强制押上「辩护席」与「被告席」，开庭期间禁止一切暴力行为。
// 审判者依宿傩的罪证数量宣判，仅按最高档结算（10 / 20 / 50），不满十层忽略；
// 无论判决如何，宣判之后罪证一律清空。
const COURT_DUR = 360;          // 法庭总时长（开庭完毕之后的帧数）
const COURT_INTRO = 54;         // 渐入：法庭从黑暗中浮现、双方被押上席位（0.9 秒）
const COURT_BANG = 190;         // 审判者落下法槌（宣判）的时刻（相对「开庭完毕」）
const COURT_RESOLVE = 212;      // 结算（施加刑罚 + 清空罪证）
const COURT_PENALTY_DUR = 1800; // 非死刑档 30 秒
const COURT_DEATH_DUR = 900; // 死刑封印 15 秒；处刑剑独立计时
let court = null;               // { t, dur, intro, crime, tier, resolved, bang, exec, gx0, sx0 }
function courtActive() { return court !== null; }
// 开庭定身阶段（渐入 + 等待宣判）：领域内禁止一切行动。
// 死刑判决后的「执行阶段」不锁操作 —— 法庭只作为背景保留到剑的解放结束。
function courtLocked() { return court !== null && !court.exec; }
// 强控直接跟随大招的实际控制阶段，不挂束缚、不借用无量空处的增伤和特效。
function bossDomainLocked(s) {
  return !brawl() && s === B && (courtLocked() || slotActive() ||
    (yrLocked() && YR.foe === s) || !!s.todoDuelCaught);
}
// 法庭审判、老虎机摇奖这类纯演出：全场应当定格（魔虚罗不许动，玩家无敌）
function cutsceneHold() { return courtLocked() || slot !== null; }
function courtVerdict(crime) {
  const deathLine = brawl() ? BRAWL_CRIME_MAX : 50;   // 乱斗：30 层即死刑线
  if (crime >= deathLine) return deathLine;
  if (crime >= 20) return 20;
  if (crime >= 10) return 10;
  return 0;
}
function startCourt() {
  const g = gojo, s = sukuna;
  if (court || g.hp <= 0 || incarnationCutPending()) return;
  // 开庭瞬间：终止一切蓄力 / 冲刺 / 举槌 / 甩槌
  g.charging = 0; g.chargeSkill = null; g.dash = 0; g.eWind = 0; g.qWind = 0; g.execCast = false;
  g.vx = 0; g.vy = 0;
  // 入席位置不瞬移：渐入阶段由 courtTick 把双方「拖」上席位（记录起点）
  court = { t: 0, dur: COURT_INTRO + COURT_DUR, intro: COURT_INTRO, crime: s.crime,
            tier: courtVerdict(s.crime), resolved: false, bang: false, exec: false,
            hadKamutoke: !!s.kamutoke, gx0: g.x, sx0: s.x };
  s.attacking = 0; s.telegraph = 0; s.blown = 0; s.domainStun = 0;
  if (brawl()) s.bind = Math.max(s.bind, court.dur);
  else if (s.abyss) Abyss.lockDomain(s);
  // 清掉场上残留的弹幕与必中斩（法庭内不容暴力）
  for (let i = projectiles.length - 1; i >= 0; i--) projectiles.splice(i, 1);
  for (let i = slashes.length - 1; i >= 0; i--) if (slashes[i].type === 'shrineSlash') slashes.splice(i, 1);
  domains.push({ type: 'court', t: 0, dur: court.dur + 20, intro: COURT_INTRO, tier: court.tier, owner: gojo, cast: CAST || null });
  doFlash('#ffd76a', .5); doShake(9); slowmo = 0.55;
  announce('领域展开 · 诛伏赐死', '法庭开庭 —— 「被告，请入席。」', '#ffd76a', 220);
  sfx.domain(); sfx.domainIn();
}
function courtTick() {
  const g = gojo, s = sukuna;
  if (!court) return;
  court.t++;
  const intro = court.intro || 0;
  // ===== 渐入：法庭尚未成景，双方被一路押上席位 =====
  if (court.t <= intro) {
    const k = court.t / Math.max(1, intro);
    const e = k * k * (3 - 2 * k);               // 平滑缓动
    g.x = clamp(court.gx0 + (150 - court.gx0) * e, 30, W - 30);
    g.y = GROUND; g.vx = 0; g.vy = 0; g.jumps = 0; g.onGround = true; g.facing = 1;
    s.x = clamp(court.sx0 + ((W - 150) - court.sx0) * e, 30, W - 30);
    s.y = GROUND - Math.sin(Math.PI * k) * 12;   // 轻微浮起：像是被押着走
    s.vx = 0; s.vy = 0; s.facing = -1; s.attacking = 0; s.telegraph = 0;
    if (brawl()) s.bind = Math.max(s.bind, 4);
    // 收拢的咒力：像把被告一路拖进法庭
    if (frame % 2 === 0) {
      const a0 = rnd() * Math.PI * 2, r0 = rand(90, 260);
      particles.push({
        x: W / 2 + Math.cos(a0) * r0, y: 300 + Math.sin(a0) * r0 * 0.6,
        vx: -Math.cos(a0) * 2.2, vy: -Math.sin(a0) * 1.4, t: 0, life: 16,
        color: rnd() < 0.5 ? '#ffd76a' : '#fff2c8', size: rand(2, 4)
      });
    }
    if (court.t === intro) {                     // 开庭完毕：定席 + 金光
      g.x = 150; s.x = W - 150; s.y = GROUND;
      doFlash('#fff2c8', .4); doShake(8); slowmo = 0.5;
      burst(g.x, g.y - g.h / 2, 20, '#ffd76a', 6, 40);
      fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 20, r0: 6, r1: 92, color: '#ffd76a', w: 4 });
      floater(g.x, g.y - g.h - 18, '辩护席', '#ffd76a', 14);
      floater(s.x, s.y - s.h - 18, '被告席', '#ff9a6a', 14);
      announce('入席', '法庭成立 —— 审判开始。', '#ffd76a', 150);
      sfx.clash();
    }
    return;
  }
  const ct = court.t - intro;                    // 相对「开庭完毕」的时刻
  // ===== 执行阶段（死刑专属）：法庭保留为背景，双方自由行动，直到处刑人之剑解放结束 =====
  if (court.exec) {
    // 已备好但还没出剑也算「剑还在」：法庭要一路留到剑真正用完
    if ((g.execSword <= 0 && !g.execArmed) || g.hp <= 0 || s.hp <= 0 || state !== 'play') court = null;
    return;
  }
  // ===== 开庭：双方定身，等待宣判 =====
  g.vx = 0;
  if (s.hp > 0) {
    s.vx = 0;
    if (brawl()) s.bind = Math.max(s.bind, court.dur - court.t + 1);
    s.attacking = 0; s.telegraph = 0;
  }
  if (mahoraga && mahoraga.alive) mahoraga.stun = Math.max(mahoraga.stun, 6);
  // 宣判：审判者落下法槌
  if (ct === COURT_BANG && !court.bang) {
    court.bang = true;
    doFlash('#fff2c8', .4); doShake(13);
    burst(W / 2, 250, 34, '#ffd76a', 7, 50);
    sfx.clash();
  }
  if (ct === COURT_RESOLVE) courtResolve();
  if (ct >= COURT_DUR) {
    // 死刑：法庭不撤，转入执行阶段（背景一直留到剑的解放结束）；其他刑罚：法庭照常结束
    const deathLine = brawl() ? BRAWL_CRIME_MAX : 50;
    if (court.tier >= deathLine && (g.execSword > 0 || g.execArmed) && g.hp > 0 && s.hp > 0 && state === 'play') {
      court.exec = true;
      const dom = domains.find(d2 => d2.type === 'court');
      // 背景与剑同寿：还没出剑时按完整解放时长预留（乱斗 10 秒 / 故事 12 秒）
      if (dom) dom.dur = dom.t + (g.execSword > 0 ? g.execSword : (brawl() ? BRAWL_EXEC_SWORD_DUR : EXEC_SWORD_DUR)) + 30;
      if (brawl()) s.bind = 0;
      doFlash('#fff2c8', .35); doShake(9);
      announce('宣判 · 执行', '法庭不散 —— 「就在此处，斩下他的头。」', '#ffd76a', 210);
      sfx.clash();
    } else court = null;
  }
}
function courtResolve() {
  const s = sukuna;
  if (!court || court.resolved) return;
  court.resolved = true;
  const tier = court.tier;
  if(s.phase===2 && court.hadKamutoke!==false && Kamutoke.data(s) && tier>=10 && s.kamutoke){
    s.kamutoke=false;
    if(s.abyss&&!s.abyss.stormUsed)startDuelFilm('higuruma',tier);
    floater(s.x,s.y-s.h-58,'神武解 · 没收','#ffdc8a',17);
  }
  s.crime = 0;   // 宣判之后：罪证一律清空（无论是否达到量刑门槛）
  if (tier === (brawl() ? BRAWL_CRIME_MAX : CRIME_MAX)) {
    s.skillSeal = Math.max(s.skillSeal || 0, COURT_DEATH_DUR);
    s.rctBlock = Math.max(s.rctBlock || 0, COURT_DEATH_DUR);
    s.attacking = s.telegraph = 0;
    gojo.execArmed = true;
    doFlash('#ffffff', .8); doShake(18); slowmo = 0.3;
    announce('宣判 —— 死 刑', '处刑人之剑已备好；封禁 Q／E／F／R 与反转术式，持续 15 秒。', '#ffd76a', 260);
    floater(gojo.x, gojo.y - gojo.h - 30, '处刑人之剑 · 已备好', '#ffe9a8', 20);
    sfx.win();
  } else if (tier === 20) {
    s.rctBlock = Math.max(s.rctBlock || 0, COURT_PENALTY_DUR);
    s.atkDown = Math.max(s.atkDown || 0, COURT_PENALTY_DUR);
    doFlash('#8aff8a', .45); doShake(12);
    announce('宣判 —— 有 罪（20 层）', '封禁反转术式、攻击力 -50%，持续 30 秒。', '#ffd76a', 230);
    floater(s.x, s.y - s.h - 30, '反转术式 · 没收', '#8aff8a', 19);
    sfx.clash();
  } else if (tier === 10) {
    s.atkDown = Math.max(s.atkDown || 0, COURT_PENALTY_DUR);
    doFlash('#ffd76a', .45); doShake(12);
    announce('宣判 —— 有 罪（10 层）', '攻击力 -50%，持续 30 秒。', '#ffd76a', 230);
    floater(s.x, s.y - s.h - 30, '攻击力 -50%', '#ffd76a', 19);
    sfx.clash();
  } else {
    announce('宣判 —— 证据不足', '罪证不满十层 —— 本次不成立任何刑罚（罪证已清空）。', '#9ab8ff', 220);
    floater(s.x, s.y - s.h - 30, '证据不足 · 无罪', '#9ab8ff', 18);
  }
}

function higuJ() {
  setCd('atk', gojo.cdMax.atk);
  const hx = gojo.x + gojo.facing * 30, hy = gojo.y - gojo.h / 2;
  slashes.push({ type: 'punch', x: hx, y: hy, dir: gojo.facing, t: 0, dur: 10, hitDone: {}, color: '#ffd76a' });
  sfx.melee();
}
function higuBlink() {
  setCd('blink', gojo.cdMax.blink);
  blinkMove(130, 26, 70, '#ffd76a', '展延滑步');
}
