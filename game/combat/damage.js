// ---------- 伤害 ----------
let pending = [];                       // 延迟效果队列 {t, fn}
// cast 记录这段延迟效果属于哪个阵营（故事模式恒为 null），执行时再还原上下文
function later(frames, fn) { pending.push({ t: frames, fn, cast: CAST }); }

// 技能类型标签：'yuji_q' → 虎杖悠仁「穿血」（用于魔虚罗适应提示）
// 有些伤害类型不对应某个技能槽（例如一掷千金撒出的钢珠），单独给个名字
const EXTRA_TYPE_LABEL = {
  blue:           '苍',
  red:            '赫',
  purple:         '茈',
  naoya_echo:     '掠影',
  yuji_f2:        '解 · 追加斩击',
  yuji_domain:    '领域 · 黑闪',
  hakari_f2:      '一掷千金 · 第一发霓虹柱',
  hakari_f3:      '一掷千金 · 第二发霓虹柱',
  kashi_beam:     '幻兽琥珀 · 冲击波',
  mahito_domain:  '自闭圆顿裹',
  ryomen_domain:  '伏魔御厨子',
  todo_q: '不义游戏',
  uraume_q: '霜凪',
  uraume_e: '冰锥',
  uraume_f: '直瀑',
  uraume_r: '霜天',
  uraume_atk: '近身掌击',
  ryomen_burn:    '灶 · 灼烧',
  ryomen_bleed:   '流血',
  ryomen_space:   '空间斩',
  ryomen_world:   '空间斩',
  toji_chain:     '万里锁',
  toji_soul_slash:'释魂刀',
  toji_rush:      '突进',
  toji_ambush:    '偷袭',
  toji_spear:     '天逆鉾',
  toji_knife:     '咒具投掷',
  hakari_ball:    '一掷千金 · 钢珠',
  yuta_bleed:     '袈裟斩 · 流血',
  yuta_kotodama:  '咒言',
  yuta_usorodan:  '宇守罗弹',
  yuta_jaki:      '雅各布天梯',
  yuta_rika:      '纯爱大炮',
  jogo_burn:      '火山咒灵 · 灼烧',
  jogo_e:         '熔岩喷口',
  jogo_f_fire:    '极之番·陨 · 火海',
  jogo_f_explode: '极之番·陨 · 引爆',
  jogo_domain:    '盖棺铁围山 · 岩浆',
};
function typeLabel(t) {
  if (!t) return '';
  if (t === 'choso_beam') return CHARS.choso.skills.q.name;
  if (t === 'choso_nova') return CHARS.choso.skills.f.name;
  if (Object.prototype.hasOwnProperty.call(EXTRA_TYPE_LABEL, t)) return EXTRA_TYPE_LABEL[t];
  if (/[\u3400-\u9fff]/.test(t)) return t;
  const i = t.indexOf('_');
  if (i < 0) return '该攻击';
  const prefix = t.slice(0, i), slot = t.slice(i + 1);
  const key = prefix === 'higu' ? 'higuruma' : prefix === 'kashi' ? 'kashimo' : prefix;
  const c = Object.prototype.hasOwnProperty.call(CHARS, key) ? CHARS[key] : null;
  if (!c) return '该攻击';
  if (!Object.prototype.hasOwnProperty.call(c.skills, slot)) return '该攻击';
  return c.skills[slot].name;
}

// 五条悟全技能伤害 +20%（同时作用于技能链路与苍/赫/茈的直连伤害）
const GOJO_DMG_MULT = 1.2;
// 罪证：日车宽见以 Q / E 命中宿傩叠加，上限 50 层。
// 每 1 层罪证使日车造成的伤害 +1%（见 playerDmgMult）；在「诛伏赐死」开庭宣判时按最高档结算并清空。
const CRIME_MAX = 50;
// 乱斗模式的罪证量刑（与故事模式不同）：
// 乱斗在 30 层而不是 50 层判死刑。
const BRAWL_CRIME_MAX = 30;
const BRAWL_EXEC_SWORD_DUR = 600;   // 乱斗：处刑人之剑解放 10 秒
const BRAWL_EXEC_DMG = 300;         // 乱斗：处刑人之剑冲刺伤害
function addCrime(n, showFloater, fromF) {
  if (brawl()) {
    // 乱斗：罪证永远叠在「出招日车的对手」身上（故事模式的 addCrime 只认宿傩）
    const src = fromF || (CAST && CAST.caster) || A;
    const tgt = (src === A) ? B : A;
    if (!tgt || tgt.hp <= 0) return;
    tgt.crime = clamp((tgt.crime || 0) + n, 0, BRAWL_CRIME_MAX);
    if (showFloater !== false) floater(tgt.x + rand(-16, 16), tgt.y - tgt.h - 34 - rand(0, 8), '罪证 +' + n, '#ffd76a', 15);
    return;
  }
  if (!sukuna || sukuna.hp <= 0) return;
  sukuna.crime = clamp(sukuna.crime + n, 0, CRIME_MAX);
  if (showFloater !== false) floater(sukuna.x + rand(-16, 16), sukuna.y - sukuna.h - 34 - rand(0, 8), '罪证 +' + n, '#ffd76a', 15);
}

// ================= 鹿紫云一 · 电荷标记 =================
// 被动「电荷标记」：任何攻击命中都给目标叠 1 层电荷，上限 10 层，不会自行衰减。
// 攒满 10 层方可解封 F「回授电击」。表现形式参考日车宽见的罪证条（血条下方的细条 + 逐层刻度）。
const CHARGE_MAX = 10;
const CHARGE_COL = '#8ff0e0';          // 电荷 / 雷电：青蓝（常态）
const CHARGE_COL_FULL = '#d8fff6';     // 满层高亮
// 术式解放（咒力风暴）之后 —— 所有雷电特效一律转为紫色雷电
const AMBER_BOLT = '#c8a0ff';
const AMBER_BOLT_FULL = '#f2e6ff';
function inAmberStorm() { return !!(gojo && gojo.key === 'kashimo' && gojo.amber > 0); }
function boltCol() { return inAmberStorm() ? AMBER_BOLT : CHARGE_COL; }        // 雷电主体
function boltCore() { return inAmberStorm() ? AMBER_BOLT_FULL : CHARGE_COL_FULL; } // 电芯（最亮处）
function addCharge(target, n, showFloater) {
  if (!target || target.hp <= 0) return 0;
  const before = target.chargeMark || 0;
  target.chargeMark = clamp(before + n, 0, CHARGE_MAX);
  const gained = target.chargeMark - before;
  if (gained > 0 && showFloater !== false) {
    floater(target.x + rand(-16, 16), target.y - target.h - 34 - rand(0, 8), '电荷 +' + gained, boltCol(), 14);
  }
  return gained;
}
// F「回授电击」是否解封：宿傩或魔虚罗任意一方攒满 10 层即可发动
function kashiFReady(f) {
  // 电荷打满的是「对手」：剧情里恒为宿傩 / 魔虚罗，乱斗里按传入的自己去找对面 ——
  // 否则 2P 的鹿紫云读的永远是别人身上的电荷。
  const foe = f ? (foeOfF(f) || sukuna) : sukuna;
  const maho = f ? null : mahoraga;
  if (!foe || foe.hp <= 0) return false;
  if ((foe.chargeMark || 0) >= CHARGE_MAX) return true;
  if (maho && maho.alive && (maho.chargeMark || 0) >= CHARGE_MAX) return true;
  if (agitoTarget() && agitoTarget().chargeMark>=CHARGE_MAX) return true;
  return false;
}
// 幻兽琥珀 · 咒力风暴（第一形态）30 秒倒计时
const AMBER_DUR = 1800;                // 30 秒
const BRAWL_AMBER_HEAL_FRAME = 6;      // 每秒回复 10 点
const AMBER_HEAL_FRAME = 3;            // 每 0.05s（3 帧）
const AMBER_HEAL_AMT = 1;              // 回复 1 点 —— 合计 20 点 / 秒
// 幻兽琥珀 · 冲击波（第二形态）
const BEAM_DUR = 300;                  // 持续 5 秒
const BEAM_TICK = 6;                   // 每 0.1s 一次伤害
const AMBER_BEAM_TOTAL_DMG = 750;
const BEAM_DMG = AMBER_BEAM_TOTAL_DMG / (BEAM_DUR / BEAM_TICK);
const BEAM_HALF = 62;                  // 超大口径：半径
// 冲击波对敌的「持续压制」——不是只在伤害那几帧推一下，而是每一帧都在顶
const BEAM_PUSH_SPD = 2.5;             // 横向推速（直接赋给 vx，做稳定滑行而不是速度累加）
const BEAM_PUSH_MAHO = 2.7;            // 魔虚罗更重，推得更用力
const BEAM_LIFT_CHANCE = 0.13;         // 每帧被掀起一点的概率
const BEAM_LIFT_VY = -1.2;             // 掀起时的上抛速度
// ================= 光束登记表 =================
// 幻兽琥珀冲击波 / 纯爱大炮都是「横贯全屏」的持续光束。
// 原来各用一个全局对象（amberBeam / purityBeam）保存 —— 双方同时释放时，后放的那道
// 会把先放的直接覆盖掉（镜面局必然出问题，也就无法做「对波」）。
// 这里改成登记表：谁都可以有自己的一道，渲染与结算各自独立。
// 每项：{ kind:'amber'|'purity', owner, cast, t, dur, x0, x1, y, dir, cut, shot, clashing, done }
let BEAMS = [];
// 某人的某类光束（没有则 null）
function beamOf(f, kind) {
  if (!f) return null;
  for (const b of BEAMS) if (b.owner === f && b.kind === kind && !b.done) return b;
  return null;
}
// 该战士是否正在对波（渲染 / 状态标签用）
function beamClashing(f) { return !!(BEAM_CLASH && (BEAM_CLASH.a.owner === f || BEAM_CLASH.c.owner === f)); }

