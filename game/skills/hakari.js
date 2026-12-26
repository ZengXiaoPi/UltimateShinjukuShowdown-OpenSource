// ---------- 秤金次 ----------
const HAKARI_JACK_E_CD = 18;   // 大奖期间「突进拳」的冷却（0.3 秒）
function hakariQ() {
  setCd('q', gojo.cdMax.q);
  const py = gojo.y - gojo.h / 2;
  const n = gojo.jackpot > 0 ? 5 : 3;   // 大奖期间钢珠更多
  // 扇形散射：横向偏移与纵向散角都比早期版本收紧（弹道更集中，不容易漏）
  for (let i = 0; i < n; i++) {
    const off = i - (n - 1) / 2;
    projectiles.push({
      type: 'pachinko', x: gojo.x + gojo.facing * 36, y: py + off * 12,
      vx: gojo.facing * 13, vy: off * 1.2, r: 8, t: 0, life: 70, hitS: 0, hitM: 0
    });
  }
  burst(gojo.x + gojo.facing * 40, py, 12, '#dfe8ef', 6);      // 出手：银色火星
  fxRings.push({ x: gojo.x + gojo.facing * 40, y: py, t: 0, dur: 14, r0: 4, r1: 34, color: '#5aff9a', w: 3 });
  sfx.blue();
}
// 秤金次 E：突进拳 —— 与虎杖「冲拳」同一形式：向前冲刺四分之一个战场（约 240px），
// 命中 82 伤害并强力击飞，冲刺全程无敌；特效为绿色。大奖期间冷却极短（可连环追打）且威力提升
function hakariE() {
  const g = gojo, k = DASH_KIT.hakari;
  g.dash = k.frames; g.dashDir = g.facing; g.dashHitS = false; g.dashHitM = false;
  g.blinkInvuln = Math.max(g.blinkInvuln, k.frames + 6);
  g.vx = g.dashDir * k.step;
  burst(g.x - g.dashDir * 12, g.y - g.h / 2, 20, k.hot, 8);
  fxRings.push({ x: g.x - g.dashDir * 16, y: g.y - g.h / 2, t: 0, dur: 16, r0: 4, r1: 48, color: k.ring, w: 4 });
  if (gojo.jackpot > 0) {
    // 大奖期间突进拳的冷却压到极短（0.3 秒），不再是完全无冷却
    gojo.cds.e = Math.max(gojo.cds.e, HAKARI_JACK_E_CD);
    floater(gojo.x, gojo.y - gojo.h - 24, '无限咒力 · 连打', '#5aff9a', 15);
    announce('突进拳 · 连打', '—— 无限咒力，一拳接一拳。', k.ring, 60);
  } else {
    setCd('e', gojo.cdMax.e);
    announce('突进拳', '—— 一口气吃干净这段距离。', k.ring, 60);
  }
  doShake(5);
  sfx.melee();
}
function hakariF() {
  startCharge('f', curChar().skills.f.charge, '满贯 · 一掷千金', '全部身家 —— 押上去。', '#5aff9a');
}
// 一掷千金蓄力：三圈筹码绕着他反向旋转，随蓄力逐圈收紧，最后全部塌缩进身前一点
// （前 20 帧空转、每 2 帧撒一枚，寿命 12 帧 —— 同时最多约 70 个筹码粒子，手机也扛得住）
function hakariChargeFx() {
  const g = gojo;
  const prog = 1 - g.charging / Math.max(1, g.chargeMax);     // 0 → 1：收紧进度
  const px = g.x + g.facing * 46, py = g.y - g.h / 2;
  const rings = [
    { base: 168, n: 5, spin: 0.055, dir: 1,  col: '#ffe27a' },
    { base: 132, n: 4, spin: -0.082, dir: -1, col: '#5aff9a' },
    { base: 98,  n: 3, spin: 0.115, dir: 1,  col: '#fdfdf5' },
  ];
  if (frame % 2 === 0) {
    for (let ri = 0; ri < rings.length; ri++) {
      const R = rings[ri];
      const rad = Math.max(20, R.base * (1 - 0.66 * prog));   // 逐圈收紧
      for (let i = 0; i < R.n; i++) {
        const a0 = (i / R.n) * Math.PI * 2 + frame * R.spin * R.dir + ri * 0.7;
        const x = px + Math.cos(a0) * rad, y = py + Math.sin(a0) * rad * 0.76;
        const tan = a0 + (Math.PI / 2) * R.dir;
        const sp = 2.2 + ri * 0.9 + prog * 3.4;
        particles.push({
          x: x, y: y,
          vx: Math.cos(tan) * sp + (px - x) * 0.05, vy: Math.sin(tan) * sp + (py - y) * 0.05,
          t: 0, life: 12, color: R.col, size: 14 - ri * 2, shape: 'chip', spin: 0.3 * R.dir
        });
      }
    }
  }
  // 身前的收束光：越到后面越大越亮
  if (frame % 3 === 0) {
    fxRings.push({ x: px, y: py, t: 0, dur: 12, r0: 5, r1: 22 + 34 * prog, color: '#ffe27a', w: 2 });
  }
  // 筹码摩擦声：越到后面越密
  if (frame % (prog > 0.66 ? 7 : 13) === 0) sfx.chipClink();
}
function hakariFireF() {
  setCd('f', gojo.cdMax.f);
  const g = gojo;
  const py = g.y - g.h / 2;
  const jack = g.jackpot > 0;
  const px = g.x + g.facing * 40;
  // ① 塌缩：三圈筹码被一口气吸进掌心
  for (let i = 0; i < 30; i++) {
    const a = rnd() * Math.PI * 2, r = rand(34, 170);
    const sx = px + Math.cos(a) * r, sy = py + Math.sin(a) * r * 0.76;
    const d = Math.max(1, Math.hypot(px - sx, py - sy)), sp = d / 6;
    particles.push({
      x: sx, y: sy, vx: (px - sx) / d * sp, vy: (py - sy) / d * sp,
      t: 0, life: 7, color: ['#ffe27a', '#5aff9a', '#fdfdf5'][i % 3], size: 14, shape: 'chip', spin: 0.34
    });
  }
  for (let i = 0; i < 5; i++) later(i * 2, () => sfx.chipClink());
  // ② 甩出巨型筹码（视觉放大到原来的两倍，碰撞半径仍是 14 —— 平衡不变）
  const n = jack ? 2 : 1;              // 大奖期间甩出双倍的筹码
  const each = jack ? 120 : 240;       // 总伤害与原版一致
  for (let i = 0; i < n; i++) {
    const offY = n === 1 ? 0 : (i === 0 ? -15 : 15);
    projectiles.push({
      type: 'chip', x: px, y: py + offY,
      vx: g.facing * 27, vy: 0, r: 14, t: 0, life: 70,
      hitS: 0, hitM: 0, dmg: each, big: true,
      tint: i === 0 ? '#ffe27a' : '#5aff9a'
    });
  }
  if (jack) {
    // 大奖：两次追加打击改成从天上砸下的绿色霓虹柱
    later(14, () => { if (state === 'play' && sukuna.hp > 0 && !tbossGhost(sukuna)) { neonPillar(sukuna.x, 150); instantStrike(150, 60, 'hakari_f2', { tall: 100 }); } });
    later(28, () => { if (state === 'play' && sukuna.hp > 0 && !tbossGhost(sukuna)) { neonPillar(sukuna.x, 150); instantStrike(150, 60, 'hakari_f3', { tall: 100 }); } });
    floater(g.x, g.y - g.h - 26, '双倍 · 撒钱', '#5aff9a', 15);
  }
  doFlash(jack ? '#ffe27a' : '#5aff9a', jack ? .58 : .5);
  doShake(13); slowmo = 0.45;
  burst(px, py, 40, jack ? '#ffe27a' : '#5aff9a', 9, 55);
  fxRings.push({ x: px, y: py, t: 0, dur: 22, r0: 8, r1: 132, color: jack ? '#ffe27a' : '#5aff9a', w: 6 });
  sfx.purple();
}
// 大奖追加打击：一道从天上砸下来的绿色霓虹柱（纯视觉）
function neonPillar(x, fromY) {
  const w = 30, h = GROUND - fromY + 40;
  fxRings.push({ x: x, y: fromY + h * 0.5, t: 0, dur: 20, r0: 6, r1: 120, color: '#5aff9a', w: 4 });
  for (let i = 0; i < 30; i++) {
    particles.push({
      x: x + rand(-w, w), y: rand(fromY, GROUND),
      vx: rand(-2, 2), vy: rand(-3, 1), t: 0, life: rand(14, 30),
      color: rnd() < 0.5 ? '#5aff9a' : '#d6ffe6', size: rand(2, 5)
    });
  }
  // 柱体本身用叠加的窄矩形画出来
  pillars.push({ x: x, y: fromY, w: w, h: h, t: 0, dur: 18, color: '#5aff9a' });
}
function hakariR() {
  setCd('r', gojo.cdMax.r);
  // 若宿傩的「伏魔御厨子」正在展开，先用领域对撞掀翻它，再开盘
  if (sukuna.domainActive > 0) {
    clashDomain('「坐杀博徒」—— 连「伏魔御厨子」一起押上赌桌！', { seal: 120, recoil: 60 });
  }
  startSlot();
}

