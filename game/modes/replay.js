// ---------- 对局录制（回放 · 第 2 步） ----------
// 只在剧情模式录。录像 = 种子 + 开局配置 + 输入事件流 + HP 校验点，全部内存态：
// 回主界面 / 再战即覆盖，整场 3 分钟约几十 KB。
// 事件流的 f = 「这条输入应在哪一帧生效」= 录到它时已完成的帧数 + 1（DOM 事件总在帧与帧之间到达）。
const REC = { on: false, seed: 0, f: 0, ev: [], hp: [], cfg: null, capped: false };
const REC_MAX_F = 36000;         // 10 分钟封顶（60fps）：超时停录，回放会提示「录像不完整」
let LAST_REC = null;             // 上一局完整录像（战绩卡「观看回放」的素材）
let _recHoldLast = 0;            // 「屏幕按住」上次录到的电平（只在变化时记一条，避免每帧刷屏）
function recEvent(t, a, v) {
  if(t==='cfg'&&v&&REC.on&&window.ActivityProgress)ActivityProgress.invalidate();
  if (!REC.on || REC.f >= REC_MAX_F) return;
  if(duelFilm&&t==='td')return;
  if(duelFilm&&t==='kd'){t='ks';v=1;}
  REC.ev.push({ f: REC.f + 1, t, a: a === undefined ? null : a, v: v === undefined ? 0 : v });
}
function recHold() {
  if (!REC.on) return;
  const v = clashPressing() ? 1 : 0;
  if (v !== _recHoldLast) { _recHoldLast = v; recEvent('hold', null, v); }
}
function recStart() {
  if(window.ActivityProgress)ActivityProgress.begin();
  if(window.Dec24) Dec24.begin();
  REC.on = true; REC.capped = false; REC.f = 0; REC.ev = []; REC.hp = [];
  // 开局清空「物理输入残留」：录制只记 kd/ku/td/tu/ax 这些「变化」事件，
  // 若玩家跨局一直按着某个键（比如死亡演出时按着攻击、重开时手指还压在摇杆上），
  // 实况第 1 帧就带着它、录像里却没有这条按下 —— 回放必然错帧。
  // 清掉之后实况与录像从「全部松手」这一共同起点出发，行为自然一致。
  keys = {};
  for (const k in touchHold) touchHold[k] = false;
  try { touchAxis = 0; } catch (e) {}                                    // 声明在触摸模块里，兜住早期调用
  try { if (typeof joyReset === 'function') joyReset(); } catch (e) {}
  _recHoldLast = clashPressing() ? 1 : 0;
  REC.seed = (Date.now() ^ Math.imul((sysRnd() * 0x7fffffff) | 0, 1)) | 0;
  REC.cfg = { charKey, diff: diffKeyNow(), simpleClash: !!settings.simpleClash, aimMode: settings.aimMode, bgm: bgmSongIdx };
  const skin=equippedSkin(charKey); REC.cfg.storySkin=skin?skin.id:'';
  seedBattleRng(REC.seed);       // 在 resetGame 之前定种：初始化期间的随机数同样纳入复现
  // 作弊开关也是「输入」：无敌 / 一击 / 无冷却会实打实改变这一局，重演时必须按当时
  // 的状态还原。开局先记一条（f=1），改开关时再记 —— 于是中途开关也对得上。
  if (cheatCfgGet) recEvent('cfg', null, cheatCfgGet());
}
function recStop() {
  if (!REC.on) return;
  REC.on = false;
  LAST_REC = {
    seed: REC.seed, cfg: REC.cfg, ev: REC.ev, hp: REC.hp, frames: REC.f,
    capped: REC.capped || REC.f >= REC_MAX_F,
  };
}
function recDiscard() { if(window.Dec24)Dec24.leave(); REC.on = false; }   // 中途退出：整卷丢弃，不动 LAST_REC

