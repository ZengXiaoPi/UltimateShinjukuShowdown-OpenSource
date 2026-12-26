const NAOYA_COLOR = '#e2cc75';
const NAOYA_FREEZE_FRAMES = 90;
const NAOYA_STUN_FRAMES = 30;
let naoyaCamera = null;
// 皮肤效果按实体关联，生成快照时随实体复制，保持战斗随机流独立。
let naokoGlassFx = new WeakMap(), naokoSweepFx = new WeakMap(), naokoRushFx = new WeakSet(), naokoRushFinish = new WeakMap();
function naokoBattleLook(actor) {
  if (!actor || actor.key !== 'naoya' || (actor !== A && actor !== B)) return false;
  const skin = matchCharacterSkin('naoya', actor === B ? 'B' : 'A');
  return !!skin && skin.model === 'naoko';
}
function naoyaFrozen(actor) { return !!actor && frame < (actor.naoyaFreezeUntil || 0); }
function naoyaRushLocked(actor) { return !!(actor && (actor.naoyaRush || actor.naoyaRun)); }

function naoyaWardRechargeFrames() { return naoyaFastCombat() ? 480 : 600; }
function naoyaWardActive(actor) {
  return !!actor && actor.key === 'naoya' && frame < (actor.naoyaWardUntil || 0);
}
function naoyaWardPurge(actor) {
  if (!naoyaWardActive(actor)) return;
  if (naoyaFastCombat()) {
    gojoClearBurn(actor);
    actor.ryoBurnT = actor.ryoBurnTick = 0;
    return;
  }
  hakariPurge(actor);
  actor.burn = 0;
  actor.hySlow = actor.jogoSlowT = actor.mgSlowT = actor.pullHold = 0;
  actor.gtLockT = actor.gtLockMax = 0;
  actor.gtLockBy = null;
  actor.naoyaFreezeUntil = 0;
  if (actor.blown > 0) actor.vx = 0;
  actor.blown = actor.blownTargetX = actor.ryoThrow = 0;
}
function naoyaEvade(actor) {
  if (actor.key !== 'naoya') return false;
  if (naoyaWardActive(actor)) return true;
  if (frame < (actor.naoyaWardReady || 0)) return false;
  actor.naoyaWardUntil = frame + 60;
  naoyaWardPurge(actor);
  actor.naoyaWardReady = actor.naoyaWardUntil + naoyaWardRechargeFrames();
  actor.naoyaWardTrail = null;
  actor.naoyaGhost = { x: actor.x, y: actor.y, facing: actor.facing };
  sfx.naoyaEvade();
  return true;
}
function naoyaWardSlowsCooldown(actor) {
  return !naoyaFastCombat() && naoyaWardRecovering(actor);
}
function naoyaWardRecovering(actor) {
  return actor.key === 'naoya' && frame < (actor.naoyaWardReady || 0);
}

function naoyaShatter(target, damage) {
  if (!(damage > 0) || !naoyaFrozen(target)) return damage;
  const glass = naokoGlassFx.get(target);
  if (glass && glass.until === target.naoyaFreezeUntil) glass.broken = { frame, x:target.x, y:target.y };
  target.naoyaFreezeUntil = 0;
  const attacker = (CAST && CAST.caster) || (target === A ? B : A);
  if (attacker && attacker !== target && attacker.hp > 0 && naoyaWardRecovering(attacker)) attacker.naoyaWardReady = frame;
  const dir = attacker ? (Math.sign(target.x - attacker.x) || attacker.facing || 1) : 1;
  if (target.naoyaDeferLaunch) {
    target.naoyaDeferLaunch.launches.set(target, dir);
  } else {
    naoyaLaunchShattered(target, dir);
  }
  target.stun = Math.max(target.stun || 0, NAOYA_STUN_FRAMES);
  burst(target.x, target.y - target.h / 2, 18, glass && glass.broken && glass.broken.frame === frame ? '#e5ca83' : '#c4f1ff', 8, 30);
  sfx.naoyaGlassBreak();
  target.naoyaGlassBreakFx = { frame, dir };
  doShake(5);
  return damage + 100;
}
function naoyaLaunchShattered(target, dir) {
  if (target.hp <= 0 || target.transforming || target.spaceLock) return;
  target.vx = dir * 30;
  target.vy = Math.min(target.vy || 0, -8);
  target.onGround = false;
}