// 对波：两道相向的光束在中点顶住（每帧重算，写在 BEAMS 定义旁边便于对照）
// · 都截断到中点：渲染成两道锥形在中间撞成一团
// · 双方都不结算伤害与压制 —— 直到其中一道先结束，另一道立刻恢复全长、照常命中
// · 与角色无关：鹿紫云×鹿紫云、乙骨×乙骨、鹿紫云×乙骨 都能对
const BEAM_CLASH_Y = 110;          // 两道炮口高度差超过这个值就擦不到一起
let BEAM_CLASH = null;             // { a, c, x, y }
let _clashWas = false;             // 上一帧是否在对波（用来只播一次开场演出）
function beamClashTick() {
  BEAM_CLASH = null;
  for (const b of BEAMS) { b.clashing = false; b.cut = 0; }
  for (let i = 0; i < BEAMS.length; i++) {
    for (let j = i + 1; j < BEAMS.length; j++) {
      const a = BEAMS[i], c = BEAMS[j];
      if (a.done || c.done) continue;
      if (!a.owner || !c.owner || a.owner === c.owner) continue;
      if (a.dir === c.dir) continue;                 // 同向：各打各的，不相撞
      if (Math.abs(a.y - c.y) > BEAM_CLASH_Y) continue;
      const mid = (a.x0 + c.x0) / 2;                 // 两门炮的中点 = 相撞点
      const cutA = Math.abs(mid - a.x0), cutC = Math.abs(mid - c.x0);
      if (cutA <= 8 || cutC <= 8) continue;
      a.clashing = c.clashing = true;
      a.cut = cutA; c.cut = cutC;
      BEAM_CLASH = { a: a, c: c, x: mid, y: (a.y + c.y) / 2 };
      beamClashFx();
      break;
    }
    if (BEAM_CLASH) break;
  }
  // 刚撞上的一瞬间：慢镜 + 公告（只播一次）
  if (!_clashWas && BEAM_CLASH) {
    doFlash('#ffffff', .55); slowmo = 0.35; doShake(12);
    announce('对　波', '两股力量顶在中央 —— 谁先熄火，谁就被贯穿。', '#c8b0ff', 150);
    sfx.purple();
  }
  _clashWas = !!BEAM_CLASH;
}
// 撞击点的火花与震动
function beamClashFx() {
  const c = BEAM_CLASH;
  if (!c) return;
  const sc = clamp(Math.abs(c.a.x0 - c.c.x0) / 460, 0.42, 1.1);   // 贴脸时收小，别糊住人
  for (let i = 0; i < 6; i++) {
    particles.push({
      x: c.x + rand(-18, 18) * sc, y: c.y + rand(-30, 30) * sc,
      vx: rand(-7.5, 7.5) * sc, vy: rand(-6.5, 3) * sc,
      t: 0, life: rand(8, 22),
      color: rnd() < 0.45 ? '#ffffff' : (rnd() < 0.5 ? '#c07aff' : '#a8e0ff'),
      size: rand(1.5, 4.5),
    });
  }
  if (frame % 9 === 0) {
    fxRings.push({ x: c.x, y: c.y, t: 0, dur: 16, r0: 10, r1: rand(64, 104) * sc, color: '#ffffff', w: 4 });
    fxRings.push({ x: c.x, y: c.y, t: 0, dur: 22, r0: 6, r1: rand(44, 78) * sc, color: '#c07aff', w: 3 });
  }
  doShake(3.2 + rnd() * 2.4);
}
let kashiTrails = [];                  // E「穿雷」残留的电流
let kashiGhosts = [];                  // E「穿雷」残影（独立计时，快速淡掉）
let kashiLinks = [];                   // F「回授电击」释放段：抽回十层电荷 → 掌心凝球 → 反手轰出
let kashiBlasts = [];                  // F「回授电击」第二段：全身过载爆闪

// 玩家当前伤害倍率（由各角色状态汇总）
function playerDmgMult() {
  const g = gojo;
  let m = 1;
  if (g.key === 'gojo') m *= GOJO_DMG_MULT;        // 五条悟：全技能伤害 +20%
  if (g.key === 'higuruma') m *= 1 + 0.01 * Math.min(CRIME_MAX, (sukuna.key==='agito'?B:sukuna).crime||0);   // 正义：每层罪证 +1% 伤害
  if (brawl() && g.atkDown > 0) m *= 0.5;          // 乱斗：「没收咒具」刑 —— 攻击力 -50%
  if (g.key === 'kashimo' && g.amber > 0) m *= 1.25;
  if (g.key === 'hakari') {
    if (g.hp < g.maxHp * 0.25) m *= 1.35;
    else if (g.hp < g.maxHp * 0.5) m *= 1.20;
    if (g.jackpot > 0) m *= JP_DMG;
  }
  return m;
}

// ---------- 虎杖悠仁：「被黑色火花眷顾之人」 ----------
// 任何攻击都有概率触发黑闪：伤害翻倍 + 黑色闪电。黑闪本身没有任何内置 CD，每段独立判定
// 每触发一次概率 +1%，概率会显示在血条下方
// 回复 120 点体力（固定值）：回复有 1 秒内置 CD（1 秒内最多回复一次）
// 领域展开期间不再「必定黑闪」：概率完全由领域的音游判定决定（每打出一个完美 +2%，
// 见 yrResolve）。领域内也不回血 —— 这 6 秒里双方都被钉住，本来也打不出东西。
function yujiBFRoll() {
  const g = gojo;
  if (rnd() < g.bfChance) {
    g.bfChance = Math.min(1, g.bfChance + 0.01);   // 命中即成长
    return true;
  }
  return false;
}
/* 黑闪这一次能打多痛：基础 ×2，概率越高越狠，满概率 ×3。
   概率本身不再额外给「攻击力」—— 那会让同一个属性被算两次（1+p 再乘 1+p = 平方级），
   满概率时变成 ×4，直接超模。改成只放大黑闪这一下，普通命中完全不受影响。
   ★ 必须在 yujiBFRoll() 之前取：那一下自己会把概率 +1%，先取才不会被自己这一次自肥。
   ★ 一定要传实体：领域里施术者可能是 B（AI 虎杖），这时 gojo 是 A，读不到正确的概率。 */
function yujiBFMulFor(f) { return 2 + ((f && f.bfChance) || 0); }
function yujiBFMul() { return yujiBFMulFor(gojo); }
function yujiBFProc(x, y) {
  const g = gojo;
  if (g.field <= 0 && g.bfCd <= 0 && g.hp > 0 && g.hp < g.maxHp) {
    g.bfCd = 60;                            // 回复的 1 秒内置冷却（只限制回复，不限制黑闪）
    const heal = Math.min(120, g.maxHp - g.hp);
    g.bfRecoveredHp = Math.min(g.hp, g.bfRecoveredHp || 0) + heal;
    g.hp += heal;
    floater(g.x, g.y - g.h - 38, '+' + heal, '#8affa0', 18);
  }
  yujiBFFx(x, y);
}
// 黑色闪电：从命中点炸开的一束黑电（黑色主干 + 冷白电芯 + 猩红边光）
function makeBolt(x, y, ang, len, segs, jitter) {
  const pts = [[x, y]];
  for (let i = 1; i <= segs; i++) {
    const k = i / segs;
    pts.push([
      x + Math.cos(ang) * len * k + rand(-jitter, jitter),
      y + Math.sin(ang) * len * k + rand(-jitter, jitter)
    ]);
  }
  return pts;
}
// 一束黑电：向上为主的扇形放电 + 随机分叉 + 两根向下的补电
function makeBoltSet(x, y) {
  const bolts = [];
  const N = 8;
  for (let b = 0; b < N; b++) {
    const ang = -Math.PI * 0.92 + (b / (N - 1)) * Math.PI * 1.84 + rand(-0.12, 0.12);
    const path = makeBolt(x, y, ang, rand(95, 200), 6, 13);
    bolts.push(path);
    if (rnd() < 0.75) {
      const mid = path[3];
      bolts.push(makeBolt(mid[0], mid[1], ang + rand(-0.95, 0.95), rand(30, 78), 4, 9));
    }
  }
  for (let b = 0; b < 2; b++) {
    bolts.push(makeBolt(x, y, Math.PI * (0.6 + b * 0.8) + rand(-0.2, 0.2), rand(60, 120), 5, 11));
  }
  return bolts;
}
function yujiBFFx(x, y, showMultiplier = true) {
  bfBurst = { x: x, y: y, t: 0, dur: 26, bolts: makeBoltSet(x, y) };
  doShake(13); doFlash('#1a0016', .32); slowmo = 0.34;
  // 电火花：黑电碎屑 + 冷白电芯 + 猩红余烬
  for (let i = 0; i < 44; i++) {
    const a = rnd() * Math.PI * 2, spd = rand(3, 15);
    const pick = rnd();
    const col = pick < 0.55 ? '#08000c' : pick < 0.85 ? '#e6dcff' : '#ff2a4a';
    particles.push({
      x: x + rand(-8, 8), y: y + rand(-8, 8),
      vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 1,
      t: 0, life: rand(12, 32), color: col, size: rand(2, 5)
    });
  }
  for (let i = 0; i < 12; i++) {             // 沿电弧游走的短促电痕
    particles.push({
      x: x + rand(-26, 26), y: y + rand(-30, 18),
      vx: rand(-1.5, 1.5), vy: rand(-2.4, 0.6),
      t: 0, life: rand(8, 16), color: rnd() < 0.5 ? '#0a0006' : '#f0e8ff', size: rand(4, 8)
    });
  }
  fxRings.push({ x: x, y: y, t: 0, dur: 24, r0: 6, r1: 152, color: '#ff2a4a', w: 4 });
  fxRings.push({ x: x, y: y, t: 0, dur: 20, r0: 2, r1: 96, color: '#0a0004', w: 10 });
  floater(x, y - 48, '黑 閃', '#ff2a4a', 30);
  if (showMultiplier) floater(x + rand(-22, 22), y - 18, '× 2', '#ffffff', 20);
  sfx.blackFlash();
}