// ---------- 回放（第 3 步） ----------
// 不新增 state 值（state==='play' 的判断散落十几处），用 replayOn 旗标：
// 掐断实况输入、把录像事件流按帧喂回 update()，画面 / 音效 / 播报全部由游戏本体自然复现。
let replayOn = false;          // 回放进行中
let replayF = 0;               // 已重演到的局内帧号
let replaySpeed = 1;           // 0.5 / 1 / 2
let replayPaused = false;
let replayClean = false;       // 仅实际观看时生效，内部「时之回卷」不动战斗界面
let replayExitPending = false;
let replayHeld = {};           // 回放期的按键「按住」覆盖层（down() 改读它）
let replayHold = 0;            // 回放期的「屏幕按住」覆盖层（clashPressing 改读它）
let replayEvIdx = 0, replayHpIdx = 0;
let replaySeekTarget = null;   // 非 null = 正在快进（空跑 update 不渲染，追上后补一帧）
let replaySavedClash = null;   // 进回放前的「自动领域对抗」设置（结束还原）
let replayDesyncAt = 0, replayDesyncGap = '';   // 失步诊断：第几帧、双方 HP 各差多少
/* 回放退场后画面定格。endReplay 把 state 拨成 'win'，而 loopBody 对 win/lose 是照常 update 的
   （那是死亡演出，实况里必须继续）；于是「看完录像回到战绩卡」时背后的对局还在动：尸体在飘、
   残局结算在跑、粒子在炸。replayFrozen 一出，主循环直接 return，画布保留回放最后一帧。 */
let replayFrozen = false;
/* 战绩卡弹出后背后的对局还在跑（尸体飘、粒子炸、敌人继续动）—— 这一局已经结束了，得定格。
   openShare 一进来就置位（剧情 / 乱斗两条结算路都走这里），closeShare 与各复位点清掉。 */
let endFrozen = false;
/* 「死亡 → 结算」的延时句柄。原来裸写 setTimeout(()=>showEnd(),1600)：回放里演到死亡那一帧也会排上这个队列，
   若玩家提前退出回放，1.6 秒后它照样炸出来 —— 在错误的时刻弹出结算，还把回放里那局假数据当新战绩上报。
   统一走 scheduleEnd，回放开始 / 结束 / 重开 / 回主界面一律 clearEndTimer() 掐掉。 */
