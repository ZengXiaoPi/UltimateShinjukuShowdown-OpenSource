// ============================================================================
// ============ 两面宿傩 · 诅咒之王（玩家可操作）=============
// ============================================================================
const RYO = {
  // ---- Q · 解（蓄力增幅）----
  qDmg: 20,                            // 每道黑色切割线 20 伤害（7 道满打 140）
  qCd: 300,                            // 5 秒冷却
  qChargeMax: 30,                      // 最多蓄 0.5 秒，蓄力期间可以正常走位
  qTiers: [[0, 2], [10, 4], [22, 7]],  // 分段释放：0.17 秒内 2 道 / 0.37 秒 4 道 / 0.5 秒满蓄 7 道
  qMaxCuts: 7,                         // 满蓄 7 道
  // ---- Q · 空间斩（诅咒之王的强化形态，只在致命伤后的 8 秒窗口里出现）----
  spaceDmg: 800,                       // 800 伤害，必定命中
  spacePenalty: 180,                   // 代价：所有主动技能冷却永久 +3 秒（可叠加，不含普攻与瞬移）
  // 乱斗专用：剧情里「必定命中」的 800 在 3v3 里几乎等于强制一换一，
  // 改成「带预警、可以躲」—— 斩下前先亮一小段红带，走出红带才能躲开。
  spaceWarn: 18,                        // 预警帧数（0.3 秒）：只够反应一下，来不及横向跑出去
  spaceHalfW: 92,                       // 预警斩带的半宽（沿法线量）：身体中心移出这条带就算躲开
                                        // （横着走要挪 halfW/sin(ang) ≈ 106~135px，0.3 秒只挪得动 ~105px ——
                                        //   仍然差一点，所以横向闪基本走不掉，主要靠瞬移 / 无敌 / 庇护）
  spaceMissStun: 120,                   // 斩空 / 被挡下：施术者力竭硬直 2 秒
  // ---- E · 捌（踏步擒拿）----
  eDmg: 10,                            // 每道近身斩击 10 —— 12 刀合计 120
  eStep: 100,
  eHandOff: 52,                        // 抓起后敌人被按在身前这个距离上（相对施术者）
  eHold: 60,                           // 控住 1 秒（抓取期间施术者无敌）
  eGrabEvery: 5,                       // 1 秒里砍 12 刀 → 每 5 帧一刀（原来 7.5 帧）
  eGrabDur: 8,                         // 单道刀光的滞留帧数（原来 11，收得更快）
  eDaze: 60,                           // 收刀甩飞后追加 1 秒眩晕（不还手、不走位）
  // ---- F · 开 ----
  fDmg: 320, fSpeed: 12,
  fFireDur: 180,                       // 地面火海持续 3 秒
  burnDmg: 20, burnTick: 60,           // 灼烧：每秒 20 点
  // ---- R · 伏魔御厨子 ----
  shrineDur: 480,                      // 领域持续 8 秒
  shrineEvery: 40,                     // 每 0.67 秒一轮「解」（原来 20 帧一轮，密到看不清）
  shrineCuts: 3,                       // 每轮 3 道一起落（一轮之内同时出现，不分先后）
  shrineDmg: 25,                       // 每道 25，12 轮全中共 900 基础伤害
  // ---- 被动 · 诅咒之王 ----
  fatalWard: 60,                       // 之后的 1 秒：无敌 + 免控
  fatalSpaceDur: 480,                  // 「解」→「空间斩」的窗口 8 秒，过时变回「解」
  rctPerSec: 5,                        // 反转术式：每秒 5 点
};
// 地面火海（「开」掠地留下的火焰）：故事模式与乱斗共用
let fugaFires = [];
// ---------- BOSS 宿傩 · 追加技「灶·开」（只对魔虚罗） ----------
// 整片战场点着：横贯全屏的一条粗红线，纵向全程跟着魔虚罗（跳起来线就抬、落地线就落），
// 蓄力 3 秒、发射前 0.5 秒锁定；放出去是横扫全屏的火斩，1000 直伤 + 全场地火 10 秒（每秒 120）
const FUGA_BOSS = { aim: 180, lockAt: 150, dmg: 1000, fireDur: 600, fireDmg: 120, band: 34 };
let fugaBoss = null;    // { t, y, locked }：预警红线的纵向位置
let fugaBeam = null;    // { y, t, dur }：放出去之后留在画面上的火斩残影
// 正在进行中的「捌」擒拿（故事 / 乱斗共用，双方都可能抓人）
let ryoGrabs = [];
// 空间斩的「把画面切成两半」演出（渲染层用）
let ryoDim = null;
// 乱斗「空间斩」的预警带：{ cast, caster, target, x, halfW, t, dur, cx, cy }
let spaceWarns = [];

