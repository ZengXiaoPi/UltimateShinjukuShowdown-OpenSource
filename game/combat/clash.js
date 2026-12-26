// ================= 领域对抗 · 连点压制 =================
// 两个结界撞在一起不会瞬间分胜负 —— 接触面上咒力互削，谁能持续把咒力灌进去压过对方，
// 谁就能把对方的结界顶碎。对抗期间双方都无法做别的事，宿傩的斩击与弹幕一并停摆。
// 先展开的一方天然占据主导（先手 / 后手 的起始压制量不同）。
// 注：伏黑甚尔的「天逆鉾」不在其中 —— 特级咒具直接刺穿结界，无需对拼。
const CLASH_DUR = 180;                      // 三秒
const CLASH_GAIN = 2.4;                     // 每次连点注入的压制量
const CLASH_TAP_CD = 2;                     // 连点的最小间隔（帧）
const CLASH_FOE = '#ff5a3a';                // 宿傩侧 · 伏魔御厨子
// 本地双人：领域相撞不再比手速（两个人抢一块键盘，比的是谁手快没意义），改转盘。
const CLASH_WHEEL_DUR = 180;                // 3 秒转完（慢慢停，吊足一口气）
const CLASH_WHEEL_SPIN = 5;                 // 整圈数（再叠一个停位角）—— 5 圈配 3 秒，转速和原来一致
// 乱斗：领域落地后的「反制窗口」——先给对手 0.5 秒按 R 开自己的领域，再锁人。
// 留给手机上那段「看到领域 → 反应过来 → 点技能键」的时间，否则永远接不上领域对抗。
const DOMAIN_GRACE = 30;
// 参与对抗的领域（键 = 角色 key）
// 鹿紫云一没有领域：R「术式解放·幻兽琥珀」明确不触发领域对抗机制，故不在此表中