let endTimer = 0;
function scheduleEnd(win, line, ms) {
  if(window.ActivityProgress)ActivityProgress.end(win);
  if(window.Dec24)Dec24.finish(win);
  clearTimeout(endTimer);
  endTimer = setTimeout(() => {
    endTimer = 0;
    if (replayOn) { endReplay(false); return; }   // 回放演到死亡帧：直接回战绩卡，弹结算就是刷分
    showEnd(win, line);
  }, ms);
}
function clearEndTimer() { if (endTimer) { clearTimeout(endTimer); endTimer = 0; } }
function replayAct(a) {        // 与 keydown 的游戏分支逐句同构（repeat / 乱斗锁不适用于剧情回放）
  if (gojo.hp <= 0) return;
  /* 虎杖领域 · 音游判定：必须与 p1Act 同构 —— 领域内瞬移键是「打一拍」，不是瞬移。
     这一支要和 p1Act 一样排在 ryoHeld / clash 之前。少了它，实况按 blink 砸黑闪、
     回放按 blink 走瞬移，第一个圈就分岔：黑闪伤害丢失 → HP 校验点崩 → 回放中止
     （时之回卷不做校验，则静默算错）。 */
  if (yrActive()) { if (a === 'blink') yrJudgeFor('A'); return; }
  if (gojo.ryoHeld > 0) return;
  if (clashActive()) { if (a === 'blink') clashTap(); return; }
  if (a === 'jump') tryJump();
  else if (a === 'blink' || a === 'q' || a === 'e' || a === 'f' || a === 'r' || a === 'atk') useSkill(a);
}
function replayDispatch(ev) {
  const t = ev.t, a = ev.a, v = ev.v;
  if (t === 'kd') { replayHeld[a] = 1; replayAct(a); }
  else if (t === 'ku') replayHeld[a] = 0;
  else if (t === 'td') { if (a) { if (a !== 'tdswap') touchHold[a] = 1; touchAct(a); } }
  else if (t === 'tu') { if (a) touchHold[a] = 0; }
  else if (t === 'ax') touchAxis = v;
  else if (t === 'hold') replayHold = v;
  else if (t === 'emote' && !REW.on && typeof showFriendEmote === 'function') {
    // 表情走回放时钟；快进时也还原气泡状态，回到目标帧即可显示尚未消失的表情。
    if (a === 'A' || a === 'B') showFriendEmote(a, v, ev.f * 1000 / 60);
  }
  else if (t === 'tap') clashTap();
  else if (t === 'yrtap') { if (yrActive()) yrJudgeFor(yrOwnerSide()); }   // 虎杖领域：手机点屏打拍的重演
  // 落地时的按住状态对齐：只改覆盖层，不触发任何动作（不能复用 'kd' ——
  // 'kd' 会顺带 replayAct，补一条 'kd(jump)' 就等于让角色凭空跳一下）。
  else if (t === 'ks') replayHeld[a] = v;
  // 作弊开关也要跟着还原：无敌 / 一击 / 无冷却都是真实影响演算的「输入」
  else if (t === 'cfg') { if (cheatCfgSet) cheatCfgSet(v); }
}
function replayTick() {        // 帧号自增前喂入帧间事件，与实况输入的执行时机一致。
  const rec = REW.on ? REW.rec : LAST_REC;
  if (!rec) return;
  const F = battleFrame + 1;   // 文件体内即将执行的帧号 = 「实况里这条输入生效的那一帧」
  replayF = battleFrame;
  // 最后一拍可能发生在两个战斗帧之间：先投递输入，再判断是否收卷。
  while (!duelFilm && replayEvIdx < rec.ev.length && rec.ev[replayEvIdx].f <= F) {
    replayDispatch(rec.ev[replayEvIdx]); replayEvIdx++;
  }
  if (!REW.on && replayF >= rec.frames && state === 'play' && !duelFilm) endReplay(false);
}
function replayCheckHp() {
  if (!LAST_REC || REW.on || replayHpIdx >= LAST_REC.hp.length) return true;
  const f = LAST_REC.hp[replayHpIdx];
  if (battleFrame < f) return true;
  const ga = Math.round(gojo.hp), gb = sukuna ? Math.round(sukuna.hp) : -1;
  const ea = LAST_REC.hp[replayHpIdx + 1], eb = LAST_REC.hp[replayHpIdx + 2];
  if (Math.abs(ga - ea) > 2 || Math.abs(gb - eb) > 2) {
    replayDesyncAt = f;
    replayDesyncGap = (ga - ea) + '/' + (gb - eb);
    endReplay(true);
    return false;
  }
  replayHpIdx += 3;
  return true;
}
let monthReturn=null;
function playMonthFilm(rec,resume){
  if(monthReturn||replayOn||REC.on||NETG.on||state==='play'||REW.on||!rec||!DIFFICULTIES[rec.cfg.diff])return false;
  const local={record:LAST_REC,card:LAST_END,charKey,mode,state,diff:DIFF,endFrozen,replayFrozen,bgm:bgmSongIdx,clash:settings.simpleClash};
  const panels=['titleScreen','sharePanel','start','end'].map(id=>document.getElementById(id)).filter(Boolean);
  const displays=panels.map(el=>el.style.display);
  panels.forEach(el=>el.style.display='none');
  monthReturn=failed=>{
    monthReturn=null;LAST_REC=local.record;LAST_END=local.card;charKey=local.charKey;mode=local.mode;DIFF=local.diff;
    settings.simpleClash=local.clash;replaySavedClash=null;touchAxis=0;
    state=local.state;replayFrozen=local.replayFrozen;endFrozen=local.endFrozen;
    selBossMulSync(diffKeyNow());applyCharLabels();
    panels.forEach((el,i)=>el.style.display=displays[i]);
    resume();bgmSongIdx=local.bgm;bgmSrcExt=bgmPickExt(bgmSongIdx);bgmMount();
    if(failed)titleToast('录像与当前版本不一致，已停止播放');
  };
  LAST_REC=rec;
  try{startReplay()}catch(e){if(replayOn)endReplay(true);else monthReturn(true)}
  return true;
}
function startReplay() {
  if (!LAST_REC || replayOn) return;
  recDiscard();
  clearEndTimer();                // 上一局死亡排下的结算队列：现在要放录像，别一会儿炸出来
  replaySavedClash = settings.simpleClash;
  settings.simpleClash = LAST_REC.cfg.simpleClash;
  charKey = LAST_REC.cfg.charKey;
  DIFF = DIFFICULTIES[LAST_REC.cfg.diff] || DIFF;
  selBossMulSync(diffKeyNow());
  mode = 'story';
  // 跨局残留的按住 / 摇杆必须先清干净：实况里松手会写 'ku'/'tu'，但如果玩家是在死亡结算时松的手，
  // 那一刻已经收卷（REC.on=false），这条松手根本没进录像 —— 直接进回放就等于「一直按着」，
  // 于是第 1 帧起行为就与实况分岔，几百帧后 HP 校验点必然对不上。
  keys = {};
  for (const k in touchHold) touchHold[k] = false;
  touchAxis = 0; if (typeof joyReset === 'function') joyReset();
  try { clashPtrs.clear(); } catch (e) {}
  clashTouchHold = false;
  seedBattleRng(LAST_REC.seed);   // 定种必须排在 resetGame 之前 —— 与 recStart() 的实况顺序逐字对齐
  resetGame();
  state = 'play'; paused = false;
  replayFrozen = false;           // 解除上一轮回放留下的定格
  endFrozen = false;              // 从战绩卡「观看回放」进来：先把结算定格解掉
  replayOn = true; replayF = 0; replayPaused = false; replaySpeed = 1;
  setReplayClean(settings.replayHideUI);
  replayHeld = {}; replayHold = 0; replayEvIdx = 0; replayHpIdx = 0; replaySeekTarget = null;
  replayDesyncAt = 0; replayDesyncGap = '';
  // 与实况同款 BGM：直接落到录像里的那一首（不走随机，免得污染战斗 RNG 的语义）
  bgmClearForce(); bgmHushed = false;   // 回放回到歌单，不沿用上一局的专用曲
  const recordedMusic = LAST_REC.cfg;
  const legacyYukiMusic = !recordedMusic.bgmCaptured && recordedMusic.charKey === 'yuki' &&
    (recordedMusic.bgm | 0) === 0 && musicModeNow() === 'char';
  bgmSongIdx = legacyYukiMusic ? BGM_CHAR_SONG.yuki :
    clamp(recordedMusic.bgm | 0, 0, BGM_SONGS.length - 1);
  bgmSrcExt = bgmPickExt(bgmSongIdx); bgmMount();
  const sp = document.getElementById('sharePanel'); if (sp) sp.style.display = 'none';
  const ep = document.getElementById('end'); if (ep) ep.style.display = 'none';
  fitCanvas(); render(); fitTouchScale(); applyCharLabels(); resetBattleClockAfterPaint();
  replayBarShow(true); replayBarSync();
  if (!replayClean) announce(monthReturn?'月 榜 回 放':'对 局 回 放', monthReturn?'退出返回排行榜':LAST_REC.capped ? '录像不完整（超过 10 分钟），只放到这里' : '正在重演上一局　·　Esc 退出', '#c8b8ff', 170);
}
function endReplay(failed) {
  if (!replayOn) return;
  replayOn = false; replayPaused = false; replaySeekTarget = null; sfxMuted = false;
  setReplayClean(false);
  if (typeof hideFriendEmotes === 'function') hideFriendEmotes();
  replayFrozen = true;                    // 画面定格：win 状态下主循环本来会继续跑死亡演出，回放收场不该再动
  clearEndTimer();                        // 演到死亡帧时排下的结算队列也一并掐掉
  keys = {};                              // 回放期间喂过的「按住」不能带回实况
  for (const k in touchHold) touchHold[k] = false;
  replayHeld = {}; replayHold = 0;
  if (replaySavedClash !== null) { settings.simpleClash = replaySavedClash; replaySavedClash = null; if(!monthReturn)saveSettings(); syncSettingsUI(); }
  setPaused(false);
  if (state === 'play') state = 'win';    // 中途退出：把战场定格，实况不会接着跑
  replayBarShow(false);
  if(monthReturn){monthReturn(failed);return;}
  // 回到战绩卡（LAST_END 还是真实那一局的快照）。极少数路径下没有快照
  // （例如死亡瞬间就重开、showEnd 被掐掉），这时直接回主界面 ——
  // 否则玩家会留在一张定格的战场画面上，且 state 已是 win，连 Esc 都唤不出菜单。
  if (LAST_END) openShare(true); else backToMenu();
  if (failed) {
    const at = replayDesyncAt ? ('（第 ' + (replayDesyncAt / 60).toFixed(1) + ' 秒起对不上）') : '';
    titleToast('回放校验失败：录像与重演出现偏差，已停止' + at);
  } else if (LAST_REC.capped) titleToast('录像不完整（超过 10 分钟），回放到此为止');
}
function seekReplayTo(pct) {
  if (!replayOn || !LAST_REC) return;
  const target = Math.max(0, Math.min(LAST_REC.frames, Math.round(pct * LAST_REC.frames)));
  if (target < replayF) {                 // 往回跳：整局重开再快进到目标帧
    seedBattleRng(LAST_REC.seed); resetGame();
    state = 'play'; paused = false;
    replayHeld = {}; replayHold = 0; replayEvIdx = 0; replayHpIdx = 0; replayF = 0;
  }
  replaySeekTarget = target; sfxMuted = true;
}
/* ============================================================
   时之回卷（作弊面板里的一项）
   ------------------------------------------------------------
   面板本身在文件末尾的「运行期自检」里（作弊码做了 atob 混淆、DOM 运行时创建），
   这里只提供它调用的两个入口：cheatRewind() / rewindFinish()。

   为什么不用「状态快照」：
   世界里有 domains[].owner、slashes[].cast 这类循环引用，深拷贝要么写几百行，
   要么每次改玩法都得跟着同步 —— 维护成本远高于收益。而随机数是逐帧重播种的
   （rngReseed(battleFrame)），「种子 + 输入事件流」本身就足以百分之百重建任意一帧，
   回放里往回拖进度条走的已经是这条路。所以直接复用：整局重开 → 空跑 update
   喂回录制事件到目标帧 → 裁剪录像 → 把操作权交回玩家。
   顺带一个好处：录像在回卷点被剪断重录，最终存下来的永远是一条连续的时间线，
   回放里完全看不出中间倒过带。
   ============================================================ */
