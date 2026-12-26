// ---------- 物理 ----------
// ---------- 激光站姿：冲击波 / 纯爱大炮一律在地面释放 ----------
// 起手瞬间把炮手压回地面（空中按下也不允许浮空开炮），蓄力与释放期间再由
// physics 每帧钉住：两道炮口的离地高度因此恒等，对波的撞击点才不会忽高忽低。
function beamStance(g) {
  if (!g) return;
  // 空中起手：不给「瞬移落地」，而是从这一帧开始急坠（physics 每帧压 46px），
  // 落地才真正开炮 —— 26 帧的蓄力足够从最高点砸下来，观感也更像「扎稳马步」。
  if (g.y < GROUND - 2) { g.vy = Math.max(g.vy, 26); g.onGround = false; g._beamDrop = true; }
}
// 蓄力激光中 / 光束在场上：这一位必须贴地
function beamGroundLock(e) {
  if (!e) return false;
  if (e.charging > 0 && e.chargeSkill === 'r' && (e.key === 'kashimo' || e.key === 'yuta' || e.key === 'geto')) return true;
  return !!(beamOf(e, 'amber') || beamOf(e, 'purity') || beamOf(e, 'geto'));
}
// 魔虚罗体重参数：落地更快（重力更沉），给个终速免得一帧穿屏
const MAHO_LAND = {
  grav: 1.12,         // 重力（普通角色 0.8）：落地更快，同时跳跃高度略高于普通角色
  vMax: 32,           // 终速
};
function battleX(e,x,flat){
  const storm=e===A && B && Kamutoke.active(B);
  const extra=storm?storm.extra:0;
  return clamp(x,30-extra,(flat?W-30:duelRight(30))+extra);
}
function physics(e) {
  if (e.chosoBeam) e.vx = 0;
  if (uraumeFallFrozen(e) || yukiGarudaRestrained(e)) return;
  if (e.todoBroSequence || e.todoDuelCaught) { e.vx = e.vy = 0; return; }
  if (miwaActionLocked(e)) { e.vx = e.vy = 0; return; }
  const bluePull = e.bluePullFrame === frame - 1 ? e.bluePullX : 0;
  if (naoyaRushLocked(e) || naoyaRushCaught(e)) { e.vx = e.vy = 0; return; }
  if (brawlVoidLocked(e)) {
    e.vx = 0;
    e.mgRide = null;
  }
  // 伏黑惠抓着鵺飞行：位置由鸟带着走，这里整段接管（不加重力、不判落地）
  if (e.mgRide) { mgNueRidePhysics(e); return; }
  // 魔虚罗（玩家）：体重更大 —— 重力更沉、坠落更快，上限给个终速免得一帧穿屏
  const mahoFast = (typeof gojo !== 'undefined' && e === gojo && e.key === 'mahoraga');
  e.vy += mahoFast ? MAHO_LAND.grav : GRAV;
  if (mahoFast && e.vy > MAHO_LAND.vMax) e.vy = MAHO_LAND.vMax;
  // 激光的蓄力 / 释放期间：站定 + 贴地（被击飞也不许飘起来开炮）。
  // 走位在这里统一清零 —— 光束推进早于 AI 决策，光靠光束自己写 vx = 0
  // 会被后面 fighterAI / brawlApproach 重新赋值，出现「一边开炮一边横着走」。
  const beamHold = beamGroundLock(e);
  if (beamHold) e.vx = 0;
  e.vx += bluePull;
  // 处在穿雷电流里的目标：移动速度减半（slowT 由电流每帧续期）
  // 漏瑚领域里的目标：移速 ×0.7（jogoSlowT 由领域每帧续期）
  let mv = 1;
  if (e.slowT > 0) { e.slowT--; mv *= 0.5; }
  if (e.jogoSlowT > 0) { e.jogoSlowT--; mv *= JOGO.rSlow; }
  if (e.mgSlowT > 0) { e.mgSlowT--; mv *= MG.rSlow; }   // 嵌合暗翳庭：敌人移速 ×0.5
  // 「牵引苍」（五条悟的吸球）：球内的敌人移速 ×0.5，hySlow 由球每帧续期。
  // 这条以前单独写在 brawlApproach() 里给走速乘 0.5 —— 而那条路只有通用 AI 走，
  // BRAWL / 怀玉篇的 BOSS（甚尔 → tbossAI 第 ⑧ 段）完全绕开了它，于是暴君免疫减速。
  // 收进 physics 的位移缩放后，和 slowT / jogoSlowT / mgSlowT 同一套，谁都跑不掉。
  if (e.hySlow > 0) { e.hySlow--; mv *= 0.5; }
  e.x += e.vx * mv;
  const yPrev = e.y;
  e.y += e.vy;
  if (beamHold) {
    if (e.y < GROUND) { e.y = Math.min(GROUND, e.y + 46); e.vy = 0; }
    if (e.y >= GROUND && e._beamDrop) {              // 砸地那一下：脚下一圈尘环
      e._beamDrop = false;
      fxRings.push({ x: e.x, y: GROUND, t: 0, dur: 14, r0: 6, r1: 96, color: '#e9dcff', w: 3 });
      burst(e.x, GROUND - 4, 8, '#efe6ff', 3, 14);
    }
  }
  // 「捌」收刀的甩飞：飞行段水平速度不衰减 —— 真实抛物线的水平分量本来就是匀速的。
  // 靠初速硬顶会让第一帧像瞬移（要飞 240px 得 34px/帧），所以改成整段匀速、落地即收。
  if (e.ryoThrow > 0) e.ryoThrow--; else e.vx *= 0.86;
  // 怀玉篇 BOSS 场地：三块单向穿透平台（下往上穿过去，上往下会站住）。
  // 只在剧情对战里参与碰撞 —— hyDuelOn 为假或 TBOSS_PLATS 为空时这段等于不存在
  // （退出对战回故事模式时必须彻底失效，否则宿傩/魔虚罗会被天上的石板接住）。
  // 主动下板：这几帧无视平台顶面，直接穿下去（S / ↓ / 摇杆下滑）
  const thru = (e.dropThru || 0) > 0;
  if (thru) e.dropThru--;
  if (hyDuelOn && TBOSS_PLATS.length && !thru) {
    // 走出平台边缘就掉下去（保留 y，让重力接管）
    if (e.onGround && e.platY !== undefined && !e.uraumePlatform) {
      let still = false;
      for (const p of TBOSS_PLATS) {
        if (Math.abs(e.y - p.y) < 2 && e.x >= p.x - 10 && e.x <= p.x + p.w + 10) { still = true; break; }
      }
      if (!still) { e.onGround = false; e.platY = undefined; }
    }
    // 下落中且这一帧的轨迹跨过平台顶面 → 站上去
    if (!e.onGround && e.vy >= 0) {
      for (const p of TBOSS_PLATS) {
        if (e.x < p.x - 8 || e.x > p.x + p.w + 8) continue;
        if (yPrev <= p.y + 1 && e.y >= p.y) {
          e.y = p.y; e.vy = 0; e.onGround = true; e.platY = p.y;
          break;
        }
      }
    }
  }
  if (e.y >= GROUND) {
    e.y = GROUND; e.vy = 0; e.onGround = true; e.platY = undefined;
    if (e.ryoThrow > 0) e.ryoThrow = 0;
  } else if (e.platY === undefined) e.onGround = false;
  // 魔虚罗：二段跳滞空期间脚下挂金色光环
  if (mahoFast && !e.onGround && e.jumps >= 2 && frame % 5 === 0) {
    fxRings.push({ x: e.x, y: e.y + 2, t: 0, dur: 14, r0: 12, r1: 40, color: '#ffd76a', w: 2.5 });
  }
  // 魔虚罗：落地有分量 —— 脚下一圈尘环 + 轻微震屏，显得笨重沉稳
  if (mahoFast) {
    if (!e.onGround) e._mAir = true;
    else if (e._mAir) {
      e._mAir = false;
      fxRings.push({ x: e.x, y: GROUND - 2, t: 0, dur: 16, r0: 8, r1: 86, color: '#c9c2d8', w: 3 });
      burst(e.x, GROUND - 4, 10, '#cfc7bd', 4, 18);
      doShake(3); sfx.mahoStep();
    }
  }
  // 行走动画：相位跟着水平位移走，站着不动就停
  // walkPose 的相位是 T*2π*1.5：0.0034 在满速下约 43 帧一个完整步幅（≈2.8 步/秒），
  // 跟角色 4.6~5.2 的移速大致对得上；再快就成抽搐了，再慢脚会滑
  if (e.onGround && Math.abs(e.vx) > 0.55) e.walkT = (e.walkT || 0) + Math.abs(e.vx) * 0.0034;
  e.x = battleX(e,e.x);
}
