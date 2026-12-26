// ---------- 暂停菜单（战斗中 Esc 呼出） ----------
// ---------- 手机返回键 / 浏览器后退 → 暂停菜单 ----------
// 战斗中压一条历史记录，玩家按返回时被 popstate 拦下；关掉暂停后再压回去，
// 保证下一次返回依旧只弹菜单、不会直接退出页面。
let backGuardPushed = false;
function pushBackGuard() {
  if (backGuardPushed) return;
  try { history.pushState({ dshGuard: 1 }, ''); backGuardPushed = true; } catch (e) {}
}
window.addEventListener('popstate', () => {
  backGuardPushed = false;
  if (state === 'play') {
    if (paused) resumeBattle();
    else setPaused(true);
    pushBackGuard();                   // 始终留一个拦截点，避免下一次返回直接退出页面
  } else if (paused) {
    setPaused(false);
  }
});

// 战斗界面顶部的「返回」按钮：等价于按 Esc / 手机返回键 —— 打开暂停菜单。
// 手机端的系统返回键在某些 WebView 里会直接退出整局，这个按钮是可靠的替代入口。
function pauseBtnTap(e) {
  if (e && e.stopPropagation) e.stopPropagation();
  if (state !== 'play' && state !== 'win' && state !== 'lose') return;
  if (paused) { resumeBattle(); return; }
  setPaused(true);
  pushBackGuard();        // 顺手补一条历史记录：此刻按手机返回也只会关掉菜单
}
// 触摸别冒泡给全局监听（领域对抗的「点全屏连点」会把这一下也算进去）：点返回就是点返回
(function bindPauseBtnTap() {
  const b = document.getElementById('pauseBtn');
  if (!b) return;
  b.addEventListener('touchstart', (e) => { e.stopPropagation(); }, { passive: true });
  b.addEventListener('click', pauseBtnTap);
})();