const REW = {
  on: false, rec: null, frames: 6,   // 一步退 6 个逻辑帧（约 0.1 秒）
  fromMaho: false,
  holding: false,
  nextAt: 0,          // 长按时，两次落点之间保留一个步长的时间
};
/* 回卷落地时的按住状态改成「全部动作都对齐」：除了左右移动 / 跳跃 / 宿傩「解」的蓄力，
   空格（瞬移 / 简易领域对抗）在实况里是直接读物理 keys 的（clashHoldKey），
   画面上按着屏幕/键盘却没记进录像时，那一条就会和实况分岔 —— 详见 rewindFinish 的对齐段。 */
// 作弊面板申请「独占某个物理键」的钩子（null = 没人申请）。时之回卷开着时，
// ← 归回卷所有：主 keydown 会直接放行不处理，免得它顺着 KEY_ALIAS 变成一只
// 按住不放的左移键 —— 那种输入只在实况里存在、录像里没有 keyup，一按就失步。
let rewindKeyTaken = null;
/* 作弊面板（文件末尾那个 IIFE）与玩法层之间的三个钩子。面板在末尾才创建，
   但玩法要反过来问它「这一帧还要不要清冷却」「开关现在是什么状态」：
     cheatTick    每帧一次。NO CD 以前挂在 setInterval(60ms) 上 —— 那是墙钟，
                  重演一整局是同步空跑，定时器只在缝隙里偶尔响一次，冷却清不干净，
                  于是技能放不出来、整局从此分岔（表现就是「血量对不上」）。改成帧时钟。
     cheatCfgGet  当前三个开关的位掩码（i|k|c）。开局与每次改开关都往事件流里记一条。
     cheatCfgSet  重演时按当时记下的掩码还原开关 —— 中途开/关无敌、无冷却也能对得上。 */