// 玩家技能命中宿傩的统一入口（叠加角色倍率与专属计数）
function skillDamage(base, type, opts) {
  opts = opts || {};
  if(duelFilm&&duelFilm.id==='yuji'&&sukuna===B)return 0;
  // 隐身的暴君不在场上：这一整次命中作废 —— 不滚黑闪、不叠电荷、不扣血、不弹数字。
  // （挡在 yujiBFRoll 之前，否则「黑閃」两个字会凭空炸在一团空气上）
  if (!(brawl() && type === 'ryomen_space') && tbossGhost(sukuna)) return 0;
  let dmg = base * playerDmgMult() * (opts.mult || 1);
  if (sukuna.bleed > 0 && /_atk$/.test(type || '')) dmg *= 1.2;   // 出血：普攻加成
  let bf = false, bfPow = 2;
  if (gojo.key === 'yuji' && !opts.noBF) { bfPow = yujiBFMul(); bf = yujiBFRoll(); }
  if (bf) dmg *= bfPow;                       // 黑闪：基础 ×2，概率越高越痛（最高 ×3）
  dmg = Math.round(dmg);
  let extra = 0;
  // 鹿紫云被动「电荷标记」：任何攻击命中都给宿傩叠 1 层电荷
  if (gojo.key === 'kashimo') addCharge(sukuna, 1);
  if (bf) yujiBFProc(sukuna.x, sukuna.y - sukuna.h / 2);
  if(dmg>0&&(bf&&bfPow>=3||opts.perfectBlackFlash)&&tryEightFlashes())return 0;
  const dealt = damageSukuna(dmg, type, extra, false, opts);
  // 真人 · 被动：打出去的伤害可以补回自己的虚血
  if (gojo.key === 'mahito' && dealt > 0) mahitoHealVoid(dealt);
  return dealt;
}
function skillDamageMaho(base, type, opts) {
  opts = opts || {};
  let dmg = base * playerDmgMult() * (opts.mult || 1);
  let bf = false, bfPow = 2;
  if (gojo.key === 'yuji' && !opts.noBF) { bfPow = yujiBFMul(); bf = yujiBFRoll(); }
  if (bf) dmg *= bfPow;
  dmg = Math.round(dmg);
  // 鹿紫云被动「电荷标记」：命中魔虚罗同样叠 1 层电荷
  if (gojo.key === 'kashimo') addCharge(mahoraga, 1);
  if (bf && mahoraga) yujiBFProc(mahoraga.x, mahoraga.y - mahoraga.h / 2);
  return damageMahoraga(dmg, type, opts.noAdapt, opts.instant);
}

// ---- 各角色线型弹道数据（伤害 / 技能类型） ----
const SIMPLE_PROJ = {
  uraumeSpike: { dmg: 50, type: 'uraume_e', pierce: true },
  blood:     { dmg: 80,  type: 'yuji_e', pierce: true },
  chain:     { dmg: 55,  type: 'toji_q' },
  tojiVolley:{ dmg: 235, type: 'toji_f', pierce: true, noAdapt: true },
  // 鹿紫云 Q「雷枪」：细长雷枪，自动追踪、贯穿
  thunderSpear:{ dmg: 50, type: 'kashi_q', pierce: true },
  bolt:      { dmg: 30,  type: 'kashi_q', pierce: true },
  pachinko:  { dmg: 20,  type: 'hakari_q' },
  chip:      { dmg: 240, type: 'hakari_f', pierce: true },
      // 漏瑚 Q「火烁虫」：飞得慢，尾后只散一点点暗红火星（别糊成一条红拖把）
  jogoBug:   { dmg: 30,  type: 'jogo_q' },
  // 乙骨「宇守罗弹」：F 射出的巨大水光弹 —— 贯穿敌人，命中一次即强击飞
  yutaUsorodan: { dmg: 200, type: 'yuta_usorodan', pierce: true },
  photon:    { dmg: 250, type: 'kashi_f', pierce: true },
  // 两面宿傩：「解」的远程斩击 /「灶·开」的火焰箭（贯穿全场）
  ryoDismantle: { dmg: 60, type: 'ryomen_q' },
  fugaArrow: { dmg: 320, type: 'ryomen_f', pierce: true },
  // 真人：E 的巨大紫色肉块（穿透，命中后附加减速 / 攻击下降）
  mahitoMass:  { dmg: 120, type: 'mahito_e', pierce: true },
};
function projOpts(p) {
  const o = { projectile: p };
  if (p.mult) o.mult = (o.mult || 1) * p.mult;
  return o;
}
// 钢珠被碰到后的小爆点
function ballPoof(x, y, col) {
  for (let k = 0; k < 5; k++) {
    particles.push({
      x: x, y: y, vx: rand(-2.6, 2.6), vy: rand(-3.2, -0.4), t: 0, life: rand(10, 20),
      color: k % 2 ? col : '#ffffff', size: rand(2, 4)
    });
  }
}
function projOnHit(p) {
  if (p.type === 'blood') {
    // 血液飞溅：命中瞬间炸开一片暗红血沫
    for (let i = 0; i < 26; i++) {
      const a = rnd() * Math.PI * 2, spd = rand(1.5, 9);
      particles.push({
        x: sukuna.x + rand(-8, 8), y: sukuna.y - sukuna.h / 2 + rand(-18, 18),
        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 2,
        t: 0, life: rand(18, 42), color: rnd() < 0.5 ? '#8a0018' : '#c41030', size: rand(2, 6)
      });
    }
    doShake(6);
  } else if (p.type === 'judge') {
    addCrime(1);
  } else if (p.type === 'tojiVolley') {
    // 咒具全装：贯穿 —— 强制打断反转术式
    sukuna.vx += Math.sign(p.vx) * 14; sukuna.vy = -6;
    if(sukuna.key!=='agito')breakRCT();
    if (brawl()) {
      // 乱斗：封绝只在真正命中时生效 —— 以前是开炮那一瞬无条件封，打空气也封 2 秒
      sukuna.jutsuSealed = Math.max(sukuna.jutsuSealed || 0, 120);
      floater(sukuna.x, sukuna.y - sukuna.h - 34, '术式封绝 2s', '#e8e8e8', 15);
    }
  } else if (p.type === 'yutaUsorodan') {
    // 乙骨「宇守罗弹」：玻璃光弹贯穿，命中把目标狠狠掀飞（命中后光弹继续向前）
    const wd = Math.sign(p.vx) || 1;
    const wr = (p.r || YUTA_ORB_R) / YUTA_ORB_R;               // 冲击环随光弹大小同步放大
    const wc = '#eef3fb';
    // 击飞：横向甩出去 + 抬起来（命中后弹体继续向前，贯穿）
    sukuna.vx += wd * 24;
    sukuna.vy = Math.min(sukuna.vy, -11);
    sukuna.attacking = 0; sukuna.telegraph = 0;
    if(sukuna.key==='agito')sukuna.stun=Math.max(sukuna.stun,40);
    else sukuna.aiTimer = Math.max(sukuna.aiTimer, 40);
    fxRings.push({ x: p.x, y: p.y, t: 0, dur: 22, r0: 8, r1: 150 * wr, color: '#ffffff', w: 4 });
    fxRings.push({ x: p.x, y: p.y, t: 0, dur: 15, r0: 4, r1: 96 * wr, color: '#c8d2e4', w: 2 });
    floater(sukuna.x, sukuna.y - sukuna.h - 30, '宇守罗弹 · 击飞', wc, 18);
    doShake(12);
    // 玻璃碎裂：一圈向下掉的碎屑
    for (let i = 0; i < 18; i++) {
      const a2 = rnd() * Math.PI * 2, sp2 = rand(2, 8);
      particles.push({
        x: p.x + Math.cos(a2) * 10, y: p.y + Math.sin(a2) * 10,
        vx: Math.cos(a2) * sp2, vy: Math.sin(a2) * sp2 - 1.5, t: 0, life: rand(14, 30),
        color: rnd() < 0.5 ? '#e6ecf6' : '#ffffff', size: rand(1.6, 3.4)
      });
    }
  } else if (p.type === 'pachinko') {
    // 小钢珠命中：银色火星四溅 + 一圈小冲击环（与钢珠雨的命中手感统一）
    for (let i = 0; i < 12; i++) {
      const a = rnd() * Math.PI * 2, spd = rand(1.5, 6.5);
      particles.push({
        x: p.x, y: p.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 1.2,
        t: 0, life: rand(10, 22), color: rnd() < 0.5 ? '#dfe8ef' : '#ffffff', size: rand(2, 3)
      });
    }
    fxRings.push({ x: p.x, y: p.y, t: 0, dur: 14, r0: 3, r1: 26, color: '#dfe8ef', w: 3 });
    sfx.ballTap();
  } else if (p.type === 'chip') {
    // 一掷千金命中：巨型筹码炸裂成扇形筹码 + 钞票碎屑 + 从天上砸下的钢珠雨
    const dir = Math.sign(p.vx) || 1;
    const hx = p.x, hy = p.y;
    for (let i = 0; i < 34; i++) {                     // 扇形散开的筹码
      const a = rand(-1.05, 1.05), sp = rand(3, 13);
      particles.push({
        x: hx + rand(-10, 10), y: hy + rand(-12, 12),
        vx: dir * Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.2,
        t: 0, life: rand(20, 42), color: ['#ffe27a', '#5aff9a', '#fdfdf5'][i % 3],
        size: 13, shape: 'chip', spin: rand(-0.36, 0.36)
      });
    }
    for (let i = 0; i < 22; i++) {                     // 钞票碎屑
      particles.push({
        x: hx + rand(-18, 18), y: hy + rand(-20, 20),
        vx: dir * rand(1, 6) + rand(-2, 2), vy: rand(-3.4, 0.6),
        t: 0, life: rand(24, 48), color: rnd() < 0.5 ? '#dfffe8' : '#bfe8cd', size: rand(4, 8)
      });
    }
    // 钢珠雨：从上方砸落，弹两三下后滚停 —— 每颗 10 点伤害，落地后停留 3 秒仍可伤人
    const liveBalls = particles.reduce((n2, q) => n2 + (q.shape === 'ball' ? 1 : 0), 0);
    const rain = Math.max(0, Math.min(30, 70 - liveBalls));   // 同时存在的钢珠上限 70 颗
    for (let i = 0; i < rain; i++) {
      particles.push({
        x: hx + rand(-210, 90), y: rand(-190, -10),
        vx: rand(-0.7, 0.7), vy: rand(4, 7.6),
        t: 0, life: rand(105, 140), color: '#dfe8ef', size: rand(5, 8),
        shape: 'ball', bounce: true, g: 0.42,
        dmg: 10, hitS: false, hitM: false            // 每颗钢珠对每个目标只结算一次
      });
    }
    for (let i = 0; i < 6; i++) later(i * 3, () => sfx.ballTap());
    fxRings.push({ x: hx, y: hy, t: 0, dur: 24, r0: 6, r1: 116, color: p.tint || '#ffe27a', w: 6 });
    fxRings.push({ x: hx, y: hy, t: 0, dur: 18, r0: 4, r1: 74, color: '#ffffff', w: 4 });
    doShake(11);
    floater(hx, hy - 44, '全 押', '#ffe27a', 20);
    sfx.chipBurst();
    return;
  }
  sfx.blueHit();
}

