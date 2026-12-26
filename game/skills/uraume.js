const URAUME_ICE = '#a9e4fa';
function uraumeCast(slot, line) {
  if (slot !== 'r') setCd(slot, gojo.cdMax[slot]);
  if (line) announce(CHARS.uraume.skills[slot].name, line, URAUME_ICE, 52);
  if (slot === 'q') sfx.uraumeBreath();
  if (slot === 'e') sfx.uraumeSpikeForm();
  if (slot === 'r') sfx.uraumeField();
}
function uraumeEffect(actor, kind, life, x, y) {
  const ice = { kind, life, x, y, age: 0 };
  if (!actor.uraumeIce) actor.uraumeIce = [];
  actor.uraumeIce.push(ice);
  return ice;
}
function uraumeQ() {
  const actor = gojo, dir = skillDir(actor), y = actor.y - actor.h * .66;
  uraumeCast('q', '「凝住。」');
  actor.facing = dir;
  const ground = uraumeEffect(actor, 'frostGround', 180, actor.x, GROUND);
  ground.dir = dir;
  const ice = uraumeEffect(actor, 'breath', 66, actor.x, y);
  ice.dir = dir;
  ice.aimX = dir;
  ice.aimY = 0;
  ice.hits = new Set();
}
const URAUME_SPIKE_FORM = 12;
const URAUME_SPIKE_SPEED = 21;
function uraumeE() {
  const actor = gojo, dir = skillDir(actor);
  actor.facing = dir;
  uraumeCast('e', '「贯穿。」');
  const lanes = [-Math.PI/60, 0, Math.PI/60];
  for (let i = 0; lanes.length; i++) {
    const lane = lanes.splice(Math.floor(rnd()*lanes.length),1)[0];
    const angle = lane + (rnd()-.5)*Math.PI/180;
    const stagger = i*2;
    projectiles.push({ type: 'uraumeSpike', x: actor.x+dir*30, y: actor.y-actor.h*.62,
      vx: dir*URAUME_SPIKE_SPEED*Math.cos(angle), vy: URAUME_SPIKE_SPEED*Math.sin(angle), r: 7, t: 0, life: Infinity,
      spawnWait: URAUME_SPIKE_FORM+stagger, stagger, angle, cast: CAST, owner: actor });
  }
}
function uraumeF() {
  const actor = gojo;
  uraumeCast('f', '「碎吧。」');
  sfx.uraumeFallWarn();
  const target = todoTarget(actor, Infinity);
  const fall = uraumeEffect(actor, 'fall', 52, target ? target.x : actor.x + skillDir(actor) * 130,
    target ? target.y : actor.y);
  fall.target = target;
}
const URAUME_FROST_FRAMES = 120;
const URAUME_BREATH_RANGE = 360;
const URAUME_BREATH_SWEEP = 18;
// 小技巧：冷气 18 帧扫满，地面冰晶只有它一半速度（36 帧才铺过去）。
// 远处冷气先打到人、冰晶后覆霜；近处两者同时到时冰晶先结算，冷气就能吃到翻倍。
const URAUME_CRYSTAL_STEP = 8;
const URAUME_FROST_GROUND_SWEEP = URAUME_BREATH_SWEEP * 2;
const URAUME_FIELD_SWEEP = 32;
const URAUME_FALL_SCALE = 1.3;
const URAUME_FALL_RX = 64 * URAUME_FALL_SCALE;
const URAUME_FALL_RY = 110 * URAUME_FALL_SCALE;
const URAUME_FIELD_HEIGHTS = [23, 54, 31, 69, 38, 20, 49];
function uraumeFieldRemaining(actor) {
  const field = actor && actor.uraumeIce && actor.uraumeIce.find(ice => ice.kind === 'field');
  return field ? Math.max(0, field.life - field.age) : 0;
}
function uraumeFieldActive(actor) {
  return uraumeFieldRemaining(actor) > 0;
}
function clearEnemyProjectiles(actor) {
  const duel = brawl();
  const enemy = duel ? foeOfF(actor) : sukuna;
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    if (!p) continue;
    const owner = p.cast ? p.cast.caster : (p.owner || (duel ? A : null));
    if ((enemy && owner === enemy) || (!duel && !owner && p.type === 'dismantle')) {
      projectiles.splice(i, 1);
    }
  }
}
function uraumeR() {
  const actor = gojo;
  uraumeCast('r', '「让这片战场沉入寒霜。」');
  clearEnemyProjectiles(actor);
  uraumeEffect(actor, 'field', 360, actor.x, GROUND).freezeSwept = new Set();
}
function uraumeApplyFrost(foe) {
  if (foe === mahoraga || foe.key === 'mahoraga' || tbossGhost(foe)) return;
  foe.uraumeFrostUntil = frame + URAUME_FROST_FRAMES;
}
function uraumeFreeze(foe, duration = 60) {
  if (foe.hp <= 0 || foe === mahoraga || foe.key === 'mahoraga' || tbossGhost(foe)) return;
  if (!uraumeFallFrozen(foe)) {
    foe.uraumeFrozenPose = Object.assign({}, foe.naoyaLastPose || foe._rig || RIG.blank());
    foe.uraumeFrozenFacing = foe.facing || 1;
  }
  foe.uraumeFallFreezeUntil = Math.max(foe.uraumeFallFreezeUntil || 0, frame + duration);
  foe.vx = foe.vy = 0;
}
function uraumeFallFrozen(foe) {
  return !!foe && frame < (foe.uraumeFallFreezeUntil || 0);
}
function uraumeResetThawedActions() {
  for (const foe of [A, B, mahoraga, agitoTarget()]) {
    if (!foe || foe.uraumeFallFreezeUntil !== frame) continue;
    foe.uraumeFrozenPose = null;
    foe.vx = foe.vy = 0;
    foe.charging = foe.chargeMax = foe.swing = 0;
    foe.chargeSkill = null;
    foe.attacking = foe.telegraph = 0;
    foe.dash = foe.mDash = foe.qWind = foe.eWind = 0;
    foe.execCast = false;
    sfx.uraumeCrack(.60);
    foe.naoyaRun = null;
    foe.todoBodyMove = null;
    if (foe.ryoGrabRush) {
      foe.ryoGrabRush = null;
      foe.ryoHeld = 0;
    }
  }
}
function uraumeSlowRate(foe) {
  return foe && frame < (foe.uraumeFrostUntil || 0) ? .7 : 1;
}
function uraumeDamageRate(target, type) {
  if (type === 'uraume_frostbite') return 1;
  const attacker = CAST ? CAST.caster : (target === A ? B : A);
  // 只看「打中这一刻」敌人身上有没有覆霜 —— 冰晶先覆霜、冷气后到就是翻倍。
  // 谁铺的覆霜不重要：霜凪自己的冰晶、霜天都可以，这正是近身 / 跳跃的小技巧。
  return attacker && attacker.key === 'uraume' && attacker !== target && uraumeSlowRate(target) < 1 ? 2 : 1;
}
function uraumeFrostbite(actor, foe) {
  // 一份冻伤每六个逻辑帧结算一次，Q、R 及双方冰面重叠时共享。
  if (frame % 6 || foe.uraumeFrostbiteFrame === frame || foe.hp <= 0 || tbossGhost(foe)) return;
  foe.uraumeFrostbiteFrame = frame;
  dotTick(() => mutedDamage(() => miwaCut(actor, foe, 1, 'uraume_frostbite')));
}
function uraumeFieldTouchesSpikes(foe, ice, width, travel) {
  const half = (foe.w || 34) / 2;
  const top = foe.y - foe.h;
  for (const side of [-1, 1]) {
    const edge = side < 0 ? 0 : width;
    const dist = Math.abs(edge - ice.x);
    const rise = clamp((travel - dist) * 5, 0, ice.y);
    const roof = clamp((travel - dist - ice.y / 5) * 3, 0, width / 2);
    const wallDepth = Math.abs(foe.x - edge) - half;
    if (wallDepth <= 69 && top <= ice.y && foe.y >= ice.y - rise) {
      for (let d = 21, i = 0; d < rise; d += 22 + (i++ % 3) * 3) {
        const y = ice.y - d, w = 11 + i % 4;
        const h = URAUME_FIELD_HEIGHTS[i % URAUME_FIELD_HEIGHTS.length] * Math.min(1, (rise - d) / 37);
        if (wallDepth <= h && top <= y + w && foe.y >= y - w) return true;
      }
    }
    if (top > 69 || Math.abs(foe.x - edge) - half > roof) continue;
    for (let d = 10, i = 0; d < roof; d += 22 + (i++ % 3) * 3) {
      const x = edge - side * d;
      const h = URAUME_FIELD_HEIGHTS[i % URAUME_FIELD_HEIGHTS.length] * Math.min(1, (roof - d) / 37);
      if (top <= h && Math.abs(foe.x - x) <= half + 11 + i % 4) return true;
    }
  }
  return false;
}
function uraumeGroundTick(actor, ice) {
  const field = ice.kind === 'field';
  const width = field ? duelRight(0) : 0;
  const reach = field ? ice.age * width / URAUME_FIELD_SWEEP
    : URAUME_BREATH_RANGE * clamp(ice.age / URAUME_FROST_GROUND_SWEEP, 0, 1);
  for (const foe of jogoFoesOf(actor)) {
    const dx = foe.x - ice.x;
    const d = dx * ice.dir;
    // 冰晶比冷气慢一半：远处冷气先打到，近处冰晶和冷气几乎同时到。
    // 冰晶判定排在冷气前面，所以近身时先覆霜、再吃 90 冷气伤害 → 180。
    const onIce = foe.onGround && Math.abs(foe.y - GROUND) <= 1 &&
      (field ? Math.abs(dx) <= reach : d >= 0 && d <= reach);
    if (field && ice.age <= URAUME_FIELD_SWEEP && Math.abs(dx) <= reach && !ice.freezeSwept.has(foe)) {
      ice.freezeSwept.add(foe);
      if (onIce) uraumeFreeze(foe);
    }
    if (onIce) uraumeApplyFrost(foe);
    if (onIce || (field && frame % 6 === 0 && uraumeFieldTouchesSpikes(foe, ice, width, reach))) {
      uraumeFrostbite(actor, foe);
    }
  }
}
function uraumeJ() {
  const actor = gojo, dir = skillDir(actor);
  uraumeCast('atk');
  actor.facing = dir;
  const target = naoyaTargets(actor, actor.x, actor.x + dir * 45, actor.y - actor.h / 2)
    .find(foe => (foe.x - actor.x) * dir >= -12);
  if (target && miwaCut(actor, target, J_DMG.uraume, 'uraume_atk') > 0) {
    applyBasicKnockback(target, dir);
    sfx.melee();
  }
}
function uraumeBlink() {
  const actor = gojo;
  const target = attackAimTarget(actor);
  const dir = (target && Math.sign(target.x - actor.x)) || actor.facing || 1;
  uraumeCast('blink');
  blinkMove(200, 20, 0, URAUME_ICE, '踏霜', 'uraumeStep', dir);
}
function uraumeTick() {
  for (const actor of new Set([A, B, mahoraga])) {
    if (!actor || actor.key !== 'uraume' || actor.hp <= 0 || state !== 'play') continue;
    if (!(actor.rctBlock > 0)) {
      actor.uraumeHealFrames = (actor.uraumeHealFrames || 0) + 1;
      if (actor.uraumeHealFrames >= 60) {
        actor.uraumeHealFrames = 0;
        actor.hp = Math.min(actor.maxHp, actor.hp + 1);
      }
    }
    if (!actor.uraumeIce) continue;
    // 保持入池顺序：frostGround 先于 breath 结算。
    // 近身 / 跳跃落地时冰晶先覆霜，冷气后到就吃翻倍；远处则是冷气先打、冰晶后覆霜。
    for (const ice of actor.uraumeIce) {
      ice.age++;
      if (ice.kind === 'breath' && ice.age <= URAUME_BREATH_SWEEP) {
        ice.x = actor.x;
        ice.y = actor.y - actor.h * .66;
        const foes = jogoFoesOf(actor).filter(foe => !tbossGhost(foe));
        let nearest = Infinity;
        for (const foe of foes) {
          const x = foe.x - ice.x, y = foe.y - foe.h / 2 - ice.y;
          const distance = Math.hypot(x, y);
          if (distance <= 0 || distance >= nearest) continue;
          nearest = distance;
          ice.aimX = Math.sign(x) || actor.facing || ice.dir;
          ice.aimY = 0;
        }
        const mode = aimModeOf(actor);
        if (mode) ice.aimX = attackDirection(actor, ice.dir);
        if (nearest < Infinity && ice.aimX) actor.facing = Math.sign(ice.aimX);
        const reach = ice.age * URAUME_BREATH_RANGE / URAUME_BREATH_SWEEP;
        for (const foe of foes) {
          const x = foe.x - ice.x, y = foe.y - foe.h / 2 - ice.y;
          const forward = x * ice.aimX + y * ice.aimY;
          const across = x * -ice.aimY + y * ice.aimX;
          if (ice.hits.has(foe) || forward < 0 || forward > reach ||
              Math.abs(across) > 24 + forward * .12) continue;
          ice.hits.add(foe);
          if (miwaCut(actor, foe, 90, 'uraume_q') > 0) uraumeFreeze(foe);
        }
      } else if (ice.kind === 'fall' && ice.age <= 18) {
        if (ice.age === 18) sfx.uraumeFallDrop();
        if (ice.target && ice.target.hp > 0) {
          ice.x = ice.target.x;
          ice.y = ice.target.y;
        }
      } else if (ice.kind === 'fall' && ice.age === 31) {
        sfx.uraumeFall();
        sfx.uraumeCrack();
        doShake(8);
        for (const foe of jogoFoesOf(actor)) {
          if (Math.abs(foe.x - ice.x) > URAUME_FALL_RX || Math.abs(foe.y - ice.y) > URAUME_FALL_RY) continue;
          if (miwaCut(actor, foe, 220, 'uraume_f') > 0) {
            uraumeFreeze(foe, 90);
          }
        }
      } else if (ice.kind === 'field' || ice.kind === 'frostGround') {
        uraumeGroundTick(actor, ice);
        if (ice.kind === 'field' && ice.age >= ice.life) {
          for (const foe of jogoFoesOf(actor)) {
            if (foe.onGround && Math.abs(foe.y - GROUND) <= 1) uraumeFreeze(foe);
          }
          setCd('r', actor.cdMax.r, actor);
          sfx.uraumeCrack();
        }
      }
    }
    actor.uraumeIce = actor.uraumeIce.filter(ice => ice.age < ice.life);
  }
}
