// ---------- 技能系统 · 通用框架 ----------
// 注意：gojo 变量沿用旧名，实际是「当前玩家角色实体」，角色数据见 CHARS[charKey]
function setCd(slot, frames, g = gojo) {
  if (trainNoCdFor(g) && TRAIN_SKILL_SLOTS.includes(slot)) {
    g.cds[slot] = 0;
    return;
  }
  if (!(frames > 0)) {
    g.cds[slot] = 0;
    return;
  }
  let f = frames;
  if (g.jackpot > 0) f = Math.round(f / 2);            // 秤：大奖期间无限咒力
  if (g.key === 'kashimo' && g.amber > 0) f = Math.round(f / 2);   // 幻兽琥珀：冷却提速一倍
  // 两面宿傩：空间斩的代价 —— 主动技能冷却永久 +3 秒（可叠加；普攻 / 瞬移不受影响）
  if (g.key === 'ryomen' && (g.cdPenalty || 0) > 0
      && (slot === 'q' || slot === 'e' || slot === 'f' || slot === 'r')) {
    f += g.cdPenalty;
  }
  g.cds[slot] = Math.max(1, f);
}
// 是否有领域正处在「展开动画」那段时间停止里（只能用走的，不能出招）
function domainOpeningNow() {
  for (const d of domains) {
    if ((d.type === 'yuta' || d.type === 'void' || d.type === 'yuji' || d.type === 'court' || d.type === 'mahito')
        && !d.clashSettled && d.t < YUTA_DOM_IN) return true;
  }
  return false;
}