function naoyaCanGrab(target) {
  return !target.transforming && !target.spaceLock && !tbossGhost(target)
    && !naoyaRushCaught(target) && !naoyaRushLocked(target);
}
function naoyaTrail(from, to, y) {
  for (let step = 0; step <= 9; step++) {
    particles.push({ x: from + (to - from) * step / 9, y, vx: 0, vy: 0,
      t: 0, life: 12 + step, color: NAOYA_COLOR, size: 4 + step % 3 });
  }
}
function naoyaHit(owner, target, amount, type) {
  if (brawl()) return withCast({ caster: owner, target }, () =>
    brawlStrike(target, amount, type, 0, type === 'naoya_r' ? { pierceInvuln: true } : undefined));
  if (target === mahoraga) return damageMahoraga(amount, type, type === 'naoya_r');
  if(target.key==='agito')return hitAgito(target,amount,type);
  return damageSukuna(amount, type, 0, true);
}

function naoyaTargets(actor, from, to, y, verticalReach = 62) {
  const lo = Math.min(from, to) - 16, hi = Math.max(from, to) + 16;
  return jogoFoesOf(actor).filter(foe => !tbossGhost(foe) && foe.x >= lo && foe.x <= hi
    && Math.abs(foe.y - foe.h / 2 - y) <= verticalReach);
}

function naoyaSkillBanner(slot, line, duration) {
  announce(CHARS.naoya.skills[slot].name, line, NAOYA_COLOR, duration);
}
function naoyaStartRun(actor, slot, distance) {
  const dir = naoyaAttackDir(actor);
  actor.facing = dir;
  actor.vx = actor.vy = 0;
  const duration = slot === 'q' ? (naoyaFastCombat() ? 6 : 9) : 14;
  actor.naoyaRun = { slot, duration, start: actor.x, end: clamp(actor.x + dir * distance,30,duelRight(30)),
    y: actor.y - actor.h / 2, dir, tick: 0, hits: new Set(), echoes: new Set(), launches: new Map() };
  setCd(slot, actor.cdMax[slot]);
  naoyaSkillBanner(slot, slot === 'q' ? '「跟不上？」' : '「这都躲不开？」', 60);
  if (slot === 'q') sfx.naoyaSlide(); else sfx.naoyaSweep();
}

function naoyaFastCombat() { return brawl() && !HY_DUEL.on; }
function naoyaQ() { naoyaStartRun(gojo, 'q', naoyaFastCombat() ? 200 : 180); }
function naoyaE() { naoyaStartRun(gojo, 'e', 240); }
function naoyaJ() {
  const actor = gojo, dir = naoyaAttackDir(actor);
  const foe = naoyaTargets(actor, actor.x, actor.x + dir * 68, actor.y - actor.h / 2)[0];
  setCd('atk', actor.cdMax.atk);
  sfx.naoyaPunch();
  if (foe) naoyaHit(actor, foe, J_DMG.naoya, 'naoya_atk');
}

function naoyaImpact(actor, foe, amount, type, dir) {
  const dealt = naoyaHit(actor, foe, amount, type);
  if (!(dealt > 0) || foe.hp <= 0 || foe.transforming || foe.spaceLock) return dealt;
  if (foe.naoyaDeferLaunch && foe.naoyaDeferLaunch.launches.has(foe)) return dealt;
  foe.vx += dir * 4.5;
  foe.vy = Math.min(foe.vy || 0, -4);
  foe.onGround = false;
  foe.stun = Math.max(foe.stun || 0, 6);
  return dealt;
}

