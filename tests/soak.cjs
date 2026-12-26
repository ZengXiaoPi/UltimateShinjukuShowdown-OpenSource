const {run,assert}=require('./browser.cjs');
run(async({page,ev})=>{
  const cdp=await page.context().newCDPSession(page);
  const target=Number(process.env.SOAK_SECONDS||1800)*1000;
  const cycles=Math.max(50,Number(process.env.CYCLES||50));
  await ev("renderer.init('webgl');settings.autoQuality=false;titleTrain();void 0");
  const start=Date.now();
  for(let i=0;i<cycles;i++) {
    await ev(`selectChar(CHAR_RAIL_ORDER[${i}%18]);startGame();void 0`);
    await page.waitForTimeout(Math.max(10,(start+target*(i+1)/cycles)-Date.now()));
    const stats=await ev(`(()=>{
      if (!renderer.device || document.getElementById('errBox')?.innerText) throw Error(renderer.error||'battle failed');
      pauseToSelect();
      return renderer.monitor.stats(renderer);
    })()`);
    if(i%5===0 || i===cycles-1){
      await cdp.send('HeapProfiler.collectGarbage');
      const dom=await cdp.send('Memory.getDOMCounters'),heap=await cdp.send('Runtime.getHeapUsage');
      console.log(JSON.stringify({cycle:i+1,elapsed:Date.now()-start,...dom,heap:heap.usedSize,...stats}));
      assert.ok(stats.bytes<=256*1048576);
    }
  }
}).catch(e=>{console.error(e);process.exitCode=1});
