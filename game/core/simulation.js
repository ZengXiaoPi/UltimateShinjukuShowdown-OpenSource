// 逻辑步长固定。慢动作和回放倍速只改变等待下一个 tick 的时间。
// 追帧上限沿用旧循环，避免切回标签页时一次执行数百步。
const TICK_MS=1000/60;
const MAX_TICKS=12;
let acc=0;
function stepBattle(publish) {
  update();
  trainClearSkillCooldowns();
  if (publish) publish();
}
function battleRate() {
  const duel=todoActiveDuel();
  const tempo=duelFilm || duel ? 1 : slowmo;
  return tempo*(replayOn ? replaySpeed : (duel || p2On()) ? 1 : cheatSlow);
}
function simulationFrozen() {
  return paused || endFrozen || replayFrozen || (replayOn && (replayPaused || replayExitPending));
}
function advanceSimulation(elapsed,now,publish) {
  if (simulationFrozen()) return 0;
  const dt=Math.max(0,Math.min(150,elapsed));
  if (NETG.on) return advanceNetworkBattle(dt,now,publish);
  let steps=0;
  // acc 以实际毫秒计。每一步重新取倍率，同一次回调内发生的顿帧也立即生效。
  acc+=dt;
  while (steps<MAX_TICKS) {
    const wait=TICK_MS/battleRate();
    if (acc+1e-7<wait) break;
    acc=Math.max(0,acc-wait);
    stepBattle(publish);
    steps++;
    if (simulationFrozen()) {
      acc=0;
      break;
    }
  }
  return steps;
}
function simulationAlpha() {
  return Math.min(1,acc*(NETG.on ? 1 : battleRate())/TICK_MS);
}

// 保留旧锁步接口，离线和本地双人均走上面的本地时钟。
function advanceNetworkBattle(dt,now,publish) {
  if(NETG.on && NETG.clock && NETG.clock.latest-battleFrame>5){
    const start=performance.now(),muted=sfxMuted;
    sfxMuted=true;
    try{
      while(NETG.on && NETG.clock && NETG.clock.latest-battleFrame>2 && performance.now()-start<10 && !endFrozen && state==='play'){
        if(!netCanStep())break;
        const before=battleFrame;
        stepBattle(publish);
        if(battleFrame<=before || netAfterFrame()===false)break;
        NETG.clock.skip++;NETG.perf.steps++;
      }
    }finally{sfxMuted=muted;}
    if(endFrozen || !NETG.on || state!=='play' || NETG.clock.latest-battleFrame>5)return -1;
  }
  acc+=dt;
  let recovering = false;
  let steps=0;
  while (acc+1e-7 >= TICK_MS && steps<MAX_TICKS) {
    // 回滚模式在 netCanStep 中先纠错，再决定是否允许预测；锁步模式等待双方输入。
    const perf = NETG.on ? NETG.perf : null;
    if (NETG.on) {
      const ready = netCanStep();
      if (perf) netPerfWait(perf, now, !ready, NETG.peerPaused);
      if (!ready) {
        if (perf) {
          const skip = NETG.peerPaused || ROOM.peerLost || ROOM.reconnect || now - perf.waitingSince > 500;
          const prior = now <= perf.recoverUntil ? perf.debtMs : 0;
          perf.debtMs = skip ? 0 : Math.min(4000 / 60, prior + acc - TICK_MS);
          perf.recoverUntil = now + 600;
        }
        acc = TICK_MS; netWaitTick(); break;
      }
    }
    acc -= TICK_MS;
    steps++;
    const bf0 = battleFrame;
    const t0 = perf ? performance.now() : 0;
    stepBattle(publish);
    if (perf) netPerfSample(perf.logic, performance.now() - t0);
    if (NETG.on && battleFrame > bf0) {
      if (perf) { perf.steps++; if (recovering) perf.recovered++; }
      if (netAfterFrame() === false) { acc = TICK_MS; break; }
      if (endFrozen) { acc = 0; break; }
      if (!recovering && acc < TICK_MS && state === 'play' && !paused && !NETG.peerPaused && !NETG.catchup &&
          dt < 34 && perf && !ROOM.peerLost && !ROOM.reconnect &&
          ((now <= perf.recoverUntil && netRecoverStep(perf, now, battleFrame, NETG.buf)) ||
           (NETG.clock && performance.now()-t0<5 && netViewCatchup()))) {
        acc += TICK_MS; recovering = true;
      }
    }
  }
  return steps;
}
