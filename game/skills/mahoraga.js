// ---------- 魔虚罗 · 技能 ----------
function mahoragaJ() {
  const g = gojo;
  if (g.swing > 0) return;          // 34 帧的挥击没播完之前不出第二下（巨体不连打、动画不会被切断）
  setCd('atk', g.cdMax.atk);
  g.swing = RIG_SWING_MAHO;
  g.mahoBasicPending = true;
  g.mahoBasicDir = g.facing;
}
function stepMahoSwing(g) {
  if (g.mahoBasicPending && (g.key !== 'mahoraga' || g.hp <= 0 || g.collapse > 0 || !g.swing)) g.mahoBasicPending = false;
  if (!(g.swing > 0)) return;
  g.swing = Math.max(0, g.swing - uraumeSlowRate(g));
  if (!g.mahoBasicPending) return;
  g.facing = g.mahoBasicDir;
  if (g.swing > RIG_SWING_MAHO * (1 - MAHO_CHOP_CONTACT)) return;
  g.mahoBasicPending = false;
  g.mahoBasicContactFrame = frame;
  if (!brawl()) { mahoragaBasicImpact(); return; }
  const cast = { caster:g, target:foeOfF(g) };
  const snap = brawlFxSnapshot();
  const run = () => withCast(cast, mahoragaBasicImpact);
  if (g !== A) withFoeLane(run); else run();
  brawlStampFx(snap,cast);
}
function mahoragaBasicImpact() {
  const g = gojo;
  instantStrike(104, J_DMG.mahoraga, 'mahoraga_atk', { tall: 120, basicKnockback: true });
  // 视觉斩击：hitDone 预置为已命中，避免和 instantStrike 重复结算
  slashes.push({
    type: 'punch', x: g.x + g.facing * 34, y: g.y - g.h * 0.6,
    dir: g.facing, t: 0, dur: 12, hitDone: { s: 1, m: 1 }, color: '#c9c2d8',
  });
  doShake(7); sfx.mahoAtk();
  fxRings.push({ x: g.x + g.facing * 44, y: GROUND - 6, t: 0, dur: 16, r0: 8, r1: 96, color: '#c9c2d8', w: 3 });
  burst(g.x + g.facing * 44, GROUND - 8, 18, '#e3dcee', 6, 34);
}
// Q：退魔之刃 —— 与虎杖「冲拳」同一套突进，冲刺距离减半（13 帧 × 15 = 195px），
//               但命中是魔虚罗级别的重击：极强的击飞 + 击退，敌人会被甩到很远
const MAHO_DASH = { frames: 13, step: 15, dmg: 120, type: 'mahoraga_q',
                    kvx: 34, kvy: -17, kstun: 52 };