let cheatTick = null, cheatCfgGet = null, cheatCfgSet = null;
let cheatShowShrineCooldown = false;
function cheatRewind() {
  if (mode === 'brawl') return false;          // 乱斗不给（两侧都是玩家型实体，边界太脏）
  if (state !== 'play' || paused || replayOn) return false;
  if (!REC.on || REC.capped) return false;
  if (battleFrame < 2) return false;
  // 纯演出时段（法庭 / 老虎机）不受理：玩家在那里没有可失误的操作。
  if (cutsceneHold()) return false;
  // 「惠倒进影子里、魔虚罗降临」是玩家挨打换来的 —— 这里必须能退，否则按了没反应，
  // 等于这个作弊在真正需要的时候失效。但演出本身会把世界定格 580 帧，所以退到
  // **演出开始前的一个步长**（而不是「当前帧减去一个步长」，那会退到演出中间，然后把演出重看一遍）。
  const cineStart = mahoCine ? Math.max(0, battleFrame - mahoCine.t) : battleFrame;
  const target = Math.max(0, cineStart - REW.frames);
  if (target >= battleFrame) return false;
  REW.fromMaho = !!mahoCine;
  // ① 停录：重演期间一帧都不能往事件流里写
  REC.on = false;
  REW.rec = { seed: REC.seed, cfg: REC.cfg, ev: REC.ev.slice(), hp: REC.hp.slice(), frames: REC.f };
  REW.on = true;
  return rewindPush(target);
}
/* 把重演推到 target 帧：定种 → resetGame → 挂上回放的输入覆盖层。
   单次点按与长按的每一段都走这里，保证两条路的重演环境逐字一致。 */
