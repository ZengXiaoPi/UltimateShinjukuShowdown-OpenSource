// 东堂葵：不义游戏与小高田的应援舞台。
// 黑闪踢（F）：冲刺 + 飞踢全程无敌；虎杖在场时改为双人合踢，夹住敌人按贴墙结算追加伤害。

// Q 不义游戏：虎杖不在场时叫来打一拳黑闪；在场时让他与敌人换位，并强化下一拳。

const TODO_KICK_DMG = 420;
const TODO_DUEL_FRAMES = 600;
// 舞台搭档使用角色编辑器的小高田模型。
function todoSpawnBro(actor) {
  const facing = actor.facing || 1;
  const bro = {
    key: 'takada', x: clamp(actor.x - facing * 52, 30, duelRight(30)), y: actor.y,
    vx: 0, vy: 0, w: 38, h: 70, facing, onGround: actor.onGround,
    walkT: 0, swing: 0, hp: 1, _rig: null, born: frame,
    until: frame + TODO_DUEL_FRAMES,
  };
  actor.todoBro = bro;
}
// 最高潮☆合击里的反击都带黑闪：只留黑电、冲击环和闷响，不冒任何文字
// quiet：只要电光和冲击环，不震屏、不响（同一瞬间已经有一发主黑闪时用）
function todoBroBlackFlash(x, y, big, quiet) {
  bfBurst = { x, y, t: 0, dur: 26, bolts: makeBoltSet(x, y), foreground: true };
  const n = big ? 26 : 12;
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, spd = rand(2.5, 9);
    const pick = rnd();
    particles.push({
      x: x + rand(-7, 7), y: y + rand(-7, 7),
      vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 1,
      t: 0, life: rand(9, 20), size: rand(2, 4),
      color: pick < .55 ? '#08000c' : pick < .85 ? '#e6dcff' : '#ff2a4a'
    });
  }
  fxRings.push({ x, y, t: 0, dur: big ? 22 : 15, r0: 5, r1: big ? 128 : 74, color: '#ff2a4a', w: big ? 5 : 3 });
  fxRings.push({ x, y, t: 0, dur: big ? 18 : 11, r0: 2, r1: big ? 88 : 50, color: '#0a0004', w: big ? 9 : 7 });
  if (!quiet) {
    doShake(big ? 15 : 4);
    if (big) { doFlash('#1a0016', .3); sfx.blackFlash(); }
    else sfx.broFlash();
  }
}

