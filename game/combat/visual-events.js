// 只在完成战斗帧时产生一次。包括会影响后续步速的成剑顿帧。
function tickFighterEffects(g) {
  const {x,y}=g;
  if (g.key==='yuta') rikaAnimOf(g).st.face=g.facing;
  if (g.key==='higuruma') {
    if (g.eWind>0 && frame%3===0) burst(x+g.facing*6,y-g.h-52,2,'#ffd76a',5,22);
    if (g===A && g.qWind>0 && 1-g.qWind/Q_WIND>.55 && frame%2===0) {
      burst(x+g.facing*40,y-g.h+30,2,'#ffd76a',6,16);
    }
  }
  if (!(g.charging>0)) return;
  const prog = 1 - g.charging / (g.chargeMax || 85);
  const cx0 = x + g.facing * 56, cy0 = y - g.h / 2;
  // ---------- 乙骨忧太：按当前蓄的术式给不同的聚气演出 ----------
  if (g.key === 'yuta') {
    const dir = g.facing;
    const mx = x + dir * 46, my = y - g.h * 0.55;
    // 终结技「纯爱大炮」：咒力向环抱的掌心聚拢，凝成一发炮
    if (g.chargeSkill === 'r') {
      if (frame % 2 === 0) {
        const a0 = rnd() * Math.PI * 2;
        const r0 = rand(70, 150) * (1 - prog * 0.5);
        const px0 = mx + Math.cos(a0) * r0, py0 = my + Math.sin(a0) * r0 * 0.8;
        const d0 = Math.max(1, Math.hypot(mx - px0, my - py0)), sp0 = d0 / 8;
        particles.push({
          x: px0, y: py0, vx: (mx - px0) / d0 * sp0, vy: (my - py0) / d0 * sp0,
          t: 0, life: 10, color: rnd() < 0.5 ? '#c07aff' : '#f0dcff', size: rand(2, 5)
        });
      }
      return;
    }
    const kind = g.yutaCast;
    if (kind === 'kotodama') {
      // 被吸过来的空气细屑
      if (frame % 3 === 0) {
        const a0 = rnd() * Math.PI * 2, d0 = rand(52, 96);
        particles.push({
          x: mx + Math.cos(a0) * d0 * dir, y: my + Math.sin(a0) * d0 * 0.8,
          vx: (mx - (mx + Math.cos(a0) * d0 * dir)) * 0.05 * -1, vy: -0.6 - prog,
          t: 0, life: 12, color: '#ffffff', size: rand(1.5, 3)
        });
      }
      return;
    }
    if (kind === 'usorodan') {
      // 被吸过去的尘：证明这里有个看不见的东西
      if (frame % 3 === 0) {
        const a0 = rnd() * Math.PI * 2, d0 = rand(40, 90);
        particles.push({
          x: mx + Math.cos(a0) * d0, y: my + Math.sin(a0) * d0 * 0.8,
          vx: (mx - (mx + Math.cos(a0) * d0)) * 0.05, vy: (my - (my + Math.sin(a0) * d0 * 0.8)) * 0.05,
          t: 0, life: rand(10, 20), color: '#ffffff', size: rand(1.2, 2.4)
        });
      }
      return;
    }
    // 雅各布天梯：吟唱 —— 天顶聚起一团金光，六颗光点绕着它转，光索还没落下来
    // 场上有魔虚罗时，它头顶也会同步出现同样的聚光
    if (kind === 'jaki') {
      const gy = 44;
      const spots = [];
      if (sukuna && isFinite(sukuna.x)) spots.push(sukuna.x);
      if (mahoraga && mahoraga.alive && isFinite(mahoraga.x)) spots.push(mahoraga.x);
      if(agitoTarget())spots.push(agitoTarget().x);
      if (!spots.length) spots.push(x);
      if (frame % 3 === 0) {
        for (const tx of spots) {
          const a = rnd() * Math.PI * 2;
          particles.push({
            x: tx + Math.cos(a) * rand(40, 90), y: gy + Math.sin(a) * rand(14, 40),
            vx: -Math.cos(a) * 1.6, vy: -Math.sin(a) * 1.0 - 0.4, t: 0, life: 14,
            color: rnd() < 0.5 ? '#ffe9a8' : '#fffdf2', size: rand(1.5, 3)
          });
        }
      }
      return;
    }
  }
  // ---------- 日车宽见：处刑人之剑「凝聚成形」 ----------
  // 平时手上没有剑。按下 F 之后：手心先聚出咒力核心 → 金色咒力从四面八方汇入 →
  // 四条剑臂由暗到亮依次凝出 → 全部凝成的一瞬间成剑（闪光 + 震屏），随即冲刺刺击。
  if (g.key === 'higuruma') {
    const dir = g.facing;
    const swx = x + dir * 22, swy = y - g.h / 2;   // 与刺击时的持剑位置一致
    // 2) 凝聚：金色咒力从四周被吸向剑心
    if (frame % 2 === 0) {
      const a0 = rnd() * Math.PI * 2;
      const r0 = rand(54, 118) * (1 - prog * 0.45);
      const px0 = swx + Math.cos(a0) * r0, py0 = swy + Math.sin(a0) * r0 * 0.8;
      const d0 = Math.max(1, Math.hypot(swx - px0, swy - py0)), sp0 = d0 / 9;
      particles.push({
        x: px0, y: py0, vx: (swx - px0) / d0 * sp0, vy: (swy - py0) / d0 * sp0,
        t: 0, life: 10, color: rnd() < 0.5 ? '#ffd76a' : '#fff6d2', size: rand(2, 4)
      });
    }
    const arms = execSwordArms(false);
    const armK = Math.max(0, Math.min(4, ((prog - 0.2) / 0.72) * 4));
    // 4) 一条臂凝完炸一次星光；四条全部凝完 = 成剑瞬间
    if (prog < 0.12) g.higuArm = 0;
    const armDone = Math.floor(armK + 1e-6);
    if (armDone > (g.higuArm || 0)) {
      for (let i = g.higuArm || 0; i < armDone && i < arms.length; i++) {
        const tp = arms[i].tip;
        burst(swx + dir * tp[0], swy + tp[1], 7, '#ffe9a8', 7, 30);
      }
      g.higuArm = armDone;
      if (armDone >= arms.length) {                // 剑成：闪光 + 震屏 + 金色冲击环
        doFlash('#fff4d0', .42); doShake(11); slowmo = 0.4;
        fxRings.push({ x: swx, y: swy, t: 0, dur: 22, r0: 6, r1: 152, color: '#ffe9a8', w: 6 });
        fxRings.push({ x: swx, y: swy, t: 0, dur: 16, r0: 4, r1: 96, color: '#ffffff', w: 4 });
        for (let i = 0; i < 26; i++) {
          const a1 = rnd() * Math.PI * 2, s1 = rand(2, 8);
          particles.push({
            x: swx, y: swy, vx: Math.cos(a1) * s1, vy: Math.sin(a1) * s1 * 0.8 - 1,
            t: 0, life: rand(14, 30), color: rnd() < 0.5 ? '#ffe9a8' : '#ffffff', size: rand(2, 5)
          });
        }
        floater(swx, swy - 46, '剑 · 凝 成', '#ffe9a8', 20);
        sfx.clash();
      }
    }
    if (frame % 3 === 0) burst(swx, swy, 1, '#ffd76a', 5, 22);
    return;
  }
  // ---------- 伏黑甚尔：从体内咒灵取出咒具 ----------
  if (g.key === 'toji') {
    if (frame % 4 === 0) burst(cx0, cy0, 2, '#ffffff', 6, 22);
    return;
  }
  // ---------- 两面宿傩 ----------
  // F「开」：掌心拢起一点火种，火舌绕着打转（真正的火箭要蓄满才发）
  if (g.key === 'ryomen' && g.chargeSkill === 'f') {
    const mx = x + g.facing * 46, my = y - g.h * 0.52;
    if (frame % 2 === 0) {                               // 被火种吸进去的飞灰
      const a1 = rnd() * Math.PI * 2, d1 = rand(34, 78);
      const sx1 = mx + Math.cos(a1) * d1, sy1 = my + Math.sin(a1) * d1 * 0.7;
      particles.push({
        x: sx1, y: sy1, vx: (mx - sx1) * 0.09, vy: (my - sy1) * 0.09 - 0.35,
        t: 0, life: 12, color: rnd() < 0.5 ? '#ffb04a' : '#fff0c8', size: rand(1.8, 3.6)
      });
    }
    return;
  }
  // Q「解」：只蓄气，不提前露线 —— 手里拢一团越来越亮的白光，头顶报「解 × N」
  if (g.key === 'ryomen') {
    const hx1 = x + g.facing * 40, hy1 = y - g.h * 0.55;
    if (frame % 3 === 0) {                               // 被吸过去的空气光尘
      const a2 = rnd() * Math.PI * 2, d2 = rand(30, 84);
      const sx2 = hx1 + Math.cos(a2) * d2, sy2 = hy1 + Math.sin(a2) * d2 * 0.7;
      particles.push({
        x: sx2, y: sy2, vx: (hx1 - sx2) * 0.1, vy: (hy1 - sy2) * 0.1,
        t: 0, life: 10, color: '#ffe8e0', size: rand(1.2, 2.4)
      });
    }
    return;
  }
}

