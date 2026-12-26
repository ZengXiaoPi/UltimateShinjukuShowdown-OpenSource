// ---------- 五条悟 ----------
// 苍：缓慢前移的引力球 —— 射程约四分之一屏幕，到界停住不动（不消失），到点爆炸
const BLUE_DRIFT_SPD = 4.8;    // 前移速度（px/帧）
const BLUE_DRIFT_RANGE = 240;  // 射程 = 四分之一屏幕
const PULL_RESIST = 0.25;      // 被「苍」吸住时，走位只能使出 25% 的力量（决定「能不能挣脱」的手感）
function gojoQ() {
  setCd('q', gojo.cdMax.q);
  // 苍：在五条悟前方凝聚一颗引力球，吸附敌人并缓慢向前推移，到点爆炸
  const px = clamp(gojo.x + gojo.facing * 70, 60, duelRight(60)), py = gojo.y - gojo.h / 2;
  const endX = clamp(px + gojo.facing * BLUE_DRIFT_RANGE, 30, duelRight(30));
  projectiles.push({ type: 'blue', x: px, y: py, vx: gojo.facing * BLUE_DRIFT_SPD, vy: 0, r: 16, t: 0, life: 240, pullR: 140, blastR: 175, endX: endX });
  announce('术式顺转 · 苍', '—— 收束吧。', '#7ecbff', 60);
  burst(px, py, 16, '#7ecbff', 5);
  sfx.blue();
}
// 怀玉篇：R 不是领域，而是「牵引苍」——把场上已有的苍变成会自动追人的漩涡
//   · 持续时间刷新到 7 秒，球体放大三倍；没有吸力、不控制，只是一直追着敌人
//   · 每秒 20 点伤害；按下去立刻开始 12 秒冷却
const HY_PULL_CD = 720;        // 12 秒
const HY_PULL_LIFE = 420;      // 7 秒
const HY_PULL_SCALE = 3;       // 球体放大倍数
const HY_PULL_CHASE = 5.5;     // 追击速度（px/帧，略快于敌人走速，所以追得上）
function hyPullBlue(f) {
  const orbs = projectiles.filter(p => p.type === 'blue' && !p.fused);
  if (!orbs.length) {
    floater(f.x, f.y - f.h - 34, '场上没有「苍」', '#9fd8ff', 15);
    sfx.blocked();
    return false;
  }
  f.cds.r = HY_PULL_CD;          // 按下即进冷却
  for (const p of orbs) {
    if (p.baseR === undefined) { p.baseR = p.r; p.basePull = p.pullR; }
    p.boost = true;
    p.r = p.baseR * HY_PULL_SCALE;
    p.t = 0;
    p.life = HY_PULL_LIFE;
    p.vx = 0; p.endX = p.x;
    fxRings.push({ x: p.x, y: p.y, t: 0, dur: 26, r0: 10, r1: p.r * 1.6, color: '#7ecbff', w: 5 });
    burst(p.x, p.y, 22, '#9fd8ff', 6, p.r * 0.6);
  }
  announce('牵引 · 苍', '引力锁定 —— 跑不掉的。', '#9fd8ff', 120);
  doFlash('#7ecbff', .22); doShake(9);
  sfx.blue();
  return true;
}
// 赫：击退跟随弹道——敌人被一路推到「赫」球的射程尽头（球到哪停，人就被推到哪）
const RED_PUSH_SPD = 6;      // 推移速度（px/帧）：必须与「赫」球弹速一致，否则球会跑到被推者前面
const RED_ORB_RANGE = 480;   // 赫球射程 = 半个屏幕（W/2），飞完即消散
const RED_PUSH_MIN = 100;    // 保底推移距离：贴脸命中时也至少推开这么远
// ── 控制时长：与旧版逐帧对齐 ──
// 旧版口径：推开 5px/帧，命中时 stun = blown + 40，停下时 stun 至少 60（撞墙 110）。
// 折算下来「从命中到恢复」= 推开帧数 + 60（撞墙 110）。
// 新版推移改成 6px/帧（与赫球弹速对齐，不然球会跑到被推者前面），
// 推开段因此短了 1/6 —— 这段帧数不能白丢，否则手感上就是「控得比以前短」。
// 所以按旧版推速再算一次，差值记进 redBonus，停下时补进余韵。
const RED_CTRL_SPD = 5;        // 旧版推移速度：只用来折算控制总时长，不参与实际位移
const RED_PIN_HOLD = 60;       // 射程尽头停下后的余韵（旧版 60）
const RED_PIN_HOLD_WALL = 110; // 撞墙砸停的余韵（旧版 110）
const GOJO_FUSE_R = 140;     // 苍吸住「停住的赫」的判定半径（随吸区一起 -30%）
// 停下那一刻的余韵：撞墙比射程尽头多 50 帧；再把「推得快」省下的帧数补回来，
// 保证「命中 → 恢复行动」的总帧数与旧版一致（不论推开多远、有没有撞墙）。
function redPinTail(u, atWall) {
  return (atWall ? RED_PIN_HOLD_WALL : RED_PIN_HOLD) + Math.max(0, u.redBonus || 0);
}
function blowAway(e, dir, endX) {
  let targetX = clamp(endX, 30, duelRight(30));
  if (Math.abs(targetX - e.x) < RED_PUSH_MIN) targetX = clamp(e.x + dir * RED_PUSH_MIN, 30, duelRight(30));
  const dist = Math.abs(targetX - e.x);
  e.blown = Math.max(30, Math.ceil(dist / RED_PUSH_SPD) + 10);
  e.blownDir = dir;
  e.blownTargetX = targetX;   // 射程尽头：推到这里即停（不撞墙）
  e.redBonus = Math.max(0, Math.ceil(dist / RED_CTRL_SPD) - Math.ceil(dist / RED_PUSH_SPD));
  // 赫专属控制「斥力压制」：推开全程 + 落地余韵内无法出手、无法走位。
  // 它不是通用定身 —— sukunaDomainTick 的暂停条件里没有 redPin，御厨子的必中斩照常生成。
  // 这里先按「覆盖推开全段 + 余韵」预支，真正停下时由 redPinTail() 校正成精确值。
  e.redPin = Math.max(e.redPin || 0, e.blown + RED_PIN_HOLD + e.redBonus);
  e.vy = -5;
}
function gojoE() {
  setCd('e', gojo.cdMax.e);
  // 赫：红色斥力球，射程半个屏幕，命中后推着敌人沿弹道一点点移到屏幕另一边
  const py = gojo.y - gojo.h / 2;
  const ox = gojo.x + gojo.facing * 40;
  const endX = clamp(ox + gojo.facing * RED_ORB_RANGE, 30, duelRight(30));
  projectiles.push({
    type: 'redOrb', x: ox, y: py,
    vx: gojo.facing * 6, vy: 0, r: 22, t: 0, life: 240, hitS: 0, hitM: 0, endX: endX,
    dir: gojo.facing
  });
  announce('术式反转 · 赫', '—— 排斥吧。', '#ff8a6a', 60);
  doShake(6);
  burst(gojo.x + gojo.facing * 40, py, 22, '#ff8a6a', 7);
  sfx.red();
}
function gojoF() {
  startCharge('f', curChar().skills.f.charge, '虚式 · 茈', '「苍」与「赫」——融合，假想质量生成。', '#c07aff');
}
function gojoFireF() {
  setCd('f', gojo.cdMax.f);
  const py = gojo.y - gojo.h / 2;
  projectiles.push({
    type: 'purpleOrb', x: gojo.x + gojo.facing * 58, y: py,
    vx: gojo.facing * 14, vy: 0, r: 30, t: 0, life: 240, hitS: 0, hitM: 0
  });
  doFlash('#c07aff', .5); doShake(12); slowmo = 0.4;
  burst(gojo.x + gojo.facing * 58, py, 36, '#c07aff', 8, 50);
  sfx.purple();
}
function gojoR() {
  setCd('r', gojo.cdMax.r);
  clearEnemyProjectiles(gojo);
  doFlash('#8fb8ff', .6); doShake(10);
  if (sukuna.domainActive > 0) {
    clashDomain('「无量空处」压碎了「伏魔御厨子」！无限情报灌入 —— 停滞！', { freeze: 260, seal: 300, voidFx: true });
  } else {
    if (!brawl()) {sukuna.domainStun = 360;if(agitoTarget())agitoTarget().domainStun=360;}
    domains.push({
      type: 'void', t: 0, dur: 480, owner: gojo, cast: CAST || null,
      voidTarget: brawl() ? sukuna : null,
    });
    announce('领域展开 · 无量空处', '无限的情报灌入脑内——停滞。', '#9fd8ff', 200);
    sfx.domain();
  }
}
function gojoJ() {
  setCd('atk', gojo.cdMax.atk);
  const hx = gojo.x + gojo.facing * 34, hy = gojo.y - gojo.h / 2;
  slashes.push({ type: 'punch', x: hx, y: hy, dir: gojo.facing, t: 0, dur: 10, hitDone: {}, color: '#7ecbff' });
  sfx.melee();
}
function gojoBlink() {
  setCd('blink', gojo.cdMax.blink);
  const ss=gojo===A&&B&&B.spaceSlash;
  if(ss&&ss.aim&&ss.t>=ss.lockAt){
    const {cx,cy,ang}=ss.aim;
    ss.blinkFromLine=Math.abs(gojo.y-gojo.h/2-cy-(gojo.x-cx)*Math.tan(ang))<gojo.h/2;
  }
  blinkMove(220, 25, 100, '#8affd8', '瞬移');
}