// ================= 坐杀博徒 · 老虎机 =================
// 开幕先是一段「赌场落成」的演出：墙壁自上而下压下来、地板自下而上升起来，
// 最后霓虹招牌与巨型老虎机一起砸落；演出期间整个世界的时间暂停。
// 落成之后玩家与宿傩被拉到场地两侧，只能等待三个转轮依次停下。
let slot = null;                          // { t, dur, final[], shown[], stopAt[], result, resolved }
let slotIntro = null;                     // 开领域演出：{ t, dur }，非空时全世界时间暂停
let slotPending = null;                   // 演出结束后才真正开盘，这里存预先定好的结果
let slotLast = null;                      // 摇奖结束后的定格画面（领域残留的十几帧里继续显示开奖结果）
// 摇号节奏整体 ×1.5：三个转轮依次停下的相对时机与中奖判定完全不变，只是把等待拉长，
// 让赌场的彩灯与震屏有足够的表演时间。
const SLOT_INTRO = 116;                   // 赌场落成演出时长（帧，约 1.9 秒）
const SLOT_DUR = 348;                     // 老虎机总时长（帧，原 232 × 1.5）
const SLOT_STOP = [147, 204, 261];        // 三个转轮依次定格的时刻（原 [98,136,174] × 1.5）
const SLOT_RESOLVE = 294;                 // 结算时刻（原 196 × 1.5）

