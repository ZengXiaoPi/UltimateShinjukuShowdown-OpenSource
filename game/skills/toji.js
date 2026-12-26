// ---------- 伏黑甚尔 ----------
// 万里锁：甩出去的不是「一颗弹」，是**一条还连着手的铁链**。
//   fly  钩头带着链子飞出去，链身被拖在后面松垂
//   hook 钩子咬进目标身体、链条绷直；人已经顺着链子瞬身贴脸，链子只剩很短一截
// 全程无敌（飞行途中每帧续期，见 tickProjectiles 的 chain 分支），勾中之后再补 0.5 秒。
const TOJI_CHAIN = {
  spd: 23,          // 钩头速度 23px/帧，62 帧 ≈ 1400px，几乎贯穿全场
  life: 62,
  r: 10,
  hookDur: 30,      // 勾住后绷紧的帧数 = 0.5 秒（与勾中后的无敌同寿）
  invAfter: 30,     // 勾中之后的 0.5 秒无敌
};
function tojiQ() {
  setCd('q', gojo.cdMax.q);
  const g = gojo;
  const px = g.x + g.facing * 40, py = g.y - g.h / 2;
  projectiles.push({
    type: 'chain', x: px, y: py, vx: g.facing * TOJI_CHAIN.spd, vy: 0,
    r: TOJI_CHAIN.r, t: 0, life: TOJI_CHAIN.life, hitS: 0, hitM: 0,
    phase: 'fly', hookT: 0, hookDur: TOJI_CHAIN.hookDur, dirX: g.facing,
  });
  // 甩链的起手就已经在无敌里了（后面每帧由 chain 分支续期）
  g.blinkInvuln = Math.max(g.blinkInvuln || 0, 2);
  g.chainInv = Math.max(g.chainInv || 0, 2);
  fxRings.push({ x: g.x + g.facing * 26, y: g.y - g.h * 0.6, t: 0, dur: 12, r0: 3, r1: 26, color: '#cfd6e6', w: 2 });
  sfx.chainThrow();
}
// E：释魂刀 —— 与虎杖「冲拳」同一形式的冲刺斩：向前突进半个冲拳的距离（120px），
// 命中击飞（力度为冲拳的一半），无视防御与适应，冲刺途中全程无敌
function tojiE() {
  setCd('e', gojo.cdMax.e);
  const g = gojo, k = DASH_KIT.toji;
  g.dash = k.frames; g.dashDir = g.facing; g.dashHitS = false; g.dashHitM = false;
  g.blinkInvuln = Math.max(g.blinkInvuln, k.frames + 8);      // 冲刺全程无敌（+缓冲）
  g.vx = g.dashDir * k.step;
  burst(g.x - g.dashDir * 12, g.y - g.h / 2, 18, k.hot, 7);
  fxRings.push({ x: g.x - g.dashDir * 16, y: g.y - g.h / 2, t: 0, dur: 14, r0: 4, r1: 40, color: k.ring, w: 3 });
  slashes.push({ type: 'tojiSlash', x: g.x + g.dashDir * 34, y: g.y - g.h / 2, dir: g.dashDir, t: 0, dur: 14 });
  doShake(6);
  announce('释魂刀', '「灵魂，一并带走。」', '#e8e8e8', 60);
  sfx.melee();
}
function tojiF() {
  startCharge('f', curChar().skills.f.charge, '暴君 · 咒具全装', '从体内咒灵，取出全部。', '#e8e8e8');
}
function tojiFireF() {
  setCd('f', gojo.cdMax.f);
  // 咒具全装：超远程穿透 —— 贯穿全场的特级咒具倾泻
  const px = gojo.x + gojo.facing * 40, py = gojo.y - gojo.h / 2;
  for (let i = 0; i < 3; i++) {
    projectiles.push({
      type: 'tojiVolley', x: px, y: py + (i - 1) * 17,
      vx: gojo.facing * 34, vy: 0, r: 15, t: 0, life: 80,
      hitS: 0, hitM: 0, dmg: i === 1 ? 127 : 54, sub: i
    });
  }
  doFlash('#ffffff', .45); doShake(14);
  burst(gojo.x + gojo.facing * 70, gojo.y - gojo.h / 2, 44, '#ffffff', 9, 55);
  if (!brawl()) {
    sukuna.jutsuSealed = Math.max(sukuna.jutsuSealed, 120);
    announce('术式封绝', '天逆鉾切断了术式 —— 敌人 2 秒内无法发动任何术式！', '#e8e8e8', 150);
  } else {
    // 乱斗：封绝改到命中结算（projOnHit）—— 打空不该也封对面 2 秒
    announce('咒具全装', '倾泻的特级咒具 —— 命中即封绝术式。', '#e8e8e8', 150);
  }
  sfx.purple();
}
// ===== 天逆鉾 · 竖影旋斩 =====
// 释放瞬间：天逆鉾以冷白剪影竖立在画面正中，绕自身轴心转 180°，
// 划出数道递减残影，随后淡去。素材直接使用 fx/toji_spear.png（不重绘外形）。
const TOJI_SPEAR_DUR = 96;      // 96 帧 ≈ 1.6s
function tojiShatterFx() {
  const cx = W / 2, cy = GROUND - 150;
  for (let i = 0; i < 34; i++) {
    const a = rand(-Math.PI, 0), sp = rand(2, 9);
    particles.push({
      x: cx + rand(-90, 90), y: cy + rand(-70, 70),
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.6, t: 0, life: rand(30, 60),
      color: rnd() < 0.5 ? '#ffffff' : '#c8d8e8', size: rand(2, 5),
    });
  }
  fxRings.push({ x: cx, y: cy, t: 0, dur: 26, r0: 10, r1: 220, color: '#ffffff', w: 6 });
  fxRings.push({ x: cx, y: cy, t: 0, dur: 34, r0: 4, r1: 140, color: '#e8e8e8', w: 3 });
  sfx.shatter();
}

