// ---------- 虎杖悠仁 ----------
// Q：冲拳 —— 向前冲刺四分之一个战场（约 240px），命中 60 伤害、强力击飞并眩晕 0.5 秒，冲刺全程无敌
function yujiQ() {
  setCd('q', gojo.cdMax.q);
  const g = gojo, k = DASH_KIT.yuji;
  g.dash = k.frames; g.dashDir = g.facing; g.dashHitS = false; g.dashHitM = false;
  g.blinkInvuln = Math.max(g.blinkInvuln, k.frames + 6);
  g.vx = g.dashDir * k.step;
  burst(g.x - g.dashDir * 12, g.y - g.h / 2, 20, k.hot, 8);
  fxRings.push({ x: g.x - g.dashDir * 16, y: g.y - g.h / 2, t: 0, dur: 16, r0: 4, r1: 48, color: k.ring, w: 4 });
  doShake(5);
  announce('冲拳', '—— 一口气拉近距离。', k.ring, 60);
  sfx.melee();
}
// E：穿血 —— 贯穿一切的血箭，尾迹是飞溅的暗红血沫
function yujiE() {
  setCd('e', gojo.cdMax.e);
  const px = gojo.x + gojo.facing * 44, py = gojo.y - gojo.h / 2;
  projectiles.push({ type: 'blood', x: px, y: py, vx: gojo.facing * 17, vy: 0, r: 10, t: 0, life: 90, hitS: 0, hitM: 0 });
  burst(px, py, 16, '#8a0018', 6);
  doShake(5);
  announce('赤血操术 · 穿血', '—— 贯穿。', '#ff5a6a', 70);
  sfx.bloodShot();
}
// F：解 —— 身前拉出一条贯穿全场的裁剪线，蓄力后沿线斩开
function yujiF() {
  startCharge('f', curChar().skills.f.charge, '御厨子 · 解', '—— 裁剪线，展开。', '#ff8a8a');
}
function yujiFireF() {
  setCd('f', gojo.cdMax.f);
  const g = gojo, s = sukuna;
  const lineY = g.y - g.h / 2;
  // 裁剪线贯穿全场：只看纵向是否被这条线切到（隐身的暴君切不到）
  const beast=agitoTarget();
  if(beast&&Math.abs(beast.y-beast.h/2-lineY)<104)skillAgito(240,'yuji_f');
  if (s.hp > 0 && !tbossGhost(s) && Math.abs((s.y - s.h / 2) - lineY) < 92) skillDamage(240, 'yuji_f');
  if (mahoraga && mahoraga.alive && Math.abs((mahoraga.y - mahoraga.h / 2) - lineY) < 104) skillDamageMaho(240, 'yuji_f', {});
  slashes.push({ type: 'yujiLine', visual: true, x: 0, x2: W, y: lineY, dir: g.facing, t: 0, dur: 64, hitDone: {} });
  for (let i = 0; i < 30; i++) {          // 溅起的碎屑（不做成发光点）
    particles.push({
      x: rand(0, W), y: lineY + rand(-8, 8), vx: rand(-2.4, 2.4), vy: rand(-3.4, -0.6),
      t: 0, life: rand(14, 28), color: rnd() < 0.45 ? '#ffdada' : '#c41030', size: rand(2, 5)
    });
  }
  fxRings.push({ x: g.x, y: lineY, t: 0, dur: 30, r0: 12, r1: 470, color: '#ffffff', w: 5 });
  doFlash('#ffe4e4', .46); doShake(15); slowmo = 0.38;
  announce('解', '—— 沿线，斩开。', '#ff8a8a', 130);
  sfx.cut();
}
/* ============================================================
   虎杖悠仁 · 领域「神秘农家乐」—— 音游判定
   ------------------------------------------------------------
   领域一开，虎杖与对手被硬拽到场地左右两侧钉死：不能走、不能跳、
   不能放技能、不能普攻。屏幕中央一个又粗又大的判定圈，细的收缩光圈
   从四周收进来 —— 只要按下「瞬移键」（默认空格）或点屏幕任意位置的那
   一瞬间，细圈正落在粗圈的环带里，就算完美：
     完美（细圈在环带内，±10 帧 / ±167ms）  黑闪概率 +2%，顺手砸一发黑闪
     失误（按早了 / 按晚了 / 没按）        概率不变
   领域 6 秒，一共 6 个圈，节奏每局都不一样。
   结界合拢的瞬间场上所有弹道被吞掉（yujiR 里清 projectiles + 远程「解」）。

   ★ 判定窗口和画出来的环带是**同一个东西**：粗圈的内外沿正好对应 ±YR_WIN
     帧。细圈从外沿滑到内沿要 2×YR_WIN 帧，所以「看起来在圈里」和「判定上
     算完美」永远同步 —— 不会出现「明明在圈里却没算」的观感问题。

   三个「纯表现层」的彩蛋（都不碰 e.x / e.y，物理与锁步因此不受影响）：
     · 领域期间在场的人原地像果冻一样高低起伏、左右压扁（yrJelly）；
     · 每打出一个完美，就轮到一个人「跳一下」——虎杖 → 对手 → 魔虚罗 轮着来
       （魔虚罗不在场就是两人交替），失误不跳；
     · 魔虚罗也会被钉住一起蹦，但**不吃**领域黑闪（那一发只砸 YR.foe）。

   ★ 判定时间轴不消费任何战斗随机数：圈的位置由「本局种子 + 施放那一帧」
     经哈希算出（yrRand），所以锁步两端 / 录像回放拿到的是同一串圈、
     同一套判定。这一点是硬要求，改成 rnd() 就会让回放和联机分岔。
   ============================================================ */