// 无量空处：每秒对全场敌人造成 60 点持续伤害（无视停滞增伤，数值固定）
function voidDomainTick() {
  const DOT = 20;      // 每跳 20 点（总数由调用处的上限控制，与旧版一致）
  if (sukuna && sukuna.hp > 0 && !gtInSimpleDomain(sukuna.x, sukuna.y - sukuna.h / 2)) {
    // 处在裂口女的简易领域里：无量空处的必中伤害打不进来
    // 否则一次领域就是「6 秒不能动 + 白送 480 点」，在 1050 血的乱斗里等于必杀。
    // 情报碎片剥蚀与冲击环的演出保留，观感和故事模式一致。
    if (!brawl()) damageSukuna(DOT, 'void_dot', 0, true);
    if(Kamutoke.active(sukuna))return;
    for (let i = 0; i < 8; i++) {          // 情报碎片不断剥蚀
      particles.push({
        x: sukuna.x + rand(-30, 30), y: sukuna.y - rand(0, 72),
        vx: rand(-1.2, 1.2), vy: rand(-1.8, -0.2), t: 0, life: rand(22, 42),
        color: rnd() < 0.5 ? '#9fd8ff' : '#dfeaff', size: rand(2, 4)
      });
    }
    fxRings.push({ x: sukuna.x, y: sukuna.y - sukuna.h / 2, t: 0, dur: 30, r0: 6, r1: 86, color: '#9fd8ff', w: 3 });
  }
  const beast=agitoTarget();
  if(beast&&!gtInSimpleDomain(beast.x,beast.y-beast.h/2))hitAgito(beast,DOT,'void_dot');
  if (mahoraga && mahoraga.alive && !gtInSimpleDomain(mahoraga.x, mahoraga.y - mahoraga.h / 2)) {
    // 魔虚罗同样每秒受创（它能「适应」无量空处，适应后这一秒的伤害便无效）
    damageMahoraga(DOT, '无量空处');
  }
}

// opts.ignoreLock：无视「空间斩蓄势」的锁血（幻兽琥珀冲击波专用）
// 宿傩受击（包装）：返回实际打掉的血量（被锁血 / 变身 / 处刑等分支挡下时为 0）——
// 供「吸血」类效果使用，如捌擒拿刀光的回复
function damageSukuna(amount, type, extraTrue, noAmp, opts) {
  if(sukuna && sukuna.key==='agito')return hitAgito(sukuna,amount+(extraTrue||0),type);
  // 训练场：木桩不掉血，直接返回名义伤害（让吸血 / 叠层这类依赖返回值的被动照常工作）
  if (train() && !TRAIN.live) return damageSukunaRaw(amount, type, extraTrue, noAmp, opts);
  const hpBefore = sukuna ? sukuna.hp : 0;
  damageSukunaRaw(amount, type, extraTrue, noAmp, opts);
  const dealt = Math.max(0, hpBefore - (sukuna ? sukuna.hp : 0));
  if (trainLive() && dealt>0 && sukuna===B) trainHit(dealt);
  // 真人 · 被动「无为转变」：普攻与领域的灵魂伤害同时削减敌人的生命上限
  if (dealt > 0 && (type === 'mahito_atk' || type === 'mahito_domain')) mahitoCutMax(dealt);
  return dealt;
}
function damageSukunaRaw(amount, type, extraTrue, noAmp, opts) {
  if(mahoCine&&mahoCine.intercept)return;
  // 暴君隐身：人不在场上，这一发按「完全没打中」处理（连训练场统计都不记）
  if (type !== 'miwa_counter' && tbossGhost(sukuna)) return;
  // 仅木桩不扣血，实战训练按剧情血线推进。
  if (train() && !TRAIN.live) {
    const dmg = trainHit(naoyaShatter(sukuna, ((amount || 0) + (extraTrue || 0)) * uraumeDamageRate(sukuna, type)));
    if (dmg > 0) {
      floater(sukuna.x + rand(-14, 14), sukuna.y - DUMMY_H - 6, dmg, '#ffdf9a', 20);
      if (type !== 'uraume_frostbite') burst(sukuna.x, sukuna.y - DUMMY_H * 0.55, 8, '#e8c88a', 5);
    }
    // 秤「赌运」：木桩也是命中 —— 训练场必须照常累积，否则练一辈子大奖率都停在 10%
    // （下面宿傩那条分支够不到这里，因为训练场在这就 return 了）
    if (dmg > 0) hakariAddLuck();
    return dmg;
  }
  // 乱斗模式：B 侧是玩家型实体，没有宿傩的锁血 / 变身 / 召唤魔虚罗 / 反转术式
  if (brawl()) return brawlStrike(sukuna, amount, type, extraTrue, opts);
  // 胜负已定：不再入账（输了之后残留的玩家侧火海会把宿傩烧死，直接把「失败」翻成「胜利」）
  if (state !== 'play') return;
  if (!sukuna || sukuna.hp <= 0) return;
  if(duelFilm&&duelFilm.finishType&&duelFilm.boss===sukuna){
    if(duelFilm.t<duelFilm.end||type!==duelFilm.finishType)return;
    if(window.Dec24)Dec24.hit(sukuna.hp);
    if(window.ActivityProgress)ActivityProgress.hit(sukuna.hp);
    BATTLE.dealt+=sukuna.hp;sukuna.hp=0;onSukunaDeath();return;
  }
  const noLock = !!(opts && opts.ignoreLock);
  if (Kamutoke.active(sukuna) || (sukuna.abyss && Abyss.hidden(sukuna))) return;
  const noSpaceLock = noLock || !!(opts && opts.ignoreSpaceLock);
  // 空间斩处刑：无视「空间斩蓄势」与肉体重组的锁血 —— 宿傩血量不足 800 时一斩处刑
  if (opts && opts.execute && sukuna.hp <= RYO.spaceDmg) {
    if(type==='ryomen_world'&&ryoVesselEvades(gojo,sukuna))return;
    if(window.Dec24)Dec24.hit(sukuna.hp);
    if(window.ActivityProgress)ActivityProgress.hit(sukuna.hp);
    BATTLE.dealt += sukuna.hp;
    sukuna.hp = 0;
    floater(sukuna.x, sukuna.y - sukuna.h - 46, '空 间 斩 · 处 刑', '#ffffff', 24);
    onSukunaDeath();
    return;
  }
  if (sukuna.transforming && !noLock) {
    floater(sukuna.x, sukuna.y - sukuna.h - 14, '肉体重组中 · 伤害无效', '#ff9a9a', 14);
    return;
  }
  const meteorFinish=opts&&opts.meteorOwner===A&&A===gojo&&A.key==='jogo'&&A.hp>0&&sukuna===B&&B.abyss&&B.phase===2&&!duelFilm&&!mahoCine&&(mode==='story'||trainLive());
  if (sukuna.spaceLock && !noSpaceLock && !meteorFinish) {
    floater(sukuna.x, sukuna.y - sukuna.h - 14, '锁血 · 空间斩蓄势中', '#ff3a3a', 14);
    return;
  }
  // 秤「赌运」：每次命中宿傩都累积（三颗钢珠全中即算三次），
  // 直接提高「坐杀博徒」中大奖的概率、降低不中奖的概率
  hakariAddLuck();
  let mult = (sukuna.domainStun > 0 && !noAmp && type !== 'uraume_frostbite') ? 1.3 : 1;   // noAmp：无视停滞增伤（用于无量空处的持续伤害）
  let dmg = naoyaShatter(sukuna, Math.round((amount * mult + (extraTrue || 0)) * uraumeDamageRate(sukuna, type)));
  if(sukuna.abyss && dmg>0)dmg=Abyss.wheelDamage(sukuna,dmg,type);
  // 同一次陨石的即时引爆可补足致死伤害；未发生的火海跳伤不预支。
  if(meteorFinish&&dmg<sukuna.hp&&type==='jogo_f'&&sukuna.jogoStacks>0){
    const detonate=Math.min(JOGO.burnMax,sukuna.jogoStacks)*JOGO.fDetonate;
    if(dmg+detonate>=sukuna.hp)dmg+=detonate;
  }
  const fatalMeteor=meteorFinish&&dmg>=sukuna.hp;
  if(sukuna.spaceLock&&!noSpaceLock&&!fatalMeteor){
    floater(sukuna.x,sukuna.y-sukuna.h-14,'锁血 · 空间斩蓄势中','#ff3a3a',14);return;
  }
  const stormData=Kamutoke.data(sukuna),stormHp=sukuna.maxHp/2;
  if(stormData && sukuna.phase===2 && !stormData.stormUsed && sukuna.kamutoke && !sukuna.spaceSlashUsed && sukuna.hp>=stormHp && dmg>0 && sukuna.hp-dmg<=stormHp){
    dmg=sukuna.hp-stormHp;sukuna.hp=stormHp;BATTLE.dealt+=dmg;
    if(window.Dec24)Dec24.hit(dmg);
    if(window.ActivityProgress)ActivityProgress.hit(dmg);
    floater(sukuna.x,sukuna.y-sukuna.h-10,dmg,'#ffdf9a',20);
    Kamutoke.start(sukuna);return;
  }
  sukuna.hp -= dmg;
  if(sukuna.abyss && dmg>0) Abyss.wound(sukuna);
  if(window.Dec24)Dec24.hit(dmg);
  if(window.ActivityProgress)ActivityProgress.hit(dmg);
  BATTLE.dealt += dmg;
  // 二阶段锁血：血量跌破 1% 时蓄力「空间斩」（幻兽琥珀冲击波无视这一层锁血）
  // 剧情阶段技：日车的术式没收不阻止空间斩触发、蓄力或释放。
  if (!noSpaceLock && !fatalMeteor && sukuna.phase === 2 && !sukuna.spaceSlashUsed && sukuna.hp <= sukuna.maxHp * 0.01) {
    // 本次伤害还没写入 b.dealt。用命中前血量与本炮剩余总伤比较，不能拿锁血后的 60 判定。
    const shot=type==='yuta_rika'&&opts&&opts.purityShot;
    const beforeHit=sukuna.hp+dmg;
    const lethal=shot&&Math.round(shot.total-shot.dealt)>=beforeHit;
    sukuna.hp = Math.max(1, Math.round(sukuna.maxHp * 0.01));
    floater(sukuna.x + rand(-15, 15), sukuna.y - sukuna.h - 10, dmg, '#ffdf9a', 20);
    startSpaceSlash();
    if(lethal&&shot.owner===A&&gojo===A&&sukuna===B&&B.abyss&&!duelFilm){
      startDuelFilm('yuta');
      if(duelFilm){
        BATTLE.dealt-=sukuna.hp-(beforeHit-dmg);
        const f=duelFilm,b=opts.purityShot,d=b.dir;
        f.side=d;f.bx=clamp(B.x,133,W-133);f.to=f.bx+d*94;
        f.by=B.y;f.rx=rikaAnchorXOf(A);f.ry=rikaAnchorYOf(A);
        f.beam=Object.assign({},b,{done:false,cut:0});
        f.rika=Object.assign({},rikaAnimOf(A).st,{face:d,alpha:1,beam:1,eye:1,jaw:1.25,bow:rikaBowForBeam(A),lunge:1});
        slowmo=1;shake=flashAlpha=0;
      }
    }
    return;
  }
  // 一阶段锁血：即将被打穿 10% 时触发原身解放
  if (sukuna.phase === 1 && sukuna.hp <= sukuna.maxHp * 0.1) {
    sukuna.hp = sukuna.maxHp * 0.1;
    floater(sukuna.x + rand(-15, 15), sukuna.y - sukuna.h - 10, dmg, '#ffdf9a', 20);
    if (!sukuna.transforming) startTransform();
    return;
  }
  floater(sukuna.x + rand(-15, 15), sukuna.y - sukuna.h - 10, dmg, '#ffdf9a', 20);
  if (DMG_MUTE <= 0) burst(sukuna.x, sukuna.y - sukuna.h / 2, 12, (type || '').indexOf('purple') >= 0 ? '#c07aff' : curChar().color, 6);
  // 魔虚罗观战学习：看着宿傩挨打也会成长 —— 但漏瑚的持续伤害除外，
  // 那些一秒几十跳，塞进 hits 表两下就被撑满，等于白送适应。
  if (mahoraga && mahoraga.alive && type && !isJogoDot(type)) {
    mahoraga.hits[type] = (mahoraga.hits[type] || 0) + 1;
  }
  if (sukuna.hp <= 0) {
    sukuna.hp=0;
    if(type==='naoya_f'&&(mode==='story'||trainLive())&&A===gojo&&B===sukuna&&A.key==='naoya'&&A.hp>0&&B.abyss&&B.phase===2&&!duelFilm&&!mahoCine){
      duelFilm={id:'naoya',owner:A,boss:B,phase:2,t:0,end:DUEL_FILMS.naoya.end,side:A.facing||1,alt:naokoBattleLook(A)};
      Abyss.stopChant();slowmo=1;shake=flashAlpha=0;return;
    }
    if(fatalMeteor){
      B.spaceSlash=null;B.spaceLock=false;Abyss.stopChant();
      duelFilm={id:'jogo',reverse:true,t:0,end:DUEL_FILMS.jogoWin.end,owner:A,boss:B,phase:2,side:B.x>=A.x?1:-1,ax:A.x,ay:A.y,bx:B.x,by:B.y};
      slowmo=1;return;
    }
    onSukunaDeath();return;
  }
  // 反转术式（被甚尔的咒具全装封印期间无法发动）
  if (!sukuna.healed && sukuna.hp < sukuna.maxHp * 0.4 && sukuna.rctBlock <= 0) {
    sukuna.healed = true; sukuna.healPool = 350;
    announce('反转术式', '宿傩正在修复肉体！', '#ff9a9a', 140);
    sfx.heal();
  }
  // 召唤魔虚罗
  if (!sukuna.mahoSummoned && sukuna.phase === 1 && !sukuna.transforming && sukuna.hp < (sukuna.abyss?sukuna.maxHp*55/100:sukuna.maxHp*.55)) {
    sukuna.mahoSummoned = true;
    if(sukuna.abyss)sukuna.abyss.wheel=null;
    mahoraga = makeMahoraga();
    doFlash('#fff', .5); doShake(12);
    announce('八握剑·异戒神将·魔虚罗', '「适应万物之物」显现！小心它的学习', '#e8e0ff', 200);
  }
}

