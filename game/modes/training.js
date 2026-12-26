// ---------- 单局统计（结算界面用） ----------
let BATTLE = { startFrame: 0, dealt: 0, taken: 0 };
function battleReset() {
  BATTLE.startFrame = frame;
  BATTLE.dealt = 0;
  BATTLE.taken = 0;
}
function battleSecs() { return Math.max(0, (frame - BATTLE.startFrame) / 60); }
// ---------- 训练场：木桩与统计 ----------
let DUMMY = { hitT: 0, homeX: 720, lastHit: -9999 };
const DUMMY_HIT_T = 18;     // 受击果冻晃动持续帧数（约 0.3 秒）
const TRAIN_SKILL_SLOTS = ['q', 'e', 'f', 'r'];
let TRAIN = {
  drill:'',
  noCd: false,
  total: 0, hits: 0, max: 0,          // 累计伤害 / 命中次数 / 最高单次
  combo: 0, comboDmg: 0, comboEndFrame: -999,
  bestCombo: 0, bestComboDmg: 0,
  t0: 0, log: [],                     // log: [{ f: frame, d: dmg }]，只保留最近 10 秒
  idle: 0, idleMax: 600,              // 玩家伏黑惠的闲置计时（600 帧 = 10 秒）→ 自爆召唤魔虚罗
  // ── 实战训练：木桩换成真正会还手的宿傩，玩家无敌（伤害照飘、血量不掉） ──
  enemy: 'dummy',                     // 可选敌人：'dummy' 木桩 | 'sukuna' 宿傩 | 'toji' 暴君甚尔
  live: false,                        // 实战训练开关（选宿傩时自动打开）
  god: true,                          // 玩家无敌（HUD 可关：关掉后真的扣血，阵亡直接重开这一场）
  aiHold: false,                      // 暂停宿傩攻击（只冻他的出手，玩家照常动）
  taken: 0, got: 0, takenMax: 0,      // 承受伤害 / 被打中次数 / 单次最高（名义值，不扣血）
  wardTip: -9999,                     // 「无敌 · 免伤」提示的节流时间戳
  diff0: null,                        // 进训练场之前的难度：退出时还原，别把训练场的试验带出去
  // HUD 折叠：收起后只留一条标题，点击标题条切换（角色数值已改成无框的条，不再需要折叠）
  fold: { ctrl: false, stat: false },
};
function trainNoCdFor(fighter) {
  return TRAIN.noCd && fighter === A && (train() || (HY_DUEL.on && HY_DUEL.train));
}
function trainClearSkillCooldowns() {
  if (!A || !trainNoCdFor(A)) return;
  for (const slot of TRAIN_SKILL_SLOTS) A.cds[slot] = 0;
}
function trainToggleNoCd() {
  TRAIN.noCd = !TRAIN.noCd;
  trainClearSkillCooldowns();
  sfx.ui && sfx.ui();
  render();
}
// 折叠状态跨会话保留：躲开了画面的人下次进来不用再收一遍
const TRAIN_FOLD_KEY = 'shinjukuTrainFold.v1';
function loadTrainFold() {
  try {
    const s = JSON.parse(localStorage.getItem(TRAIN_FOLD_KEY) || '{}');
    if (s && typeof s === 'object') {
      TRAIN.fold.ctrl = !!s.ctrl;
      TRAIN.fold.stat = !!s.stat;
    }
  } catch (e) {}
}
function saveTrainFold() {
  try { localStorage.setItem(TRAIN_FOLD_KEY, JSON.stringify(TRAIN.fold)); } catch (e) {}
}
loadTrainFold();
// 实战训练中（木桩换成宿傩）：训练场里所有「木桩不还手」的特判都要让路，但结算 / 录像仍是训练场语义
function trainLive() { return mode === 'train' && TRAIN.live; }
function trainReset() {
  TRAIN.total = 0; TRAIN.hits = 0; TRAIN.max = 0;
  TRAIN.combo = 0; TRAIN.comboDmg = 0; TRAIN.comboEndFrame = -999;
  TRAIN.bestCombo = 0; TRAIN.bestComboDmg = 0;
  TRAIN.taken = 0; TRAIN.got = 0; TRAIN.takenMax = 0;
  TRAIN.t0 = frame; TRAIN.log.length = 0;
  TRAIN.idle = 0;
  DUMMY.hitT = 0;
  DUMMY.lastHit = -9999;
  if (typeof sukuna !== 'undefined' && sukuna) { sukuna.x = DUMMY.homeX; sukuna.vx = 0; }
}
// 关掉「玩家无敌」后阵亡：这一场直接从头再来（不弹结算、不记战绩）
// 注意：真正的 resetGame 必须留到下一帧开头再做 —— 阵亡是「弹幕打中玩家」触发的，
// 那一刻正处在弹幕 / 斩击 / 延迟队列的遍历里，而 resetGame 会把 projectiles、slashes、
// pending 全部换成新数组，循环下一圈就取到 undefined（曾在此抛 TypeError: reading 'dead'）。
var TRAIN_RESTART_PENDING = false;
function trainRestartRound() {
  clearEndTimer();
  doFlash('#ff3a3a', .3);
  TRAIN_RESTART_PENDING = true;
  sfx.lose();
}
function trainHit(dmg) {
  dmg = Math.max(0, Math.round(dmg));
  if (dmg <= 0) return 0;
  // 连段：两次命中间隔 <= 1.5 秒算同一套连招
  if (TRAIN.combo > 0 && frame - TRAIN.comboEndFrame > 90) { TRAIN.combo = 0; TRAIN.comboDmg = 0; }
  TRAIN.combo++; TRAIN.comboDmg += dmg; TRAIN.comboEndFrame = frame;
  TRAIN.total += dmg; TRAIN.hits++;
  if (dmg > TRAIN.max) TRAIN.max = dmg;
  if (TRAIN.combo > TRAIN.bestCombo) TRAIN.bestCombo = TRAIN.combo;
  if (TRAIN.comboDmg > TRAIN.bestComboDmg) TRAIN.bestComboDmg = TRAIN.comboDmg;
  TRAIN.log.push({ f: frame, d: dmg });
  while (TRAIN.log.length && TRAIN.log[0].f < frame - 600) TRAIN.log.shift();
  DUMMY.hitT = Math.max(DUMMY.hitT, DUMMY_HIT_T);
  DUMMY.lastHit = frame;      // 只记时间：停手 3 秒后回位；位移 / 击退交给共用物理
  return dmg;
}
/* ---------- 实战训练：把木桩换成会还手的宿傩 ----------
   与故事模式的区别只有一条 —— 玩家不掉血。宿傩的 AI / 攻击 / 领域展开全部照常跑，
   所以他的招式判定、预警、命中范围都和实战一致，挨打只会飘出这一发的名义伤害。 */
