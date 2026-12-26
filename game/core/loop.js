// ---------- 主循环 ----------
let last = performance.now();
let frameCount = 0;
// rAF 在部分宿主里会被彻底停掉：B站 App 的 WebView 在 onPause / 省电模式 /
// 被原生层遮挡时，页面明明在前台、DOM 和 setTimeout 都正常，requestAnimationFrame
// 却一次都不回调（实测 OPPO PCHM10 / Android 9 / Chromium 70 —— 8 秒零帧，
// 只剩一片黑加个竖屏提示）。所以把「一帧做什么」和「谁来驱动下一帧」拆开：
// rAF 能用就用 rAF，用不了退回 setTimeout，画面至少能跑起来。
let rafStop = false;            // true = 当前由定时器驱动（rAF 已停摆）

function netPerfNew() {
  return { waits:0, waitTotal:0, waitMax:0, waitingSince:null, debtMs:0, recovered:0, recoverAt:0,
    firstAt:null, lastAt:null, steps:0, overBudget:0, loopGapMax:0, paths:0,
    room:'', match:'', side:'', disconnects:0, peerLosses:0, lastClose:0,
    logic:[0,0,0], render:[0,0,0], hash:[0,0,0] };
}
function netPerfPaint(p, now, ms) {
  if (p.firstAt === null) p.firstAt = now;
  if (p.lastAt !== null) p.loopGapMax = Math.max(p.loopGapMax, now - p.lastAt);
  p.lastAt = now;
  if (ms > 1000 / 60) p.overBudget++;
  netPerfSample(p.render, ms);
}
function netPerfSample(s, ms) { s[0]++; s[1] += ms; s[2] = Math.max(s[2], ms); }
function netPerfWait(p, now, blocked, pausedByPeer) {
  if (pausedByPeer) { p.waitingSince = null; return; }
  if (blocked) {
    if (p.waitingSince === null) {
      p.waitingSince = now; p.waits++;
      if(p.clock)p.waitLabel=(BRAWL.phase==='fight'?'实战':battleFrame<10?'开局':'过场')+'@'+(battleFrame+1);
    }
  } else if (p.waitingSince !== null) {
    const ms = now - p.waitingSince;
    if(p.clock&&p.clock.waitLog){
      p.clock.waitLog.push(p.waitLabel+':'+Math.round(ms)+'ms');
      if(p.clock.waitLog.length>8)p.clock.waitLog.shift();
    }
    p.waitTotal += ms; p.waitMax = Math.max(p.waitMax, ms); p.waitingSince = null;
  }
}
// 只补锁步等待时被丢弃的时间。额外推进后仍留一帧真实输入，避免耗尽缓冲。
function netRecoverStep(p, now, f, buf) {
  if (!p || p.debtMs + 1e-7 < 1000 / 60 || now < p.recoverAt) return false;
  const a = buf[f + 1], b = buf[f + 2];
  if (!a || !a.A || !a.B || !b || !b.A || !b.B) return false;
  p.debtMs = Math.max(0, p.debtMs - 1000 / 60);
  p.recoverAt = now + 84;
  return true;
}
function loopBody(now) {
  if (document.hidden) return;
  if (state==='start') {
    const panel=document.getElementById('renderMetrics');
    if (!panel.hidden) panel.hidden=true;
    if (!renderer.output.hidden) renderer.output.hidden=true;
  }
  syncTodoDuelMusic();
  syncPurpleVoice();
  syncProjectionMusic();
  frameCount++;
  // 单帧异常不能把整块画布留白：分别兜住 UI 同步和渲染，
  // 任何一步出错都只报错、不停表（原来 syncTouchUI 一抛错，渲染就永远不执行了）
  try { syncTouchUI(); } catch (e) { showRuntimeError((e && e.stack) || String(e), 'syncTouchUI'); }
  if (state !== 'play' && state !== 'win' && state !== 'lose') return;
  const dt = now-last; last = now;
  if (paused) {
    if (NETG.on && NETG.perf) { NETG.perf.waitingSince = null; NETG.perf.debtMs = 0; }
    if (resumeAt) {
      const remaining = resumeAt - now;
      if (remaining > 0) {
        if (paintDue(now)) render(Math.ceil(remaining * .06));
      } else {
        setPaused(false);
        pauseReadyAt = now + 3000;
      }
    }
    return;
  }
  if (simulationFrozen()) { resetPresentation(); return; }

  // 回卷到目标帧后直接渲染，普通回放快进走下面的分支。
  if (REW.on) { resetPresentation(); rewindStepLoop(now); return; }
  // 联机断线重连（刷新页面后）：按服务器日志空跑追帧，追上前不渲染、不按 60Hz 节流（见 friend-room.js）
  if (NETG.on && NETG.catchup) {
    if (NETG.perf) NETG.perf.debtMs = 0;
    try { netCatchupTick(); } catch (e) { NETG.catchup = null; sfxMuted = false; showRuntimeError((e && e.stack) || String(e), 'catchup'); }
    return;
  }
  if (replayOn && replaySeekTarget !== null) {      // 回放快进：空跑 update 不渲染，追上后补一帧
    let n = 0;
    // 使用已完成的战斗帧；命中帧后的插叙不走战斗时钟，不应被快进整段吞掉。
    while (replayOn && battleFrame < replaySeekTarget && state === 'play' && n < 400) { update(); n++; }
    replayF=battleFrame;
    if (replayF >= replaySeekTarget || state !== 'play') {
      replaySeekTarget = null; sfxMuted = false;
      resetPresentation();
      fitCanvas(); render(); replayBarSync();
    }
    return;
  }
  try {
    const updateStart=performance.now();
    if (advanceSimulation(dt,now,battleSnapshots.publish)<0) return;
    const perf=NETG.on ? NETG.perf : null;
    const t0=performance.now();
    Q_AUTO.cpuMs=t0-updateStart;
    if (paintDue(now)) {
      if (!replayOn) qAutoTick(now);
      const alpha=Number(settings.fps)>60 ? simulationAlpha() : 1;
      render(null,battleSnapshots.sample(alpha));
      if (perf) netPerfPaint(perf,now,performance.now()-t0);
    }
  } catch (e) {
    if (NETG.on && NETG.rb && NETG.rb.active) rbAbortPrediction();
    showRuntimeError((e && e.stack) || String(e), 'render');
  }
  if (replayOn && frameCount % 6 === 0) replayBarSync();
}
let timerOn = false;                // 定时器驱动是否在跑
let lastLoopAt = 0;                 // 上一次真正跑到帧的时刻
let nextPaint=0;
function paintDue(now) {
  if (now+1<nextPaint) return false;
  const interval=1000/Number(settings.fps);
  nextPaint=nextPaint && now-nextPaint<interval ? nextPaint+interval : now+interval;
  return true;
}
function resetPresentation() {
  nextPaint=0;
  acc=0;
  battleSnapshots.reset();
}
document.addEventListener('visibilitychange', () => {
  rafStop=false;
  lastLoopAt=last=performance.now();
  resetPresentation();
  Q_AUTO.reset();
});
function loop(now) {
  lastLoopAt = performance.now();
  rafStop = false;                  // rAF 活着 → 定时器驱动下一拍自行退出
  requestAnimationFrame(loop);
  loopBody(now);
}
function timerLoop() {
  if (document.hidden || !rafStop) { timerOn = false; return; }
  loopBody(performance.now());
  if (rafStop) setTimeout(timerLoop, 16); else timerOn = false;
}
function startTimerDrive() {
  if (timerOn) return;
  timerOn = true;
  rafStop = true;
  last = performance.now();         // 别把干等的那段时间算进 dt
  resetPresentation();
  timerLoop();
}
// 心跳守护：rAF 一次都没来、或者中途被宿主掐掉，0.9 秒内自动切到定时器驱动。
// 反过来 rAF 一恢复，loop 就把 rafStop 置回 false，定时器下一拍自己退出 ——
// 「预加载 WebView 切前台」「被原生层盖住再放开」这类场景也能自动接回来。
let rafProbeBusy = false;
// 定时器模式下偶尔试一次 rAF：能回来就切回去（更平滑、更省电）
function rafProbe() {
  if (!rafStop || rafProbeBusy) return;
  rafProbeBusy = true;
  requestAnimationFrame(() => {
    rafProbeBusy = false;
    if (!rafStop) return;
    rafStop = false;
    loop(performance.now());        // 交给 rAF 接管，定时器下一拍自行退出
  });
  setTimeout(() => { rafProbeBusy = false; }, 1200);   // 没回来就过会儿再试
}