// 冲刺型技能通用配置：虎杖悠仁「冲拳」/ 秤金次「突进拳」/ 伏黑甚尔「释魂刀」共用同一套冲刺机制
//   frames 帧数 × step px/帧 = 冲刺距离；全程无敌，命中击飞，每个目标只结算一次
//   knock 可单独覆盖击飞力度（甚尔＝冲拳的一半）；slash 命中时额外出一次斩击特效
const DASH_KIT = {
  yuji:   { frames: 16, step: 15, dmg: 60, type: 'yuji_q',
            knock: { vx: 26, vy: -13, stun: 30, mahoVx: 16, mahoStun: 30 },  // 冲拳命中：击飞 + 眩晕 0.5 秒
            hot: '#ff5a7a', warm: '#ffd0d0', ring: '#ff8a8a', hit: '#ff5a7a', spark: '#ff8a8a' },
  // 东堂葵「冲拳」：与虎杖同一套冲刺（16×15=240px / 60伤害 / 击飞+0.5秒眩晕），
  // 只是配色换成东堂的暖橙；伤害类型用独立的 todo_e，避免魔虚罗把它当成虎杖的 yuji_q 去适应。
  todo:   { frames: 20, step: 10, dmg: 150, type: 'todo_e',
            knock: { vx: 4, vy: 0, stun: 30, mahoVx: 4, mahoStun: 30 },
            hot: '#efbc89', warm: '#fff0d8', ring: '#efbc89', hit: '#efbc89', spark: '#ffe0b0' },
  hakari: { frames: 16, step: 15, dmg: 82, type: 'hakari_e',
            hot: '#2fd06a', warm: '#d6ffe6', ring: '#5aff9a', hit: '#3aff8a', spark: '#8affb8',
            knock: { vx: 13, vy: -6.5, stun: 23, mahoVx: 8, mahoStun: 15 },  // 击飞减半（与甚尔一致）
            mult: (g) => (g.jackpot > 0 ? 1.3 : 1) },                    // 大奖期间威力提升
  toji:   { frames: 8,  step: 15, dmg: 92, type: 'toji_e',               // 距离减半：8 × 15 = 120px
            hot: '#e8e8e8', warm: '#ffffff', ring: '#dfe4ff', hit: '#e8e8e8', spark: '#c8d4ff',
            knock: { vx: 13, vy: -6.5, stun: 23, mahoVx: 8, mahoStun: 15 },  // 击飞减半
            slash: 'tojiSlash', noAdapt: true,
            mult: () => (sukuna.phase === 1 ? 1.3 : 1) },                // 对受肉体伤害更甚
};
function dashKit() { return DASH_KIT[gojo.key] || null; }
function dashImpactFx(x, y, dir, k) {
  doShake(14); doFlash('#ffffff', .24); slowmo = 0.3;
  fxRings.push({ x: x, y: y, t: 0, dur: 22, r0: 8, r1: 152, color: '#ffffff', w: 6 });
  fxRings.push({ x: x, y: y, t: 0, dur: 26, r0: 4, r1: 112, color: k.hit, w: 8 });
  for (let i = 0; i < 42; i++) {
    const a = rand(-1.15, 1.15), spd = rand(3, 15);
    particles.push({
      x: x + rand(-6, 6), y: y + rand(-12, 12),
      vx: dir * Math.cos(a) * spd, vy: Math.sin(a) * spd - 1.5,
      t: 0, life: rand(16, 38), color: rnd() < 0.55 ? '#ffffff' : k.spark, size: rand(2, 6)
    });
  }
  sfx.purpleHit();
}