const DOMAIN_CLASH = {
  yuki: {color:'#f4ca89',name:'忉利天坠'},
  gojo:     { color: '#9fd8ff', name: '无量空处' },
  yuji:     { color: '#ff9a9a', name: '无名领域' },
  higuruma: { color: '#ffd76a', name: '诛伏赐死' },
  hakari:   { color: '#5aff9a', name: '坐杀博徒' },
  yuta:     { color: '#a8d8ff', name: '真赝相爱' },
  jogo:     { color: '#ff7a3a', name: '盖棺铁围山' },
  ryomen:   { color: '#ff9a6a', name: '伏魔御厨子' },
  mahito:   { color: '#9fb3c8', name: '自闭圆顿裹' },
  // 伏黑惠的「嵌合暗翳庭」是结界，但**不参与领域对抗**：
  // 它的强度来自影子本身（减速 + 式神强化），不该被别人的领域顶掉、也不该顶掉别人。
  // 所以留在表里（AI 仍认得出「这是我的领域」），但打上 noClash 标记。
  megumi:   { color: '#8fa8c8', name: '嵌合暗翳庭', noClash: true },
};
// 宿傩的回推速度（随难度变化，整体已调低：正常手速的连点足以压制）
function clashDecay() {
  if (brawl()) return 0.05;                              // 乱斗：对称对抗，只留一点中性回推
  return 0.08 * DIFF.clashSpd;   // 领域对抗：宿傩的回推速度随难度变化
}
// ---------- 自动领域对抗（游戏设置里的开关，默认关）----------
// 勾选后不必连点：只要一直按住，压制量就按「理论最高连点速度」注入，
// 也就是每 CLASH_TAP_CD 帧给一次 CLASH_GAIN —— 人手不可能连点得比这更快。
// 键盘按住瞬移键（默认空格），手机按住屏幕任意位置。
// 「屏幕上有手指按着」—— 自动对抗的按住判定全靠它。
// 注意两件事：① 按下状态与「是否已经在对抗中」无关（玩家常常先按住屏幕、对抗才刚开始）；
//            ② 多指时只有最后一根抬起才算松开，系统误发 touchcancel 也不会把按住状态清掉。
const clashPtrs = new Set();  // 手指按下中（Pointer Events 的 pointerId）
let clashTouchHold = false;   // 触屏仍有手指按住
let clashHoldBeats = 0;       // 按住期间的心跳计数（声音 / 震屏节流）
function clashPressing() {
  if (replayOn) return !!replayHold;           // 回放：屏幕按住改读录像覆盖层
  return clashPtrs.size > 0 || clashTouchHold;
}
function clashHoldKey() {
  if (replayOn) return !!replayHeld.blink;     // 回放：同理改读覆盖层
  // 这里直接读物理键，不走 down()：对抗期间玩家可能被判定为「不可操作」，
  // 但按在屏幕上的那根手指依旧应该算压进领域。
  const k = KEYMAP.blink;
  if (k && keys[k]) return true;
  const alias = KEY_ALIAS.blink;
  if (alias && !KEY2ACT[alias] && keys[alias]) return true;
  return false;
}
function simpleClashHold() {
  if (!settings.simpleClash) return false;
  // 联机防线：这里读的是本机物理键 / 触点，没经过锁步层。联机领域对抗目前走轮盘、
  // 不会进到这里；但以后改规则时一旦走到，两端就会各按各的 —— 宁可不生效也不能分岔。
  if (NETG.on) return false;
  return clashHoldKey() || clashPressing();
}
// 玩家自己的领域是否正在展开中（用来判断「先手」）
function myDomainUp() {
  if (yukiDomain(gojo)) return true;
  for (const d of domains) {
    if ((d.type === 'void' || d.type === 'yuji' || d.type === 'court' || d.type === 'yuta' || d.type === 'pachinko')
        && (!brawl() || d.owner === gojo)) return true;
    // 漏瑚的「盖棺铁围山」：只看自己立起的那一座
    if (d.type === 'jogo' && d.owner === gojo && !d.collapsing) return true;
    // 两面宿傩的「伏魔御厨子」也是玩家的领域（ryomen: 区分我的厨子与宿傩的厨子）
    // 漏了这一条时，我先立厨子、宿傩后手再开，会走成「两个厨子各打各的」，接不上领域对抗。
    if (d.type === 'shrine' && d.ryomen && !d.collapsing) return true;
    // 真人的「自闭圆顿裹」
    if (d.type === 'mahito' && !d.collapsing) return true;
  }
  return false;
}
function removeDomain(type) {
  for (let i = domains.length - 1; i >= 0; i--) if (domains[i].type === type) domains.splice(i, 1);
}
// 让宿傩的「伏魔御厨子」领域特效崩溃：不是瞬移移除，而是切到碎裂动画，播完再由 update 移除
// 注意：只崩**宿傩的**厨子（不带 ryomen 标记）—— 镜像对局里我方的厨子还在的时候不能被一起崩掉
function shatterShrineDomain() {
  const s = sukuna;
  if (s) { s.domainActive = 0; s.attacking = 0; s.telegraph = 0; }
  // 清掉残留的必中斩与弹幕，避免崩溃过程中还被结算伤害
  for (let i = slashes.length - 1; i >= 0; i--) if (slashes[i].type === 'shrineSlash') slashes.splice(i, 1);
  for (let i = projectiles.length - 1; i >= 0; i--) if (projectiles[i].type === 'dismantle') projectiles.splice(i, 1);
  for (const d of domains) if (d.type === 'shrine' && !d.ryomen) { d.collapsing = true; if (d.collapseT === undefined) d.collapseT = 0; }
}
// 我方的「伏魔御厨子」被顶碎：神龛切到碎裂动画，并清掉还没落下的自动「解」
// （不清的话，场上残留的 ryoCut 会在结界碎了之后继续砍宿傩）
function shatterMyShrine() {
  for (const d of domains) if (d.type === 'shrine' && d.ryomen) { d.collapsing = true; if (d.collapseT === undefined) d.collapseT = 0; }
  const g = A;
  for (let i = slashes.length - 1; i >= 0; i--) {
    const sl = slashes[i];
    if (sl.type === 'ryoCut' && sl.dmgType === 'ryomen_domain' && (!sl.cast || sl.cast.caster === g)) slashes.splice(i, 1);
  }
  if (g) g.ryoShrineAcc = 0;
}
// 结界碎裂的多边形玻璃碎片
function makeShards(x, y, n, color, spread) {
  const arr = [];
  for (let i = 0; i < n; i++) {
    const a = rand(-Math.PI, 0), k = 3 + Math.floor(rnd() * 3), pts = [];
    for (let j = 0; j < k; j++) pts.push([rand(-0.5, 0.5), rand(-0.5, 0.5)]);
    arr.push({
      x: x + rand(-spread, spread), y: y + rand(-spread * 1.3, spread * 1.3),
      vx: Math.cos(a) * rand(1.2, 7), vy: Math.sin(a) * rand(1, 5.5) - 2.2,
      rot: rand(0, 6.28), vr: rand(-0.24, 0.24),
      size: rand(8, 27), t: 0, life: rand(36, 78), color: color, pts: pts
    });
  }
  return arr;
}
let clash = null;   // { t, val, first, cfg, tapT, pulse, resolved, result, shatter, shards, rings }
function clashActive() { return clash !== null; }
// 玩家自己的领域是否正在持续（用于「领域技能在领域期间不计冷却」）
let playerDomWas = false;
// 「上一次开着领域的那个实体」。重开 / 换人上场会把玩家实体整个换成新对象，
// 靠这个引用就能认出「领域结束」是不是发生在当前这一条命上 —— 旧实体留下的缓存不会再来污染新实体。
let playerDomWho = null;
function playerDomainActive() {
  if (gojo && gojo.key === 'yuta' && gojo.trueDomain > 0) return true;
  for (const d of domains) {
    if (d.type === 'void' || d.type === 'yuji' || d.type === 'court'
        || d.type === 'pachinko' || d.type === 'yuta' || d.type === 'clash' || d.type === 'jogo'
        || d.type === 'mahito' || d.type === 'naoya') {
      // 乱斗：领域必须认归属 —— 否则对手的领域也会被当成「玩家的领域」，
      // 对手领域一结束就把玩家 R 的冷却打回满值（如：秤金次的坐杀博徒 → 日车 R 进 30 秒 CD）
      if (!brawl() || !d.owner || d.owner === A) return true;
    }
  }
  return false;
}