function rewindPush(target) {
  if(window.ActivityProgress)ActivityProgress.invalidate();
  if(window.Dec24)Dec24.rewind();
  // ② 摇杆 / 领域对抗的触点要清（都是物理触点，重演里不该带着走）。
  //    ⚠ 键盘的 keys 绝不能清：玩家往往是「按着方向键 / 攻击键」按 ← 的，
  //    清掉就等于让他在回卷之后站着不动，而录像里那条 kd 还按着 ——
  //    实况与录像从此分岔，下一次回卷就会退进一个他根本没打过的世界（血量对不上）。
  //    重演期间 keydown 本来就被 replayOn 拦掉，keys 只会如实反映「此刻手还按着什么」。
  for (const k in touchHold) touchHold[k] = false;
  touchAxis = 0;
  try { if (typeof joyReset === 'function') joyReset(); } catch (e) {}
  try { clashPtrs.clear(); } catch (e) {}
  clashTouchHold = false;
  // ③ 复位 + 准备重演（顺序与 recStart 逐字对齐：先定种再 resetGame）
  seedBattleRng(REW.rec.seed);
  // resetGame() 里会走一次 setPaused(false)，那个函数为了「新一局别让角色自己一直走」
  // 会把 keys 清空。但回卷不是新一局 —— 玩家往往是按着方向键 / 攻击键按 ← 的，
  // 清掉之后实况里他松手站住，而录像里那条 kd 还按着，下一次回卷就会退进一个
  // 他根本没打过的世界（表现就是「血量没回到一秒前」「位置对不上」）。原样带回去。
  const heldKeys = Object.assign({}, keys);
  resetGame();
  keys = heldKeys;
  state = 'play'; paused = false;
  clearEndTimer();
  // ④ 借回放那套「输入覆盖层 + 事件喂送」：down() 会自动改读 replayHeld
  replayOn = true;
  replayF = 0; replayHeld = {}; replayHold = 0;
  replayEvIdx = 0; replayHpIdx = 0;
  replaySeekTarget = target;      // 主循环看到它就空跑 update，追上后收尾 / 接着退
  sfxMuted = true;
  return true;
}
function rewindNextStep() {
  const target = Math.max(0, battleFrame - REW.frames);
  if (target >= battleFrame) return false;
  return rewindPush(target);
}

