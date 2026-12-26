// 屏幕坐标 → 960×540 逻辑坐标（画布按 16:9 等比缩放，直接按显示尺寸换算）
function canvasPoint(e) {
  if (!cv) return null;
  const r = cv.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
function trainBtnAct(id) {
  // 折叠 / 展开：三块 HUD 各管各的，收起后下面的面板自动顶上来
  if (id.slice(0, 5) === 'fold:') {
    const k = id.slice(5);
    if (k in TRAIN.fold) {
      TRAIN.fold[k] = !TRAIN.fold[k];
      saveTrainFold();
      render();          // 布局整块要重排，马上补一帧（暂停时主循环不重绘）
    }
    return;
  }
  if (id.slice(0, 2) === 'e:') { trainSetEnemy(id.slice(2)); return; }
  if(id.slice(0,6)==='stage:'&&trainLive()){
    const k=id.slice(6);if(!trainDrills().some(v=>v[0]===k))return;
    TRAIN.drill=k;resetGame();render();return;
  }
  if (id === 'hold') { trainSetAiHold(!TRAIN.aiHold); return; }
  if (id === 'nocd') { trainToggleNoCd(); return; }
  if (id === 'god') {
    TRAIN.god = !TRAIN.god;
    floater(gojo ? gojo.x : W / 2, GROUND - 150,
      TRAIN.god ? '玩家无敌 · 开' : '玩家无敌 · 关', TRAIN.god ? '#8affc0' : '#ff9a7a', 16);
    sfx.ui && sfx.ui();
    render();          // 面板文字要立刻翻面（暂停时主循环不重绘）
    return;
  }
  if (id.slice(0, 2) === 'd:') {
    const k = id.slice(2);
    if (!DIFFICULTIES[k]) return;
    if(!trainApplyDiff(DIFFICULTIES[k]))return;
    floater(gojo ? gojo.x : W / 2, GROUND - 140, '宿傩难度 · ' + DIFFICULTIES[k].name, '#ffd76a', 16);
    sfx.ui && sfx.ui();
  }
}
// 训练场 HUD 的命中判定：屏幕坐标（clientX / clientY）→ 落在哪个按钮上。
// 抽成公共函数是因为画布和「虚拟摇杆的触控区」是两个不同的命中目标：
// #joyZone 现在只盖住摇杆本身（pointer-events:auto，压在画布上面），
// 万一面板挪到摇杆附近 —— 摇杆区得先问一句「这一下是不是点面板」。
function trainTapAt(clientX, clientY) {
  if (!train() || paused || replayOn || keyListen) return false;
  if (!cv || !TRAIN_BTNS.length) return false;
  const r = cv.getBoundingClientRect();
  if (!r.width || !r.height) return false;
  const px = (clientX - r.left) / r.width * W;
  const py = (clientY - r.top) / r.height * H;
  for (let i = 0; i < TRAIN_BTNS.length; i++) {
    const b = TRAIN_BTNS[i];
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      if (b.enabled) trainBtnAct(b.id);
      return true;   // 灰按钮也吞掉：别让这次点击顺带在战场上打出一拳
    }
  }
  return false;
}
function trainHudTap(e) { return trainTapAt(e.clientX, e.clientY); }

function hyTrainBtnAct(id) {
  if (id === 'nocd') { trainToggleNoCd(); return; }
  if (id === 'hyai') {
    TRAIN.aiHold = !TRAIN.aiHold;
    announce('训练场', TRAIN.aiHold ? '暴君 · 停手' : '暴君 · 继续', '#8affc0', 90);
    sfx.ui && sfx.ui();
    return;
  }
  if (id === 'hyback') {
    // 清掉怀玉场地 → 回到道场木桩（startTrainMatch 内部会做全部复位）
    state = 'play';
    startTrainMatch();
  }
}
function hyTrainTapAt(clientX, clientY) {
  if (!(HY_DUEL.on && HY_DUEL.train) || paused || replayOn || keyListen) return false;
  if (!cv || !HY_TRAIN_BTNS.length) return false;
  const r = cv.getBoundingClientRect();
  if (!r.width || !r.height) return false;
  const px = (clientX - r.left) / r.width * W;
  const py = (clientY - r.top) / r.height * H;
  for (const b of HY_TRAIN_BTNS) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      hyTrainBtnAct(b.id);
      return true;
    }
  }
  return false;
}
// 捕获阶段拦：window 上「鼠标左键 = 普攻」的监听在冒泡阶段，stopPropagation 正好挡住它
if (cv) {
  cv.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (hyTrainTapAt(e.clientX, e.clientY)) { e.stopPropagation(); e.preventDefault(); return; }
    if (trainHudTap(e)) { e.stopPropagation(); e.preventDefault(); }
  }, true);
}
/* 虎杖领域 · 音游：点屏幕任意位置就是打一拍。
   放在 window 的捕获阶段 —— 手机上的技能键都会在这一下之后收到 touchstart，
   于是先把事件拦下来，既不会误放技能，也能让「点哪儿都行」成立。 */
window.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (!yrActive() || paused || replayOn || keysPanelOpen() || touchEditOpen) return;
  // 顶部「暂停 / 重开」这类按钮不吞：它们必须还能点
  const tg = e.target;
  if (tg && tg.closest && tg.closest('button, #pauseBtn, #restartBtn')) return;
  if (yrTapScreen()) { e.stopPropagation(); e.preventDefault(); }
}, true);
