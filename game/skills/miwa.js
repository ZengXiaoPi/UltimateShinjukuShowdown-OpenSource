function miwaActionLocked(actor, slot) {
  if (actor && actor.miwaStance && actor.miwaStance.slot === 'r' && miwaDomainActive(actor)
      && (slot === 'e' || slot === 'q' || slot === 'f')) return false;
  return actor && actor.key === 'miwa'
    && (actor.miwaRecovery > frame || actor.miwaStance && actor.miwaStance.until > frame);
}
function miwaCut(actor, target, damage, type, opts) {
  if (brawl()) return withCast({ caster: actor, target }, () => brawlStrike(target, damage, type, 0, opts));
  if (target === mahoraga) return damageMahoraga(damage, type);
  if(target.key==='agito')return hitAgito(target,damage,type);
  return damageSukuna(damage, type, false, false, opts);
}
function miwaFestival(actor) {
  if (!actor || actor.key !== 'miwa' || (actor !== A && actor !== B)) return false;
  const skin = matchCharacterSkin('miwa', actor === B ? 'B' : 'A');
  return !!skin && skin.model === 'miwaCatYukata';
}
function miwaFestivalBloom(x, y, size, style, dir = 1) {
  // 只用现有视觉环的生命周期；绘制不消耗随机数，也不参与命中检测。
  fxRings.push({ x, y, t: 0, dur: style === 'guard' ? 24 : 20, r0: 0, r1: size, miwaFestival: style, dir });
}
function miwaSlash(slot, range, damage, step) {
  const actor = gojo, dir = skillDir(actor);
  const punch = actor.miwaSheathed;
  const from = actor.x, y = actor.y - actor.h / 2;
  actor.facing = dir;
  setCd(slot, miwaAttackCooldown(actor));
  actor.x = clamp(from + step * dir, 30, duelRight(30));
  if (miwaFestival(actor)) miwaFestivalBloom(actor.x + dir * 27, y, punch ? 25 : 38, punch ? 'spark' : 'blade', dir);
  else if (!punch) fxRings.push({ x: actor.x + dir * 24, y, t: 0, dur: 12, r0: 6, r1: range * .65, color: '#aeefff', w: 3 });
  for (const foe of naoyaTargets(actor, from, actor.x + range * dir, y)) {
    if ((foe.x - from) * dir >= -16 && miwaCut(actor, foe, damage, 'miwa_' + slot) > 0) {
      if (slot === 'atk') applyBasicKnockback(foe, dir);
      miwaImpact(foe, false, actor);
    }
  }
  if (punch) sfx.miwaPunch();
  else sfx.miwaSwing();
}
function miwaQ() {
  const actor = gojo, dir = miwaAim(actor);
  announce(CHARS.miwa.skills.q.name, '「就是现在！」', CHARS.miwa.color, 60);
  if (miwaDomainActive(actor)) miwaEndDomain(actor);
  actor.miwaStepStart = frame;
  actor.blinkInvuln = Math.max(actor.blinkInvuln || 0, 14);
  const from = actor.x, y = actor.y - actor.h / 2;
  actor.facing = dir;
  setCd('q', actor.cdMax.q);
  actor.x = clamp(from + dir * 90, 30, duelRight(30));
  const rx = 85, ry = 82;
  slashes.push({ type: 'enemyMelee', pal: 'blue', follow: actor, dir, t: 0, dur: 22, start: frame });
  for (const foe of naoyaTargets(actor, from, actor.x + dir * rx, y)) {
    if ((foe.x - from) * dir < -16) continue;
    if (!(miwaCut(actor, foe, 160, 'miwa_q') > 0)) continue;
    miwaImpact(foe, true, actor);
  }
  const front = Math.abs(actor.x - from) + rx + 35;
  const projectileHeight = ry + 24;
  for (const p of projectiles) {
    if (!p || p.dead) continue;
    const owner = p.cast && p.cast.caster;
    if (brawl() ? (owner || A) !== foeOfF(actor) : p.type !== 'dismantle') continue;
    const distance = (p.x - from) * dir, radius = p.r || 0;
    if (distance < 0 || distance > front + radius || Math.abs(p.y - y) > projectileHeight + radius) continue;
    p.dead = true;
    burst(p.x, p.y, 8, miwaFestival(actor) ? '#ff9bdf' : '#b7f0ff', 5, 16);
  }
  sfx.miwaDrawBlade();
}
const MIWA_DOMAIN_RADIUS = 92.5;
function miwaDomainActive(actor) {
  const stance = actor && actor.miwaStance;
  const domain = stance && (stance.slot === 'r' ? stance : stance.domain);
  return !!(domain && actor.hp > 0 && frame < domain.until);
}
function miwaFacing(actor, foe) {
  const movement = moveSkillDir(actor, 0);
  if (movement) actor.lastMoveAim = movement;
  if (aimModeOf(actor)) return attackDirection(actor);
  const stance = actor.miwaStance;
  if (stance && (stance.slot === 'r' || stance.domain) && (actor === A || p2On())) return skillDir(actor);
  return foe.x >= actor.x ? 1 : -1;
}
function miwaAim(actor) {
  if (aimModeOf(actor)) return attackDirection(actor);
  const foe = brawl() ? foeOfF(actor) : B;
  return foe && foe.hp > 0 ? Math.sign(foe.x - actor.x) || actor.facing || 1 : skillDir(actor);
}
function miwaFreeCut(actor, slot) {
  return actor.key === 'miwa' && actor.miwaSheathed && slot === 'f';
}
function miwaSkillName(actor, slot) {
  if (actor.key === 'miwa' && actor.miwaSheathed && slot === 'atk') return '挥拳';
  return miwaFreeCut(actor, slot) ? '刀势一闪' : '';
}
function miwaAttackCooldown(actor) {
  return actor.key === 'miwa' && actor.miwaSheathed ? 15 : actor.cdMax.atk;
}
function miwaConsumeSheath(actor) {
  const enhanced = !!actor.miwaSheathed;
  actor.miwaSheathed = false;
  actor.miwaSpaceParry = false;
  return enhanced;
}
const MIWA_FLASH_DISTANCE = 400;
const MIWA_DOMAIN_FLASH_DISTANCE = 800;
function miwaF() {
  const actor = gojo, enhanced = actor.miwaSheathed;
  if (miwaDomainActive(actor)) miwaEndDomain(actor);
  if (!enhanced) setCd('f', actor.cdMax.f);
  if (enhanced) miwaEnhancedFlash(actor, miwaAim(actor));
  else miwaFlash(actor, skillDir(actor), 220);
}
function miwaEnhancedFlash(actor, dir, fromDomain = false) {
  const ignoreSpaceLock = !!actor.miwaSpaceParry;
  miwaConsumeSheath(actor);
  miwaFlash(actor, dir, fromDomain ? 300 : 270, true, ignoreSpaceLock, fromDomain);
}
function miwaFlash(actor, dir, damage, enhanced = false, ignoreSpaceLock = false, fromDomain = false) {
  announce(enhanced ? '刀势一闪' : CHARS.miwa.skills.f.name, '「想去哪呢？」', CHARS.miwa.color, 75);
  const from = actor.x, fromY = actor.y - actor.h / 2;
  const range = fromDomain ? MIWA_DOMAIN_FLASH_DISTANCE : MIWA_FLASH_DISTANCE;
  const foes = jogoFoesOf(actor);
  let target = null, nearest = range;
  for (const foe of foes) {
    const x = foe.x - from, y = foe.y - foe.h / 2 - fromY;
    const distance = Math.hypot(x, y);
    if (distance > nearest || (target && distance === nearest)) continue;
    nearest = distance;
    target = foe;
  }
  const dx = target ? target.x - from : 0;
  const dy = target ? target.y - target.h / 2 - fromY : 0;
  if (dx) dir = Math.sign(dx);
  actor.facing = dir;
  let pathX = from + dir * range;
  let pathY = fromY;
  if (target && nearest > 0) {
    // 贴在锁定范围边缘的目标也要留出穿身距离。
    const travel = Math.max(range, nearest + 32);
    pathX = from + dx / nearest * travel;
    pathY = fromY + dy / nearest * travel;
  }
  actor.x = clamp(pathX, 30, duelRight(30));
  if (dy) {
    actor.y = clamp(pathY + actor.h / 2, actor.h, GROUND);
    actor.onGround = actor.y >= GROUND;
  }
  actor.vx = actor.vy = 0;
  actor.swing = swingFrames(actor.key);
  actor.miwaStepStart = undefined;
  const toY = actor.y - actor.h / 2;
  const cut = actor.miwaCutFx = { from, fromY, x: actor.x, y: toY, start: frame, until: frame + 16 };
  if (miwaFestival(actor)) cut.festival = enhanced ? 2 : 1;
  miwaBreakPathProjectiles(actor, from, fromY, toY);
  miwaBreakShrineCuts(actor, from, fromY);
  actor.blinkInvuln = Math.max(actor.blinkInvuln || 0, 60);
  const spanX = actor.x - from, spanY = toY - fromY;
  const lengthSquared = spanX * spanX + spanY * spanY;
  for (const foe of foes) {
    if (foe.hp <= 0) continue;
    const x = foe.x - from, y = foe.y - foe.h / 2 - fromY;
    const along = clamp((x * spanX + y * spanY) / (lengthSquared || 1), 0, 1);
    if (Math.hypot(x - spanX * along, y - spanY * along) > 62) continue;
    if (!(miwaCut(actor, foe, damage, 'miwa_counter', { ignoreSpaceLock, limitlessBlocks: brawlThreeVsThree() }) > 0)) continue;
    cut.hit = true;
    miwaLateCutHit(foe, dir, 30, cut.festival);
  }
  if (cut.hit) sfx.miwaImpact(true);
  sfx.miwaFlash(enhanced);
}
function miwaBreakShrineCuts(actor, from, y, inDomain = false) {
  const left = Math.min(from, actor.x), right = Math.max(from, actor.x);
  for (let i = slashes.length - 1; i >= 0; i--) {
    const cut = slashes[i];
    const ryomen = cut.type === 'ryoCut' && cut.dmgType === 'ryomen_domain';
    if (!ryomen && cut.type !== 'shrineSlash' && cut.type !== 'ryomenShrine') continue;
    if (!inDomain && (ryomen ? cut.hitDone || cut.t >= (cut.delay || 0) : cut.t >= cut.triggerAt)) continue;
    if (cut.cast && cut.cast.caster === actor) continue;
    const x = ryomen ? cut.cx : cut.x, cy = ryomen ? cut.cy : cut.y;
    const reach = ryomen ? cut.hitR : cut.r;
    const toY = actor.y - actor.h / 2;
    if (inDomain ? Math.hypot(x - actor.x, cy - y) > MIWA_DOMAIN_RADIUS
        : x < left - reach || x > right + reach
          || Math.abs(cy - miwaFlashPathY(actor.x - from, x - from, y, toY, cy)) > 46 + reach) continue;
    slashes.splice(i, 1);
    burst(x, cy, 8, miwaFestival(actor) ? '#ffbada' : '#b7f0ff', 5, 16);
  }
}
function miwaFlashPathY(span, offset, fromY, toY, y) {
  const part = clamp(Math.abs(span) >= 1 ? offset / span : (y - fromY) / (toY - fromY || 1), 0, 1);
  return fromY + (toY - fromY) * part;
}
function miwaBreakPathProjectiles(actor, from, fromY, toY) {
  const span = actor.x - from;
  for (const p of projectiles) {
    if (!p || p.dead) continue;
    const owner = p.cast && p.cast.caster;
    if (brawl() ? (owner || A) !== foeOfF(actor) : p.type !== 'dismantle') continue;
    if (p.x < Math.min(from, actor.x) - 30 || p.x > Math.max(from, actor.x) + 30) continue;
    if (Math.abs(p.y - miwaFlashPathY(span, p.x - from, fromY, toY, p.y)) > 46 + (p.r || 0)) continue;
    p.dead = true;
    burst(p.x, p.y, 8, miwaFestival(actor) ? '#ff9bdf' : '#b7f0ff', 5, 16);
  }
}
function miwaJ() {
  const punch = gojo.miwaSheathed;
  gojo.miwaPunchStart = punch ? frame : undefined;
  miwaSlash('atk', 55, punch ? 15 : 25, 0);
}
function miwaE() {
  miwaStance('e', 18);
  announce(CHARS.miwa.skills.e.name, '「我挡得住！」', CHARS.miwa.color, 60);
}
function miwaR() {
  const actor = gojo;
  if (!actor.onGround) return;
  actor.miwaSheathed = true;
  miwaStance('r', 180);
  announce(CHARS.miwa.skills.r.name, '「新阴流，简易领域！」', CHARS.miwa.color, 85);
  miwaBreakShrineCuts(actor, actor.x, actor.y - actor.h / 2, true);
}
function miwaStance(slot, duration) {
  const actor = gojo;
  if (slot !== 'r') setCd(slot, actor.cdMax[slot]);
  actor.vx = actor.vy = 0;
  actor.miwaStance = { slot, start: frame, until: frame + duration, pose: actor.naoyaLastPose,
    domain: miwaDomainActive(actor) ? actor.miwaStance : null };
  actor.miwaPoseExit = null;
  if (slot === 'e') actor.miwaRecovery = frame + duration + 12;
  if (slot === 'e') sfx.miwaGuard();
  else sfx.miwaDomain();
}
function miwaEndStance(actor) {
  actor.miwaPoseExit = { start: frame, pose: actor.naoyaLastPose };
  const domain = actor.miwaStance.domain;
  actor.miwaStance = domain && frame < domain.until ? domain : null;
}
function miwaEndDomain(actor) {
  if (actor.miwaStance.slot === 'r') miwaEndStance(actor);
  else actor.miwaStance.domain = null;
  actor.cds.r = trainNoCdFor(actor) ? 0 : actor.cdMax.r;
}
function miwaBlink() {
  setCd('blink', gojo.cdMax.blink);
  const festival = miwaFestival(gojo), x = gojo.x, y = gojo.y - gojo.h / 2;
  blinkMove(180, 20, 0, festival ? '#d58fff' : '#aeefff', '闪避');
  if (festival) miwaFestivalBloom(x, y, 35, 'petals', gojo.facing);
}
function miwaParryHit(actor, amount, type, opts) {
  const stance = actor.miwaStance;
  if (actor.key !== 'miwa' || !stance || frame >= stance.until || !(amount > 0)) return false;
  const sukunasCut = type === 'domain' || type === 'ryomen_domain' || type === 'ryomen_space' || type === 'ryomen_world';
  if (DOT_HIT || (!sukunasCut && /domain|fire|burn|bleed|space|world|void|fall|poison|dot|recoil|self|miwa_(counter|riposte)/.test(type || ''))) return false;
  const target = (opts && opts.source) || (CAST && CAST.caster) || (type === 'maho' ? mahoraga : foeOfF(actor));
  if (!target || target === actor || target.hp <= 0) return false;
  const projectile = opts && opts.projectile;
  if (stance.slot !== 'e') return false;
  const first = !stance.blocked;
  if (first) {
    stance.blocked = true;
    actor.miwaRecovery = stance.until;
    actor.cds.e = Math.max(0, actor.cds.e - 150);
    if(!(opts&&opts.silentGuard))announce('招架成功', '「挡下来了！」', CHARS.miwa.color, 60);
  }
  doShake(first ? 2.4 : .75);
  actor.blinkInvuln = Math.max(actor.blinkInvuln || 0, 60);
  actor.miwaSheathed = true;
  if (type === 'ryomen_space' || type === 'ryomen_world') actor.miwaSpaceParry = true;
  if (projectile) {
    projectile.dead = true;
    miwaParryFx(projectile.x, projectile.y, -Math.sign(projectile.vx) || actor.facing || 1, first, actor);
  } else target.stun = Math.max(target.stun || 0, 60);
  if(opts&&opts.silentGuard)return true;
  burst(actor.x, actor.y - actor.h / 2, 12, miwaFestival(actor) ? '#ffe5ab' : '#b7f0ff', 5, 16);
  if (!projectile) {
    const dir = Math.sign(target.x - actor.x) || actor.facing || 1;
    miwaParryFx(actor.x + dir * 22, actor.y - actor.h * .56, dir, first, actor);
  }
  return true;
}
function miwaParryFx(x, y, dir, strong = true, actor) {
  const festival = miwaFestival(actor);
  if (festival) miwaFestivalBloom(x, y, strong ? 47 : 29, 'parry', dir);
  else {
    const colors = ['#fff7ce', '#ffcc60', '#ff872f'];
    for (let i = 0; i < 24; i++) {
      const angle = i * 2.399963;
      const speed = 3 + (i * 7 % 15);
      particles.push({ x, y, vx: Math.cos(angle) * speed + dir * 2,
        vy: Math.sin(angle) * speed * .72, t: 0, life: 10 + i * 11 % 16,
        color: colors[i % colors.length], size: 2 + i % 3 });
    }
    fxRings.push({ x, y, t: 0, dur: 7, r0: 3, r1: 34, color: '#fff3b4', w: 5 });
    fxRings.push({ x, y, t: 0, dur: 13, r0: 8, r1: 66, color: '#ffb14d', w: 2 });
  }
  sfx.miwaParry(strong);
}
function miwaImpact(target, strong, actor) {
  const x = target.x, y = target.y - target.h * .54;
  if (miwaFestival(actor)) miwaFestivalBloom(x, y, strong ? 42 : 22, 'spark');
  else fxRings.push({ x, y, t: 0, dur: strong ? 10 : 7, r0: 2, r1: strong ? 32 : 17,
    color: strong ? '#e2f8ff' : '#b7e2f2', w: strong ? 3 : 2 });
  doShake(strong ? 3 : 1.2);
  sfx.miwaImpact(strong);
}
function miwaReflect(actor, target, incoming) {
  const x = incoming.x, y = incoming.y;
  const angle = Math.atan2(target.y - target.h / 2 - y, target.x - x);
  incoming.dead = true;
  const moving = Math.hypot(incoming.vx || 0, incoming.vy || 0) > 0.01;
  miwaParryFx(x, y, Math.sign(-(incoming.vx || 0)) || actor.facing || 1, true, actor);
  const appearance = incoming.appearance || { ...incoming };
  projectiles.push({ type: 'miwaReflect', appearance, x, y,
    vx: moving ? -(incoming.vx || 0) : Math.cos(angle) * 16,
    vy: moving ? -(incoming.vy || 0) : Math.sin(angle) * 16,
    r: Math.max(9, Math.min(incoming.r || 9, 28)), t: 0, life: 180, target, cast: { caster: actor, target } });
}
function miwaTick() {
  if (state !== 'play' || cutsceneHold() || clashActive()) return;
  for (const target of [A, B, mahoraga, agitoTarget()]) {
    if (!target || !target.miwaLateCut || (target.hp > 0 && target.stun > target.miwaLateCut.endStun)) continue;
    const cut = target.miwaLateCut;
    target.miwaLateCut = null;
    if (target.hp <= 0) continue;
    const markY = target.y - target.h * 0.52;
    sfx.miwaLateCut();
    if (cut.festival) miwaFestivalBloom(target.x, markY, 52, 'guard', cut.dir);
    for (let i = 0; i < 4; i++)
      burst(target.x + cut.dir * (i - 1.5) * 11, markY - (i - 1.5) * 5, 3, cut.festival ? '#fface9' : '#b7f0ff', 4, 12);
    if (!target.stun && target.onGround) target.vx += cut.dir * 2;
  }
  for (const actor of brawl() ? [A,B] : [A]) {
    if (!actor || actor.key !== 'miwa' || actor.hp <= 0) continue;
    const stance = actor.miwaStance;
    if (!stance) continue;
    const domain = stance.slot === 'r' ? stance : stance.domain;
    const entrant = domain && frame < domain.until && jogoFoesOf(actor).find(target =>
      !tbossGhost(target) && Math.abs(target.x - actor.x) <= MIWA_DOMAIN_RADIUS
      && Math.abs((target.y - target.h / 2) - (actor.y - actor.h / 2)) <= 62);
    if (domain && (entrant || frame >= domain.until)) {
      const dir = actor.facing || 1;
      miwaEndDomain(actor);
      miwaEnhancedFlash(actor, dir, true);
      actor.miwaDomainPulse = { frame, finalSlash: true };
    }
    if (stance.slot === 'e' && frame >= stance.until) miwaEndStance(actor);
  }
}
function miwaLateCutHit(target, dir, duration, festival) {
  const pose = Object.assign({}, target.naoyaLastPose || target._rig || RIG.blank());
  miwaApplyLateCut(target, pose, dir, duration);
  if (festival && target.miwaLateCut && target.miwaLateCut.pose === pose) target.miwaLateCut.festival = festival;
}
function miwaApplyLateCut(target, pose, dir, duration = 90) {
  if (target.hp <= 0 || target.transforming || target.spaceLock) return null;
  target.stun = Math.max(target.stun || 0, duration);
  target.miwaLateCut = { pose, dir, endStun: target.stun - duration };
}
function miwaLateCutActive(target) {
  return target && target.hp > 0 && target.miwaLateCut && target.stun > target.miwaLateCut.endStun;
}