function rewindStepLoop(now) {
  if (replaySeekTarget !== null) {
    let n = 0;
    // replayF 比 battleFrame 慢一拍，按实际逻辑帧结束重演。
    while (battleFrame < replaySeekTarget && state === 'play' && n < 400) {
      update(); n++;
    }
    if (battleFrame < replaySeekTarget && state === 'play') return;
    replaySeekTarget = null;
    REW.nextAt = now + REW.frames * (1000 / 60);
    if (REW.holding && battleFrame > 0 && state === 'play') {
      render();
      return;
    }
  }

  if (REW.holding && battleFrame > 0 && state === 'play') {
    if (now < REW.nextAt) return;
    if (rewindNextStep()) return;
  }
  rewindFinish();
  render();
}
function rewindFinish() {
  const t = battleFrame;
  // 落地前先把「录像在 T 帧说的输入状态」抄下来 —— 下面这行就会把它清空。
  // 实况接手后用的是 rewindPush 存下的「按下 ← 那一刻」的物理键，两者未必一样，见文末对齐段。
  const recHeld = Object.assign({}, replayHeld), recHold = replayHold;
  const recTouch = Object.assign({}, touchHold), recAxis = touchAxis;
  replayOn = false;
  replaySeekTarget = null;
  REW.on = false; REW.rec = null;
  sfxMuted = false;
  replayHeld = {}; replayHold = 0;
  for (const k in touchHold) touchHold[k] = false;
  touchAxis = 0;
  try { clashPtrs.clear(); } catch (e) {}
  clashTouchHold = false;
  // 从「魔虚罗降临」里退出来：演出期间 BGM 进了静默期并换过一次专用曲，
  // 那条时间线已经被抹掉，音乐也要跟着退回去，否则这一局就再没有 BGM 了。
  if (REW.fromMaho) { REW.fromMaho = false; rewindResetBgm(); }
  // 录像：时间线被改写了 —— 把目标帧之后的部分剪掉，接着这一条继续往下录。
  // 回放端于是永远只看到「最终时间线」，中间倒过几次带完全不可见。
  REC.ev = REC.ev.filter((e) => e.f <= t);
  const hp2 = [];
  for (let i = 0; i + 2 < REC.hp.length; i += 3) {
    if (REC.hp[i] <= t) hp2.push(REC.hp[i], REC.hp[i + 1], REC.hp[i + 2]);
  }
  REC.hp = hp2;
  REC.f = t;
  REC.on = true;
  REC.capped = false;
  /* ---- 输入状态对齐：这是「擦边躲过的弹道，回卷之后变成正面撞上」的根因 ----
     rewindPush 把 keys 还原成「按下 ← 那一刻」的物理键；而录像在 T 帧说的按键，
     是「一秒前」的状态。这一秒里玩家只要换过方向、或者松开过某个键，两者就不一样：
     从 T+1 帧起实况按物理键走、录像按旧状态走，两条时间线就分岔了 ——
     下一次回卷把这一秒重演一遍时，角色会朝**反方向**走（实测 gvx 的符号都反了），
     于是「本来贴着判定边缘躲过去」的斩击/弹道，在重演里变成迎面撞上去。
     录像这条时间线是我们的，直接把 T+1 帧的输入状态改成实况的就行：
     用 'ks'（只改按住覆盖层，不触发动作）补一条差异，触屏则补 tu / ax / hold。
     逐帧验证见 qa/probe_stress_rewind.js（修前 gvx 反号，修后全程一致）。 */
  // 全部动作都对齐，而不是只挑「按住类」的几个：
  //   ① 空格（瞬移 / 简易领域对抗）在实况里由 clashHoldKey() 直接读物理 keys，
  //      回卷期间按下的空格没有 keydown 被记录，只对齐 4 个动作就会漏掉它；
  //   ② 'ks' 只改覆盖层、不触发动作，所以对齐到全部动作是安全的。
  for (const a of KEY_ACTIONS) {
    const want = !!recHeld[a.id], have = !!down(a.id);   // want = 录像说的 / have = 实况接手后的
    if (want !== have) recEvent('ks', a.id, have ? 1 : 0);
  }
  for (const a in recTouch) if (recTouch[a]) recEvent('tu', a);
  if (recAxis) recEvent('ax', null, 0);
  if (recHold) recEvent('hold', null, 0);
  // 重演期间堆出来的横幅 / 跳字 / 震屏 / 闪白一律抹掉：玩家这一侧不该看到任何痕迹
  announcements.length = 0;
  floaters.length = 0;
  flashAlpha = 0; shake = 0; slowmo = 1; tojiSpearT = 0;
  acc = 0;
}

// 回卷把「魔虚罗降临」整段抹掉之后，BGM 也要跟着还原：演出期间进过静默期、
// 还换过一次一次性的专用曲，那条时间线已经不存在了，音乐得接回原来的那首。
function rewindResetBgm() {
  if (!bgmHushed && !bgmForceSrc) return;
  bgmClearForce();
  bgmHushed = false;
  try {
    bgmMount();
    if (bgmAudio && bgmAudio.paused) bgmPlay(bgmAudio);
  } catch (e) {}
}