// 魔虚罗受击（包装）：返回实际打掉的血量（不存在 / 已适应挡下时为 0）
function damageMahoraga(amount, type, noAdapt, instant) {
  const hpBefore = mahoraga ? mahoraga.hp : 0;
  damageMahoragaRaw(amount, type, noAdapt, instant);
  return Math.max(0, hpBefore - (mahoraga ? mahoraga.hp : 0));
}
// 魔虚罗受击：noAdapt = 无法被适应（甚尔的天与咒缚 / 处刑人之剑）；instant = 即死
function damageMahoragaRaw(amount, type, noAdapt, instant) {
  if (!mahoraga || !mahoraga.alive || todoDuelBystander(mahoraga)) return false;
  const unadaptable = noAdapt || (type && type.indexOf('toji_') === 0);
  if (!instant && type && mahoraga.adapted[type]) {
    floater(mahoraga.x, mahoraga.y - mahoraga.h - 14, '已适应 · 无效', '#ff6a6a', 16);
    return false;
  }
  if (type && !unadaptable) {
    mahoraga.hits[type] = (mahoraga.hits[type] || 0) + 1;
    if (mahoraga.hits[type] >= 3 && !mahoraga.adapted[type]) {
      mahoraga.adapted[type] = true;
      turnAdaptWheel(mahoraga);
      announce('「适应」完成', '魔虚罗已适应 ' + typeLabel(type) + '！', '#ff6a6a', 150);
      doFlash('#ff5a5a', .3);
      sfx.adapt();
    }
  }
  if (instant) {
    mahoraga.hp = 0;
    floater(mahoraga.x, mahoraga.y - mahoraga.h - 8, '即 死', '#ffffff', 22);
  } else {
    amount = naoyaShatter(mahoraga, Math.round(amount * uraumeDamageRate(mahoraga, type)));
    mahoraga.hp -= amount;
    floater(mahoraga.x + rand(-12, 12), mahoraga.y - mahoraga.h - 8, Math.round(amount), '#ffe08a', 18);
  }
  if (DMG_MUTE <= 0) burst(mahoraga.x, mahoraga.y - mahoraga.h / 2, 10, '#e8e0ff', 5);
  if (mahoraga.hp <= 0) {
    mahoraga.alive = false;
    if(B&&B.abyss&&B.phase===1)Abyss.breakShadows(B);
    burst(mahoraga.x, mahoraga.y - 40, 60, '#ffffff', 9, 60);
    announce(B&&B.abyss?'魔虚罗被祓除 · 十影崩坏':'魔虚罗被祓除', '「——果然，你才是挑战者。」', '#e8e0ff', 170);
  }
  return true;
}