function naoyaF() {
  if (mode === 'story' || mode === 'train') naoyaFireF();
  else startCharge('f', CHARS.naoya.skills.f.charge);
}
const PIERCE_DASH_DISTANCE = 600;
function naoyaFireF() {
  const actor = gojo, from = actor.x, y = actor.y - actor.h / 2;
  const dir = naoyaAttackDir(actor);
  const to = clamp(from + dir * PIERCE_DASH_DISTANCE, 30, duelRight(30));
  actor.facing = dir;
  setCd('f', actor.cdMax.f);
  actor.x = to;
  actor.vx = 0;
  actor.naoyaDashFx = { from, to, y, t: 12 };
  actor.blinkInvuln = Math.max(actor.blinkInvuln || 0, 18);
  sfx.naoyaPierce();
  naoyaSkillBanner('f', '「凭你也配挡我的路？」', 90);
  actor.naoyaPierceWindow = { from, to, y, dir, until: frame + 18, hits: new Set() };
  naoyaPierceTick(actor);
}
function naoyaPierceTick(actor) {
  const path = actor.naoyaPierceWindow;
  if (!path) return;
  if (actor.hp <= 0 || frame >= path.until) {
    actor.naoyaPierceWindow = null;
    return;
  }
  for (const foe of naoyaTargets(actor, path.from, path.to, path.y)) {
    if (path.hits.has(foe) || foe.spaceLock || foe.transforming) continue;
    path.hits.add(foe);
    if (!(naoyaImpact(actor, foe, 270, 'naoya_f', path.dir) > 0)) continue;
    burst(foe.x, foe.y - foe.h / 2, 13, '#c9aeff', 5, 24);
    naoyaContactFx(foe, 'f');
    if (!path.cameraSet) {
      path.cameraSet = true;
      actor.naoyaPierceCamera = { frame, x: foe.x - path.dir * 55, y: foe.y - foe.h / 2 };
      doShake(3.2);
    }
  }
}
function naoyaBlink() {
  setCd('blink', gojo.cdMax.blink);
  blinkMove(200, 24, 0, NAOYA_COLOR, '疾速', 'naoyaFlash');
}
function naoyaReleaseOnHpLock(target, type) {
  if (type !== 'naoya_r') return;
  const actor = (CAST && CAST.caster) || foeOfF(target);
  if (!actor || !actor.naoyaRush || actor.naoyaRush.target !== target) return;
  actor.naoyaRush = null;
  if (naoyaCamera && naoyaCamera.actor === actor) naoyaCamera.end = Math.min(naoyaCamera.end, frame + 20);
}
function naoyaRushCaught(target) {
  const catches = actor => actor && actor.hp > 0 && actor.naoyaRush && actor.naoyaRush.target === target;
  return !!target && (naoyaFrozen(target) || catches(A) || catches(B));
}
function naoyaRushInRange(actor, target) {
  const wide = naoyaFastCombat();
  return Math.abs(target.x - actor.x) <= (wide ? 210 : 126)
    && Math.abs((target.y - target.h / 2) - (actor.y - actor.h / 2)) <= (wide ? 110 : 62);
}
function naoyaRushTargetable(target) {
  return !target.naoyaRush && !target.naoyaRun && !target.transforming
    && !target.spaceLock && !tbossGhost(target) && (naoyaFrozen(target) || naoyaCanGrab(target));
}
function naoyaR() {
  const actor = gojo;
  const foe = jogoFoesOf(actor)
    .filter(target => naoyaRushInRange(actor, target) && naoyaRushTargetable(target))
    .sort((left, right) => Math.abs(left.x - actor.x) - Math.abs(right.x - actor.x))[0];
  const cooldown = !foe && brawl() && !HY_DUEL.on ? Math.round(actor.cdMax.r / 2) : actor.cdMax.r;
  setCd('r', cooldown);
  if (!foe) {
    announce('二十四连打 · 落空', '「你这垃圾。」', CHARS.naoya.color, 90);
    return;
  }
  let dir = Math.sign(actor.x - foe.x) || actor.facing || 1;
  const gap = Math.max(36, ((actor.w || 34) + (foe.w || 34)) / 2 + 4);
  const rightEdge = duelRight(30);
  if (foe.x + dir * gap < 30 || foe.x + dir * gap > rightEdge) dir = -dir;
  actor.x = clamp(foe.x + dir * gap, 30, rightEdge);
  actor.y = foe.y;
  actor.facing = dir;
  actor.naoyaRush = { target: foe, dir, x: actor.x, y: actor.y, foeX: foe.x, foeY: foe.y, elapsed: 0, hits: 0 };
  sfx.naoyaGrab();
  foe.charging = 0;
  foe.chargeSkill = null;
  foe.dash = foe.mDash = foe.blown = 0;
  foe.vx = foe.vy = actor.vx = actor.vy = 0;
  naoyaCamera = { actor, x:(actor.x+foe.x)/2, y:actor.y-actor.h/2, start:frame, end:frame+180 };
  naoyaSkillBanner('r', '「动作太慢了吧。」', 180);
}
// 定格只暂停尚未命中的领域斩击。暂停过的斩击必须在原领域结束前落下。
function naoyaShrineCutState(slash) {
  const bossCut = slash.type === 'shrineSlash';
  const caster = bossCut ? (!brawl() ? B : null)
    : slash.dmgType === 'ryomen_domain' ? (slash.cast && slash.cast.caster) : null;
  if (!caster || (bossCut ? slash.t >= slash.triggerAt : slash.hitDone)) return 'advance';
  const frozen = naoyaFrozen(caster);
  if (!frozen && !slash.naoyaHeldDomain) return 'advance';
  if (frozen && !slash.naoyaHeldDomain) {
    slash.naoyaHeldDomain = domains.find(d => d.type === 'shrine' && !d.collapsing
      && (bossCut ? !d.ryomen && !d.owner : d.owner === caster));
  }
  const domain = slash.naoyaHeldDomain;
  if (!domain || !domains.includes(domain) || domain.collapsing || domain.t >= domain.dur
      || (bossCut && caster.domainActive <= 0)) return 'remove';
  return frozen ? 'hold' : 'advance';
}
function naoyaApplyFreeze(foe, actor) {
  if (foe === mahoraga || foe.key === 'mahoraga') return false;
  foe.naoyaFrozenPose = Object.assign({}, foe.naoyaLastPose || foe._rig || RIG.blank());
  foe.naoyaFreezeUntil = frame + NAOYA_FREEZE_FRAMES;
  if (naokoBattleLook(actor)) naokoGlassFx.set(foe, { until:foe.naoyaFreezeUntil });
  else naokoGlassFx.delete(foe);
  sfx.naoyaFreeze();
  foe.vx = foe.vy = 0;
  foe.charging = 0;
  foe.chargeSkill = null;
  foe.dash = foe.mDash = foe.blown = 0;
  return true;
}
function naoyaRunTick(actor, run) {
  if (uraumeFallFrozen(actor)) return;
  const duration = run.duration;
  const point = t => run.start + (run.end - run.start) * clamp(t / duration, 0, 1);
  const tick = ++run.tick;
  if (tick <= duration) {
    actor.x = point(tick);
    const from = point(tick - 1);
    if (run.slot === 'q') {
      // 用整段滑步扫过的身体范围判定，贴身擦过时也能定格。
      const reach = actor.w / 2 + 6;
      const left = Math.min(from, actor.x) - reach;
      const right = Math.max(from, actor.x) + reach;
      const top = run.y - actor.h / 2 - 6;
      const bottom = run.y + actor.h / 2 + 6;
      for (const foe of jogoFoesOf(actor)) {
        if (run.hits.has(foe)) continue;
        const halfW = foe.w / 2;
        if (foe.x + halfW < left || foe.x - halfW > right
            || foe.y < top || foe.y - foe.h > bottom) continue;
        if ((foe.x - run.start) * run.dir < -(actor.w / 2 + halfW)) continue;
        if (!naoyaCanGrab(foe)) continue;
        run.hits.add(foe);
        if (naoyaApplyFreeze(foe, actor)) doShake(3.2);
      }
      if (tick === 1 || tick === 3 || tick === 5) {
        const frames = actor.naoyaFilmFrames || (actor.naoyaFilmFrames = []);
        frames.push({ x: from, y: run.y + actor.h / 2, dir: run.dir, frame });
      }
    } else for (const foe of naoyaTargets(actor, from, actor.x, run.y)) {
      if (run.hits.has(foe)) continue;
      run.hits.add(foe);
      if (run.slot === 'e') {
        foe.naoyaDeferLaunch = run;
        try {
          if (naoyaImpact(actor, foe, 70, 'naoya_e', run.dir) > 0) naoyaContactFx(foe, 'e', actor, run.dir);
        }
        finally { delete foe.naoyaDeferLaunch; }
      }
    }
  }
  const echoTick = tick - 8;
  if (run.slot === 'e' && echoTick > 0 && echoTick <= duration) {
    if (echoTick === 1) sfx.naoyaEcho();
    const from = point(echoTick - 1), to = point(echoTick);
    for (const foe of naoyaTargets(actor, from, to, run.y)) {
      if (run.echoes.has(foe)) continue;
      run.echoes.add(foe);
      if (naoyaImpact(actor, foe, 70, 'naoya_echo', run.dir) > 0) naoyaContactFx(foe, 'echo', actor, run.dir);
      if (run.launches.has(foe)) {
        naoyaLaunchShattered(foe, run.launches.get(foe));
        run.launches.delete(foe);
      }
    }
  }
  if (tick >= duration + (run.slot === 'e' ? 8 : 0)) {
    for (const [foe, dir] of run.launches) naoyaLaunchShattered(foe, dir);
    actor.naoyaRun = null;
  }
}
function naoyaContactFx(foe, slot, actor, dir) {
  const wide = slot !== 'e';
  const color = slot === 'e' ? '#f3ca7a' : slot === 'echo' ? '#ddd0ff' : '#f3e9ff';
  fxRings.push({ x:foe.x, y:foe.y-foe.h/2, t:0, dur:wide ? 11 : 7, r0:4, r1:wide ? 39 : 22, color, w:wide ? 3 : 2 });
  if (slot !== 'f') {
    const strikes = foe.naoyaSweepFx || (foe.naoyaSweepFx = {});
    strikes[slot] = frame;
    const marks = naokoSweepFx.get(foe) || {};
    marks[slot] = naokoBattleLook(actor) ? { frame, dir } : null;
    naokoSweepFx.set(foe, marks);
    doShake(slot === 'echo' ? 4 : 2.5);
  }
  sfx.naoyaContact(slot);
}
function naoyaWardTrailTick(actor) {
  if (actor.hp <= 0 || frame < (actor.naoyaWardReady || 0)) {
    actor.naoyaWardTrail = null;
    return;
  }
  const sample = { x:actor.x, y:actor.y, facing:actor.facing, frame };
  const trail = actor.naoyaWardTrail || (actor.naoyaWardTrail = { sample, ghosts:[] });
  while (trail.ghosts.length && frame - trail.ghosts[0].frame >= 16) trail.ghosts.shift();
  if (frame - trail.sample.frame < 4) return;
  if (Math.hypot(sample.x - trail.sample.x, sample.y - trail.sample.y) >= 4)
    trail.ghosts.push(Object.assign({}, trail.sample, { frame }));
  trail.sample = sample;
}
function naoyaFreezeRunsTick() {
  if (state !== 'play' || cutsceneHold() || clashActive()) return;
  for (const actor of (brawl() ? [A, B] : [A])) {
    if (!actor || actor.hp <= 0 || naoyaFrozen(actor)) continue;
    const run = actor.naoyaRun;
    if (run && run.slot === 'q') naoyaRunTick(actor, run);
  }
}
function naoyaTick() {
  if (state !== 'play' || cutsceneHold() || clashActive()) return;
  for (const target of brawl() ? [A, B] : [A, B, mahoraga, agitoTarget()]) {
    if (!target || !target.naoyaFreezeUntil || frame < target.naoyaFreezeUntil) continue;
    const glass = naokoGlassFx.get(target);
    if (glass && glass.until === target.naoyaFreezeUntil) glass.released = true;
    target.naoyaFreezeUntil = 0;
    if (target.hp > 0) target.stun = Math.max(target.stun || 0, NAOYA_STUN_FRAMES);
  }
  if (naoyaCamera) {
    if (!naoyaCamera.actor.naoyaRush) naoyaCamera.end = Math.min(naoyaCamera.end,frame+20);
    if (frame >= naoyaCamera.end) naoyaCamera = null;
  }
  for (const actor of brawl() ? [A,B] : [A]) {
    if (!actor || actor.key !== 'naoya') continue;
    naoyaWardTrailTick(actor);
    naoyaPierceTick(actor);
    if (actor.naoyaFilmFrames) {
      actor.naoyaFilmFrames = actor.naoyaFilmFrames.filter(stamp => frame - stamp.frame < 12);
      if (!actor.naoyaFilmFrames.length) actor.naoyaFilmFrames = null;
    }
    if (actor.naoyaDashFx && --actor.naoyaDashFx.t <= 0) actor.naoyaDashFx = null;
    if (actor.hp <= 0) { actor.naoyaRush = actor.naoyaRun = null; continue; }
    if (naoyaFrozen(actor)) continue;
    if (actor.naoyaRun && actor.naoyaRun.slot !== 'q') naoyaRunTick(actor, actor.naoyaRun);
    const rush = actor.naoyaRush;
    if (!rush) continue;
    const foe = rush.target;
    if (foe.hp <= 0 || foe.transforming || foe.spaceLock || !jogoFoesOf(actor).includes(foe)) {
      actor.naoyaRush = null;
      continue;
    }
    actor.facing = rush.dir;
    actor.x = rush.x;
    actor.y = rush.y;
    foe.x = rush.foeX;
    foe.y = rush.foeY;
    foe.vx = foe.vy = actor.vx = actor.vy = 0;
    if (Math.floor(++rush.elapsed * 24 / 180) > rush.hits) {
      rush.hits++;
      const perHit = brawl() && !HY_DUEL.on && !train() ? 12 : 24;
      const dealt = dotTick(() => naoyaHit(actor, foe, perHit, 'naoya_r'));
      if (dealt > 0) {
        const beat = rush.hits === 24 ? 2 : rush.hits % 6 === 0 ? 1 : 0;
        const height = [.56,.71,.46][(rush.hits-1) % 3];
        foe.naoyaImpactFx = { frame, height, beat, dir: rush.dir };
        if (naokoBattleLook(actor)) {
          naokoRushFx.add(foe.naoyaImpactFx);
          if (beat === 2) naokoRushFinish.set(actor, { rush, until:frame+5 });
        }
        burst(foe.x, foe.y - foe.h * height, 4, NAOYA_COLOR, 2.5, 10);
        sfx.naoyaBarrage(beat);
        if (beat && naoyaCamera && naoyaCamera.actor === actor) {
          naoyaCamera.hitFrame = frame;
          naoyaCamera.hitTilt = rush.dir * (beat === 2 ? 1 : -.45);
        }
      }
      if (actor.naoyaRush !== rush) continue;
    }
    if (rush.elapsed >= 180 || foe.hp <= 0) {
      actor.naoyaRush = null;
      if (rush.hits === 24 && state === 'play' && foe.hp > 0 && naoyaCanGrab(foe))
        naoyaApplyFreeze(foe, actor);
    }
  }
}
