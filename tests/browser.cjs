const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const url=process.env.GAME_URL||'http://127.0.0.1:8804/';
const file=pathToFileURL(path.resolve(__dirname,'../index.html')).href;
async function run(test) {
  const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
  const errors=[];
  try {
    const page=await browser.newPage({viewport:{width:1280,height:720}});
    page.on('pageerror',err=>errors.push(String(err)));
    page.on('console',msg=>{
      if (/WebGL: INVALID|GL_INVALID|unhandled/i.test(msg.text())) { console.error(msg.text()); errors.push(msg.text()); }
    });
    page.on('request',r=>{
      if (!/^(data|blob|file):/.test(r.url()) && new URL(r.url()).origin!==new URL(url).origin) errors.push(r.url());
    });
    const ev=code=>page.evaluate(code);
    const boot=async (address=url)=>{
      await page.goto(address);
      await page.waitForFunction(()=>window.XXJZBooting===false);
      await ev('settings.autoBattleFullscreen=false;settings.autoQuality=false;void 0');
    };
    await boot();
    await test({page,ev,boot,file,errors});
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
}
module.exports={run,assert,fs};
