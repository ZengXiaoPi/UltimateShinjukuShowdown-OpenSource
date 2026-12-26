const RIG_SCALE = 1.18;        // 素体 60px → 游戏里约 71px，接近原本身量
// 只校准游戏显示倍率：保留工坊预设的体型、发型和武器参数。
if (RIG.CHARS.toji && RIG.CHARS.toji.tojiFeatures) RIG.CHARS.toji.gameScale = 1.18;
// 原身精细模型待机从脚底到发尖约 81 单位；玩家使用约 86px 的显示高度。
RIG.CHARS.ryomen.gameScale = 1.06;
const RIG_SWING = 13;          // 一次普攻的挥击帧数
// 魔虚罗的挥击刻意放慢（34 帧），笨重的巨体动作不能快
const RIG_SWING_MAHO = 34;
const MAHO_CHOP_CONTACT = .56;
const RIG_SWING_YUTA = 15;
function swingFrames(key) {
  if (key === 'yuta') return RIG_SWING_YUTA;
  return key === 'mahoraga' ? RIG_SWING_MAHO : RIG_SWING;
}
// 每个角色的持械方式：决定过顶劈落的起手角度
const RIG_ATK = {
  gojo: 'punch', yuji: 'punch', higuruma: 'hammer',
  kashimo: 'staff', toji: 'slash', hakari: 'punch', yuta: 'slash',
  jogo: 'punch', megumi: 'slash', mahoraga: 'hammer',
};
/* 乱斗模式「随机位」的神秘小人：与普通角色同一套素体 / 同一套待机动画，
   只是没有 hairType（＝完全不画头发）且配色调成灰。只出现在编成界面与 HUD 上，
   不会进 CHARS（否则故事模式左侧会多出一个角色按钮）。 */