// ---- 开奖的两档奖励 —— 数值集中在这里，改一处即可 ----
const JP_DUR = 360;              // 大奖持续 6 秒
const JP_DMG = 1.5;              // 大奖期间增伤 ×1.5（叠在「狂热」的残血增伤之上）
const JP_HEAL_TOTAL = 500;       // 大奖期间「自动反转术式」的回复总量（平摊到 JP_DUR 帧）
const JP_TAKEN = 0.4;            // 大奖期间受伤 ×0.4（六成减伤）
const SP_HEAL = 350;             // 小奖：立刻回复 350 点
const SP_WARD = 180;             // 小奖：无敌免控 3 秒

// ---- 大奖率的三个数字（故事 / 乱斗 / 训练场的显示与开奖必须共用这一份）----
// 中奖判定是拿一个 [0,1) 的随机数去切三段：r < 大奖率 → 大奖；再往后 30% → 小奖；剩下的空。
// 所以大奖率一旦超过 70%，小奖区间就被整个吃掉（旧版 95% 上限时「不中」根本不可能出现）。
// 口径分两套：
//   新宿决战 / 训练场：赌运叠满（10% 基础 + 50% 赌运）封顶 60%；
//                      触发被动「强运」的 +30% 可以突破上限，最高 10 + 50 + 30 = 90%。
//   乱斗：另一套口径，50% 封顶（强运也顶不上去）。
const JACK_BASE = 0.10;          // 基础一成
const JACK_LUCK_MAX = 0.50;      // 赌运自身最多 +50%
const JACK_BONUS_MAX = 0.30;     // 「强运」一次性 +30%
const JACK_CAP_STORY = 0.60;     // 新宿决战 / 训练场的常规上限
const JACK_CAP_LUCK = 0.90;      // 强运触发时突破到的上限（60 + 30）
const JACK_CAP_BRAWL = 0.50;     // 乱斗上限
const JACK_SMALL = 0.30;         // 小奖区间宽度（紧接在大奖区间之后）
function jackCap(g) {
  if (brawl()) return JACK_CAP_BRAWL;
  return (g && (g.jackBonus || 0) > 0) ? JACK_CAP_LUCK : JACK_CAP_STORY;
}
function jackRaw(g) { return JACK_BASE + (g.luck || 0) + (g.jackBonus || 0); }
function jackRate(g) {
  if (!g) return JACK_BASE;
  return Math.min(jackCap(g), jackRaw(g));
}
// 是否已经顶到上限（刚好等于上限也算 —— 这时再涨也不会变了，必须让玩家看见天花板在哪）
function jackCapped(g) { return g ? jackRaw(g) >= jackCap(g) - 1e-9 : false; }
// 显示用的后缀：「 · 封顶 60%」/「 · 封顶 90%」；没顶到就返回空串
function jackCapTxt(g) {
  return jackCapped(g) ? ' · 封顶 ' + Math.round(jackCap(g) * 100) + '%' : '';
}
// 赌运：每次命中 +1%（钢珠三颗全中即算三次），上限 50%，不随时间衰减。
// 故事 / 乱斗 / 训练场三条受击路径都要调这里 —— 训练场的木桩走的是「不掉血」的早退分支，
// 只写在宿傩那条分支里的话，训练场打一万下赌运也永远是 0。
function hakariAddLuck(n) {
  const g = gojo;
  if (!g || g.key !== 'hakari') return;
  g.luck = Math.min(JACK_LUCK_MAX, (g.luck || 0) + (n === undefined ? 0.01 : n));
}
// 摇奖中或演出中，玩家都无法进行任何操作
function slotActive() { return slot !== null || slotIntro !== null; }