// 隐藏模式用整屏透明触控层接鼠标、手指与触笔，避免与战斗输入或原控制条抢事件。
let replayTapDown = null, replayLastTap = null;
function setReplayClean(on) {
  replayClean = !!on;
  replayTapDown = replayLastTap = null;
  setReplayExitPending(false);
  document.documentElement.classList.toggle('replay-clean', replayClean);
  document.getElementById('replayTapSurface').hidden = !replayClean;
}
function setReplayExitPending(open) {
  replayExitPending = open;
  document.getElementById('replayExitConfirm').hidden = !open;
  if (open) document.getElementById('replayKeepWatching').focus();
}
(function bindCleanReplayExit() {
  const surface = document.getElementById('replayTapSurface');
  const keep = document.getElementById('replayKeepWatching');
  const exit = document.getElementById('replayConfirmExit');
  const reset = () => { replayTapDown = replayLastTap = null; };
  surface.addEventListener('pointerdown', (e) => {
    if (!replayClean || !replayOn || replayExitPending || e.button !== 0) return;
    if (!e.isPrimary || replayTapDown) { reset(); return; }
    replayTapDown = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), type: e.pointerType };
  });
  surface.addEventListener('pointermove', (e) => {
    const p = replayTapDown;
    if (p && p.id === e.pointerId && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 18) reset();
  });
  surface.addEventListener('pointercancel', reset);
  window.addEventListener('blur', reset);
  surface.addEventListener('pointerup', (e) => {
    const p = replayTapDown;
    replayTapDown = null;
    if (!replayClean || !replayOn || replayExitPending || !p || p.id !== e.pointerId || !e.isPrimary) return;
    const now = performance.now();
    if (now - p.t > 280 || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 18) { reset(); return; }
    if (replayLastTap && replayLastTap.type === p.type && now - replayLastTap.t <= 330) {
      reset();
      setReplayExitPending(true);
    } else replayLastTap = { t: now, type: p.type };
  });
  keep.addEventListener('click', () => {
    setReplayExitPending(false);
    surface.focus();
  });
  exit.addEventListener('click', () => { if (replayExitPending && replayOn) endReplay(false); });
})();
function replayBarShow(v) { const b = document.getElementById('replayBar'); if (b) b.style.display = v && !replayClean ? 'flex' : 'none'; }
function replayBarSync() {
  if (replayClean) return;
  const rec = LAST_REC; if (!rec) return;
  const seek = document.getElementById('rbSeek');
  if (seek && document.activeElement !== seek) seek.value = ((replayF / Math.max(1, rec.frames)) * 100).toFixed(2);
  const t = document.getElementById('rbTime');
  if (t) t.textContent = fmtTime(replayF / 60) + ' / ' + fmtTime(rec.frames / 60);
  const spd = document.getElementById('rbSpeed');
  if (spd) spd.textContent = replaySpeed === 1 ? '1x' : (replaySpeed === 0.5 ? '½x' : '2x');
  const pp = document.getElementById('rbPlay');
  if (pp) pp.textContent = replayPaused ? '▶' : '❚❚';
}
function shareReplayTap() {
  // 双保险：乱斗卡上没有回放入口，就算按钮被别的路径点到了也不放
  // （LAST_REC 是上一局留下的，乱斗本身不录像）
  if (LAST_END && LAST_END.brawl) return;
  startReplay();
}
// 回放控制条：播放/暂停 · 倍速 · 进度 · 退出。stopPropagation 免得触摸喂进领域对抗（回放里反正也掐了）。
(function bindReplayBar() {
  const el = (id) => document.getElementById(id);
  const pp = el('rbPlay');
  if (pp) pp.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!replayOn) return;
    replayPaused = !replayPaused; replayBarSync();
  });
  const spd = el('rbSpeed');
  if (spd) spd.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!replayOn) return;
    replaySpeed = replaySpeed === 2 ? 0.5 : (replaySpeed === 0.5 ? 1 : 2);
    replayBarSync();
  });
  const ex = el('rbExit');
  if (ex) ex.addEventListener('click', (e) => { e.stopPropagation(); endReplay(false); });
  const sk = el('rbSeek');
  if (sk) {
    sk.addEventListener('pointerdown', (e) => e.stopPropagation());
    sk.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
    sk.addEventListener('input', () => { if (replayOn) seekReplayTo(sk.value / 100); });
  }
})();