const YR_DUR = 360;              // 音游判定窗口 6 秒（含开幕的 1.4 秒定格）
/* 结界比判定多留 1 秒收场：圈只出现在前 6 秒，第 6→7 秒整块结界才收拢消失。
   否则最后一个圈还在飞的时候领域已经开始缩了（判定圈明明还在，画面却空了）。 */
const YR_HOLD = 420;             // 结界存在总时长 7 秒（判定仍只在前 6 秒内进行）
/* 解锁点：双方都锁到第 6.5 秒（390 帧）—— 判定钟只走 6 秒，多出的 0.5 秒是收束的最后一段：
   音游已经结束、结界还在缩，双方同时恢复行动（不再单方面给对手留抢接窗口）。
   结界的视觉收束由 yujiR 里的 out=60（第 6→7 秒）控制，与这里互不影响。 */
const YR_UNLOCK = 390;
const YR_N = 6;                  // 判定圈总数
const YR_R = 92;                 // 判定圈（粗圈）的中心半径
const YR_T = 18;                 // 判定圈的环带厚度（纯视觉：判定窗口由 YR_WIN 的时间轴决定，改这里不影响难度）
const YR_RIN = YR_R - YR_T / 2;  // 环带内沿 83
const YR_ROUT = YR_R + YR_T / 2; // 环带外沿 101
const YR_R0 = 226;               // 收缩光圈出现时的半径
const YR_WIN = 6;                // 完美窗口 ±6 帧（±100ms）：细圈从外沿滑到内沿的半个过程，出圈即失误
const YR_TAPCAP = 18;            // 离判定点超过 18 帧的按键整个作废（不吞圈、也不算失误）
const YR_GAIN_P = 0.02;          // 完美：黑闪概率 +2%
const YR_HIT = 30;               // 完美顺手砸出去的那发黑闪的基础伤害（再乘黑闪倍率 2~3）
const YR_LEFT = 168;             // 施术者（虎杖）被拽到的位置
const YR_RIGHT = W - 168;        // 对手被拽到的位置
const YR_CX = W / 2, YR_CY = 240;// 判定圈的圆心
const YR_PULL = 18;              // 拽人到位用的帧数
const YR_HOP = 30;               // 跳一下的帧数（0.5 秒）
const YR_HOP_H = 86;             // 起跳高度（像素）