// 玩家受击：包含全部角色被动
// 乱斗模式下这段逻辑同时服务于双方 —— 传入的 g 就是「本局的受击者」
function damageGojo(amount, srcType, opts) {
  return playerHit(gojo, amount, srcType, opts);
}
// 受击框（体型）：魔虚罗的身体比常人大一圈，判定半径按多出来的体型补偿
// gPadX / gPadY = 判定框比标准 34×66 多出的半宽 / 半高
function gPadX() { const p = (typeof gojo !== 'undefined') ? gojo : null; return p ? Math.max(0, (p.w - 34) / 2) : 0; }
function gPadY() { const p = (typeof gojo !== 'undefined') ? gojo : null; return p ? Math.max(0, (p.h - 66) / 2) : 0; }
// 玩家受击（包装）：返回实际打掉的血量（被无敌 / 闪避 / 庇护挡下时为 0）——供吸血类效果使用
function playerHit(g, amount, srcType, opts) {
  const hpBefore = g ? g.hp : 0;
  playerHitRaw(g, amount, srcType, opts);
  return Math.max(0, hpBefore - (g ? g.hp : 0));
}
function playerHitRaw(g, amount, srcType, opts) {
  if(duelFilm&&(duelFilm.id==='naoya'||duelFilm.id==='yuji'||duelFilm.id==='yuta'||duelFilm.id==='yuki'||duelFilm.id==='netCut'||duelFilm.reverse)&&g===A)return;
  if (todoSwapActive(g)) return;
  const worldCut = srcType === 'ryomen_space' && brawl();
  const miwaCounter = srcType === 'miwa_counter';
  const execPierce = srcType === 'higu_f' && higuCulling();
  const frozenTarget = naoyaFrozen(g);
  if (!g || (!execPierce && !worldCut && !miwaCounter && naoyaRushLocked(g))) return;
  // 暴君隐身（偷袭 / 突进途中）：伤害、飘字、震屏、受击音效、硬直一律不结算。
  // 放在所有被动判定之前 —— 连「无下限挡下」「第六感回避」这类提示都不该出现，
  // 因为他这会儿根本不在场上，没人打得到。
  if (!worldCut && !miwaCounter && tbossGhost(g)) return;
  /* 训练场：玩家无敌 —— 但注意**不在这里**直接 return。
     实战训练要看到自己的防御性被动到底有没有生效（无敌帧闪避 / 无下限 / 第六感 / 里香庇护 /
     魔虚罗适应…），那些判定全在下面，提前 return 会把它们的表现一并抹掉。
     真正拦住扣血的地方在 `mahoCut` 结算之后（见 trainLiveTakeHit）。 */
  if (g.hp <= 0) return;
  /* 胜负已定（win / lose）之后不再结算任何伤害。
     主循环对这两个状态是**照常 update** 的（死亡演出、尸体飘、粒子要接着跑，见 loopBody），
     于是地面火海 fugaFireTick / 身上的灼烧 DoT / 还在飞的弹体都会继续 tick。
     以前这些伤害照样入账：赢了之后站在宿傩「灶·开」留下的火里，结算卡弹出前的
     1.6 秒里血量被扣到 0，又一次走 onGojoDeath → state 翻成 lose，战绩卡变成「失败」。
     反过来也一样：输了之后玩家侧的残留火海能把宿傩烧死，把失败翻成胜利。 */
  if (state !== 'play') return;
  if ((g.todoBroSequence || g.todoDuelCaught) && !(opts && opts.todoDuel)) return;
  if (!frozenTarget && ((!execPierce && miwaParryHit(g, amount, srcType, opts)) || miwaDomainActive(g))) return;
  // 伏黑惠 → 魔虚罗：影之茧 / 被打飞出屏的过场期间，玩家不会受到任何伤害
  if (!worldCut && (g.mahoCocoon > 0 || g.mahoWarp > 0 || mahoCine)) return;
  /* 虎杖的领域：施术者在这 6 秒里无敌。
     他这会儿被钉在左边打音游 —— 既躲不了也防不了，不给无敌就是站着挨打。
     收束的 1.67 秒仍然算在无敌里 —— 那时候对手已经能动了（yrLocked 松绑），
     要是同时把无敌撤掉，等于把「领域对抗」从窗口变成惩罚。 */
  if (!frozenTarget && !worldCut && !miwaCounter && yrInvuln(g)) {
    if (frame - (g.yrWardFx || 0) > 40) {
      g.yrWardFx = frame;
      // 往上让开一截：伤害飘字的默认位置在 y-h-12，贴太近会糊成一团数字
      floater(g.x, g.y - g.h - 56, '领域 · 无敌', '#ffd2d2', 16);
    }
    return;
  }
  // 裂口女的简易领域：成型后，站在自己罩子里的人「万法不侵」——
  // 近战、弹道、火海和领域斩免伤；走出罩子就恢复常规结算。
  if (!frozenTarget && !worldCut && !miwaCounter && gtSimpleDomainAt(g.x, g.y, g)) {
    if (frame - (g.domeGuardFx || 0) > 36) {
      g.domeGuardFx = frame;
      floater(g.x + rand(-10, 10), GROUND - 20, '简易领域 · 无敌', '#a9ded4', 13);
      fxRings.push({ x: g.x, y: GROUND - 20, t: 0, dur: 18, r0: 10, r1: 54, color: '#a9ded4', w: 2 });
    }
    return;
  }
  // 伏黑惠「潜影」：人沉在影子里 —— 死灭洄游的空间斩能命中潜影。
  // 对手看不见人，却仍会朝影子这块地方出手：刀光落空时给一圈涟漪作为反馈。
  if (!frozenTarget && !worldCut && g.mgShadow > 0) {
    if (frame - (g.mgShadowFx || 0) > 14) {
      g.mgShadowFx = frame;
      floater(g.x + rand(-8, 8), GROUND - 16, '影 · 打不中', '#7fa8dc', 13);
    }
    return;
  }
  // 世界斩「必定命中」：无敌帧 / 闪避 / 无下限 / 里香庇护 / 强运无敌 一律绕过
  // 捌的擒拿刀光（pierceInvuln）：人被提在手上，无敌帧 / 强运 / 术式解放 / 诅咒之王 / 真爱 一概无效
  const sure = frozenTarget || worldCut || miwaCounter || srcType === 'ryomen_world' || !!(opts && opts.pierceInvuln);
  // 少数「必中」只穿无敌帧、不穿不可侵（暴君近战噬魂斩）：无下限照常挡下
  const limitlessBlocks = !frozenTarget && !!(opts && opts.limitlessBlocks);
  // 法庭审判 / 老虎机摇奖：纯演出时间，玩家一律不受伤
  if (!worldCut && cutsceneHold()) return;
  // 鹿紫云「一生一次」：致命伤抵消后的一秒无敌（期间不吃任何伤害）
  if (g.amberWardT > 0 && !sure) {
    floater(g.x, g.y - g.h - 16, '术式解放 · 无敌', '#d0b0ff', 15);
    return;
  }
  if (g.fateInvuln > 0 && !sure) {                                                                  // 强运 · 无敌
    floater(g.x, g.y - g.h - 16, '强运 · 无敌', '#5aff9a', 15);
    return;
  }
  if (g.jpWardT > 0 && !sure) {                                                                     // 小奖 · 无敌
    floater(g.x, g.y - g.h - 16, '小当たり · 无敌', '#5aff9a', 15);
    return;
  }
  // 两面宿傩「诅咒之王」：致命伤免死后的短暂无敌
  if (g.ryoWardT > 0 && !sure) {
    floater(g.x, g.y - g.h - 16, '诅咒之王 · 不灭', '#ff8a6a', 15);
    return;
  }
  const feedbackPiercesDodge = srcType === 'kashi_f' && g.dodgeInvuln >= g.blinkInvuln;
  const execPiercesWard = execPierce && (g.key === 'naoya' ||
    (g.key === 'yuta' && g.rikaWardUntil > frame && !(g.dodgeInvuln > 0)));
  if (!sure && (g.todoGrabDash || (g.blinkInvuln > 0 && !feedbackPiercesDodge && !execPiercesWard))) {
    // 日车在「凝聚处刑人之剑」时的无敌单独给一句话，免得看起来像普通闪避
    const swordCharge = g.key === 'higuruma' && g.charging > 0 && g.chargeSkill === 'f';
    const finalCharge = g.key === 'mahoraga' && g.mFinal > 0;   // 终焉蓄力：无敌但一直站着
    const chainWard = (g.chainInv || 0) > 0;                    // 万里锁：甩链 / 收索期间全程无敌
    floater(g.x, g.y - g.h - 16,
      chainWard ? '万里锁 · 铁索护身'
        : finalCharge ? '终焉 · 蓄力无敌' : (swordCharge ? '处刑人之剑 · 凝聚中' : '无敌帧 · 闪避'),
      chainWard ? '#dfe6f4'
        : finalCharge ? '#ffe28a' : (swordCharge ? '#ffe9a8' : '#8affd8'), 15);
    return;
  }
  // 注：这里曾经有一段「五条悟帮夏油杰挡刀」的拦截 —— 已按需求删除。
  // 现在队友是纯粹的无敌增援：他自己不吃伤害（弹体碰到就没了，见 tickProjectiles），
  // 但不会替玩家挨打，夏油杰该掉血就掉血。
  // 五条悟「无下限」：每消耗 1 点无下限条抵挡一次伤害（不再靠概率）
  // 领域必中（domain）与魔虚罗（maho）无法抵挡，也不消耗点数
  if (!execPierce && g.key === 'gojo' && (!sure || limitlessBlocks) && srcType !== 'domain' && srcType !== 'maho') {
    if (g.limitless > 0) {
      g.limitless--;
      floater(g.x, g.y - g.h - 16, '无下限 · 不可侵（' + g.limitless + '/10）', '#b06cff', 15);
      burst(g.x + g.facing * 20, g.y - g.h / 2, 10, '#b06cff', 4);
      fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 16, r0: 10, r1: 62, color: '#b06cff', w: 3, gojoBlock:g===B?'B':'A',dir:g.facing });
      sfx.blocked();
      return;
    }
    floater(g.x, g.y - g.h - 16, '无下限耗尽 · 不可侵失效', '#ff8a8a', 14);
  }
  // 甚尔「第六感」：15% 完全闪避非必中攻击
  // （BOSS「暴君甚尔」不吃任何被动：他有六招 + 锁血，再叠随机闪避只会变成「明明砍到了却不掉血」）
  if (!execPierce && g.key === 'toji' && !g.tb && !sure && srcType !== 'domain' && srcType !== 'maho' && rnd() < 0.15) {
    floater(g.x, g.y - g.h - 16, '第六感 · 回避', '#e8e8e8', 15);
    sfx.blocked();
    return;
  }
  // 乙骨「真爱」：里香挺身而出，替他扛下这一击，并给予 1 秒「真爱」（无敌）
  // （空间斩是宿傩的绝杀，庇护对它无效）
  if (!execPierce && g.key === 'yuta' && g.shieldReady && !sure && srcType !== 'space') {
    g.shieldReady = false;
    rikaAnimOf(g).set('guard');                      // 里香显形嘶吼，替他挡下这一击
    g.shieldCd = YUTA_SHIELD_CD;                     // 被击碎后 8 秒重塑
    g.blinkInvuln = Math.max(g.blinkInvuln, YUTA_SHIELD_INV);   // 挡下伤害的 1 秒「真爱」
    g.rikaWardUntil = frame + YUTA_SHIELD_INV;
    floater(g.x, g.y - g.h - 26, '里香的庇护 · 挺身挡下', '#a8d8ff', 17);
    floater(g.x, g.y - g.h - 50, '真爱 · 无敌 1 秒', '#dff0ff', 14);
    fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 22, r0: 8, r1: 96, color: '#a8d8ff', w: 5 });
    fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 15, r0: 4, r1: 60, color: '#ffffff', w: 3 });
    for (let i = 0; i < 26; i++) {
      const a2 = rnd() * Math.PI * 2, sp = rand(2, 7);
      particles.push({
        x: g.x + Math.cos(a2) * 26, y: g.y - g.h / 2 + Math.sin(a2) * 34,
        vx: Math.cos(a2) * sp, vy: Math.sin(a2) * sp - 1, t: 0, life: rand(16, 30),
        color: rnd() < 0.5 ? '#a8d8ff' : '#ffffff', size: rand(2, 5)
      });
    }
    doShake(7);
    sfx.blocked();
    return;
  }
  // 注：原本这里有一条「幻兽琥珀 → 音波与电磁波蒸散领域必中斩」，即风暴形态下领域伤害全额免疫。
  // 已按要求取消：现在幻兽琥珀吃到「伏魔御厨子」的必中斩时，照常走下面的伤害结算。
  let amt = amount;
  if (!execPierce && !worldCut && srcType !== 'space' && amount > 0 && yukiShield(g)) return;
  // 魔虚罗「适应之轮」：先按当前解析阶段算减伤（0 / 0.25 / 0.5 / 1）
  let mahoCut = 0;
  if (!frozenTarget && !worldCut && g.key === 'mahoraga') mahoCut = mahoAdaptOnHit(g, srcType, opts && opts.mahoType);
  if (g.key === 'higuruma' && (srcType === 'slash' || srcType === 'domain')) amt *= 0.7;  // 领域展延
  // BOSS「暴君甚尔」不带任何被动减伤（!g.tb 的两条是给乱斗里那个甚尔留的）
  if (g.key === 'toji' && !g.tb && srcType === 'slash') amt *= 0.9;                        // 超人体格
  if (g.key === 'toji' && !g.tb && srcType === 'domain') amt *= 0.8;                       // 天与咒缚
  if (g.key === 'toji' && !g.tb && g.spear > 0 && srcType !== 'maho' && srcType !== 'space') amt *= 0.2; // 天逆鉾
  if (g.key === 'kashimo' && g.collapse > 0) amt *= brawl() ? BRAWL_RULES.kashimoCollapseDmgTaken : 1.3; // 肉体崩溃
  if (g.key === 'yuta' && g.blinkBuff > 0) amt *= 0.7;
  if (g.key === 'hakari' && g.jackpot > 0) amt *= JP_TAKEN;                                     // 大奖不死身
  // 注：裂口女的简易领域已改为「全高直线带、只挡御厨子斩击」，不再提供减伤
  amt = srcType === 'uraume_frostbite' ? amount : Math.round(amt * uraumeDamageRate(g, srcType));
  // 魔虚罗：减伤结算（100% = 完全适应，伤害无效）
  if (mahoCut >= 1) {
    floater(g.x, g.y - g.h - 16, '已适应 · 伤害无效', '#c9b878', 16);
    fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 16, r0: 6, r1: 54, color: '#c9b878', w: 3 });
    sfx.blocked();
    return;
  }
  if (mahoCut > 0) amt = Math.max(1, Math.round(amt * (1 - mahoCut)));
  /* 训练场（含实战训练）：这一发真的打在身上了 —— 飘出名义伤害、记进承受统计，但血量一点不扣。
     木桩模式里宿傩不还手，走不到这里；能到这里的只有自伤类术式，同样不该扣血。
     暴君训练里这条只护住玩家 A：BOSS B 的掉血照常走。
     HUD 里关掉「玩家无敌」后，这一层就撤掉，让伤害真的结算。 */
  if (HY_DUEL.on && HY_DUEL.train && g === A) { trainLiveTakeHit(g, amt, srcType); return; }
  if (train()) {
    if (TRAIN.god) { trainLiveTakeHit(g, amt, srcType); return; }
  }
  // 真人 · 被动「无为转变」：不立刻扣血 —— 转成一段虚血，3 秒后 / 再次受伤才结算
  if (!frozenTarget && !worldCut && g.key === 'mahito') { mahitoTakeVoid(g, amt); return; }
  /* 暴君甚尔「血量保护」：50% / 10% 两道阈值必须挡在**扣血之前**。
     以前只在 brawlStrike 里事后补回血量，可玩家Hit 在 hp<=0 时就已经走了 K.O. 分支，
     一发超高伤害会把这一局直接判负，锁血等于没生效。 */
  const tbFloor = tbossDamageFloor(g);
  if (tbFloor > 0 && g.hp - amt < tbFloor) {
    naoyaReleaseOnHpLock(g, srcType);
    amt = Math.max(0, g.hp - tbFloor);
    if (amt <= 0) {
      floater(g.x, g.y - g.h - 16, '血 量 保 护', '#ff6a6a', 16);
      fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 14, r0: 6, r1: 52, color: '#ff6a6a', w: 2 });
      sfx.blocked();
      return;
    }
  }
  if (!execPierce && amt > 0 && !frozenTarget && !worldCut && !miwaCounter && srcType !== 'ryomen_world' && srcType !== 'naoya_r' && naoyaEvade(g)) return;
  amt = naoyaShatter(g, amt);
  if (tbFloor > 0) amt = Math.min(amt, Math.max(0, g.hp - tbFloor));
  if (!worldCut && srcType !== 'ryomen_world' && amt > 0 && g.chosoLife > 0) {
    const absorbed = Math.min(amt, g.chosoLife);
    g.chosoLife -= absorbed;
    fxStream(()=>burst(g.x,g.y-g.h*.55,Math.min(15,4+Math.ceil(absorbed/12)),'#c3264d',7,18));
    amt -= absorbed;
    if (!amt) { sfx.blocked(); return 0; }
  }
  // 涩谷肉鸽：出伤与承伤构筑修饰（非肉鸽模式零开销）
  if (HY_DUEL.on && HY_DUEL.rogue && window.ShibuyaRogue && window.ShibuyaRogue.onHitMod) {
    amt = window.ShibuyaRogue.onHitMod(g, amt, srcType, opts);
    if (amt <= 0) return 0;
  }
  applyResolvedHit(g,amt,srcType,opts);
}
// 全图环境斩按位置确认命中，仍共用扣血、战绩和角色濒死机制。
function applyResolvedHit(g,amt,srcType,opts){
  g.hp -= amt;
  if (g.bfRecoveredHp > 0) g.bfRecoveredHp = Math.min(g.bfRecoveredHp, Math.max(0, g.hp));
  brawlAcct(g, amt);
  if (HY_DUEL.on && HY_DUEL.rogue && window.ShibuyaRogue && window.ShibuyaRogue.onPostHit) {
    window.ShibuyaRogue.onPostHit(g, amt, srcType, opts);
  }
  if (srcType !== 'uraume_frostbite') g.hurtT = 120;
  if (!(opts && opts.silent)) floater(g.x + rand(-14, 14), g.y - g.h - 12, amt, '#ff7a7a', 20);
  if (DOT_HIT <= 0) {
    burst(g.x, g.y - g.h / 2, 12, '#ff6a6a', 6);
    doShake(6);
    sfx.hurt();
  }
  // 伏黑惠「十种影法术」：生命低于 1%（含这一发直接致命）时，立刻以影之茧
  // 包裹自身并召唤魔虚罗代战 —— 过场期间不会死、不再结算后续死亡分支。
  // 仅剧情模式触发；乱斗里双方都不会召唤魔虚罗，伏黑惠被打空血就是正常倒下。
  if (g.key === 'megumi' && !brawl() && !g.mahoSummoned && g.hp <= g.maxHp * 0.01) {
    if (g.hp < 1) g.hp = 1;
    startMahoSummon(g);
    return;
  }
  // 原身宿傩两种斩网致死时直接处决；不穿透闪避或已经生效的无敌。
  const fatalNet=g.hp<=0&&g===A&&A.key==='kashimo'&&opts&&opts.netBoss===B&&
    (opts.netKind==='lattice'||opts.netKind==='grid')&&B.abyss&&B.phase===2&&B.hp>0&&
    state==='play'&&!duelFilm&&!mahoCine&&(mode==='story'||(trainLive()&&!TRAIN.god));
  if (g.hp <= 0 && !fatalNet && (brawl() ? asDefender(g, kashimoLethalSave) : kashimoLethalSave())) {
    naoyaReleaseOnHpLock(g, srcType);
    return;
  }
  if (g.hp <= 0 && g.key === 'hakari' && g.jackpot > 0) {
    g.hp = 1;
    naoyaReleaseOnHpLock(g, srcType);
    return;
  }
  if (g.hp <= 0 && g.key === 'hakari' && !g.usedLuck) {
    naoyaReleaseOnHpLock(g, srcType);
    // 被动「强运」：每场一次 —— 致命伤不会死，改为【无敌 3 秒】，
    // 并且立刻 +30% 大奖率（下一次「坐杀博徒」生效）、坐杀博徒冷却瞬间清零
    g.usedLuck = true;
    // 乱斗：整个 3v3 只允许触发一次（带伤留场跨局也要记住，见 brawlResetWorld）
    brawlMarkOnce(g, 'hakari');
    g.hp = 1;
    g.fateInvuln = 180;                       // 3 秒无敌
    g.jackBonus = (g.jackBonus || 0) + 0.30;  // 下一次开盘的大奖率 +30%
    g.cds.r = 0;                              // 坐杀博徒立刻可用
    doFlash('#5aff9a', .55); doShake(16); slowmo = 0.35;
    burst(g.x, g.y - g.h / 2, 46, '#5aff9a', 9, 70);
    fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 30, r0: 10, r1: 150, color: '#5aff9a', w: 7 });
    floater(g.x, g.y - g.h - 40, '强运 · 命不该绝', '#5aff9a', 22);
    floater(g.x, g.y - g.h - 68, '无敌 3 秒 · 大奖率 +30% · 坐杀博徒就绪', '#ffe27a', 15);
    announce('强 运', '「——运气好，就是最好的夸奖。」', '#5aff9a', 190);
    announce('坐杀博徒 · 就绪', '无敌 3 秒；按 ' + keyLabel('r') + ' 立刻可用，大奖率 +30%。', '#5aff9a', 190);
    sfx.win();
    return;
  }
  // 两面宿傩「诅咒之王」：首次致命伤不会立刻死 ——
  // 1 秒无敌 + 免控、保留 1 点生命；同时把「解」强化为「空间斩」并清空它的冷却，
  // 窗口 8 秒，8 秒内不斩就变回「解」（每场一次）
  if (g.hp <= 0 && g.key === 'ryomen' && !g.ryoFatalUsed) {
    naoyaReleaseOnHpLock(g, srcType);
    g.ryoFatalUsed = true;
    brawlMarkOnce(g, 'ryomen');                    // 乱斗：整个 3v3 只一次（跨小局保留）
    g.hp = 1;
    g.ryoWardT = RYO.fatalWard;
    g.ryoAwakeT = RYO.fatalSpaceDur;
    g.cds.q = 0;                                   // 清除空间斩的冷却：窗口一开就能斩
    if (g.chargeSkill === 'q') { g.charging = 0; g.chargeSkill = null; }   // 没蓄完的「解」作废
    g.hurtT = 0;
    ryoClearControl(g);                            // 免控：连身上挂着的控制一起抹掉
    doFlash('#ff3a3a', .55); doShake(18); slowmo = 0.4;
    burst(g.x, g.y - g.h / 2, 52, '#ff4a3a', 10, 70);
    fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 30, r0: 8, r1: 170, color: '#ff3a3a', w: 7 });
    fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 20, r0: 4, r1: 96, color: '#ffffff', w: 4 });
    floater(g.x, g.y - g.h - 40, '诅 咒 之 王', '#ff5a4a', 22);
    floater(g.x, g.y - g.h - 66, '命不该绝 · 无敌免控 1 秒', '#ffd0c0', 14);
    floater(g.x, g.y - g.h - 90, '「解」→「空间斩」 ' + (RYO.fatalSpaceDur / 60).toFixed(0) + ' 秒', '#ffffff', 15);
    announce('诅 咒 之 王', '「区区致命伤 —— 别让我太扫兴。」', '#ff5a4a', 170);
    announce('空 间 斩 · 就绪', '8 秒内按 ' + keyLabel('q') + ' 斩出 800 —— 过时不候。', '#ffffff', 170);
    sfx.win();
    return;
  }
  if (g.hp <= 0) {
    g.hp=0;
    if(brawl())brawlOnKo(g);
    else if(fatalNet){
      duelFilm={id:'netCut',owner:A,boss:B,t:0,end:DUEL_FILMS.netCut.end,phase:2,side:B.x>=A.x?1:-1,ax:A.x,ay:A.y,bx:B.x,net:opts.netKind};
      slowmo=1;Abyss.stopChant();
    }
    else if(g===A&&g.key==='jogo'&&opts&&opts.bossFuga&&B.abyss&&B.phase===2&&B.hp>0&&state==='play'&&!duelFilm&&!mahoCine&&(mode==='story'||trainLive())){
      // 败北已经确定，只推迟展示结算；不把漏瑚从零血拉回战斗。
      duelFilm={id:'jogo',owner:A,boss:B,t:0,end:DUEL_FILMS.jogo.end,phase:B.phase,side:B.x>=A.x?1:-1,ax:A.x,bx:B.x,by:B.y};
      slowmo=1;
    }else onGojoDeath();
  }
}

