function resetGame() {
  Q_AUTO.level=0;
  Q_AUTO.reset();
  DUMMY.pose=null;
  Q_RT.eff=null;
  warmModels(brawl() ? [charKey].concat(BRAWL.myTeam||[],BRAWL.foeTeam||[]) : [charKey]);
  stopPurpleVoice();
  syncFilmControls(false);lastPurityFrame=null;capturePurityWorld=false;
  duelFilm=null;
  Abyss.stopChant();
  naoyaCamera = null;
  naokoGlassFx = new WeakMap();naokoSweepFx = new WeakMap();naokoRushFx = new WeakSet();naokoRushFinish = new WeakMap();
  // 局内帧号归零（随机播种 / 录制 / 回放都按它对齐）。
  // ★ 联机对局中途换人时**不能归零**：锁步靠「帧号 → 输入」对齐，
  //   一旦回到 0，两边都得从第 1 帧重新凑输入；而谁先到换人点、谁后到并不总在同一帧，
  //   先到的一方清空缓冲会把后到一方要的包抹掉 ⇒ 画面双双定格（实测 1P 停在 roundEnd、
  //   2P 停在 intro，frame 一个 181 一个 0）。帧号连续就永远不会互相等。
  if (!(NETG.on && NETG.started)) battleFrame = 0;
  // 换局 → 上一局的倒带缩略图作废（帧号会从 0 重新数，光靠帧号筛不出来）。
  // 时之回卷自己也会走 resetGame 重开，但那是同一局内的重演，缓冲要留着。
  frame = 0;                                        // 全局帧号同步归零：模拟里有大量 frame % N 相位判定，
                                                    // 不归零的话「第几局」会改变这些相位 → 回放失步（实测苍的灼烧伤害因此错帧）
  if (window.BGS && BGS.night) BGS.night.reset();   // 战场回到常态（开战 / 再战 / 回主界面重开都走这里）
  setPaused(false);                 // 新一局开始：确保暂停菜单是收起的
  if (typeof hideFriendEmotes === 'function') hideFriendEmotes();
  if(train()&&DIFF===DIFFICULTIES.abyss&&!window.abyssReleased()){DIFF=DIFFICULTIES.miwa;TRAIN.drill='';}
  gojo = makePlayer(charKey); sukuna = makeSukuna(); mahoraga = null;
  TRAIN_RESTART_PENDING=false;
  if((mode==='story'||trainLive()) && DIFF===DIFFICULTIES.abyss) Abyss.init(sukuna);
  if((mode==='story'||trainLive()) && (DIFF===DIFFICULTIES.uraume||DIFF===DIFFICULTIES.yorozu)){
    sukuna.thunder={storm:null,stormUsed:false,tier:DIFF===DIFFICULTIES.uraume?0:1};
  }
  particles = []; projectiles = []; floaters = []; slashes = []; domains = []; announcements = [];
  fugaFires = []; fugaBoss = null; fugaBeam = null;   // 两面宿傩「开」的火海 + BOSS 灶开（预警 / 火斩）：换局一律清空
  jogoVents = []; jogoMeteors = []; jogoFires = [];   // 漏瑚的熔岩 / 陨石 / 火海只属于这一局
  ryoGrabs = []; ryoDim = null; spaceWarns = [];   // 两面宿傩「捌」的擒拿、切屏演出与乱斗的预警带：都属于这一局
  pillars = [];
  fxRings = []; bfBurst = null;
  mahitoHumans = []; mahitoCharas = []; mahitoKikons = []; mahitoShatters = [];   // 真人：人类 / 改造人 / 多魂异性体只属于这一局
  mgUnits = [];                                                                  // 伏黑惠的式神只属于这一局
  // 魔虚罗降临演出同理：演出途中退回主界面再开局，mahoCine 若不被清空，
  // 新一局的 updateMahoCine 会接着推进到终点，finishMahoCine 直接把新角色换成魔虚罗
  mahoCine = null;
  pending = [];
  shake = 0; flashAlpha = 0; slowmo = 1; shrineTick = 0; tojiSpearT = 0;
  slot = null; slotIntro = null; slotPending = null; slotLast = null;
  clash = null; court = null; camZoom = 1; camZX = W / 2; camZY = H / 2;
  // 鹿紫云：倒计时与残留特效只属于这一局，开新局必须清空
  kashiTrails = []; kashiGhosts = []; kashiLinks = []; kashiBlasts = [];
  BEAMS.length = 0; BEAM_CLASH = null; _clashWas = false;   // 所有光束（双方）随这一局一起清掉
  gtUnits = []; gtSeq = 0;                                   // 夏油杰的咒灵（编号也归零：联机两端开局状态须逐字相同）
  // 领域「上一帧是否开着」的缓存必须跟着这一局一起复位。
  // 漏了它就会出现「重开后领域还在冷却」：在领域里重开时，domains 被清空，
  // 但 playerDomWas 还停在 true → 下一帧走「领域刚结束」分支，把满冷却写到刚建好的新角色身上。
  playerDomWas = false;
  playerDomWho = null;
  // 穿雷残影的精灵图在开局前就烘好，免得第一次放 E 的瞬间才去编译（会顿一下）
  if (charKey === 'kashimo') { try { warmKashiGhostSprites(); } catch (e) {} }
  // 乙骨：真赝相爱的刀剑布景 / 咒言特效 / 纯爱大炮同样只属于这一局
  yutaClearDomain(); rikaShow = 0; rikaAnim.reset(); rikaAnimB.reset();
  yutaWords = []; yutaPress = []; yutaOrbFx = []; yutaHalo = [];
  // 咒言的音浪有 20 帧延迟（浪打到人才定身）：重开的瞬间它还在飞，不清就会在新一局里结算，
  // 把刚重建好的宿傩定住 3 秒 ——「乙骨放了咒言立刻重开，下一把宿傩莫名其妙动不了」就是这个。
  yutaWave = null;
  // 反转术式中断提示的节流标记按「全局帧号」算，而帧号每局归零：
  // 留着上一局的大数值，新一局开头将近一分钟都不会再提示。
  lastRctMsg = -999;
  yrStop();                         // 虎杖领域的音游判定只属于这一局（domains 已被清空，这里同步收场）
  battleReset();                    // 单局统计归零
  trainReset();                     // 训练场统计归零（非训练场模式下调用也无副作用）
  if(trainLive()){
    if(B.abyss)B.abyss.skip=true;
    trainStartDrill(TRAIN.drill);
  }
}
function backToMenu() {
  closeSkinPanel();
  const trial=activityTrial;activityTrial=null;
  if(trial)charKey=charLockedKey(trial.previous)?'gojo':trial.previous;
  netBye();                 // 联机时先告诉对面「我走了」，单机 / 双人直接空过
  if (train()) trainRestoreDiff();   // 训练场里换过的难度：回主线前还原
  hyDuelSprK = 1;                // 中途从怀玉篇剧情对战退出：人物缩放还原
  hyDuelOn = false;              // 世界边界 / 相机一并复位
  HY_DUEL.on = false;
  HY_DUEL.train = false;         // 训练场 · 暴君甚尔的免伤 / 免结算标记
  HY_DUEL.over = false;
  HY_DUEL.rogueFreeze = false;
  HY_DUEL.rogue = false;
  HY_DUEL.mapLib = null;
  if (window.ShibuyaRogue && window.ShibuyaRogue.onGameExit) window.ShibuyaRogue.onGameExit();
  TRAIN.enemy = 'dummy';
  TRAIN.live = false; TRAIN.aiHold = false;
  tbossClearPlats();             // BOSS 场地的浮板一并撤掉
  hyBgmKey = ''; bgmClearForce();// 怀玉篇专用曲交还歌单，主菜单才不会继续放剧情曲
  recDiscard();                 // 中途撤了：这一卷不进战绩卡
  replayFrozen = false;         // 回主界面：解除定格，选人界面才不会停在回放最后一帧
  endFrozen = false;
  clearEndTimer();
  // 全屏由玩家自己决定：回主界面不自动退出
  document.getElementById('end').style.display = 'none';
  if(trial)mode='story';
  restoreLocalDuelPick();
  resetGame();
  showTitle();
  bgmClosePanel();              // 回到主界面：音乐不中断，只把播放器窗口收起来
  if(trial){applyCharLock();trial.resume();}
}