// ---------- 被动 · 诅咒之王 ----------
// 致命伤免死（见 playerHit）会同时拉开一个 8 秒窗口：这段时间 Q 从「解」变成「空间斩」，
// 窗口一开就把 Q 的冷却清零，随时可以斩；8 秒内没斩出去就作废，自动变回「解」。
function ryoSpaceUp(f) { return !!f && f.key === 'ryomen' && f.ryoAwakeT > 0; }
function ryoSpaceTick(f) {
  if (!f || f.key !== 'ryomen' || f.ryoAwakeT <= 0) return;
  if (--f.ryoAwakeT === 0 && f.hp > 0) {
    floater(f.x, f.y - f.h - 44, '空间斩 · 到期 —— 变回「解」', '#9fd8ff', 14);
    sfx.blocked();
  }
}
function ryoSpaceTickAll() { ryoSpaceTick(A); ryoSpaceTick(B); }
// 免控：诅咒之王的 1 秒窗口里，束缚 / 定身 / 麻痹 / 硬直 / 停滞 / 减速 / 捌的擒拿一律无效。
// 挂上来的那一帧就被这里抹掉，所以只会闪一下「免 控」。
function ryoClearControl(f) {
  if (!f) return;
  const had = f.bind || f.paralyze || f.kotodamaLock || f.stun || f.beamLock
    || f.domainStun || f.slowT || f.daze || f.ryoHeld || f.redPin || f.ripperLock;
  f.bind = 0; f.paralyze = 0; f.kotodamaLock = 0;
  f.stun = 0; f.beamLock = 0; f.domainStun = 0; f.slowT = 0; f.daze = 0;
  f.ryoHeld = 0; f.redPin = 0; f.ripperLock = 0;
  ryoBreakGrab(f);                       // 被「捌」抬在半空：当场挣脱，落回地面
  return had;
}
// 从「捌」的擒拿里把人摘出来（不甩飞、不补伤害，只是松手）
function ryoBreakGrab(v) {
  for (let i = ryoGrabs.length - 1; i >= 0; i--) {
    const gr = ryoGrabs[i];
    if (gr.caster === v) {                       // 挣脱的是施术者：这把抓取直接作废
      const t = gr.target;
      if (t) { t.ryoHeld = 0; t.vy = 0; if (!t.onGround && t.y > GROUND - 60) { t.y = GROUND; } }
      ryoGrabs.splice(i, 1);
      continue;
    }
    if (gr.target !== v) continue;
    if (gr.caster) { gr.caster.ryoHeld = 0; gr.caster.ryoEHold = 0; }
    v.ryoHeld = 0; v.vy = 0; v.onGround = true; v.y = GROUND;
    ryoGrabs.splice(i, 1);
  }
}
// 技能格里显示的名字（空间斩窗口内 Q 变「空间斩」）
function ryoSkillName(f, slot) {
  if (!f || f.key !== 'ryomen') return null;
  if (slot === 'q') return ryoSpaceUp(f) ? '空间斩' : '解';
  return null;
}
// 自己的伏魔御厨子是否正在展开（领域期间 R 本身不计冷却）
function ryoShrineUp(f) {
  if (!f) return false;
  for (const d of domains) if (d.type === 'shrine' && d.owner === f && !d.collapsing) return true;
  return false;
}
// 流血 / 灼烧的通用挂载（乙骨袈裟斩与宿傩「捌」共用同一套跳伤框架）
function applyBleedTo(e, kind, silent) {
  if (!e) return;
  e.bleedT = 0;
  e.bleedTicks = YUTA_BLEED_TICKS;
  e.bleedKind = kind || 'yuta';
  e.bleedSilent = !!silent;
  floater(e.x, e.y - e.h - 44, '流 血', '#ff5a6a', 16);
  for (let i = 0; i < 18; i++) {
    const a = rnd() * Math.PI * 2, sp = rand(1.5, 6);
    particles.push({
      x: e.x + rand(-16, 16), y: e.y - e.h / 2 + rand(-20, 20),
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.4, t: 0, life: rand(16, 34),
      color: rnd() < 0.5 ? '#8a0018' : '#c41030', size: rand(2, 5)
    });
  }
}
// Q · 解：按住蓄力，松手（或蓄满 0.5 秒）一次斩出全部切割线
function ryoQ() {
  const g = gojo;
  if (ryoSpaceUp(g)) { ryoSpaceSlash(); return; }       // 致命伤后的窗口内：直接放「空间斩」
  g.ryoQT = 0;
  startCharge('q', RYO.qChargeMax, '解',
    '按住 ' + keyLabel('q') + ' 蓄力，松手即斩 —— 0.5 秒蓄满，最多 7 道，蓄力时可自由移动。', '#ff8a5a');
}
// 当前蓄力对应几道：分段释放 —— 短蓄也有回报，不必次次赌满
//   0 ~ 9 帧（0.17 秒内）→ 2 道
//   10 ~ 21 帧（0.37 秒）→ 4 道
//   22 帧以上（满蓄 0.5 秒）→ 7 道
function ryoQCutCount(f) {
  const t = f.ryoQT || 0;
  let n = 2;
  for (let i = 0; i < RYO.qTiers.length; i++) {
    if (t >= RYO.qTiers[i][0]) n = RYO.qTiers[i][1];
  }
  return clamp(n, 1, RYO.qMaxCuts);
}
function ryoQRelease() {
  const g = gojo;
  const n = ryoQCutCount(g);
  g.ryoQT = 0;
  setCd('q', g.cdMax.q);
  // 分批出场：每批 2 道同时亮，7 道读成 2 / 2 / 2 / 1（批间隔 6 帧，约 0.3 秒切完）
  // 角度不再等分：每批一道主角度、另一道与它近乎十字交叉，批与批之间尽量错开
  // 交点偏移 ±55 —— 会漏掉一两道，就是要这种「乱刀」的感觉
  ryoCuts(n, brawl() ? RYO.qDmg : 25, {
    group: 2, step: 3, dur: 26, slice: true,
    jitter: 55, hitR: 42, angJitter: 0.22,
  });
  sfx.cut();
  doShake(3 + n);
}
// 斩出 n 道贯穿全场的黑色切割线：角度错开、交点偏移 —— 像一张乱刀网罩下去
// 斩击不是一道一道平均出场，而是**分批**亮起：每 group 道为一批同时压下，
// 所以 7 道会读成 2 / 2 / 2 / 1（「解」），领域则是整批 3 道一起落。
// 伤害在每道各自「亮起」的那一帧结算（见 tickSlashes 里的 ryoCut 分支）。
// opts: { group 每批几道同时亮, step 每道占几帧（批间隔 = step × group）, dur 存活帧,
//         slice 是否做空间错位, muteChance 隐藏伤害数字的概率,
//         spread 批内铺开的总弧度, angJitter 角度额外抖动, jitter 交点偏移半径,
//         hitR 命中判定半径, dmgType 伤害归类 }
function ryoCuts(n, dmg, opts) {
  opts = opts || {};
  const g = gojo, t = sukuna;
  const live = !!(t && t.hp > 0);
  const cx = live ? t.x : g.x + g.facing * 220;
  const cy = live ? (t.y - t.h / 2) : (g.y - g.h / 2);
  const cast = CAST;
  const step = opts.step === undefined ? 3 : opts.step;
  const group = Math.max(1, opts.group || 1);
  const spread = opts.spread === undefined ? Math.PI : opts.spread;
  const jitter = opts.jitter === undefined ? 22 : opts.jitter;
  const angJit = opts.angJitter === undefined ? 0.11 : opts.angJitter;

  // ① 分批：7 道 → 2 / 2 / 2 / 1；3 道 → 3（领域一次压下三道）
  const batches = [];
  for (let left = n; left > 0; left -= group) batches.push(Math.min(group, left));

  // ② 角度：以前把 π 按道数等分，每道间隔一模一样，看着像一把折扇。
  //    现在每批先定一组「批内交叉」的相对角（两道 → 近乎十字，三道 → 三叉），
  //    再抽若干候选主角度，挑「所有刀里最挤的那一对」最松的一个 —— 于是整组刀既不排队、
  //    也不会撞成近乎平行（那会看着像同一刀画了两遍）。
  const usedAng = [];                     // 已经用掉的「实际刀角」（按模 π 计）
  const near = (a, b) => { const d = Math.abs(a - b) % Math.PI; return Math.min(d, Math.PI - d); };
  const gapOf = (a) => { let g = Math.PI; for (const u of usedAng) g = Math.min(g, near(a, u)); return g; };
  const offsetsFor = (k) => {
    if (k <= 1) return [0];
    if (k === 2) return [0, Math.PI / 2 + rand(-0.30, 0.30)];   // 十字，但不死板正交
    const out = [0];
    for (let i = 1; i < k; i++) out.push((spread * i) / k + rand(-angJit, angJit));
    return out;
  };

  let idx = 0;
  for (let b = 0; b < batches.length; b++) {
    const k = batches[b];
    // 抽 16 个候选，逐个给「这批刀里最挤的那一对」打分（与已用刀角一起算），取最松的
    let pick = null, pickGap = -1;
    for (let t = 0; t < 16; t++) {
      const offs = offsetsFor(k);
      const base = rand(0, Math.PI);
      const cand = [];
      for (let j = 0; j < k; j++) cand.push(base + offs[j] + (j === 0 ? rand(-angJit, angJit) * 0.6 : rand(-angJit, angJit)));
      let g = Math.PI;
      for (const a of cand) g = Math.min(g, gapOf(a));
      if (g > pickGap) { pickGap = g; pick = cand; }
      if (pickGap > 0.30) break;          // 已经够开了，不用再抽
    }
    for (const a of pick) usedAng.push(a);
    const delay = b * step * group;        // 同一批共用一个亮起帧 → 同时出现
    for (let j = 0; j < k; j++) {
      const ang = pick[j];
      // ③ 交点偏移：横向收窄、纵向放开 —— 切口不一定正好压在目标身上，漏几道是设计
      //    抖动量存下来，真正「亮起」的那一刻再按目标当时的位置落位（见 tickSlashes）
      const jx = rand(-jitter * 0.6, jitter * 0.6), jy = rand(-jitter, jitter);
      const px = cx + jx, py = cy + jy;
      const dx = Math.cos(ang), dy = Math.sin(ang);
      if (opts.dmgType === 'ryomen_domain' && todoBlocksDomainSlash(t, px, py)) { idx++; continue; }
      const L = 1400;                      // 足够长：无论角度都贯穿整个画面
      slashes.push({
        type: 'ryoCut', t: 0, dur: opts.dur || (20 + idx),
        delay,
        x0: px - dx * L, y0: py - dy * L, x1: px + dx * L, y1: py + dy * L,
        cx: px, cy: py, jx, jy, ang, cast,
        dmg: dmg, hitR: opts.hitR || 42, hitDone: 0,
        slice: !!opts.slice && idx === 0, muteChance: opts.muteChance || 0,
        sliceAmp: opts.sliceAmp,           // 不传则用 drawRyoCutLayer 里的默认 14
        dmgType: opts.dmgType || 'ryomen_q',
      });
      idx++;
    }
  }
  if (live) burst(cx, cy, 10 + n * 3, '#ffffff', 6, 26);
}
// Q · 空间斩：斜切整块画面、两半短暂错位；800 伤害必定命中，之后变回「解」
function ryoVesselEvades(g,b){
  return g===A&&g.key==='ryomen'&&b===B&&!!b.abyss&&b.phase===1&&b.hp>0&&b.hp<=RYO.spaceDmg&&(mode==='story'||trainLive());
}
function ryoSpaceSlash() {
  const g = gojo, t = sukuna;
  const cast = CAST;
  g.ryoAwakeT = 0;                                                  // 斩出去：窗口立刻关闭
  g.cdPenalty = (g.cdPenalty || 0) + RYO.spacePenalty;              // 代价：主动技能冷却永久 +3 秒
  for (const k of ['e', 'f', 'r']) {                                // 正在转的冷却也一起加
    if (g.cds[k] > 0) g.cds[k] += RYO.spacePenalty;
  }
  setCd('q', g.cdMax.q);
  const live = !!(t && t.hp > 0);
  const cx = live ? t.x : g.x + g.facing * 240;
  const cy = live ? (t.y - t.h / 2) : (g.y - g.h / 2);
  /* 乱斗里「带预警、可以躲」这一档，条件是「对面是真人 OR 施术者是 AI」：
       · B 侧（AI 宿傩）：一直走预警带 —— 玩家需要那一小段反应时间；
       · A 侧（玩家自己选的宿傩）：单机打 AI 时保持原来的「必定命中」，
         但联机对面是真人，只给 P2 预警、P1 直接斩是不公平的，所以 NETG.on 时同样走预警带。
     这两个判据（g.side / NETG.on）在锁步两端完全一致，随机数消费位置不会分岔。 */
  if (brawl() && g && (g.side === 'B' || NETG.on)) {
    // 斩击角度在起手这一刻就定死 —— 预警带画的就是这条线，落到 ryoDim 时不再重摇
    const ang = rand(0.75, 1.05) * (rnd() < 0.5 ? -1 : 1);   // ±43°~60°：够斜，且横移躲得掉
    spaceWarns.push({
      cast: cast, caster: g, target: live ? t : null,
      x: cx, halfW: RYO.spaceHalfW, t: 0, dur: RYO.spaceWarn, cx, cy, ang
    });
    sfx.spaceCharge();
    announce('空 间 斩 · 预 兆',
      (RYO.spaceWarn / 60).toFixed(1) + ' 秒后斩下 —— 斩下前离开红色斜斩带。',
      '#ff5a4a', 130);
    return;
  }
  ryoDim = { t: 0, dur: 52, cx, cy, ang: rand(0.62, 1.02) * (rnd() < 0.5 ? -1 : 1) };
  const cutAngle=ryoDim.ang;
  const dodge=()=>{
    if(!ryoVesselEvades(g,sukuna))return false;
    const beast=agitoTarget();
    if(beast&&ryoSpaceWarnDist({cx,cy,ang:cutAngle},beast)<beast.h/2)skillAgito(RYO.spaceDmg,'ryomen_world');
    if(!duelFilm){
      startDuelFilm('ryomen');
      if(duelFilm){
        const away=B.x>=g.x?1:-1;
        const score=x=>Math.min(140,Math.abs(x-g.x))+Math.abs(x-B.x)*.7;
        const x1=clamp(B.x+away*135,48,W-48),x2=clamp(B.x-away*135,48,W-48);
        Object.assign(duelFilm,{ang:cutAngle,from:B.x,to:score(x1)>=score(x2)?x1:x2,side:away});
        ryoDim=null;slowmo=1;flashAlpha=0;shake=0;
      }
    }
    return true;
  };
  if(live&&dodge())return;
  doFlash('#ffffff', .8); doShake(22); slowmo = 0.3;
  sfx.spaceFire();
  announce('空 间 斩', '「—— 斩。」　必定命中 · 800 伤害 · 宿傩血量不足 800 直接处刑 —— 代价：所有技能冷却永久 +3 秒。', '#ffffff', 170);
  const banner=announcements[announcements.length-1];
  pending.push({
    t: 6, cast,
    fn: () => {
      const tt = sukuna;
      if (!tt || tt.hp <= 0) return;
      if(dodge()){if(banner&&banner.main==='空 间 斩')banner.t=banner.dur;return;}
      burst(cx, cy, 54, '#ffffff', 10, 56);
      fxRings.push({ x: cx, y: cy, t: 0, dur: 26, r0: 10, r1: 210, color: '#ffffff', w: 6 });
      fxRings.push({ x: cx, y: cy, t: 0, dur: 20, r0: 4, r1: 120, color: '#ff5a4a', w: 4 });
      const beast=agitoTarget();
      if(beast&&ryoSpaceWarnDist({cx,cy,ang:cutAngle},beast)<beast.h/2)skillAgito(RYO.spaceDmg,'ryomen_world');
      skillDamage(RYO.spaceDmg, 'ryomen_world', { ignoreLock: true, execute: true });
    },
  });
}