function yukiWhipBlocksSkill(actor, slot) {
  return actor && actor.key === 'yuki' && actor.yukiMotion && actor.yukiMotion.slot === 'q' && slot !== 'blink';
}
function stormSkillLocked(actor,slot){
  return actor===A && B && Kamutoke.active(B) && slot!=='blink';
}
function _useSkillRaw(skillSlot) {
  if(duelFilm)return;
  if(skillSlot==='r' && incarnationCutPending() && (DOMAIN_CLASH[A.key] || A.key==='todo' || A.key==='miwa'))return;
  if(stormSkillLocked(gojo,skillSlot))return;
  if(gojo && gojo.abyssShock>0 && skillSlot!=='blink')return;
  if (gojo && gojo.chosoBeam && skillSlot!=='blink') return;
  if (uraumeFallFrozen(gojo) || yukiGarudaRestrained(gojo)) return;
  if (gojo && gojo.todoDuelCaught) return;
  if (gojo && gojo.todoBroSequence) {
    if (skillSlot === 'q') todoDuelDodge(gojo);
    // 最后一轮结束后的收尾允许预输入投石，合击退场后再按正常规则释放。
    else if (skillSlot === 'blink') {
      if (gojo.todoBroSequence.end == null) todoDuelDodge(gojo);
      else if (gojo.cds.blink <= 0) gojo.todoBroSequence.bufferedBlink = true;
    }
    return;
  }
  if (gojo && gojo.todoSequence) return;
  if (miwaActionLocked(gojo, skillSlot)) return;
  if (brawlVoidLocked(gojo)) return;
  if (naoyaRushLocked(gojo) || naoyaRushCaught(gojo)) return;
  const g = gojo;
  if (!g || g.hp <= 0 || g.collapse > 0) return;
  if (yukiWhipBlocksSkill(g, skillSlot)) return;
  // 虎杖领域 · 音游判定：谁都出不了招（故事 / 乱斗统一在这一层兜底）
  // 收束阶段对手已经松绑，所以这里按人判断（施术者的后摇一直到结界散完）
  if (yrLocked(g) && !yrCounterAllowed(g, skillSlot)) return;
  if (g.ryoHeld > 0) return;                // 被「捌」擒住：抬在半空，出不了招
  if (g.mahoCocoon > 0 || g.mahoWarp > 0 || mahoCine) return;   // 魔虚罗降临演出：完全无法操作
  // 伏黑惠「潜影」：沉在影子里时不能出招 —— 只有跳跃键能从影子里跃出来
  if (g.mgShadow > 0 && skillSlot !== 'blink') return;
  // 天逆鉾是唯一能在「结界展开中 / 法庭开庭 / 摇奖演出」期间出手的招式 ——
  // 这些演出本身就是对面领域的产物，特级咒具不等结界铺完就直接刺穿：
  // 故事模式走 clashDomain，乱斗由 brawlSpearBreak 收掉对面的结界与演出。
  const spearPierce = (g.key === 'toji' && skillSlot === 'r');
  if (domainOpeningNow() && !spearPierce) return;   // 领域展开定格中：只能走，不能出招
  if (g.charging > 0) {
    if (g.key === 'choso' && g.chargeSkill === 'f' && skillSlot === 'q') g.chosoBufferedQ = true;
    return;
  }
  // 伏黑惠「满象」蓄力的 1 秒：整段定身，普攻 / 技能 / 潜影全部拦住
  if (g.key === 'megumi' && mgElephCharging(g)) return;
  // 冲击波 / 纯爱大炮 / 极之番释放期间，炮手被自己的光束定身 —— 不能再出招（乱斗 / 故事模式一致）
  if (beamOf(g, 'amber') || beamOf(g, 'purity') || beamOf(g, 'geto')) return;
  if (slotActive() && !spearPierce) return;   // 老虎机摇奖中：无法使用任何技能
  if (courtLocked() && !spearPierce) return;  // 法庭开庭中：领域内禁止一切暴力行为
  if (clashActive()) return;                  // 领域对抗中：无法使用任何技能
  // 乙骨「术式模仿」：队列里没有储存术式时封禁
  if (skillSlot === 'f' && g.key === 'yuta' && !yutaFReady()) {
    floater(g.x, g.y - g.h - 30, '模仿者 · 尚未储存术式', '#7fa8c8', 14);
    return;
  }
  // 乙骨：领域持续期间再按 R —— 无视 R 的冷却，直接转入终结技「纯爱大炮」
  if (skillSlot === 'r' && g.key === 'yuta' && g.trueDomain > 0) {
    if (aimModeOf(g)) g.facing = attackDirection(g);
    yutaCannon();
    return;
  }
  if (g.key === 'yuki' && yukiDomain(g)) {
    if (skillSlot === 'r') return;
  }
  if (skillSlot === 'r' && uraumeFieldActive(g)) return;
  if (g.cds[skillSlot] > 0 && !miwaFreeCut(g, skillSlot)) return;
  // 怀玉篇：那时的五条悟还不会领域，R 改成「牵引苍」——强化场上已有的苍（按下即进 12 秒冷却）
  if (skillSlot === 'r' && hyDuelOn && g.key === 'gojo') {
    return hyPullBlue(g);
  }
  // 极之番献祭过的咒灵：对应的召唤键本局永久封禁（不可逆）
  if (g.sacSealed && g.sacSealed[skillSlot]) {
    floater(g.x, g.y - g.h - 30, '该咒灵已被献祭 · 本局无法再召唤', '#b49cff', 14);
    return;
  }
  // 魔虚罗：出招动作没播完，别的键按了也不生效
  // ① 气压冲击蓄力（mLock）期间整段定身，连普攻都出不来
  // ② 普攻挥击（swing）没播完之前再点普攻 —— 只拦住，不重开动画（否则动画会从头鬼畜地反复重播）
  if (g.key === 'mahoraga') {
    if (g.mLock > 0 || g.mFinal > 0) return;
    if (g.mahoBasicPending) return;
    if (g.swing > 0 && skillSlot === 'atk') return;
  }
  // 真人：改造人储备门禁 —— 真正释放时才扣（写在各技能实现里）
  if (g.key === 'mahito') {
    const cost = MAHITO_COST[skillSlot] || 0;
    if (cost > 0 && (g.mahitoStock || 0) < cost) {
      floater(g.x, g.y - g.h - 30, '改造人储备不足（' + (g.mahitoStock || 0) + '/' + cost + '）', '#7fa8c8', 14);
      return;
    }
  }
  // 鹿紫云 F「回授电击」：未满 10 层电荷时封禁（技能格同样显示为锁定）
  if (skillSlot === 'f' && g.key === 'kashimo' && !kashiFReady()) {
    floater(g.x, g.y - g.h - 30, '电荷不足 · 封禁中', '#7fa8c8', 14);
    return;
  }
  // 夏油杰 R：场上没有裂口女 / 虹龙时封禁（漩涡不满足条件）
  if (g.key === 'geto' && skillSlot === 'r' && !getoRReady(g)) {
    floater(g.x, g.y - g.h - 30, '极之番 · 需要裂口女或虹龙在场', '#c8b0e0', 14);
    return;
  }
  // 魔虚罗 R「完全适应·终焉」：三种术式没有全部 100% 解析前封禁
  if (skillSlot === 'r' && mahoragaSkillLocked(g, 'r')) {
    floater(g.x, g.y - g.h - 30, '完全适应 · 尚未解析（解 / 捌 / 伏魔御厨子）', '#c9b878', 14);
    return;
  }
  // 领域展开：对面已经有结界立着 —— 后手接战，进入三秒的领域对抗
  //  · 故事模式：只认宿傩的「伏魔御厨子」
  //  · 乱斗：对面任意角色的结界都算（以前只认神龛，等于只有宿傩能被对抗）
  //  · noClash 的领域（嵌合暗翳庭）只正常展开，不接战
  if (skillSlot === 'r' && DOMAIN_CLASH[g.key] && !DOMAIN_CLASH[g.key].noClash) {
    const foeUp = brawl()
      ? brawlClashableUp(foeOfF(g))
      : !!(sukuna && sukuna.hp > 0 && sukuna.domainActive > 0);
    if (foeUp) {
      startDomainClash(false);
      return;
    }
  }
  // 只有通过出招门禁的怀玉五条「赫」才掷骰并更新保底。
  const herFail = HY_DUEL.on && g === A && g.key === 'gojo' && skillSlot === 'e' &&
    HY_DUEL.rules && HY_DUEL.rules.herFail;
  if (herFail > 0) {
    const roll = rnd();
    if (!HY_DUEL.herMiss && roll < herFail) {
      HY_DUEL.herMiss = 1;
      g.cds.e = g.cdMax.e;
      floater(g.x, g.y - g.h - 30, '释放失败', '#ff9a9a', 15);
      return;
    }
    HY_DUEL.herMiss = 0;
  }
  const fn = SKILL[g.key][skillSlot];
  if (fn) {
    if(B&&B.abyss&&g===A){
      const casts=B.abyss.casts;casts[skillSlot]=(casts[skillSlot]||0)+1;
    }
    if (skillSlot !== 'blink' && aimModeOf(g)) g.facing = attackDirection(g);
    if (g.key === 'miwa' && skillSlot === 'f') {
      fn();
      return;
    }
    fn();
    // 普攻和瞬发技能都起一段过顶劈落；蓄力技先站着蓄，等真正放出来那次再挥
    if (skillSlot !== 'blink' && (g.key !== 'yuki' || (skillSlot !== 'e' && skillSlot !== 'r')) && g.charging <= 0) g.swing = swingFrames(g.key);
  }
}
// 出招总入口：
// · 故事模式 / 已经在出招上下文里（AI 调用）→ 直接走原实现，一字未改
// · 乱斗模式下的玩家输入 → 套上 CAST 上下文并给新生成的实体打上阵营标记
function useSkill(skillSlot, who) {
  if (paused||duelFilm) return;
  // 虎杖领域 · 音游判定：所有技能失效。
  // 注意这里**不做判定** —— 手机点屏的判定统一在 window 的 pointerdown 里做，
  // 虚拟键自己还会再收到一次 touchstart，两边都判就会一口吃掉两个圈。
  const actor = who && who !== A ? who : A;
  if (brawlVoidLocked(actor)) return castSkill(actor, skillSlot);
  if (yrLocked(actor) && !yrCounterAllowed(actor, skillSlot)) return;
  // 2P：直接走 castSkill（AI 用的就是这一条：自带 withCast / withFoeLane / 特效归属）
  if (who && who !== A) return castSkill(who, skillSlot);
  if (!brawl() || CAST) return _useSkillRaw(skillSlot);
  if (brawlPlayerLocked() && !yrCounterAllowed(A, skillSlot)) {
    // 天逆鉾例外：被控制（含无量空处）也能刺出这一下
    const spearFree = A && A.key === 'toji' && skillSlot === 'r'
      && A.hp > 0 && BRAWL.phase === 'fight';
    if (!spearFree) return;
  }
  return castSkill(A, skillSlot);
}
function startCharge(slot, frames, title, sub, color, playSound = sfx.charge) {
  const g = gojo;
  g.charging = frames; g.chargeMax = frames; g.chargeSkill = slot;
  if (title) announce(title, sub || '', color || curChar().color, 120);
  playSound();
}
function fireCharged() {
  const g = gojo;
  if(stormSkillLocked(g,g.chargeSkill)){g.charging=0;g.chargeSkill=null;g.chosoBufferedQ=false;return;}
  if (uraumeFallFrozen(g)) return;
  const slot = g.chargeSkill;
  const bufferedQ = g.key === 'choso' && slot === 'f' && g.chosoBufferedQ;
  g.chosoBufferedQ = false;
  g.chargeSkill = null;
  // 蓄力途中被「术式封绝」：这一发当场废掉（否则蓄力释放会绕开 castSkill 的封绝门禁）
  if (brawl() && (g.skillSeal > 0 || jutsuSealedNow(g))) {
    g.charging = 0;
    floater(g.x, g.y - g.h - 30, '术式 · 封绝中', '#e0d0ff', 14);
    return;
  }
  if (aimModeOf(g)) g.facing = attackDirection(g);
  if (slot === 'f' && FIRE_F[g.key]) FIRE_F[g.key]();
  else if (slot === 'r' && FIRE_R[g.key]) FIRE_R[g.key]();
  else if (slot === 'q' && g.key === 'ryomen') ryoQRelease();   // 宿傩「解」：按蓄力时长决定斩击数
  if (g.hp > 0) g.swing = swingFrames(g.key);          // 蓄力技真正放出的一瞬间补一次挥击
  if (bufferedQ) useSkill('q', g);
}
// 向前突进（可附带无敌帧）
function dashTo(dir, dist, invuln) {
  const g = gojo;
  g.x = battleX(g,g.x + dir * dist);
  g.vx = dir * 4;
  if (invuln) g.blinkInvuln = Math.max(g.blinkInvuln, invuln);
}
/* 技能位移读「出招者自己」的方向键。
   ★ 联机里 down() 固定读 NETG.inA（1P 的输入）、downP2() 读 inB，
   所以 2P 的瞬移 / 穿雷绝不能走 down() —— 否则他按下左键，位移方向却由 1P 那边决定。
   touchAxis 只在单机 / 本地双人可信：联机的摇杆在 joyMove 里已经折算成 inA/inB 的方向位，
   而 touchAxis 在联机中根本不会被写（永远是 0）。 */
