const {run,assert,fs}=require('./browser.cjs');
run(async({ev,page,boot,file})=>{
  const dir=process.env.SCREENSHOTS;
  if (dir) fs.mkdirSync(dir,{recursive:true});
  async function capture(name) {
    if (!dir) return;
    const data=await ev('renderer.capture().toDataURL()');
    fs.writeFileSync(dir+'/'+name+'.png',Buffer.from(data.split(',')[1],'base64'));
  }
  const check=async()=>{
    const info=await ev(`({error:renderer.error,active:!!renderer.device,gl:renderer.device?.gl.getError(),
      box:document.querySelector('#errBox')?.innerText||'',calls:renderer.device?.calls,uploads:renderer.device?.uploads})`);
    assert.ok(info.active&&!info.gl&&!info.error&&!info.box,JSON.stringify(info));
    return info;
  };
  await ev("titleTrain();selectChar('gojo');startGame();setPaused(true);renderer.init('webgl');render()");
  await check();
  const keys=await ev('CHAR_RAIL_ORDER.filter(k=>CHARS[k])');
  assert.equal(keys.length,18);
  for (const key of keys) {
    const info=await ev(`(()=>{
      charKey='${key}';resetGame();state='play';setPaused(false);
      for(let i=0;i<75;i++)update();
      useSkill('r');
      for(let i=0;i<150;i++){
        update();
        if([4,42,95,149].includes(i))render();
      }
      setPaused(true);
      render();
      return [A.key,domains.map(d=>d.type),renderer.error];
    })()`);
    assert.equal(info[0],key);
    console.log(key,info[1],await check());
    await capture(key);
  }
  await ev(`setPaused(false);pauseToSelect();titleStart();selectChar("gojo");startGame();
    for(let i=0;i<90;i++)update();startDomainClash(true);
    for(let i=0;i<35;i++)update();render();setPaused(true);`);
  assert.ok(await ev('!!clash'));
  await check();
  await capture('clash');
  await ev('renderer.init("canvas");render();renderer.init("webgl");render()');
  await check();
  await ev("window.loss=renderer.device.gl.getExtension('WEBGL_lose_context');loss.loseContext()");
  await page.waitForFunction(()=>!renderer.device);
  await ev('loss.restoreContext()');
  await page.waitForFunction(()=>!!renderer.device);
  await check();
  await boot(file);
  await ev('titleTrain();startGame();render();setPaused(true)');
  assert.ok(await ev("state==='play' && !renderer.device"));
  console.log('clash, restoration, file OK');
}).catch(e=>{console.error(e);process.exitCode=1});