function trainLiveTakeHit(g, amt, srcType) {
  if (!g || !(TRAIN.live || (HY_DUEL.on && HY_DUEL.train))) return;
  amt = Math.max(0, Math.round(amt || 0));
  if (amt <= 0) return;
  TRAIN.taken += amt; TRAIN.got++;
  if (amt > TRAIN.takenMax) TRAIN.takenMax = amt;
  floater(g.x + rand(-16, 16), g.y - g.h - 12, amt, '#ff8a8a', 20);
  // 打击感要节流：御厨子的必中斩一秒四五下，逐发抖屏 + 音效会让整块画面一直在震
  if (frame - (TRAIN.hitFx || -999) > 12) {
    TRAIN.hitFx = frame;
    burst(g.x, g.y - g.h / 2, 10, '#ff6a6a', 5);
    doShake(4);
    sfx.hurt();
  }
  // 「你其实没掉血」这句别每下都喊，否则数字和提示会打架
  if (frame - TRAIN.wardTip > 90) {
    TRAIN.wardTip = frame;
    floater(g.x + rand(-10, 10), g.y - g.h - 38, '无敌 · 不扣血', '#8affc0', 13);
  }
}
// 专项起点只在重开时配置，之后与剧情使用同一套血线和演出。
function trainDrills(){
  const list=[['','十影']];
  if(B.abyss)list.push(['wheel','法轮']);
  list.push(['summon','式神'],['transform','受肉'],['true','原身']);
  if(Kamutoke.data(B))list.push(['storm','神武解']);
  list.push(['slash','终斩']);return list;
}
function trainStartDrill(k){
  const s=B;
  if(!k)return;
  if(k==='wheel'&&s.abyss){s.hp=5000;Abyss.wound(s);return;}
  if(k==='summon'){
    s.hp=s.maxHp/2;s.mahoSummoned=true;mahoraga=makeMahoraga();
    if(s.abyss)Abyss.beastTick(s);
    return;
  }
  if(k==='transform'){s.hp=s.maxHp/10;startTransform();return;}
  s.phase=2;s.dmgMult=DIFF.dmg*2;s.mahoSummoned=s.healed=true;
  if(s.abyss)s.abyss.used=true;
  if(k==='storm'&&Kamutoke.data(s)){s.hp=s.maxHp/2;Kamutoke.start(s);}
  if(k==='slash'){
    if(Kamutoke.data(s))Kamutoke.data(s).stormUsed=true;
    s.hp=Math.round(s.maxHp*.01);startSpaceSlash();
  }
}
function trainApplyDiff(d) {
  if (!d || !trainLive()) return;
  if(d===DIFFICULTIES.abyss&&!window.abyssReleased()){
    showOmenFx(['时','机','未','至']);return false;
  }
  DIFF = d;TRAIN.drill='';resetGame();
  return true;
}
// 实战训练开关
function trainSetLive(on) {
  if (!train()) return;
  const v = !!on;
  if (TRAIN.live === v) return;
  TRAIN.live = v;
  TRAIN.aiHold = false;
  TRAIN.drill='';resetGame();
  if (v) {
    announce('实战训练 · 宿傩', '可点选阶段重新开练，击败后自动重开。', '#ff9a7a', 150);
  } else {
    announce('实战训练 · 关', '回到木桩 —— 不还手、不掉血，专心练连招。', '#8affc0', 170);
  }
}
// 暂停 / 继续宿傩的攻击（只冻他的出手，玩家照常能动、能输出）
function trainSetAiHold(on) {
  if (!train()) return;
  const v = !!on;
  TRAIN.aiHold = v;
  const s = sukuna;
  if (s) { s.attacking = 0; s.telegraph = 0; }
  if (v) floater(gojo ? gojo.x : W / 2, GROUND - 120, '宿傩 · 停手', '#8affc0', 16);
  else if (s) s.aiTimer = 40;
}
// ---- 训练场 · 暴君甚尔：场地直接换成高专结界（怀玉篇 BOSS 战的同一套宽场地） ----
function trainStartToji() {
  if (!train()) return;
  if(activityTrial){announce('训练场试玩','暴君甚尔训练固定使用高专五条悟，请从主菜单进入。','#9eeaff',130);return;}
  // 暴君训练固定用怀玉篇的五条悟：不管选人界面选的是谁，进来都换成他
  // （hyDuelOn 下 gojo 会自动走高专造型 + 牵引「苍」那套怀玉规则）
  const my = 'gojo';
  TRAIN.enemy = 'toji';
  TRAIN.live = true;            // 玩家免伤 / 承受统计沿用实战训练
  TRAIN.aiHold = false;
  trainReset();                 // 右上角统计从这一场重新算
  // 音乐走怀玉篇甚尔战的主题曲（退出时会由 backToMenu 交还歌单）
  if (typeof window.huaiyuBgm === 'function') window.huaiyuBgm('attack');
  startHuaiyuDuel({
    map: 'kyoto-3', my, rules: { boss: true }, hurt: false, train: true,
    onEnd: function () {},
  });
  announce('训练场 · 暴君甚尔',
    '场地换成高专结界，角色固定为怀玉五条悟 —— 你不掉血，他倒下会满血站起来。', '#ff9a7a', 220);
}
// 敌人选择：木桩 / 宿傩 / 暴君甚尔
function trainSetEnemy(k) {
  if (!train()) return;
  if (k === 'toji') { trainStartToji(); return; }
  TRAIN.enemy = (k === 'sukuna') ? 'sukuna' : 'dummy';
  const wantLive = TRAIN.enemy === 'sukuna';
  if (TRAIN.live !== wantLive) trainSetLive(wantLive);
  sfx.ui && sfx.ui();
}