function mahoragaQ() {
  const g = gojo;
  setCd('q', g.cdMax.q);
  const dir = g.facing;
  g.mDash = MAHO_DASH.frames; g.mDashDir = dir; g.mDashHits = [];
  g.blinkInvuln = Math.max(g.blinkInvuln, MAHO_DASH.frames + 8);   // 突进全程无敌
  g.vx = 0;
  burst(g.x - dir * 12, g.y - g.h / 2, 22, '#e3dcee', 8);
  fxRings.push({ x: g.x - dir * 16, y: g.y - g.h / 2, t: 0, dur: 16, r0: 4, r1: 54, color: '#c9c2d8', w: 4 });
  announce('退魔之刃', '「——斩。」', '#c9c2d8', 120);
  doShake(6); sfx.mahoBlade();
}
// E：气压冲击 —— 体感照「赫」来做（一颗飞出去的气团），但速度更快
//   贯穿全场：路径上的敌人全部被强力击飞并眩晕 1 秒，气团飞到屏幕边缘才消散
const MAHO_AIR = { spd: 15, r: 22, dmg: 180, kvx: 20, kvy: -9, kstun: 60, life: 130 };
function mahoragaE() {
  const g = gojo;
  setCd('e', g.cdMax.e);
  const owner = g, cast = CAST || null, dir = g.facing;
  announce('气压冲击', '「——」', '#c9c2d8', 110);
  floater(g.x, g.y - g.h - 30, '蓄力 · 气压冲击', '#c9c2d8', 15);
  // 40 帧蓄力：起手这一挥就锁住脚步（挥击动画 34 帧），动画结束即可恢复走位；
  // 放出来时按「施术那一刻」的朝向结算
  g.mLock = 40;                       // 蓄力整段定身：走 / 跳 / 别的出招都不生效
  sfx.mahoAirCharge();
  later(40, function () {
    if (!owner || owner.hp <= 0 || state !== 'play' || stormSkillLocked(owner,'q')) return;
    withCast(cast, function () {
      doShake(11); sfx.mahoAirBlast(); slowmo = 0.35;
      const y0 = owner.y - owner.h * 0.55;
      const ox = owner.x + owner.facing * 46;
      const adir = owner.facing;
      projectiles.push({
        type: 'mahoAir', x: ox, y: y0, vx: adir * MAHO_AIR.spd, vy: 0,
        r: MAHO_AIR.r, t: 0, life: MAHO_AIR.life, hitS: 0, hitM: 0,
        dir: adir, endX: adir > 0 ? W - 22 : 22, owner: owner,   // 贯穿全屏，飞到边缘才散
      });
      burst(ox, y0, 30, '#e3dcee', 8, 46);
      fxRings.push({ x: ox, y: y0, t: 0, dur: 22, r0: 12, r1: 132, color: '#e3dcee', w: 5 });
    });
  });
}
function mahoragaF() {
  const g = gojo;
  if (!g.mahoAdapt) {
    floater(g.x, g.y - g.h - 30, '万象适应 · 当前没有正在解析的术式', '#c9b878', 14);
    return;
  }
  setCd('f', g.cdMax.f);
  g.mahoAdapt.t += 300;
  announce('万象适应', '「——解析，加速。」', '#c9b878', 140);
  floater(g.x, g.y - g.h - 36, '适应进度 +5 秒', '#ffe28a', 16);
  for (let i = 0; i < 24; i++) {
    const a2 = rand(-Math.PI, Math.PI);
    particles.push({
      x: g.x + Math.cos(a2) * 30, y: g.y - g.h / 2 + Math.sin(a2) * 34,
      vx: Math.cos(a2) * rand(1, 3), vy: Math.sin(a2) * rand(1, 3) - 1, t: 0, life: rand(16, 30),
      color: rnd() < 0.5 ? '#c9b878' : '#ffffff', size: rand(1.6, 4),
    });
  }
  sfx.adapt();
}
function mahoragaR() {
  const g = gojo;
  if (!mahoRReady(g)) return;   // _useSkillRaw 已拦，这里兜底
  if (g.mFinal > 0) return;     // 已经在蓄了
  setCd('r', g.cdMax.r);
  g.mFinal = 180;               // 3 秒蓄力：全程无敌（每帧续期），到点自动落下终焉
  g.swing = 0;
  announce('终 焉 · 蓄 力', '「——全部，都看穿了。」', '#ffe28a', 200);
  sfx.mahoAirCharge();
  floater(g.x, g.y - g.h - 46, '终焉 · 蓄力 3 秒（全程无敌）', '#ffe28a', 17);
  fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 26, r0: 6, r1: 120, color: '#ffe28a', w: 4 });
}
// 蓄力满 3 秒后落下：原先的整套演出（切屏 + 无视一切免死的清除）
function mahoragaFinalRelease(g) {
  const foe = brawl() ? foeOfF(g) : (sukuna && sukuna.hp > 0 ? sukuna : null);
  const cx = foe ? foe.x : g.x + g.facing * 240;
  const cy = foe ? foe.y - foe.h / 2 : g.y - g.h / 2;
  // 演出 = 玩家宿傩「空间斩」同款：定格 → 一条斜线把整块画面切成两半、错开再合拢，
  // 切口白热、中缝漆黑；6 帧后这一斩才真正落下（见下方 pending）。
  ryoDim = { t: 0, dur: 56, cx, cy, ang: rand(0.62, 1.02) * (rnd() < 0.5 ? -1 : 1) };
  announce('完全适应 · 终焉', '「——全部，都看穿了。」', '#ffe28a', 240);
  doFlash('#ffffff', .7); doShake(24); slowmo = 0.22;
  sfx.mahoFinal();
  burst(cx, cy, 44, '#ffffff', 10, 66);
  fxRings.push({ x: cx, y: cy, t: 0, dur: 30, r0: 8, r1: 240, color: '#ffffe0', w: 5 });
  pending.push({
    t: 6, cast: CAST || null,
    fn: function () {
      // 不可回避、不可抵御：绕过一切免死 / 无敌 / 锁血，直接清空目标
      if (brawl()) {
        const f = foeOfF(g);
        if (!f || f.hp <= 0) return;
        f.blinkInvuln = 0; f.fateInvuln = 0; f.jpWardT = 0; f.ryoWardT = 0;
        f.shieldReady = false; f.amberWardT = 0;
        f.hp = 0;
        burst(f.x, f.y - f.h / 2, 60, '#ffffff', 10, 80);
        floater(f.x, f.y - f.h - 30, '终 焉', '#ffffff', 24);
        brawlOnKo(f);
      } else if (sukuna && sukuna.hp > 0) {
        const t = sukuna;
        t.transforming = false; t.spaceLock = false;
        t.healPool = 0;
        if(window.Dec24)Dec24.hit(t.hp);
        if(window.ActivityProgress)ActivityProgress.hit(t.hp);
        BATTLE.dealt += Math.max(0, t.hp);
        t.hp = 0;
        burst(t.x, t.y - t.h / 2, 90, '#ffffff', 12, 90);
        fxRings.push({ x: t.x, y: t.y - t.h / 2, t: 0, dur: 30, r0: 10, r1: 260, color: '#ffffff', w: 8 });
        floater(t.x, t.y - t.h - 40, '终 焉', '#ffffff', 26);
        onSukunaDeath();
      }
    },
  });
}
function mahoragaBlink() {
  const g = gojo;
  setCd('blink', g.cdMax.blink);
  blinkMove(210, MG.blinkInv, 60, '#c9c2d8', '神速');
}