let YR = {
  on: false,
  t: 0,                 // 自己的时钟（与领域 d.t 同步走，停表时一起停）
  owner: null,          // 领域主人（虎杖）
  foe: null,
  seed: 1,              // 这一局的圈序种子
  notes: [],            // [{ t, lead, judge, at }]
  perfect: 0, miss: 0,
  auto: false,          // 施术者是 AI：它自己打拍子
  ox: 0, ofx: 0,        // 拽人之前两人的位置
  hopO: 0, hopF: 0, hopM: 0,   // 施术者 / 对手 / 魔虚罗的「跳一下」剩余帧数（完美交替触发）
  maho: null,           // 在场且活着才会被拉进来的魔虚罗（定住 + 一起跳，但不吃领域黑闪）
  momx: 0,              // 魔虚罗展开那一刻站的位置（场地只有左右两个「侧」，它不拽位）
  lastTap: -99,         // 上一次有效按键的帧号（防止一秒连点蹭判定）
  fx: [],               // 判定反馈（扩散环 + 大字）
};

// 纯哈希：同一个种子 / 序号永远给同一个值，不碰战斗随机流
function yrRand(i) {
  let h = (YR.seed | 0) ^ Math.imul(i + 1, 0x9E3779B1);
  h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}
function yrBuildNotes() {
  const t0 = 112, t1 = YR_DUR - 40;      // 头留 1.9 秒（开幕定格），尾留 0.67 秒
  // 先摇 N-1 段「长短不一」的间隔，再整体缩放铺满 [t0, t1]。
  // 6 个圈时平均间隔约 42 帧（0.7 秒 ≈ 86 BPM），权重比值控制在 1.7 以内，
  // 否则快的太快（看不清）、慢的又会被拉出一大段空档。
  const w = [];
  let sum = 0;
  for (let i = 0; i < YR_N - 1; i++) { const v = 22 + yrRand(i) * 16; w.push(v); sum += v; }
  const k = (t1 - t0) / sum;             // 整体缩放，保证 N 个圈恰好铺满这段时间
  const out = [];
  let t = t0;
  for (let i = 0; i < YR_N; i++) {
    out.push({ t: Math.round(t), lead: 46, judge: null, at: -1 });
    if (i < YR_N - 1) t += w[i] * k;
  }
  /* 光圈提前多久开始收 —— 两条硬约束：
     ① 必须比完美窗口长，否则细圈还没来得及从外沿滑进来就判失误了；
     ② 必须小于「间隔 − 窗口」，否则上一个圈还没走完，下一个圈就又出现了，
        屏幕上会同时飘两个圈，根本不知道这一拍该看哪个。
     在这两条之间取间隔的八成。 */
  for (let i = 1; i < out.length; i++) {
    const gap = out[i].t - out[i - 1].t;
    const lo = YR_WIN + 8;
    const hi = Math.max(lo, gap - YR_WIN - 2);
    out[i].lead = Math.round(clamp(gap * 0.80, lo, hi));
  }
  return out;
}
/* 细圈在某一帧的半径 —— 判定和绘制共用这一条曲线，两者永远是同一件事：
     u = t − 判定点（负 = 还早，正 = 已经晚了）
     u ≤ −WIN          接近段：从 YR_R0 一路收到环带外沿
     −WIN ≤ u ≤ +WIN   环带内：外沿 → 中心 → 内沿，匀速（这一段就是完美窗口）
     u > +WIN          已经过了内沿，这个圈作废
   所以「细圈压在粗圈的环带里」⟺「|u| ≤ WIN 算完美」，观感和判定不会打架。 */
