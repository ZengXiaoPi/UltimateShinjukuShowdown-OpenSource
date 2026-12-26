const {run,assert}=require('./browser.cjs');

run(async({ev,boot,file})=>{
  const report=await ev(`(()=>{
    titleTrain();selectChar('higuruma');startGame();
    const original=render,draw=paintGame;
    const start=()=>{
      seedBattleRng(71);FX_S=123;resetGame();state='play';
      A.charging=32;A.chargeMax=32;A.chargeSkill='f';
    };
    const trace=()=>JSON.stringify([frame,battleFrame,A.x,A.hp,B.x,B.hp,A.higuArm,
      slowmo,shake,flashAlpha,RNG_S,FX_S,A._rig,particles,fxRings.length]);
    function simulate(repeat) {
      start();
      const states=[];
      render=()=>{throw Error('simulation called render')};
      for (let i=0;i<31;i++) {
        stepBattle(repeat ? battleSnapshots.publish : null);
        states.push(trace());
        if (repeat && (i===5 || i===29 || i===30)) {
          const view=battleSnapshots.sample(.5);
          original(null,view);
          original(null,view);
          if (trace()!==states[i]) throw Error('paint changed tick '+i);
        }
      }
      return states;
    }
    const baseline=simulate(false);
    if (A.higuArm!==4 || slowmo>=1) throw Error('sword event missing without paint');
    if (JSON.stringify(baseline)!==JSON.stringify(simulate(true))) throw Error('divergent simulation');

    // 慢动作跨越回调边界时，相同墙钟时长仍应产生相同逻辑状态。
    const paced=[];
    for (const hz of [30,60,120]) {
      start();
      for (let i=1;i<=hz;i++) advanceSimulation(1000/hz,i*1000/hz);
      paced.push(trace());
    }
    if (new Set(paced).size!==1) throw Error('cadence affected slow motion');
    const timing=[];
    for (const fps of [30,60,120]) {
      charKey='gojo';resetGame();state='play';settings.fps=String(fps);
      let paints=0;
      render=(countdown,view)=>{if(!view)throw Error('missing snapshot');paints++;};
      last=1000;
      for (let n=1;n<=120;n++) loopBody(1000+n*1000/120);
      const ticks=battleFrame;
      setPaused(true);
      loopBody(3000);
      timing.push([paints,ticks,battleFrame]);
    }
    render=original;
    resetGame();state='play';
    const catchup=advanceSimulation(1000,2000);
    const actor=A, x=A.x;
    const missile={owner:A,cast:{caster:A,target:B},x:10,y:20};
    projectiles=[missile];A.link=missile;
    battleSnapshots.publish();
    battleFrame++;A.x=x+10;A.hp-=3;missile.x=26;
    battleSnapshots.publish();
    const mid=battleSnapshots.sample(.5),current=battleSnapshots.sample(1);
    if (mid.A.x!==x+5 || mid.A.hp!==A.hp || mid.projectiles[0].x!==18 ||
        mid.A.link!==mid.projectiles[0] || mid.A.link.owner!==mid.A ||
        mid.A.link.cast.target!==mid.B || !Object.isFrozen(mid.A)) throw Error('snapshot graph');
    A.x+=200;missile.x=60;
    if (current.A.x!==x+10 || current.A.link.x!==26) throw Error('live data leaked into snapshot');
    // 旧绘制函数必须读到提交的帧，异常退出也必须还原逻辑实体和随机流。
    const seed=RNG_S;
    let bound=false;
    paintGame=()=>{bound=A===mid.A && projectiles===mid.projectiles;rnd();throw Error('probe')};
    try { original(null,mid); } catch(e) { if(e.message!=='probe') throw e; }
    finally { paintGame=draw; }
    if (!bound || A!==actor || RNG_S!==seed || projectiles[0]!==missile) throw Error('view binding');
    battleFrame++;battleSnapshots.publish();
    if (battleSnapshots.sample(.5).A.x!==A.x) throw Error('interpolated teleport');
    resetGame();state='play';
    if (battleSnapshots.sample(0).battleFrame!==0) throw Error('old round retained');
    document.dispatchEvent(new Event('visibilitychange'));
    if (acc!==0 || nextPaint!==0) throw Error('visibility reset');
    setPaused(true);
    saveSettings();
    return {timing,catchup,error:document.querySelector('#errBox')?.textContent||''};
  })()`);
  assert.equal(report.error,'');
  assert.equal(report.catchup,9);
  assert.deepEqual(report.timing,[[30,60,60],[60,60,60],[120,60,60]]);
  assert.equal(await ev('JSON.parse(localStorage.getItem(SET_STORE)).fps'),'120');
  await boot(file);
  assert.ok(await ev("titleTrain();startGame();stepBattle(battleSnapshots.publish);render(null,battleSnapshots.sample(.5));setPaused(true);state==='play'"));
  console.log('simulation, cadence, snapshots, file OK');
}).catch(e=>{console.error(e);process.exitCode=1});