function tojiR() {
  setCd('r', gojo.cdMax.r);
  doFlash('#ffffff', .6); doShake(12);
  tojiSpearT = TOJI_SPEAR_DUR;             // 竖影旋斩
  gojo.spear = 240;                        // 术式无效化持续 4 秒（冷却 8 秒，留出空档）
  // 天逆鉾：释放瞬间 —— 对方 1 秒内完全无法行动与攻击
  bindSukuna(60, '天逆鉾 · 束缚 1s');
  if(agitoTarget()){agitoTarget().bind=Math.max(60,agitoTarget().bind);agitoTarget().vx=0;}
  // 同样能强行打断「反转术式」：当场掐断正在进行的回复，并封印 5 秒
  breakRCT();
  if (brawl()) {
    // 乱斗：结界分属两个阵营（domains[].owner），刺穿「对面」正在展开的那一个
    if (!brawlSpearBreak()) {
      tojiShatterFx();   // 对面没开领域：照样来一次结界被刺穿的破碎演出（纯视觉）
      announce('天逆鉾 · 术式强制解除', '无效化一切术式的特级咒具 —— 术式与反转术式，一并封死。', '#e8e8e8', 210);
    }
  } else if (sukuna.domainActive > 0) {
    // 领域里：只走 clashDomain 那套破碎（它自己会碎结界），不要再叠一次演出
    clashDomain('天逆鉾刺穿结界 —— 「伏魔御厨子」，解除！', { seal: 300 });
  } else {
    // 不在领域里：也放一次「结界被刺穿」的破碎特效（纯演出，不动战局）
    domains.push({ type: 'clash', t: 0, dur: 200, voidFx: false });
    shatterShrineDomain();
    announce('天逆鉾 · 术式强制解除', '无效化一切术式的特级咒具 —— 术式与反转术式，一并封死。', '#e8e8e8', 210);
  }
  sfx.clash();
}
function tojiJ() {
  setCd('atk', gojo.cdMax.atk);
  const hx = gojo.x + gojo.facing * 36, hy = gojo.y - gojo.h / 2;
  slashes.push({ type: 'punch', x: hx, y: hy, dir: gojo.facing, t: 0, dur: 10, hitDone: {}, color: '#e8e8e8' });
  sfx.melee();
}
function tojiBlink() {
  setCd('blink', gojo.cdMax.blink);
  blinkMove(260, 22, 90, '#e8e8e8', '暴君步法');
}