function trainSecs() { return Math.max(0.001, (frame - TRAIN.t0) / 60); }
function trainDps(winFrames) {
  if (!winFrames) return TRAIN.total / trainSecs();
  const from = frame - winFrames;
  let sum = 0;
  for (let i = TRAIN.log.length - 1; i >= 0; i--) {
    if (TRAIN.log[i].f < from) break;
    sum += TRAIN.log[i].d;
  }
  return sum / (winFrames / 60);
}
// 木桩每帧维护：不还手、不掉血；位移 / 击退 / 击飞全部交给宿傩共用的物理与受击逻辑
function trainTick() {
  if (!train() || !sukuna) return;
  const s = sukuna;
  if(!TRAIN.live){
    s.hp=s.maxHp;s.transforming=false;s.spaceLock=false;s.spaceSlash=null;
  }
  // 玩家停手 3 秒：平滑挪回初始位置 —— 仅木桩模式。
  // 实战训练里宿傩是自己走位的，把他拽回原点等于每 3 秒强行传送一次。
  if (!TRAIN.live && frame - DUMMY.lastHit >= 180) {
    const dx = DUMMY.homeX - s.x;
    if (Math.abs(dx) < 0.8) { s.x = DUMMY.homeX; s.vx = 0; }
    else { s.x += dx * 0.12; s.vx = 0; }
    s.blown = 0; s.blownTargetX = 0;
  }
  if (DUMMY.hitT > 0) DUMMY.hitT--;
  // 伏黑惠专属：闲置 10 秒不操作就自爆召唤魔虚罗（变成魔虚罗后不再计时）
  const g = gojo;
  if (g && g.key === 'megumi') {
    const holding = down('left') || down('right') || down('up') || down('jump') || touchAxis;
    if (holding) TRAIN.idle = 0;
    else if (TRAIN.idle < TRAIN.idleMax) {
      TRAIN.idle++;
      if (TRAIN.idle >= TRAIN.idleMax) trainMahoBurst();
    }
  } else TRAIN.idle = 0;
}
// 自爆 → 魔虚罗接手：走与剧情一致的换人流程，不扣血、不算失败
function trainMahoBurst() {
  const g = gojo;
  if (!g || g.key !== 'megumi') return;
  if(trainLive()&&B.abyss){startMahoSummon(g);return;}
  TRAIN.idle = TRAIN.idleMax;                 // 换人前先封口，避免同一帧重复触发
  g.mahoWarpX = g.x;
  doFlash('#ffd9c8', .45); doShake(24); slowmo = .28;
  burst(g.x, GROUND - 46, 64, '#ff7a5c', 11, 78);
  fxRings.push({ x: g.x, y: GROUND - 40, t: 0, dur: 30, r0: 10, r1: 236, color: '#ff9a7a', w: 6 });
  floater(g.x, GROUND - 120, '自爆 · 召唤魔虚罗', '#ff9a7a', 20);
  megumiGrowMaho(g);
}
// 训练场里任何按键 / 点击 / 触摸都算「操作」，重置闲置计时
['keydown', 'pointerdown', 'touchstart'].forEach((ev) => {
  window.addEventListener(ev, () => {
    if (mode === 'train' && state === 'play' && !paused) TRAIN.idle = 0;
  }, true);
});
function trainResetFromInput() {
  if (!train() || state !== 'play' || paused || keysPanelOpen()) return;
  trainReset();
  if (gojo) floater(gojo.x, gojo.y - gojo.h - 30, '统计已重置', '#8affc0', 18);
}
function fmtTime(s) {
  const m = Math.floor(s / 60), r = Math.floor(s % 60);
  return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
}
// 评分：难度决定分数上限（影响最大），速度 / 抗伤 / 输出决定能吃到多少
const DIFF_CAP = { megumi: 650, miwa: 800, uraume: 920, yorozu: 1000, abyss: 1250 };
const DIFF_KEY_OF = {};
function diffKeyNow() {
  for (const k in DIFFICULTIES) if (DIFFICULTIES[k] === DIFF) return k;
  return 'miwa';
}
function rankOf(s) {
  if (s >= 1200) return ['SSS', '#ffd76a'];
  if (s >= 1100) return ['SS+', '#ffd76a'];
  if (s >= 1000) return ['SS', '#ffd76a'];
  if (s >= 950) return ['S+', '#ffd76a'];
  if (s >= 850) return ['S', '#ffd76a'];
  if (s >= 720) return ['A', '#9fe0ff'];
  if (s >= 580) return ['B', '#8affc0'];
  if (s >= 420) return ['C', '#c8b8ff'];
  return ['D', '#9aa4b8'];
}
// 评分只看两件事：挨得少、打得多；上限由难度决定（难度影响最大）。
// 用时只作为战绩展示，不参与计算。
function battleScore(win) {
  const c1 = (x) => Math.max(0, Math.min(1, x));
  const hp = Math.max(1, sukuna.maxHp);
  const dmgMul = DIFF.dmg || 1;                     // 宿傩的伤害倍率（0.8 / 1 / 1.5 / 1.5）
  // 抗伤：按本难度的伤害倍率折算，衡量的是"挨了几下"而不是绝对伤害值
  const takenRef = gojo.maxHp * 1.15 * dmgMul;
  const taken = c1(1 - BATTLE.taken / Math.max(1, takenRef));
  // 输出：按本局宿傩的总血量折算
  const dealt = c1(BATTLE.dealt / (hp * 0.95));
  const perf = 0.55 * taken + 0.45 * dealt;
  const cap = DIFF_CAP[diffKeyNow()] || 800;
  const base = win ? 0.50 + 0.50 * perf : 0.08 + 0.30 * perf;
  const score = Math.min(cap, Math.round(cap * base));
  return { score, taken, dealt, secs: battleSecs(), dmgMul, cap };
}