function onSukunaDeath() {
  if(mahoCine&&mahoCine.intercept)return;
  // 训练场：木桩不会死，也不进结算 / 不记战绩
  if (train()) {
    if (TRAIN.live) TRAIN_RESTART_PENDING = 'defeated';
    else if (sukuna) sukuna.hp = sukuna.maxHp;
    return;
  }
  // 已经分出胜负了（同一帧里双方都倒、或死亡演出期间又被补刀）：不再改结果
  if (state !== 'play') return;
  recStop();          // 胜负已分：整卷落袋（战绩卡从此多一颗「观看回放」）
  banishMahoraga();   // 十影之法随术师一同解除：处刑收场时场上不留魔虚罗
  state = 'win';
  const bladeFinish=duelFilm&&(duelFilm.id==='naoya'||duelFilm.id==='miwa'||duelFilm.id==='yuta'||duelFilm.id==='gojo'||duelFilm.reverse);
  if(!bladeFinish){doFlash('#c07aff', .7); doShake(16);}
  sfx.win();
  if(!bladeFinish)burst(sukuna.x, sukuna.y - 40, 90, '#c07aff', 10, 80);
  scheduleEnd(true, null, duelFilm&&(duelFilm.id==='gojo'||duelFilm.id==='naoya')?0:duelFilm&&duelFilm.id==='yuta'?120:duelFilm&&duelFilm.id==='miwa'?360:1600);
}
function onGojoDeath(bySpaceSlash, byAmber) {
  if(mahoCine&&mahoCine.intercept)return;
  // 训练场：玩家无敌，不结算失败、不生成战绩卡（兜底：万一有别的地方直接清零血量）
  if (train()) {
    // 无敌开着：血拉满继续练；关掉无敌后阵亡，就直接重开这一场
    if (TRAIN.god) { if (gojo) gojo.hp = gojo.maxHp; return; }
    trainRestartRound();
    return;
  }
  // 同上：赢了之后被残留伤害「补刀」不能把结果翻成失败
  if (state !== 'play') return;
  recStop();          // 胜负已分：整卷落袋
  state = 'lose';
  if(!gojo.jogoEnd&&!gojo.cutEnd){doFlash('#ff3a3a', .7); doShake(16);}
  sfx.lose();
  const c = CHARS[gojo.key];
  const L = bySpaceSlash ? (c.lose2 || c.lose) : byAmber ? (c.lose3 || c.lose) : c.lose;
  if(gojo.summonCut) scheduleEnd(false,{t:'调伏仪式中断',s:'「小鬼，你又想用这招？」'},350);
  else scheduleEnd(false, L, gojo.cutEnd?0:bySpaceSlash ? 2200 : 1600);
}