// ================= 时间暂停 =================
// 开领域演出（赌场落成）与领域对抗（两个结界互锁）期间，世界上所有带倒计时的东西
// 全部停表：技能冷却、增益 / 减益、无敌帧、蓄力、AI、弹幕、延迟效果队列、领域计时……
function timeFrozen() { return slotIntro !== null || clashActive(); }

// 缓出曲线（落体收尾用）
function easeOut(p) { return 1 - Math.pow(1 - clamp(p, 0, 1), 3); }
// 落成演出的三层进度：墙壁自上而下 / 地板自下而上 / 招牌与老虎机最后落下
function casinoPhases() {
  if (!slotIntro) return { q: 1, pWall: 1, pFloor: 1, pMach: 1, wallDy: 0, floorDy: 0, machDy: 0 };
  const q = clamp(slotIntro.t / slotIntro.dur, 0, 1);
  const pWall = easeOut(q / 0.40), pFloor = easeOut((q - 0.14) / 0.44), pMach = easeOut((q - 0.46) / 0.54);
  return {
    q: q, pWall: pWall, pFloor: pFloor, pMach: pMach,
    wallDy: -(1 - pWall) * H,               // 墙面：从画面上方降下
    floorDy: (1 - pFloor) * (H - 392),      // 地板：从画面下方升起
    machDy: -(1 - pMach) * 640              // 招牌与老虎机：最后从上砸落
  };
}
function updateSlotIntro() {
  const prevQ = slotIntro.t / slotIntro.dur;
  slotIntro.t++;
  const q = slotIntro.t / slotIntro.dur;
  // 墙壁落定：扬起一圈尘灰
  if (prevQ < 0.40 && q >= 0.40) {
    doShake(11); doFlash('#cfe9dd', .10);
    burst(W / 2, 392, 30, '#9fb8ae', 7, 44);
  }
  // 地板落定：绿色的光池炸开
  if (prevQ < 0.58 && q >= 0.58) {
    doShake(13); doFlash('#5aff9a', .12);
    burst(W / 2, 466, 34, '#5aff9a', 7, 48);
  }
  if (slotIntro.t >= slotIntro.dur) { const c = slotIntro.cast; slotIntro = null; beginReels(c); }
}