function yrRingR(nt, t) {
  const u = t - nt.t;
  if (u <= -YR_WIN) {
    const span = Math.max(1, (nt.lead || 40) - YR_WIN);
    const k = clamp((-u - YR_WIN) / span, 0, 1);       // 1 = 刚出现，0 = 正好进外沿
    return YR_ROUT + (YR_R0 - YR_ROUT) * k;
  }
  return YR_ROUT + (YR_RIN - YR_ROUT) * clamp((u + YR_WIN) / (2 * YR_WIN), 0, 1);
}
// 施术者是不是 AI（AI 自己打拍子，不给玩家操作别人的领域）
function yrOwnerAI(o) {
  if (!o) return true;
  if (!brawl()) return false;                 // 故事模式：施术者恒为玩家
  if (o === A) return false;                  // 乱斗里 A 恒为真人（1P）
  return !(P2.on || NETG.on);                 // B 只有本地双人 / 联机时才是真人
}
/* 魔虚罗站哪：本来想让它「原地不动」，但判定圈就摆在画面正中，站中间会被整块盖住 ——
   跳舞看不见，名字和血条还浮在圈心，反而像坏了。
   所以只在展开那一瞬间落一次位：不在圈里就原地不动，落在圈里就挪到**右侧**圈外。
   为什么不挪到左边：左边 168 是虎杖，魔虚罗的模型（连法轮）很宽，站在 246 会把虎杖
   整个盖掉（实机拍过）；右边 792 是敌方，它蹲过去正好读成「对面两个站一起」。
   偏移取收缩光圈的最大半径 + 余量，保证细圈从外面滑进来时不会和它对穿。 */
function yrMahoSlot(x) {
  const off = YR_R0 + 8;
  if (Math.abs(x - YR_CX) >= off) return clamp(x, 60, W - 60);
  return YR_CX + off;
}
function yrStart(o) {
  const foe = o ? (o === A ? B : A) : null;
  YR.on = true;
  YR.t = 0;
  YR.owner = o; YR.foe = foe;
  YR.seed = ((RNG_BASE | 0) ^ Math.imul((battleFrame | 0) + 1, 0x9E3779B1)) | 0;
  YR.notes = yrBuildNotes();
  YR.perfect = 0; YR.miss = 0;
  YR.hopO = 0; YR.hopF = 0; YR.hopM = 0; YR.lastTap = -99;
  YR.fx = [];
  // 乱斗：判定圈交给程序自动完成（联机延迟下按不准，干脆不比手速）；故事模式仍由玩家打
  YR.auto = brawl() ? true : yrOwnerAI(o);
  YR.ox = o ? o.x : YR_LEFT;
  YR.ofx = foe ? foe.x : YR_RIGHT;
  /* 魔虚罗在场时也要一起被定住跳舞：场地上只有左右两个「侧」，所以它不拽位置，
     就钉在展开那一刻站的地方（YR.momx），只锁行动、照样跟着拍子蹦。 */
  YR.maho = (mahoraga && mahoraga.alive) ? mahoraga : null;
  YR.momx = YR.maho ? yrMahoSlot(YR.maho.x) : 0;
}
function yrStop() {
  YR.on = false; YR.t = 0;
  YR.owner = null; YR.foe = null;
  YR.seed = 1; YR.auto = false; YR.ox = 0; YR.ofx = 0;
  YR.notes = []; YR.fx = [];
  YR.perfect = 0; YR.miss = 0;
  YR.hopO = 0; YR.hopF = 0; YR.hopM = 0; YR.lastTap = -99;
  YR.maho = null; YR.momx = 0;
}
/* 让虎杖领域「提前结束」（不立刻 yrStop —— 调用方可能正站在 yrTick 的判定栈里，
   当场清空 YR.notes / YR.owner 会让 yrTick 后半段崩）。
   做法：把 domain 标 collapsing → 下一次 yrTick 开头 live=false → 正常 yrStop 收场，
   接着 yrLocked / yrInvuln 一起失效、钉位解除，施术者立刻能走能跳。
   同时清 g.field：它是领域「还在生效」的标记（黑闪回血 / HUD 都读它）。 */
function yrForceEnd() {
  if (!YR.on) return;
  for (const d of domains) {
    if (d.type === 'yuji' && d.owner === YR.owner && !d.collapsing) { d.collapsing = true; d.collapseT = 0; }
  }
  const o = YR.owner;
  if (o) { o.field = 0; o.fieldIntro = 0; }
}
function yrActive() { return YR.on && YR.t < YR_DUR && state === 'play'; }
/* 领域期间的锁定：场上所有人一视同仁，统一锁到 YR_UNLOCK（6.5 秒）——
   音游判定只走前 6 秒，最后这 0.5 秒结界还在收束，但双方同时松绑、一起恢复行动。
   注意：判定用的时钟仍然是 yrActive()（音游只在前 6 秒内进行），这里管的只是「谁能动」。 */
