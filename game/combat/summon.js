// ---------- 魔虚罗降临：影之茧 → 打飞出屏 → 换人 ----------
function startMahoSummon(g) {
  if (!g || g.mahoSummoned || mahoCine) return;
  if(g===A&&g.key==='megumi'&&(mode==='story'||trainLive())&&B&&B.abyss&&B.hp>0&&state==='play'){
    mahoCine={intercept:true,owner:g,t:0,phase:B.phase,dir:B.x>=g.x?1:-1,x:g.x,sx:B.x};
    g.ryoHeld=SUMMON_STOP.end;g.charging=0;g.chargeSkill=null;g.vx=g.vy=0;
    slowmo=1;Abyss.stopChant();sfx.mahoSummon();return;
  }
  g.mahoSummoned = true;
  bgmHushForMaho();                   // 惠倒下：先停掉本局原曲，演出期间静默
  g.mahoCocoon = 0;                   // 旧「影之茧」流程停用，演出改由 mahoCine 接管
  g.mahoWarp = 0;
  g.charging = 0; g.chargeSkill = null;
  g.vx = 0; g.vy = 0;
  g.blinkInvuln = Math.max(g.blinkInvuln || 0, 200);
  const foe = _sukunaStore, mh = mahoraga;
  mahoCine = {
    t: 0,
    owner: g,
    mx: W / 2,                                                     // 茧 / 真身固定出现在画面正中（不看惠的位置）
    skx: (foe && foe.hp > 0) ? clamp(foe.x, 40, W - 40) : 760,     // 背景里定格不动的宿傩
    mhx: (mh && mh.alive) ? clamp(mh.x, 40, W - 40) : 620,         // 背景里定格不动的敌方魔虚罗
    showMh: !!(mh && mh.alive),
    snd0: false, snd1: false, snd2: false,
  };
  slowmo = 1;                          // 演出按实时走，不吃慢放
  doFlash('#05060c', .65);             // 从实机画面切进演出的一瞬间压黑
  sfx.mahoSummon();
}
function updateMahoCine() {
  const c = mahoCine;
  if (!c) return;
  c.t++;
  if(c.intercept){
    if(c.t===SUMMON_STOP.blink)sfx.blink();
    if(c.t===SUMMON_STOP.catchAt)sfx.melee();
    if(c.t===SUMMON_STOP.slash)sfx.spaceFire();
    if(c.t>=SUMMON_STOP.end){
      mahoCine=null;c.owner.ryoHeld=0;c.owner.hp=0;c.owner.summonCut=true;
      if(trainLive())trainRestartRound();else onGojoDeath(false);
    }
    return;
  }
  if (shake > 0) shake *= 0.9;
  if (flashAlpha > 0) flashAlpha -= 0.03;
  if (!c.snd0 && c.t >= 172) { c.snd0 = true; bgmPlayMaho(); }            // 画面开始旋转：切魔虚罗专用曲
  if (!c.snd1 && c.t >= 362) { c.snd1 = true; sfx.mahoChain(); }          // 锁链逐节崩断
  if (!c.snd2 && c.t >= 452) { c.snd2 = true; doShake(18); doFlash('#e8e2f8', .55); sfx.mahoReveal(); }  // 真身显现
  if (c.t >= MAHO_INTRO_FRAMES) finishMahoCine();
}
function finishMahoCine() {
  const c = mahoCine;
  mahoCine = null;
  if (!c || !c.owner) return;
  const old = c.owner;
  old.mahoCocoon = 0; old.mahoWarp = 0;
  old.mahoWarpX = c.mx;                                   // megumiGrowMaho 沿用这个落点
  old.blinkInvuln = Math.max(old.blinkInvuln || 0, 30);
  doFlash('#e8e2f8', .8);                                 // 遮住「演出画面 → 实机画面」的硬切
  megumiGrowMaho(old);                                    // 换人：满血魔虚罗原地登场
  // 敌人楞一秒：演出结束的那一刻双方本来就贴在脸上，不缓一帧玩家刚接手就要挨打
  const foes = [];
  if (brawl()) {
    if (A && A !== old && A.hp > 0) foes.push(A);
    if (B && B !== old && B.hp > 0) foes.push(B);
  } else {
    if (sukuna && sukuna.hp > 0) foes.push(sukuna);
    if (mahoraga && mahoraga.alive && mahoraga !== old) foes.push(mahoraga);
  }
  for (const f of foes) {
    f.stun = Math.max(f.stun || 0, 60);
    f.attacking = 0; f.telegraph = 0;                     // 正在起手的攻击也一并掐掉
  }
  // 登场即压胜：像领域对抗赢了一样，清空全场弹道并把对面的结界顶碎
  mahoArrivalBurst(gojo);
  // 只有魔虚罗当对手时，宿傩会认出他 —— 接下来他会多出一发「灶·开」
  if (!brawl() && sukuna && sukuna.hp > 0 && gojo && gojo.key === 'mahoraga') {
    later(70, function () {
      if (state !== 'play' || !sukuna || sukuna.hp <= 0 || !gojo || gojo.key !== 'mahoraga') return;
      announce('两面宿傩', '「……有趣，又是你啊。那我也该认真起来了。」', '#ff8a5a', 240);
      doFlash('#ff6a2a', .25);
    });
    // 魔虚罗登场即逼出宿傩的原身：一阶段直接转入受肉。
    // 已经在二阶段就什么都不做 —— 场上的敌方魔虚罗由 startTransform / 主循环的
    // 「phase 2 必清魔虚罗」两道闸门收掉，这里不重复实现。
    later(150, function () {
      if (state !== 'play' || !sukuna || sukuna.hp <= 0 || !gojo || gojo.key !== 'mahoraga') return;
      if (sukuna.phase === 1 && !sukuna.transforming) startTransform();
    });
  }
}
// 魔虚罗登场时的「领域压胜」清算：清全场弹道 + 顶碎对面结界 + 冲击环演出
function mahoArrivalBurst(ng) {
  if (!ng) return;
  // ① 弹道：飞行物全清，对手还挂在场上的斩击 / 落雷也一并抹掉
  projectiles.length = 0;
  for (let i = slashes.length - 1; i >= 0; i--) {
    const t = slashes[i] && slashes[i].type;
    if (t === 'shrineSlash' || t === 'ryoCut' || t === 'enemyMelee' || t === 'mahoPunch') slashes.splice(i, 1);
  }
  // ② 结界：故事模式顶碎「伏魔御厨子」，乱斗顶碎对面的那一座
  if (!brawl()) {
    shatterShrineDomain();
    if (sukuna) sukuna.jutsuSealed = Math.max(sukuna.jutsuSealed || 0, 120);
  } else {
    for (const d of domains) {
      const own = (d.cast && d.cast.caster) || d.owner;
      if (own && own !== ng) {
        d.collapsing = true;
        if (d.collapseT === undefined) d.collapseT = 0;
      }
    }
  }
  // ③ 演出：压胜冲击环 + 玻璃碎屑 + 震屏
  fxRings.push({ x: ng.x, y: GROUND - 20, t: 0, dur: 34, r0: 16, r1: 520, color: '#c9c2d8', w: 8 });
  fxRings.push({ x: ng.x, y: GROUND - 20, t: 0, dur: 24, r0: 10, r1: 340, color: '#ffffff', w: 4 });
  fxRings.push({ x: ng.x, y: GROUND - 10, t: 0, dur: 46, r0: 30, r1: 620, color: 'rgba(160,150,190,.55)', w: 3 });
  for (const d of domains) {
    if (d.collapsing) burst(d.x || W / 2, GROUND - 90, 26, '#e6c8ff', 7, 56);
  }
  burst(ng.x, GROUND - 60, 40, '#efecf6', 8, 66);
  doShake(18);
  sfx.mahoArrive();
}
// 魔虚罗降临：惠沉入影子 —— 仍用游戏里的惠本体，只是整体下移、被地面裁掉
// 位置一律用他自己的站位，不往画面中间挪：他死在哪就在哪没入影子
function megumiGrowMaho(old) {
  if (!old) return;
  const ng = makePlayer('mahoraga');
  ng.x = clamp(old.mahoWarpX || old.x, 40, W - 40);   // 沿用原位置
  ng.y = GROUND;
  ng.facing = old.facing || 1;
  ng.hp = ng.maxHp;                                   // 满血登场
  ng.mahoSummoned = true;
  gojo = ng;                                          // 换人（gojo 的 setter 写 _gojoStore）
  // 伏黑惠立起过的领域归新身体所有；式神随旧身体一并散去
  const cast = brawl() ? { caster: ng, target: foeOfF(ng) } : null;
  for (const d of domains) {
    if (d.type === 'megumi' && d.owner === old) { d.owner = ng; d.cast = cast; }
  }
  mgUnits = mgUnits.filter(u => u.owner !== old);
  doFlash('#c9c2d8', .6); doShake(22); slowmo = 0.3;
  burst(ng.x, ng.y - 60, 64, '#c9c2d8', 10, 80);
  fxRings.push({ x: ng.x, y: ng.y - ng.h / 2, t: 0, dur: 34, r0: 12, r1: 220, color: '#e3dcee', w: 6 });
  fxRings.push({ x: ng.x, y: ng.y - ng.h / 2, t: 0, dur: 24, r0: 6, r1: 140, color: '#ffffff', w: 4 });
  announce('八握剑异戒神将 · 魔虚罗', '「——轮到我了。」', '#c9c2d8', 230);
  sfx.mahoArrive();
}
function mgTickSummon(f) {
  if (!f) return;
  if (f.mahoCocoon > 0) {
    f.mahoCocoon--;
    f.vx = 0;
    if (f.mahoCocoon % 16 === 0) {
      const a = rand(-Math.PI, Math.PI);
      particles.push({
        x: f.x + Math.cos(a) * 34, y: f.y - f.h / 2 + Math.sin(a) * 42,
        vx: Math.cos(a) * 1.4, vy: Math.sin(a) * 1.4 - 1.2, t: 0, life: rand(18, 32),
        color: rnd() < 0.5 ? '#15151f' : '#5f86c9', size: rand(2, 5),
      });
    }
    if (f.mahoCocoon === 0) {
      // 茧碎：伏黑惠被打飞出屏
      f.mahoWarp = 40;
      f.mahoWarpX = f.x;
      f.mahoWarpDir = f.facing ? -f.facing : 1;
      doFlash('#ffffff', .5); doShake(24); slowmo = 0.3;
      burst(f.x, f.y - f.h / 2, 60, '#ffffff', 10, 80);
      fxRings.push({ x: f.x, y: f.y - f.h / 2, t: 0, dur: 26, r0: 10, r1: 180, color: '#ffffff', w: 6 });
      sfx.shatter();
    }
    return;
  }
  if (f.mahoWarp > 0) {
    f.mahoWarp--;
    if (f.mahoWarp === 0) megumiGrowMaho(f);
  }
}

