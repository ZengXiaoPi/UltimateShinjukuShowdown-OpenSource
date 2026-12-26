// ---------- 鹿紫云一 ----------
// 穿雷直接命中时施加麻痹；电荷由命中分支另行叠加。
function kashiElectrocute(e, frames) {
  if (!e || e.hp <= 0) return;
  e.paralyze = Math.max(e.paralyze || 0, frames);
  kashiParalyzeFx(e);
  floater(e.x, e.y - e.h - 28, '感 电 · 麻 痹', boltCol(), 14);
}
// Q「雷枪」：50 点基础伤害，并叠 1 层电荷。
function kashiQ() {
  setCd('q', gojo.cdMax.q);
  const px = gojo.x + gojo.facing * 40, py = gojo.y - gojo.h / 2;
  projectiles.push({
    type: 'thunderSpear', x: px, y: py, vx: gojo.facing * 16, vy: 0,
    r: 13, t: 0, life: 150, hitS: 0, hitM: 0, homing: true   // 命中后置 homing = false，之后笔直飞
  });
  burst(px, py, 14, boltCol(), 7);
  fxRings.push({ x: px, y: py, t: 0, dur: 12, r0: 3, r1: 30, color: boltCol(), w: 3 });
  sfx.blue();
}
// E「穿雷」：无视方向输入，朝当前对手无敌穿行半个屏幕，路径上留下 3 秒的电流。
function kashiE() {
  const g = gojo;
  setCd('e', g.cdMax.e);
  announce('穿　雷', '「——追得上吗？」', boltCol(), 120);
  // 剧情里是宿傩；乱斗、联机里 sukuna 由 CAST 映射为施法者的对手。
  const dir = (sukuna && Math.sign(sukuna.x - g.x)) || g.facing;
  const x0 = g.x, y0 = g.y - g.h * 0.55;
  g.facing = dir;
  g.x = clamp(g.x + dir * (W / 2), 30, W - 30);   // 半个屏幕
  g.vx = 0; g.vy = Math.min(g.vy, 0);
  g.blinkInvuln = Math.max(g.blinkInvuln, 34);     // 穿行全程无敌
  const bc = boltCol(), bcore = boltCore();
  // 残影 + 电火花
  for (let i = 0; i <= 10; i++) {
    const px = x0 + (g.x - x0) * i / 10;
    particles.push({
      x: px, y: y0 + rand(-14, 14), vx: rand(-1, 1), vy: rand(-1.6, 0.4),
      t: 0, life: rand(14, 28), color: i % 2 ? bc : bcore, size: rand(3, 8)
    });
  }
  for (let i = 0; i < 16; i++) {
    const a = rnd() * Math.PI * 2, spd = rand(1.5, 6);
    particles.push({
      x: g.x + rand(-18, 18), y: y0 + rand(-22, 22),
      vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 1, t: 0, life: rand(12, 26),
      color: rnd() < 0.5 ? bc : bcore, size: rand(2, 5)
    });
  }
  // 路径上残留的电流：持续 3 秒 —— 每 0.25 秒 7.5 伤害（合计仍为 30/秒），
  // 但电荷固定每「整秒」才施加 1 层（见 kashiTrailCharge）
  kashiTrails.push({
    x0: Math.min(x0, g.x) - 14, x1: Math.max(x0, g.x) + 14, y: y0,
    t: 0, dur: 180, accS: 0, accM: 0
  });
  // 直接穿过目标才施加麻痹，残留电流不继承这段控制。
  const paralyzeFrames = inAmberStorm() && !brawlThreeVsThree() ? 180 : 60;
  const lo = Math.min(x0, g.x) - 30, hi = Math.max(x0, g.x) + 30;
  const bump = (e) => {
    if (!e || e.hp <= 0) return;
    const cy = e.y - e.h / 2;
    if (e.x < lo || e.x > hi || Math.abs(cy - y0) > 72) return;
    addCharge(e, 1);        // E 不走 skillDamage，这一层要自己叠
    kashiElectrocute(e, paralyzeFrames);
  };
  bump(sukuna);
  if (mahoraga && mahoraga.alive) bump(mahoraga);
  bump(agitoTarget());
  // 残影：沿路径由虚到实，越靠近落点越清晰
  // 每个残影的寿命按出发顺序递增 —— 起点那一尊最先熄灭，然后一尊接一尊往后熄，
  // 整排是「依次消失」而不是「一起消失」；最后一尊约 0.6 秒化干净，一闪而过。
  // 每个残影只是往路径上盖两次预渲染好的精灵图，多放几个也不吃性能
  const GN = 7;
  for (let i = 0; i < GN; i++) {
    const k = i / (GN - 1);
    kashiGhosts.push({
      x: x0 + (g.x - x0) * k, y: g.y, face: dir,
      a0: 0.85 + k * 0.50, t: 0,
      dur: 15 + i * 4.5,                 // 15 → 42 帧：越靠近落点留得稍久一点
      seed: i * 2.7
    });
  }
  doShake(6); doFlash(bc, .22);
  floater(g.x, g.y - g.h - 26, '穿 雷', bc, 16);
  sfx.blink();
}
// 电流路径：命中判定
function trailHits(tr, e) {
  const cy = e.y - e.h / 2;
  return e.x > tr.x0 - 20 && e.x < tr.x1 + 20 && Math.abs(cy - tr.y) < 66;
}
// 电流的伤害跳：每 0.25 秒 7.5 点（用小数累加器，保证 4 跳合计正好 30 点，不会因为取整而变多）
const TRAIL_DMG = 8;
const TRAIL_TICK = 15;                 // 0.25 秒
function kashiTrailDamage(tr) {
  const dmg = TRAIL_DMG * playerDmgMult();
  if (sukuna.hp > 0 && !tbossGhost(sukuna) && trailHits(tr, sukuna)) {
    tr.accS = (tr.accS || 0) + dmg;
    const n = Math.floor(tr.accS);
    if (n >= 1) {
      tr.accS -= n;
      damageSukuna(n, 'kashi_e');
      // 残留电流保留轻推，但不施加硬直：15 帧一跳，短于宿傩普攻前摇，
      // 每跳打断会让他在电流里整段都出不了手。穿行直击的麻痹仍由 kashiE 处理。
      if (!brawl()) {
        sukuna.vx += (Math.sign(sukuna.x - gojo.x) || 1) * 0.6;
      }
      for (let i = 0; i < 3; i++) particles.push({
        x: sukuna.x + rand(-16, 16), y: sukuna.y - sukuna.h / 2 + rand(-24, 24),
        vx: rand(-2, 2), vy: rand(-3, -0.5), t: 0, life: rand(8, 18),
        color: rnd() < 0.5 ? boltCol() : '#ffffff', size: rand(2, 4)
      });
    }
  }
  const beast=agitoTarget();
  if(beast&&trailHits(tr,beast)){
    tr.accA=(tr.accA||0)+dmg;const n=Math.floor(tr.accA);tr.accA-=n;
    if(n)hitAgito(beast,n,'kashi_e');
  }
  if (mahoraga && mahoraga.alive && trailHits(tr, mahoraga)) {
    tr.accM = (tr.accM || 0) + dmg;
    const n = Math.floor(tr.accM);
    if (n >= 1) {
      tr.accM -= n; damageMahoraga(n, 'kashi_e');
      mahoraga.stun = Math.max(mahoraga.stun, 3);
      // 电流的推力照旧；适应之后连这点推也推不动
      if (!mahoraga.adapted['kashi_e']) mahoraga.vx += (Math.sign(mahoraga.x - gojo.x) || 1) * 0.6;
    }
  }
}
// 电流的电荷跳：不管伤害跳得多快，电荷固定每 1 整秒才施加 1 层
function kashiTrailCharge(tr) {
  if (sukuna.hp > 0 && !tbossGhost(sukuna) && trailHits(tr, sukuna)) addCharge(sukuna, 1);
  if (mahoraga && mahoraga.alive && trailHits(tr, mahoraga)) addCharge(mahoraga, 1);
  if(agitoTarget()&&trailHits(tr,agitoTarget()))addCharge(agitoTarget(),1);
}
// F「回授电击」：需目标攒满 10 层电荷 —— 先蓄力，再释放
// 激发 → 250 伤害 + 麻痹 1.5 秒 + 刷新 Q / E 冷却，释放后是一记贯穿全身的震屏
function kashiF() {
  const g = gojo;
  if (!kashiFReady()) {
    floater(g.x, g.y - g.h - 30, '电荷不足 · 封禁中', '#7fa8c8', 14);
    return;
  }
  startCharge('f', curChar().skills.f.charge, '回 授 电 击',
    '十层电荷 —— 把它们，一齐拉回来。', boltCol());
}
function kashiFireF() {
  const g = gojo;
  // 蓄力途中电荷被清掉 / 目标已倒下：这一发落空（仍进冷却）
  setCd('f', g.cdMax.f);
  if (!kashiFReady()) {
    floater(g.x, g.y - g.h - 30, '电荷不足 · 落空', '#7fa8c8', 15);
    return;
  }
  g.cds.q = 0; g.cds.e = 0;                       // 刷新 Q / E 冷却
  const bc = boltCol();
  slowmo = 0.3;
  announce('回 授 电 击', '十层电荷，一齐引爆 —— 250 伤害，麻痹 1.5 秒。', bc, 150);
  // 释放帧只负责「抽电」这段演出：把十层电荷从目标身上拔下来，伤害先不动
  const hit = [];
  // 宿傩
  if ((sukuna.chargeMark || 0) >= CHARGE_MAX) {
    sukuna.chargeMark = 0;
    hit.push(sukuna);
  }
  // 魔虚罗
  if (mahoraga && mahoraga.alive && (mahoraga.chargeMark || 0) >= CHARGE_MAX) {
    mahoraga.chargeMark = 0;
    hit.push(mahoraga);
  }
  const beast=agitoTarget();
  if(beast&&beast.chargeMark>=CHARGE_MAX){beast.chargeMark=0;hit.push(beast);}
  // ---- 释放演出：十道电环一环环飞出去箍住目标，环环相连后同时勒紧 ----
  for (const e of hit) kashiLinks.push({ e: e, t: 0, dur: 34 });
  doShake(8);
  // ---- 十环勒到极限 → 雷光炸开：这一下才出伤、才麻痹、才震屏 ----
  later(22, () => {
    if (state !== 'play') return;
    doFlash(boltCore(), .7);
    doShake(26);
    later(7, () => doShake(16));
    later(16, () => doShake(11));
    later(26, () => doShake(7));
    const dmg = Math.round(250 * playerDmgMult());
    for (const e of hit) {
      if (!e) continue;
      let landed = false;
      if (e === sukuna) {
        if (sukuna.hp > 0 && !tbossGhost(sukuna)) { damageSukuna(dmg, 'kashi_f'); landed = true; }
        if (landed) {
          sukuna.paralyze = Math.max(sukuna.paralyze, 90);            // 1.5 秒麻痹
          floater(sukuna.x, sukuna.y - sukuna.h - 34, '麻 痹', bc, 18);
        }
      } else if (mahoraga && e === mahoraga) {
        if (mahoraga.alive) { damageMahoraga(dmg, 'kashi_f', true); landed = true; }
        if (landed && mahoraga.alive) mahoraga.paralyze = 90;
      } else if(e.key==='agito'){
        landed=hitAgito(e,dmg,'kashi_f')>0;if(landed)e.paralyze=Math.max(e.paralyze,90);
      }
      if (e.hp > 0 || landed) kashiOverloadFx(e);
    }
  });
  sfx.purple();
}
// 回授电击的劈中瞬间：地面冲击环 + 沿地龟裂的电纹 + 双层冲击波
function kashiOverloadFx(e) {
  const bc = boltCol();
  kashiBlasts.push({ e: e, t: 0, dur: 22, seed: rnd() * 999 });
  fxRings.push({ x: e.x, y: e.y - e.h / 2, t: 0, dur: 26, r0: 8, r1: 190, color: bc, w: 7 });
  fxRings.push({ x: e.x, y: e.y - e.h / 2, t: 0, dur: 14, r0: 4, r1: 96, color: '#ffffff', w: 3 });
  for (let i = 0; i < 16; i++) {
    const a = rnd() * Math.PI * 2, spd = rand(2, 7);
    particles.push({
      x: e.x + rand(-16, 16), y: e.y - e.h / 2 + rand(-26, 26),
      vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 1.4, t: 0, life: rand(10, 22),
      color: rnd() < 0.5 ? bc : boltCore(), size: rand(2, 4)
    });
  }
  kashiParalyzeFx(e);
}
// 麻痹发作瞬间的一小簇电火花（收着点：只炸一小把，画面不糊）
function kashiParalyzeFx(e) {
  const bc = boltCol(), bcore = boltCore();
  for (let i = 0; i < 14; i++) {
    const a = rnd() * Math.PI * 2, spd = rand(1.5, 5);
    particles.push({
      x: e.x + rand(-14, 14), y: e.y - e.h / 2 + rand(-22, 22),
      vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 1.2, t: 0, life: rand(12, 24),
      color: rnd() < 0.5 ? bc : bcore, size: rand(1.5, 3.5)
    });
  }
  fxRings.push({ x: e.x, y: e.y - e.h / 2, t: 0, dur: 16, r0: 5, r1: 64, color: bc, w: 3 });
  fxRings.push({ x: e.x, y: e.y - e.h / 2, t: 0, dur: 11, r0: 2, r1: 38, color: '#ffffff', w: 2 });
}
// 「一生一次」保命：首次受到致命伤，且术式解放还没用过 —— 该次伤害被咒力风暴抵住，
// 抵御的同时当场术式解放（生命全回复、进入幻兽琥珀），并附带 1 秒无敌。
// 触发条件的判定与死亡判定放在一起，见 damageGojo / spaceSlashTick。
function kashimoLethalSave(gArg) {
  const g = gArg || gojo;
  if (!g || g.key !== 'kashimo') return false;
  if (g.amberUsed || g.amberWardT > 0 || g.amber > 0) return false;   // 一生一次，只给一回
  enterAmberStorm(g);                     // 抵住的同一瞬间：术式解放，生命回满
  g.amberWardT = 60;                      // 1 秒无敌（与术式解放同时开始）
  doShake(15);
  burst(g.x, g.y - 40, 30, '#ffffff', 6, 48);
  floater(g.x, g.y - g.h - 58, '致命伤抵消 · 无敌 1 秒', boltCore(), 18);
  return true;
}
// 术式解放 · 第一形态：肉体咒力风暴化（手动按 R 与「一生一次」保命共用这一段）
function enterAmberStorm(gArg) {
  const g = gArg || gojo;
  if (g.key !== 'kashimo') return;
  if (g.amber > 0) return;                        // 已经在风暴里，不重复解放
  g.amberUsed = true;
  brawlMarkOnce(g, 'kashimo');                    // 乱斗：术式解放整个 3v3 只一次（死后二阶段同理）
  setCd('r', g.cdMax.r);
  if (brawl()) {
    g.hp = Math.max(g.hp, Math.min(g.maxHp, 450));
  } else {
    g.maxHp *= 2;
    g.hp = Math.round(g.maxHp * 0.5);
  }
  // 乱斗模式（规格书 C2）：倒计时改为 min(20 秒, 局时 − 10 秒)
  g.amber = brawl()
    ? Math.round(Math.max(6, BRAWL_RULES.kashimoAmberSecs(brawlRoundSecs())) * 60)
    : AMBER_DUR;
  g.amberMax = g.amber;
  g.amberHealAcc = 0; g.amberHealShow = 0; g.amberPendingDeath = false;
  for (const k in g.cds) g.cds[k] = Math.round(g.cds[k] / 2);   // 已有冷却一并提速
  g.cds.r = 45;                                   // 留出一点空档，再按 R 即可解放第二形态
  // 从这里开始，鹿紫云身上的雷电一律转为紫色雷电（青色只留给他缠的那层火焰）
  doFlash(boltCore(), .85); doShake(20); slowmo = 0.35;
  burst(g.x, g.y - 40, 70, boltCol(), 10, 70);
  fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 34, r0: 8, r1: 210, color: boltCol(), w: 8 });
  fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 24, r0: 4, r1: 140, color: '#ffffff', w: 5 });
  floater(g.x, g.y - g.h - 30, brawl() ? '生命下限提升至 450（解放瞬间）' : '生命上限 × 2 · 生命回复 50%', boltCol(), 20);
  // 幻兽琥珀是「术式」，不是领域 —— 与「伏魔御厨子」没有任何交互：
  // 既不参与领域对抗（没有连点互推），也不打碎结界、不封住宿傩的术式。
  // （原本这里有一条「音波与电磁波共振 · 结界蒸散」，会撕碎结界并封印宿傩术式 4 秒，已按要求取消。）
  announce('〔术式解放〕幻兽琥珀',
    brawl() ? '移速 ×1.5，冷却减半，每秒回复 10 点生命。'
      : '肉体咒力风暴化 —— 生命回复 50%、上限 × 2、移速 ×1.5、冷却 × 2、回复 20/秒。生命进入 30 秒倒计时。',
    '#d0b0ff', 240);
  sfx.transform();
}
// R「术式解放·幻兽琥珀」：一次按 R 进入咒力风暴形态；风暴中再按 R 解放第二形态冲击波
function kashiR() {
  const g = gojo;
  // ---- 第二形态：幻兽琥珀冲击波 ----
  if (g.amber > 0) {
    if (g.charging > 0 || beamOf(g, 'amber')) return;
    beamStance(g);                                        // 冲击波必须站在地面上开
    setCd('r', 60);
    startCharge('r', 60, '幻兽琥珀 · 冲击波', '全身咒力，凝于一线 —— 蓄力与释放，全程无敌。', '#c07aff');
    return;
  }
  // ---- 第一形态：肉体咒力风暴化（一生一次） ----
  if (g.amberUsed) {                                    // 已经解放过了：一生一次，不能再按
    floater(g.x, g.y - g.h - 30, '术式解放 · 已用尽', '#8a6a9a', 15);
    return;
  }
  enterAmberStorm();
}
// 第二形态：幻兽琥珀冲击波（蓄力结束 → 开炮）
function kashiFireR() {
  const g = gojo;
  const dir = g.facing;
  BEAMS.push({
    kind: 'amber',
    t: 0, dur: BEAM_DUR, dir: dir,
    y: beamMuzzleY(g),            // 与纯爱大炮同一个高度公式（见 beamMuzzleY）
    x0: g.x + dir * 34,
    x1: dir > 0 ? W + 60 : -60,
    shot: 0,
    cut: 0, clashing: false, done: false,
    owner: g,                     // 乱斗：记录炮手 —— 光束期间禁止本体出招
  });
  doFlash('#c07aff', .8); doShake(20); slowmo = 0.5;
  burst(g.x + dir * 40, g.y - g.h * 0.55, 50, '#c07aff', 10, 60);
  announce('幻 兽 琥 珀 · 冲 击 波', '超大口径的紫色能量炮 —— 五秒，把一切蒸散。', '#c07aff', 170);
  sfx.purple();
}
// 冲击波命中范围：射程为整个屏幕
// 对波期间（b.clashing）光束被截在半路 —— 由调用方跳过结算，这里只管几何
function beamHits(b, e) {
  if (!b || !e) return false;
  const fat = (b.kind === 'geto' && b.palette === 'white') ? 1.3 : 1;   // 虹龙版炮身更粗
  const lo = Math.min(b.x0, b.x1), hi = Math.max(b.x0, b.x1);
  return e.x > lo - 30 && e.x < hi + 30 && Math.abs((e.y - e.h / 2) - b.y) < BEAM_HALF * fat + e.h * 0.35;
}
function amberBeamTick(b) {
  const g = gojo;
  if (!b || b.done) return;
  b.t++;
  g.blinkInvuln = Math.max(g.blinkInvuln, 2);      // 释放全程无敌
  g.vx = 0;
  // 对波期间：两道光束顶在中点，谁也照不到对面 —— 这一帧只保留开炮者无敌与冒火花
  if (!b.clashing) {
  // ---- 持续压制（每一帧，而不是只在伤害帧）----
  // 被顶住的目标：一路往后滑、时不时被掀起、完全无法出手，只能硬顶
  const pushed = [];
  if (sukuna.hp > 0 && !tbossGhost(sukuna) && beamHits(b, sukuna)) pushed.push(sukuna);
  if (mahoraga && mahoraga.alive && beamHits(b, mahoraga)) pushed.push(mahoraga);
  if(agitoTarget()&&beamHits(b,agitoTarget()))pushed.push(agitoTarget());
  for (const e of pushed) {
    if (!e.beamLock) floater(e.x, e.y - e.h - 46, '艰 难 抵 御', '#c8a0ff', 18);
    e.beamLock = 6;                                  // 每帧续期；离开光束后自然过期
    e.attacking = 0; e.telegraph = 0;                // 已起手的攻击也一并打断
    if (!naoyaFrozen(e)) e.facing = gojo.x >= e.x ? 1 : -1;               // 始终面朝炮口硬顶，不背对
    e.vx = b.dir * (e === sukuna ? BEAM_PUSH_SPD : BEAM_PUSH_MAHO);
    if (rnd() < BEAM_LIFT_CHANCE) e.vy = Math.min(e.vy, BEAM_LIFT_VY);
    if (e === mahoraga) e.stun = Math.max(e.stun || 0, 6);
    // 顶住的位置往后溅火花（放在 tick 里，渲染保持无副作用）
    if (frame % 2 === 0) particles.push({
      x: e.x - b.dir * 19, y: e.y - e.h * 0.55 + rand(-28, 28),
      vx: -b.dir * rand(2, 7), vy: rand(-3.4, 1.2), t: 0, life: rand(8, 18),
      color: rnd() < 0.5 ? '#e6ccff' : '#ffffff', size: rand(1.5, 3.5)
    });
  }
  // 压制的消退统一放在宿傩 / 魔虚罗的状态计时里（见 update），
  // 这里只负责每帧续期 —— 光束一收，压制就必然解除。
  // 每 0.1 秒一次伤害（共 50 跳 × 15），不吃幻兽琥珀的攻击增幅。
  if ((b.t % BEAM_TICK) === 1) {
    const dmg = BEAM_DMG;
    if(agitoTarget()&&pushed.includes(agitoTarget()))hitAgito(agitoTarget(),dmg,'kashi_beam');
    b.shot++;
    if (sukuna.hp > 0 && !tbossGhost(sukuna) && beamHits(b, sukuna)) {
      damageSukuna(dmg, 'kashi_beam', 0, false, { ignoreLock: true });  // 无视空间斩锁血
      sukuna.vx += b.dir * 0.7; sukuna.vy = Math.min(sukuna.vy, -0.35); // 轻微击飞
    }
    if (mahoraga && mahoraga.alive && beamHits(b, mahoraga)) {
      damageMahoraga(dmg, 'kashi_beam', true);      // 无法适应
      // 连魔虚罗也被一路推着走：短暂硬直，免得它顶着炮口往回走
      mahoraga.stun = Math.max(mahoraga.stun, 9);
      mahoraga.vx += b.dir * 4.6; mahoraga.vy = Math.min(mahoraga.vy, -1.6);
    }
    doShake(5);
    for (let i = 0; i < 8; i++) {
      const px = rand(Math.min(b.x0, b.x1), Math.max(b.x0, b.x1));
      particles.push({
        x: px, y: b.y + rand(-BEAM_HALF, BEAM_HALF),
        vx: b.dir * rand(1, 5), vy: rand(-3, 3), t: 0, life: rand(10, 24),
        color: rnd() < 0.5 ? '#c07aff' : '#e2c4ff', size: rand(2, 6)
      });
    }
  }
  }   // ← 对波期间整段跳过：这一帧只剩开炮者无敌 + 撞击点的火花
  if (b.t >= b.dur) {
    b.done = true;
    if (state === 'play' && sukuna.hp > 0) {
      // 放完了还没击败宿傩 —— 立即死亡
      kashiAmberDeath('冲击波终了 —— 宿傩未死。');
    }
    return;
  }
}
// 咒力风暴 · 倒计时归零 / 冲击波放完 → 肉体化作余烬
function kashiAmberDeath(msg) {
  const g = gojo;
  if (!g || g.hp <= 0 || state !== 'play') return;
  // 训练场：永远不会死亡 —— 术式解放到点只解除形态，血量拉满
  if (train()) {
    g.amber = 0;
    g.amberPendingDeath = false;
    g.amberHealAcc = 0;
    g.amberHealShow = 0;
    g.hp = g.maxHp;
    g.cds.r = g.cdMax.r;
    floater(g.x, g.y - g.h - 30, '术式解放 · 结束', '#d0b0ff', 20);
    announce('训练场', '训练中不会死亡 —— 术式解放已解除。', '#8affc0', 160);
    return;
  }
  // 乱斗模式（规格书 C2）：不再自焚致死，改为「力竭」
  if (brawl()) { brawlAmberExhaust(g); return; }
  g.hp = 0;
  doFlash(boltCore(), .8); doShake(22); slowmo = 0.28;
  burst(g.x, g.y - 40, 90, boltCol(), 11, 90);
  burst(g.x, g.y - 40, 50, '#ffffff', 8, 70);
  fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 40, r0: 8, r1: 240, color: boltCol(), w: 9 });
  floater(g.x, g.y - g.h - 30, '咒 力 耗 尽', boltCol(), 26);
  announce('肉体 · 化作余烬', msg || '30 秒 —— 咒力风暴燃尽了肉体。', '#ff8a8a', 200);
  onGojoDeath(false, true);
}
function kashiJ() {
  setCd('atk', gojo.cdMax.atk);
  const hx = gojo.x + gojo.facing * 36, hy = gojo.y - gojo.h / 2;
  slashes.push({ type: 'punch', x: hx, y: hy, dir: gojo.facing, t: 0, dur: 10, hitDone: {}, color: boltCol() });
  sfx.melee();
}
function kashiBlink() {
  const g = gojo;
  setCd('blink', g.cdMax.blink);
  blinkMove(210, g.amber > 0 ? 26 : 18, 80, boltCol(), '雷速');
  if (sukuna.hp > 0 && Math.abs(sukuna.x - g.x) < 90) skillDamage(20, 'kashi_blink');
  if(agitoTarget()&&Math.abs(agitoTarget().x-g.x)<90)skillAgito(20,'kashi_blink');
}