function yrLocked() {
  if (!YR.on || state !== 'play') return false;
  return YR.t < YR_UNLOCK;
}
// 整个结界期间，对手可用天逆鉾破界，或用参与领域对抗的 R 技能接战。
function yrCounterAllowed(f, slot) {
  if (slot !== 'r' || !brawl() || BRAWL.phase !== 'fight' || !f || f.hp <= 0
      || !yrLocked() || f !== YR.foe || clashActive()) return false;
  if (f.key === 'toji') return true;
  const cfg = DOMAIN_CLASH[f.key];
  return !!cfg && !cfg.noClash
    && brawlClashableUp(YR.owner);
}
/* 领域持续期间施术者无敌：这 6 秒他在打音游，既躲不了也防不了，
   自己也被锁到 6.5 秒 —— 无敌要覆盖到解锁点，否则最后半秒就是白挨打。
   走 playerHitRaw 的最前置，连飘字 / 震屏 / 受击音效一并省掉（只留一句节流提示）。 */
function yrInvuln(f) { return YR.on && !!f && f === YR.owner && YR.t < YR_UNLOCK && state === 'play'; }
function yrOwnerSide() { return YR.owner === A ? 'A' : 'B'; }
// 结算一个圈（同一个圈只结算一次）
function yrResolve(i, kind) {
  const nt = YR.notes[i];
  if (!nt || nt.judge) return;
  nt.judge = kind; nt.at = YR.t;
  const o = YR.owner;
  if (kind === 'perfect') {
    /* 倍率先取：紧接着概率就要 +2%，取晚了会吃到这一拍自己的成长 */
    const mul = yujiBFMulFor(o);
    YR.perfect++;
    if (o) o.bfChance = Math.min(1, (o.bfChance || 0) + YR_GAIN_P);
    /* 交替跳：虎杖 → 宿傩 → 魔虚罗 轮着跳（魔虚罗不在场就退回两人轮）。
       纯表现层（只改绘制时的位移与缩放），不动 e.x / e.y。 */
    const mOK = !!(YR.maho && YR.maho.alive);
    const k = YR.perfect % (mOK ? 3 : 2);
    if (k === 1) YR.hopO = YR_HOP;
    else if (k === 2) YR.hopF = YR_HOP;
    else if (mOK) YR.hopM = YR_HOP;
    else YR.hopF = YR_HOP;
    yrSmashFoe(mul);                    // 踩着这一拍，顺手把黑闪砸到对手身上
    if(!YR.on)return;
    sfx.notePerfect(); doFlash('#ffd2d2', .10);
  } else {
    YR.miss++;
    sfx.noteMiss();
  }
  YR.fx.push({ t: 0, life: kind === 'perfect' ? 34 : 26, kind: kind });
}
/* 领域里的「完美」= 一记免费的黑闪砸在对手身上（不消耗概率、不掷骰、不再涨概率）。
   这样 R 不再是 6 秒纯真空：打得准就直接换伤害，失误一分不给。
   伤害走正常的 skillDamage 通道（故事 / 乱斗、护甲、飘字、死亡结算全都复用），
   但传 noBF —— 这一下本身就是黑闪，不能再掷一次骰。
   ★ 类型必须写 'domain'（不是 'yuji_domain'）：playerHitRaw 里那一串「领域必中」的
     判断只认 'domain' —— 无下限不可侵挡不住（宿傩的伏魔御厨子同理，见 16047 行）、
     甚尔的第六感也不能闪，只有天与咒缚那条减伤该生效。写成别的名字会被当成普通斩击。 */