// 顶部「快速重开」：不弹确认、不问难度，直接把这一局从头开打。
// 剧情模式 = 结算界面那个「再战一次」；乱斗 = 暂停菜单里的「重新开始本场」（整场 3v3 归零）。
// 面板一律先收掉：万一从结算 / 暂停里点到（极端情况），也不会叠着一张旧面板打新一局。
function quickRestart(e) {
  if (NETG.started) return;
  if (e && e.stopPropagation) e.stopPropagation();
  if (state !== 'play' && state !== 'win' && state !== 'lose') return;
  if (paused) setPaused(false);
  const end = document.getElementById('end');
  if (end) end.style.display = 'none';
  const sh = document.getElementById('sharePanel');
  if (sh) sh.style.display = 'none';
  if (brawl()) {
    brawlRestartMatch();                 // 乱斗：回合 / 比分 / 残血继承 / 一次性必杀全部重置
  } else {
    restart(true);                       // 剧情：静默重开，播报换成下面这句
    announce('重开本局', '「从头再来。」', curChar().color, 120);
  }
  resetBattleClockAfterPaint();
}
// 同上：这一下既不是连点、也不算按住（否则在领域对抗里点重开会同时喂一次对抗）
(function bindRestartBtnTap() {
  const b = document.getElementById('restartBtn');
  if (!b) return;
  b.addEventListener('pointerdown', (e) => { e.stopPropagation(); }, { passive: true });
  b.addEventListener('touchstart', (e) => { e.stopPropagation(); }, { passive: true });
  b.addEventListener('click', quickRestart);
})();
function resumeBattle() {
  if (!paused || !battleMenuPaused || resumeAt) return;
  if (state !== 'play') { setPaused(false); return; }
  resumeAt = performance.now() + 3000;
  const panel = document.getElementById('pausePanel');
  if (panel) panel.style.display = 'none';
}
function setPaused(v) {
  if (v && paused) return;
  const pauseRemaining = pauseReadyAt - performance.now();
  if (v && state === 'play' && pauseRemaining > 0) {
    sysToast('暂停冷却中 · 还剩 ' + Math.ceil(pauseRemaining / 1000) + ' 秒', 950);
    return;
  }
  resumeAt = 0;
  battleMenuPaused = !!v;
  if (!v) pauseReadyAt = 0;
  paused = !!v;
  resetPresentation();
  Q_AUTO.reset();
  if(v){Abyss.stopChant();stopPurpleVoice();}
  // 联机：暂停必须通知对面 —— 锁步不会自己往下跑，对面只会看到画面莫名其妙定格。
  // 恢复也要发，否则对面一直停在「对手暂停中」。
  if (NETG.on && !NETG.clock) netSend('{"t":"pz","on":' + (paused ? 1 : 0) + '}');
  if (NETG.on && NETG.clock && v) sysToast('仅暂停本机画面，对战仍在继续',2500);
  const el = document.getElementById('pausePanel');
  if (el) el.style.display = paused ? 'flex' : 'none';
  for (const id of ['bgmPrev', 'bgmBtn', 'bgmNext']) {
    const music = document.getElementById(id);
    if (music) music.classList.toggle('over-pause', paused);
  }
  bgmSyncUI();
  // 乱斗模式的暂停菜单按钮语义与故事模式不同（规格书 §8.4）
  // 训练场（含暴君训练）一律走故事版暂停菜单 —— 不给「返回编成」这种乱斗专属入口
  const trainCtx = train() || (HY_DUEL.on && HY_DUEL.train);
  const ps = document.getElementById('pauseStory');
  const pb = document.getElementById('pauseBrawl');
  if (ps) ps.style.display = (brawl() && !trainCtx) ? 'none' : 'flex';
  if (pb) pb.style.display = (brawl() && !trainCtx) ? 'flex' : 'none';
  // 怀玉篇剧情对战是从剧情直接进的，没有「编成」这一步 —— 别给一个点下去会乱跳的入口
  const setupBtn = document.getElementById('pauseSetupBtn');
  if (setupBtn) setupBtn.style.display = (HY_DUEL.on && !HY_DUEL.train) ? 'none' : '';
  // 暂停会静默清空按键（免得恢复后角色自己一直走）。录像必须同步记下这些「抬起」：
  // 否则玩家按着方向键按 Esc 暂停，实况里角色停了、回放里却一直朝原方向跑 —— 又是一处失步。
  if (REC.on) {
    for (const k in keys) { if (!keys[k]) continue; const a = actionForKey(k); if (a) recEvent('ku', a); }
    // 虚拟技能键同理：不补这一条，实况里松手了、回放里却一直按着不放
    for (const a in touchHold) { if (touchHold[a]) recEvent('tu', a); }
  }
  keys = {};                          // 清掉按住状态，避免恢复后角色自己一直走
  /* 手机那侧还有三条独立的「按住」通道，光清 keys 堵不住 —— 漏掉它们就是
     「按着方向 / 技能键点暂停，恢复后角色自己一直走」：
       · touchHold    虚拟技能键（宿傩的「解」靠它决定蓄力时机）
       · touchAxis    本地摇杆（故事 / 本地双人直接读它算 vx）
       · NETG.touch / tap、NETG.ax / axd   联机锁步层每帧采样的源（不清的话暂停前按住的方向会一直被采走）
     joyReset() 顺带把 touchAxis 与 NETG.ax/axd 归零，并给录像补一条 ax=0。 */
  for (const a in touchHold) touchHold[a] = false;
  NETG.touch = {}; NETG.tap = {};
  try { if (typeof joyReset === 'function') joyReset(); } catch (e) {}
  acc = 0;
}
function pauseQuit() {
  setPaused(false);
  backToMenu();
}
// 返回角色选择界面（保留角色选择上下文，不复位到标题）
function pauseToSelect() {
  if(activityTrial)return backToMenu();
  netBye();                 // 联机时先告诉对面「我走了」，单机 / 双人直接空过
  bwRestoreOwnTeams();      // 同上：别把对局里的 A 侧阵容带到下一个界面
  const fromTrain = train();   // 训练场退回：选人界面继续保持「训练」语境
  const fromToji = HY_DUEL.on && HY_DUEL.train;   // 暴君训练跑在乱斗引擎里：退回也要保持训练语境
  if (fromToji) {
    HY_DUEL.on = false; HY_DUEL.train = false; HY_DUEL.over = false;
    hyDuelOn = false; hyDuelSprK = 1;
    tbossClearPlats();
    hyBgmKey = ''; bgmClearForce();
    TRAIN.enemy = 'dummy'; TRAIN.live = false; TRAIN.aiHold = false;
  }
  if (fromTrain) trainRestoreDiff();   // 难度还原：resetGame 会按 DIFF 重建宿傩，必须放在它前面
  recDiscard();                // 中途撤了：这一卷不进战绩卡
  setPaused(false);
  document.getElementById('end').style.display = 'none';
  document.getElementById('titleScreen').style.display = 'none';
  restoreLocalDuelPick();
  if (charLockedKey(charKey)) charKey='gojo';
  resetGame();
  if (fromTrain || fromToji) mode = 'story';   // 选人界面不残留 train 状态；再点开始训练会重新设置
  trainIntent = fromTrain || fromToji;
  state = 'start';
  const st = document.getElementById('start');
  st.style.display = 'flex';
  renderSelArt(charKey);
  const sb2 = document.getElementById('startBtn');
  if (sb2) { const t = sb2.querySelector('.sel-go-txt'); if (t) t.textContent = trainIntent ? '开 始 训 练' : '开 始 决 战'; }
  syncTrainSelectUI();        // 训练场：隐藏无意义的难度选择
  closeCharDrawer();          // 每次进选人都从收起态开始，别一进来就盖住立绘
  fitSelectScale();
  paintSelBg();
  selT = 0;
  selAnim.t = 0;
  selAnim.ghost = 0;
  const gh = document.getElementById('selGhost');
  if (gh) { gh.style.opacity = '0'; gh.style.display = 'none'; }
  selectChar(charKey);
  bgmClosePanel();
}
function backToSelect() { pauseToSelect(); }