// ---------- 结算界面：标题 → 台词 → 数据 → 评分 ----------
function fitEndScale() {
  const el = document.getElementById('end');
  if (!el || !el.clientWidth) return;
  const fit = el.querySelector('.end-fit');
  if (!fit) return;
  const s = Math.max(0.38, Math.min(1.22, el.clientWidth / 960));
  fit.style.zoom = s.toFixed(4);
}
function countUpScore(target, rank) {
  const el = document.getElementById('stScore');
  const t0 = performance.now(), dur = 720;
  function step(now) {
    const k = Math.min(1, (now - t0) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = Math.round(target * e);
    if (k < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}
function showEnd(win, loseLine) {
  Abyss.stopChant();
  if (replayOn) { endReplay(false); return; }   // 回放自然放完：回战绩卡，绝不能把回放当新战绩上报
  if(win===null&&state==='draw'){
    LAST_END={win:null,draw:true,line:loseLine,charKey:A.key,skin:equippedSkin(A.key),
      r:{secs:battleSecs(),taken:battleScore(false).taken},taken:Math.round(BATTLE.taken),dealt:Math.round(BATTLE.dealt)};
    shareToBrawl=false;openShare(true);return;
  }
  // 全屏由玩家自己决定：战斗结束不自动退出
  const c = CHARS[gojo.key];
  const L = win ? c.win : (loseLine || c.lose);
  const tEl = document.getElementById('endTitle');
  const sEl = document.getElementById('endSub');
  if (tEl) { tEl.textContent = L.t; tEl.style.color = win ? '#9fd8ff' : '#ff7a7a'; }
  if (sEl) sEl.textContent = L.s;

  const r = battleScore(win);
  // 伏黑惠变身过魔虚罗：成绩仍记在「伏黑惠」名下，只额外标注「魔虚罗」
  const maho = !!gojo.mahoSummoned;
  // 分享战绩卡从这里取数：一次性快照，之后即使 BATTLE / gojo 被重置也不影响
  LAST_END = {
    win: !!win, r: r, line: L, charKey: gojo.key, skin: equippedSkin(gojo.key),
    taken: Math.round(BATTLE.taken), dealt: Math.round(BATTLE.dealt)
  };
  // 排行榜：本局成绩上报（异步，失败不影响结算流程）
  if (window.ToyRank) {
    window.ToyRank.onStoryEnd({ record:LAST_REC, win: !!win, score: r.score, secs: r.secs, charKey: maho ? 'megumi' : gojo.key, maho: maho }, LAST_END);
  }
  // 表情成就解锁（如「使用指定角色通关万难度解锁」；仅真实胜利触发，回放开头已拦截）
  if (win && typeof onEmoteStoryWin === 'function') {
    onEmoteStoryWin({ charKey: maho ? 'megumi' : gojo.key, diffKey: diffKeyNow(), maho: maho });
  }
  document.getElementById('stDiff').textContent = DIFF.name;
  document.getElementById('stTime').textContent = fmtTime(r.secs);
  document.getElementById('stTaken').textContent = Math.round(BATTLE.taken);
  document.getElementById('stDealt').textContent = Math.round(BATTLE.dealt);
  const rank = rankOf(r.score);
  const rankEl = document.getElementById('stRank');
  rankEl.textContent = rank[0];
  rankEl.style.color = rank[1];
  document.getElementById('stNote').textContent =
    '难度上限 ' + r.cap + ' 分' +
    '　·　抗伤 ' + Math.round(r.taken * 100) + '%' +
    '　·　输出 ' + Math.round(r.dealt * 100) + '%';

  // 结算界面不再放出数据面板：直接把战绩卡生成出来弹出来（数据仍然先写进 LAST_END）
  document.getElementById('end').style.display = 'none';
  shareToBrawl = false;
  openShare(true);
}
function endBack() { pauseToSelect(); }   // 返回 = 回到角色选择界面