// 撞墙追加伤害按「踢出瞬间离墙多远」算 —— 贴着地图边缘踢才能吃满 120。
function todoSoloKick(actor, target, dir = actor.facing || 1, blackFlash = true) {
  if (blackFlash) {
    yujiBFFx(target.x, target.y - target.h / 2, false);
    doFlash('#ff263d', .8);
  } else sfx.melee();
  fxRings.push({ x: target.x, y: target.y - target.h / 2, t: 0, dur: 15, r0: 7, r1: 112, color: '#fff2ed', w: 5 });
  doShake(blackFlash ? 20 : 9);
  if (target.hp > 0 && !target.transforming && !target.spaceLock) {
    target.vx = dir * 29;
    target.vy = -11;
    target.onGround = false;
    target.platY = undefined;
    target.ryoThrow = 26;
    target.stun = Math.max(target.stun || 0, 26);
    target.todoWallFlight = { dir, until: frame + 26 };
  }
}
function todoTarget(actor, range, preferSukuna = false, exclude = null) {
  let target = null;
  for (const foe of jogoFoesOf(actor)) {
    if (exclude && exclude(foe)) continue;
    if (tbossGhost(foe) || foe.transforming || foe.spaceLock) continue;
    const distance = Math.hypot(foe.x - actor.x, foe.y - actor.y);
    if (distance <= range && preferSukuna && (foe.key === 'ryomen' || (!brawl() && foe === sukuna))) return foe;
    if (distance <= range && (!target || distance < range)) {
      target = foe;
      range = distance;
    }
  }
  return target;
}
function todoSwapPositions(actor, target) {
  if (!brawl() && sukuna && sukuna.attacking > 0 && !sukuna.todoLockedAim) {
    const sx = sukuna.x + sukuna.facing * 30;
    const sy = sukuna.y - sukuna.h / 2;
    sukuna.todoLockedAim = { facing: sukuna.facing,
      angle: Math.atan2(actor.y - actor.h / 2 - sy, actor.x - sx) };
  }
  for (const key of ['x', 'y', 'onGround', 'platY']) {
    const previous = actor[key];
    actor[key] = target[key];
    target[key] = previous;
  }
  actor.vx = actor.vy = target.vx = target.vy = 0;
  actor.facing = Math.sign(target.x - actor.x) || actor.facing;
  target.facing = -actor.facing;
  for (const fighter of [actor, target])
    burst(fighter.x, fighter.y - fighter.h / 2, 12, '#efbc89', 4, 18);
}
function todoBodyHit(actor, target, move, heavy, hasImpact = false) {
  actor.todoBodyMove = { move, start: frame };
  if (target) {
    if (!hasImpact) dashImpactFx(target.x, target.y - target.h * .53, actor.facing, DASH_KIT.todo);
    doShake(heavy ? 8 : 4);
    sfx.melee();
  }
}
function todoSwapActive(actor) {
  return actor && actor.key === 'todo' && actor.hp > 0 && frame < actor.todoSwapUntil;
}
function todoBlocksDomainSlash(actor, x, y) {
  return todoSwapActive(actor) && Math.hypot(x - actor.x, y - (actor.y - actor.h / 2)) <= 92;
}
function todoQ() {
  const actor = gojo, target = todoTarget(actor, Infinity, true);
  if (!target) return;
  setCd('q', actor.cdMax.q);
  todoSwapPositions(actor, target);
  actor.todoSwapUntil = frame + 60;
  actor.blinkInvuln = Math.max(actor.blinkInvuln || 0, 60);
  announce('不义游戏', '「所谓的拍手，是发自灵魂的喝彩！」', '#efbc89', 60);
  sfx.todoClap();
}
// 瞬移「投石」：性能与虎杖「瞬步」完全一致（170px / 20 帧无敌 / 上移 60 / CD 120），
// 只换了东堂的配色和名字；纯位移不换位（换位交给 Q「不义游戏」）。
function todoBlink() {
  const actor = gojo;
  if (actor.todoBroSequence) return;
  setCd('blink', actor.cdMax.blink);
  blinkMove(180, 20, 60, '#efbc89', '投石');
}
function todoRecoveryInvuln(actor) {
  actor.blinkInvuln = Math.max(actor.blinkInvuln || 0, 30);
}
function todoRushContact(actor, target, dealt) {
  if (actor.key !== 'todo' || !(dealt > 0)) return false;
  actor.dash = 0;
  todoRecoveryInvuln(actor);
  actor.x = clamp(target.x - actor.dashDir * 48, 30, duelRight(30));
  actor.vx = 0;
  if (target.hp > 0 && !target.spaceLock && !target.transforming) {
    target.vx = actor.dashDir * 26;
    target.vy = -13;
    target.onGround = false;
    target.platY = undefined;
    target.stun = Math.max(target.stun || 0, 30);
  }
  todoBodyHit(actor, target, 'jab', true, true);
  return true;
}
function todoRushDirection(actor) {
  const target = todoTarget(actor, Infinity);
  return aimModeOf(actor) ? attackDirection(actor) : skillDir(actor, (target && Math.sign(target.x - actor.x)) || actor.facing);
}
function todoE() {
  const actor = gojo;
  if (actor.todoBroSequence) return;
  setCd('e', actor.cdMax.e);
  const k = DASH_KIT.todo;
  actor.facing = todoRushDirection(actor);
  actor.dash = k.frames; actor.dashDir = actor.facing;
  actor.dashHitS = false; actor.dashHitM = false;
  actor.blinkInvuln = Math.max(actor.blinkInvuln || 0, k.frames + 6);
  actor.vx = actor.dashDir * k.step;
  burst(actor.x - actor.dashDir * 12, actor.y - actor.h / 2, 20, k.hot, 8);
  fxRings.push({ x: actor.x - actor.dashDir * 16, y: actor.y - actor.h / 2, t: 0, dur: 16, r0: 4, r1: 48, color: k.ring, w: 4 });
  doShake(5);
  announce('冲拳', '「你还要让挚友孤身一人吗？东堂葵！」', k.ring, 60);
  sfx.melee();
}
// 普攻「拍手」：出手极快，命中同样把人推后半步（和其他角色的拳一样）
function todoJ() {
  const actor = gojo, dir = skillDir(actor);
  setCd('atk', actor.cdMax.atk);
  actor.facing = dir;
  actor.todoBodyMove = null;
  const target = naoyaTargets(actor, actor.x, actor.x + dir * 58, actor.y - actor.h / 2)
    .find(foe => (foe.x - actor.x) * dir >= -16);
  if (!target) return;
  const dealt = miwaCut(actor, target, 29, 'todo_atk');
  if (!(dealt > 0)) return;
  applyBasicKnockback(target, dir);
  sfx.melee();
}
function todoF() {
  const actor = gojo, dir = todoRushDirection(actor);
  setCd('f', actor.cdMax.f);
  actor.facing = dir;
  actor.todoSequence = { dash: true, from: actor.x, dir, start: frame };
  actor.stun = Math.max(15, actor.stun || 0);
  actor.blinkInvuln = Math.max(15, actor.blinkInvuln || 0);
}
function todoR() {
  const actor = gojo;
  if (todoActiveDuel() || actor.todoGrabDash) return;
  const dir = todoRushDirection(actor);
  actor.facing = dir;
  actor.stun = Math.max(actor.stun || 0, 10);
  actor.todoGrabDash = { start: frame, dir, remaining: 10 };
  announce('最高潮☆合击', '「小高田，轮到我们上场了！」', '#ffd9a0', 120);
}
function todoGrabDashTick(actor) {
  const dash = actor.todoGrabDash;
  if (!dash) return;
  if (state !== 'play' || actor.hp <= 0 || todoActiveDuel() || naoyaFrozen(actor)) {
    actor.todoGrabDash = null;
    if (state === 'play' && actor.hp > 0) setCd('r', actor.cdMax.r, actor);
    return;
  }
  const from = actor.x;
  const to = clamp(from + dash.dir * 18, 30, duelRight(30));
  actor.x = to;
  actor.vx = 0;
  actor.facing = dash.dir;
  const target = naoyaTargets(actor, from, to, actor.y - actor.h / 2)
    .filter(foe => !foe.todoDuelCaught && !foe.spaceLock && !foe.transforming)
    .sort((a, b) => Math.abs(a.x - from) - Math.abs(b.x - from))[0];
  if (target) {
    actor.todoGrabDash = null;
    todoStartDuel(actor, target, -dash.dir);
  } else if (--dash.remaining <= 0 || to === from) {
    actor.todoGrabDash = null;
    setCd('r', actor.cdMax.r, actor);
  }
}
function todoStartDuel(actor, target, side) {
  todoSpawnBro(actor);
  const center = duelRight(0) / 2;
  const bystanders = jogoFoesOf(actor).filter(foe => foe !== target).map(foe => ({
    foe, x: foe.x, y: foe.y, onGround: foe.onGround, platY: foe.platY,
    corner: foe.x < center ? 40 : duelRight(40)
  }));
  actor.todoBroSequence = { target, side, center, ground: GROUND, bystanders, start: frame,
    next: frame + 38, count: 0, counters: 0 };
  if (mahoraga && mahoraga.alive && target !== mahoraga) {
    const m = mahoraga;
    actor.todoBroSequence.mahoPose = rigPoseBoss(m, 'mahoraga',
      m.telegraph > 0 ? 1 - m.telegraph / 24 : null);
  }
  target.todoDuelCaught = true;
  if (!brawl() && target.abyss) Abyss.lockDomain(target);
  target.attacking = target.telegraph = 0;
  actor.dash = 0;
  todoDuelPosition(actor, actor.todoBroSequence);

}
function todoActiveDuel() {
  return (A && A.todoBroSequence) || (brawl() && B ? B.todoBroSequence : null);
}
function todoDuelBystander(fighter) {
  const seq = todoActiveDuel();
  return !!(seq && fighter && fighter !== seq.target && fighter.todoBroSequence !== seq);
}
function todoDuelPosition(actor, seq) {
  const bro = actor.todoBro;
  for (const { foe, corner } of seq.bystanders) {
    foe.x = corner;
    foe.y = seq.ground;
    foe.onGround = true;
    foe.platY = undefined;
  }
  for (const [fighter, side] of [[actor, seq.side], [bro, -seq.side], [seq.target, 0]]) {
    if (!fighter) continue;
    fighter.x = seq.center + side * 74;
    fighter.y = seq.ground;
    fighter.vx = fighter.vy = 0;
    fighter.onGround = true;
    fighter.platY = undefined;
    if (side) fighter.facing = -side;
  }
  if (seq.strike) seq.target.facing = seq.strike.side;
}
function todoDuelAutoSwap() { return brawl() && !HY_DUEL.on; }
function todoDuelDodge(actor, automatic = false) {
  if (!automatic && todoDuelAutoSwap()) return;
  const seq = actor.todoBroSequence;
  if (!seq || seq.end != null) return;
  if (!seq.strike) {
    if (frame >= seq.next - 8) seq.swapInputUntil = frame + 8;
    return;
  }
  if (seq.swapped || frame >= seq.strike.at) return;
  seq.swapped = true;
  seq.side = -seq.side;
  todoDuelPosition(actor, seq);
  sfx.todoClap();
  burst(actor.x, actor.y - actor.h / 2, 10, '#ffd9a0', 4, 14);
}
function todoDuelCounterHit(actor, target) {
  const heal = Math.max(0, Math.min(40, actor.maxHp - actor.hp));
  if (heal > 0) actor.bfRecoveredHp = Math.min(actor.hp, actor.bfRecoveredHp || 0) + heal;
  actor.hp += heal;
  if (heal > 0) floater(actor.x, actor.y - actor.h - 22, '+' + heal, '#8affa0', 18);
  if (brawl())
    withCast({ caster: actor, target }, () => brawlStrike(target, 100, 'todo_r', 0, { todoDuel: true, pierceInvuln: true }));
  else miwaCut(actor, target, 100, 'todo_r');
}
function todoBroSequenceTick(actor) {
  const seq = actor.todoBroSequence;
  if (!seq) return;
  const target = seq.target;
  if (actor.hp <= 0 || target.hp <= 0 || state !== 'play' || target.transforming ||
      target.spaceLock || frame >= (seq.end == null ? Infinity : seq.end)) {
    actor.todoBroSequence = null;
    if (state === 'play' && actor.hp > 0) setCd('r', actor.cdMax.r, actor);
    for (const { foe, x, y, onGround, platY } of seq.bystanders) {
      if (foe.hp <= 0) continue;
      Object.assign(foe, { x, y, onGround, platY });
    }
    target.todoDuelCaught = false;
    target.todoDuelSwing = null;
    if (seq.launch && actor.todoBro && frame >= seq.end && actor.hp > 0 && target.hp > 0 &&
        state === 'play' && !target.spaceLock && !target.transforming) {
      actor.todoBro.x = seq.center - seq.side * 31;
      actor.todoBro.vx = 0;
      actor.todoBro.swing = swingFrames('yuji');
      todoDuelCounterHit(actor, target);
      fxStream(() => yujiBFFx(target.x, target.y - target.h / 2, false));
      bfBurst.foreground = true;
      todoSoloKick(actor, target, seq.finalDir, false);
      if (target.abyss && target.todoWallFlight) {
        target.todoWallFlight.fromDuel = true;
        target.abyss.duelStun = 26;
      }
    } else actor.todoBro = null;
    if (seq.bufferedBlink && actor.hp > 0 && state === 'play') useSkill('blink', actor);
    return;
  }
  todoDuelPosition(actor, seq);
  if (seq.end) {
    const bro = actor.todoBro;
    if (seq.launch && bro && bro.key === 'yuji') {
      const progress = clamp(1 - (seq.end - frame) / 12, 0, 1);
      bro.x = seq.center - seq.side * (131 - 100 * progress * progress);
      bro.vx = seq.side * 10 * progress;
      bro.walkT += .16 * progress;
      if (progress > 0 && frame % 3 === 0)
        burst(bro.x - seq.side * 18, bro.y - bro.h / 2, 4, '#ff9b93', 4, 10);
    }
    return;
  }
  if (!seq.strike && frame >= seq.next) {
    const huntsTodo = rnd() < .5;
    seq.swapped = false;
    seq.strike = { side: huntsTodo ? seq.side : -seq.side, at: frame + 24 };
    target.todoDuelSwing = { at: seq.strike.at };
    target.facing = seq.strike.side;
    const bufferedSwap = seq.swapInputUntil >= frame;
    seq.swapInputUntil = -1;
    if (huntsTodo && bufferedSwap) todoDuelDodge(actor);
    return;
  }
  const strike = seq.strike;
  if (strike && todoDuelAutoSwap() && strike.side === seq.side && frame >= strike.at - 6)
    todoDuelDodge(actor, true);
  if (!strike || frame < strike.at) return;
  seq.strike = null;
  seq.count++;
  slashes.push({ type: 'enemyMelee', x: target.x, y: target.y - target.h / 2,
    dir: strike.side, t: 0, dur: 16, rx: 93, ry: 81 });
  sfx.enemySlash();
  const safe = strike.side !== seq.side;
  if (safe) {
    if (seq.count === 8 && actor.todoBro) {
      // 小高田原地换成虎杖，出拳后留在场上完成收势。
      Object.assign(actor.todoBro, {
        key: 'yuji', _rig: null, swing: 0, born: frame - 4,
        until: seq.start + TODO_DUEL_FRAMES + 18
      });
      actor.todoBro.x = seq.center - seq.side * 131;
      burst(actor.todoBro.x, actor.todoBro.y - actor.todoBro.h / 2, 12, '#ffd9a0', 4, 16);
    } else {
      const fighter = seq.counters++ % 2 === 0 ? actor.todoBro : actor;
      if (fighter) fighter.swing = swingFrames(fighter.key);
      todoDuelCounterHit(actor, target);
      seq.stageBeat = frame;
      todoBroBlackFlash(target.x, target.y - target.h / 2, true);
    }
  } else {
    playerHit(actor, 80, 'slash', { pierceInvuln: true, todoDuel: true, source: target });
  }
  if (seq.count === 8) {
    seq.launch = safe && !!actor.todoBro && actor.todoBro.key === 'yuji';
    seq.finalDir = seq.side;
    seq.end = seq.start + TODO_DUEL_FRAMES;
  } else seq.next = seq.start + 38 + seq.count * 75;
}
function todoTick() {
  for (const target of [A, B, mahoraga, agitoTarget()]) {
    const flight = target && target.todoWallFlight;
    if (!flight) continue;
    if (target.hp <= 0 || frame > flight.until || state !== 'play') {
      target.todoWallFlight = null;
      continue;
    }
    const wall = flight.dir > 0 ? duelRight(30) : 30;
    if ((target.x - wall) * flight.dir < 0) continue;
    target.todoWallFlight = null;
    target.vx = 0;
    target.ryoThrow = 0;
    floater(target.x, target.y - target.h - 22, '撞墙', '#ff9b93', 16);
    if (target.hp > 0 && !target.transforming && !target.spaceLock) {
      target.stun = Math.max(target.stun || 0, 60);
      if (flight.fromDuel && target.abyss) target.abyss.duelStun = 60;
    }
    burst(wall, target.y - target.h / 2, 22, '#ff9b93', 7, 20);
    doShake(12);
    sfx.melee();
  }
  for (const actor of brawl() ? [A, B] : [A]) {
    if (!actor) continue;
    const bro = actor.todoBro;
    if (bro && (actor.hp <= 0 || frame >= bro.until)) {
      actor.todoBro = null;
    } else if (bro) {
      bro.swing = Math.max(0, bro.swing - 1);
    }
    if (actor.key === 'todo') {
      todoBroSequenceTick(actor);
      todoGrabDashTick(actor);
    }
    const sequence = actor && actor.todoSequence;
    if (sequence && sequence.dash) {
      if (actor.hp <= 0 || state !== 'play') { actor.todoSequence = null; continue; }
      const progress = clamp((frame - sequence.start) / 14, 0, 1);
      const from = actor.x;
      actor.x = clamp(sequence.from + sequence.dir * 300 * progress, 30, duelRight(30));
      actor.vx = 0;
      actor.facing = sequence.dir;
      const target = naoyaTargets(actor, from, actor.x + sequence.dir * 70, actor.y - actor.h / 2)
        .filter(foe => !foe.spaceLock && !foe.transforming && (foe.x - from) * sequence.dir >= -16)
        .sort((a, b) => Math.abs(a.x - from) - Math.abs(b.x - from))[0];
      if (target) {
        actor.facing = Math.sign(target.x - actor.x) || sequence.dir;
        actor.todoSequence = { target, kick: true, start: frame, hitAt: frame + 12,
          x: actor.x, y: actor.y, dir: actor.facing };
        actor.stun = Math.max(13, actor.stun || 0);
        if (!(brawlThreeVsThree() && target.key === 'gojo' && target.limitless > 0)) {
          target.stun = Math.max(target.stun || 0, 13);
        }
        doFlash('#47121f', .48);
        announce('黑闪踢', '「你这样就满足了吗？东堂葵！」', '#ff3855', 42);
      } else if (progress >= 1) {
        actor.todoSequence = null;
        todoRecoveryInvuln(actor);
      }
      continue;
    }
    if (sequence && sequence.kick && actor.hp > 0 && sequence.target.hp > 0 && state === 'play') {
      const progress = clamp((frame - sequence.start) / 12, 0, 1);
      const target = sequence.target;
      const drive = progress * progress * progress;
      actor.x = clamp(sequence.x + (target.x - sequence.dir * 31 - sequence.x) * drive, 30, duelRight(30));
      actor.y = sequence.y + (target.y - 8 - sequence.y) * drive - Math.sin(Math.PI * progress) * 59;
      actor.onGround = false;
      actor.platY = undefined;
      actor.vx = actor.vy = 0;
      actor.facing = sequence.dir;
      actor.blinkInvuln = Math.max(actor.blinkInvuln || 0, 2);   // 飞踢全程无敌
    }
    if (!sequence || frame < sequence.hitAt) continue;
    actor.todoSequence = null;
    const { target, kick } = sequence;
    if (actor.hp <= 0 || state !== 'play') continue;
    todoRecoveryInvuln(actor);
    if (target.hp <= 0) continue;
    actor.swing = swingFrames(actor.key);
    const damage = TODO_KICK_DMG;
    const dealt = kick && brawl()
      ? withCast({ caster: actor, target }, () => brawlStrike(target, damage, 'todo_f', 0, {
        pierceInvuln: true, limitlessBlocks: brawlThreeVsThree(),
      }))
      : miwaCut(actor, target, damage, 'todo_f');
    if (!(dealt > 0)) continue;
    const heal = Math.max(0, Math.min(210, actor.maxHp - actor.hp));
    if (heal > 0) {
      actor.bfRecoveredHp = Math.min(actor.hp, actor.bfRecoveredHp || 0) + heal;
      actor.hp += heal;
      floater(actor.x, actor.y - actor.h - 38, '+' + heal, '#8affa0', 18);
    }
    actor.todoKickUntil = frame + 12;
    todoSoloKick(actor, target);
  }
}