function tickBattleEffects() {
  tickFighterEffects(A);
  if (brawl() && B.hp>0) withCast({caster:B,target:A},()=>tickFighterEffects(B));
  if (bfBurst && bfBurst.t%3===0) bfBurst.bolts=makeBoltSet(bfBurst.x,bfBurst.y);
  if (frame%2===0) for (const p of projectiles) {
    if (p.type!=='chip' || !p.big) continue;
    const dir=Math.sign(p.vx)||1;
    particles.push({
      x: p.x - dir * rand(10, 46), y: p.y + rand(-16, 16),
      vx: -dir * rand(0.4, 1.8), vy: rand(-0.8, 0.8), t: 0, life: rand(16, 30),
      color: rnd() < 0.5 ? '#dfffe8' : '#ffe27a', size: rand(3, 6)
    });
  }
  if (frame%9===0) for (const v of jogoVents) {
    if (!v || v.fired) continue;
    const h=v.h, topY=GROUND-h;
    particles.push({
      x: v.x + rand(-6, 6), y: topY + h * 0.08,
      vx: rand(-0.5, 0.5), vy: -rand(0.5, 1.3), t: 0, life: rand(16, 30),
      color: rnd() < 0.5 ? "#ffca5a" : "#ff7a3a", size: rand(1.5, 3)
    });
  }
  if (frame%3===0) for (const hl of brawl() ? yutaHalo.concat(BW_LANE.halo) : yutaHalo) {
    if (hl.t<=0 || hl.t>=hl.dur) continue;
    const bx=hl.e ? hl.e.x : hl.x;
    particles.push({
      x: bx + rand(-46, 46), y: GROUND - rand(0, 16),
      vx: rand(-2.2, 2.2), vy: -rand(1.6, 4.2), t: 0, life: rand(16, 32),
      color: rnd() < 0.5 ? '#fff3c8' : hl.color, size: rand(2, 4)
    });
  }
}
