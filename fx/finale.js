// 12.24 · 展示层独立于战斗随机流和回滚快照。
(function(){
'use strict';
if(typeof DIFFICULTIES==='undefined'||!DIFFICULTIES.abyss)return;
const key='xxjz.finale.v1',seen='xxjz.finale.abyss.completed.v1',ids=CHAR_RAIL_ORDER.slice(),$=s=>document.querySelector(s);
const {names,rules}=TitleArt;
const store=(k,v)=>{try{localStorage.setItem(k,v);return true}catch(e){return false}};
const read=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
let device=read(key+'.device');
if(!device){try{device=Array.from(window.crypto.getRandomValues(new Uint32Array(2)),v=>v.toString(36)).join('');}catch(e){/* Local counter namespace only, never used for authentication. */device=Date.now().toString(36).slice(-8)+Math.floor(Math.random()*4294967296).toString(36);}store(key+'.device',device);}
const integer=(v,m=1e8)=>Number.isSafeInteger(v)&&v>0&&v<=m?v:0;
// 每设备独立递增 [挑战,胜利]，只取同一设备最大值，避免同步重放和离线覆盖。
function combine(a,b){
  const out={v:1,rows:{},wear:0,at:0,reset:{}};
  // 每个角色单独记录重置代次；旧设备上传上一代的高分不能复活已删记录。
  const epoch=(src,id)=>integer(src.reset&&src.reset[id],Number.MAX_SAFE_INTEGER);
  for(const src of [a,b])if(src&&src.v===1&&src.rows)for(const id of ids){
    const n=epoch(src,id);if(n>(out.reset[id]||0))out.reset[id]=n;
  }
  for(const src of [a,b]){
    if(!src||src.v!==1||!src.rows)continue;
    if(integer(src.at,Number.MAX_SAFE_INTEGER)>out.at){out.at=src.at;out.wear=integer(src.wear,9);}
    for(const id of ids){
      const r=src.rows[id];if(!r||!r.n||epoch(src,id)!==(out.reset[id]||0))continue;
      const t=out.rows[id]||(out.rows[id]={n:{},score:0,time:0,hp:0,combo:0,clean:false});
      for(const d of Object.keys(r.n)){
        if(!/^[a-z0-9]{2,16}$/.test(d)||!Array.isArray(r.n[d]))continue;
        const prev=t.n[d]||[0,0],n=Math.max(prev[0],integer(r.n[d][0]));
        if(n)t.n[d]=[n,Math.max(prev[1],Math.min(n,integer(r.n[d][1])))];
      }
      t.combo=Math.max(t.combo,integer(r.combo));
      if(!Object.values(t.n).some(x=>x[1]))continue;
      t.score=Math.max(t.score,integer(r.score,1250));t.hp=Math.max(t.hp,integer(r.hp,10000));
      if(integer(r.time)&&(!t.time||r.time<t.time))t.time=r.time;
      t.clean=t.clean||r.clean===true;
    }
  }
  return out;
}
let saved;try{saved=JSON.parse(read(key))}catch(e){}
let data=combine(saved),run=null,earned=[],selected=ids[0],page=0,playing=false,failed=false;
function row(id){
  const r=data.rows[id]||{n:{}};let tries=0,wins=0;
  for(const x of Object.values(r.n)){tries+=x[0];wins+=x[1];}
  return {...r,tries,wins};
}
function counts(exclude=[]){const keep=ids.filter(k=>!exclude.includes(k));return [keep.filter(k=>row(k).wins).length,keep.filter(k=>row(k).clean).length]}
function unlocked(exclude=[]){return ids.map(() => true)}
function equipped(){return unlocked()[data.wear]?data.wear:0}
function merge(other){
  const joined=combine(data,other);
  if(JSON.stringify(data)!==JSON.stringify(joined)){data=joined;persist(false);}
  return data.at||Object.keys(data.rows).length||Object.keys(data.reset).length?data:null;
}
function persist(sync=true){
  failed=!store(key,JSON.stringify(data));
  if(sync&&window.ToyProfileSync)ToyProfileSync.archiveChanged();
  refreshMarks();if(typeof syncNickView==='function')syncNickView();
  if(panel.hasAttribute('open'))paint();
}
function valid(){return mode==='story'&&!NETG.on&&!replayOn&&!REW.on&&DIFF===DIFFICULTIES.abyss&&!window.sukunaStudioLocal;}
function rewind(){if(run){run.combo=run.best=0;run.last=-999}}
function begin(){
  leave();earned=[];
  if(valid()&&ids.includes(charKey))run={id:charKey,combo:0,best:0,last:-999};
}
function hit(amount){if(!run||amount<=0||(replayOn&&!REW.on)||mode!=='story')return;
  run.combo=frame-run.last<=90?run.combo+1:1;run.best=Math.max(run.best,run.combo);run.last=frame;
}
function leave(){if(run)finish(false)}
function finish(win){
  if(REW.on)return;
  const r=run;run=null;if(!r||!valid())return;
  const before=unlocked(),id=r.id,t=data.rows[id]||(data.rows[id]={n:{},time:0,hp:0,score:0,combo:0,clean:false});
  const n=t.n[device]||(t.n[device]=[0,0]);n[0]++;t.combo=Math.max(t.combo,r.best);
  if(win===true&&state==='win'&&sukuna&&sukuna.hp<=0){
    n[1]++;const score=battleScore(true),frames=Math.max(1,Math.round(score.secs*60));
    t.time=t.time?Math.min(t.time,frames):frames;t.score=Math.max(t.score,score.score);
    t.hp=Math.max(t.hp,Math.min(10000,Math.round(10000*gojo.hp/Math.max(1,gojo.maxHp))));
    t.clean=t.clean||BATTLE.taken===0;
  }
  earned=unlocked().map((v,i)=>v&&!before[i]?names[i]:'').filter(Boolean);selected=id;persist();
}
function mark(id){const r=row(id);return !r.wins?'':`<i class="dc-seal" style="color:${r.clean?'#ff8866':r.score>=1200?'#ffda72':'#dae4fa'}" title="五条悟难度 · ${r.clean?'无伤':r.score>=1200?'SSS':'已通关'}">${r.clean?'极':r.score>=1200?'金':'胜'}</i>`}
function refreshMarks(){document.querySelectorAll('#start .char-btn[data-c],#start .cd-card[data-c]').forEach(el=>{
  const old=el.querySelector('.dc-seal');if(old)old.remove();el.insertAdjacentHTML('beforeend',mark(el.dataset.c));
})}
// 现有昵称字段限 12 个 UTF-16 单位。只传枚举标识，不允许自定义称号文本。
const tags=' ①②③④⑤⑥⑦⑧⑨';
function wire(name){const i=equipped();return i?tags[i]+name.slice(0,11).replace(/[\uD800-\uDBFF]$/,''):name}
function badge(name){return name?Math.max(0,tags.indexOf(name[0])):0}
function display(name){const i=badge(name);return i?'「'+names[i]+'」'+name.slice(1):name}
function sideTitle(side){return side===ROOM.side?equipped():badge(ROOM.peerNick)}
function plain(name){return badge(name)?name.slice(1):name}
const active=new Set(),reduced=matchMedia('(prefers-reduced-motion: reduce)');let titleRAF=0;
function renderTitle(el,t,mode){
  renderer.ui.paint(el,c=>{c.clearRect(0,0,el.width,el.height);TitleArt.draw(c,el.titleID,t,el.width,el.height,mode)});
}
function tickTitles(now){
  titleRAF=0;active.forEach(el=>{
    if(!el.isConnected){active.delete(el);observer.unobserve(el);return}
    if(now-el.lastDraw<(el.compact?90:40))return;
    el.lastDraw=now;renderTitle(el,el.compact?now/1000+2:(now-el.born)/1000,el.compact?'compact':'full');
  });if(active.size)titleRAF=requestAnimationFrame(tickTitles);
}
const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
  entries.forEach(e=>{const el=e.target;
    if(!el.isConnected){observer.unobserve(el);active.delete(el)}
    else if(e.isIntersecting){el.born=performance.now();active.add(el)}else active.delete(el);
  });if(!titleRAF&&active.size)titleRAF=requestAnimationFrame(tickTitles);
}):{observe(el){renderTitle(el,0,'still')},unobserve(){}};
function mount(el,i,kind,locked=false){
  const old=el.querySelector('.dc-art');if(old&&old.titleID===i)return;
  if(old){active.delete(old);observer.unobserve(old);old.remove()}
  if(!i)return;
  const a=document.createElement('canvas');a.className='dc-art dc-'+kind;a.titleID=i;a.title=names[i];a.setAttribute('aria-label',names[i]);a.textContent=names[i];
  a.compact=kind==='lobby'||kind==='draft';a.width=a.compact?320:640;a.height=a.compact?105:210;a.lastDraw=-100;
  if(kind==='seat')el.insertBefore(a,el.querySelector('strong'));else el.appendChild(a);
  if(locked||reduced.matches)renderTitle(a,0,'still');else observer.observe(a);
}
function lobby(el,name){mount(el,badge(name),'lobby')}
function seat(el,side){mount(el,sideTitle(side),'seat')}
function draft(el,side){mount(el,sideTitle(side),'draft')}
function ink(c,x,y,i,w,t,mode){if(!i)return;const h=w*210/640;c.save();c.translate(x-w/2,y-h/2);TitleArt.draw(c,i,Math.max(t,0),w,h,reduced.matches?'still':mode);c.restore()}
function versus(c,w,t=2){ink(c,w*.24,206,sideTitle('A'),w*.32,t,'full');ink(c,w*.76,206,sideTitle('B'),w*.32,t,'full')}
let prizeTimer=0;
function dismissReward(){
  clearTimeout(prizeTimer);
  const el=$('#dc-prize');if(!el)return;
  el.remove();
}
function reward(){
  dismissReward();if(!earned.length)return;
  const fit=$('#sharePanel .share-fit'),box=document.createElement('div');
  const list=earned.splice(0).reverse();
  box.id='dc-prize';box.setAttribute('role','status');
  box.setAttribute('aria-label','新称号解锁：'+list.join('、'));
  const tag=document.createElement('b');tag.textContent='新称号解锁';box.appendChild(tag);
  box.style.setProperty('--prize-width',list.length===1?'360px':list.length===2?'286px':'218px');
  list.forEach(name=>{const slot=document.createElement('span'),id=names.indexOf(name);box.appendChild(slot);mount(slot,id,'unlock');slot.append(rules[id])});
  fit.appendChild(box);box.onclick=dismissReward;
  prizeTimer=setTimeout(dismissReward,list.includes(names[8])?6400:list.length>1?5200:4300);
}
const style=document.createElement('style');style.textContent=`
#dc-entry{display:block;pointer-events:auto;margin-top:5px;padding:5px 9px;background:#15111ff2;border:1px solid #94713e;border-left:2px solid #f2c575;color:#ffdb94;font:700 12px Microsoft YaHei;cursor:pointer;letter-spacing:.09em}
.dc-seal{position:absolute;z-index:6;left:3px;top:3px;background:#110d1aee;padding:2px;border:1px solid;font:700 11px serif;pointer-events:none;transform:rotate(-7deg)}
#dc-prize{position:absolute;z-index:5;left:50%;top:34%;transform:translate(-50%,-50%);display:flex;align-items:center;white-space:nowrap;padding:43px 12px 15px;background:linear-gradient(115deg,#251c32fa,#110e1efa);border:1px solid #98774c;border-top:2px solid #eac180;box-shadow:0 6px 20px #0008;cursor:pointer}
#dc-prize b{position:absolute;top:12px;left:0;right:0;text-align:center;letter-spacing:4px;font:700 20px/26px 'Microsoft YaHei',sans-serif;color:#ffda91}
#dc-prize b:before,#dc-prize b:after{content:'';display:inline-block;width:42px;height:1px;background:#957448;vertical-align:middle;margin:0 14px}
#dc-prize span{width:var(--prize-width);text-align:center;font:17px/24px 'Microsoft YaHei',sans-serif;color:#d9cfe7}
#dc-prize span+span{border-left:1px solid #584968}
#dc-prize canvas.dc-unlock{width:100%;margin:-6px auto 0}
@keyframes dcPrizeIn{from{opacity:0;transform:translate(-50%,-56%)}}
@media(prefers-reduced-motion:no-preference){#dc-prize{animation:dcPrizeIn .22s ease-out}}
#dc-log,#dc-film{box-sizing:border-box;position:fixed;inset:0;margin:auto;padding:0;color:#f3eada;z-index:2147483600;max-width:none;max-height:none;box-shadow:0 14px 90px #000b}
#dc-log:not([open]),#dc-film:not([open]),#dc-layer[hidden],#dc-rescue[hidden]{display:none!important}#dc-film::backdrop{background:#05040bd9}
#dc-layer{position:fixed;top:0;left:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;background:#05040bd9;z-index:2147483600;pointer-events:auto}
#dc-layer #dc-log{position:relative;top:auto;bottom:auto;left:auto;right:auto;max-width:98%;max-height:98%;margin:0;pointer-events:auto;box-shadow:none;z-index:1}
#dc-rescue{position:absolute;z-index:2;left:50%;top:50%;transform:translate(-50%,-50%);padding:14px;background:#ffdb99;color:#22192c;border:none;font-size:15px;touch-action:manipulation}
@media(max-width:540px){#dc-log header,#dc-log nav{flex-wrap:wrap}#dc-log nav .push{display:none}#dc-log footer button{padding:5px}#dc-log footer span{display:none}}
#dc-log{width:92vw;max-width:1800px;height:89vh;max-height:1090px;background:linear-gradient(120deg,#21192f,#110e1c 55%,#191324);border:1px solid #957448;font:16px/1.4 'Microsoft YaHei',sans-serif;display:flex;flex-flow:column;overflow:hidden;text-align:left}
#dc-log *{box-sizing:border-box}#dc-log header,#dc-log nav,#dc-log footer{display:flex;align-items:center;gap:10px;padding:10px 18px;flex:none}#dc-log header{border-bottom:1px solid #564637}#dc-log h2{font:bold 23px SimSun,serif;letter-spacing:.12em;margin:0;color:#ffdb99}#dc-log small{font-size:12px;color:#aea5bb}#dc-log button,#dc-film button,#dc-watch{font:inherit;cursor:pointer;color:#ddd4e7;border:1px solid #61516e;background:#211d2d;padding:6px 12px;border-radius:2px;touch-action:manipulation}
#dc-log button.on,#dc-log button:hover,#dc-watch{color:#ffe1a5;border-color:#d2ac6b;background:#352a23}#dc-log button:disabled{cursor:default;background:#171520;border-color:#393340;color:#a697b1}#dc-log nav{padding:8px 18px}#dc-log footer{background:#0909108c;border-top:1px solid #393043;color:#b6abbd;font-size:12px}#dc-log .push{margin-left:auto}#dc-log main{flex:1;min-height:0;display:flex;gap:14px;padding:0 18px 12px}#dc-log .dc-list,#dc-log article,#dc-log .dc-awards{overflow:auto;scrollbar-width:thin;touch-action:pan-y;overscroll-behavior:contain}
#dc-log{font-size:clamp(14px,1.16vw,22px);--pad:1.45em}
#dc-log header,#dc-log footer{padding:.8em var(--pad);gap:.7em}#dc-log header{background:linear-gradient(100deg,#34253c,#191427 60%);border-top:3px solid #d8ac68}
#dc-log h2{font-size:1.8em}#dc-log h2:before{content:'◇';font:normal .8em serif;margin-right:.45em}#dc-log small{font-size:.87em}#dc-log footer{font-size:.88em}#dc-log b{color:#ffda96;font-variant-numeric:tabular-nums}
#dc-log nav{padding:.85em var(--pad);gap:.8em}#dc-log nav button{padding:.48em 1.4em;border-color:transparent;background:none;color:#c5b9db;font-weight:bold}#dc-log nav button.on{color:#ffe0a6;border-color:#987344;background:#392a30;box-shadow:inset 0 -2px #f5cb80}
#dc-log main{padding:0 var(--pad) 1.1em;gap:1.25em}#dc-log .dc-list{width:43%;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(9,minmax(3em,1fr));gap:.42em}
#dc-log .dc-list button{display:flex;position:relative;align-items:center;padding:0 .7em 0 0;gap:.5em;text-align:left;background:#211b31;border-color:#423752;overflow:hidden;font-weight:bold;line-height:1.2}
#dc-log .dc-list button:hover{border-color:#9179ac}#dc-log .dc-list button.on{background:linear-gradient(105deg,#573f35,#342637);border-color:#edbf73;box-shadow:inset -3px 0 #edbf73}
#dc-log .dc-list img{width:32%;height:100%;object-fit:cover;object-position:50% 21%;mask-image:linear-gradient(90deg,#000 70%,transparent);-webkit-mask-image:linear-gradient(90deg,#000 70%,transparent)}
#dc-log .dc-list b{margin-left:auto;font:700 .9em SimSun,serif}#dc-log .dc-list b:not(:empty){padding:.17em;border:1px solid}
#dc-log article{flex:1;min-width:0;display:flex;flex-direction:column;background:#151221;border:1px solid #493957}
#dc-log .dc-cover{position:relative;isolation:isolate;overflow:hidden;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;flex:1 0 10em;padding:1em 1.6em;background:linear-gradient(110deg,#241d36,#42314a);border-bottom:2px solid #b79256}
#dc-log .dc-cover img{position:absolute;z-index:-2;right:0;top:0;width:76%;height:100%;object-fit:cover;object-position:center 22%}
#dc-log .dc-cover:before{content:'';position:absolute;left:0;right:0;top:0;bottom:0;z-index:-1;background:linear-gradient(95deg,#171223 25%,#1b1627da 37%,transparent 72%),linear-gradient(transparent 72%,#110b1d99)}
#dc-log .dc-cover small,.dc-number{font:bold .82em monospace;color:#eac486;letter-spacing:.14em}#dc-log article h3{font:900 2.4em/1.25 'Microsoft YaHei',sans-serif;margin:.3em 0;text-shadow:0 2px 7px #000}
#dc-log .dc-cover em{font:normal .9em 'Microsoft YaHei';color:#e5daef;border:1px solid #806889;background:#181123cc;padding:.25em .75em}#dc-log .dc-cover em.done{color:#ffdc96;border-color:#b58b4f}
#dc-log .dc-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px;background:#3a3049;flex:1.1 0 16em}
#dc-log .dc-line{background:linear-gradient(120deg,#221c31,#191526);display:flex;flex-direction:column;justify-content:center;color:#bcb0d0;padding:.6em 1.55em;font-size:.94em}#dc-log .dc-line b{font:700 1.52em/1.25 Consolas,'Microsoft YaHei',sans-serif;color:#f2edff;margin-top:.17em}#dc-log .dc-line:first-child b{color:#ffda96}
#dc-log footer button{background:transparent;border-color:#514660;color:#c9bbd7}#dc-log .dc-awards{display:grid;width:100%;gap:1em;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(2,minmax(13em,1fr))}
#dc-film{background:#030307;border:0;width:100vw;height:100vh;overflow:hidden}#dc-film canvas{width:100%;height:100%;object-fit:contain}#dc-film button{position:absolute;right:4%;bottom:6%;font:13px Microsoft YaHei;background:#0b0815b8;color:#fff;border-color:#fff6;padding:9px 18px}#dc-film small{position:absolute;left:5%;bottom:7%;color:#b9b1be;font:12px Microsoft YaHei}
@media(max-height:450px),(max-width:700px){#dc-log{font-size:12px;height:96vh;width:97vw}#dc-log header,#dc-log nav,#dc-log footer{padding:5px 9px;gap:5px}#dc-log button{padding:4px 7px}#dc-log main{gap:7px;padding:0 9px 6px}#dc-log h2{font-size:17px}#dc-log small,#dc-log footer{font-size:10px}#dc-log .dc-list button{min-height:35px}#dc-log img{width:22px;height:27px}#dc-log article{padding:5px 10px}#dc-log article h3{font-size:16px;margin:3px 0}#dc-log .dc-line{padding:3px 0}#dc-log .dc-awards strong{font-size:14px}#dc-log .dc-awards button{min-height:44px}}
@media(max-width:540px){#dc-log .dc-list,#dc-log .dc-awards{grid-template-columns:1fr}#dc-log .dc-list{width:36%}#dc-log header small{display:none}#dc-log nav{flex-wrap:wrap}}
canvas.dc-art{display:block;background:none;border:0;box-shadow:none;border-radius:0;aspect-ratio:auto;height:auto;max-width:100%;pointer-events:none;margin:auto}
#friendList .fr-room-main{grid-template-columns:minmax(0,1fr) auto;align-items:center}
#friendList .fr-room-main strong{grid-column:1}
#friendList .fr-room-main small{grid-column:1/-1;grid-row:2}
#friendList .dc-lobby{grid-column:2;grid-row:1;width:calc(125 * var(--u));margin:calc(-7 * var(--u)) auto}
#friendRoom .fr-seat{min-width:0}#friendRoom .dc-seat{width:calc(185 * var(--u));margin:calc(-6 * var(--u)) auto}
#draftBar .dc-draft{width:104px;margin:-4px auto -5px}
#dc-log .dc-award{min-width:0;position:relative;display:flex;flex-direction:column;align-items:center;padding:.85em;border:1px solid #514263;background:radial-gradient(ellipse at center,#2c233f,#171322 76%)}
#dc-log .dc-award.worn{border-color:#ffd579;background:radial-gradient(ellipse at center,#493343,#251c25 80%)}
#dc-log .dc-number{display:flex;width:100%;justify-content:space-between;color:#aba0bd}#dc-log .worn .dc-number{color:#ffda96}
#dc-log .dc-award button[data-preview]{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;border:0;background:none;padding:0;width:100%;min-height:0}
#dc-log .dc-award button[data-preview]:hover small{color:#ffe2a5}#dc-log .dc-award small{font-size:.94em;color:#d2c6e1;margin:.4em 0 .85em}
#dc-log .dc-award button[data-wear]{width:70%;padding:.32em;font-size:.94em}
#dc-log .dc-award .dc-art{width:100%;max-height:12vh;object-fit:contain;margin:auto}.dc-award.locked canvas{filter:grayscale(1);opacity:.68}
#dc-preview{position:absolute;inset:0;top:0;left:0;right:0;bottom:0;background:#080714f7;display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:5}
#dc-preview canvas{width:600px;max-width:93%;max-height:48vh;object-fit:contain;margin:0 auto}
@media(max-width:1100px),(max-height:660px){#dc-log{width:96vw;height:95vh;--pad:1em}#dc-log .dc-list{grid-template-rows:repeat(9,minmax(2.45em,1fr))}#dc-log .dc-awards{gap:.6em}#dc-log .dc-award{padding:.55em}}
@media(max-width:850px),(max-height:520px){#dc-log{font-size:12px}#dc-log .dc-awards{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:none;grid-auto-rows:minmax(11em,1fr)}#dc-log .dc-award .dc-art{width:225px;max-height:60px}#dc-log .dc-cover{flex-basis:8em}#dc-log .dc-stats{flex-basis:11em}#dc-log .dc-line{padding:.35em .85em}#dc-log .dc-line b{font-size:1.25em}#dc-log .dc-list{grid-template-columns:1fr;width:30%;grid-auto-rows:3em;grid-template-rows:none}#dc-log .dc-list img{width:31%;height:100%}#dc-log .dc-cover img{width:76%;height:100%}#dc-log article h3{font-size:1.65em}#dc-log article{padding:0}#dc-log header small{display:none}}
@media(max-width:540px){#dc-log .dc-list{width:35%}#dc-log .dc-list button{padding:0 .3em 0 0;gap:.2em;font-size:11px}#dc-log .dc-list img{width:25%}#dc-log .dc-cover{justify-content:flex-end;flex-basis:13em;padding:.7em}#dc-log .dc-cover img{width:100%}#dc-log .dc-cover:before{background:linear-gradient(transparent,#120d20 95%)}#dc-log .dc-stats{grid-template-columns:1fr}#dc-log .dc-awards{grid-template-columns:1fr}#dc-log footer{flex-wrap:wrap}#dc-log nav button{padding:.35em .65em}}
#dc-log header{justify-content:flex-start;position:relative}
#dc-log header [data-action=film]{position:relative;margin-left:1.1em;padding:0 1.3em;height:2.65em;min-height:36px;background:none;border:0;box-shadow:none;color:#dfc9a7;white-space:nowrap}
#dc-log header [data-action=film]:before{content:'';position:absolute;left:0;top:26%;height:48%;width:1px;background:#80664d}
#dc-log header svg{vertical-align:-.16em;width:1.18em;height:1.18em;margin-right:.5em}
#dc-log header [data-action=film]:hover{color:#fff1cf}
#dc-log footer{padding-top:.35em;padding-bottom:.35em;padding-right:max(var(--pad),env(safe-area-inset-right,0px))}
#dc-log footer [data-action=exit]{display:flex;align-items:center;justify-content:center;flex:none;min-width:96px;min-height:40px;padding:.52em 1.6em;margin-left:1em;color:#291c23;background:linear-gradient(115deg,#ffdfa3,#d6a366);border:0;border-radius:0;clip-path:polygon(10px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px);font:bold 1.15em 'Microsoft YaHei',sans-serif;letter-spacing:.1em}
#dc-log footer [data-action=exit] svg{width:1.22em;height:1.22em;margin-right:.55em}
#dc-log footer [data-action=exit]:hover{filter:brightness(1.1)}#dc-log footer [data-action=exit]:active{filter:brightness(.87)}
@media(max-height:520px){#dc-log header{padding-top:1px;padding-bottom:1px}#dc-log footer{padding-top:3px;padding-bottom:3px}}
@media(max-width:760px){#dc-log footer>span:not(:only-child){max-width:31%;line-height:1.25}#dc-log footer [data-action=exit]{margin-left:4px;min-width:84px}}
@media(max-width:540px){#dc-log footer .push{display:none}#dc-log footer [data-action=exit]{margin-left:auto}}
@media(min-width:851px) and (min-height:521px){
 #dc-log .dc-list{grid-template-rows:repeat(9,minmax(2.2em,1fr));gap:.34em}
 #dc-log .dc-awards{grid-template-rows:repeat(2,minmax(11.55em,1fr))}
 #dc-log .dc-cover{flex-basis:8.5em}#dc-log .dc-stats{flex-basis:14em}
 #dc-log .dc-line{padding:.4em 1.4em}
}
@media(max-height:450px){#friendRoom .dc-seat{width:calc(145 * var(--u))}#dc-log .dc-cover{flex-basis:6.6em}#dc-log .dc-stats{flex-basis:10.4em}#dc-log .dc-line{padding:.2em .85em}}
#dc-log .dc-awards.dc-exclusive{grid-template-columns:1fr;grid-template-rows:minmax(12em,1fr);max-width:52em;margin:auto;height:100%}
#dc-log .dc-exclusive .dc-award{background:radial-gradient(ellipse at 50% 48%,#1a3570,#090c21 74%);border-color:#5796c8;color:#c5eaff}
#dc-log .dc-exclusive .dc-art{width:100%;max-width:640px;max-height:26vh;margin:0}
#dc-log .dc-exclusive .dc-number{color:#b4e6ff}#dc-log .dc-exclusive button[data-wear]{max-width:18em}
@media(max-width:850px){#dc-log nav button{padding:.34em .55em}#dc-log nav .push{display:none}#dc-log .dc-exclusive .dc-art{max-height:21vh}}
`;
document.head.appendChild(style);
// 不用原生模态层：部分 WebView 仅显示 backdrop 时会锁住整页输入。
const layer=document.createElement('div'),panel=document.createElement('div'),rescue=document.createElement('button');
layer.id='dc-layer';layer.hidden=true;panel.id='dc-log';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','决战档案');
rescue.id='dc-rescue';rescue.hidden=true;rescue.textContent='档案显示异常 · 返回主界面';layer.appendChild(panel);layer.appendChild(rescue);document.body.appendChild(layer);
function checkPanel(){
  if(layer.hidden||playing)return;
  rescue.hidden=true;
  const back=panel.querySelector('[data-action=exit]'),r=back&&back.getBoundingClientRect(),s=getComputedStyle(panel);
  if(!r||!r.width||!r.height||s.visibility==='hidden'||+s.opacity===0||s.pointerEvents==='none'||r.right<1||r.left>=innerWidth||r.top>=innerHeight||r.bottom<1)rescue.hidden=false;
}
function closePanel(){
  layer.hidden=true;panel.removeAttribute('open');panel.open=false;rescue.hidden=true;
  if('inert' in wrapNode)wrapNode.inert=wasInert;
  entry.focus();
}
const wrapNode=$('#wrap');let wasInert=false;
rescue.onclick=closePanel;layer.onclick=e=>{if(e.target===layer&&!playing)closePanel()};
window.addEventListener('resize',()=>{if(!layer.hidden)requestAnimationFrame(checkPanel)});
const show=el=>{if(el.hasAttribute('open'))return;try{if(el.showModal){el.showModal();if(el.hasAttribute('open'))return;}}catch(e){}el.setAttribute('open','');el.style.position='fixed';el.style.top=el.style.left='50%';el.style.transform='translate(-50%,-50%)';el.style.margin='0';el.style.zIndex='2147483645';};
const hide=el=>{try{if(el.close)el.close();}catch(e){}el.removeAttribute('open');};
function time(f){const n=Math.round(f*100/60),pad=x=>String(x).padStart(2,'0');return pad(Math.floor(n/6000))+':'+pad(Math.floor(n/100)%60)+'.'+pad(n%100)}
function askReset(all){
  const targets=all?ids:[selected],before=unlocked(),after=unlocked(targets);
  const lost=names.filter((name,i)=>before[i]&&!after[i]);
  const msg=document.createElement('div');msg.id='dc-confirm';msg.setAttribute('role','alertdialog');msg.setAttribute('aria-modal','true');
  msg.style.cssText='position:absolute;inset:0;z-index:9;background:#08070de8;display:flex;justify-content:center;align-items:center;padding:10px';
  msg.innerHTML=`<section style="width:420px;max-width:100%;max-height:100%;overflow:auto;background:#201923;border:1px solid #b88462;padding:16px;line-height:1.65"><strong style="font-size:17px;color:#ffd391">${all?'重置全部角色成绩？':'删除「'+CHARS[selected].name+'」的成绩？'}</strong><p>将清除${all?'全部 18 名角色':'该角色所有皮肤共用'}的五条悟难度战绩和挑战次数。此操作不可撤销，且只影响本机记录。</p><p style="color:#ffae97">${lost.length?'将重新锁定：'+lost.join('、')+'。':'不会影响已解锁的称号。'}</p><div style="display:flex;justify-content:flex-end;gap:10px"><button data-action="cancel">取消</button><button style="color:#ff9d8a;border-color:#a9564a" data-action="confirm">${all?'确认重置全部':'确认删除'}</button></div></section>`;
  panel.appendChild(msg);msg.querySelector('button').focus();
  msg.onclick=e=>{e.stopPropagation();const action=e.target.dataset.action;
    if(action==='cancel')return msg.remove();if(action!=='confirm')return;
    try{data=combine(data,JSON.parse(read(key)||'null'))}catch(e){/* 损坏的旧档不阻止重置 */}
    for(const id of targets){delete data.rows[id];data.reset[id]=Math.max(Date.now(),(data.reset[id]||0)+1)}
    if(data.wear!==9&&(all||data.wear!==equipped())){data.wear=0;data.at=Math.max(Date.now(),data.at+1)}
    earned=[];persist();
  };
}
function paint(){
  const [wins,clean]=counts(),wear=equipped(),available=unlocked(),r=row(selected),list=panel.querySelector('main section'),scroll=list?list.scrollTop:0;
  const line=(k,v)=>`<div class="dc-line">${k}<b>${v}</b></div>`;
  const records=`<section class="dc-list">${ids.map(id=>{const a=row(id);return `<button data-hero="${id}" class="${selected===id?'on':''}"><img src="${selKardUrl(id)}" alt="">${CHARS[id].name}<b style="color:${a.clean?'#ff9575':a.score>=1200?'#ffdc85':'#c9cadc'}">${a.clean?'极':a.wins?(a.score>=1200?'金':'胜'):''}</b></button>`}).join('')}</section>
    <article><div class="dc-cover"><img alt="" src="${selKardUrl(selected)}"><small>SHINJUKU　/　${String(ids.indexOf(selected)+1).padStart(2,'0')}</small><h3>${CHARS[selected].name}</h3><em class="${r.wins?'done':''}">${r.clean?'极 · 无伤通关':r.wins?'已通关':r.tries?'未通关':'未挑战'}</em></div><div class="dc-stats">${line('最高评分',r.wins?r.score+' · '+rankOf(r.score)[0]:'—')}${line('最快通关',r.time?time(r.time):'—')}${line('最高剩余生命',r.wins?(r.hp/100).toFixed(1)+'%':'—')}${line('最高连击',r.combo?'× '+r.combo:'—')}${line('累计挑战',r.tries)}${line('累计通关',r.wins)}</div></article>`;
  const awards=`<section class="dc-awards ${page===2?'dc-exclusive':''}">${names.map((s,i)=>!i||(i===9)!==(page===2)?'':`<div class="dc-award ${available[i]||i===9?'':'locked'} ${wear===i?'worn':''}"><button data-preview="${i}" aria-label="预览${s}"><small>${rules[i]}${!available[i]&&i<=5?' · '+wins+'/'+[0,1,3,6,12,18][i]:i===8?' · '+clean+'/18':''}</small></button><button data-wear="${i}" ${available[i]?'':'disabled'} class="${wear===i?'on':''}">${wear===i?'卸下':available[i]?'装备':'未解锁'}</button></div>`).join('')}</section>`;
  panel.innerHTML=`<header><h2>决战档案</h2><small>五条悟难度　/　新宿决战</small><button data-action="film"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="none" stroke="currentColor"/><path fill="currentColor" d="M8 5.8L14 10 8 14.2Z"/></svg>重看开场</button></header><nav><button data-tab="0" class="${page?'':'on'}">角色记录</button><button data-tab="1" class="${page===1?'on':''}">成就称号 ${available.slice(1,9).filter(Boolean).length}/8</button><button data-tab="2" class="${page===2?'on':''}">专属称号</button><b class="push">突破 ${wins}/18　无伤 ${clean}/18</b></nav><main>${page?awards:records}</main><footer><span>${failed?'设备存储不可用，本次记录暂存于内存':page?'称号可跨角色佩戴，不增加战斗属性。':'仅统计五条悟难度　·　胜 通关 / 金 SSS / 极 无伤'}</span><b class="push">${wear?'佩戴中 · '+names[wear]:'未佩戴称号'}</b><button type="button" data-action="exit" aria-label="退出决战档案"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 5L3 12l7 7M4 12h12q5 0 5-5V5" fill="none" stroke="currentColor" stroke-width="2"/></svg>返回</button></footer>`;
  if(!page){const footer=panel.querySelector('footer');footer.firstChild.textContent=failed?'设备存储不可用':'胜 · 通关　金 · SSS　极 · 无伤';
    footer.insertAdjacentHTML('afterbegin',`<button data-action="erase" ${r.tries?'':'disabled'}>删除本角色成绩</button><button data-action="reset" style="color:#ff988e" ${Object.keys(data.rows).length?'':'disabled'}>重置全部成绩</button>`);
    if(innerWidth<650)footer.querySelector('span').hidden=!failed;
  }
  if(page)panel.querySelectorAll('[data-preview]').forEach(el=>{const i=+el.dataset.preview;el.insertAdjacentHTML('beforebegin',`<div class="dc-number">${i===9?'专属称号 · 唯我独尊':'NO. 0'+i}<span>${wear===i?'◆ 佩戴中':available[i]?'已获得':'未解锁'}</span></div>`);mount(el,i,'tile',i!==9&&!available[i]);el.prepend(el.lastChild)});
  panel.querySelector('main section').scrollTop=scroll;
  let cloudReady=false;try{const api=window.ToyProfileSync;cloudReady=api&&typeof api.openArchive==='function'&&api.ready();}catch(e){}
  if(cloudReady){
    panel.querySelector('nav b').insertAdjacentHTML('beforebegin','<button type="button" data-action="sync">同步云档</button>');
    const note=panel.querySelector('header small');note.style.display='block';note.style.fontSize='.68em';note.style.whiteSpace='normal';note.setAttribute('role','status');cloudLabel();
  }
}
let manualSync=false;
window.addEventListener('xxjz-author-preview-change',()=>{if(panel.open&&!$('#dc-confirm')&&!$('#dc-preview'))paint()});
function cloudLabel(){const btn=panel.querySelector('[data-action="sync"]');if(!btn)return;const api=window.ToyProfileSync;let t=0,status='本机记录';try{if(api&&typeof api.archiveTime==='function')t=api.archiveTime();if(api&&typeof api.archiveStatus==='function')status=api.archiveStatus();}catch(e){status='云档状态暂不可用';}btn.disabled=manualSync;
  const date=t?new Date(t):null,pad=n=>String(n).padStart(2,'0');const last=date?'上次同步 '+(date.getMonth()+1)+'/'+date.getDate()+' '+pad(date.getHours())+':'+pad(date.getMinutes()):'尚无成功同步记录';
  let backup='';try{if(api&&typeof api.backupStatus==='function')backup=api.backupStatus()}catch(e){}
  panel.querySelector('header small').textContent=(manualSync?'正在同步':status==='等待读取'?'本机记录':status)+' · '+last+(backup?' · '+backup:'');
}
window.addEventListener('xxjz-archive-status',()=>{if(panel.hasAttribute('open'))cloudLabel();});
panel.addEventListener('cancel',e=>{const v=$('#dc-preview');if(v){e.preventDefault();v.remove()}});
panel.onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;
  if(d.action==='unpreview'){b.parentNode.remove();if(page===2)paint();return}
  if(d.preview){const i=+d.preview,v=document.createElement('div');v.id='dc-preview';v.innerHTML=`<b>${rules[i]} · ${unlocked()[i]?'已解锁':'未解锁 · 仅预览'}</b><div></div><button data-action="unpreview">返回称号</button>`;panel.appendChild(v);mount(v.querySelector('div'),i,'zoom');v.querySelector('button').focus();return}
  if($('#dc-confirm'))return;
  if(d.action==='sync'){if(manualSync)return;manualSync=true;cloudLabel();Promise.resolve().then(()=>ToyProfileSync.manualSync?ToyProfileSync.manualSync():ToyProfileSync.openArchive()).then(()=>{manualSync=false;cloudLabel();},()=>{manualSync=false;cloudLabel();panel.querySelector('header small').textContent='云档暂不可用 · 正在显示本机记录';});return;}
  if(d.action==='erase'||d.action==='reset')return askReset(d.action==='reset');
  if(d.action==='exit')return closePanel();if(d.action==='film')return play(false);
  if(d.wear){const i=+d.wear;if(!unlocked()[i])return;data.wear=equipped()===i?0:i;data.at=Math.max(Date.now(),data.at+1);persist();return;}
  if(d.hero)selected=d.hero;if(d.tab!==undefined)page=+d.tab;paint();
  if(d.tab!==undefined)panel.querySelector('main section').scrollTop=0;
};
const entry=document.createElement('button');entry.id='dc-entry';entry.textContent='◆ 决战档案';entry.onclick=()=>{
  if(!layer.hidden||playing)return;
  page=0;wasInert=!!wrapNode.inert;
  try{
    paint();panel.setAttribute('open','');panel.open=true;layer.hidden=false;
    if('inert' in wrapNode)wrapNode.inert=true;
    const b=panel.querySelector('.dc-list .on');if(b)b.focus();
    checkPanel();requestAnimationFrame(checkPanel);
  }catch(err){console.warn('archive display',err);panel.textContent='';layer.hidden=false;panel.setAttribute('open','');panel.open=true;rescue.hidden=false;rescue.focus()}
};$('.title-release').appendChild(entry);
const watch=document.createElement('button');watch.id='dc-watch';watch.type='button';watch.textContent='重看开场 · 时机已至';watch.onclick=()=>play(false);$('#optHideSubtitles').closest('label').insertAdjacentElement('afterend',watch);
window.Dec24={begin,leave,hit,finish,mark,merge,wire,display,plain,lobby,seat,draft,versus,reward,dismissReward,firstAbyss,rewind,archiveIds:ids.slice(),playing:()=>playing};
window.Dec24.winningIds=()=>ids.filter(id=>row(id).wins>0);
window.Dec24.titleMask=()=>unlocked().slice(1,9).reduce((m,v,i)=>v?m|(1<<i):m,0);
refreshMarks();syncNickView();
// 开场只拍一次背景，镜头运动和碎字都在独立画布中完成。
const film=document.createElement('dialog');film.id='dc-film';film.setAttribute('aria-label','时机已至');
film.innerHTML='<canvas width="1280" height="720"></canvas><small>轻触画面开启音效</small><button type="button">跳过　»</button>';document.body.appendChild(film);
const canvas=film.querySelector('canvas'),hint=film.querySelector('small');
let c=canvas.getContext('2d');
const clamp01=x=>Math.min(1,Math.max(0,x)),ease=x=>1-Math.pow(1-clamp01(x),3);
let raf=0,auto=false,scene,letter,last=-1,prevMusic=null,voice=null,resume=false,completed=false,afterFilm=null;
let introPending=false;
function firstAbyss(next){
  const cloud=window.ToyProfileSync;
  if(completed||read(seen)==='1'||(cloud&&cloud.hasIntro()))return false;
  if(introPending)return true;
  if(cloud&&!cloud.introRead()&&!NETG.on&&!ROOM.channel&&(cloud.ready()||(window.XXJZToyStartup&&document.body.dataset.publication==='bilibili-toy'))){
    introPending=true;
    const current=selectedDiffKey,screen=state;
    // 云档只用于免重看。读取失败或过慢时按首次观看处理，不取消后台同步。
    const load=Promise.resolve().then(()=>cloud.ready()?null:window.XXJZToyStartup)
      .then(()=>cloud.sync(true,true)).catch(()=>false);
    let timer;Promise.race([load,new Promise(resolve=>{timer=setTimeout(resolve,1500)})]).then(()=>{
      clearTimeout(timer);introPending=false;
      if(state!==screen||NETG.on||ROOM.channel||trainIntent||selectedDiffKey!==current||playing)return;
      if(completed||read(seen)==='1'||cloud.hasIntro()){next();return;}
      afterFilm=next;play(true);
    });return true;
  }
  if(!playing&&!NETG.on&&!ROOM.channel){afterFilm=next;play(true)}
  return true;
}
function end(finished=false){
  if(!playing)return;playing=false;cancelAnimationFrame(raf);hide(film);
  if(voice){voice.onended=voice.onerror=voice.onplaying=voice.onwaiting=null;voice.pause();voice.remove();voice=null;}resume=false;
  const next=afterFilm;afterFilm=null;
  if(auto&&finished){completed=true;store(seen,'1');if(window.ToyProfileSync)ToyProfileSync.introCompleted();}
  if(letter){letter.className='';document.body.appendChild(letter);letter.removeAttribute('style');letter.querySelector('.word').removeAttribute('style')}
  film.classList.remove('oldOmen');scene=letter=null;
  if(prevMusic){if(state==='start'&&!NETG.on)bgmPlay(prevMusic);prevMusic=null;}
  if(auto&&!finished&&!NETG.on)titleToast('演出未完成，请重新选择五条悟难度');
  window.dispatchEvent(new Event('dec24-done'));
  if(finished&&next)next();
}
function skip(){if(!auto)end()}
film.querySelector('button').onclick=skip;film.oncancel=e=>{e.preventDefault();skip()};
window.addEventListener('keydown',e=>{
  if(playing||panel.hasAttribute('open')){
    if(e.key==='Escape'){e.preventDefault();if($('#dc-preview'))$('#dc-preview').remove();else if($('#dc-confirm'))$('#dc-confirm').remove();else playing?skip():closePanel()}
    else if(playing&&(e.key==='Enter'||e.key===' ')){e.preventDefault();if(auto&&voice&&voice.paused)startVoice();else skip()}
    e.stopImmediatePropagation();
  }
},true);
function prompt(s){hint.hidden=false;hint.textContent=s;}
function startVoice(){const v=voice;if(!v)return;const p=v.play();if(p)p.catch(()=>{if(voice===v)prompt('轻触画面开始 · 原声演出')});}
canvas.onclick=()=>{if(voice&&voice.paused)startVoice()};hint.style.pointerEvents='none';
document.addEventListener('visibilitychange',()=>{if(!voice)return;if(document.hidden){resume=!voice.paused;voice.pause()}else if(resume){resume=false;startVoice()}});
function text(s,x,y,size,color,opacity=1,gap=0){
  c.save();c.globalAlpha*=clamp01(opacity);c.fillStyle=color;c.font=`900 ${size}px KaiTi,STKaiti,SimSun,serif`;c.textAlign='center';c.textBaseline='middle';
  if(!gap)c.fillText(s,x,y);else Array.from(s).forEach((v,i)=>c.fillText(v,x+(i-(s.length-1)/2)*gap,y));c.restore();
}
function light(x,y,r,rgb,alpha){c.save();c.globalCompositeOperation='lighter';const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(${rgb},${alpha})`);g.addColorStop(.26,`rgba(${rgb},${alpha*.42})`);g.addColorStop(1,`rgba(${rgb},0)`);c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore()}
const omenCSS=document.createElement('style');omenCSS.textContent=`
#dc-film.oldOmen,#dc-film.oldOmen::backdrop{background:transparent;box-shadow:none}
#dc-film.oldOmen canvas{opacity:0}#dc-film.oldOmen small,#dc-film.oldOmen button{z-index:1002}
#dc-film #omenFx.show,#dc-film #omenFx.show .word,#dc-film #omenFx.show .word span{animation-play-state:paused}
#dc-film #omenFx .word span:nth-child(3){position:relative}
#dc-film #omenFx i{position:absolute;left:0;top:0;font:inherit;font-style:normal;color:#ff3b3b;-webkit-text-stroke:.5px #6a0000;letter-spacing:inherit}
#dc-film #omenFx b{position:absolute;top:50%;left:40%;height:2px;width:9em;background:white;box-shadow:0 0 4px #fff,0 0 12px red,0 0 20px red;transform:translate(-50%,-50%) rotate(-25deg)}
`;document.head.appendChild(omenCSS);
const inkBlack='#09080d',paper='#f6ebdd',red='#ed192e';
const domainAt=26.08;
const lines=[[-2.74,.05,'走向胜利的是堕天，还是天才？'],[.05,2.18,'是鬼神，还是神童？'],[2.18,3.93,'被称之为强大的孤独'],[3.93,8.10,'唯一没能纳入囊中的，是与自己对立的存在'],[8.30,12.35,'好了，让我看看你究竟能让我玩到多么尽兴吧'],[12.39,17.09,'最强 VS 最强　在此，激战'],[domainAt-6.28,domainAt-6.28+1.2,'领域展开']];
function bg(col){c.fillStyle=col;c.fillRect(0,0,1280,720)}
function stroke(x,y,X,Y,col,w){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
function actor(key,x,y,z,t,attack){
 const p=attack==null?RIG.idleOf(key,t):RIG.atkOf(key,clamp01(attack));p.noShadow=true;
 if(key==='sukuna')z*=1.85;
 c.save();c.translate(x,y);c.scale(key==='gojo'?z:-z,z);RIG.draw(c,key,null,p);c.restore();
}
function speed(t,x,y,power){for(let i=0;i<85;i++){
 const a=i*2.4,r=155+((t*510+i*71)%560),dx=Math.cos(a),dy=.67*Math.sin(a);
 stroke(x+r*dx,y+r*dy,x+(r+240)*dx,y+(r+240)*dy,'rgba(255,234,215,'+power+')',i%8===0?3:.8);
}}
function portrait(left,t,u,word){
 const dir=left?1:-1,p=ease(u*4),x=640-dir*(297+154*(1-p)-13*u),accent=left?'#55ddff':red;
 bg(left?'#061d35':'#530319');speed(t,x,320,.24);light(x,290,494,left?'40,164,255':'242,18,52',.89);
 c.save();c.translate(x,331);c.rotate(dir*(.16*(1-p)-.055));
 for(let i=0;i<32;i++){const y=i*24-360;stroke(-750,y+150,750,y-150,'#09081055',1+i%4)}
 const z=13+u*.45+5*(1-p);actor(left?'gojo':'sukuna',0,z*51,z,t);c.restore();
 c.save();c.translate(640+dir*(290+410*(1-p)),358);c.rotate(-.13);
 c.fillStyle=inkBlack;c.fillRect(-342,-113,684,226);
 for(let j=0;j<15;j++){const y=(j%2?1:-1)*(108+j);stroke(-342+80*Math.sin(j),y,315+74*Math.cos(j*5),y+j%3,j%5?inkBlack:accent,j%4+1)}
 text(word,0,0,word.length===2?180:125,paper);c.restore();
}
function prelude(s){
 film.classList.add('oldOmen');letter.style.display='flex';
 letter.style.animationDelay=-Math.min(s,1.44)+'s';
 const word=letter.querySelector('.word'),g=word.children[2];word.style.animationDelay=-s+'s';
 Array.from(word.children).forEach((node,i)=>node.style.animationDelay=(.06+i*.09-s)+'s');
 const u=s-1.49,k=ease(u*1.7),v=ease((u-.26)*3.8),fade=ease((s-2.77)*1.6);
 letter.style.background='rgba(9,8,13,'+ease((s-1.4)*.92)+')';word.style.opacity=1-fade;
 if(u<0){if(g.children.length)g.textContent='未';return}
 if(!g.children.length){g.innerHTML='<i>未</i><i>未</i><i>已</i><b></b>';g.prepend(document.createTextNode('　'))}
 const [top,bottom,done,slash]=g.children;
 top.style.clipPath='polygon(-40% -40%,140% -40%,140% -2%,-40% 92%)';bottom.style.clipPath='polygon(-40% 92%,140% -2%,140% 140%,-40% 140%)';
 top.style.transform=`translate(${-k*.45}em,${-k*.63}em) rotate(${-15*k}deg)`;
 bottom.style.transform=`translate(${k*.44}em,${k*.86}em) rotate(${19*k}deg)`;
 top.style.opacity=bottom.style.opacity=1-clamp01(u*2);done.style.opacity=v;done.style.filter=`blur(${(1-v)*9}px)`;
 slash.style.opacity=1-clamp01(u*3.5);slash.style.clipPath=`inset(0 ${(1-ease(u*12))*100}% 0 0)`;
}
function fracture(u){
 const k=ease(u*2.1);c.save();c.translate(640,360);
 for(let i=0;i<56;i++){
  const a=i*2.4,r=k*(190+510*Math.abs(Math.sin(i*7))),w=4+13*Math.abs(Math.cos(i));
  c.save();c.rotate(a);c.translate(r,0);c.rotate(u*i*.12);c.fillStyle=Math.cos(a)<0?'#72ddff':'#ff3b49';
  c.beginPath();c.moveTo(-3*w,0);c.lineTo(w,-w*.61);c.lineTo(w*.6,w*.28);c.fill();c.restore();
 }
 c.restore();light(640,360,1100,'255,237,247',1-k);
}
// 镜头只采样当帧，拖动音轨与低帧率下不依赖前帧残影。
function slashCut(u,dir){
 const k=clamp01(u/.16),x=-300+k*1880;
 c.save();if(dir<0){c.translate(1280,0);c.scale(-1,1)}
 for(let i=0;i<3;i++){
  const a=x-i*85,w=i===0?205:12;
  stroke(a+138,0,a-138,720,i===0?inkBlack:i===1?red:paper,w);
 }
 stroke(x+240,0,x-36,720,paper,3);c.restore();
}
function seam(d){
 const power=1-ease(d*.93);
 c.save();c.globalCompositeOperation='lighter';
 for(let i=0;i<42;i++){
  const a=i*2.4,r=80+Math.abs(Math.sin(i*77))*620,k=(d*1.46+i*.071)%1;
  const x=640+Math.cos(a)*r*k,y=360+Math.sin(a)*r*k;
  stroke(x,y,x+Math.cos(a)*46,y+Math.sin(a)*46,i%4?'#ffd7ab90':'#fff',i%3+1);
 }
 for(let i=0;i<3;i++){
  c.beginPath();c.ellipse(640,360,50+ease(d*1.4)*640,16+ease(d*1.4)*142,-.36+i*.065,0,Math.PI*2);c.strokeStyle='rgba(255,209,205,'+power+')';c.lineWidth=1+4*i;c.stroke();
 }
 c.restore();
}
function realm(left,x,u,q){
 c.save();c.translate(x,320);c.scale(1.6-.6*q,1.6-.6*q);
 if(left){
  c.rotate(-.31);light(0,0,335,'25,116,246',1);
  for(let i=0;i<165;i++){
   const a=i*2.4,r=145+((i*37+u*150)%510),v=Math.cos(a),w=Math.sin(a);
   stroke(v*r,w*r,v*(r+4+q*43),w*(r+4+q*43),i%5?'#a5caff88':paper,i%3===0?2:1);
  }
  c.fillStyle='#02010b';c.beginPath();c.arc(0,0,171,0,Math.PI*2);c.fill();
  for(let i=0;i<26;i++){
   const a=u*1.8+i*2.37;c.beginPath();c.ellipse(0,0,174+i*7,171-i*5,.04,a,a+2.1);c.strokeStyle=i%4?'#69bfff99':'#e3fcff';c.lineWidth=i%4?1:3;c.stroke();
  }
  stroke(-430,0,430,0,'#e0ffff',3);light(-175,0,98,'75,202,255',1);light(175,0,98,'75,202,255',1);
 }else{
  c.fillStyle='#ed2636';c.beginPath();c.arc(0,-52,188,0,Math.PI*2);c.fill();
  for(let j=3;j>=0;j--){
   c.save();const z=Math.pow(.66,j);c.scale(z,z);c.translate(0,j*50);
   for(const a of [-1,1]){stroke(a*166,-130,a*196,445,inkBlack,39);stroke(a*149,-114,a*179,430,'#ef3941',3)}
   c.beginPath();c.moveTo(-276,-204);c.quadraticCurveTo(0,-138,276,-204);c.lineTo(242,-144);c.quadraticCurveTo(0,-101,-242,-144);c.closePath();c.fillStyle=inkBlack;c.fill();
   stroke(-216,-92,216,-92,inkBlack,19);stroke(0,-144,0,-92,inkBlack,25);c.restore();
  }
  for(let j=0;j<15;j++){const y=(j*89+u*152)%1050-490;stroke(-440,y+235,440,y-235,j%3?'#ff364777':'#ffd5c5',j%4?1:3)}
 }
 c.restore();
}
function skyline(z,angle,offset){
 c.save();c.translate(640,360);c.rotate(angle);c.scale(z,z);c.drawImage(scene,-640+offset,-360,1280,720);c.restore();
}
function verdict(u){
 const p=ease(u/1.26);skyline(2.9-1.52*p,-.26+.22*p,172*(1-p));
 light(640,410,490,'98,58,180',.52);
 for(let i=0;i<35;i++){
  const a=2.4*i,r=(i*79+u*460)%820;
  stroke(640+Math.cos(a)*r,385+Math.sin(a)*r*.6,640+Math.cos(a)*(r+132),385+Math.sin(a)*(r+132)*.6,'#cbdaff45',1);
 }
 const labelX=640-338*ease((u-.85)*4),opacity=p*(1-ease((u-1.78)*5));
 text('新　宿',labelX,316,88,paper,opacity);text('2018.12.24',labelX,402,25,paper,opacity,24);
 for(const side of [1,-1]){
  const right=side===1,h=ease((u-(right?1.02:1.96))*4.6);if(!h)continue;
  const edge=640+side*(910*(1-h)+9),a=edge+121,b=edge-121,outer=right?1280:0;
  c.save();c.beginPath();c.moveTo(a,0);c.lineTo(b,720);c.lineTo(outer,720);c.lineTo(outer,0);c.closePath();c.clip();
  bg(right?'#380313':'#061626');const x=640+side*248;light(x,320,480,right?'243,14,28':'14,155,246',.96);
  speed(u,x,340,.24);const z=8.4+1.8*(1-h)+.61*u;
  actor(right?'sukuna':'gojo',x,337+(right?52:47)*z,z,u);c.restore();
  stroke(a,0,b,720,right?red:'#76e3ff',6);
  const tx=640+side*521;c.save();c.globalAlpha=h;c.translate(tx,361);c.rotate(.07*side);c.fillStyle=inkBlack;c.fillRect(-74,-167,148,334);
  Array.from(right?'堕天':'天才').forEach((ch,i)=>text(ch,0,i*135-67,118,right?'#ff4550':paper));c.restore();
 }
}
function mirrorShot(u){
 const a=ease(u/1.3),r=ease((u-.85)*1.32),roll=ease((u-2.45)*1.14),z=1.02+.45*(1-a)+.1*roll;
 c.save();c.translate(640,360);c.rotate(-.08+.08*a-.31*roll);c.scale(z,z);
 for(const sign of [1,-1]){
  const reflected=sign<0;c.save();c.scale(1,sign);c.beginPath();c.rect(-900,-650,1800,650);c.clip();
  c.globalAlpha=.48;c.drawImage(scene,-960,-756,1920,970);c.globalAlpha=1;
  light(0,-120,510,'22,120,255',.74);actor('gojo',0,0,3.53,u);
  if(reflected){
   c.save();c.beginPath();c.ellipse(145,0,1120*r,520*r,0,0,7);c.clip();
   c.fillStyle='#210210';c.fillRect(-920,-640,1840,660);light(0,-151,510,'247,12,35',.9);actor('sukuna',0,0,3.18,u);c.restore();
   for(let i=0;i<33;i++){const y=-(i*13+u*24)%400;stroke(-850,y,850,y,'#05041b66',1.1+Math.sin(i*52+u*5))}
  }c.restore();
 }
 stroke(-970,0,970,0,paper,2);
 for(let i=0;i<6;i++){const k=clamp01((u-.78-i*.12)*.76);if(!k)continue;c.beginPath();c.ellipse(0,0,905*k,117*k,0,0,7);c.lineWidth=3-2*k;c.strokeStyle=`rgba(238,245,255,${1-k})`;c.stroke()}
 c.restore();
 if(u<.85){const y=122+238*(u/.85)**2;c.save();c.translate(788,y);c.rotate(Math.PI/4);c.fillStyle='#ccedff';c.fillRect(-4,-4,8,8);c.restore();light(788,y,36,'155,210,255',.64)}
 if(u>2.26){const k=ease((u-2.26)*2.5);text('对立',640,355,104,paper,k,630-110*k)}
}
function draw(s){
 const t=s-6.28;
 bg(inkBlack);
 if(s<3.4){prelude(s);return}
 if(film.classList.contains('oldOmen')){film.classList.remove('oldOmen');letter.style.display='none'}
 if(t<.05){verdict(s-3.4);c.globalAlpha=1-ease((s-3.4)*3);bg(inkBlack);c.globalAlpha=1}
 else if(t<2.18){const l=t>=1.08;portrait(l,t,l?t-1.08:t,l?'神童':'鬼神')}
 else if(t<8.30){
  if(t<3.93){const a=ease((t-2.18)/1.75);c.globalAlpha=.53;skyline(1.95-.94*a,0,0);c.globalAlpha=1;light(640,380,460,'60,141,255',.55);text('孤独',640,348,180,paper,.35,370+245*a);actor('gojo',640,624,8-4.2*a,t)}
  else mirrorShot(t-3.93);
  for(let i=0;i<130;i++){const y=(i*113+t*370)%720,x=i*79%1280;stroke(x,y,x-5,y+18,'#eee7',1)}
 }else if(t<12.39){
  const u=t-8.3;portrait(false,t,u,'两面宿傩');
  for(let j=0;j<4;j++){const v=ease((u-2-j*.25)*7);if(v){const y=380+126*j;
   stroke(0,y,1280*v,y-470*v,inkBlack,25);stroke(0,y-9,1280*v,y-9-470*v,red,6);stroke(0,y-12,1280*v,y-12-470*v,paper,2);
   light(1280*v,y-470*v,144,'251,40,34',1-v)}}
 }else if(t<17.09){
  const u=t-12.39;
  if(u<2.5){const l=u<1.25;portrait(l,t,u%1.25,l?'现代最强':'史上最强')}
  else if(u<4.05){const q=clamp01((u-2.5)/1.55),v=ease((q-.25)*1.72),d=q-.78;
   c.save();c.translate(640,360);const z=1.12+.41*ease(q*1.5)-.34*ease(d*5);c.scale(z,z);c.rotate(-.12*(1-v));c.translate(-640,-360);c.drawImage(scene,0,0,1280,720);
   for(const side of [-1,1]){
    const x=640+side*(430-259*v),rgb=side<0?'29,141,255':'253,17,39';
    light(x,360,310,rgb,.8);for(let i=0;i<36;i++){
     const y=187+i*11,px=x+side*(i*37+q*1640)%420;stroke(px,y,px+side*185,y+side*17,'rgba('+rgb+',.52)',i%5+1)}
    actor(side<0?'gojo':'sukuna',x,628,5.45,t,Math.min(.54,.17+.47*q));
   }c.restore();speed(t,640,340,.56);
   if(d>0){light(640,360,840,'232,191,245',1-ease(d*5));seam(d*3);stroke(0,480,1280,240,paper,4)}
  }else{const d=u-4.05;speed(0,640,360,.44);text('激突',640,360,202,red,1,210+100*(1-ease(d*9)));stroke(0,493,1280,227,paper,2)}
 }else if(s<domainAt){
  const d=s-23.37,f=clamp01((domainAt-s)*4);
  light(640,360,520,'145,6,19',.29*f);text('新宿决战',640,345,187,red,f,222+65*(1-ease(d*5)));text('S H I N J U K U　／　1 2 . 2 4',640,510,22,paper,f*ease(d*3));
 }else{
  const u=s-domainAt;
  for(const left of [true,false]){c.save();c.beginPath();c.moveTo(732,0);c.lineTo(548,720);c.lineTo(left?0:1280,720);c.lineTo(left?0:1280,0);c.closePath();c.clip();
   bg(left?'#041329':'#300309');const x=left?317:963,q=ease((u-1.2)*2),z=13+2*u-11*q;
   light(x,360,520,left?'21,149,255':'245,14,36',1);
   realm(left,x,u,q);actor(left?'gojo':'sukuna',x,340+(53-13*q)*z,z,t);c.restore()}
  speed(t,640,360,.27);
  if(u<1.2){c.fillStyle=inkBlack;c.fillRect(569,68,142,584);Array.from('领域展开').forEach((ch,i)=>text(ch,640,174+124*i,107,paper,ease((u-[0,.14,.55,.72][i])*12)))}
  else{const d=u-1.2;fracture(d);seam(d);for(let j=0;j<24;j++){const y=30*j,x=732-.255*y+24*Math.sin(j*13+Math.floor(d*14));stroke(x,y,732-.255*(y+30)+24*Math.sin((j+1)*13+Math.floor(d*14)),y+30,paper,4)}
   c.globalAlpha=ease((d-.92)*2);bg(inkBlack);c.globalAlpha=1}
 }
  for(const cut of [6.33,7.36,8.46,14.58,18.67,19.92,21.17,23.37])if(Math.abs(s-cut)<.08)slashCut(s-cut+.08,cut===7.36||cut===19.92?-1:1);
  c.fillStyle='#030306';c.fillRect(0,0,1280,70);c.fillRect(0,650,1280,70);
  const sub=lines.find(d=>t>=d[0]&&t<d[1]);if(sub&&!settings.hideSubtitles)text(sub[2],640,683,25,paper);
}
function tick(){if(!playing||!voice)return;if(NETG.on||ROOM.channel)return end();
  const t=voice.currentTime;
  try{if(t!==last){fxStream(()=>renderer.ui.paint(canvas,target=>{c=target;draw(t)}));last=t;canvas.dataset.time=t.toFixed(3)}raf=requestAnimationFrame(tick)}catch(e){console.error(e);end()}}
function play(first){
  if(!window.abyssReleased())return;
  if(playing||NETG.on||ROOM.channel)return;
  playing=true;auto=first;last=-1;
  film.querySelector('button').style.display=first?'none':'';
  if(bgmAudio&&!bgmAudio.paused){prevMusic=bgmAudio;prevMusic.pause();}
  show(film);hint.hidden=true;
  try{
    scene=document.createElement('canvas');scene.width=960;scene.height=540;scene.renderVersion=1;const sc=scene.getContext('2d');
    sc.fillStyle='#171029';sc.fillRect(0,0,960,540);if(window.BGS&&BGS.night)fxStream(()=>BGS.night.draw(sc,0));
    showOmenFx(['时','机','未','至']);clearTimeout(showOmenFx._t);letter=$('#omenFx');film.appendChild(letter);
    const v=voice=new Audio();film.appendChild(v);v.volume=clamp01(settings.sfx);v.muted=!v.volume;
    v.onended=()=>end(true);v.onerror=()=>end();v.onplaying=()=>{hint.hidden=true};v.onwaiting=()=>prompt('原声加载中…');
    v.src='fx/clash24-full.mp3';startVoice();tick();
  }catch(e){console.warn(e);end()}
}
})();