function startDomainClash(firstMover) {
  const cfg = DOMAIN_CLASH[gojo.key];
  if (!cfg) return false;
  clash = {
    t: 0,
    val: firstMover ? 60 : 40,        // 先手占优：先展开的一方先拿到主导
    first: !!firstMover,
    cfg: cfg,
    tapT: 0, pulse: 0,
    resolved: false, result: 0,
    shatter: 0, shards: [], rings: []
  };
  gojo.vx = 0;
  if (sukuna && sukuna.hp > 0) { sukuna.vx = 0; sukuna.attacking = 0; sukuna.telegraph = 0; }
  // 对抗 UI 自带标题与提示：清掉还在播的展开报幕，否则「领域展开」的白字会压在「领域对抗」上
  announcements.length = 0;
  doShake(14);
  sfx.clash();
  return true;
}
// 连点：键盘为空格，手机为点「领域展开」按钮
function clashTap() {
  const c = clash;
  if (!c || c.resolved || c.tapT > 0) return;
  if (brawl()) return brawlClashTap();
  c.tapT = CLASH_TAP_CD;
  c.val = clamp(c.val + CLASH_GAIN, 2, 98);
  c.pulse = 1;
  doShake(2.2);
  sfx.clashTap();
}
function clashTick() {
  const c = clash;
  c.t++;
  if (c.tapT > 0) c.tapT--;
  if (c.tapTB > 0) c.tapTB--;
  c.pulse *= 0.82;
  // 本地双人：转盘判定 —— 不连点、不注入，转完直接结算
  if (c.wheel) { wheelTick(c); return; }
  if (!c.resolved) {
    // 自动领域对抗：按住 = 以最高连点速度持续注入（每 CLASH_TAP_CD 帧一份 CLASH_GAIN）
    if (simpleClashHold()) {
      c.val = clamp(c.val + CLASH_GAIN / CLASH_TAP_CD, 2, 98);
      c.pulse = Math.max(c.pulse, 0.5);
      clashHoldBeats++;
      if (clashHoldBeats % 8 === 0) { sfx.clashTap(); doShake(1.4); }
    } else if (clashHoldBeats) {
      clashHoldBeats = 0;
    }
    // 双人：2P 按住自己的瞬移键同样自动注入（对称实现 —— 否则 1P 开自动、2P 只能连点）
    if (p2On() && settings.simpleClash && downP2('blink')) {
      c.val = clamp(c.val - CLASH_GAIN / CLASH_TAP_CD, 2, 98);
      c.pulse = Math.max(c.pulse, 0.5);
    }
    c.val = clamp(c.val - clashDecay(), 2, 98);
    // 接触面上不断崩落的咒力火花
    if (frame % 2 === 0) {
      particles.push({
        x: W / 2 + rand(-24, 24), y: GROUND - rand(80, 220),
        vx: rand(-2.4, 2.4), vy: rand(-3, -0.4), t: 0, life: rand(14, 28),
        color: rnd() < 0.5 ? c.cfg.color : CLASH_FOE, size: rand(2, 4)
      });
    }
    if (c.t >= CLASH_DUR) resolveClash();
    return;
  }
  clashShatterTick(c);
}
// 结算后的碎裂演出（连点版与轮盘版共用）
function clashShatterTick(c) {
  c.shatter++;
  for (const sh of c.shards) { sh.t++; sh.x += sh.vx; sh.y += sh.vy; sh.vy += 0.34; sh.rot += sh.vr; }
  for (const r of c.rings) { r.t++; r.r += r.spd; }
  if (c.shatter <= 58) return;
  clash = null;
  // 对抗期间普通延迟队列停表。切回常规渲染的同一帧接管胜方领域。
  if (state !== 'play') return;
  if (c.domainHandoff === 'boss') {
    if (!B || B.hp <= 0) return;
    B.domainActive = 520;
    domains.push({ type: 'shrine', t: 0, dur: 520, clashSettled: true });
  } else if (c.domainHandoff === 'player') {
    if (!A || A.hp <= 0) return;
    const skill = SKILL[A.key] && SKILL[A.key].r;
    if (skill) withCast(null, () => finishClashDomain(null, skill));
  } else if (c.domainHandoff === 'challenger') {
    const winner = c.result > 0 ? A : B;
    const loser = c.result > 0 ? B : A;
    if (!brawl() || BRAWL.phase !== 'fight' || winner !== c.challenger || !winner || winner.hp <= 0) return;
    const cast = { caster: winner, target: loser };
    const skill = SKILL[winner.key] && SKILL[winner.key].r;
    if (!skill) return;
    const snap = brawlFxSnapshot();
    withCast(cast, () => finishClashDomain(cast, skill));
    if (snap) brawlStampFx(snap, cast);
  }
}
// 轮盘：0 → to 的减速（easeOutQuad）。cubic 在最后两成时间里几乎不动，看着像提前停了；
// quad 收得更晚 —— 最后半秒指针还在慢慢挪，悬念留到真正停住那一下。
// 胜负在起手那一刻就用战斗随机流定好了（纯运气，一半一半），动画只是把结果演出来 ——
// 不能等转完了再抽，那样指针停在哪儿和抽到的结果会是两回事。
function wheelTick(c) {
  const w = c.wheel;
  if (c.resolved) { clashShatterTick(c); return; }
  const t = Math.min(1, c.t / w.dur);
  w.rot = w.to * (1 - Math.pow(1 - t, 2));
  // 越转越慢，声音也跟着稀疏（像真的在减速）
  const gap = 2 + Math.round(9 * t);
  if (c.t % gap === 0 && t < 0.9) sfx.clashTap();
  if (c.t >= w.dur) {
    w.rot = w.to;
    resolveClash();
    if (w.close) doShake(30);   // 贴线停下：再补一记余震，把「就差一线」砸出来
  }
}
// 三秒到：压制量更高的一方留下领域，另一方的结界当场碎裂
function clashPlayerOnLeft() {
  return !A || !B || A.x <= B.x;
}
function finishClashDomain(cast, skill) {
  const owner = cast ? cast.caster : A;
  const target = cast ? cast.target : B;
  const previous = new Set(domains);
  const saved = { flashColor, flashAlpha, shake, slowmo, muted: sfxMuted };
  const bannerCount = announcements.length;
  const ringCount = fxRings.length;
  const particlesBefore = particles.length;
  sfxMuted = true;
  try { skill(); }
  finally {
    sfxMuted = saved.muted;
    flashColor = saved.flashColor; flashAlpha = saved.flashAlpha;
    shake = saved.shake; slowmo = saved.slowmo;
    announcements.length = Math.min(bannerCount, announcements.length);
    fxRings.length = Math.min(ringCount, fxRings.length);
    particles.length = Math.min(particlesBefore, particles.length);
  }
  for (const d of domains) {
    if (previous.has(d)) continue;
    d.clashSettled = true;
    if (d.type === 'yuji') owner.fieldIntro = 0;
    if (d.type === 'court' && court) {
      court.t = court.intro;
      owner.x = 150; target.x = W - 150;
      owner.y = target.y = GROUND;
      owner.facing = 1; target.facing = -1;
    }
    if (d.type === 'pachinko' && slotIntro) {
      slotIntro = null;
      beginReels(cast, true);
    }
  }
}
function clashDomainVisual(d) {
  if (!d.clashSettled) return d;
  // 只跳过绘制的开场，逻辑帧和收场时间仍由实际领域对象控制。
  const intro = d.type === 'shrine' ? Math.ceil(d.dur * SHRINE_PH_RISE)
    : d.type === 'void' ? YUTA_DOM_IN + 86 : YUTA_DOM_IN;
  const outro = d.type === 'shrine' ? Math.ceil(d.dur * (1 - SHRINE_PH_END)) : (d.out || YUTA_DOM_OUT);
  const hold = Math.max(1, d.dur - outro);
  const t = d.t >= hold ? d.t : Math.max(d.t, intro + d.t * (hold - intro) / hold);
  return { ...d, t: t };
}

