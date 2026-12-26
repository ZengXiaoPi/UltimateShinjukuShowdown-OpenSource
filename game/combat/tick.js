// 怀玉篇：只要不在战斗里（篇章根节点 / 轮盘 / 对白 / 战斗卡 / 结局），主游戏世界整场停表。
// 遮罩后面还在跑宿傩 AI、还在出招出声，听起来就像「战斗根本没停」——这一层直接掐掉。
var HY_WORLD_PAUSED = false;
window.setHyWorldPause = function (on) { HY_WORLD_PAUSED = !!on; };
function update() {
  const before=battleFrame;
  updateBattle();
  if (battleFrame===before || !battleEntitiesReady()) return;
  const seed=RNG_S;
  try {
    const sample=(actor,pose)=>{
      animationFrames.set(actor,{frame,battleFrame,pose:Object.freeze({...pose})});
      if (actor.key==='gojo' && characterSkinField(matchCharacterSkin('gojo',actor===B?'B':'A'),'model')==='gojoCat') {
        catBattlePose(actor);
      }
    };
    if (A && A.key) sample(A,rigPose(A));
    if (B && brawl() && B.key) sample(B,rigPose(B));
    else if (B && !brawl() && (!train() || trainLive())) {
      sample(B,rigPoseBoss(B,B.phase===1?'sukuna':'sukunaTrue',bossAttackProgress(B)));
    }
    if (mahoraga && mahoraga.alive) {
      const ap=mahoWorkshopOn()?MAHORAGA_MODEL.bossProgress(mahoraga,frame)
        :(mahoraga.telegraph>0?1-mahoraga.telegraph/24:null);
      sample(mahoraga,rigPoseBoss(mahoraga,'mahoraga',ap));
    }
    if (train() && !trainLive()) {
      DUMMY.pose=RIG.blend(DUMMY.pose||RIG.blank(),RIG.idleOf('megumi',frame*.016),.24);
    }
    for (const h of mahitoHumans) {
      const target=h.fall ? RIG.idleOf('custom',frame*.02)
        : (h.speed||0)>.05 ? RIG.walkOf('custom',h.walkT) : RIG.idleOf('custom',frame*.012);
      h._rig=RIG.blend(h._rig||RIG.blank(),target,.2);
    }
    for (const k of mahitoCharas) {
      if (!k._def) k._def=Object.assign({},RIG.CHARS.custom,{skin:k.color,skinDark:mhTint(k.color,.72)});
      k._rig=RIG.blend(k._rig||RIG.blank(),RIG.walkOf(k._def,k.walkT),.2);
    }
    for (const k of mahitoKikons) {
      if (k && k.alive) k._rig=RIG.blend(k._rig||RIG.blank(),RIG.walkOf('kikon',k.walkT),.3);
    }
    if (HY_DUEL.on) tickDuelCamera();
    fxStream(tickBattleEffects);
    if (window.BGS && BGS.night) BGS.night.tick();
  } finally { RNG_S=seed; }
}
function updateBattle() {
  if(B && B.interruptPlayerDomain){B.interruptPlayerDomain=false;interruptIncarnationDomains(A,B);}
  // 插叙不占战斗帧：倒计时、硬直、延迟队列、随机数和录像均留在命中帧。
  if(duelFilm){
    if(state==='play'&&duelFilm.owner===A&&duelFilm.boss===B&&!TRAIN_RESTART_PENDING){tickDuelFilm();return;}
    duelFilm=null;
  }
  if (HY_WORLD_PAUSED && !HY_DUEL.on) {
    if (shake > 0) shake *= 0.88;
    if (flashAlpha > 0) flashAlpha -= 0.03;
    if (slowmo < 1) slowmo = Math.min(1, slowmo + 0.05);
    return;
  }
  // 回放喂事件必须排在「帧号自增 / 播种」之前：实况的输入是在帧与帧之间到达的，
  // 那一刻 frame 还是 N-1、随机流还是上一帧的残留尾巴。差一步，出手瞬间的帧号判断
  // 与随机量就会错位 —— 表现就是「放一半提示偏差」。
  if (replayOn) {
    replayTick();
    if (!replayOn) return;
    if (duelFilm){tickDuelFilm();return;} // 与实况帧间按键触发的第一帧相同，战斗时钟不走。
  }
  if (cheatTick) cheatTick();   // 作弊面板的帧时钟（NO CD 靠它，见 cheatTick 的注释）
  // 训练场阵亡重开：推迟到帧首再重置整局（原因见 trainRestartRound 的注释）。
  // 放在这里 = 上一帧的遍历全部跑完，谁的手里都不再攥着旧数组。
  if (TRAIN_RESTART_PENDING) {
    const defeated = TRAIN_RESTART_PENDING==='defeated';
    const mutual = TRAIN_RESTART_PENDING==='draw';
    TRAIN_RESTART_PENDING = false;
    // 这一帧之间玩家可能已经退出训练场：那就别把「新一局」硬塞回别的模式
    if (mode === 'train') {
      resetGame();                 // 角色 / 特效 / 统计全部归位，mode 仍是 train
      state = 'play';
      if(mutual)announce('训练场 · 同归于尽','这一场重新开始','#ffcf8f',100);
      else if(!TRAIN.drill) announce(defeated?'训练场 · 击败宿傩':'训练场 · 阵亡', '这一场重新开始', defeated?'#8affc0':'#ff7a7a', 100);
      return;                      // 新一局从下一帧正式开始
    }
  }
  frame++;
  uraumeResetThawedActions();
  battleFrame++;
  rngReseed(battleFrame);      // 回放地基：本帧的随机序列从这一刻起与渲染次数 / 帧间事件彻底无关
  // 联机：这一帧双方的动作在这里落账（必须在重播种之后 —— 技能消耗的随机数要来自本帧的流）
  if (NETG.on) netApplyFrame();
  // 虎杖领域 · 音游判定：自己的时钟与两侧的定身在这里推进。
  // 放在 netApplyFrame 之后 —— 联机时「这一拍按没按」已经由帧首的输入位图定好了，
  // 与单机（帧与帧之间收到按键）是同一条口径，两端算出来的判定逐帧一致。
  yrTick();
  // 怀玉篇「牵引苍」：没有吸力，球自己追着敌人打（伤害与持续由球自己算）

  // 实况在帧间已处理这一帧的输入，在同一个位置比较回放血量。
  if (replayOn && !replayCheckHp()) return;
  if (REC.on) {
    REC.f = battleFrame;       // 事件桶基准：此刻到达的输入按「下一帧生效」入册
    if (battleFrame % 300 === 0) REC.hp.push(battleFrame, Math.round(gojo.hp), sukuna ? Math.round(sukuna.hp) : -1);
  }
  const g = gojo, s = sukuna;

  // ---- 时间暂停 · 赌场落成演出 ----
  // 墙壁 / 地板 / 招牌依次落下的这 1.9 秒里，整个世界定格：
  // 只有演出自己的时钟在走，冷却、增益、无敌帧、AI、弹幕、领域计时全部不动。
  if (slotIntro) {
    updateSlotIntro();
    if (shake > 0) shake *= 0.88;
    if (flashAlpha > 0) flashAlpha -= 0.03;
    if (slowmo < 1) slowmo = Math.min(1, slowmo + 0.05);
    return;
  }
  // ---- 魔虚罗降临 · 逆吊神降（方案 C）：整场定格，只走演出自己的时钟 ----
  if (mahoCine) {
    updateMahoCine();
    return;
  }
  // 怀玉篇剧情对战：已经定胜负、等剧情页接回来的这零点几秒里世界定格
  // （否则玩家和 AI 还在打，镜头已经切回新宿，看起来像「打赢了还在后台继续打」）
  if (HY_DUEL.on && (HY_DUEL.over || HY_DUEL.rogueFreeze)) {
    if (shake > 0) shake *= 0.88;
    if (flashAlpha > 0) flashAlpha -= 0.03;
    if (slowmo < 1) slowmo = Math.min(1, slowmo + 0.05);
    return;
  }
  // ---- 领域展开 · 时间停止（只停世界，不停自己）----
  // 领域铺开的这 1.4 秒里：宿傩 / 魔虚罗 / 弹幕 / 世界计时全部定格，
  // 但玩家自己已经放出去的技能会继续演完、打出去也照常结算伤害。
  const domOpening = domainOpeningNow();
  const frozen = timeFrozen();
  const frozenW = frozen || domOpening;   // 世界是否停表（领域展开期间也停）
  // 定格接触先于双方的蓄力结算，同一帧碰到炮手时先打断蓄力。
  if (!frozenW) naoyaFreezeRunsTick();

  // 乱斗模式：局流程 + 局时推进（停表规则见规格书 §7）
  if (brawl()) brawlFrameTick();
  // 涩谷肉鸽：每帧钩子（护盾/流血/雷柱/探索期右侧闸门交互）
  if (brawl() && HY_DUEL.on && HY_DUEL.rogue && window.ShibuyaRogue && window.ShibuyaRogue.onBattleTick) {
    window.ShibuyaRogue.onBattleTick();
  }
  // 夏油杰线：AI 队友（五条悟）—— 走位 / 跳跃 / 苍 / 牵引苍 / 70% 离场。
  // 只要还在怀玉剧情对战里就每帧跑：离场之后 ALLY 被清空，但它还欠着几句头顶台词，
  // 那几句要靠同一个 tick 说完（内部自己判空）
  if (brawl() && HY_DUEL.on) allyTick();
  // 怀玉首战的「没察觉到偷袭」持续失血：开局少了 30% 之后，在场上每秒再掉 1 点
  // （只认剧情给下来的 hurt = 轮盘判定 hit 没躲开，第二场 / 训练场不会触发）
  if (brawl() && HY_DUEL.on && HY_DUEL.hurt && !HY_DUEL.train &&
      BRAWL.phase === 'fight' && A && A.hp > 1) {
    HY_DUEL.hurtT = (HY_DUEL.hurtT || 0) + 1;
    if (HY_DUEL.hurtT >= 60) {
      HY_DUEL.hurtT -= 60;
      A.hp = Math.max(1, A.hp - 1);
    }
  }
  // 训练场：木桩每帧复位（不移动 / 不还手 / 不掉血）
  if (train()) trainTick();

  // 平台下坠：站在浮板上按 S / ↓ / 摇杆向下 → 直接穿过板面落地
  // 注意：↓ 在双人里是 2P 的瞬移键，不能再当成 1P 的「下坠」
  if (brawl() && state === 'play' && g.hp > 0 && !brawlPlayerLocked()
      && !brawlPlayerLocked()
      && (NETG.on ? !!NETG.inA.down : (keys['s'] || (!p2On() && keys['arrowdown']) || joyDownAxis > 0))) {
    tryPlatDrop(g);
  }
  // 输入（移动；跳跃/位移/技能在 keydown 中处理）
  const cdef = curChar();
  let sp = cdef.speed*(g.chosoSurge>0?1.3:1);
  if (g.chosoBeam) { sp = 0; g.vx = 0; }
  if (g.key === 'kashimo' && g.amber > 0) sp *= 1.5;   // 幻兽琥珀：移速 ×1.5
  if (g.collapse > 0) sp *= 0.6;                       // 肉体崩溃
  if (g.mgShadow > 0) sp *= 1.8;                       // 伏黑惠「潜影」：化成影子后滑行极快
  // 宿傩「解」：蓄力期间照常走位（其他角色的蓄力仍然站定）
  const chargeWalk = g.key === 'ryomen' && g.chargeSkill === 'q' && g.charging > 0;
  if (state === 'play' && !(g.abyssShock>0) && !uraumeFallFrozen(g) && (g.charging <= 0 || chargeWalk) && g.hp > 0 && !slotActive() && !courtLocked()
      && !clashActive() && !domainOpeningNow()
      && !(g.ryoHeld > 0)                         // 被「捌」擒住：抬在半空，动不了
      && !(g.mahoCocoon > 0 || g.mahoWarp > 0 || mahoCine)    // 魔虚罗降临演出：影之茧 / 被打飞出屏期间不能操作
      && !beamOf(g, 'amber') && !beamOf(g, 'purity') && !beamOf(g, 'geto')   // 光束释放期间：炮手站定（故事 / 乱斗一致）
      && !(g.key === 'mahoraga' && (g.swing > 0 || g.mLock > 0 || g.mFinal > 0))   // 魔虚罗：挥击 / 蓄力期间脚下钉死
      && !(g.key === 'megumi' && mgElephCharging(g))   // 伏黑惠：满象蓄力的 1 秒定身
      && !(brawl() && brawlPlayerLocked())      // 乱斗被控（束缚/定身/麻痹/停滞…）：键盘已由 down() 拦下，这里补上手机摇杆
      && !yrLocked(g)) {                       // 虎杖领域 · 音游判定：收束开始后对手就能走位
    // 被「苍」的引力吸住时，走位不再直接改写速度，只给 PULL_RESIST 比例的推力去对抗引力。
    // 原来每帧一次 g.vx = ±sp 会把引力完全覆盖 —— 特效在吸人，脚下却能随意走开。
    const rk = (g.pullHold > 0) ? PULL_RESIST : 0;
    if (down('left')) { if (rk) g.vx -= sp * rk; else g.vx = -sp; }
    if (down('right')) { if (rk) g.vx += sp * rk; else g.vx = sp; }
    if (touchAxis !== 0) { if (rk) g.vx += touchAxis * sp * rk; else g.vx = touchAxis * sp; } // 手机摇杆
  } else if (g.key === 'mahoraga' && (g.swing > 0 || g.mLock > 0 || g.mFinal > 0) && !(g.ryoHeld > 0) && !courtLocked()) {
    g.vx = 0;   // 魔虚罗挥击 / 蓄力期间脚下钉住：不留滑步，动画播完立刻恢复行动
  } else if (g.key === 'megumi' && mgElephCharging(g) && !(g.ryoHeld > 0) && !courtLocked()) {
    g.vx = 0;   // 满象蓄力：站定聚影，1 秒后恢复行动
  }
  // 说明：定格期间只拦「操作输入」，已经放出去的位移技（瞬移 / 突进等）照常推进，
  // 它们自己的 vx 不会被这里清掉。
  // 攻击方向始终锁定宿傩（宿傩倒下则锁定魔虚罗），与移动方向无关
  const faceTarget = (s.hp > 0) ? s : (mahoraga && mahoraga.alive ? mahoraga : s);
  if (!naoyaFrozen(g)) g.facing = g.naoyaRush ? g.naoyaRush.dir : miwaFacing(g, faceTarget);

  // ================= 以下全部是「玩家自己的计时」：领域展开定格期间照常走 =================
  if (!frozen) {
  if (g.blinkInvuln > 0) g.blinkInvuln--;
  if (g.dodgeInvuln > 0) g.dodgeInvuln--;
  if (g.chainInv > 0) g.chainInv--;
  // 伏黑惠「潜影」：沉在影子里的倒计时 —— 归零自动出影（出影那一刻冷却才开始走）
  if (g.mgShadow > 0) mgShadowTick(g);
  // 魔虚罗「适应之轮」：解析进度逐帧推进（同时只解析一种）
  if (g.key === 'mahoraga') mahoAdaptTick(g);
  // 秤「强运」无敌：3 秒内不受任何伤害，身上持续冒绿色咒力
  if (g.fateInvuln > 0) {
    g.fateInvuln--;
    if (frame % 3 === 0) {
      const a = rnd() * Math.PI * 2;
      particles.push({
        x: g.x + Math.cos(a) * 26, y: g.y - g.h / 2 + Math.sin(a) * 34,
        vx: Math.cos(a) * 0.7, vy: -rand(0.6, 1.8), t: 0, life: rand(16, 28),
        color: rnd() < 0.5 ? '#5aff9a' : '#d6ffe6', size: rand(2, 4)
      });
    }
    if (g.fateInvuln === 0) floater(g.x, g.y - g.h - 26, '无敌结束', '#9ab8ff', 16);
  }
  // 鹿紫云「一生一次」：抵住致命伤时附带的 1 秒无敌 —— 环身电光流转
  if (g.amberWardT > 0) {
    g.amberWardT--;
    if (frame % 2 === 0) {
      const a = rnd() * Math.PI * 2, rr = rand(26, 56);
      particles.push({
        x: g.x + Math.cos(a) * rr * 0.7, y: g.y - g.h / 2 + Math.sin(a) * rr * 0.85,
        vx: Math.cos(a) * 1.1, vy: -rand(0.8, 2.2), t: 0, life: rand(14, 24),
        color: rnd() < 0.5 ? boltCol() : boltCore(), size: rand(2, 5)
      });
    }
    if (g.amberWardT === 0) floater(g.x, g.y - g.h - 26, '无敌结束', '#d0b0ff', 16);
  }
  // 蓄力（F 大招；领域对抗 / 摇奖 / 无量空处停滞期间暂停）
  if (g.charging > 0 && !uraumeFallFrozen(g) && !naoyaFrozen(g) && !brawlVoidLocked(g)) {
    const pauseCh = clashActive() || slotActive();
    if (!pauseCh) g.charging = Math.max(0, g.charging - uraumeSlowRate(g));
    // 两面宿傩「解」：按住蓄力、松手即斩；顺便记下蓄了几帧（决定斩出几道）
    if (g.key === 'ryomen' && g.chargeSkill === 'q' && !pauseCh) {
      g.ryoQT = (g.ryoQT || 0) + 1;
      if (!ryoQHeld()) g.charging = 0;      // 松手 → 立刻放出（下面统一走 fireCharged）
    }
    // 夏油杰的 Q 已改为瞬发召唤，不再蓄力
    // 宿傩「解」边蓄边走：不做减速，位移与平时完全一致
    if (!chargeWalk) g.vx *= 0.6;
    if (frame % 3 === 0) burst(g.x + g.facing * 52, g.y - g.h / 2, 3, cdef.color, 3, 20);
    // 日车「处刑人之剑」：凝聚剑身的全程无敌（蓄力结束、出剑后由冲刺的无敌帧接管）
    if (g.key === 'higuruma' && g.chargeSkill === 'f') {
      g.blinkInvuln = Math.max(g.blinkInvuln, 2);
      if (frame % 4 === 0) {
        const a0 = rnd() * Math.PI * 2;
        particles.push({
          x: g.x + g.facing * 22 + Math.cos(a0) * 30, y: g.y - g.h / 2 + Math.sin(a0) * 26,
          vx: -Math.cos(a0) * 1.2, vy: -Math.sin(a0) * 1.2, t: 0, life: 12,
          color: '#ffe9a8', size: rand(2, 4)
        });
      }
    }
    // 乙骨「纯爱大炮」：蓄力全程无敌（1 秒，紫色咒力向掌心汇聚）
    if (g.key === 'yuta' && g.chargeSkill === 'r') {
      g.blinkInvuln = Math.max(g.blinkInvuln, 2);
      if (frame % 2 === 0) {
        const a0 = rnd() * Math.PI * 2, rr = rand(28, 70);
        particles.push({
          x: g.x + g.facing * 26 + Math.cos(a0) * rr * 0.6, y: g.y - g.h / 2 + Math.sin(a0) * rr * 0.7,
          vx: -Math.cos(a0) * 2.4, vy: -Math.sin(a0) * 2.4, t: 0, life: 14,
          color: rnd() < 0.5 ? '#c07aff' : '#e2c4ff', size: rand(2, 5)
        });
      }
    }
    // 鹿紫云「幻兽琥珀 · 冲击波」：蓄力全程无敌（释放过程由光束自己续上无敌帧）
    if (g.key === 'kashimo' && g.chargeSkill === 'r') {
      g.blinkInvuln = Math.max(g.blinkInvuln, 2);
      if (frame % 2 === 0) {
        const a0 = rnd() * Math.PI * 2, rr = rand(26, 62);
        particles.push({
          x: g.x + g.facing * 26 + Math.cos(a0) * rr * 0.6, y: g.y - g.h / 2 + Math.sin(a0) * rr * 0.7,
          vx: -Math.cos(a0) * 2.4, vy: -Math.sin(a0) * 2.4, t: 0, life: 14,
          color: rnd() < 0.5 ? '#c07aff' : '#e2c4ff', size: rand(2, 5)
        });
      }
    }
    // 夏油杰「极之番 · 漩涡」：1 秒蓄力全程霸体（打不断），黑色咒力向身前汇聚
    if (g.key === 'geto' && g.chargeSkill === 'r') {
      g.blinkInvuln = Math.max(g.blinkInvuln, 2);
      if (frame % 3 === 0) {
        const a0 = rnd() * Math.PI * 2, rr = rand(24, 58);
        particles.push({
          x: g.x + g.facing * 30 + Math.cos(a0) * rr * 0.6, y: g.y - g.h / 2 + Math.sin(a0) * rr * 0.7,
          vx: -Math.cos(a0) * 2.2, vy: -Math.sin(a0) * 2.2, t: 0, life: 14,
          color: rnd() < 0.5 ? '#2a1b3d' : '#b49cff', size: rand(2, 5)
        });
      }
    }
    if (g.key === 'hakari') hakariChargeFx();   // 秤：赌金向身前汇聚
    if (g.charging === 0 && g.hp > 0) {
      // 与 AI 侧同构：蓄力真正放出的这一下也要打上阵营标记。
      // 否则弹体 / 光束没有 cast 字段，只能靠「无标记默认算玩家」这条兜底规则蒙对，
      // 一旦出现反弹、镜像对局之类的机制就会把伤害归到错误的阵营。
      const snapC = brawl() ? brawlFxSnapshot() : null;
      fireCharged();
      if (snapC) brawlStampFx(snapC, { caster: A, target: B });
    }
  }

  // 领域技能：领域持续期间一律不计冷却；领域结束的那一刻才开始从满冷却走
  const domUp = playerDomainActive();
  if (!domUp && playerDomWas && playerDomWho === g) {
    g.cds.r = curChar().skills.r.cd;      // 领域刚结束 —— 冷却从这一刻起算
  }
  playerDomWas = domUp;
  playerDomWho = domUp ? g : null;

  // 冷却（真赝相爱之内：里香供给咒力，乙骨的其他技能按两倍速恢复 —— 等于减半）
  // 停表期间冷却也一并停 —— 冷却必须和弹体寿命走同一个时钟。
  // 以前这里没有 frozenW 守卫：领域展开的那 1.4 秒（84 帧）里弹幕全部定格、
  // 「苍」就停在场上不走，可冷却照走了 84 帧，于是它 240 帧的冷却比 240 帧的寿命早到点，
  // 玩家能在自己那颗苍还没炸掉时再放一颗 —— 场上同时飘两个苍。
  // AI 侧（brawlFoeTick）从一开始就把整块计时包在 !fw 里，这里补齐对称。
  // 乱斗进场倒计时：局时与出招都停着，冷却也必须跟着停 ——
  // 否则 3 秒读秒里 R 的开局充能已经转掉一大截，读秒结束就白送一个优势。
  const cdFrozen = frozenW || (brawl() && BRAWL.phase === 'intro');
  const cdStep = naoyaWardSlowsCooldown(g) ? .75 : (g.key === 'yuta' && g.trueDomain > 0) ? 2 : 1;
  const rogueCd = (HY_DUEL.on && HY_DUEL.rogue && window.ShibuyaRogue && window.ShibuyaRogue.cdStepMul)
    ? window.ShibuyaRogue.cdStepMul : null;
  if (!cdFrozen) {
    for (const k in g.cds) {
      if (g.cds[k] <= 0) continue;
      if (k === 'r' && domUp) continue;     // 领域技能：领域期间冻结
      const rMul = rogueCd ? rogueCd(k) : 1;
      g.cds[k] = Math.max(0, g.cds[k] - cdStep * rMul * uraumeSlowRate(g));
    }
  }
  if (!g.mahoBasicPending || !cdFrozen) stepMahoSwing(g);
  if (g.mLock > 0) g.mLock--;            // 魔虚罗「气压冲击」蓄力定身
  // 魔虚罗「终焉」：3 秒蓄力，期间全程无敌，到点自动释放
  if (g.mFinal > 0) {
    g.mFinal--;
    g.blinkInvuln = Math.max(g.blinkInvuln, 2);
    if (g.mFinal > 0 && g.mFinal % 60 === 0) floater(g.x, g.y - g.h - 74, (g.mFinal / 60) + ' 秒', '#ffe28a', 16);
    if (frame % 6 === 0) {
      const a0 = rnd() * Math.PI * 2, rr = rand(30, 80);
      particles.push({
        x: g.x + Math.cos(a0) * rr, y: g.y - g.h / 2 + Math.sin(a0) * rr * 0.8,
        vx: -Math.cos(a0) * 1.4, vy: -Math.sin(a0) * 1.4, t: 0, life: 14,
        color: rnd() < 0.5 ? '#ffe28a' : '#fff4c8', size: rand(2, 4)
      });
      fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 18, r0: 20, r1: 90, color: '#ffe28a', w: 3 });
    }
    if (g.mFinal === 0) mahoragaFinalRelease(g);
  }

  // ---- 角色状态计时 ----
  if (g.blinkBuff > 0) g.blinkBuff--;
  // 五条悟「无下限」：每 300 帧（5 秒）恢复 1 点
  if (g.key === 'gojo' && !frozen && g.hp > 0) {
    if (g.limitless < g.limitlessMax) {
      if (++g.limitlessT >= 300) { g.limitlessT = 0; g.limitless++; gojoClearBurn(g); }
    } else g.limitlessT = 0;
  }
  if (g.hurtT > 0) g.hurtT--;
  if(g.abyssShock>0 && !frozenW)g.abyssShock--;
  if (g.ryoWardT > 0) {                  // 两面宿傩：致命伤免死后的 1 秒无敌 + 免控
    g.ryoWardT--;
    ryoClearControl(g);                  // 这 1 秒里控制挂上来就被抹掉
  }
  if (g.ryoEHold > 0) g.ryoEHold--;      // 两面宿傩：捌 的擒拿起手
  if (g.ryoHeld > 0) g.ryoHeld--;        // 两面宿傩：被「捌」抬起时的行动封锁
  if (g.field > 0) g.field--;              // 虎杖领域
  if (g.spear > 0) g.spear--;              // 甚尔天逆鉾
  // 乙骨：模仿者（储术） / 真爱（庇护重塑） / 真赝相爱（领域、刀剑、储术加速）
  if (g.key === 'yuta') {
    yutaMimicTick();
    if (!g.shieldReady) {
      if (g.shieldCd > 0) {
        g.shieldCd--;
        if (g.shieldCd === 0 && g.hp > 0) {
          g.shieldReady = true;
          floater(g.x, g.y - g.h - 30, '里香的庇护 · 已补充', '#a8d8ff', 16);
          fxRings.push({ x: g.x, y: g.y - g.h / 2, t: 0, dur: 20, r0: 6, r1: 78, color: '#a8d8ff', w: 4 });
          burst(g.x, g.y - g.h / 2, 18, '#a8d8ff', 5, 40);
          sfx.heal();
        }
      }
    }
    if (g.trueDomain > 0) {
      g.trueDomain--;
      if (!frozen) yutaDomainTick();
      if (g.trueDomain === 0) { yutaClearDomain(); floater(g.x, g.y - g.h - 26, '真赝相爱 · 闭', '#a8d8ff', 15); }
    } else if (yutaSwords.length) {
      yutaClearDomain();
    }
  }
  // 咒言的音浪计时（独立于领域，蓄力结束后一直走）
  if (!frozen) withCast(yutaWave && yutaWave.cast, yutaWaveTick);
  // 乙骨的术式特效：咒言的大字、定身的重力压制线、填充术式的环绕光球、雅各布天梯的天使
  for (let i = yutaWords.length - 1; i >= 0; i--) {
    const wd = yutaWords[i];
    wd.t++;
    if (wd.t > wd.dur) yutaWords.splice(i, 1);
  }
  for (let i = yutaOrbFx.length - 1; i >= 0; i--) {
    const of = yutaOrbFx[i];
    of.t++;
    if (of.t > of.dur) yutaOrbFx.splice(i, 1);
  }
  for (let i = yutaHalo.length - 1; i >= 0; i--) {
    const hl = yutaHalo[i];
    hl.t++;
    if (hl.t > hl.dur) yutaHalo.splice(i, 1);
  }
  for (let i = yutaPress.length - 1; i >= 0; i--) {
    const pr = yutaPress[i];
    pr.t++;
    const e = pr.e;
    const alive = e && ((e === sukuna) ? e.hp > 0 : (e.alive && e.hp > 0));
    // 定身一旦被解除（被别的效果顶掉、或目标倒下），重力线立刻收掉
    const bound = e && ((e === sukuna) ? (e.bind > 0 || e.kotodamaLock > 0)
                     : (e === mahoraga) ? (e.kotodamaLock > 0)
                     : (e.paralyze > 0 || e.stun > 0));
    if (!alive || !bound || pr.t > pr.dur) { yutaPress.splice(i, 1); continue; }
    // 被压住的敌人：身上不断被重力线条压得往下沉
    if (frame % 3 === 0) {
      const hx = e.x + rand(-24, 24);
      particles.push({
        x: hx, y: e.y - e.h - rand(10, 60), vx: rand(-0.3, 0.3), vy: rand(4, 8),
        t: 0, life: rand(8, 16), color: rnd() < 0.5 ? '#0a0a12' : '#1a1a24', size: rand(2, 4)
      });
    }
  }
  if (rikaShow > 0) rikaShow--;
  if (g.key === 'yuta') {
    // 庇护被打破后她淡一档；重塑好了再亮回来
    rikaAnim.phantomAlpha = rikaPhantomOpacity(g);
    rikaAnim.update(1 / 60);                         // 里香动画：与逻辑帧同步
  }
  if (g.bfCd > 0) g.bfCd--;                // 虎杖：黑闪回复的 1 秒内置冷却
  if (g.fieldIntro > 0) g.fieldIntro--;    // 虎杖：领域开幕的渐入
  // 鹿紫云：术式解放「幻兽琥珀」—— 肉体咒力风暴化，30 秒倒计时
  if (g.key === 'kashimo') {
    if (g.amber > 0) {
      g.amber--;
      const healFrame = brawl() ? BRAWL_AMBER_HEAL_FRAME : AMBER_HEAL_FRAME;
      g.amberHealAcc = (g.amberHealAcc || 0) + 1;
      if (g.amberHealAcc >= healFrame) {
        g.amberHealAcc -= healFrame;
        if (g.hp > 0 && g.hp < g.maxHp) {
          g.hp = Math.min(g.maxHp, g.hp + AMBER_HEAL_AMT);
          g.amberHealShow = (g.amberHealShow || 0) + AMBER_HEAL_AMT;
          if (g.amberHealShow >= AMBER_HEAL_AMT * (60 / healFrame)) {   // 每满 1 秒的回复量报一次数
            floater(g.x + rand(-10, 10), g.y - g.h - 34, '+' + g.amberHealShow, '#8affd8', 14);
            g.amberHealShow = 0;
          }
        }
      }
      if (frame % 3 === 0) burst(g.x + rand(-22, 22), g.y - rand(6, 62), 2, boltCol(), 4, 22);
      if (g.amber === 0) {
        // 已经进入第二形态（蓄力中或正在开炮）—— 先放完，再死
        if (beamOf(g, 'amber') || (g.charging > 0 && g.chargeSkill === 'r')) {
          g.amberPendingDeath = true;
          announce('肉体已到极限', '冲击波放完 —— 那就是终点。', '#ff8a8a', 170);
        } else {
          kashiAmberDeath('幻兽琥珀耗尽了 —— 宿傩还站着。');
        }
      }
    } else if (g.collapse > 0) {
      g.collapse--;
      if (frame % 6 === 0) burst(g.x + rand(-16, 16), g.y - rand(0, 50), 2, '#8a6a9a', 3, 20);
    }
    // E「穿雷」残留的电流：持续 3 秒
    // 伤害每 0.25 秒一跳（7.5 点），电荷每整秒一跳 —— 两条节奏各走各的
    for (let i = kashiTrails.length - 1; i >= 0; i--) {
      const tr = kashiTrails[i];
      tr.t++;
      if (tr.t <= tr.dur) {
        if (tr.t % TRAIL_TICK === 0) kashiTrailDamage(tr);
        if (tr.t % 60 === 0) kashiTrailCharge(tr);
        // 泡在电流里的目标：移动速度减半（每帧续期，离开后两三帧内恢复）
        if (!brawl() && sukuna.hp > 0 && !tbossGhost(sukuna) && trailHits(tr, sukuna)) sukuna.slowT = 3;
        if (mahoraga && mahoraga.alive && trailHits(tr, mahoraga)) mahoraga.slowT = 3;
        if(agitoTarget()&&trailHits(tr,agitoTarget()))agitoTarget().slowT=3;
      }
      if (frame % 5 === 0 && rnd() < 0.5) {          // 电流自己冒的电火花
        particles.push({
          x: rand(tr.x0, tr.x1), y: tr.y + rand(-26, 26),
          vx: rand(-1, 1), vy: rand(-1.6, -0.2), t: 0, life: rand(8, 18),
          color: boltCol(), size: rand(2, 5)
        });
      }
      if (tr.t > tr.dur) kashiTrails.splice(i, 1);
    }
  }
  // 第二形态：幻兽琥珀冲击波（放完之前绝不会中断）
  // 乱斗模式下这些「单体演出」也带阵营上下文：故事模式 cast 为 null，行为与改造前一致
  // 双方可以各有一道：先算对波（决定这一帧有没有被截断），再逐道推进
  beamClashTick();
  for (const b of BEAMS.slice()) {
    if (b.done) continue;
    withCast(b.cast, () => (b.kind === 'amber' ? amberBeamTick(b) : b.kind === 'geto' ? getoBeamTick(b) : purityBeamTick(b)));
    if(duelFilm&&duelFilm.id==='yuta')return;
  }
  for (let i = BEAMS.length - 1; i >= 0; i--) {
    if (!BEAMS[i].done) continue;
    // 对波中有一道收束了：撞击点立刻消失，剩下的那一道恢复全长（下一帧就能照到人）
    if (BEAM_CLASH && (BEAM_CLASH.a === BEAMS[i] || BEAM_CLASH.c === BEAMS[i])) BEAM_CLASH = null;
    BEAMS.splice(i, 1);
  }
  // F「回授电击」的释放演出：抽取 → 凝球 → 轰出（命中爆开另见 kashiBlasts）
  for (let i = kashiLinks.length - 1; i >= 0; i--) {
    const L = kashiLinks[i]; L.t++;
    if (L.t > L.dur || !L.e || L.e.hp <= 0) kashiLinks.splice(i, 1);
  }
  for (let i = kashiBlasts.length - 1; i >= 0; i--) {
    const b = kashiBlasts[i]; b.t++;
    if (b.t > b.dur || !b.e || b.e.hp <= 0) kashiBlasts.splice(i, 1);
  }
  // E「穿雷」残影：单独计时，比电流多留一秒
  for (let i = kashiGhosts.length - 1; i >= 0; i--) {
    const gh2 = kashiGhosts[i]; gh2.t++;
    if (gh2.t > gh2.dur) kashiGhosts.splice(i, 1);
  }
  // 秤：小奖的无敌免控 / 坐杀博徒 —— 抽奖与大獎
  if (g.key === 'hakari') {
    hakariWardTick(g);                      // 小奖的 3 秒无敌免控：窗口内挂什么抹什么
    if (g.jackpot > 0) {
      g.jackpot--;
      g.healAcc += JP_HEAL_TOTAL / JP_DUR;  // 无限咒力 · 自动反转术式（总量平摊到整段大奖）
      if (g.healAcc >= 1) {
        const h = Math.floor(g.healAcc); g.healAcc -= h;
        g.hp = Math.min(g.maxHp, g.hp + h);
      }
      if (frame % 10 === 0) burst(g.x + rand(-24, 24), g.y - rand(0, 60), 2, '#5aff9a', 3, 24);
      if (g.jackpot === 0) announce('大奖结束', '4分11秒，结束了 —— 但咒力已经攒够了。', '#5aff9a', 150);
    }
  }
  // 魔虚罗：肉体重构 —— 每秒回复 30 点生命（60 帧结算一次，逐帧累加）
  if (g.key === 'mahoraga' && g.hp > 0 && g.hp < g.maxHp) {
    g.healAcc += 30 / 60;
    if (g.healAcc >= 1) {
      const h = Math.floor(g.healAcc); g.healAcc -= h;
      g.hp = Math.min(g.maxHp, g.hp + h);
    }
    if (frame % 60 === 0) fxRings.push({ x: g.x, y: g.y - g.h * 0.55, t: 0, dur: 22, r0: 8, r1: 58, color: 'rgba(138,255,160,.5)', w: 2 });
  }
  }   // ================= 计时区块结束（时间暂停期间以上全部不执行） =================

  // 秤：坐杀博徒的老虎机（摇奖期间双方无法操作）
  if (slot) withCast(slot.cast, slotTick);
  // 日车：诛伏赐死 —— 法庭开庭（开庭期间双方无法操作）
  if (court) withCast(court.cast, courtTick);
  // 领域对抗（三秒连点压制）—— 对抗自己的读条不受时间暂停影响
  if (clash) withCast(clash.cast, clashTick);
  // 镜头：对抗时压向两个结界的接触面，结束后缓慢拉回
  camZoom += ((clash ? 1.28 : 1) - camZoom) * 0.14;
  if (clash) {
    const hw = W / (2 * camZoom), hh = H / (2 * camZoom);
    camZX = clamp((g.x + (s.hp > 0 ? s.x : g.x)) / 2, hw, W - hw);
    camZY = clamp(GROUND - 120, hh, H - hh);
  }

  // ---- 反转术式 / 各角色回复（虎杖没有常规回复：只能靠「黑闪」的 20%） ----
  // 乱斗模式：鹿紫云「力竭」期间一切回复停止（规格书 C2）
  // 注意：反转术式封印用 !(g.rctBlock > 0) 判断 —— 若字段缺失（undefined），<= 0 会得到 false 而误封全部回复
  if (!frozen && g.hp > 0 && g.hp < g.maxHp && !(brawl() && g.collapse > 0) && !(g.rctBlock > 0)
      && !(HY_DUEL.on && HY_DUEL.rules && HY_DUEL.rules.reverse === false)) {   // 怀玉：高专期反转术式尚未觉醒
    if (g.key === 'gojo' && frame % 30 === 0) g.hp = Math.min(g.maxHp, g.hp + 3);
    // 乙骨「反转术式」：每秒回复 3 点（每 20 帧 +1）
    if (g.key === 'yuta' && frame % 30 === 0) g.hp = Math.min(g.maxHp, g.hp + 1);   // 反转术式 2 血/秒
    // 日车「反转术式」：熟练掌握，每秒稳定回复 5 点生命（每 12 帧 +1，即 5/秒）
    if (g.key === 'higuruma' && frame % 12 === 0) g.hp = Math.min(g.maxHp, g.hp + 1);
    // 两面宿傩「反转术式」：每秒 5 点（每 12 帧 +1）
    if (g.key === 'ryomen' && frame % 30 === 0) g.hp = Math.min(g.maxHp, g.hp + 1);
  }
  // 日车：处刑人之剑解放倒计时 / 剑的显现计时 / 断罪举槌动画
  if (!frozen && g.key === 'higuruma') {
    if (g.execShow > 0 && g.execShow--) {
      if (g.execShow === 0) {                       // 消散收尾：留一点金色残光
        for (let i = 0; i < 14; i++) {
          particles.push({
            x: g.x + g.facing * rand(4, 40), y: g.y - g.h / 2 + rand(-26, 26),
            vx: -g.facing * rand(0.3, 1.6), vy: rand(-1.2, 0.6), t: 0, life: rand(12, 26),
            color: rnd() < 0.5 ? '#ffe9a8' : '#fff6d2', size: rand(2, 4)
          });
        }
      }
    }
    if (g.execSword > 0) {
      g.execSword--;
      if (g.execSword === 0 && g.hp > 0) { floater(g.x, g.y - g.h - 24, '处刑人之剑 · 收鞘', '#ffd76a', 15); announce('处刑人之剑 · 解放结束', '死刑的执行时限已过 —— 法槌归位。', '#ffd76a', 150); }
      // 持剑期间：行动（移动 / 腾空）时拖出金色尾迹
      if (g.dash <= 0 && (Math.abs(g.vx) > 1.4 || !g.onGround) && frame % 2 === 0) {
        particles.push({
          x: g.x - g.facing * rand(4, 18) + rand(-6, 6), y: g.y - rand(10, g.h - 4),
          vx: -g.facing * rand(0.4, 2), vy: rand(-0.6, 0.6), t: 0, life: rand(14, 24),
          color: rnd() < 0.5 ? '#ffe9a8' : '#ffd76a', size: rand(1.5, 3.5)
        });
      }
    }
    if (g.eWind > 0) g.eWind--;
    if (g.qWind > 0) g.qWind--;
  }

  // 冲刺型技能（虎杖「冲拳」/ 秤「突进拳」）：多帧推进 + 全程无敌 + 命中结算
  // （领域对抗 / 摇奖 / 时间暂停期间暂停）
  const dk = dashKit();
  if (!uraumeFallFrozen(g) && dk && g.dash > 0 && !frozen && !slotActive() && !brawlVoidLocked(g)) {
    g.dash--;
    if (g.key === 'todo' && g.dash === 0) todoRecoveryInvuln(g);
    g.x = battleX(g,g.x + g.dashDir * (dk.step || 15));   // 帧数 × step = 冲刺距离
    g.vx = 0;                                        // 用位移推进，不叠加惯性
    g.blinkInvuln = Math.max(g.blinkInvuln, 2);
    if (frame % 2 === 0) {
      particles.push({
        x: g.x - g.dashDir * rand(6, 26), y: g.y - rand(14, 64),
        vx: -g.dashDir * rand(1, 5), vy: rand(-1.2, 1.2), t: 0, life: 16,
        color: rnd() < 0.5 ? dk.hot : dk.warm, size: rand(2, 5)
      });
    }
    const gy2 = g.y - g.h / 2;
    const kmult = dk.mult ? dk.mult(g) : 1;
    const kn = dk.knock || { vx: 26, vy: -13, stun: 46, mahoVx: 16, mahoStun: 30 };
    const beast=agitoTarget();
    if(beast&&beast.dashEnd!==frame+g.dash&&Math.abs(beast.x-g.x)<66&&Math.abs(beast.y-beast.h/2-gy2)<84){
      beast.dashEnd=frame+g.dash;
      const dealt=hitAgito(beast,dk.dmg*kmult*playerDmgMult(),dk.type);
      if(!todoRushContact(g,beast,dealt)){beast.vx=g.dashDir*kn.vx;beast.vy=kn.vy;beast.stun=Math.max(beast.stun,kn.stun);}
      dashImpactFx(beast.x,beast.y-beast.h/2,g.dashDir,dk);
    }
    if (!g.dashHitS && s.hp > 0 && !tbossGhost(s) && Math.abs(s.x - g.x) < 58 && Math.abs((s.y - s.h / 2) - gy2) < 74) {
      // 命中：击飞（打断动作，落地前无法还手）
      g.dashHitS = true;
      if (g.key !== 'todo') g.dash = 0;
      const dealt = skillDamage(dk.dmg, dk.type, { mult: kmult });
      const linked = todoRushContact(g, s, dealt);
      if (!linked) { s.vx = g.dashDir * kn.vx; s.vy = kn.vy; }
      s.attacking = 0; s.telegraph = 0;
      s.aiTimer = Math.max(s.aiTimer, kn.stun);
      if (g.key === 'yuji' || g.key === 'todo')
        s.stun = Math.max(s.stun || 0, g.key === 'todo' ? kn.stun : 30);
      if (dk.slash) slashes.push({ type: dk.slash, x: s.x, y: s.y - s.h / 2, dir: g.dashDir, t: 0, dur: 14 });
      dashImpactFx(s.x, s.y - s.h / 2, g.dashDir, dk);
      if (!linked) floater(s.x, s.y - s.h - 24, '击 飞', '#ffffff', 20);
    }
    if (!g.dashHitM && mahoraga && mahoraga.alive && Math.abs(mahoraga.x - g.x) < 66 && Math.abs((mahoraga.y - mahoraga.h / 2) - gy2) < 84) {
      g.dashHitM = true;
      const dashAdapted = !!mahoraga.adapted[dk.type];   // 先记下：这一发是否已被适应
      const dealt = skillDamageMaho(dk.dmg, dk.type, { mult: kmult, noAdapt: !!dk.noAdapt });
      const linked = todoRushContact(g, mahoraga, dealt);
      // 击退照常；已经适应这个技能的话，撞上去也推它不动
      if (!dashAdapted && !linked) { mahoraga.vx = g.dashDir * kn.mahoVx; mahoraga.stun = kn.mahoStun; }
      if (dk.slash) slashes.push({ type: dk.slash, x: mahoraga.x, y: mahoraga.y - mahoraga.h / 2, dir: g.dashDir, t: 0, dur: 14 });
      dashImpactFx(mahoraga.x, mahoraga.y - mahoraga.h / 2, g.dashDir, dk);
    }
  }

  // 魔虚罗「退魔之刃」：长距离突进斩（26 帧 × 15 = 390px，约为虎杖冲拳的 1.6 倍），途中全程无敌
  if (g.key === 'mahoraga' && g.mDash > 0 && !frozen && !slotActive() && !brawlVoidLocked(g)) {
    g.mDash--;
    g.x = battleX(g,g.x + g.mDashDir * MAHO_DASH.step,true);
    g.vx = 0;
    g.blinkInvuln = Math.max(g.blinkInvuln, 2);
    if (frame % 2 === 0) particles.push({
      x: g.x - g.mDashDir * rand(6, 30), y: g.y - rand(14, 110),
      vx: -g.mDashDir * rand(1, 5), vy: rand(-1.2, 1.2), t: 0,
      life: 16, color: rnd() < 0.5 ? '#e3dcee' : '#ffffff', size: rand(2, 5),
    });
    const gy2 = g.y - g.h / 2;
    if (!g.mDashHits) g.mDashHits = [];
    for (const e of mgFoesOf(g)) {
      if (e === g || e.hp <= 0 || g.mDashHits.indexOf(e) >= 0) continue;
      if (Math.abs(e.x - g.x) > 60 + (e.w || 34) * 0.5) continue;
      if (Math.abs((e.y - e.h / 2) - gy2) > 118) continue;
      g.mDashHits.push(e);
      if (mgDamage(g, e, MAHO_DASH.dmg, MAHO_DASH.type) > 0) {
        e.vx = g.mDashDir * MAHO_DASH.kvx; e.vy = MAHO_DASH.kvy;
        e.attacking = 0; e.telegraph = 0;
        if (e.aiTimer !== undefined) e.aiTimer = Math.max(e.aiTimer, MAHO_DASH.kstun);
        e.stun = Math.max(e.stun || 0, MAHO_DASH.kstun);
        slashes.push({ type: 'punch', x: e.x, y: e.y - e.h * 0.5, dir: g.mDashDir, t: 0, dur: 16, hitDone: { s: 1, m: 1 }, color: '#f0ecff' });
        fxRings.push({ x: e.x, y: e.y - e.h * 0.5, t: 0, dur: 22, r0: 8, r1: 168, color: '#ffffff', w: 6 });
        fxRings.push({ x: e.x, y: e.y - e.h * 0.5, t: 0, dur: 26, r0: 4, r1: 120, color: '#c9c2d8', w: 4 });
        burst(e.x, e.y - e.h * 0.5, 34, '#e3dcee', 9, 56);
        doShake(16); slowmo = 0.3; sfx.melee();
        floater(e.x, e.y - e.h - 24, '击 飞', '#ffffff', 20);
      }
    }
  }

  // 日车「处刑人之剑」：向前冲刺刺击 —— 突进三分之一屏幕，刺击途中全程无敌
  if (!uraumeFallFrozen(g) && g.key === 'higuruma' && g.dash > 0 && !frozen && !slotActive() && !brawlVoidLocked(g)) {
    g.dash--;
    g.x = battleX(g,g.x + g.dashDir * EXEC_DASH_SPD,true);
    g.vx = 0;                                                    // 用位移推进，不叠加惯性
    g.blinkInvuln = Math.max(g.blinkInvuln, 2);                  // 冲刺途中全程无敌
    // 金色冲刺拖尾
    for (let i = 0; i < 2; i++) particles.push({
      x: g.x - g.dashDir * rand(8, 42) + rand(-6, 6), y: g.y - rand(10, g.h - 4),
      vx: -g.dashDir * rand(2, 7), vy: rand(-1.4, 1.4), t: 0, life: rand(14, 28),
      color: rnd() < 0.5 ? '#ffe9a8' : '#ffffff', size: rand(2, 5)
    });
    const gyv = g.y - g.h / 2;
    const beast=agitoTarget();
    if(beast&&Math.abs(beast.x-g.x)<70&&Math.abs(beast.y-beast.h/2-gyv)<88){
      hitAgito(beast,1000,'higu_f');execStabFx(beast.x,beast.y-beast.h/2,g.dashDir);
    }
    // 贯穿前方一切目标：命中即真实伤害（故事 1000 / 乱斗 300，无视适应与防御）——冲刺不因命中而中断
    if (!g.dashHitS && s.hp > 0 && !tbossGhost(s) && Math.abs(s.x - g.x) < 62 && Math.abs((s.y - s.h / 2) - gyv) < 78) {
      g.dashHitS = true;
      const execDmg = brawl() ? BRAWL_EXEC_DMG : 1000;
      damageSukuna(execDmg, 'higu_f', 0, true);
      execStabFx(s.x, s.y - s.h / 2, g.dashDir);
      s.vx = g.dashDir * 18; s.vy = -8;
      s.attacking = 0; s.telegraph = 0;
      s.aiTimer = Math.max(s.aiTimer, 40);
      floater(s.x, s.y - s.h - 30, execDmg + '　真实伤害', '#ffe9a8', 22);
    }
    if (!g.dashHitM && mahoraga && mahoraga.alive && Math.abs(mahoraga.x - g.x) < 70 && Math.abs((mahoraga.y - mahoraga.h / 2) - gyv) < 88) {
      g.dashHitM = true;
      damageMahoraga(1000, 'higu_f', true, false);   // noAdapt：无视适应
      execStabFx(mahoraga.x, mahoraga.y - mahoraga.h / 2, g.dashDir);
      mahoraga.vx = g.dashDir * 14; mahoraga.stun = 40;
    }
  }

  // 乙骨「突刺」：无敌突进 —— 冲刺途中无敌，刺穿路径上的所有敌人
  if (!uraumeFallFrozen(g) && g.key === 'yuta' && g.dash > 0 && g.yutaDashKind === 'q' && !frozen && !slotActive() && !brawlVoidLocked(g)) {
    g.dash--;
    g.x = battleX(g,g.x + g.dashDir * YUTA_Q_STEP,true);
    g.vx = 0;
    g.blinkInvuln = Math.max(g.blinkInvuln, 2);
    const col = '#a8d8ff';
    for (let i = 0; i < 2; i++) particles.push({
      x: g.x - g.dashDir * rand(8, 40) + rand(-6, 6), y: g.y - rand(10, g.h - 4),
      vx: -g.dashDir * rand(2, 7), vy: rand(-1.4, 1.4), t: 0, life: rand(14, 28),
      color: rnd() < 0.5 ? col : '#ffffff', size: rand(2, 5)
    });
    const gyq = g.y - g.h / 2;
    // 命中路径上的所有敌人：每个目标只结算一次，冲刺本身不因此中断
    const beast=agitoTarget();
    if(beast&&!g.dashHitAgi&&Math.abs(beast.x-g.x)<70&&Math.abs(beast.y-beast.h/2-gyq)<88){
      g.dashHitAgi=true;yutaQHit(beast,false);
    }
    if (!g.dashHitS && s.hp > 0 && !tbossGhost(s) && Math.abs(s.x - g.x) < 62 && Math.abs((s.y - s.h / 2) - gyq) < 78) {
      g.dashHitS = true;
      yutaQHit(s, false);
    }
    if (!g.dashHitM && mahoraga && mahoraga.alive && Math.abs(mahoraga.x - g.x) < 70 && Math.abs((mahoraga.y - mahoraga.h / 2) - gyq) < 88) {
      g.dashHitM = true;
      yutaQHit(mahoraga, true);
    }
  }
  // 乙骨「袈裟斩」：踏步挥砍（命中即挂流血）
  if (!uraumeFallFrozen(g) && g.key === 'yuta' && g.dash > 0 && g.yutaDashKind === 'e' && !frozen && !slotActive() && !brawlVoidLocked(g)) {
    g.dash--;
    g.x = battleX(g,g.x + g.dashDir * YUTA_E_STEP,true);
    g.vx = 0;
    g.blinkInvuln = Math.max(g.blinkInvuln, 2);
    const col = '#a8d8ff';
    if (frame % 2 === 0) particles.push({
      x: g.x - g.dashDir * rand(6, 24), y: g.y - rand(12, g.h - 4),
      vx: -g.dashDir * rand(1, 4), vy: rand(-1, 1), t: 0, life: 16,
      color: rnd() < 0.5 ? col : '#ffffff', size: rand(2, 4)
    });
    const gye = g.y - g.h / 2;
    const beast=agitoTarget();
    if(beast&&Math.abs(beast.x-g.x)<70&&Math.abs(beast.y-beast.h/2-gye)<88){
      g.dash=0;yutaEHit(beast,false);
    }
    if (!g.dashHitS && s.hp > 0 && !tbossGhost(s) && Math.abs(s.x - g.x) < 64 && Math.abs((s.y - s.h / 2) - gye) < 78) {
      g.dashHitS = true; g.dash = 0;
      yutaEHit(s, false);
    }
    if (!g.dashHitM && mahoraga && mahoraga.alive && Math.abs(mahoraga.x - g.x) < 70 && Math.abs((mahoraga.y - mahoraga.h / 2) - gye) < 88) {
      g.dashHitM = true; g.dash = 0;
      yutaEHit(mahoraga, true);
    }
  }
  if (g.dash === 0) g.yutaDashKind = null;

  physics(g);
  if (g.onGround) g.jumps = 0;
  // 伏黑惠：在空中靠近盘旋的鵺就抓住它（直到鵺离场才会脱手）
  if (g.key === 'megumi' && !frozenW) mgNueTryGrab(g);
  // 乱斗模式：B 侧不是宿傩，走自己的通用战士 tick（宿傩全部剧情机制整体关闭）
  // 不变量：宿傩一旦受肉成原身（phase 2），十影之法就已解除 —— 场上绝不允许再有魔虚罗。
  // 日车宽见「处刑人之剑」这类一剑跨过 55% 召唤线的打法，会把召唤推迟到变身中途，
  // 那时 startTransform 的崩解早已跑过；这道闸门兜住所有漏网路径。
  if (!brawl() && s && s.phase === 2 && mahoraga && mahoraga.alive) banishMahoraga();
  if (brawl() && s && s.hp > 0) brawlFoeTick();
  if(s && s.abyss && !frozenW && state==='play' && !(trainLive()&&TRAIN.aiHold))Abyss.beastTick(s);
  if (s.hp > 0 && !brawl() && !todoDuelBystander(s)) {
    if (frozenW && !(s.blown > 0)) {
      // 时间暂停（领域对抗 / 赌场落成）：宿傩被结界锁住，动作与所有状态计时一并停摆
      // 但「赫」是纯物理推力 —— 被推的那段照样滑出去，否则时停里命中会推不动
      s.vx *= 0.7;
      s.attacking = 0; s.telegraph = 0;
    } else {
    if (Kamutoke.active(s)) {
      s.vx=s.vy=0;
    } else if (s.blown > 0) {
      // 被「赫」推走：跟着弹道一点点被推半个屏幕（与射程一致），到墙则撞墙砸停
      s.blown--;
      s.vx = s.blownDir * RED_PUSH_SPD;
      s.y = Math.min(s.y, GROUND);   // 贴地滑行
      s.x = clamp(s.x + s.vx, 30, W - 30);
      if (frame % 3 === 0) particles.push({
        x: s.x - s.blownDir * 12, y: GROUND - 2,
        vx: -s.blownDir * rand(0.5, 2), vy: -rand(0.4, 1.8), t: 0, life: 26,
        color: '#c9a08a', size: rand(2, 5)
      });
      const atWall = s.x <= 31 || s.x >= W - 31;
      const atRange = s.blownTargetX !== undefined &&
        ((s.blownDir > 0 && s.x >= s.blownTargetX) || (s.blownDir < 0 && s.x <= s.blownTargetX));
      if (atWall || atRange) {
        s.blown = 0; s.blownTargetX = 0;
        // 余韵从「真正停下」的这一帧重新计满，长距离推飞也不会把控制时间吃掉；
        // 调用 redPinTail 还会把「推得快」省下的帧数补回去（撞墙 110 + 补帧）
        s.redPin = redPinTail(s, atWall);
        if (atWall) {
          // 撞墙砸停（只做表现，不定身）
          burst(s.x, s.y - s.h / 2, 26, '#ff8a6a', 8, 40);
          burst(s.x, s.y - s.h / 2, 10, '#ffffff', 5, 30);
          doShake(12); sfx.red();
          floater(s.x, s.y - s.h - 16, '撞墙！', '#ff8a6a', 18);
        } else {
          // 射程尽头：斥力耗尽，停住
          burst(s.x, s.y - s.h / 2, 14, '#ff8a6a', 5, 30);
          sfx.red();
          floater(s.x, s.y - s.h - 16, '排斥殆尽', '#ff8a6a', 16);
        }
      }
    } else {
      physics(s);
    }
    if(s.abyss)s.abyss.voidFrame=s.domainStun>0?frame:-1;
    if (s.domainStun > 0) { s.domainStun--; s.vx *= 0.5; }
    // 角色技能造成的宿傩状态计时
    if (s.jutsuSealed > 0) s.jutsuSealed--;
    if (s.paralyze > 0) s.paralyze--;
    if (s.bind > 0) s.bind--;
    if (s.redPin > 0) s.redPin--;   // 赫「斥力压制」的余韵计时
    if (s.ripperLock > 0) s.ripperLock--;   // 裂口女「定身」：唯一能让御厨子必中斩停摆的控制
  if (s.kotodamaLock > 0) s.kotodamaLock--;
    if (s.pullHold > 0) s.pullHold--;   // 被「苍」吸住的标记（故事模式：宿傩的走位是叠加速度，引力本来就压得住，这里只做计时收尾）
    // 「被能量炮顶着」的压制：由光束每帧续期，这里只在没被续期时自然消退
    // （放在统一的状态计时里，光束一旦收掉就一定解得掉，不会把人永远锁死）
    if (s.beamLock > 0) s.beamLock--;
    if (s.rctBlock > 0) s.rctBlock--;
    if (s.skillSeal > 0) s.skillSeal--;
    if (s.atkDown > 0) s.atkDown--;
    if (s.dismantleSealed > 0) s.dismantleSealed--;
    // 电荷不随时间衰减 —— 只有「回授电击」激发时才会清空
    if (s.bleed > 0) s.bleed--;
    if (s.daze > 0) s.daze--;
    if (s.transforming) {
      // 受肉变身：锁血回满 → 原身解放
      s.transformT--;
      s.hp = Math.min(s.maxHp, s.hp + (s.maxHp * 0.9) / 210);
      // 真人削减的上限保留；末帧按即将回满的血量判断，避免浮点误差漏斩。
      const cutHp=Math.min(3000,s.maxHp);
      if(s.abyss && s.phase===1 && !s.abyss.used && (s.hp>=cutHp || s.transformT<=0)){
        Abyss.halfCut(s,cutHp);
        if(duelFilm&&duelFilm.id==='gojoCut')return;
      }
      if (frame % 4 === 0) burst(s.x + rand(-26, 26), s.y - rand(0, s.h), 3, '#2a0a0a', 4, 30);
      if (frame % 6 === 0) burst(s.x, s.y - s.h / 2, 3, '#ff5a5a', 5, 25);
      if (s.transformT <= 0) {
        s.transforming = false; s.phase = 2; s.dmgMult = DIFF.dmg * 2; s.hp = s.maxHp;
        banishMahoraga();   // 原身落地：十影之法彻底解除，此刻场上绝不允许还有魔虚罗
        if (!settings.keepScene && window.BGS && BGS.night) BGS.night.setPhase(1);   // 战场同步变成废墟
        doFlash('#ff3a3a', .6); doShake(16);
        announce('原身解放 · 两面宿傩', '四臂两面的鬼神真姿——攻击力翻倍！', '#ff6a5a', 230);
        sfx.clash();
      }
    } else if (Kamutoke.active(s)) {
      Kamutoke.tick(s);
    } else if (s.spaceSlash) {
      spaceSlashTick(); // 蓄力空间斩期间不执行普通 AI
      if(duelFilm&&(duelFilm.id==='gojoCut'||duelFilm.id==='yuki'))return;
    } else if (clashActive()) {
      // 领域对抗中：两个结界互锁，宿傩的 AI / 斩击 / 御厨子必中斩全部顶住停摆
      s.vx *= 0.7;
      s.attacking = 0; s.telegraph = 0;
    } else if (train()) {
      // 训练场：木桩不还手 —— 只跑物理 / 击退 / 状态计时，不跑 AI。
      // 实战训练把这层解开：走的是与剧情完全相同的 AI / 攻击 / 领域三条 tick，
      // 所以出手节奏、预警时长、判定范围都和实战一致（只是打不死玩家）。
      if (TRAIN.live && !TRAIN.aiHold) {
        sukunaAI();
        if(duelFilm&&duelFilm.id==='netCut')return;
        sukunaAttackTick();
        fugaBossTick();        // 灶·开也要走完「瞄准 → 锁定 → 发射」，否则训练场里只会一直瞄准
        if(duelFilm&&duelFilm.id==='jogo')return;
        sukunaDomainTick();
      } else {
        s.attacking = 0; s.telegraph = 0;
        // 暂停攻击 / 木桩模式：已经展开的「伏魔御厨子」不再落斩，但结界本身照常走完
        // （不递减 domainActive 的话，切回木桩时神龛会永远挂在那里）
        if (s.domainActive > 0) s.domainActive--;
      }
    } else {
      sukunaAI();
      if(duelFilm&&duelFilm.id==='netCut')return;
      sukunaAttackTick();
      fugaBossTick();          // 灶·开：红线跟踪 → 锁定 → 全屏火斩与全场地火
      if(duelFilm&&duelFilm.id==='jogo')return;
      sukunaDomainTick();
    }
    }   // ---- 宿傩计时区块结束 ----
    // 宿傩回血（40% 血一次性大回复）—— 反转术式被封印时停止
    const canRecover=!frozenW && !Kamutoke.active(s) && !(s.abyss && (s.spaceLock||s.transforming));
    if (canRecover && s.healPool > 0 && s.rctBlock <= 0 && frame % 20 === 0) {
      s.hp = Math.min(s.maxHp, s.hp + 35); s.healPool -= 35;
      burst(s.x, s.y - s.h / 2, 6, '#8aff8a', 3, 25);
    }
    // 反转术式：持续微量回复 —— 反转术式被封印时停止
    if (canRecover && s.rctBlock <= 0 && s.hp < s.maxHp && frame % 30 === 0) {
      s.hp = Math.min(s.maxHp, s.hp + 2);
      if (frame % 150 === 0) burst(s.x, s.y - s.h / 2, 3, '#8aff8a', 2, 20);
    }
    if (!Kamutoke.active(s) && !s.todoDuelCaught && !todoDuelBystander(s) && !naoyaFrozen(s))
      s.facing = s.attacking > 0 && s.todoLockedAim ? s.todoLockedAim.facing : (gojo.x < s.x ? -1 : 1);
  }
  if (mahoraga && mahoraga.alive && !mahoraga.todoDuelCaught && !todoDuelBystander(mahoraga)) {
    // ── 「适应万物之物」：免疫一切控制 ──────────────────────────
    // 麻痹（鹿紫云回授电击）／硬直（各处技能的 stun）／减速（穿雷电流）／定身（咒言·束缚）
    // 全都压不住它 —— 每帧开头统一清零，任何来源都不用单独判断。
    // 击飞（blown）与击退（vx 冲量）不在此列，照常生效；
    // 但若魔虚罗已经「适应」了那个技能，连它的击退也会被各技能自己的判定挡掉。
    if (mahoraga.paralyze > 0 || mahoraga.stun > 0 || mahoraga.slowT > 0) {
      if (frame - (mahoraga.ccTip || -999) > 40) {     // 提示节流，免得刷屏
        mahoraga.ccTip = frame;
        floater(mahoraga.x, mahoraga.y - mahoraga.h - 34, '操控 · 无效', '#e8e0ff', 15);
      }
    }
    mahoraga.paralyze = 0; mahoraga.stun = 0; mahoraga.slowT = 0;
    if (!naoyaFrozen(mahoraga)) mahoraga.facing = gojo.x < mahoraga.x ? -1 : 1;
    if (mahoraga.kotodamaLock > 0) {
      // 咒言「不准动」：首次压得住它，动不了也打不了
      mahoraga.kotodamaLock--;
      mahoraga.vx = 0;
      mahoraga.attacking = 0; mahoraga.telegraph = 0;
    } else if ((frozenW || cutsceneHold()) && !(mahoraga.blown > 0)) {
      // 时间暂停 / 法庭审判 / 老虎机摇奖：魔虚罗同样被结界牵制，暂不行动
      // （被「赫」推着的这段除外，否则时停里命中会推不动）
      mahoraga.vx *= 0.8;
    } else if (mahoraga.blown > 0) {
      // 被「赫」推走：跟着弹道一点点被推半个屏幕（与射程一致），到墙则撞墙砸停
      mahoraga.blown--;
      mahoraga.vx = mahoraga.blownDir * RED_PUSH_SPD;
      mahoraga.y = Math.min(mahoraga.y, GROUND);   // 贴地滑行
      mahoraga.x = clamp(mahoraga.x + mahoraga.vx, 30, W - 30);
      if (frame % 3 === 0) particles.push({
        x: mahoraga.x - mahoraga.blownDir * 14, y: GROUND - 2,
        vx: -mahoraga.blownDir * rand(0.5, 2), vy: -rand(0.4, 1.8), t: 0, life: 26,
        color: '#b8c9a0', size: rand(2, 5)
      });
      const atWall = mahoraga.x <= 31 || mahoraga.x >= W - 31;
      const atRange = mahoraga.blownTargetX !== undefined &&
        ((mahoraga.blownDir > 0 && mahoraga.x >= mahoraga.blownTargetX) || (mahoraga.blownDir < 0 && mahoraga.x <= mahoraga.blownTargetX));
      if (atWall || atRange) {
        mahoraga.blown = 0; mahoraga.blownTargetX = 0;
        // 与宿傩同口径：撞墙 110 / 射程尽头 60，再把推快省下的帧数补回来
        mahoraga.redPin = redPinTail(mahoraga, atWall);
        if (atWall) {
          mahoraga.stun = Math.max(mahoraga.stun, 110);
          burst(mahoraga.x, mahoraga.y - mahoraga.h / 2, 26, '#ff8a6a', 8, 40);
          burst(mahoraga.x, mahoraga.y - mahoraga.h / 2, 10, '#ffffff', 5, 30);
          doShake(12); sfx.red();
        } else {
          mahoraga.stun = Math.max(mahoraga.stun, 60);
          burst(mahoraga.x, mahoraga.y - mahoraga.h / 2, 14, '#ff8a6a', 5, 30);
          sfx.red();
        }
      }
    } else {
      if(!(trainLive()&&TRAIN.aiHold))mahoragaAI();
      physics(mahoraga);
    }
    // 魔虚罗的反转术式：每秒回复 5 点（12 帧 1 点，藏在血量 bar 上看不出跳动，但秒回量是准的）
    if (!frozenW && mahoraga.hp < mahoraga.maxHp && frame % 12 === 0) {
      mahoraga.hp = Math.min(mahoraga.maxHp, mahoraga.hp + 1);
      if (frame % 150 === 0) burst(mahoraga.x, mahoraga.y - mahoraga.h / 2, 3, '#d8ffd8', 2, 20);
    }
    if (!frozenW && mahoraga.beamLock > 0) mahoraga.beamLock--;
  }

  // 乙骨「袈裟斩」· 流血：每 0.1 秒 2 点，持续 3 秒（宿傩与魔虚罗各自结算）
  if (!frozenW) {
    yutaBleedTick(s);
    if(agitoTarget()&&!todoDuelBystander(agitoTarget()))yutaBleedTick(agitoTarget());
    if (mahoraga && mahoraga.alive && !todoDuelBystander(mahoraga)) yutaBleedTick(mahoraga);
  }

  // 两面宿傩：伏魔御厨子的自动「解」+「开」的火海 / 灼烧 +「捌」的擒拿 +「诅咒之王」的空间斩窗口
  if (!frozenW) { ryomenShrineTickAll(); fugaFireTick(); fugaBeamTick(); ryoGrabTick(); ryoSpaceTickAll(); ryoSpaceWarnTick(); ryoDimTick(); }

  // 漏瑚：灼烧 / 熔岩喷口 / 陨石 / 火海 / 盖棺铁围山
  if (!frozenW) {
    jogoBurnTickAll();
    jogoVentTickAll();
    jogoMeteorTickAll();
    if(duelFilm&&duelFilm.reverse)return;
    jogoFireTickAll();
    if(duelFilm&&duelFilm.reverse)return;
    jogoDomainTickAll();
    naoyaTick();
    todoTick();
    yukiTick();
    chosoTick();
    uraumeTick();
    miwaTick();
  }

  // 真人：人类 / 虚血 / 多魂异性体 / 自闭圆顿裹
  if (!frozenW) mahitoTickAll();

  // 伏黑惠：十种影法术的式神 / 嵌合暗翳庭 / 魔虚罗降临演出
  if (!frozenW) megumiTickAll();
  if (!frozenW) gtTickAll();       // 夏油杰：咒灵玉 / 漩涡 / 裂口女 / 虹龙 / 黑色大炮

  // ---- 弹幕（时间暂停期间：全部悬停） ----
  // 乱斗模式下：同一份弹幕表按阵营分两趟推进（第一趟 = 我方，第二趟 = AI 侧且把 g/s 角色对调）。
  // 故事模式只会跑第一趟，且没有 cast 标记，行为与改造前逐帧一致。
  const tickProjectiles = (g, s, owner) => {
  // 这一趟跑到一半，整局有可能被判死重开：训练场关掉无敌后阵亡 → onGojoDeath()
  // → trainRestartRound() → resetGame()，而 resetGame 是把 projectiles 整个换成新数组
  // （时间到 brawlTimeUp 则是就地 length = 0）。继续按旧下标读就是 undefined，
  // `p.dead` 当场抛 TypeError —— 之前就是这么崩的。
  // 所以先把数组引用钉住：一旦发现它被换掉，这一趟直接作废（场上已经没有原本那些弹体）。
  const list = projectiles;
  for (let i = list.length - 1; i >= 0; i--) {
    if (projectiles !== list) return;     // 中途整局重开：数组已换新
    const p = list[i];
    if (!p) continue;                     // 中途被就地清空：剩下的下标都不存在了
    if (p.owner && p.owner === mahoraga && todoDuelBystander(mahoraga)) continue;
    if (frozenW) continue;
    if (brawl() && (p.cast ? p.cast.caster : A) !== owner) continue;
    if (p.dead) { projectiles.splice(i, 1); continue; }   // 被融合吃掉的弹体
    // 火虫一只一只往外蹦：还在「壳里」的那几只不动、不画、不结算
    if (p.spawnWait > 0) {
      if (p.type === 'uraumeSpike') {
        if (p.owner.hp <= 0) { projectiles.splice(i,1); continue; }
        if (p.spawnWait <= p.stagger) {
          if (--p.spawnWait === 0) sfx.uraumeSpikeLaunch(p.stagger / 2);
          continue;
        }
        const dir = skillDir(p.owner);
        p.x = p.owner.x + dir * 30;
        p.vx = dir * URAUME_SPIKE_SPEED * Math.cos(p.angle);
        p.vy = URAUME_SPIKE_SPEED * Math.sin(p.angle);
        const y = p.owner.y - p.owner.h * .62;
        p.y = y;
      }
      p.spawnWait--;
      if (p.type === 'uraumeSpike' && p.spawnWait === 0) sfx.uraumeSpikeLaunch(p.stagger / 2);
      continue;
    }
    // 真人「拨体」肉块：横向缓慢匀速，纵向受重力上下弹跳
    if (p.type === 'mahitoMass') {
      p.vy += MAHITO.eGrav;
      if (p.landT > 0) p.landT--;
    }
    p.t++; p.x += p.vx; p.y += p.vy;
    if (p.type === 'fugaArrow') {
      for (const other of list) {
        if (other === p || other.dead || other.spawnWait > 0 || other.noDmg) continue;
        const hostile = other.cast ? other.cast.caster === s
          : !brawl() && (other.owner === mahoraga && !!mahoraga || other.type === 'dismantle');
        if (!hostile || (other.x - (p.x - p.vx)) * p.dir < 0) continue;
        if (Math.hypot(other.x - p.x, other.y - p.y) > p.r + (other.r || 8) + Math.abs(p.vx)) continue;
        if (other.type === 'yutaUsorodan' || other.type === 'purpleOrb' || other.type === 'voidPurple') continue;
        burst(other.x, other.y, 8, '#ff9a50', 4, 16);
        other.dead = true;
      }
      if (p.dead) { list.splice(i, 1); continue; }
    }
    const guard = brawl() ? s : (p.type === 'dismantle' ? g : null);
    const shooter = brawl() ? owner : s;
    if (todoSwapActive(guard) && shooter.hp > 0 && !p.noDmg) {
      const dx = shooter.x - (p.x - p.vx), dy = shooter.y - shooter.h / 2 - (p.y - p.vy);
      const radius = p.r || 0;
      if (dx * p.vx + dy * p.vy > 0 && Math.abs(dx - p.vx) <= (shooter.w || 34) / 2 + radius &&
          Math.abs(dy - p.vy) <= shooter.h / 2 + radius) {
        list.splice(i, 1);
        const damage = p.dmg != null ? p.dmg : (SIMPLE_PROJ[p.type] && SIMPLE_PROJ[p.type].dmg != null ? SIMPLE_PROJ[p.type].dmg : 50);
        miwaCut(guard, shooter, Math.min(50, damage), 'todo_q');
        continue;
      }
    }
    if (miwaDomainActive(guard) && !p.noDmg
        && (guard.x - (p.x - p.vx)) * p.vx + (guard.y - guard.h / 2 - (p.y - p.vy)) * p.vy > 0
        && Math.hypot(p.x - guard.x, p.y - (guard.y - guard.h / 2)) <= MIWA_DOMAIN_RADIUS) {
      miwaReflect(guard, brawl() ? owner : s, p);
      projectiles.splice(i, 1);
      continue;
    }
    if (p.type === 'miwaReflect') {
      const target = p.target;
      const hit = target.hp > 0 && Math.abs(target.x - p.x) < (target.w || 34) / 2 + p.r
        && Math.abs(target.y - target.h / 2 - p.y) < target.h / 2 + p.r;
      if (hit) miwaCut(p.cast.caster, target, 30, 'miwa_reflect');
      if (hit || p.t >= p.life || target.hp <= 0) projectiles.splice(i, 1);
      else if (p.t % 2 === 0) burst(p.x, p.y, 2, '#b7f0ff', 2, 12);
      continue;
    }
    // 夏油杰线：五条悟是无敌的 —— 打到他身上的弹体直接消掉（不结算、也不穿透过去打后面的人）。
    // 只吃「敌方」的弹：A 自己放出去的苍不能被队友吃掉，否则玩家就再也打不到暴君了。
    if (HY_DUEL.on && ALLY && ALLY.hp > 0 && !HY_DUEL.allyLeft && owner === B) {
      const ar = 26 + (p.r || 10);
      if (Math.abs(p.x - ALLY.x) < ar && p.y > ALLY.y - ALLY.h - 4 && p.y < ALLY.y + 12) {
        burst(p.x, p.y, 10, '#bfe4ff', 3);
        fxRings.push({ x: p.x, y: p.y, t: 0, dur: 12, r0: 6, r1: 36, color: '#bfe4ff', w: 2 });
        sfx.blueHit();
        projectiles.splice(i, 1);
        continue;
      }
    }
    if (p.type === 'mahitoMass' && p.y >= p.floor) {
      p.y = p.floor;
      // 落到地上依然有弹性：反弹速度衰减到再小，也会重新获得一次向上的起跳，
      // 所以它永远不会「贴地滚」，而是一路弹跳着向前
      p.vy = -Math.max(2.8, Math.abs(p.vy) * MAHITO.eBounce);
      p.landT = 12;                          // 落地压扁的软体形变
      for (let bi = 0; bi < 5; bi++) particles.push({
        x: p.x + rand(-p.r * 0.6, p.r * 0.6), y: GROUND - 2,
        vx: rand(-1.6, 1.6), vy: -rand(0.4, 1.6), t: 0, life: rand(10, 22),
        color: rnd() < 0.5 ? '#8e1420' : '#d0404c', size: rand(1.4, 3)
      });
    }
    if (p.type === 'blue') {
      // 苍：引力球——边缓慢前移边持续吸附敌人，到点爆炸
      // 射程控制：最多前移四分之一屏幕，到界即停住不动（不消失），绝不飞出屏幕
      if (p.endX !== undefined && ((p.vx > 0 && p.x >= p.endX) || (p.vx < 0 && p.x <= p.endX))) {
        p.x = p.endX; p.vx = 0;
      }
      // 牵引苍：没有吸力也不控制敌人 —— 只是一直朝敌人追过去，贴着打
      if (p.boost && B && B.hp > 0 && !tbossGhost(B)) {
        const tx = B.x, ty = B.y - B.h / 2;
        const ddx = tx - p.x, ddy = ty - p.y;
        const dist = Math.hypot(ddx, ddy);
        if (dist > 4) {
          const stp = Math.min(dist, HY_PULL_CHASE);
          p.x = clamp(p.x + (ddx / dist) * stp, 30, duelRight(30));
          p.y = clamp(p.y + (ddy / dist) * stp, 40, GROUND - 20);
          p.endX = p.x;
        }
      }
      const sLocked = s.transforming || s.spaceLock;   // 变身/锁血期间免受牵引
      const tgts = [];
      if (s.hp > 0 && !sLocked && !tbossGhost(s)) tgts.push(s);
      if (mahoraga && mahoraga.alive) tgts.push(mahoraga);
      if(agitoTarget())tgts.push(agitoTarget());
      for (const e of tgts) {
        const dx = e.x - p.x, dy = (e.y - e.h / 2) - p.y;
        const d = Math.hypot(dx, dy);
        // 魔虚罗一旦「适应」了苍，引力就再也拽不动它（伤害照旧按适应规则结算）
        const pullImmune = (e === mahoraga) && mahoraga.adapted && mahoraga.adapted.blue;
        if (d < p.pullR && e.blown <= 0) {
          if (pullImmune) {
            if (frame % 30 === 0) {
              floater(mahoraga.x, mahoraga.y - mahoraga.h - 14, '已适应 · 引力无效', '#ff6a6a', 14);
            }
          } else if (!p.boost) {
            // 距离越近吸力越强：横向拽向球心；靠得足够近时上吸力超过重力，直接把人吊上半空
            // （球会缓慢前移，实际会连人带球一起推着走，故静态吸力略微调小）
            const prox = 1 - d / p.pullR;
            const pull = -Math.sign(dx) * (1.5 * prox + 0.3);
            if (brawl()) {
              // 两侧的物理推进都先于弹体更新。把牵引留给下一帧，在输入和停滞清速之后施加。
              e.bluePullX = (e.bluePullFrame === frame ? e.bluePullX : 0) + pull;
              e.bluePullFrame = frame;
            } else e.vx += pull;
            // 记一帧「被吸住」：这一帧的走位不能直接改写 vx ——
            // 否则按住方向键时每帧的 g.vx = ±sp 会把引力整个抹掉，
            // 表现就是「特效在吸人，脚下却能自由行走」。见 update 的输入块与 brawlApproach。
            e.pullHold = 3;
            if (frame % 5 === 0) burst(e.x, e.y - e.h / 2, 1, '#7ecbff', 2, 12);
          }
        }
        if (p.boost && d < p.r + 30 && e.hp > 0) e.hySlow = 8;   // 牵引苍：球内的敌人 50% 减速（每帧续期）
        if (d < p.r + 30 && frame % 12 === 0) {
          // 被牢牢吸住：持续小额伤害（牵引苍：每秒 10 点，按每 12 帧 3 点结算，含受击硬直损耗）
          if(e.key==='agito')hitAgito(e,p.boost?3:8*GOJO_DMG_MULT,'blue');
          else if (p.boost) {
            if (e === mahoraga) damageMahoraga(3, 'blue');
            else damageSukuna(3, 'blue');
          } else if (e === mahoraga) damageMahoraga(8, 'blue');
          else { damageSukuna(Math.round(8 * GOJO_DMG_MULT), 'blue'); s.vx += (dx === 0 ? 0 : -Math.sign(dx)) * 0.8; }
        }
      }
      // 被吸入的咒力粒子（从四周向球心收束）
      if (frame % 2 === 0) {
        const a = rand(0, Math.PI * 2), rr = p.pullR * rand(0.55, 1);
        particles.push({
          x: p.x + Math.cos(a) * rr, y: p.y + Math.sin(a) * rr,
          vx: -Math.cos(a) * rr * 0.055, vy: -Math.sin(a) * rr * 0.055,
          t: 0, life: 30, color: '#7ecbff', size: rand(2, 4)
        });
      }
      // 「赫」停在射程尽头、又正好落进「苍」的吸力范围 → 被吸进去，合成一发无指向的虚式·茈
      // 怀玉篇的五条悟还不会这一手：苍与赫叠在一起什么都不发生 —— 不融合、不提示、不扣无下限
      if (!p.fused && !hyDuelOn) {
        for (const r of projectiles) {
          if (r.type !== 'redOrb' || !r.stalled) continue;
          // 苍的最远落点与赫的停留点之间天然差约 210px；融合判定半径取 224（吸区同步缩 30%），
          // 站桩放就能合上，往后走位则会拉开、合不出来 —— 距离由走位控制
          if (Math.hypot(r.x - p.x, r.y - p.y) > GOJO_FUSE_R) continue;
          if (gojo.limitless < 3) {              // 无下限不足三点：不触发融合
            if (frame % 20 === 0) floater(p.x, p.y - 40, '无下限不足 · 无法融合', '#c8a8ff', 14);
            continue;
          }
          p.fused = true; r.dead = true;
          gojo.limitless -= 3;                   // 融合消耗 3 点无下限（不再进强制冷却）
          projectiles.push({
            type: 'voidPurple', x: (r.x + p.x) / 2, y: p.y,
            vx: 0, vy: 0, r: 26, t: 0, life: 260, fuse: 54, blastR: 175,
            cast: brawl() ? { caster: owner, target: s } : null
          });
          doFlash('#c07aff', .5); doShake(14); slowmo = 0.5;
          burst(p.x, p.y, 42, '#c07aff', 9, 62);
          fxRings.push({ x: p.x, y: p.y, t: 0, dur: 26, r0: 8, r1: 150, color: '#c07aff', w: 6 });
          announce('虚式 · 茈', '「苍」与「赫」——融合，假想质量生成。', '#c07aff', 200);
          sfx.purple();
          projectiles.splice(i, 1);
          break;
        }
        if (p.fused) continue;
      }
      if (p.t >= p.life) {
        // 爆炸：范围内全体受到伤害
        doShake(12); doFlash('#7ecbff', .3);
        burst(p.x, p.y, 40, '#7ecbff', 8, 60);
        particles[particles.length-1].gojoBurst={x:p.x,y:p.y,radius:p.blastR,side:gojoFxSide(p)};
        burst(p.x, p.y, 20, '#ffffff', 5, 40);
        sfx.blueHit();
        for (const e of tgts) {
          const dx = e.x - p.x, dy = (e.y - e.h / 2) - p.y;
          if (Math.hypot(dx, dy) < p.blastR) {
            if (e === mahoraga) damageMahoraga(Math.round(42 * GOJO_DMG_MULT), 'blue');
            else if(e.key==='agito'){hitAgito(e,42*GOJO_DMG_MULT,'blue');e.vx+=Math.sign(dx)*4;e.vy=-7;}
            else {
              damageSukuna(Math.round(42 * GOJO_DMG_MULT), 'blue');
              s.vx += (dx === 0 ? rand(-1, 1) : Math.sign(dx)) * 4; s.vy = -7;
            }
          }
        }
        projectiles.splice(i, 1); continue;
      }
    }
    if (p.type === 'redOrb') {
      // 赫：红色斥力球，命中后推着敌人沿弹道一点点移到屏幕另一边
      // 射程尽头不立刻消散，先原地停留 1 秒（等「苍」来吸）
      if (!p.stalled && p.endX !== undefined &&
          ((p.vx > 0 && p.x >= p.endX) || (p.vx < 0 && p.x <= p.endX))) {
        p.x = p.endX; p.vx = 0; p.stalled = true; p.hold = 60;
        burst(p.x, p.y, 16, '#ff8a6a', 5, 26);
        fxRings.push({ x: p.x, y: p.y, t: 0, dur: 24, r0: 8, r1: 92, color: '#ff8a6a', w: 3 });
      }
      if (p.stalled) {
        p.hold--;
        if (p.hold <= 0) {
          burst(p.x, p.y, 14, '#ff8a6a', 5, 30);
          projectiles.splice(i, 1); continue;
        }
      }
      if (frame % 2 === 0) particles.push({
        x: p.x + rand(-8, 8), y: p.y + rand(-10, 10),
        vx: -p.vx * 0.12, vy: rand(-0.6, 0.6), t: 0, life: 22, color: '#ff8a6a', size: rand(3, 6)
      });
      const rdir = p.dir || Math.sign(p.vx) || 1;
      const beast=agitoTarget();
      if(beast&&!p.hitAgi&&Math.abs(beast.x-p.x)<p.r+30&&Math.abs(beast.y-beast.h/2-p.y)<p.r+50){
        p.hitAgi=true;hitAgito(beast,55*GOJO_DMG_MULT,'red');blowAway(beast,rdir,p.endX);
      }
      if (s.hp > 0 && !tbossGhost(s) && !p.hitS && !s.transforming && !s.spaceLock && Math.abs(s.x - p.x) < p.r + 26 && Math.abs((s.y - s.h / 2) - p.y) < p.r + 46) {
        p.hitS = 1;
        damageSukuna(Math.round(55 * GOJO_DMG_MULT), 'red', 0, false, projOpts(p));
        if (p.dead) { projectiles.splice(i, 1); continue; }
        blowAway(s, rdir, p.endX);   // 击退终点 = 弹道尽头
        doShake(10); sfx.blueHit();
        floater(s.x, s.y - s.h - 18, '排斥！', '#ff8a6a', 20);
      }
      if (mahoraga && mahoraga.alive && !p.hitM && Math.abs(mahoraga.x - p.x) < p.r + 30 && Math.abs((mahoraga.y - mahoraga.h / 2) - p.y) < p.r + 50) {
        p.hitM = 1;
        const redAdapted = !!mahoraga.adapted.red;     // 先记下：赫是否已被适应
        damageMahoraga(Math.round(55 * GOJO_DMG_MULT), 'red');
        // 击飞照常；适应了「赫」之后，连这半个屏幕的推力也不成立
        if (!redAdapted) blowAway(mahoraga, rdir, p.endX);   // 击退终点 = 弹道尽头
        doShake(10); sfx.blueHit();
      }
    }
    if (p.type === 'mahoAir') {
      // 气压冲击：高速气团——把前方的敌人一路顶到屏幕边缘，气团到边缘才消散
      const adir = p.dir || Math.sign(p.vx) || 1;
      if (frame % 2 === 0) particles.push({
        x: p.x - adir * rand(0, 18), y: p.y + rand(-14, 14),
        vx: -adir * rand(1, 4), vy: rand(-1, 1), t: 0, life: rand(10, 20),
        color: rnd() < 0.5 ? '#e3dcee' : '#8e96a4', size: rand(1.5, 3.5)
      });
      // ① 贯穿：路径上每个敌人各结算一次「强力击飞 + 眩晕 1 秒」，气团本身不消散
      const beast=agitoTarget();
      if(beast&&!p.hitAgi&&Math.abs(beast.x-p.x)<p.r+30&&Math.abs(beast.y-beast.h/2-p.y)<p.r+50){
        p.hitAgi=true;mgDamage(p.owner,beast,MAHO_AIR.dmg,'mahoraga_e');
        beast.vx=adir*MAHO_AIR.kvx;beast.vy=MAHO_AIR.kvy;beast.stun=Math.max(beast.stun,MAHO_AIR.kstun);
      }
      if (s.hp > 0 && !tbossGhost(s) && !p.hitS && Math.abs(s.x - p.x) < p.r + 26 && Math.abs((s.y - s.h / 2) - p.y) < p.r + 46) {
        p.hitS = 1;
        if (mgDamage(p.owner, s, MAHO_AIR.dmg, 'mahoraga_e') > 0) {
          s.vx = adir * MAHO_AIR.kvx; s.vy = MAHO_AIR.kvy;
          s.blown = 0; s.attacking = 0; s.telegraph = 0;
          if (s.aiTimer !== undefined) s.aiTimer = Math.max(s.aiTimer, MAHO_AIR.kstun);
          s.stun = Math.max(s.stun || 0, MAHO_AIR.kstun);
          floater(s.x, s.y - s.h - 20, '气压冲击 · 击飞', '#e3dcee', 18);
          fxRings.push({ x: s.x, y: s.y - s.h * 0.5, t: 0, dur: 20, r0: 8, r1: 130, color: '#e3dcee', w: 4 });
          burst(s.x, s.y - s.h * 0.5, 26, '#e3dcee', 7, 44);
          doShake(12); sfx.blueHit();
        }
      }
      if (mahoraga && mahoraga.alive && !p.hitM && Math.abs(mahoraga.x - p.x) < p.r + 30 && Math.abs((mahoraga.y - mahoraga.h / 2) - p.y) < p.r + 50) {
        p.hitM = 1;
        if (mgDamage(p.owner, mahoraga, MAHO_AIR.dmg, 'mahoraga_e') > 0) {
          mahoraga.vx = adir * MAHO_AIR.kvx; mahoraga.vy = MAHO_AIR.kvy;
          mahoraga.blown = 0; mahoraga.attacking = 0; mahoraga.telegraph = 0;
          mahoraga.aiTimer = Math.max(mahoraga.aiTimer || 0, MAHO_AIR.kstun);
          mahoraga.stun = Math.max(mahoraga.stun || 0, MAHO_AIR.kstun);
          floater(mahoraga.x, mahoraga.y - mahoraga.h - 20, '气压冲击 · 击飞', '#e3dcee', 18);
          fxRings.push({ x: mahoraga.x, y: mahoraga.y - mahoraga.h * 0.5, t: 0, dur: 20, r0: 8, r1: 130, color: '#e3dcee', w: 4 });
          burst(mahoraga.x, mahoraga.y - mahoraga.h * 0.5, 26, '#e3dcee', 7, 44);
          doShake(12); sfx.blueHit();
        }
      }
      // ② 飞到屏幕边缘：气团炸开消散
      if ((adir > 0 && p.x >= p.endX) || (adir < 0 && p.x <= p.endX)) {
        p.x = p.endX;
        burst(p.x, p.y, 28, '#e3dcee', 8, 50);
        fxRings.push({ x: p.x, y: p.y, t: 0, dur: 22, r0: 10, r1: 140, color: '#e3dcee', w: 4 });
        doShake(7);
        projectiles.splice(i, 1); continue;
      }
    }
    if (p.type === 'purpleOrb') {
      // 紫色拖尾
      if (frame % 2 === 0) particles.push({
        x: p.x + rand(-6, 6), y: p.y + rand(-10, 10),
        vx: -p.vx * 0.15, vy: rand(-0.5, 0.5), t: 0, life: 26, color: '#c07aff', size: rand(3, 6)
      });
      // 贯穿：路径上每个目标各吃一次
      if (s.hp > 0 && !tbossGhost(s) && !p.hitS && Math.abs(s.x - p.x) < p.r + 24 && Math.abs((s.y - s.h / 2) - p.y) < p.r + 44) {
        p.hitS = 1; damageSukuna(Math.round(230 * GOJO_DMG_MULT), 'purple', 0, false, projOpts(p));
        if (p.dead) { projectiles.splice(i, 1); continue; }
        s.vx += Math.sign(p.vx) * 20; s.vy = -8;
        doShake(10); sfx.purpleHit();
      }
      const beast=agitoTarget();
      if(beast&&!p.hitAgi&&Math.abs(beast.x-p.x)<p.r+28&&Math.abs(beast.y-beast.h/2-p.y)<p.r+48){
        p.hitAgi=true;hitAgito(beast,230*GOJO_DMG_MULT,'purple');beast.stun=Math.max(beast.stun,40);beast.vx+=Math.sign(p.vx)*20;beast.vy=-8;
      }
      if (mahoraga && mahoraga.alive && !p.hitM && Math.abs(mahoraga.x - p.x) < p.r + 28 && Math.abs((mahoraga.y - mahoraga.h / 2) - p.y) < p.r + 48) {
        p.hitM = 1; damageMahoraga(Math.round(230 * GOJO_DMG_MULT), 'purple'); mahoraga.stun = 40;
        doShake(10); sfx.purpleHit();
      }
    }
    if (p.type === 'voidPurple') {
      // 无指向的「虚式·茈」：不飞，原地蓄爆；引爆前有范围预警
      if (p.t >= p.fuse) {
        doFlash('#c07aff', .55); doShake(18); slowmo = 0.4;
        burst(p.x, p.y, 86, '#c07aff', 12, 92);
        burst(p.x, p.y, 44, '#ffffff', 8, 64);
        fxRings.push({ x: p.x, y: p.y, t: 0, dur: 36, r0: 10, r1: p.blastR * 1.3, color: '#c07aff', w: 9,gojoBurst:gojoFxSide(p),radius:p.blastR,dual:true });
        fxRings.push({ x: p.x, y: p.y, t: 0, dur: 24, r0: 6, r1: p.blastR * 0.8, color: '#ffffff', w: 4 });
        sfx.purpleHit();
        const beast=agitoTarget();
        if(beast&&Math.abs(beast.x-p.x)<p.blastR&&Math.abs(beast.y-beast.h/2-p.y)<p.blastR)hitAgito(beast,300,'voidPurple');
        if (s.hp > 0 && !tbossGhost(s) && Math.abs(s.x - p.x) < p.blastR && Math.abs((s.y - s.h / 2) - p.y) < p.blastR) {
          damageSukuna(300, 'voidPurple', 0, true);
        }
        if (mahoraga && mahoraga.alive &&
            Math.abs(mahoraga.x - p.x) < p.blastR && Math.abs((mahoraga.y - mahoraga.h / 2) - p.y) < p.blastR) {
          damageMahoraga(300, 'purple');
        }
        // 自己也被卷进去，不过只吃 50
        if (gojo.hp > 0 &&
            Math.abs(gojo.x - p.x) < p.blastR + gPadX() && Math.abs((gojo.y - gojo.h / 2) - p.y) < p.blastR + gPadY()) {
          floater(gojo.x, gojo.y - gojo.h - 26, '被卷入 · -50', '#ff9a9a', 16);
          damageGojo(50, 'purple');
        }
        projectiles.splice(i, 1); continue;
      }
      if (frame % 3 === 0) {
        const a0 = rnd() * Math.PI * 2, rr0 = p.blastR * (0.45 + rnd() * 0.65);
        particles.push({
          x: p.x + Math.cos(a0) * rr0, y: p.y + Math.sin(a0) * rr0,
          vx: -Math.cos(a0) * 2.4, vy: -Math.sin(a0) * 2.4,
          t: 0, life: 18, color: rnd() < 0.5 ? '#c07aff' : '#e8ccff', size: rand(2, 4)
        });
      }
      continue;
    }
    // ---- 日车「法槌」：飞满射程（或触到屏幕边缘）即折返，去 / 回各结算一段 ----
    if (p.type === 'gavelFly') {
      const turning = p.phase === 'turn';
      p.spin += turning ? GAVEL_TURN_SPIN : GAVEL_SPIN;
      const vy = p.y;                      // 直线弹道：飞行高度全程恒定
      // 可视化弹道：逐帧记录法槌真实飞过的轨迹点（原地旋转时原地不动，不重复记录）
      if (!p.trail) p.trail = [];
      const lastTr = p.trail[p.trail.length - 1];
      if (!lastTr || lastTr.x !== p.x || lastTr.y !== vy) {
        p.trail.push({ x: p.x, y: vy, back: p.phase === 'back' });
        if (p.trail.length > 20) p.trail.shift();
      }
      // 高速旋转的运动残影
      if (!p.ghosts) p.ghosts = [];
      if (frame % 3 === 0) { p.ghosts.push({ x: p.x, y: vy, rot: p.spin * p.dir, a: 0.45 }); if (p.ghosts.length > 6) p.ghosts.shift(); }
      for (const gh of p.ghosts) gh.a *= 0.84;
      // 破空拖尾火星
      if (frame % 2 === 0) particles.push({
        x: p.x + rand(-7, 7), y: vy + rand(-7, 7),
        vx: -p.vx * 0.16 + rand(-0.6, 0.6), vy: rand(-0.9, 0.9), t: 0, life: 18,
        color: p.phase === 'back' ? '#fff2c8' : '#ffd76a', size: rand(2, 4)
      });
      const beast=agitoTarget(),pad=p.phase==='turn'?2+GAVEL_TURN_PAD:0,tag='agi_'+p.phase;
      if(beast&&!p[tag]&&Math.abs(beast.x-p.x)<p.r+26+pad&&Math.abs(beast.y-beast.h/2-p.y)<p.r+46+pad){
        p[tag]=true;skillAgito(GAVEL_DMG,'higu_q');gavelHitFx(p.x,vy);
      }
      if (p.phase !== 'back') {
        // 去程：第一段伤害 + 1 层罪证（滞空段另算，见下面的 turn 分支）
        if (p.phase === 'out' && s.hp > 0 && !tbossGhost(s) && !p.hitOut && Math.abs(s.x - p.x) < p.r + 22 && Math.abs((s.y - s.h / 2) - p.y) < p.r + 42) {
          p.hitOut = true; skillDamage(GAVEL_DMG, 'higu_q'); addCrime(1, undefined, p.cast && p.cast.caster); gavelHitFx(p.x, vy);
        }
        if (p.phase === 'out' && mahoraga && mahoraga.alive && !p.hitM1 && Math.abs(mahoraga.x - p.x) < p.r + 26 && Math.abs((mahoraga.y - mahoraga.h / 2) - p.y) < p.r + 46) {
          p.hitM1 = true; skillDamageMaho(GAVEL_DMG, 'higu_q', {}); gavelHitFx(p.x, vy);
        }
        if (p.phase === 'out') {
          // 飞满射程（或触到屏幕边缘）→ 刹停，转入原地旋转
          if ((p.dir > 0 && p.x >= p.maxX) || (p.dir < 0 && p.x <= p.maxX)) {
            p.phase = 'turn'; p.turnT = GAVEL_TURN; p.vx = 0;
            burst(p.x, p.y, 18, '#ffd76a', 7, 26);
            fxRings.push({ x: p.x, y: p.y, t: 0, dur: 20, r0: 3, r1: 44, color: '#ffd76a', w: 3 });
          }
        } else {
          // 原地旋转：法槌停在极限处高速自转，甩出一圈回旋火星
          p.turnT--;
          // 滞空段：卷到守在这一带的敌人 —— 第三段伤害 + 1 层罪证
          if (s.hp > 0 && !tbossGhost(s) && !p.hitTurn && Math.abs(s.x - p.x) < p.r + 24 + GAVEL_TURN_PAD && Math.abs((s.y - s.h / 2) - p.y) < p.r + 44 + GAVEL_TURN_PAD) {
            p.hitTurn = true;
            skillDamage(GAVEL_DMG, 'higu_q');
            addCrime(1, undefined, p.cast && p.cast.caster);
            gavelHitFx(p.x, vy);
            fxRings.push({ x: p.x, y: vy, t: 0, dur: 18, r0: 6, r1: 52, color: '#fff2c8', w: 4 });
          }
          if (mahoraga && mahoraga.alive && !p.hitM3 && Math.abs(mahoraga.x - p.x) < p.r + 28 + GAVEL_TURN_PAD && Math.abs((mahoraga.y - mahoraga.h / 2) - p.y) < p.r + 48 + GAVEL_TURN_PAD) {
            p.hitM3 = true;
            skillDamageMaho(GAVEL_DMG, 'higu_q', {});
            gavelHitFx(p.x, vy);
          }
          if (frame % 2 === 0) {
            const ang = rand(0, Math.PI * 2);
            particles.push({
              x: p.x + Math.cos(ang) * 26, y: vy + Math.sin(ang) * 26,
              vx: Math.cos(ang) * rand(0.6, 2.0), vy: Math.sin(ang) * rand(0.6, 2.0),
              t: 0, life: 16, color: frame % 4 === 0 ? '#fff2c8' : '#ffd76a', size: rand(2, 4)
            });
          }
          if (p.turnT <= 0) {
            // 掉头：转为回程
            p.phase = 'back'; p.vx = -p.dir * GAVEL_SPD;
            burst(p.x, p.y, 18, '#fff2c8', 7, 26);
            fxRings.push({ x: p.x, y: p.y, t: 0, dur: 20, r0: 3, r1: 44, color: '#fff2c8', w: 3 });
          }
        }
      } else {
        // 回程：第二段伤害 + 1 层罪证
        if (s.hp > 0 && !tbossGhost(s) && !p.hitBack && Math.abs(s.x - p.x) < p.r + 22 && Math.abs((s.y - s.h / 2) - p.y) < p.r + 42) {
          p.hitBack = true; skillDamage(GAVEL_DMG, 'higu_q'); addCrime(1, undefined, p.cast && p.cast.caster); gavelHitFx(p.x, vy);
        }
        if (mahoraga && mahoraga.alive && !p.hitM2 && Math.abs(mahoraga.x - p.x) < p.r + 26 && Math.abs((mahoraga.y - mahoraga.h / 2) - p.y) < p.r + 46) {
          p.hitM2 = true; skillDamageMaho(GAVEL_DMG, 'higu_q', {}); gavelHitFx(p.x, vy);
        }
        // 回程实时追踪玩家：无论玩家在哪（移动 / 跳跃 / 空中），法槌都拐向玩家当前所在的位置
        const tg = gojo;
        if (tg.hp <= 0) { projectiles.splice(i, 1); continue; }
        const tx = tg.x, ty = tg.y - tg.h / 2;
        const dx = tx - p.x, dy = ty - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        p.vx = dx / dist * GAVEL_BACK_SPD;
        p.vy = dy / dist * GAVEL_BACK_SPD;
        p.dir = p.vx >= 0 ? 1 : -1;      // 旋转方向跟随实际飞行方向
        // 飞回玩家手边（实时的）、被接住，消失
        if (dist < GAVEL_CATCH) {
          burst(tx, ty, 10, '#ffd76a', 4, 18);
          projectiles.splice(i, 1); continue;
        }
      }
      if (p.t > p.life) { projectiles.splice(i, 1); continue; }
      continue;
    }
    // ---- 伏黑甚尔「万里锁」：锁链勾人 ----
    // 单独结算，不走下面的 SIMPLE_PROJ 通用分支 —— 通用分支命中的那一帧就把弹体删掉了，
    // 而锁链得留在目标身上：勾住 → 绷紧 → 收索，0.5 秒里全程看得见。
    if (p.type === 'chain') {
      const owner = g;
      if (p.phase === 'hook') {
        p.hookT++;
        // 钩子已经咬在目标身上：它被打退 / 走位，链钩跟着走，不会脱钩
        if (p.target && p.target.hp > 0) {
          p.x = p.target.x + (p.hookDx || 0);
          p.y = (p.target.y - p.target.h / 2) + (p.hookDy || 0);
        }
        // 勾中之后的 0.5 秒无敌是「一次性给满、自然递减」，不在这里续期 ——
        // 续期会把 0.5 秒变成「链子挂多久就无敌多久」，和说好的不一样。
        if (p.hookT >= p.hookDur) projectiles.splice(i, 1);
        continue;
      }
      // 全程无敌：锁链还在飞的每一帧都把无敌顶住。
      // 用「每帧续期」而不是起手时一次性给满帧 —— 链子提前命中 / 提前出界时，
      // 无敌会跟着一起结束，不会白留一大截。
      if (owner && owner.hp > 0) {
        owner.blinkInvuln = Math.max(owner.blinkInvuln || 0, 2);
        owner.chainInv = Math.max(owner.chainInv || 0, 2);
      }
      // 飞行拖尾：钩头后面甩出细碎金属火花
      if (frame % 2 === 0) particles.push({
        x: p.x - Math.sign(p.vx || 1) * rand(2, 10), y: p.y + rand(-4, 4),
        vx: -p.vx * rand(0.1, 0.3), vy: rand(-1.1, 1.1),
        t: 0, life: rand(8, 16), color: rnd() < 0.5 ? '#e8ecf6' : '#9aa4b8', size: rand(1.2, 2.4),
      });
      const hitFoe = s && s.hp > 0 && !tbossGhost(s) &&
        Math.abs(s.x - p.x) < p.r + 24 && Math.abs((s.y - s.h / 2) - p.y) < p.r + 44;
      const hitMaho = !hitFoe && mahoraga && mahoraga.alive &&
        Math.abs(mahoraga.x - p.x) < p.r + 30 && Math.abs((mahoraga.y - mahoraga.h / 2) - p.y) < p.r + 48;
      const beast=agitoTarget();
      const hitBeast=!hitFoe&&!hitMaho&&beast&&Math.abs(beast.x-p.x)<p.r+30&&Math.abs(beast.y-beast.h/2-p.y)<p.r+48;
      if (hitFoe || hitMaho || hitBeast) {
        const tgt = hitFoe ? s : hitBeast?beast:mahoraga;
        p.phase = 'hook';
        p.hookT = 0;
        p.target = tgt;
        p.hookDx = p.x - tgt.x;
        p.hookDy = p.y - (tgt.y - tgt.h / 2);
        p.vx = 0; p.vy = 0;
        if (hitFoe) skillDamage(SIMPLE_PROJ.chain.dmg, 'toji_q');
        else if(hitBeast)hitAgito(beast,SIMPLE_PROJ.chain.dmg*playerDmgMult(),'toji_q');
        else skillDamageMaho(SIMPLE_PROJ.chain.dmg, 'toji_q', {});
        // 钩头咬进去：金属火花 + 绷紧的冲击环 + 铁链声
        burst(p.x, p.y, 16, '#e8ecf6', 7, 24);
        burst(p.x, p.y, 8, '#ffffff', 4, 14);
        fxRings.push({ x: p.x, y: p.y, t: 0, dur: 14, r0: 6, r1: 46, color: '#dfe6f4', w: 3 });
        sfx.chainTaut();
        doShake(5);
        if ((hitFoe||hitBeast) && owner && owner.hp > 0) {
          // 沿锁链瞬身贴脸：落在目标身前 70px，并锁住 0.5 秒
          owner.facing = tgt.x >= owner.x ? 1 : -1;
          owner.x = clamp(tgt.x - owner.facing * 70, 30, duelRight(30));
          owner.vx = 0;
          owner.blinkInvuln = Math.max(owner.blinkInvuln || 0, TOJI_CHAIN.invAfter);   // 勾中之后再补 0.5 秒
          owner.chainInv = Math.max(owner.chainInv || 0, TOJI_CHAIN.invAfter);
          if(hitBeast){beast.bind=Math.max(beast.bind,30);beast.vx=0;}
          else bindSukuna(30, '万里锁 · 束缚 0.5s');
          floater(owner.x, owner.y - owner.h - 20, '瞬身 · 贴脸', '#e8e8e8', 14);
          // 瞬身落点的一圈残影环，接住「人被链子拽过去」的观感
          fxRings.push({ x: owner.x, y: owner.y - owner.h * 0.55, t: 0, dur: 16, r0: 26, r1: 4, color: '#dfe6f4', w: 2 });
          burst(owner.x, owner.y - owner.h * 0.55, 10, '#cfd6e6', 5, 18);
        }
        continue;
      }
      const cpb = projBounds(40);
      if (p.t > p.life || p.x < cpb[0] || p.x > cpb[1]) { projectiles.splice(i, 1); continue; }
      continue;
    }
    // ---- 各角色线型弹道 ----
    if (SIMPLE_PROJ[p.type]) {
      const spec = SIMPLE_PROJ[p.type];
      // 秤 Q「小钢珠」：飞行时不断甩出银白火星，配合绘制的速度线形成尾迹
      if (p.type === 'pachinko' && frame % 2 === 0) {
        particles.push({
          x: p.x - Math.sign(p.vx) * rand(3, 10), y: p.y + rand(-5, 5),
          vx: -p.vx * rand(0.05, 0.22) + rand(-1.2, 1.2), vy: rand(-1.2, 1.2),
          t: 0, life: rand(8, 16), color: rnd() < 0.5 ? '#dfe8ef' : '#ffffff', size: rand(2, 3)
        });
      }
      // 漏瑚 Q「火烁虫」：一路甩暗红火星，飞的轨迹上像被烫出一条线
      if (p.type === 'jogoBug' && frame % 2 === 0) {
        particles.push({
          x: p.x - Math.sign(p.vx) * rand(2, 9), y: p.y + rand(-5, 5),
          vx: -p.vx * rand(0.05, 0.2) + rand(-0.8, 0.8), vy: rand(-1.4, 0.6),
          t: 0, life: rand(8, 15),
          color: rnd() < 0.45 ? '#ff505c' : '#c9102a', size: rand(1.2, 2.4)
        });
      }
      // 鹿紫云 Q「雷枪」：飞行时不断甩出电火花，配合绘制的电光尾迹
      if (p.type === 'thunderSpear' && frame % 2 === 0) {
        const dir = Math.sign(p.vx) || 1;
        for (let k = 0; k < 2; k++) {
          particles.push({
            x: p.x - dir * rand(0, 62), y: p.y + rand(-10, 10),
            vx: -dir * rand(0.4, 2.2), vy: rand(-1.4, 1.4), t: 0, life: rand(6, 16),
            color: rnd() < 0.5 ? boltCol() : boltCore(), size: rand(2, 4)
          });
        }
      }
      // 虎杖 E「穿血」：飞溅的暗红血沫尾迹
      if (p.type === 'blood') {
        for (let k2 = 0; k2 < 2; k2++) {
          particles.push({
            x: p.x + rand(-5, 5), y: p.y + rand(-7, 7),
            vx: -p.vx * rand(0.06, 0.2) + rand(-1.8, 1.8),
            vy: rand(-2.6, 0.9),
            t: 0, life: rand(14, 30),
            color: rnd() < 0.55 ? '#8a0018' : '#c41030', size: rand(2, 5)
          });
        }
      }
      if (p.homing && s.hp > 0 && !tbossGhost(s)) {
        if (p.type === 'jogoBug') {
          jogoBugSteer(p, s);     // 火虫：软转向、各守一条道（不再一帧对准同一点）
        } else {                  // 鹿紫云：雷枪自动追踪（保持自身速度，雷枪飞得更快）
          const ang = Math.atan2((s.y - s.h / 2) - p.y, s.x - p.x);
          const spd = Math.max(10, Math.sqrt(p.vx * p.vx + p.vy * p.vy));
          p.vx = Math.cos(ang) * spd; p.vy = Math.sin(ang) * spd;
          if (frame % 2 === 0) particles.push({ x: p.x, y: p.y, vx: 0, vy: 0, t: 0, life: 14, color: boltCol(), size: 3 });
        }
      }
      // 两面宿傩「开」：贴着低空掠过时，在地面留下一段持续燃烧的火海
      if (p.type === 'fugaArrow') {
        p.fireAcc = (p.fireAcc || 0) + 1;
        if (p.fireAcc >= 5) {
          p.fireAcc = 0;
          if (p.y > GROUND - 100) {
            fugaFires.push({
              x: p.x, t: 0, dur: RYO.fFireDur, acc: 0,
              victim: s, cast: CAST || null,
            });
          }
        }
      }
      const pdmg = p.dmg || spec.dmg;
      const beast=agitoTarget();
      if(beast&&!p.noDmg&&!p.hitAgi&&Math.abs(beast.x-p.x)<p.r+30&&Math.abs(beast.y-beast.h/2-p.y)<p.r+48){
        p.hitAgi=true;skillAgito(pdmg,spec.type,projOpts(p));
        if(p.type==='thunderSpear')p.homing=false;
        if(p.type==='fugaArrow')igniteBurn(beast,180);
        if(p.type==='jogoBug'){jogoBugBoom(p.x,p.y,beast,owner);jogoAddBurn(beast,1,owner);}
        withCast({caster:g,target:beast},()=>projOnHit(p));
        if(!spec.pierce){projectiles.splice(i,1);continue;}
      }
      // noDmg：真人的「拨体」空放（0 格储备）时只是拾取器 —— 穿过敌人，不结算任何伤害
      if (!p.noDmg && s.hp > 0 && !tbossGhost(s) && !p.hitS && Math.abs(s.x - p.x) < p.r + 24 && Math.abs((s.y - s.h / 2) - p.y) < p.r + 44) {
        p.hitS = 1;
        if (p.type === 'thunderSpear') {
          p.homing = false;                 // 雷枪：命中之后便失去跟踪，笔直飞出去
        }
        const dealt = skillDamage(pdmg, spec.type, projOpts(p));
        if (p.type === 'uraumeSpike' && dealt > 0 && !p.dead) {
          burst(p.x, p.y, 7, URAUME_ICE, 3, 12);
        }
        if (p.dead) { projectiles.splice(i, 1); continue; }
        if (p.type === 'fugaArrow') igniteBurn(s, 180);   // 火焰箭：命中后持续灼烧 3 秒
        if (p.type === 'jogoBug') {                        // 火烁虫：小范围爆炸 + 叠 1 层灼烧
          jogoBugBoom(p.x, p.y, s, owner);
          jogoAddBurn(s, 1, owner);
        }
        projOnHit(p);
        if (!spec.pierce) { projectiles.splice(i, 1); continue; }
      }
      if (!p.noDmg && mahoraga && mahoraga.alive && !p.hitM && Math.abs(mahoraga.x - p.x) < p.r + 30 && Math.abs((mahoraga.y - mahoraga.h / 2) - p.y) < p.r + 48) {
        p.hitM = 1;
        if (p.type === 'thunderSpear') {
          p.homing = false;                 // 同上：一旦贯穿过目标就不再拐弯
        }
        const dealt = skillDamageMaho(pdmg, spec.type, spec.noAdapt ? { noAdapt: true } : {});
        if (p.type === 'uraumeSpike' && dealt > 0) {
          burst(p.x, p.y, 7, URAUME_ICE, 3, 12);
        }
        if (p.type === 'jogoBug') {
          jogoBugBoom(p.x, p.y, mahoraga, owner);
          jogoAddBurn(mahoraga, 1, owner);
        }
        if (!spec.pierce) { projectiles.splice(i, 1); continue; }
      }
      const spb = projBounds(40);
      const spikeOutsideY = p.type === 'uraumeSpike' && (p.y < -40 || p.y > H+40);
      if (p.t > p.life || p.x < spb[0] || p.x > spb[1] || spikeOutsideY) { projectiles.splice(i, 1); continue; }
      continue;
    }
    if (p.type === 'dismantle') {
      // 被「宇守罗弹」扭开的空间挡住：解被偏折掉
      let deflected = false;
      for (const orb of projectiles) {
        if (orb.type !== 'yutaUsorodan' && orb.type !== 'redOrb' && orb.type !== 'purpleOrb') continue;
        const rr = (orb.r || 40) + 20;
        if (Math.abs(orb.x - p.x) < rr && Math.abs(orb.y - p.y) < rr) {
          for (let q2 = 0; q2 < 14; q2++) {
            const a3 = rand(-1.2, 1.2), sp3 = rand(2, 9);
            particles.push({
              x: p.x, y: p.y, vx: Math.cos(a3) * sp3, vy: Math.sin(a3) * sp3,
              t: 0, life: rand(10, 22),
              color: rnd() < 0.5 ? '#d8c8ff' : '#ffffff', size: rand(1.5, 3)
            });
          }
          projectiles.splice(i, 1);
          deflected = true;
          break;
        }
      }
      if (deflected) continue;
      // 多魂异性体：无敌，但会替真人挡下宿傩的「解」（自己的攻击能穿过自己的召唤物）
      if (mahitoKikons.some(k => k && k.alive &&
          !mahitoKikonSameSide(p, k) &&
          Math.abs(p.x - k.x) < 30 && p.y > GROUND - 110 && p.y < GROUND + 10)) {
        for (let q2 = 0; q2 < 12; q2++) {
          const a3 = rand(-1.4, 1.4), sp3 = rand(2, 8);
          particles.push({
            x: p.x, y: p.y, vx: Math.cos(a3) * sp3, vy: Math.sin(a3) * sp3 - 1,
            t: 0, life: rand(10, 22),
            color: rnd() < 0.5 ? '#c9a6ff' : '#301a3a', size: rand(1.5, 3.5)
          });
        }
        fxRings.push({ x: p.x, y: p.y, t: 0, dur: 14, r0: 4, r1: 34, color: '#c9a6ff', w: 2 });
        projectiles.splice(i, 1);
        continue;
      }
      if (Math.abs(p.x - g.x) < 30 + gPadX() && Math.abs(p.y - (g.y - g.h / 2)) < 50 + gPadY()) {
        damageGojo(50 * s.dmgMult * sukunaAtkMul() * (s.daze > 0 ? 0.75 : 1), 'slash', { mahoType: 'ryomen_q', projectile: p });
        projectiles.splice(i, 1); continue;
      }
    }
    const bpb = projBounds(30);
    if (p.t > p.life || p.x < bpb[0] || p.x > bpb[1]) projectiles.splice(i, 1);
  }
  };
  // 乱斗：两趟结算各自带阵营。命中回调里新生成的实体（例如一掷千金炸出的钢珠雨）
  // 也必须立刻打上这一趟的阵营，否则会按「默认敌方 = B」去结算，变成秤金次打自己。
  const snapA = brawlFxSnapshot();
  tickProjectiles(g, s, A);
  if (snapA) brawlStampFx(snapA, { caster: A, target: B });
  if (brawl() && s) {
    const snapB = brawlFxSnapshot();
    withCast({ caster: s, target: g }, () => tickProjectiles(s, g, s));
    if (snapB) brawlStampFx(snapB, { caster: s, target: g });
  }

  // ---- 斩击/光效命中 ----
  const tickSlashes = (g, s, owner) => {
  for (let i = slashes.length - 1; i >= 0; i--) {
    const sl = slashes[i];
    if(!sl)continue;
    if (brawl() && (sl.cast ? sl.cast.caster : A) !== owner) continue;
    if (clashActive()) continue;            // 领域对抗中：已有的斩击一并悬停（不推进、不结算）
    const shrineCutState = naoyaShrineCutState(sl);
    if (shrineCutState === 'remove') slashes.splice(i,1);
    if (shrineCutState !== 'advance') continue;
    sl.t++;
    if (sl.type === 'punch') {
      if (sl.centi && sl.t === 9) burst(sl.gx - sl.dir * GETO_CENTI.back, GROUND - 8, 9, '#c9322a', 3.0, 16);
      const jd = J_DMG[g.key] || 24;
      // 乱斗模式（双方都用这套）：普攻判定比故事模式宽 —— 故事模式维持原手感
      const bwPunch = brawl();
      const pR = sl.r != null ? sl.r : (bwPunch ? BW_ATK_W : 42) * (sl.wide || 1);
      const pY = sl.ry != null ? sl.ry : (bwPunch ? BW_ATK_DY : ATK_DY);
      // 领域必中（真人）：sl.inevitable 时不做距离判定，场上所有单位一起吃这一拳
      const punchHit = (o, rx, ry) => sl.inevitable ||
        (Math.abs(o.x - sl.x) < rx && Math.abs((o.y - o.h / 2) - sl.y) < ry);
      if(s.abyss && s.abyss.beast && !sl.hitDone.beast && sl.t >= (sl.hitAt||0) && punchHit(s.abyss.beast,pR+14,pY+10)){
        const beast=s.abyss.beast;sl.hitDone.beast=1;
        if(Abyss.hurt(s,g.key==='yuji'?36:jd,g.key+'_atk')){
          applyBasicKnockback(beast,sl.dir);if(g.key==='kashimo')addCharge(beast,1);
        }
      }
      // 游云锁定：同一次挥拳可能同时命中多人（宿傩 + 魔虚罗），先收候选、打完之后只锁最近的一个
      let lockCand = null;
      const lockTry = (o) => {
        if (g.key !== 'geto' || !o || o.hp <= 0) return;
        if (!lockCand || gtLockGap(g, o) < gtLockGap(g, lockCand)) lockCand = o;
      };
      if (s.hp > 0 && !tbossGhost(s) && !sl.hitDone.s &&
          sl.t >= (sl.hitAt || 0) && punchHit(s, pR, pY)) {
        sl.hitDone.s = 1;
        if (g.key === 'yuji') {
          // 迳庭拳：一次挥拳两段伤害，每段 18，各自独立判定黑闪
          skillDamage(18, 'yuji_atk');
          skillDamage(18, 'yuji_atk');
        } else skillDamage(jd, g.key + '_atk');
        if (g.key === 'geto') { gtResonanceProc(g); lockTry(s); }   // 百鬼夜行 + 游云锁定
        applyBasicKnockback(s, sl.dir);
        if (sl.inevitable) mahitoDomainMarkHit(s);
      }
      if (mahoraga && mahoraga.alive && !sl.hitDone.m &&
          sl.t >= (sl.hitAt || 0) && punchHit(mahoraga, 48, 60)) {
        sl.hitDone.m = 1;
        let dealt;
        if (g.key === 'yuji') {
          dealt = skillDamageMaho(18, 'yuji_atk', {}) + skillDamageMaho(18, 'yuji_atk', {});
        } else dealt = skillDamageMaho(jd, g.key + '_atk', {});
        if (dealt > 0) applyBasicKnockback(mahoraga, sl.dir);
        if (g.key === 'geto') { gtResonanceProc(g); lockTry(mahoraga); }   // 百鬼夜行 + 游云锁定
        if (sl.inevitable) mahitoDomainMarkHit(mahoraga);
      }
      if (lockCand) gtLockOn(g, lockCand);   // 同时命中多人 → 只锁最近的那个
    }
    // 御厨子·解 的裁剪线（visual = 只在画面上残留，伤害已在斩开瞬间结算）
    if (sl.type === 'yujiLine' && !sl.visual) {
      const x0 = Math.min(sl.x, sl.x2), x1 = Math.max(sl.x, sl.x2);
      const beast=agitoTarget();
      if(beast&&!sl.hitDone.beast&&beast.x>x0&&beast.x<x1&&Math.abs(beast.y-beast.h/2-sl.y)<80){
        sl.hitDone.beast=1;skillAgito(60,'yuji_f2');
      }
      if (s.hp > 0 && !tbossGhost(s) && !sl.hitDone.s && s.x > x0 && s.x < x1 && Math.abs((s.y - s.h / 2) - sl.y) < 70) {
        sl.hitDone.s = 1; skillDamage(60, 'yuji_f2');
      }
      if (mahoraga && mahoraga.alive && !sl.hitDone.m && mahoraga.x > x0 && mahoraga.x < x1 && Math.abs((mahoraga.y - mahoraga.h / 2) - sl.y) < 80) {
        sl.hitDone.m = 1; skillDamageMaho(60, 'yuji_f2', {});
      }
    }
    if (sl.type === 'tojiSlash' && sl.t === 5) burst(sl.x, sl.y, 10, '#ffffff', 6, 20);
    // 两面宿傩 · 伏魔御厨子的自动斩击：判定对象是「目标」s（BOSS 那版写死了 g，不能复用）
    if (sl.type === 'ryomenShrine' && sl.t === sl.triggerAt) {
      const beast=agitoTarget();
      if(beast&&Math.abs(beast.x-sl.x)<sl.r&&Math.abs(beast.y-beast.h/2-sl.y)<sl.r+20)skillAgito(RYO.shrineDmg,'ryomen_domain');
      burst(sl.x, sl.y, 14, '#ffe0c0', 6, 22);
      burst(sl.x, sl.y, 8, '#ff7a44', 4, 18);
      sfx.enemySlash();
      if (s && s.hp > 0 && !tbossGhost(s) && !sl.hitDone.s &&
          Math.abs(s.x - sl.x) < sl.r && Math.abs((s.y - s.h / 2) - sl.y) < sl.r + 20) {
        sl.hitDone.s = 1;
        skillDamage(RYO.shrineDmg, 'ryomen_domain');
      }
    }
    if (sl.type === 'shrineSlash' && sl.t === sl.triggerAt) {
      burst(sl.x, sl.y, 14, '#ffe0c0', 6, 22);
      burst(sl.x, sl.y, 8, '#ff7a44', 4, 18);
      sfx.enemySlash();
      if (Math.abs(g.x - sl.x) < sl.r + gPadX() && Math.abs((g.y - g.h / 2) - sl.y) < sl.r + 20 + gPadY()) {
        damageGojo(60 * sukuna.dmgMult * sukunaAtkMul() * (sukuna.daze > 0 ? 0.75 : 1), 'domain'); // 领域必中：无下限无效
      }
    }
    // 两面宿傩「解」：每道黑线在它自己「亮起来」的那一帧才落位、才结算
    // （所以是一道接一道切下去的；而且斩的是「此刻」的敌人，前面几刀把人打飞也不会让后面落空）
    if (sl.type === 'ryoCut' && !sl.hitDone && sl.t >= (sl.delay || 0)) {
      sl.hitDone = 1;
      if (s || (!brawl() && mahoraga && mahoraga.alive)) {
        const anchor = s && s.hp > 0 && !tbossGhost(s) ? s : (!brawl() && mahoraga && mahoraga.alive ? mahoraga : s);
        const cdx = Math.cos(sl.ang), cdy = Math.sin(sl.ang);
        sl.cx = anchor.x + (sl.jx || 0);
        sl.cy = anchor.y - anchor.h / 2 + (sl.jy || 0);
        sl.x0 = sl.cx - cdx * 1400; sl.y0 = sl.cy - cdy * 1400;
        sl.x1 = sl.cx + cdx * 1400; sl.y1 = sl.cy + cdy * 1400;
        const cutDmg = (who) => {          // muteChance：一部分刀不弹数字，防刷屏
          if (sl.muteChance && rnd() < sl.muteChance) {
            mutedDamage(() => withCast(sl.cast, who));
          } else withCast(sl.cast, who);
        };
        if (s && s.hp > 0 && !tbossGhost(s)) {
          const perp = Math.abs((s.x - sl.cx) * cdy - (s.y - s.h / 2 - sl.cy) * cdx);
          if (perp <= (sl.hitR || 42) + Math.abs(cdy) * (s.w || 34) / 2 + Math.abs(cdx) * s.h / 2)
            cutDmg(() => skillDamage(sl.dmg, sl.dmgType || 'ryomen_q'));
        }
        const beast=agitoTarget();
        if(beast){
          const dist=Math.abs((beast.x-sl.cx)*cdy-(beast.y-beast.h/2-sl.cy)*cdx);
          if(dist<=(sl.hitR||42)+Math.abs(cdy)*beast.w/2+Math.abs(cdx)*beast.h/2)cutDmg(()=>skillAgito(sl.dmg,sl.dmgType||'ryomen_q'));
        }
        // 魔虚罗也在场：同一条斩线扫到它同样结算（之前只算宿傩，是对魔虚罗漏伤的 BUG）
        // noAdapt：领域每秒 9 刀，要是让它「适应」，斩一刀就又变成完全无效了 —— 宿傩的斩击不给它适应的机会
        if (mahoraga && mahoraga.alive && mahoraga.hp > 0 && !brawl()) {
          const pm = Math.abs((mahoraga.x - sl.cx) * cdy - ((mahoraga.y - mahoraga.h / 2) - sl.cy) * cdx);
          if (pm <= (sl.hitR || 42) + Math.abs(cdy) * (mahoraga.w || 34) / 2 + Math.abs(cdx) * mahoraga.h / 2) cutDmg(() => skillDamageMaho(sl.dmg, sl.dmgType || 'ryomen_q', { noAdapt: true }));
        }
      }
    }
    if(slashes[i]!==sl){i=Math.min(i,slashes.length);continue;}
    if (sl.t > sl.dur + (sl.delay || 0)) slashes.splice(i, 1);
  }
  };
  const snapSA = brawlFxSnapshot();
  tickSlashes(g, s, A);
  if (snapSA) brawlStampFx(snapSA, { caster: A, target: B });
  if (brawl() && s) {
    const snapSB = brawlFxSnapshot();
    withCast({ caster: s, target: g }, () => tickSlashes(s, g, s));
    if (snapSB) brawlStampFx(snapSB, { caster: s, target: g });
  }

  // ---- 延迟效果队列（时间暂停期间：队列一并停表） ----
  for (let i = frozenW ? -1 : pending.length - 1; i >= 0; i--) {
    const pe = pending[i];
    pe.t--;
    if (pe.t <= 0) {
      const fn = pe.fn;
      const pc = pe.cast || null;
      pending.splice(i, 1);
      if (state === 'play') {
        // 乱斗模式：还原这段延迟效果所属阵营，并把期间新生成的实体一并打上标记
        const snap = brawlFxSnapshot();
        withCast(pc, fn);
        if (snap) brawlStampFx(snap, pc || { caster: A, target: B });
      }
    }
  }

  // 通用冲击环 / 黑闪放射爆发
  for (let i = fxRings.length - 1; i >= 0; i--) {
    fxRings[i].t++;
    if (fxRings[i].t > fxRings[i].dur) fxRings.splice(i, 1);
  }
  if (bfBurst) { bfBurst.t++; if (bfBurst.t > bfBurst.dur) bfBurst = null; }
  for (let i = pillars.length - 1; i >= 0; i--) {
    pillars[i].t++;
    if (pillars[i].t > pillars[i].dur) pillars.splice(i, 1);
  }

  // 粒子/浮字/公告
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.t++;
    if (brawl()) CAST = p.cast || null;      // 乱斗：钢珠等带伤害的粒子按所属阵营结算
    if (p.grounded) {                       // 已落地的钢珠：贴地滚动、慢慢停住
      p.y = GROUND - 4; p.vy = 0;
      p.x += p.vx; p.vx *= 0.92;
    } else {
      p.x += p.vx; p.y += p.vy; p.vy += (p.g === undefined ? 0.08 : p.g);
    }
    if (p.bounce && !p.grounded && p.y > GROUND - 4 && p.vy > 0) {
      p.y = GROUND - 4; p.vy = -p.vy * 0.36; p.vx *= 0.88;   // 钢珠落地弹跳
      if (p.vy > -1.5) {
        p.vy = 0; p.grounded = true;
        p.t = 0; p.life = 180;                               // 落地后在地面停留 3 秒
      }
    }
    // 钢珠命中：砸到身上、或敌人踩到地上的钢珠 —— 碰到后钢珠本身消失
    // （每颗只结算一次；对魔虚罗的适应是「钢珠」独立的类型，不影响筹码）
    const beast=agitoTarget();
    if(p.dmg&&beast&&!p.hitAgi&&Math.abs(beast.x-p.x)<24+p.size&&Math.abs(beast.y-beast.h/2-p.y)<42+p.size){
      p.hitAgi=p.dead=true;if(skillAgito(p.dmg,'hakari_ball')>0)hakariAddLuck();ballPoof(p.x,p.y,'#5aff9a');
    }
    if (p.dmg && sukuna && sukuna.hp > 0 && !tbossGhost(sukuna) && !p.hitS &&
        Math.abs(sukuna.x - p.x) < 24 + p.size && Math.abs((sukuna.y - sukuna.h / 2) - p.y) < 42 + p.size) {
      p.hitS = true;
      skillDamage(p.dmg, 'hakari_ball');
      ballPoof(p.x, p.y, '#5aff9a');
      p.dead = true;
    }
    if (p.dmg && mahoraga && mahoraga.alive && !p.hitM &&
        Math.abs(mahoraga.x - p.x) < 24 + p.size && Math.abs((mahoraga.y - mahoraga.h / 2) - p.y) < 42 + p.size) {
      p.hitM = true;
      if (!mahoraga.adapted['hakari_ball']) {          // 已适应的钢珠不再造成伤害、也不再累积赌运
        skillDamageMaho(p.dmg, 'hakari_ball');
        hakariAddLuck();
        floater(p.x, p.y - 14, '赌运 +1%', '#ffe27a', 12);
        ballPoof(p.x, p.y, '#5aff9a');
      } else {
        floater(p.x, p.y - 14, '已适应 · 无效', '#ff6a6a', 13);
        ballPoof(p.x, p.y, '#9aa4ac');
      }
      p.dead = true;                                   // 无论是否适应，都会被踩掉
    }
  }
  // Preserve order and include particles spawned by hit callbacks above.
  let alive = 0;
  for (const p of particles) {
    if (p.dead || p.t > p.life) {
      if (p.burstOnly && burstPool.length < 1024) burstPool.push(p);
    } else particles[alive++] = p;
  }
  particles.length = alive;

  if (brawl()) CAST = null;
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i]; f.t++;
    // hold：人物头顶台词，先原地停留 hold 帧，再淡出（普通伤害飘字没这个字段，照旧上飘 50 帧）
    if (f.hold) {
      // 贴着说话人的头顶跟走：他会走位、会起跳，字留在原地就读成别人的台词了
      if (f.ref) { f.x = f.ref.x; f.y = f.ref.y - f.ref.h - 48; }
    } else {
      f.y += f.vy;
    }
    const life = f.hold ? f.hold + (f.fade || 40) : 50;
    if (f.t > life) floaters.splice(i, 1);
  }
  for (let i = announcements.length - 1; i >= 0; i--) {
    const a = announcements[i]; a.t++;
    if (a.t > a.dur) announcements.splice(i, 1);
  }
  for (let i = domains.length - 1; i >= 0; i--) {
    const d = domains[i];
    if (brawl()) CAST = d.cast || null;      // 乱斗：领域结算按所属阵营
    // 领域对抗中（含压碎后的余震帧）与时间暂停期间：领域生命周期整体冻结，d.t 不再推进，
    // 与同样被冻结的 sukuna.domainActive 保持同步 —— 否则御厨子背景会比它的必中斩更早到期。
    // （崩坏的碎裂进度 collapseT 仍照常推进，胜利时的碎裂动画不受影响。）
    if (!frozen) {
      d.t++;
      if (d.type === 'void' && d.voidTarget && !d.clashSettled && !d.collapsing && d.t === YUTA_DOM_IN) {
        announce('无量空处 · 反制', '按 R 展开领域 · 反应时间 0.5 秒', '#9fd8ff', DOMAIN_GRACE);
      }
    }
    // 伏魔御厨子崩坏中：推进碎裂进度，播完即移除（不再走正常到期）
    if (d.collapsing) {
      d.collapseT = (d.collapseT || 0) + 1;
      if (d.collapseT > SHRINE_COLLAPSE_DUR) { domains.splice(i, 1); continue; }
    }
    // 无量空处：黑球吞没全屏的那一帧来一次白闪 + 震动
    if (d.type === 'clash' && d.voidFx &&
        d.t === Math.round(VOID_PH_ENGULF * (d.dur || 380))) {
      doFlash('#e8f2ff', .8); doShake(14);
    }
    // 伏魔御厨子：神龛破土而出的那一帧震一下（崩坏中不再触发）
    if (d.type === 'shrine' && !d.clashSettled && !d.collapsing) {
      if (d.t === 1) doShake(9);
      if (d.t === Math.round(SHRINE_PH_RISE * (d.dur || 520))) { doFlash('#ff6a34', .5); doShake(18); }
    }
    // 仙台车站：开幕那一下的收束感（两侧的强制位移由 yrTick 负责，这里只管演出）
    if (d.type === 'yuji' && d.intro && !d.clashSettled && !d.collapsing) {
      if (d.t < d.intro && sukuna && sukuna.hp > 0 && !clashActive() && !slotActive()) {
        sukuna.attacking = 0; sukuna.telegraph = 0;
        sukuna.aiTimer = Math.max(sukuna.aiTimer, 10);
        if (frame % 2 === 0) {                   // 四周向中心收拢的暗色咒力
          const a = rnd() * Math.PI * 2, r = rand(280, 660);
          const px = W / 2 + Math.cos(a) * r, py = (H / 2 - 40) + Math.sin(a) * r * 0.7;
          const ang = Math.atan2((H / 2 - 40) - py, W / 2 - px);
          particles.push({
            x: px, y: py, vx: Math.cos(ang) * rand(4, 9), vy: Math.sin(ang) * rand(4, 9),
            t: 0, life: rand(24, 40), color: rnd() < 0.5 ? '#ff8a8a' : '#3a1018', size: rand(2, 5)
          });
        }
      }
      if (d.t === d.intro) {
        doFlash('#ff8a8a', .5); doShake(15); slowmo = 0.5;
        sfx.domain();
        // 这一下不播报：判定圈正好在屏幕中央，报幕会压在圈上。
        // 开幕的「被拽进来」由闪光 / 震屏 / 判定圈淡入交代，操作说明常驻在圈下方。
      }
    }
    // 无量空处：持续伤害拆成「每 20 点一跳」，总量与旧版一致
    // 旧版是每 60 帧一跳、每跳 60 点，380 帧的领域共 6 跳 = 360 点；
    // 现在每 20 帧跳一次、每跳 20 点（18 跳），总量上限仍是 floor(dur/60)*60。
    // （领域对抗 / 摇奖期间 d.t 冻结，持续伤害随之暂停）
    if (d.type === 'void' && !d.collapsing && !clashActive() && !slotActive() &&
        d.t > 0 && d.t % 20 === 0) {
      const cap = Math.floor((d.dur || 380) / 60) * 60;
      if ((d.voidDealt || 0) < cap) {
        d.voidDealt = (d.voidDealt || 0) + 20;
        voidDomainTick();
        if(!domains.length)break;
      }
    }
    if (d.t > d.dur) {
      if (d.type === 'yuki' && d.owner.hp > 0) setCd('r', d.owner.cdMax.r, d.owner);
      domains.splice(i, 1);
    }
  }
  if (brawl()) CAST = null;

  naoyaWardPurge(A);
  if (brawl()) naoyaWardPurge(B);
  if (shake > 0) shake *= 0.88;
  if (flashAlpha > 0) flashAlpha -= 0.03;
  if (tojiSpearT > 0) tojiSpearT--;
  if (slowmo < 1) slowmo = Math.min(1, slowmo + 0.05);
}