// ---------- 嵌合暗翳庭 · 领域效果 ----------
function megumiDomainTickAll() {
  for (const d of domains) {
    if (d.type !== 'megumi' || d.collapsing) continue;
    const owner = d.owner || A;
    const foes = mgFoesOf(owner);
    for (const e of foes) {
      // 移速 ×0.5：每帧续期 3 帧（physics 每帧只读一次）
      e.mgSlowT = Math.max(e.mgSlowT || 0, 3);
      // 攻速 -50%：每两帧给 AI 计时器补 1 帧（攻击间隔 ×2）
      if (d.t % 2 === 0 && typeof e.aiTimer === 'number') e.aiTimer += 1;
      if (e === mahoraga && d.t % 2 === 0 && typeof e.atkTimer === 'number') e.atkTimer += 1;
    }
    if (owner && owner.hp > 0 && d.t % 12 === 0) {
      particles.push({
        x: owner.x + rand(-70, 70), y: GROUND - rand(0, 22),
        vx: rand(-1, 1), vy: -rand(0.4, 1.6), t: 0, life: rand(16, 30),
        color: rnd() < 0.5 ? '#0a0d18' : '#5f86c9', size: rand(1.6, 3.6),
      });
    }
  }
}
function megumiTickAll() {
  if (state !== 'play') return;
  // 降临演出（乱斗只给 A 侧；B 侧 megumi 只保留技能）
  mgTickSummon(brawl() ? A : gojo);
  megumiDomainTickAll();
  // 式神逐只推进（每只都带着自己的阵营上下文）
  for (let i = mgUnits.length - 1; i >= 0; i--) {
    const u = mgUnits[i];
    if (!u) { mgUnits.splice(i, 1); continue; }
    const run = function () {
      if (u.kind === 'dog') mgTickDog(u, i);
      else if (u.kind === 'nue') mgTickNue(u, i);
      else if (u.kind === 'eleph') mgTickEleph(u, i);
    };
    if (u.cast) withCast(u.cast, run); else run();
  }
}
