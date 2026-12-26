// Run against either the source revision or this build. One browser at a time.
const {run,assert}=require('./browser.cjs');
const seconds=Number(process.env.SECONDS_PER_SAMPLE||30);
const repeats=Number(process.env.REPEATS||3);
const backend=process.env.BACKEND||'canvas';
const scenarios=(process.env.SCENES||'story,clash,gojo,higuruma,yuki').split(',');
run(async({page,boot,ev})=>{
  await page.setViewportSize({width:2048,height:1152});
  for (const scenario of scenarios) {
    const samples=[];
    for (let iteration=0;iteration<repeats;iteration++) {
      await boot();
      const story=['story','clash'].includes(scenario);
      await ev(`settings.quality='high';
        if(typeof renderer!=='undefined'){renderer.init('${backend}');renderer.timing=true;}
        ${story?'titleStart':'titleTrain'}();selectChar('${story?'gojo':scenario}');startGame();void 0`);
      await page.waitForTimeout(1300);
      const result=await page.evaluate(async({scenario,seconds})=>{
        const original=render, logic=update;
        const hasRenderer=typeof renderer!=='undefined';
        const dt=[],cpu=[],gpu=[],draws=[],uploads=[],vram=[],textures=[],tasks=[];
        const observer=new PerformanceObserver(list=>tasks.push(...list.getEntries().map(e=>e.duration)));
        observer.observe({type:'longtask'});
        let last=0,n=0,start=performance.now();
        render=function(...args){
          const now=performance.now();
          if (last) dt.push(now-last);
          last=now;
          original.apply(this,args);
          if (hasRenderer && renderer.device) {
            const s=renderer.monitor.stats(renderer);
            if (s.gpuMs!=null) gpu.push(s.gpuMs);
            draws.push(s.calls);uploads.push(s.uploads);vram.push(s.bytes);textures.push(s.textures);
          }
        };
        update=function(...args){
          const t=performance.now();
          logic.apply(this,args);
          cpu.push(performance.now()-t);
          n++;
        };
        // Re-trigger transient effects during long samples so idle time doesn't dominate.
        const begin=()=>{
          if(scenario==='clash') startDomainClash(true);
          else if(scenario!=='story') useSkill('r');
        };
        begin();
        let previous=start;
        while(performance.now()-start<seconds*1000){
          await new Promise(requestAnimationFrame);
          const now=performance.now();
          if((scenario==='story' && state!=='play') || (scenario!=='story' && now-previous>(scenario==='clash'?3800:scenario==='higuruma'?3500:8200))){
            resetGame();state='play';begin();previous=now;
          }
        }
        const elapsed=performance.now()-start;
        setPaused(true);
        render=original;update=logic;observer.disconnect();
        const pct=(arr,f)=>arr.length?arr.sort((a,b)=>a-b)[Math.ceil(arr.length*f)-1]:null;
        const avg=arr=>arr.length?arr.reduce((a,b)=>a+b,0)/arr.length:null;
        const p99=pct(dt,.99);
        return {seconds:elapsed/1000,backend:hasRenderer?(renderer.device?'webgl':'canvas'):'original',
          hardware:hasRenderer?renderer.hardware:null,scenario,width:cv.width,
          fps:(dt.length+1)*1000/elapsed,onePercentLow:1000/avg(dt.slice(-Math.ceil(dt.length*.01))),
          p95:pct(dt,.95),p99,peakMs:pct(dt,1),updatesPerSecond:n*1000/elapsed,updateMs:avg(cpu),
          gpuMs:avg(gpu),drawCalls:avg(draws),uploads:avg(uploads),textures:pct(textures,1),
          bytes:pct(vram,1),longTasks:tasks.length,error:document.getElementById('errBox')?.innerText||null};
      },{scenario,seconds});
      assert.equal(result.backend,backend);
      assert.ok(!result.error && result.fps>0);
      samples.push(result);console.log(JSON.stringify(result));
    }
    const median={},peak={};
    for(const name in samples[0]) if(typeof samples[0][name]==='number'){
      const sorted=samples.map(s=>s[name]).sort((a,b)=>a-b);
      median[name]=sorted[Math.floor(sorted.length/2)];peak[name]=sorted[sorted.length-1];
    }
    console.log(JSON.stringify({scenario,backend,median,peak}));
  }
}).catch(e=>{console.error(e);process.exitCode=1});