function aimModeOf(g) {
  if (NETG.on) return (g === B ? NETG.inB.manualAim : NETG.inA.manualAim) ? 'manual' : 'auto';
  if (g === B && !p2On()) return null;
  if (replayOn) {
    const rec = REW.on ? REW.rec : LAST_REC;
    return (rec && rec.cfg && rec.cfg.aimMode) || null;
  }
  return settings.aimMode;
}
function attackAimTarget(actor) {
  // 原身过场和空间斩锁血期间，自动瞄准仍可用宿傩的位置预瞄。
  if (!brawl() && actor !== sukuna && sukuna && sukuna.hp > 0 &&
      (sukuna.transforming || sukuna.spaceLock)) return sukuna;
  return todoTarget(actor, Infinity, true);
}
function attackDirection(actor, fallback = actor.facing) {
  const mode = aimModeOf(actor);
  if (mode === 'manual') {
    const movement = moveSkillDir(actor, 0);
    if (movement) actor.lastMoveAim = movement;
    return actor.lastMoveAim || fallback;
  }
  if (mode === 'auto') {
    const foe = attackAimTarget(actor);
    return (foe && Math.sign(foe.x - actor.x)) || fallback;
  }
  return fallback;
}
function naoyaAttackDir(g) {
  if (aimModeOf(g)) return attackDirection(g);
  if (brawl() && !HY_DUEL.on) {
    const foe = foeOfF(g);
    if (foe && foe.hp > 0) return Math.sign(foe.x - g.x) || g.facing;
  }
  return skillDir(g);
}
function skillDir(g, fallback = g.facing) {
  return aimModeOf(g) ? attackDirection(g, fallback) : moveSkillDir(g, fallback);
}
function moveSkillDir(g, fallback = g.facing) {
  const useB = (g === B) && (P2.on || NETG.on);
  const held = useB ? downP2 : down;
  if (!NETG.on && (g !== B || !aimModeOf(g)) && touchAxis) return Math.sign(touchAxis);
  if (held('left')) return -1;
  if (held('right')) return 1;
  return fallback;
}
// 位移技通用实现（按住 ↑ 向上位移）
function blinkMove(dist, invuln, up, color, name, sound = 'blink', fallbackDir = gojo.facing) {
  const g = gojo;
  const dx = moveSkillDir(g, fallbackDir);
  const ox = g.x, oy = g.y;
  g.x = battleX(g,g.x + dx * dist);
  // 向上位移同样要读「出招的人」：联机的 down() 只认 1P
  if (((g === B) && (P2.on || NETG.on)) ? downP2('jump') : down('jump')) g.y = Math.max(110, g.y - up);
  g.vx = dx * 6; g.vy = 0;
  g.facing = dx;
  g.blinkInvuln = invuln;
  g.dodgeInvuln = invuln;
  for (let i = 0; i <= 6; i++) {
    particles.push({
      x: ox + (g.x - ox) * i / 6, y: oy + (g.y - oy) * i / 6 - g.h / 2,
      vx: 0, vy: 0, t: 0, life: 26, color: color, size: 9 - i
    });
    if(i===6 && g.key==='gojo')particles[particles.length-1].gojoBlink=g===B?'B':'A';
  }
  floater(g.x, g.y - g.h - 10, name, color, 14);
  sfx[sound]();
}
// 即时近战判定（同时结算宿傩与魔虚罗）
function applyBasicKnockback(target, dir) {
  target.vx += dir * (target === mahoraga ? 4 : 5);
}
function instantStrike(range, dmg, type, opts) {
  opts = opts || {};
  const g = gojo;
  const gy = g.y - g.h / 2;
  let hit = false;
  if (sukuna.hp > 0 && !tbossGhost(sukuna)) {
    if (Math.abs(sukuna.x - g.x) < range && Math.abs((sukuna.y - sukuna.h / 2) - gy) < (opts.tall || 85)) {
      skillDamage(dmg, type, opts);
      if (opts.basicKnockback) applyBasicKnockback(sukuna, g.facing);
      if (opts.knock) { sukuna.vx += g.facing * opts.knock; sukuna.vy = -6; }
      hit = true;
    }
  }
  const beast=agitoTarget();
  if(beast&&Math.abs(beast.x-g.x)<range+12&&Math.abs(beast.y-beast.h/2-gy)<(opts.tall||95)&&skillAgito(dmg,type,opts)>0){
    if(opts.basicKnockback)applyBasicKnockback(beast,g.facing);
    hit=true;
  }
  if (mahoraga && mahoraga.alive) {
    if (Math.abs(mahoraga.x - g.x) < range + 12 && Math.abs((mahoraga.y - mahoraga.h / 2) - gy) < (opts.tall || 95)) {
      const dealt = skillDamageMaho(dmg, type, opts);
      if (opts.basicKnockback && dealt > 0) applyBasicKnockback(mahoraga, g.facing);
      hit = true;
    }
  }
  return hit;
}
let lastRctMsg = -999;   // 反转术式中断提示的节流标记
// 甚尔：束缚 —— 宿傩完全无法移动、无法攻击（连已起手的攻击也被打断）
function bindSukuna(frames, label) {
  const s = sukuna;
  if (!s || s.hp <= 0) return;
  if (tbossGhost(s)) return;                 // 隐身的暴君：束缚根本挂不上去
  s.bind = Math.max(s.bind, frames);
  s.vx = 0;
  s.attacking = 0;      // 打断已起手的「捌」
  s.telegraph = 0;      // 打断预警
  s.aiTimer = Math.max(s.aiTimer, frames);
  if (label) {
    floater(s.x, s.y - s.h - 44, label, '#e8e8e8', 16);
    for (let i = 0; i < 14; i++) {
      const a = (Math.PI * 2 * i) / 14;
      particles.push({
        x: s.x + Math.cos(a) * 30, y: s.y - s.h / 2 + Math.sin(a) * 34,
        vx: -Math.cos(a) * 2, vy: -Math.sin(a) * 2, t: 0, life: 26, color: '#e8e8e8', size: 4
      });
    }
  }
}
// 甚尔：咒具全装 —— 强制打断宿傩的「反转术式」
function breakRCT() {
  const s = sukuna;
  if (!s || s.hp <= 0) return;
  s.rctBlock = Math.max(s.rctBlock, 300);   // 5 秒内一切回复停止
  // 同一发咒具倾泻的多段命中只提示一次
  if (frame - lastRctMsg > 40) {
    lastRctMsg = frame;
    if (s.healPool > 0) {
      s.healPool = 0;
      announce('反转术式 · 强制中断', '特级咒具贯穿了修复中的肉体 —— 治疗被彻底撕裂！', '#8aff8a', 190);
      floater(s.x, s.y - s.h - 26, '反转术式中断', '#8aff8a', 17);
    } else {
      floater(s.x, s.y - s.h - 26, '反转术式封印 5s', '#8aff8a', 15);
    }
  } else if (s.healPool > 0) {
    s.healPool = 0;
  }
  for (let i = 0; i < 16; i++) {
    particles.push({
      x: s.x + rand(-24, 24), y: s.y - rand(0, s.h),
      vx: rand(-3, 3), vy: rand(-4, -1), t: 0, life: 30, color: '#8aff8a', size: 4
    });
  }
}
// 领域对撞的统一表现
// 注意：只有五条悟的「无量空处」能把宿傩「定住」（freeze）；
// 其他角色对撞只能击碎结界（伏魔御厨子崩解）+ 封绝其术式 + 短暂力竭
function clashDomain(msg, opts) {
  opts = opts || {};
  sukuna.domainActive = 0;
  sukuna.jutsuSealed = Math.max(sukuna.jutsuSealed, opts.seal || 240);
  sukuna.stun = Math.max(sukuna.stun, opts.recoil === undefined ? 90 : opts.recoil);
  if (opts.freeze) {sukuna.domainStun = opts.freeze;if(agitoTarget())agitoTarget().domainStun=opts.freeze;}
  const fxCol = opts.voidFx ? '#9fd8ff' : curChar().color;
  domains.push({ type: 'clash', t: 0, dur: 200, voidFx: !!opts.voidFx });
  // 注：能走到这里的只有真正的「领域」（见 DOMAIN_CLASH 表）——
  // 鹿紫云的幻兽琥珀是术式，不参与领域对抗，也不会再调用到这里。
  announce(opts.title || '领域对撞！', msg, fxCol, 220);
  burst(sukuna.x, sukuna.y - 40, 50, fxCol, 8, 70);
  sfx.clash();
  shatterShrineDomain();   // 任何角色的领域压过「伏魔御厨子」时，让宿傩的领域特效也崩碎（含天逆鉾）
}