function yrSmashFoe(mul) {
  const o = YR.owner, f = YR.foe;
  if (!o || !f || f.hp <= 0) return 0;
  const base = YR_HIT * (mul || yujiBFMulFor(o));
  let dealt = 0;
  withCast({ caster: o, target: f }, function () {
    // silent：通用的伤害飘字会落在 y-h-12，正好压在「黑 閃」两个字上（读起来像「黑48閃」）。
    // 领域里 6 秒连砸六发，这个叠字会非常脏 —— 所以自己摆位置，抬到黑闪大字上方。
    dealt = skillDamage(base, 'domain', { noBF: true, silent: true, perfectBlackFlash:mul>=3 });
    if(agitoTarget())skillAgito(base,'domain',{noBF:true,silent:true});
    if(!YR.on)return;
    yujiBFProc(f.x, f.y - f.h / 2);      // 黑电特效（领域内 field > 0，回血那段会自动跳过）
    if (dealt > 0) floater(f.x + 10, f.y - f.h - 54, dealt, '#ffdf9a', 23);
  });
  doShake(3);
  return base;
}
// 一次按键：只结算「离得最近的那个还没判的圈」，太远就整下作废
function yrJudgeNow() {
  if (!yrActive()) return false;
  // 连点保护：8 帧内的第二下直接忽略（贴脸乱按蹭不到判定）
  if (YR.t - YR.lastTap < 8) return false;
  let best = -1, bd = 1e9;
  for (let i = 0; i < YR.notes.length; i++) {
    const nt = YR.notes[i];
    if (nt.judge) continue;
    const d = Math.abs(YR.t - nt.t);
    if (d < bd) { bd = d; best = i; }
  }
  if (best < 0 || bd > YR_TAPCAP) return false;
  YR.lastTap = YR.t;
  yrResolve(best, bd <= YR_WIN ? 'perfect' : 'miss');
  return true;
}
function yrJudgeFor(side) {
  if (!yrActive()) return false;
  if (side !== yrOwnerSide()) return false;   // 只有施术者那一侧按下去才算数
  return yrJudgeNow();
}
// 点屏幕任意位置（手机端唯一的操作方式）
function yrTapScreen() {
  if (!yrActive() || YR.auto) return false;
  if (NETG.on) {
    /* 联机：点屏折算成一次「瞬移」脉冲，走既有的锁步通道 ——
       两端会在帧首收到同一份输入，各自算出同一个判定，不额外开协议。 */
    const me = (NETG.mySide === 'B') ? B : A;
    if (YR.owner !== me) return false;
    NETG.tap.blink = 1;
    return true;
  }
  /* 手机点屏打拍也要进录像：单纯判定不记事件的话，实况砸了黑闪、回放没有这一拍，
     第一个圈就分岔（与键盘 blink 那个洞同源）。记一条专用事件，回放端据此重演判定。
     recEvent 内部自带 !REC.on 守卫；联机分支在上面已经 return，不会重复记。 */
  const ok = yrJudgeFor(yrOwnerSide());
  if (ok) recEvent('yrtap');
  return ok;
}
function yrTick() {
  if (!YR.on) return;
  // 领域没了 / 施术者倒下 / 超时兜底：整场判定收掉
  let live = false;
  for (const d of domains) {
    if (d.type === 'yuji' && d.owner === YR.owner && !d.collapsing) { live = true; break; }
  }
  if (!live || !YR.owner || YR.owner.hp <= 0 || YR.t > YR_DUR + 40) { yrStop(); return; }
  if (timeFrozen()) return;        // 摇奖 / 领域对抗：时钟跟着领域一起停
  YR.t++;

  // ---- 两侧定身：前 18 帧缓动拽到位，之后每帧钉死 ----
  // 双方一视同仁：一直钉到解锁点（6.5 秒）。那之后音游早已结束、结界只剩收束尾巴，一起放手。
  const holdT = YR.t < YR_UNLOCK;
  const retract = YR.t >= YR_UNLOCK;
  const p = clamp(YR.t / YR_PULL, 0, 1);
  const e = 1 - (1 - p) * (1 - p);
  const o = YR.owner, f2 = YR.foe;
  if (o && holdT) {
    o.x = YR.ox + (YR_LEFT - YR.ox) * e;
    o.vx = 0; o.vy = 0; o.y = GROUND; o.onGround = true;
    o.facing = 1; o.attacking = 0; o.telegraph = 0;
    if (o.charging > 0) o.charging = 0;
    if (o.mgRide) o.mgRide = 0;          // 伏黑惠抓着鵺：一并扯下来钉在地上
  }
  if (f2 && holdT && !retract) {
    f2.x = YR.ofx + (YR_RIGHT - YR.ofx) * e;
    f2.vx = 0; f2.vy = 0; f2.y = GROUND; f2.onGround = true;
    f2.facing = -1; f2.attacking = 0; f2.telegraph = 0;
    if (f2.charging > 0) f2.charging = 0;
    if (f2.mgRide) f2.mgRide = 0;
  }
  /* 魔虚罗：场地上只有左右两个「侧」，所以不做拽位缓动 —— 钉在展开那一刻的位置，
     走路 / 出拳全停，只留果冻弹跳和轮着跳的那一拍。
     （mahoragaAI 里也有一道 yrLocked 的门，两道一起挡：这里管位置，那里管决策。）
     它不是「对手」，收束那 100 帧不跟着松绑，判定钟走完才放开。 */
  const m3 = YR.maho;
  if (m3 && m3.alive && holdT) {
    m3.x = YR.momx; m3.y = GROUND;
    m3.vx = 0; m3.vy = 0; m3.onGround = true;
    m3.attacking = 0; m3.telegraph = 0;
    if (m3.charging > 0) m3.charging = 0;
  }

  // ---- 自动判定 ----
  // AI 施术者：按拍子，完美 42% / 失误 58%（同一个哈希定死）；
  // 乱斗：判定直接按完美结算 —— 自动完成的意义就是「不比延迟」，所以不该继承 AI 的失误率。
  if (YR.auto) {
    for (let i = 0; i < YR.notes.length; i++) {
      const nt = YR.notes[i];
      if (nt.judge || YR.t < nt.t) continue;
      const h = yrRand(500 + i);
      yrResolve(i, h < (brawl() ? 1 : 0.42) ? 'perfect' : 'miss');
    }
  }
  // ---- 错过的圈：越过完美窗口还没按，记失误 ----
  for (let i = 0; i < YR.notes.length; i++) {
    const nt = YR.notes[i];
    if (!nt.judge && YR.t > nt.t + YR_WIN) yrResolve(i, 'miss');
  }
  // ---- 果冻跳的计时 ----
  if (YR.hopO > 0) YR.hopO--;
  if (YR.hopF > 0) YR.hopF--;
  if (YR.hopM > 0) YR.hopM--;
  for (let i = YR.fx.length - 1; i >= 0; i--) {
    YR.fx[i].t++;
    if (YR.fx[i].t > YR.fx[i].life) YR.fx.splice(i, 1);
  }
}
/* ------------------------------------------------------------
   果冻弹跳（纯表现层）
   ------------------------------------------------------------
   只由 YR.t 驱动，不消费随机数、也不写回 e.x / e.y —— 所以锁步两端
   算出来的形变一模一样，物理和判定完全不受影响。返回 null 表示这一帧
   不需要形变（不是领域里的人 / 还没开始）。
   ------------------------------------------------------------ */