function resolveClash() {
  if (brawl()) return brawlResolveClash();
  const c = clash, g = gojo, s = sukuna;
  if (c.resolved) return;
  c.playerOnLeft = clashPlayerOnLeft();
  c.resolved = true;
  clashHoldBeats = 0;                 // 自动对抗的按住计数归零，下一场从头数
  const win = c.val >= 50;
  c.result = win ? 1 : -1;
  const col = c.cfg.color, cx = W / 2, cy = GROUND - 150;
  for (const d of domains) {
    if (!d.collapsing && (win ? d.owner === g : d.type === 'shrine' && !d.ryomen)) d.clashSettled = true;
  }

  // 对抗期间御厨子领域对象的 d.t 一直在走、而 domainActive 被冻结，二者错开了 CLASH_DUR；
  // 失败（领域存活）时把 domainActive 重新对齐到神龛剩余时长，否则神龛背景会先消失、必中斩还在继续。
  // 只对齐**宿傩的**神龛（不带 ryomen 标记）—— 镜像对局里场上可能还有我方的厨子
  if (!win) {
    for (const d of domains) if (d.type === 'shrine' && !d.ryomen) { s.domainActive = Math.max(0, d.dur - d.t); break; }
  }

  doFlash(win ? col : CLASH_FOE, .8);
  doShake(22);
  slowmo = 0.25;
  sfx.shatter();

  if (win) {
    // 宿傩的结界被顶碎
    s.domainActive = 0;
    s.domainCd = Math.max(s.domainCd, Math.round(900 * DIFF.aiMult));
    s.attacking = 0; s.telegraph = 0;
    s.stun = Math.max(s.stun, 110);
    s.jutsuSealed = Math.max(s.jutsuSealed, 300);
    s.aiTimer = Math.max(s.aiTimer, 110);
    // 伏魔御厨子的领域特效崩溃（碎裂动画），而非瞬间消失；同时清掉残留斩击/弹幕
    shatterShrineDomain();
    c.shards = makeShards(cx + 150, cy, 36, CLASH_FOE, 130);
    c.rings = [{ x: cx + 140, y: cy, r: 18, spd: 9.5, t: 0 }, { x: cx + 140, y: cy, r: 0, spd: 6.5, t: 0 }, { x: cx + 140, y: cy, r: -22, spd: 4.2, t: 0 }];
    // 镜像对局（两个伏魔御厨子）：先手的厨子本来就在，说的是「压碎对方」而不是「展开」
    if (c.first && g.key === 'ryomen') {
      announce('领域对抗 · 胜', '后手的「伏魔御厨子」被压碎 —— 我的厨子还立着。', col, 230);
    } else {
      announce('领域对抗 · 胜', '「伏魔御厨子」被压碎 —— ' + c.cfg.name + '，展开。', col, 230);
    }
    if (!c.first) c.domainHandoff = 'player';
  } else if (c.first) {
    // 先手被反压：自己的结界碎裂，御厨子随即展开
    removeDomain('void'); removeDomain('yuji'); removeDomain('court'); removeDomain('yuta');
    if (g.key === 'yuki') {
      removeDomain('yuki');
      setCd('r', g.cdMax.r, g);
    }
    g.trueDomain = 0; g.field = 0;
    // 镜像对局：我方的伏魔御厨子也要跟着碎，并把还没落下的自动「解」清掉
    if (g.key === 'ryomen') { shatterMyShrine(); setCd('r', g.cdMax.r); }
    s.domainStun = 0;
    c.shards = makeShards(cx - 150, cy, 36, col, 130);
    c.rings = [{ x: cx - 140, y: cy, r: 18, spd: 9.5, t: 0 }, { x: cx - 140, y: cy, r: 0, spd: 6.5, t: 0 }, { x: cx - 140, y: cy, r: -22, spd: 4.2, t: 0 }];
    announce('领域对抗 · 败', '结界被「伏魔御厨子」顶碎 —— 宿傩的领域展开！', CLASH_FOE, 230);
    c.domainHandoff = 'boss';
  } else {
    // 后手失败：领域展开被打断，御厨子照常笼罩
    setCd('r', g.cdMax.r);
    c.shards = makeShards(cx - 40, cy, 28, col, 110);
    c.rings = [{ x: cx - 30, y: cy, r: 14, spd: 7, t: 0 }, { x: cx - 30, y: cy, r: -16, spd: 4.6, t: 0 }];
    announce('领域对抗 · 败', '咒力被压了回来 —— 领域展开失败。', CLASH_FOE, 220);
    floater(g.x, g.y - g.h - 20, '展开失败', '#ff8a8a', 20);
  }
}