// 进入战斗后只重置时钟。尺寸变化和全屏事件会触发补画。
function resetBattleClockAfterPaint() {
  last = performance.now();
  resetPresentation();
}
function startGame() {
  closeSkinPanel();
  restoreLocalDuelPick();
  if(selectedDiffKey==='abyss'&&!window.abyssReleased())return showOmenFx(['时','机','未','至']);
  if (window.Dec24 && (Dec24.playing() || (!trainIntent && selectedDiffKey==='abyss' && Dec24.firstAbyss(startGame)))) return;
  if (charLockedKey(charKey)) {
    selectChar('gojo');
    titleToast('角色尚未解锁，已切回五条悟');
    return;
  }
  // 主菜单「训练场」进入选人后，这里的按钮语义改成「开始训练」
  if (trainIntent) { trainIntent = false; startTrainMatch(); return; }
  pushBackGuard();                    // 进入战斗：给手机返回键留一个拦截点
  mode = 'story';                     // 故事模式入口：确保从乱斗返回后 A/B 语义回到原样
  replayFrozen = false;               // 解除回放留下的定格，否则新一局一进来就是张静止画
  endFrozen = false;                  // 同上：结算卡留下的定格也要清
  clearEndTimer();                    // 上一局死亡排下的结算队列作废
  recStart();                         // 开录：先定种再 resetGame，初始化随机数一并纳入复现
  // 音乐放在最前面：让「开战」这次点击手势直接触发播放器的创建与自动播放，
  // 不和全屏、重置等操作抢同一次用户手势
  const musicFresh = bgmStartBattle(true);
  if (REC.on) Object.assign(REC.cfg, { bgm: bgmSongIdx, bgmCaptured: true });
  document.getElementById('start').style.display = 'none';
  resetGame();
  state = 'play';
  // 关键顺序：先把战斗第一帧画出来，再去请求全屏。
  // 部分安卓浏览器（WebView / 内置浏览器）在进入全屏的瞬间会截当前画面当过渡图；
  // 此时画布若还是选人界面那一帧，全屏动画一旦卡住/没完成，屏幕上就会一直停在选人界面
  // —— 但游戏其实已经在跑（能听到 BGM），随手返回一下触发重绘才恢复。就是这个坑。
  fitCanvas();
  render();
  tryFullscreen();
  fitTouchScale();
  applyCharLabels();
  announce('新宿决战 · 开幕', matchDisplayName(charKey, 'A') + ' —— ' + DIFF.name + ' 难度', curChar().color, 180);
  if (musicFresh) bgmAnnounce();          // 放在 resetGame 之后，公告才不会被清掉
  resetBattleClockAfterPaint();
  warmVoidTextures();                 // 无量空处的贴图提前烘掉，别等第一次放领域才付这笔钱
}
// 训练场入口：复用选人界面选好的角色，进入后木桩不还手、不掉血
let activityTrial=null;
function startActivityTrial(item,skinEvent,resume){
  if(activityTrial||state!=='start'||NETG.on||NETG.room||replayOn)return false;
  let key=item,skin=null;
  if(skinEvent){
    key=Object.keys(CHARACTER_SKINS).find(k=>CHARACTER_SKINS[k].some(s=>s.model===item));
    if(!key)return false;
    skin=CHARACTER_SKINS[key].find(s=>s.model===item);
    if(skin.comingSoon||!characterSkinVisible(skin))return false;
  }
  if(!Object.prototype.hasOwnProperty.call(CHARS,key)||COMING_SOON_CHARS[key])return false;
  activityTrial={key,skin,previous:charKey,resume};
  charKey=key;trainIntent=false;
  try{startTrainMatch();return true}
  catch(err){console.warn('activity trial',err);backToMenu();return false}
}
function startTrainMatch() {
  closeSkinPanel();
  pushBackGuard();
  mode = 'train';
  // 从暴君训练 / 怀玉对战退回再进训练场：把怀玉的场地状态彻底清掉，别把高专结界带回道场
  HY_DUEL.on = false; HY_DUEL.train = false; HY_DUEL.over = false;
  HY_DUEL.map = null; HY_DUEL.mapId = null;
  hyDuelOn = false; hyDuelSprK = 1;
  tbossClearPlats();
  hyBgmKey = '';
  // 记下进训练场之前的难度：训练场里可以随便换，退出时还原，别把试验带进主线
  if (!TRAIN.diff0) TRAIN.diff0 = DIFF;
  // 每次进来都从木桩开始 —— 上次开着实战训练出去的话，这次不该一进来就被宿傩揍
  TRAIN.live = false; TRAIN.aiHold = false; TRAIN.enemy = 'dummy';
  TRAIN.drill='';
  HY_DUEL.train = false;
  replayFrozen = false;
  endFrozen = false;
  clearEndTimer();
  recDiscard();                       // 训练不录像、不进战绩
  document.getElementById('start').style.display = 'none';
  document.getElementById('titleScreen').style.display = 'none';
  document.getElementById('end').style.display = 'none';
  // 收起主菜单的提示气泡，别把它带进训练场
  const tt = document.getElementById('titleToast');
  if (tt) tt.classList.remove('show');
  resetGame();
  trainReset();
  state = 'play';
  fitCanvas();
  render();
  tryFullscreen();
  fitTouchScale();
  applyCharLabels();
  bgmStartBattle(true);
  if(activityTrial)announce('训练场试玩 · '+(activityTrial.skin?activityTrial.skin.name:CHARS[charKey].name),'暂停退出可返回活动中心','#9eeaff',160);
  else announce('训练场', '左侧可切换训练敌人：木桩 / 宿傩 / 暴君甚尔', '#8affc0', 200);
  resetBattleClockAfterPaint();
}
// 离开训练场：难度还原成进来之前的那个（训练场只做试验，不改主线设置）
function trainRestoreDiff() {
  if (TRAIN.diff0) { DIFF = TRAIN.diff0; TRAIN.diff0 = null; }
  document.querySelectorAll('.diff-btn').forEach((b) => {
    b.classList.toggle('sel', DIFFICULTIES[b.dataset.d] === DIFF);
  });
  const dd = document.getElementById('diffDesc');
  if (dd && DIFF) dd.textContent = DIFF.desc;
}
