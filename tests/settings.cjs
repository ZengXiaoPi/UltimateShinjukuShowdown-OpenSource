const {run,assert,fs}=require('./browser.cjs');
run(async({page,ev,boot})=>{
  if(process.env.SCREENSHOTS)fs.mkdirSync(process.env.SCREENSHOTS,{recursive:true});
  const open=async()=>{
    await ev("openKeys()");
    await page.locator('#ksNav [data-tab="display"]').click();
  };
  async function select(mode) {
    await page.locator('#backendSeg [data-backend="'+mode+'"]').click();
    assert.equal(await page.locator('#backendSeg [aria-pressed=true]').getAttribute('data-backend'),mode);
    const info=await ev(`[settings.backend,renderer.mode,!!renderer.device,!!renderer.software,document.getElementById('backendStatus').textContent]`);
    console.log(info);
    assert.equal(info[0],mode);
    assert.equal(info[1],mode);
    if (mode==='canvas') assert.ok(!info[2]);
    if (mode==='webgl') {assert.ok(info[2]);if(info[3])assert.match(info[4],/CPU 模拟/);}
    if (mode==='auto' && info[3]) assert.ok(!info[2]);
  }
  await open();
  await page.locator('[data-render=fps]').selectOption('120');
  await select('webgl');
  await page.waitForTimeout(250);
  if(process.env.SCREENSHOTS) await page.screenshot({path:process.env.SCREENSHOTS+'/settings.png'});
  await boot();
  assert.ok(await ev("settings.backend==='webgl' && settings.fps==='120' && !!renderer.device"));
  await ev("titleTrain();startGame();setPaused(true)");
  await open();
  await select('auto');
  await select('canvas');
  const frame=await ev('battleFrame');
  await select('webgl');
  assert.ok(await ev("!renderer.output.hidden && paused"));
  await select('canvas');
  assert.equal(await ev('battleFrame'),frame);
  assert.ok(await ev("renderer.output.hidden && paused"));
  await page.setViewportSize({width:844,height:390});
  await select('auto');
  await page.waitForTimeout(250);
  if(process.env.SCREENSHOTS) await page.screenshot({path:process.env.SCREENSHOTS+'/settings-small.png'});
  await ev('resetKeys()');
  assert.equal(await ev('renderer.mode'), 'canvas');
  await boot();
  assert.ok(await ev("settings.backend==='canvas' && !renderer.device"));
  console.log('backend buttons OK');
}).catch(e=>{console.error(e);process.exitCode=1});
