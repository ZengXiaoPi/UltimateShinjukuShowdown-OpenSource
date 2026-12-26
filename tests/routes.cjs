const {run,assert}=require('./browser.cjs');
run(async({ev,boot,page})=>{
  page.on('console',msg=>{
    if (msg.type()==='warning' && !/stall|deprecated/.test(msg.text())) console.log('warning',msg.text().slice(0,400));
  });
  await page.waitForTimeout(700);
  const transfer=await ev(`performance.getEntriesByType('resource').concat(performance.getEntriesByType('navigation')).reduce((s,e)=>s+e.transferSize,0)`);
  console.log('initial transfer',transfer);
  assert.ok(transfer<=8e6);
  const gpu=async()=>{
    const data=await ev(`({gl:renderer.device?.gl.getError(),ui:renderer.ui.device?.gl.getError(),box:document.querySelector('#errBox')?.innerText, error:renderer.error})`);
    assert.ok(data.gl===0&&!data.ui&&!data.error&&!data.box,JSON.stringify(data));
  };
  const simulate=backend=>ev(`(()=>{
    renderer.init('${backend}');
    titleStart();selectChar('gojo');seedBattleRng(71);startGame();seedBattleRng(71);resetGame();state='play';
    const trace=[];
    const snapshot=()=>JSON.stringify([frame,battleFrame,RNG_S,A.x,A.y,A.hp,B.x,B.y,B.hp,A._rig,B._rig,A.swing,
      A.facing,B.facing,projectiles.map(p=>[p.type,p.x,p.y,p.t]),domains.map(d=>[d.type,d.t]),particles.length]);
    for(let i=0;i<180;i++) {
      if(i===60)useSkill('q');
      if(i===120)useSkill('e');
      update();
      const before=snapshot();
      if(i%12===0){render();render();}
      if(snapshot()!==before) throw Error('render mutated state at '+i);
      trace.push(before);
    }
    setPaused(true);
    return trace;
  })()`);
  const canvas=await simulate('canvas');
  await boot();
  const webgl=await simulate('webgl');
  await gpu();
  for (let i=0;i<canvas.length;i++) assert.equal(webgl[i],canvas[i],'tick '+i);
  console.log('180 ticks match');
  await boot();
  const timing=await ev(`(()=>{
    settings.fps='30';titleTrain();startGame();
    let n=0;const fn=render;render=()=>{n++};last=1000;acc=0;nextPaint=0;
    for(let i=1;i<=120;i++)loopBody(1000+i*1000/60);
    render=fn;setPaused(true);
    const bf=battleFrame;
    for(let i=121;i<500;i++)loopBody(1000+i*1000/60);
    return [n,bf,battleFrame,Q_AUTO.level];
  })()`);
  console.log('render/logic/paused/level',timing);
  assert.ok(timing[0]===60&&timing[1]>=119&&timing[1]===timing[2]&&!timing[3]);
  await ev(`settings.backend='webgl';settings.monitor='detail';saveSettings()`);
  await boot();
  assert.equal(await ev('settings.backend+settings.fps+settings.monitor'),'webgl30detail');
  await ev(`titleTrain();openCharDrawer();closeCharDrawer();startGame();setPaused(true)`);
  await gpu();
  const skins=await ev(`(()=>{
    let n=0;
    for(const key of Object.keys(CHARACTER_SKINS)) for(const skin of CHARACTER_SKINS[key]){
      if (!characterSkinUnlocked(skin)) continue;
      equippedSkins[key]=skin.id;charKey=key;resetGame();state='play';
      for(let i=0;i<10;i++)update();
      render();n++;
    }
    setPaused(true);return n;
  })()`);
  console.log('skins',skins);
  assert.equal(skins,8);
  await gpu();
  await ev(`LAST_END={win:true,charKey:'gojo',r:{score:1234,secs:22,taken:.1}};openShare(false)`);
  await ev('shareSwapBg()');
  assert.ok(await ev("openLight();shareReady && document.getElementById('shareLightCanvas').width===1600"));
  await gpu();
  await ev('closeLight();closeShare()');
  for (const p2 of [false,true]){
    await boot();
    await ev(`titleBrawl();BRAWL.myRnd=BRAWL.foeRnd=false;BRAWL.myTeam=["gojo"];BRAWL.foeTeam=["yuji"];BRAWL_STAGE.pick="shinjuku";brawlSetP2(${p2});startBrawlWithTeams();render();setPaused(true)`);
    await gpu();
  }
  await boot();
  await ev("HuaiyuStory.start();HuaiyuStory.go('battle1')");
  await page.waitForTimeout(400);
  await ev("document.querySelector('.b-btn').click()");
  await page.waitForTimeout(600);
  assert.ok(await ev("HY_DUEL.on && state==='play'"));
  await gpu();
  await page.setViewportSize({width:480,height:850});
  await page.setViewportSize({width:1280,height:720});
  await gpu();
  assert.ok(await ev(`renderer.device.resources.budget=1;
    renderer.submit({},c=>c.drawImage(document.createElement('canvas'),0,0));
    !renderer.device && /budget/.test(renderer.error)`));
  await ev("renderer.init('auto')");
  if (/swiftshader|llvmpipe/i.test(await ev('renderer.hardware'))) assert.equal(await ev('!!renderer.device'),false);
  await ev("renderer.init('canvas');settings.backend='canvas';saveSettings()");
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:get.call(this,type,...args);};
  });
  await boot();
  assert.ok(await ev("renderer.init('webgl');titleTrain();startGame();render();!!renderer.error&&!renderer.device"));
  console.log('cards, multiplayer, story, resize, fallback OK');
}).catch(e=>{console.error(e);process.exitCode=1});