// 日车「没收」的刑罚逻辑已并入「诛伏赐死」的宣判流程（见 courtResolve）
// who 省略 = 当前主角（故事 / 单机乱斗的 1P）。本地双人时 2P 传 B 进来，走的是同一套判定 ——
// 不能给 2P 另写一份「简化版跳跃」，否则迟早出现「1P 跳不了 2P 能跳」这种不对称。
function tryJump(who) {
  if(duelFilm)return;
  if((who||gojo) && (who||gojo).abyssShock>0)return;
  if ((who || gojo) && (who || gojo).chosoBeam) return;
  if (uraumeFallFrozen(who || gojo) || yukiGarudaRestrained(who || gojo)) return;
  if ((who || gojo) && (who || gojo).todoBroSequence) return;
  if ((who || gojo) && (who || gojo).todoSequence) return;
  if (miwaActionLocked(who || gojo)) return;
  if (paused) return;
  if (naoyaRushLocked(who || gojo) || naoyaRushCaught(who || gojo)) return;
  const g = who || gojo;
  if (domainOpeningNow()) return;           // 领域展开定格中：不能跳
  if (yrLocked(g)) return;                  // 虎杖领域 · 音游判定：双方都锁到 6.5 秒
  if (brawl() && brawlSideLocked(g)) return;
  if (beamOf(g, 'amber') || beamOf(g, 'purity') || beamOf(g, 'geto')) return;   // 光束释放期间：炮手站定（两个模式一致）
  if (g.mgRide) { mgNueRideUp(g); return; }   // 抓着鵺飞行：跳跃键改为往上窜一截，不再起跳
  // 宿傩「解」蓄力中可以起跳，其他蓄力技仍然站定
  const chargeWalkJump = g.key === 'ryomen' && g.chargeSkill === 'q';
  if ((g.charging > 0 && !chargeWalkJump) || g.hp <= 0 || g.collapse > 0) return;
  if (g.mLock > 0 || g.mFinal > 0) return;  // 魔虚罗蓄力（气压冲击 / 终焉）：整段定身，跳也跳不了
  if (mgElephCharging(g)) return;            // 伏黑惠「满象」蓄力：这 1 秒站定聚影，跳不了
  if (g.ryoHeld > 0) return;                // 被「捌」擒住：钉在对方手上，跳不了
  if (slotActive()) return;                 // 老虎机摇奖中：无法行动
  if (courtLocked()) return;                // 法庭开庭中：禁止一切暴力行为
  if (clashActive()) return;                // 领域对抗中：全程站定
  if (g.mgShadow > 0) mgShadowOut(g, true);   // 潜影中按跳跃：直接从影子里跃出来，随后照常起跳
  const maxJump = CHARS[g.key].jumps;
  if (g.jumps >= maxJump) return;
  // 魔虚罗：三段跳，起跳比普通角色高一点、落得也更快
  const isMaho = g.key === 'mahoraga';
  g.vy = isMaho ? (g.jumps === 0 ? -18 : (g.jumps === 1 ? -14 : -12)) : (g.jumps === 0 ? -(CHARS[g.key].jumpSpeed || 14) : -12);
  g.jumps++;
  g.onGround = false;
  if (isMaho && g.jumps >= 2) {
    // 第二 / 第三段：脚下金色光环
    fxRings.push({ x: g.x, y: g.y + 2, t: 0, dur: 20, r0: 14, r1: 74, color: '#ffd76a', w: 4 });
    fxRings.push({ x: g.x, y: g.y + 2, t: 0, dur: 14, r0: 6, r1: 48, color: '#fff2c8', w: 2 });
    burst(g.x, g.y - 2, 16, '#ffd76a', 4, 26);
    floater(g.x, g.y - g.h - 8, g.jumps === 2 ? '二段跳' : '三段跳', '#ffd76a', 13);
    sfx.jump2();
  } else if (g.jumps === 2) {
    burst(g.x, g.y - 4, 14, CHARS[g.key].color, 5);
    floater(g.x, g.y - g.h - 8, '二段跳', CHARS[g.key].color, 13);
    sfx.jump2();
  } else if (g.jumps >= 4) {
    burst(g.x, g.y - 4, 22, '#ffffff', 6);
    floater(g.x, g.y - g.h - 8, '四段跳', '#ffffff', 14);
    sfx.jump2();
  } else if (g.jumps === 3) {
    burst(g.x, g.y - 4, 20, CHARS[g.key].color, 6);
    floater(g.x, g.y - g.h - 8, '三段跳', CHARS[g.key].color, 14);
    sfx.jump2();
  } else {
    sfx.jump();
  }
}
// 「十影之法解除」：让还活着的魔虚罗当场崩解。
// 受肉成原身 / 被处刑 / 战斗收场都走这里 —— 宿傩一旦不再是十影之身，场上就不该再有魔虚罗；
// 任何一条漏掉的路径，由 update() 里那道「phase 2 不许有魔虚罗」的闸门兜底。
function banishMahoraga(fx) {
  if (!mahoraga || !mahoraga.alive) return false;
  mahoraga.alive = false;
  mahoraga.hp = 0;
  mahoraga.vx = 0; mahoraga.vy = 0;
  mahoraga.telegraph = 0; mahoraga.attacking = 0;
  if (fx !== false) {
    burst(mahoraga.x, mahoraga.y - mahoraga.h / 2, 54, '#e8e0ff', 9, 70);
    burst(mahoraga.x, mahoraga.y - 40, 30, '#ffffff', 7, 50);
    fxRings.push({ x: mahoraga.x, y: mahoraga.y - mahoraga.h / 2, t: 0, dur: 28, r0: 8, r1: 132, color: '#e8e0ff', w: 5 });
  }
  // 十影已解除：这一局不再召唤（否则变身途中还可能被重新召出来）
  if (sukuna) sukuna.mahoSummoned = true;
  return true;
}
function incarnationCutPending(){return B && B.abyss && B.transforming && !B.abyss.used;}
function interruptIncarnationDomains(g,s){
  if(YR.owner===g){yrStop();g.field=g.fieldIntro=0;}
  if(slotActive()){slot=slotIntro=slotPending=slotLast=null;g.rolling=0;}
  court=null;clash=null;
  if(g.todoBroSequence){g.todoBroSequence.bufferedBlink=false;todoBroSequenceTick(g);}
  if(g.todoGrabDash){g.todoGrabDash=null;setCd('r',g.cdMax.r,g);}
  if(miwaDomainActive(g))miwaEndDomain(g);
  if(g.key==='yuta'){
    g.trueDomain=0;yutaClearDomain();
    if(g.chargeSkill==='r'){g.charging=0;g.chargeSkill=null;}
    const beam=beamOf(g,'purity');if(beam)beam.done=true;
  }
  if(g.key==='ryomen')shatterMyShrine();
  for(let i=domains.length-1;i>=0;i--){const d=domains[i];
    if(d.owner===g || d.type==='clash'){if(d.type==='void'||d.voidFx)s.domainStun=0;domains.splice(i,1);}
  }
}
function startTransform() {
  const s = sukuna;
  // 变身中 / 已经是原身：不再重复触发（幻兽琥珀这类无视锁血的伤害会反复打穿 10% 线，
  // 每次都重进这里会把 transformT 打回 210，变身永远走不完）
  if (s.transforming || s.phase !== 1) return;
  // 进入二阶段 = 受肉成原身：十影之法随之解除，还活着的魔虚罗当场崩解
  if(s.abyss) Abyss.clear(s);
  const mahoGone = banishMahoraga();
  s.transforming = true; s.transformT = 210;
  if(s.abyss)s.interruptPlayerDomain=true; // 领域自身伤害可能触发受肉，等当前判定栈退出再收招。
  s.domainActive = 0; s.vx = 0; s.healPool = 0; s.attacking = 0; s.telegraph = 0;
  doFlash('#ffffff', .6); doShake(14);
  announce('「——别急，还没完呢。」',
    '宿傩开始受肉 · 肉体重组中，伤害无效！' + (mahoGone ? '　十影之法解除，魔虚罗当场崩解。' : ''),
    '#ffb0b0', 230);
  sfx.transform();
}
function aimFinalSlash(ss) {
  const cx=gojo.x, cy=gojo.y-gojo.h/2;
  ss.aim={cx,cy,ang:Math.atan((cx-W/2)*(cy-ss.yTop)/((W/2)*(W/2)))};
}
function startSpaceSlash() {
  const s = sukuna;
  s.spaceLock = true; s.spaceSlashUsed = true;
  if(s.abyss&&fugaBoss&&fugaBoss.noGroundFire)fugaBoss=null;
  if(s.abyss) Abyss.clear(s);
  s.domainActive = 0; s.attacking = 0; s.telegraph = 0; s.vx = 0;
  // 前四档横扫地面，第五档在出刀前一秒定线。
  s.spaceSlash = { t: 0, charge: s.abyss?264:200, yTop: GROUND - 110, yBot: GROUND };
  if(s.abyss){s.spaceSlash.lockAt=s.spaceSlash.charge-60;aimFinalSlash(s.spaceSlash);}
  /* 空间斩是直接把 hp 清零（见 spaceSlashTick），不走 playerHitRaw —— 虎杖领域无敌也挡不住，
     而领域把他钉在地面横斩带里，等于必死。所以宿傩一蓄力就强制收掉虎杖领域：
     下一帧 yrTick 解锁，留 3 秒多给他跳起来躲。yrForceEnd 只标 collapsing，不在本栈里 yrStop。 */
  if (YR.on && YR.owner === gojo) {
    yrForceEnd();
    if(!s.abyss)announce('领域 · 强制解除', '空间斩斩断结界！跳起来躲开地面横斩 ——', '#ffd2d2', 240);
  }
  doFlash('#ff3a3a', .4); doShake(10);
  if(!s.abyss)announce('世界斩 ·「空间斩断」', '「——这一击，连同大地与空间一并斩断。」', '#ff3a3a', 240);
  sfx.spaceCharge(!!s.abyss);
  if(s.abyss)Abyss.chantAt(0);
}
function spaceSlashTick() {
  const s = sukuna, ss = s.spaceSlash;
  ss.t++;
  if(s.abyss){
    Abyss.chantAt(ss.t);
    if(ss.t<=ss.lockAt)aimFinalSlash(ss);
  } else if (frame % 4 === 0) {
    // 预警带上沿的空间裂纹
    particles.push({
      x: rand(0, W),
      y: ss.yTop + rand(-8, 8), vx: 0, vy: rand(-1, 1), t: 0, life: 22, color: '#ff5a5a', size: rand(2, 4)
    });
  }
  if (ss.t < ss.charge) return;
  resolveSpaceSlash(s,ss,false);
}
function resolveSpaceSlash(s,ss,instant){
  // ===== 斩下 =====
  doFlash('#ffffff', .85); doShake(20); slowmo = 0.25;
  sfx.spaceFire();
  // 仅第五档吟唱终斩使用锁定线；受肉瞬斩与前四档共用固定水平切口。
  const aim=instant?null:ss.aim;
  const cx=aim?aim.cx:W/2,cy=aim?aim.cy:ss.yTop,ang=aim?aim.ang:0;
  slashes.push({ type: 'spaceSlash', cx,cy,ang,yTop: ss.yTop, yBot: ss.yBot, t: 0, dur: 45 });
  burst(cx, cy, 60, '#ffffff', 9, 50);
  // 身体中心仍压在横斩高度内即被斩断（闪避帧 / 术式解放的无敌都算躲过）
  const inZone = aim ? Math.abs(gojo.y-gojo.h/2-cy-(gojo.x-cx)*Math.tan(ang)) < gojo.h/2
                     : (gojo.y - gojo.h / 2) > ss.yTop;
  const warded = !!gojo.todoGrabDash || gojo.blinkInvuln > 0 || gojo.amberWardT > 0 || naoyaRushLocked(gojo) || miwaDomainActive(gojo);
  const parried = inZone && gojo.hp > 0 && miwaParryHit(gojo, 1, 'ryomen_space', { source: s, silentGuard: !instant&&!!s.abyss&&(mode==='story'||trainLive()) });
  const lethal = inZone && !warded && !parried && gojo.hp > 0;
  const amberSaved = lethal && kashimoLethalSave();
  if(instant && s.abyss){
    if(!lethal && gojo.hp>0){
      announce('空间斩断',parried?'「……什么？竟然接下了这一斩？」':'「……什么？你竟然看穿了这一斩？」','#ff8875',114,true);
    }else Abyss.banner(s,'cut',84);
  }
  if (lethal && !amberSaved) {
    // 没躲过：当场秒杀
    gojo.hp = 0;
    const room=!instant&&s===B&&s.abyss&&s.phase===2&&s.hp>0&&gojo===A&&A.key==='yuki'&&yukiDomain(A);
    if(room&&room.t<room.dur&&state==='play'&&!duelFilm&&!mahoCine&&(mode==='story'||(trainLive()&&!TRAIN.god))){
      s.spaceSlash=null;slowmo=1;Abyss.stopChant();
      duelFilm={id:'yuki',t:0,end:DUEL_FILMS.yuki.end,owner:A,boss:B,phase:2,side:B.x>=A.x?1:-1,ax:A.x,ay:A.y,bx:B.x,by:B.y,skyT:room.t,cx,cy,ang};
      return;
    }
    // 受肉瞬斩与原身终斩共用败北演出；闪避反杀仍仅在非瞬斩分支判断。
    if(s===B&&s.abyss&&s.hp>0&&gojo===A&&A.key==='gojo'&&state==='play'&&!duelFilm&&!mahoCine&&(mode==='story'||(trainLive()&&!TRAIN.god))){
      s.spaceSlash=null;slowmo=1;Abyss.stopChant();
      duelFilm={id:'gojoCut',owner:A,boss:B,t:0,end:DUEL_FILMS.gojoCut.end,phase:s.phase,side:B.x>=A.x?1:-1,ax:A.x,ay:A.y,bx:B.x,angle:ang};
      return;
    }
    floater(gojo.x, gojo.y - gojo.h / 2, '空 间 斩 断', '#ffffff', 30);
    burst(gojo.x, gojo.y - gojo.h / 2, 70, '#c8d8ff', 10, 70);
    onGojoDeath(true);
    if(trainLive() && TRAIN.god && !instant){s.spaceLock=false;s.stun=160;}
  } else if(!instant) {
    // 躲过、招架或被幻兽琥珀救下：锁血解除，宿傩力竭硬直
    s.spaceLock = false;
    s.stun = 160;
    if(s.abyss&&gojo.hp>0){
      if(parried&&gojo.key==='miwa')startDuelFilm('miwa');
      // 命中线上靠闪避帧穿斩，或从锁定线内瞬移出去。单跳、其他无敌都不触发。
      else if(gojo.key==='gojo'&&gojo.dodgeInvuln>0&&gojo.blinkInvuln>0&&
              (inZone||ss.blinkFromLine))startDuelFilm('gojo');
    }
    if(!duelFilm)announce(parried ? '招架了空间斩！' : amberSaved ? '幻兽琥珀抵消了致命伤！' : '空间斩落空了！',
      '宿傩力竭硬直，锁血解除——就是现在，了结他！', '#9fd8ff', 190);
  }
  s.spaceSlash = null;
}