function yrJelly(e) {
  if (!YR.on || !e) return null;
  if (e !== YR.owner && e !== YR.foe && e !== YR.maho) return null;
  const amp = clamp((YR.t - 4) / 18, 0, 1);        // 拽过来的时候渐入，别一开就抽
  if (amp <= 0.001) return null;
  // 三人各错开相位，不然像镜像；魔虚罗再晚半拍，像被前面两个带着晃
  const ph = (e === YR.owner) ? 0 : (e === YR.foe ? 2.2 : 4.1);
  // 两层不同频率的正弦叠在一起：节奏不整齐，才像一坨会抖的果冻
  const s1 = Math.sin(YR.t * 0.155 + ph);
  const s2 = Math.sin(YR.t * 0.093 + ph * 1.7 + 1.1);
  let sy = 1 + (0.078 * s1 + 0.036 * s2) * amp;
  let lift = 0;
  // 完美的那一拍：轮到谁跳谁跳（起跳拉长、落地压扁）
  const hop = (e === YR.owner) ? YR.hopO : (e === YR.foe ? YR.hopF : YR.hopM);
  if (hop > 0) {
    const k = 1 - hop / YR_HOP;                    // 0 → 1
    lift = Math.sin(Math.PI * k) * YR_HOP_H;
    sy *= 1 + 0.26 * Math.cos(Math.PI * k);
  }
  let sx = 1 - (sy - 1) * 0.62;                    // 拉高就变瘦：体积上大致守恒才 Q
  return {
    sx: clamp(sx, 0.62, 1.34),
    sy: clamp(sy, 0.62, 1.44),
    lift: lift,
  };
}
// R：领域展开（仙台车站）—— 开幕把对手拽到对面，双方钉死，进入 6 秒的音游判定
const YUJI_DOMAIN_INTRO = 54;      // 渐入帧数（0.9 秒）
function yujiR() {
  setCd('r', gojo.cdMax.r);
  const g = gojo;
  g.fieldIntro = YUJI_DOMAIN_INTRO;
  g.field = YR_HOLD;                                 // 领域 7 秒，前 6 秒走音游判定
  // out=60：第 6→7 秒结界才收拢（默认 100 帧会让它在最后一个圈之前就开始缩）
  domains.push({ type: 'yuji', t: 0, dur: YR_HOLD, out: 60, intro: YUJI_DOMAIN_INTRO, owner: g, cast: CAST || null });
  /* 术式封绝盖住「被钉住」的整段：现在双方都锁到 6.5 秒（YR_UNLOCK = 390 帧），封绝跟到同一个点。
     ★ 还要减掉开幕的 YUTA_DOM_IN 帧：那段时间世界停表，宿傩的状态计时根本不走，
       不减的话实际要到 390 + 84 = 474 帧才解封（实测算过）。现在 = 306 帧。 */
  if (!brawl()) sukuna.jutsuSealed = Math.max(sukuna.jutsuSealed, YR_UNLOCK - YUTA_DOM_IN);
  sukuna.attacking = 0; sukuna.telegraph = 0;
  yrStart(g);
  if (!brawl() && sukuna.abyss) Abyss.lockDomain(sukuna);
  /* 结界合拢的瞬间，场上飞着的东西全被吞掉（和日车的法庭、秤的摇奖同一个口径）。
     不清的话：6 秒里谁都不能动，却有一堆弹道慢悠悠穿过去 —— 看着像漏洞。
     用 length = 0 就地清空（弹幕循环自己处理了「数组被清空」这种情形，见 tickProjectiles）。 */
  if (projectiles.length) projectiles.length = 0;
  for (let i = slashes.length - 1; i >= 0; i--) {
    if (slashes[i] && slashes[i].type === 'shrineSlash') slashes.splice(i, 1);   // 宿傩的远程「解」
  }
  doFlash('#2a0a12', .42); doShake(9);
  announce('领域展开', '两侧钉死 —— 细光圈滑进粗判定圈里的一瞬间按下 '
    + keyLabel('blink') + '（手机点屏幕）。', '#ff8a8a', 92);
  sfx.domainIn();
}
// J：迳庭拳 —— 一次挥拳两段伤害（每段 18），两段各自独立判定黑闪
function yujiJ() {
  setCd('atk', gojo.cdMax.atk);
  const hx = gojo.x + gojo.facing * 34, hy = gojo.y - gojo.h / 2;
  slashes.push({ type: 'punch', x: hx, y: hy, dir: gojo.facing, t: 0, dur: 10, hitDone: {}, color: '#ff8a8a' });
  sfx.melee();
}
function yujiBlink() {
  setCd('blink', gojo.cdMax.blink);
  blinkMove(170, 20, 60, '#ffb0a0', '瞬步');
}