RIG.CHARS.__mq = {
  name: '？？？',
  skin: '#b2b3be', cloth: '#a4a5b0', clothDark: '#94959f', lower: '#b0b1bc',
  accent: '#c2c3cf', sash: '#7c7d88',
  armStyle: 'short', weapon: 'none', atk: 'punch',
};
/* ===================== 真人 / 多魂异性体 / 人类：来自用户建模文件 ===================== */
RIG.CHARS['mahito'] = {
  name: '真人', tag: '咒灵 / 无为转变', hair: '#b9c1cf', hairDark: '#79818f',
  hairType: 'longpony', hairLen: 1.8, bandColor: '#6f7785', skin: '#f3e9e0',
  skinDark: '#d9cabf', marks: '#3a3238', cloth: '#16171c',
  clothDark: '#0b0c10', lower: '#1a1b20', accent: '#9fb3c8', outfit: 'tee',
  pattern: 'seam', patternColor: '#e8ecf2', armStyle: 'short', shoe: 'none',
  shoeColor: '#f2f3f5', soleColor: '#20222a', choker: '#15151a',
  stitches: true, stitchColor: '#4a3b40', weapon: 'none', atk: 'punch',
  pro: { headR: 12, neck: 1, torso: 19, leg: 16, chest: 19, hip: 17, armW: 6.2, armL: 14, legW: 9.2, hipSpread: 2.3 },
  gameScale: 1.18, robe: false,
};
RIG.CHARS['kikon'] = {
  name: '多魂异性体', tag: '咒灵 / 骨面 · 鬃毛 · 肌肉', hair: '#5c2c27',
  hairDark: '#301614', hairType: 'mane', hairLen: 2.7, bandColor: '#3a1c19',
  skin: '#d7cbb6', skinDark: '#ab9d86', marks: '#2b2622', cloth: '#c8b79b',
  clothDark: '#9c8d74', lower: '#bfae93', accent: '#9a2f28', pattern: 'none',
  armStyle: 'bare', shoe: 'none', skull: true, skullColor: '#ece6da',
  skullDark: '#b1a796', muscle: true, muscleColor: '#f4efe6', weapon: 'none',
  atk: 'punch',
  pro: { headR: 12.4, neck: 1.2, torso: 23, leg: 21, chest: 27, hip: 21, armW: 7.6, armL: 18.5, legW: 10.6, hipSpread: 2.9 },
  gameScale: 1.86,
};
RIG.CHARS['custom'] = {
  name: '通用 · 男', tag: '素体', hair: '#23232d', hairDark: '#0d0d13',
  hairType: 'short', bandColor: '#8e96a4', skin: '#f0dcc6',
  skinDark: '#d6c2b0', marks: '#2a1214', cloth: '#23262c',
  clothDark: '#121418', lower: '#2a2a33', accent: '#7ecbff', outfit: 'tee',
  pattern: 'none', armStyle: 'short', shoe: 'none', weapon: 'none',
  atk: 'punch',
  pro: { headR: 10.8, neck: 0.4, torso: 19, leg: 16, chest: 19, hip: 17, armW: 6.2, armL: 14, legW: 9.2, hipSpread: 2.3 },
  gameScale: 1,
};
// 把实体的运动状态翻译成一帧姿势
function rigPose(g) {
  if (uraumeFallFrozen(g) && g.uraumeFrozenPose) return Object.assign({}, g.uraumeFrozenPose);
  if (naoyaFrozen(g) && g.naoyaFrozenPose) return Object.assign({}, g.naoyaFrozenPose);
  if (miwaLateCutActive(g)) return Object.assign({}, g.miwaLateCut.pose);
  const pose = rigPoseActive(g);
  if (g.key === 'miwa' && g.miwaPoseExit) {
    const exit = g.miwaPoseExit;
    const progress = clamp((frame - exit.start) / (g.swing > 0 ? 5 : 9), 0, 1);
    if (progress >= 1 || (g.swing > 0 && pose.miwaDrawn === true && !g.miwaSheathed)) g.miwaPoseExit = null;
    else if (exit.pose) miwaBlendStance(pose, exit.pose, progress);
  }
  if (g.key === 'miwa') pose.miwaDrawn = !g.miwaSheathed;
  if (g.hp > 0) g.naoyaLastPose = Object.assign({}, pose);
  return pose;
}
const MIWA_STEP_SWING = 6;
function miwaStepPose(progress) {
  const p = progress * progress * (3 - 2 * progress);
  return Object.assign(RIG.idleOf('miwa', 0), {
    ap: .35 + p * .35, strike: p, armA: 3.02 - 2.04 * p, armB: -.45 - .23 * p,
    miwaBladeAngle: 2.1 + 1.6 * p + (3.02 - 2.04 * p) * .72,
    lean: -.08 + .28 * p, bob: 2 * p, legA: .24, legB: -.23,
  });
}
function miwaBlendStance(pose, from, progress) {
  const amount = progress * progress * (3 - 2 * progress);
  for (const part of ['legA', 'legB', 'bob', 'lean', 'lunge', 'armA', 'armB']) {
    const initial = from[part] || 0;
    pose[part] = initial + ((pose[part] || 0) - initial) * amount;
  }
}
// 双脚飞踢姿态：东堂的黑闪踢与虎杖的补踢共用（extend 0=起脚 1=完全踢出）
function todoKickPose(key, extend) {
  const pose = RIG.idleOf(RIG.CHARS[key] ? key : 'todo', 0);
  pose.legA = .72 + extend * .95;
  pose.legB = .48 + extend * 1.06;
  pose.lean = -.20 - extend * .55;
  pose.armA = 1.08 - extend * 1.52;
  pose.armB = -.48 - extend * .83;
  pose.bob = 3 * (1 - extend);
  return pose;
}
const YUKI_MOTION_PARTS=['armA','armB','legA','legB','lean','lunge','bob'];
// 每组依次是时间、双臂、双腿、躯干倾斜、重心前移和下压。
const YUKI_MOTIONS={
  q:[[0],[6,3.48,-.9,.2,-.32,-.28,-2,2],[10,1.45,.58,.34,-.33,.38,4,2],[13,.86,.18,.2,-.2,.18,2,1],[19]],
  e:[[0,.56,-.85,.32,-.31,.08,-1,2],[5,.85,-1.3,.87,-.19,-.20,-2,3],[8,.92,-1.13,1.58,.17,-.34,2,-1],[12,.56,-.75,.88,.06,-.16,1,0],[19]],
  r:[[0,.62,-.62,.28,-.25,-.06,0,3],[7,.88,-1.20,.81,-.21,-.18,0,2],[13,1.15,-1.12,1.58,.16,-.32,3,-1],[20,2.5,-2.4,.16,-.25,-.20,0,0],[29]],
};
function yukiActionPose(g) {
  const motion=g.yukiMotion, steps=YUKI_MOTIONS[motion.slot], age=motion.slot==='q'?motion.steps:frame-motion.start;
  const index=steps.findIndex((step,i)=>i>0 && age<step[0]);
  if(index<1) return null;
  const from=steps[index-1], to=steps[index];
  const t=clamp((age-from[0])/(to[0]-from[0]),0,1), ease=t*t*(3-2*t);
  const pose=RIG.idleOf('yuki',0);
  YUKI_MOTION_PARTS.forEach((part,i)=>{
    const first=from[i+1] == null ? (pose[part] || 0) : from[i+1], last=to[i+1] == null ? (pose[part] || 0) : to[i+1];
    pose[part]=first+(last-first)*ease;
  });
  return pose;
}
function rigPoseActive(g) {
  if(g.key==='yuki' && g.yukiMotion){
    const pose=yukiActionPose(g);
    if(pose) return pose;
  }
  const duelSwing = todoDuelSwingPose(g, g.key);
  if (duelSwing) return duelSwing;
  if (g.key === 'yuji' && g.comboRush) {
    const pose = RIG.atkOf('yuji', .62);
    pose.lean = .28;
    return pose;
  }
  if (g.todoGrabDash || (g.todoSequence && g.todoSequence.dash)) {
    const pose = RIG.walkOf('todo', (frame - (g.todoGrabDash || g.todoSequence).start) * .08);
    pose.lean = .29;
    return pose;
  }
  const bodyMove = g.todoBodyMove;
  if (g.key === 'todo' && bodyMove && frame - bodyMove.start < 12) {
    const age = frame - bodyMove.start;
    const strike = age < 3 ? 1 - age * .08 : (12 - age) / 12;
    const pose = RIG.atkOf('todo', .54 + age * .032);
    if (bodyMove.move === 'elbow') {
      pose.lean = -.15 * strike;
      pose.armA = 1.86 * strike;
      pose.armB = -.85 * strike;
      pose.lunge = 5 * strike;
    } else if (bodyMove.move === 'knee') {
      pose.legA = 1.39 * strike;
      pose.legLiftA = 5 * strike;
      pose.legB = -.20 * strike;
      pose.lean = -.29 * strike;
      pose.armA = 1.12 * strike;
      pose.armB = -.82 * strike;
    }
    return pose;
  }
  if ((g.todoSequence && g.todoSequence.kick) || frame < (g.todoKickUntil || 0)) {
    const recovery = frame < (g.todoKickUntil || 0);
    const extend = recovery ? clamp((g.todoKickUntil - frame) / 8, 0, 1)
      : clamp((frame - g.todoSequence.start - 5) / 5, 0, 1);
    return todoKickPose(g.key, extend);
  }
  const key = RIG.CHARS[g.key] ? g.key : 'gojo';
  if (key === 'miwa' && g.miwaCutFx && frame < g.miwaCutFx.until && g.swing > 0) {
    const age = frame - g.miwaCutFx.start;
    const pose = RIG.atkOf(key, .42 + .58 * clamp(age / 12, 0, 1));
    pose.lean = .14 * (1 - clamp(age / 12, 0, 1));
    return pose;
  }
  if (key === 'miwa' && g.miwaStance && frame < g.miwaStance.until) {
    const pose = RIG.idleOf(key, 0);
    const stance = g.miwaStance;
    const age = frame - stance.start;
    const breath = Math.sin(age * Math.PI / 29);
    const body = RIG.CHARS[key].pro;
    const grip = clamp(age / 10, 0, 1);
    const handleX = 15.5 * Math.cos(.14) - 2 * Math.sin(.14);
    const handleY = -15.5 * Math.sin(.14) - 2 * Math.cos(.14);
    pose.legA = .12;
    pose.legB = -.12;
    pose.bob = 1.3 * grip + breath * .42;
    pose.lean = .04 + breath * .024;
    pose.lunge = 0;
    pose.armA = Math.atan2(handleX - body.chest * .5 - body.armW * .3, handleY + body.torso - 3);
    pose.armB = -.42 - breath * .055;
    pose.ap = 0;
    const progress = clamp((age + 1) / (stance.slot === 'e' ? 4 : 9), 0, 1);
    miwaBlendStance(pose, stance.pose || RIG.idleOf(key, 0), progress);
    return pose;
  }
  if (key === 'miwa' && g.miwaStepStart != null && frame - g.miwaStepStart < 14 && !(g.miwaPunchStart >= g.miwaStepStart))
    return miwaStepPose(clamp((frame - g.miwaStepStart) / MIWA_STEP_SWING, 0, 1));
  if (g.naoyaRush) {
    const pose = RIG.idleOf(key, 0);
    // armB 在角色背侧，面向翻转时会和敌人的站位一起镜像。
    pose.armB = -1.65 + .45 * Math.sin(g.naoyaRush.elapsed * Math.PI * 2 * 24 / 180);
    const lift = clamp(g.naoyaRush.elapsed / 180, 0, 1);
    // 保留起手位置，让前侧手继续扫过头顶，而不是抬到一半就收住。
    pose.armA = -2.28 - .90 * lift;
    pose.handOverHead = true;
    return pose;
  }
  if (g.naoyaRun && g.naoyaRun.tick <= g.naoyaRun.duration) {
    const pose = RIG.walkOf(key, g.naoyaRun.tick * .2);
    pose.naokoRearArm = true;
    return pose;
  }
  let tgt;
  if (g.swing > 0) {
    const progress = 1 - g.swing / swingFrames(key);
    if (key === 'mahoraga' && g.mahoBasicContactFrame === frame && mahoWorkshopOn())
      tgt = MAHORAGA_MODEL.attack(MAHO_CHOP_CONTACT);
    const punch = key === 'miwa' && g.miwaSheathed && frame - g.miwaPunchStart < swingFrames(key);
    if (key === 'miwa' && !g.miwaSheathed) {
      // 用工坊预览的直立挥刀。短挥击不能再做低通插值，否则刀和手臂会错过下劈关键帧。
      const sword = TODO_EDITOR_RIG.atkOf(key, clamp(progress, 0, 1));
      RIG.blend(g._rig || (g._rig = RIG.blank()), sword, 1);
      return sword;
    }
    if (!tgt) tgt = punch ? RIG.attack('punch', progress) : RIG.atkOf(key, progress);
  } else if (g.walkT === undefined) {
    return RIG.idleOf(key, 0);               // 立绘 / 残影等静态场合：不插值
  } else if (g.onGround && Math.abs(g.vx || 0) > 0.55) {
    tgt = RIG.walkOf(key, g.walkT);
  } else {
    tgt = RIG.idleOf(key, frame * 0.016);
  }
  const cur = g._rig || (g._rig = RIG.blank());
  if (key === 'mahoraga' && mahoWorkshopOn()) {
    RIG.blend(cur, tgt, 1);
    return Object.assign({}, tgt, {wheel:adaptWheelSpin(g.adaptWheel)});
  }
  const out = RIG.blend(cur, tgt, g.swing > 0 ? 0.46 : 0.24);
  if(key==='gojo'||key==='gojoHy'){
    out.gojoBreath=g.onGround && !(g.swing>0) && tgt.gojoBreath!==undefined
      ? (out.gojoBreath||0)*.76+tgt.gojoBreath*.24 : 0;
  }
  if (key === 'naoya') out.naokoRearArm = !(g.swing > 0) && g.onGround && Math.abs(g.vx || 0) > 0.55;
  if (key === 'miwa') {
    out.miwaBladeAngle = tgt.miwaBladeAngle == null ? undefined : tgt.miwaBladeAngle + (out.armA - tgt.armA) * .72;
  }
  if (key === 'toji' || key === 'yuta') out.tojiBladeAngle = tgt.tojiBladeAngle;
  if (key === 'kashimo' && RIG.CHARS[key].outfit === 'kashimoUniform') {
    out.kashimoStaffAngle = tgt.kashimoStaffAngle;
    if (g.swing > 0) out.lean = tgt.lean; // 不把跑步的前倾带进直立攻击。
  }
  if (key === 'higuruma' && RIG.CHARS[key].outfit === 'higurumaSuit') {
    out.ap = g.swing > 0 ? tgt.ap : undefined;
    if (g.swing > 0) out.lean = tgt.lean;
  }
  if (key === 'gojo' || key === 'gojoHy' || key === 'yuji' || key === 'gojoSwim' || key === 'toji') {
    out.gojoLiftA = (out.gojoLiftA || 0) * .76 + (tgt.gojoLiftA || 0) * .24;
    out.gojoLiftB = (out.gojoLiftB || 0) * .76 + (tgt.gojoLiftB || 0) * .24;
    out.ap = g.swing > 0 ? tgt.ap : undefined;
  }
  if (RIG.CHARS[key].wheel) out.wheel=adaptWheelSpin(g.adaptWheel);
  return out;
}
function turnAdaptWheel(g){
  const w=g.adaptWheel||(g.adaptWheel={steps:0,end:frame,duration:36});
  w.steps++;w.end=Math.max(frame,w.end)+w.duration;
}
function adaptWheelSpin(w){
  if(!w)return 0;
  const left=Math.max(0,w.end-frame)/w.duration,pendingTurns=Math.ceil(left),u=pendingTurns-left;
  return (w.steps-pendingTurns+u*(2-u))*2*Math.PI;
}
function todoDuelSwingPose(g, key) {
  if (!g.todoDuelSwing) return null;
  const age = frame - g.todoDuelSwing.at;
  if (age < -24 || age > 8) return null;
  if (key !== 'mahoraga') return RIG.atkOf('ryomen', (age + 24) / 32);
  // 魔虚罗贴图动画需要自己的分片姿势，且剑必须在领域既有命中帧落下。
  const contact = mahoWorkshopOn() ? MAHO_CHOP_CONTACT : .52;
  const progress = age <= 0 ? contact * (age + 24) / 24 : contact + (1 - contact) * age / 8;
  const pose = RIG.atkOf('mahoraga', progress);
  pose.wheel=adaptWheelSpin(g.adaptWheel);
  return pose;
}
// 宿傩 / 魔虚罗专用的姿势：攻击进度由各自 AI 的计时器换算，行走相位跟着位移走
function rigPoseBoss(g, key, ap) {
  if (uraumeFallFrozen(g) && g.uraumeFrozenPose) return Object.assign({}, g.uraumeFrozenPose);
  const duelSwing = todoDuelSwingPose(g, key);
  if (duelSwing) return duelSwing;
  if (naoyaFrozen(g) && g.naoyaFrozenPose) return Object.assign({}, g.naoyaFrozenPose);
  if (miwaLateCutActive(g)) return Object.assign({}, g.miwaLateCut.pose);
  const vessel=key==='sukuna' && settings.bossModel!=='classic';
  let tgt;
  if (ap !== null && ap !== undefined) {
    tgt = RIG.atkOf(key, clamp(ap, 0, 1));
    if (key === 'sukuna') {
      // 收紧受肉阶段的挥砍姿态，保留原有攻击逻辑和关键帧节奏。
      tgt.armA *= .72;
      tgt.armB *= .78;
      tgt.armFrom *= .72;
      tgt.armNow *= .72;
      tgt.lean *= .66;
      tgt.lunge *= .58;
    }
  } else if (g.onGround && Math.abs(g.vx || 0) > 0.4) {
    g._walkT = (g._walkT || 0) + Math.abs(g.vx) * 0.0034;
    tgt = vessel ? TODO_EDITOR_RIG.walkOf('gojo',g._walkT) : RIG.walkOf(key, g._walkT);
  } else {
    tgt = vessel ? RIG.blank() : RIG.idleOf(key, frame * 0.016);
  }
  if (RIG.CHARS[key].wheel) tgt.wheel=adaptWheelSpin(g.adaptWheel);
  const cur = g._rig || (g._rig = RIG.blank());
  if (key === 'mahoraga' && mahoWorkshopOn()) {
    RIG.blend(cur, tgt, 1);
    return tgt;
  }
  const pose = RIG.blend(cur, tgt, ap !== null && ap !== undefined ? 0.42 : 0.22);
  if (key === 'mahito' && RIG.CHARS[key].outfit === 'mahitoSheet') {
    for (const k of ['gojoLiftA','gojoLiftB']) pose[k] = (pose[k] || 0) * .78 + (tgt[k] || 0) * .22;
    if (ap !== null && ap !== undefined) pose.lean = tgt.lean;
  }
  if (key === 'yuta') {
    pose.tojiBladeAngle = tgt.tojiBladeAngle;
    pose.ap = tgt.ap;
    pose.gojoLiftA = tgt.gojoLiftA;
    pose.gojoLiftB = tgt.gojoLiftB;
  }
  if (key === 'kashimo' && RIG.CHARS[key].outfit === 'kashimoUniform') {
    pose.kashimoStaffAngle = tgt.kashimoStaffAngle;
    if (ap !== null && ap !== undefined) pose.lean = tgt.lean;
  }
  if (key === 'higuruma' && RIG.CHARS[key].outfit === 'higurumaSuit') {
    pose.ap = tgt.ap;
    if (ap !== null && ap !== undefined) pose.lean = tgt.lean;
  }
  if(vessel){
    for(const k of ['gojoLiftA','gojoLiftB']) pose[k]=(pose[k]||0)*.78+(tgt[k]||0)*.22;
    pose.ap = ap !== null && ap !== undefined ? tgt.ap : undefined;
  }
  g.naoyaLastPose = Object.assign({}, pose);
  return pose;
}
// 怀玉篇剧情对战：地图铺得更大，人物按同一比例收一点（脚下锚点不变）
// 注意：这个系数要能在脚本加载期安全调用，所以用一个提前声明的 var，而不是直接读 HY_DUEL