// ---- 乱斗「空间斩」的预警推进 ----
// 剧情里是「必定命中」的一斩（见 ryoSpaceSlash 上方），3v3 里改成先亮红带：
// 走完预警帧 → 看人还在不在带里 → 在就斩，不在才算落空，施术者硬直 2 秒。
function ryoSpaceWarnTick() {
  if (!spaceWarns.length) return;
  for (let i = spaceWarns.length - 1; i >= 0; i--) {
    const w = spaceWarns[i];
    w.t++;
    // 施术者中途倒了 / 这一局已经收场：预警作废，不再斩
    if (!w.caster || w.caster.hp <= 0 || brawlLocked()) { spaceWarns.splice(i, 1); continue; }
    if (w.t < w.dur) continue;
    spaceWarns.splice(i, 1);
    withCast(w.cast, () => ryoSpaceSlashFire(w));
  }
}
// 斜斩带的几何：过 (cx, cy)、与水平夹角 ang 的一条贯穿全场的带，半宽 halfW（沿法线量）。
// 法线 = (−sin ang, cos ang)，「身体中心到斩带的垂直距离」就是 ryoSpaceWarnDist ——
// 横着走能拉开 |Δx·sin ang|，跳起来能拉开 |Δy·cos ang|，两种挪位都算数。
function ryoSpaceWarnDist(w, f) {
  const nx = -Math.sin(w.ang), ny = Math.cos(w.ang);
  return Math.abs((f.x - w.cx) * nx + ((f.y - f.h / 2) - w.cy) * ny);
}
// 有没有被这条斜斩带罩住
function ryoSpaceWarnHit(w, f) {
  if (!w || !f) return false;
  return ryoSpaceWarnDist(w, f) <= w.halfW;
}
function ryoSpaceSlashFire(w) {
  const t = w.target;
  doFlash('#ffffff', .8); doShake(22); slowmo = 0.3;
  ryoDim = { t: 0, dur: 52, cx: w.cx, cy: w.cy, ang: w.ang };   // 与预警带同一条线：看到什么就是什么
  sfx.spaceFire();
  burst(w.cx, w.cy, 54, '#ffffff', 10, 56);
  fxRings.push({ x: w.cx, y: w.cy, t: 0, dur: 26, r0: 10, r1: 210, color: '#ffffff', w: 6 });
  fxRings.push({ x: w.cx, y: w.cy, t: 0, dur: 20, r0: 4, r1: 120, color: '#ff5a4a', w: 4 });
  const live = !!(t && t.hp > 0);
  const inZone = live && ryoSpaceWarnHit(w, t);
  if (!inZone) { ryoSpaceSlashMiss(w); return; }
  skillDamage(RYO.spaceDmg, 'ryomen_space');
  floater(t.x, t.y - t.h / 2, '空 间 斩', '#ffffff', 28);
}
function ryoSpaceSlashMiss(w) {
  const caster = w.caster;
  if (caster && caster.hp > 0) {
    caster.stun = Math.max(caster.stun || 0, RYO.spaceMissStun);
    floater(caster.x, caster.y - caster.h - 40,
      '空间斩 · 落空', '#9fd8ff', 22);
  }
  announce('空 间 斩 · 落 空', '斩了个空 —— 宿傩力竭硬直 2 秒，趁机上前！',
    '#9fd8ff', 170);
  sfx.blocked();
}
// E · 捌：向前踏步擒住敌人 → 按在手上提起 → 1 秒内 12 道近身斩击（施术者无敌，双方都无法行动）
// 可抓目标：宿傩（对手）与魔虚罗 —— 抓离得近的那个
function ryoE() {
  const g = gojo;
  setCd('e', g.cdMax.e);
  announce('捌', '「——站好。别乱动。」', '#ff8a5a', 160);
  let target = null, nearest = Infinity;
  for (const foe of jogoFoesOf(g)) {
    if (tbossGhost(foe) || foe.mgShadow > 0 || foe.spaceLock || foe.transforming) continue;
    const distance = Math.hypot(foe.x - g.x, foe.y - g.y);
    if (distance < nearest) { target = foe; nearest = distance; }
  }
  const dir = aimModeOf(g) ? attackDirection(g) : (target && Math.sign(target.x - g.x)) || g.facing || 1;
  g.facing = dir;
  g.ryoGrabRush = { dir, remaining: RYO.eStep };
  g.ryoHeld = Math.max(g.ryoHeld || 0, 2);
  sfx.blink();
}
function ryoGrabRushTick(g) {
  if (uraumeFallFrozen(g)) return;
  const rush = g && g.ryoGrabRush;
  if (!rush) return;
  if (state !== 'play' || g.hp <= 0 || naoyaFrozen(g) || todoActiveDuel()) {
    g.ryoGrabRush = null;
    return;
  }
  const dir = rush.dir, from = g.x;
  const end = clamp(from + dir * Math.min(15, rush.remaining), 30, duelRight(30));
  const travel = Math.abs(end - from);
  let t = null, contact = Infinity;
  for (const foe of jogoFoesOf(g)) {
    if (tbossGhost(foe) || foe.mgShadow > 0 || foe.spaceLock || foe.transforming) continue;
    if (Math.abs(foe.y - foe.h / 2 - (g.y - g.h / 2)) >= 74) continue;
    const offset = (foe.x - from) * dir;
    const reach = Math.max(58, ((g.w || 34) + (foe.w || 34)) / 2);
    if (offset < -reach || offset - reach > travel) continue;
    const distance = Math.max(0, offset - reach);
    if (distance < contact) { t = foe; contact = distance; }
  }
  g.x = t ? from + dir * contact : end;
  g.facing = dir;
  g.vx = 0;
  g.ryoHeld = Math.max(g.ryoHeld || 0, 2);
  g.blinkInvuln = Math.max(g.blinkInvuln || 0, 2);
  if (frame % 2 === 0) burst(g.x - dir * 24, g.y - 8, 5, '#ff8a5a', 4, 16);
  rush.remaining -= travel;
  if (!t && rush.remaining > 0 && travel > 0) return;
  g.ryoGrabRush = null;
  if (!t) {
    g.ryoHeld = 0;
    floater(g.x, g.y - g.h - 30, '捌 · 落空', '#ff9a8a', 14);
    return;
  }
  // 抓到：拽到身前、按在手上 —— 位置由 ryoGrabTick 每帧硬钉（见那里）
  // 这里只登记，不瞬间挪人：从原位置被「拽过来」的过渡交给 tick 的前几帧插值
  t.vx = 0; t.vy = 0;
  ryoGrabs.push({ cast: brawl() || t.key==='agito' ? { caster: g, target: t } : null, caster: g, target: t, t: 0, acc: 0, hits: 0, dir, maho: t === mahoraga });
  g.ryoEHold = 12;
  doFlash('#ff3a2a', .3); doShake(12);
  floater(t.x, t.y - t.h - 26, '捌', '#ffffff', 26);
  fxRings.push({ x: t.x, y: t.y - t.h / 2, t: 0, dur: 18, r0: 10, r1: 104, color: '#ff6a4a', w: 5 });
  sfx.melee();
}
// 擒拿的逐帧推进：每帧把敌人钉回宿傩的手上 + 每 5 帧一道白色刀光（1 秒共 12 刀，总量不变）
function ryoGrabTick() {
  ryoGrabRushTick(A);
  if (brawl()) ryoGrabRushTick(B);
  for (let i = ryoGrabs.length - 1; i >= 0; i--) {
    const gr = ryoGrabs[i];
    const c = gr.caster, v = gr.target;
    if (!c || !v || c.hp <= 0 || v.hp <= 0) { ryoGrabEnd(gr); ryoGrabs.splice(i, 1); continue; }
    gr.t++;
    // 施术者与被擒者一起定住；施术者全程无敌
    c.vx = 0; v.vx = 0; v.vy = 0;
    c.ryoHeld = Math.max(c.ryoHeld || 0, 2);
    c.blinkInvuln = Math.max(c.blinkInvuln || 0, 2);   // 抓取期间无敌（被砍的是它，不是我）
    if (gr.maho) v.stun = Math.max(v.stun || 0, 2);    // 魔虚罗：用它的 stun 定身
    else v.ryoHeld = Math.max(v.ryoHeld || 0, 2);
    // 位置钉死：每帧把敌人按回「宿傩的手」，外部击退 / 瞬移 / 位移技 / AI 走位一律抹掉。
    // 前 6 帧是从它原位置被硬拽过来的过渡，之后逐帧硬钉 —— 抓在手上就是抓在手上。
    const hx = clamp(c.x + gr.dir * RYO.eHandOff, 26, W - 26);
    const hy = GROUND - (gr.maho ? 72 : 60);
    if (gr.t <= 6) {
      v.x += (hx - v.x) * 0.62;
      v.y += (hy - v.y) * 0.62;
    } else {
      v.x = hx;
      v.y = hy;
    }
    v.onGround = false;
    // 白色刀光：累进到 5 帧放一刀（1 秒刚好整 12 刀）
    gr.acc += 1;
    if (gr.acc >= RYO.eGrabEvery) {
      gr.acc -= RYO.eGrabEvery;
      gr.hits++;
      slashes.push({
        type: 'ryoGrabSlash', x: v.x, y: v.y - v.h / 2, t: 0, dur: RYO.eGrabDur,
        ang: rand(0, Math.PI), cast: gr.cast,
      });
      burst(v.x, v.y - v.h / 2, 9, '#ffffff', 6, 18);
      // 吸血：回复这一刀实际打掉的血量（被锁血 / 适应挡下的刀不回）
      // 乱斗：每段造成伤害时固定回复 10 点
      const dealt = gr.maho
        ? withCast(gr.cast, () => skillDamageMaho(brawl() ? RYO.eDmg : 15, 'ryomen_e', { noAdapt: true }))
        : withCast(gr.cast, () => skillDamage(brawl() ? RYO.eDmg : 15, 'ryomen_e', { pierceInvuln: true }));
      const heal = brawl() ? 10 : dealt;
      if (dealt > 0 && heal > 0 && c.hp > 0 && c.hp < c.maxHp) {
        c.hp = Math.min(c.maxHp, c.hp + heal);
        floater(c.x + rand(-10, 10), c.y - c.h - 24, '+' + heal, '#5aff9a', 15);
      }
      sfx.melee();
    }
    if (gr.t >= RYO.eHold) { ryoGrabEnd(gr); ryoGrabs.splice(i, 1); }
  }
}
function ryoGrabEnd(gr) {
  const c = gr.caster, v = gr.target;
  if (c) {
    c.ryoHeld = 0; c.ryoEHold = 0;
    if (c.hp > 0) c.blinkInvuln = Math.max(c.blinkInvuln || 0, 60);
  }
  if (!v) return;
  v.ryoHeld = 0;
  if (v.hp <= 0) return;
  // 收刀：把砍完的敌人甩出去 —— 约四分之一屏幕（960 / 4 = 240px），走一条看得见的抛物线。
  // ryoThrow：飞行段水平匀速的剩余帧数，落地时由 physics 清掉（见那里）。
  v.vx = (gr.dir || 1) * 10;
  v.vy = -6.5;
  v.ryoThrow = 30;
  burst(v.x, v.y - v.h / 2, 20, '#ffffff', 7, 30);
  fxRings.push({ x: v.x, y: v.y - v.h / 2, t: 0, dur: 20, r0: 8, r1: 120, color: '#ffb0a0', w: 4 });
  doShake(8);
  sfx.melee();
  // 甩飞的那一刻就进入眩晕：抛物线的过程也包含在这 1 秒里，落地之后接着晕完。
  // stun 是撞墙 / 击退共用的「眩晕」状态，剧情宿傩、魔虚罗、乱斗对手都认这个字段。
  v.stun = Math.max(v.stun || 0, RYO.eDaze);
  floater(v.x, v.y - v.h - 34, '眩 晕', '#ffd76a', 14);
}
// F · 灶·开：蓄力 0.7 秒，射出巨大火焰箭
function ryoF() {
  startCharge('f', curChar().skills.f.charge, '灶 · 开', '「—— 烧起来吧。」　火焰箭，蓄势。', '#ff7a3a');
}
function ryoFireF() {
  const g = gojo;
  setCd('f', g.cdMax.f);
  const py = g.y - g.h * 0.55;
  projectiles.push({
    type: 'fugaArrow', x: g.x + g.facing * 44, y: py, vx: g.facing * RYO.fSpeed, vy: 0,
    r: 20, t: 0, life: 150, hitS: 0, dir: g.facing, fireAcc: 0,
  });
  doFlash('#ff8a3a', .5); doShake(14); slowmo = 0.35;
  burst(g.x + g.facing * 44, py, 34, '#ff7a2a', 9, 54);
  fxRings.push({ x: g.x + g.facing * 44, y: py, t: 0, dur: 22, r0: 8, r1: 96, color: '#ffb04a', w: 5 });
  sfx.enemySlash();
}
// R · 伏魔御厨子：领域 8 秒，每秒自动斩出 3 道「解」（不占用自身的 Q 冷却）
function ryoR() {
  const g = gojo;
  setCd('r', g.cdMax.r);
  g.ryoShrineWave = 0;                 // 每次展开都从「带错位」的第一轮开始，开场即切开
  domains.push({ type: 'shrine', t: 0, dur: RYO.shrineDur, owner: g, ryomen: true });
  announce('领域展开 · 伏魔御厨子',
    '「斩击的领域 —— 在这里，一切都会被切开。」　8 秒内每 0.67 秒同时斩下 3 道「解」。', '#ff9a6a', 200);
  doFlash('#ff7a4a', .45); doShake(12);
  sfx.domain();
  burst(g.x, g.y - g.h / 2, 40, '#ff7a4a', 9, 60);
}
// 伏魔御厨子：双方通用（自己的领域，斩对手）—— 全自动「解」，不碰施术者的冷却
function ryomenShrineTickAll() {
  if (cutsceneHold() || todoActiveDuel()) return;
  for (const f of [A, B]) {
    if (!f || f.key !== 'ryomen' || f.hp <= 0) continue;
    const foe = foeOfF(f);
    if (!foe || foe.hp <= 0) continue;
    if (!ryoShrineUp(f) || naoyaFrozen(f) || uraumeFallFrozen(f) || miwaLateCutActive(f)) continue;
    // 领域是一道独立立着的结界：施术者本人被抓 / 被定身 / 硬直时，结界里的「解」照常落下。
    // （旧版这里判 brawlDisabled(f) 就 continue —— 导致自己按 E 擒拿时 ryoHeld>0，
    //   厨子的自动斩击跟着停了一整秒。只有停表类演出能让它停，那由外层 frozenW / cutsceneHold 管。）
    f.ryoShrineAcc = (f.ryoShrineAcc || 0) + uraumeSlowRate(f);
    if (f.ryoShrineAcc < RYO.shrineEvery) continue;
    f.ryoShrineAcc -= RYO.shrineEvery;
    // 每轮 3 道一起落（group 3 → 同一帧亮起，读起来是「三道同时」「唰」一下）
    // 视觉与 Q 的「解」同一套（dur / 线型 / 空间错位都照抄），但切屏降频：
    // 每轮都切的话画面会一直错着，人会看不清自己站哪。
    f.ryoShrineWave = (f.ryoShrineWave || 0) + 1;
    const sliceNow = (f.ryoShrineWave % Math.max(1, Math.round(60 / RYO.shrineEvery))) === 1;
    withCast({ caster: f, target: foe }, () => ryoCuts(RYO.shrineCuts, RYO.shrineDmg, {
      group: 3, step: 0, dur: 32, spread: Math.PI, jitter: 26, hitR: 55, muteChance: 0.67,
      angJitter: 0.20, slice: sliceNow, sliceAmp: 10, dmgType: 'ryomen_domain',
    }));
    sfx.shrineSlash();                   // 一轮一声：三道同时落，所以只响一次
  }
}
// J · 普攻：宿傩的斩击
function ryoJ() {
  const g = gojo;
  setCd('atk', g.cdMax.atk);
  const hx = g.x + g.facing * 36, hy = g.y - g.h / 2;
  slashes.push({ type: 'punch', x: hx, y: hy, dir: g.facing, t: 0, dur: 10, hitDone: {}, color: '#ff6a4a' });
  sfx.melee();
}
function ryoBlink() {
  setCd('blink', gojo.cdMax.blink);
  blinkMove(210, 22, 96, '#ff5a4a', '残影');
}
// 空间斩的「切屏」演出时钟：由 update() 每帧推进，render() 末尾负责把画面切成两半
function ryoDimTick() {
  if (!ryoDim) return;
  if (++ryoDim.t > ryoDim.dur) ryoDim = null;
}
// 「开」的灼烧：命中或走进火海时挂上，每 0.5 秒扣 20 点（每秒 20）
function igniteBurn(e, frames) {
  if (!e || e.hp <= 0) return;
  e.ryoBurnT = Math.max(e.ryoBurnT || 0, frames || 120);
  e.ryoBurnTick = e.ryoBurnTick || 0;
  floater(e.x, e.y - e.h - 30, '灼 烧', '#ff8a3a', 15);
}
// 每帧推进：地面火海的生命周期 + 站在火里的目标 + 身上的灼烧
function fugaFireTick() {
  // ---- 火海 ----
  for (let i = fugaFires.length - 1; i >= 0; i--) {
    const fr = fugaFires[i];
    fr.t++;
    // 火苗：短命的上飘粒子，读起来是「烧着的火墙」而不是一团光
    if (frame % 2 === 0) {
      particles.push({
        x: fr.x + rand(-26, 26), y: GROUND - rand(0, 8),
        vx: rand(-1.2, 1.2), vy: -rand(1.6, 5.2), t: 0, life: rand(10, 26),
        color: rnd() < 0.45 ? '#ffca5a' : (rnd() < 0.5 ? '#ff7a2a' : '#ff3a1a'),
        size: rand(2, 6)
      });
    }
    if (fr.t > fr.dur) { fugaFires.splice(i, 1); continue; }
    const v = fr.victim;
    const inFire = v && v.hp > 0 && Math.abs(v.x - fr.x) < 50 && v.y > GROUND - 70;
    // BOSS 灶·开留下的火海：1 点 1 点地高频扣（120/秒 ≈ 每帧 2 点），不跳伤害数值
    if (fr.dmg != null) {
      if (inFire) {
        fr.acc = (fr.acc || 0) + fr.dmg / 60;
        while (fr.acc >= 1) {
          fr.acc -= 1;
          DOT_HIT++;
          if (brawl()) brawlStrike(v, 1, 'ryomen_burn', 0, {});
          else damageGojo(1, 'ryomen_burn', { silent: 1 });
          DOT_HIT--;
        }
        if (frame % 4 === 0) {
          for (let k = 0; k < 2; k++) {
            particles.push({
              x: v.x + rand(-14, 14), y: v.y - rand(4, v.h),
              vx: rand(-1.4, 1.4), vy: -rand(1.2, 3.2), t: 0, life: rand(8, 16),
              color: rnd() < 0.5 ? '#ffca5a' : '#ff6a2a', size: rand(2, 4)
            });
          }
        }
      }
      continue;
    }
    // 玩家宿傩「开」的老火海：仍是每 0.5 秒一拍
    fr.acc = (fr.acc || 0) + 1;
    if (fr.acc < RYO.burnTick) continue;
    fr.acc = 0;
    const beast=agitoTarget();
    if(beast&&v===B&&Math.abs(beast.x-fr.x)<50&&beast.y>GROUND-70)hitAgito(beast,RYO.burnDmg,'ryomen_burn');
    if (inFire) {
      if (brawl()) brawlStrike(v, RYO.burnDmg, 'ryomen_burn', 0, {});
      else if (v === sukuna) damageSukuna(RYO.burnDmg, 'ryomen_burn', 0, true);
      else damageGojo(RYO.burnDmg, 'ryomen_burn');
      for (let k = 0; k < 4; k++) {
        particles.push({
          x: v.x + rand(-14, 14), y: v.y - rand(4, v.h),
          vx: rand(-1.6, 1.6), vy: -rand(1.2, 3.6), t: 0, life: rand(8, 18),
          color: rnd() < 0.5 ? '#ffca5a' : '#ff6a2a', size: rand(2, 4)
        });
      }
    }
  }
  // ---- 身上的灼烧（命中时点燃，离开火海后仍烧一会儿）----
  for (const e of [A, B,agitoTarget()]) {
    if (!e || e.hp <= 0 || !(e.ryoBurnT > 0)) continue;
    e.ryoBurnT--;
    if (frame % 4 === 0) {
      particles.push({
        x: e.x + rand(-13, 13), y: e.y - rand(6, e.h - 4),
        vx: rand(-0.9, 0.9), vy: -rand(1, 3), t: 0, life: rand(8, 18),
        color: rnd() < 0.5 ? '#ffca5a' : '#ff6a2a', size: rand(2, 4)
      });
    }
    e.ryoBurnTick = (e.ryoBurnTick || 0) + 1;
    if (e.ryoBurnTick < RYO.burnTick) continue;
    e.ryoBurnTick = 0;
    if (brawl()) brawlStrike(e, RYO.burnDmg, 'ryomen_burn', 0, {});
    else if (e === sukuna) damageSukuna(RYO.burnDmg, 'ryomen_burn', 0, true);
    else if(e.key==='agito')hitAgito(e,RYO.burnDmg,'ryomen_burn');
    else damageGojo(RYO.burnDmg, 'ryomen_burn');
  }
}