function startSlot() {
  const g = gojo;
  // ---- 先按概率定结果，再生成与之相符的三个数字 ----
  const jp = jackRate(g);
  const sm = JACK_SMALL;                     // 小奖率：三成（紧接在大奖区间之后，到 1 截断）
  const r = rnd();
  const result = r < jp ? 'jack' : (r < Math.min(1, jp + sm) ? 'small' : 'none');
  let final;
  if (result === 'jack') {
    const d = Math.floor(rnd() * 10);
    final = [d, d, d];                                    // 三个一样
  } else if (result === 'small') {
    const d = Math.floor(rnd() * 10);
    let o; do { o = Math.floor(rnd() * 10); } while (o === d);
    const arr = [d, d, o];
    for (let i = arr.length - 1; i > 0; i--) {            // 洗牌，避免总在同一位
      const j = Math.floor(rnd() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    final = arr;                                          // 两个一样
  } else {
    final = [];
    while (final.length < 3) {
      const d = Math.floor(rnd() * 10);
      if (final.indexOf(d) < 0) final.push(d);            // 三个都不一样
    }
  }
  const oddsLabel = '大奖率 ' + Math.round(jp * 100) + '%' +
    (g.jackBonus > 0 ? '（强运 +' + Math.round(g.jackBonus * 100) + '%）' : '') + jackCapTxt(g);
  slotPending = { final: final, result: result, oddsLabel: oddsLabel };
  slotLast = null;
  slotIntro = { t: 0, dur: SLOT_INTRO };
  g.rolling = 1;
  // ---- 强制传送到场地两侧 ----
  g.x = 168; g.y = GROUND; g.vx = 0; g.vy = 0; g.jumps = 0;
  sukuna.x = W - 168; sukuna.y = GROUND; sukuna.vx = 0; sukuna.vy = 0;
  sukuna.attacking = 0; sukuna.telegraph = 0;
  // 开幕与摇奖共用 slotActive，出结果退场时立即恢复行动。
  if (!brawl() && sukuna.abyss) Abyss.lockDomain(sukuna);
  g.facing = 1; sukuna.facing = -1;
  domains.push({ type: 'pachinko', t: 0, dur: SLOT_DUR + 16, owner: g, cast: CAST || null });
  doShake(9);
  announce('领域展开 · 坐杀博徒', '赌场的结界正在合拢 —— 这一把，押上性命。', '#5aff9a', 210);
  sfx.domain();
}

// 赌场落成：招牌与老虎机砸进地面，转轮开始滚动
function beginReels(castArg, settled) {
  // 乱斗：老虎机必须记住是谁开的领域 —— 否则 g 会落到玩家身上，大奖 BUFF 发给玩家
  const cast = castArg || (slotIntro && slotIntro.cast) || (slot && slot.cast) || null;
  const body = () => {
    const g = gojo;
    if (!slotPending) return;
    slot = {
      t: 0, dur: SLOT_DUR,
      final: slotPending.final, oddsLabel: slotPending.oddsLabel,
      shown: [Math.floor(rnd() * 10), Math.floor(rnd() * 10), Math.floor(rnd() * 10)],
      stopAt: SLOT_STOP, result: slotPending.result, resolved: false, quake: 0
    };
    slot.cast = cast;                 // 后续 slotTick / slotResolve 都靠它还原阵营
    slotPending = null;
    if (!settled) {
      // 落成的一击：绿色霓虹炸开 + 重震 + 满屏绿闪
      doFlash('#5aff9a', .45); doShake(18);
      burst(W / 2, 232, 50, '#5aff9a', 9, 72);
      burst(W / 2, 392, 34, '#d6ffe6', 7, 50);
      sfx.blueHit();
    }
    announcements.length = 0;      // 清掉落成演出期间一直挂着的那条公告，避免和下面的叠在一起
    announce('开 始 抽 选', '三个转轮依次停下 —— 全同为大赢。', '#5aff9a', 150);
  };
  if (cast) withCast(cast, body); else body();
}

function slotTick() {
  const g = gojo, s = sukuna;
  if (!slot) return;
  slot.t++;
  // ---- 强制定身：双方都无法行动 ----
  g.vx = 0;
  if (s.hp > 0) {
    s.vx = 0;
  }
  if (mahoraga && mahoraga.alive) mahoraga.stun = Math.max(mahoraga.stun, 6);

  // ---- 摇号震屏：全程持续低频震动，三个转轮越往后越紧，定格瞬间给一次脉冲 ----
  // slot.quake 同时被赌场彩灯用来决定亮度 —— 震动与绿光同频闪烁，像赌场招牌的跑马灯
  const amp = 2.1 + Math.sin(slot.t * 0.36) * 0.85 + Math.sin(slot.t * 0.13) * 0.5 +
              Math.min(2.6, Math.max(0, slot.t - slot.stopAt[0]) * 0.022);
  doShake(amp);
  slot.quake = amp;
  // 空气中飘起的绿色光尘（彩灯外溢的碎光）
  if (frame % 3 === 0) {
    particles.push({
      x: W / 2 + rand(-190, 190), y: rand(392, 452),
      vx: rand(-0.5, 0.5), vy: rand(-1.5, -0.5), t: 0, life: rand(26, 46),
      color: rnd() < 0.5 ? '#5aff9a' : '#c8ffe0', size: rand(1.4, 3)
    });
  }

  // ---- 转轮滚动 / 依次定格 ----
  for (let i = 0; i < 3; i++) {
    if (slot.t < slot.stopAt[i]) {
      if (slot.t % 2 === 0) slot.shown[i] = Math.floor(rnd() * 10);
    } else if (slot.t === slot.stopAt[i]) {
      slot.shown[i] = slot.final[i];
      burst(W / 2 - 66 + i * 66, 232, 20, '#5aff9a', 6, 44);
      burst(W / 2 - 66 + i * 66, 232, 12, '#ffe27a', 5, 40);
      doShake(10 + i * 2);
      doFlash('#5aff9a', 0.07 + i * 0.03);
      sfx.blueHit();
    }
  }
  // ---- 结算 ----
  if (slot.t === SLOT_RESOLVE) slotResolve();
  if (slot.t >= slot.dur) {
    // 摇奖结束：留一份定格画面，领域残留的十几帧里继续显示开奖结果
    slotLast = { shown: slot.shown.slice(), result: slot.result, resolved: slot.resolved, cast: slot.cast, oddsLabel: slot.oddsLabel };
    slot = null;
    g.rolling = 0;
  }
}

// ---------- 开奖奖励：净化 / 无敌免控 ----------
// 小奖 · 净化：把挂在身上的负面状态一次抹掉（灼烧 / 术式封绝 / 流血 / 控制类……）
// 返回被清掉的条数，只用来决定提示文案要不要多写一行
function hakariPurge(g) {
  if (!g) return 0;
  let n = 0;
  // 漏瑚 · 灼烧（层数 / 剩余时间 / 跳伤计数 / 火柱锁定）
  if ((g.jogoBurnT || 0) > 0 || (g.jogoStacks || 0) > 0) n++;
  g.jogoBurnT = 0; g.jogoStacks = 0; g.jogoBurnAcc = 0; g.jogoVentLock = 0;
  // 乙骨 · 袈裟斩流血
  if ((g.bleed || 0) > 0 || (g.bleedT || 0) > 0) n++;
  g.bleed = 0; g.bleedT = 0; g.bleedTicks = 0;
  // 甚尔 · 术式封绝 / 乱斗 · 术式没收 / 反转术式封印
  if ((g.jutsuSealed || 0) > 0 || (g.skillSeal || 0) > 0) n++;
  g.jutsuSealed = 0; g.skillSeal = 0; g.rctBlock = 0;
  // 鹿紫云 · 电荷标记 / 日车 · 罪证与没收刑
  if ((g.chargeMark || 0) > 0 || (g.crime || 0) > 0) n++;
  g.chargeMark = 0; g.crime = 0; g.atkDown = 0; g.dismantleSealed = 0;
  // 控制类（束缚 / 定身 / 麻痹 / 眩晕 / 减速 / 黑闪失准 / 捌的擒拿）统一交给免控逻辑
  if (ryoClearControl(g)) n++;
  return n;
}
// 小奖的 3 秒「无敌免控」：窗口里挂什么就抹什么，离开时留一句提示
function hakariWardTick(g) {
  if (!g || !((g.jpWardT || 0) > 0)) return;
  g.jpWardT--;
  hakariPurge(g);
  if (g.jpWardT === 0 && g.hp > 0) floater(g.x, g.y - g.h - 26, '无敌免控结束', '#9ab8ff', 15);
}
function slotResolve() {
  const g = gojo;
  if (!slot || slot.resolved) return;
  slot.resolved = true;
  if (slot.result === 'jack') {
    g.jackpot = JP_DUR;
    doFlash('#5aff9a', .6); doShake(15);
    burst(g.x, g.y - g.h / 2, 60, '#5aff9a', 10, 80);
    announce('大 当 た り', '无限咒力 —— 增伤 1.5 倍 · 减伤六成 · 锁血不死 · 冷却减半，六秒全开！', '#5aff9a', 240);
    sfx.win();
  } else if (slot.result === 'small') {
    // 小奖：回 350 + 净化一切负面状态 + 3 秒无敌免控
    const before = g.hp;
    g.hp = Math.min(g.maxHp, g.hp + SP_HEAL);
    const healed = Math.max(0, Math.round(g.hp - before));
    g.jpWardT = SP_WARD;
    const purged = hakariPurge(g);
    floater(g.x, g.y - g.h - 20, healed > 0 ? '+' + healed : '生命已满', '#5aff9a', 20);
    if (purged > 0) floater(g.x, g.y - g.h - 46, '净化负面状态 ×' + purged, '#ffe27a', 15);
    floater(g.x, g.y - g.h - (purged > 0 ? 72 : 46), '无敌免控 ' + (SP_WARD / 60).toFixed(0) + ' 秒', '#dff0ff', 15);
    burst(g.x, g.y - g.h / 2, 34, '#5aff9a', 7, 50);
    fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 24, r0: 8, r1: 96, color: '#5aff9a', w: 4 });
    announce('小 当 た り', '回复 350 · 净化一切负面状态 · 无敌免控 3 秒。', '#5aff9a', 190);
    sfx.heal();
  } else {
    announce('残 念 …', '三个数字各不相同 —— 什么都没中。', '#9ab8ff', 190);
  }
  // 赌运的处理：开出了彩（大奖／小奖）就收手，概率清零重新叠；
  // 没中则赌运原样保留，继续抬高下一把的中奖率
  // 「强运」的一次性 +30% 无论中不中都只吃一把，开完即消耗
  if (g.jackBonus > 0) {
    floater(g.x, g.y - g.h - 68, '强运加成已使用', '#c8b8ff', 14);
    g.jackBonus = 0;
  }
  if (slot.result === 'none') {
    if (g.luck > 0) floater(g.x, g.y - g.h - 44, '赌运保留 +' + Math.round(g.luck * 100) + '%', '#ffe27a', 14);
  } else if (g.luck > 0) {
    floater(g.x, g.y - g.h - 44, '赌运重置', '#9ab8ff', 14);
    g.luck = 0;
  }
}

function hakariJ() {
  setCd('atk', gojo.cdMax.atk);
  const hx = gojo.x + gojo.facing * 34, hy = gojo.y - gojo.h / 2;
  slashes.push({ type: 'punch', x: hx, y: hy, dir: gojo.facing, t: 0, dur: 10, hitDone: {}, color: '#5aff9a' });
  sfx.melee();
}
function hakariBlink() {
  if (rnd() < 0.3) {
    gojo.cds.blink = 0;
    floater(gojo.x, gojo.y - gojo.h - 22, '强运 · 无冷却', '#5aff9a', 14);
  } else setCd('blink', gojo.cdMax.blink);
  blinkMove(190, 20, 85, '#5aff9a', '赌徒步法');
}