const animationFrames=new WeakMap();
function bossAttackProgress(s) {
  const key = s.phase === 1 ? 'sukuna' : 'sukunaTrue';
  let ap = null;
  if (s.attacking > 0) {
    const total = (s.attackKind === 'ranged') ? 20 : 46;
    ap = 1 - s.attacking / total;
  } else if (s.abyss && key==='sukuna' && !s.transforming) {
    // 复用远程攻击的20帧动作，发射对齐第10帧，不触发额外的「解」。
    const c=s.abyss.cast||s.abyss.fx;
    if(c && c.id==='water'){
      const t=10+(c===s.abyss.cast?c.t-c.end:c.age);
      if(t>=0 && t<20)ap=t/20;
    }
  }
  return ap;
}

function sampledPose(g,key,ap) {
  const cached=animationFrames.get(g);
  if (cached && cached.frame===frame && cached.battleFrame===battleFrame) return {...cached.pose};
  const copy=Object.assign({},g,{_rig:g._rig && {...g._rig}});
  return key ? rigPoseBoss(copy,key,ap) : rigPose(copy);
}

const catPoseCache=new WeakMap();
function catBattlePose(g){
  const swing=g.swing||0, walking=g.walkT!==undefined && g.onGround && Math.abs(g.vx||0)>.55;
  const prev=catPoseCache.get(g),dt=prev?frame-prev.frame:0;
  if(prev && dt===0 && prev.swing===swing && prev.walking===walking)return {...prev.pose};
  const tgt=swing>0?RIG.atkOf('gojoCat',clamp(1-swing/swingFrames('gojo'),0,1)):
    walking?RIG.walkOf('gojoCat',g.walkT):RIG.idleOf('gojoCat',frame/60);
  const pose={...tgt,catHair:frame*2.15/60,catFlow:(tgt.catFlow||0)*.6};
  if(prev && dt>0 && dt<=5){
    const k=1-Math.pow(swing>0 ? .54 : .76,dt);
    for(const part of ['armA','armB','legA','legB','lean','bob','lunge','catFlow']){
      const from=prev.pose[part]||0,limit=dt*(part==='lunge'?2.2:part==='catFlow' ? .009 : .42);
      const diff=(pose[part]||0)-from;
      pose[part]=from+clamp(diff*(part==='catFlow'?1-Math.pow(.8,dt):k),-limit,limit);
    }
    if(prev.pose.catRearArm && Math.abs(pose.armB)>.13)pose.catRearArm=true;
  }
  catPoseCache.set(g,{frame,swing,walking,pose});
  return {...pose};
}
