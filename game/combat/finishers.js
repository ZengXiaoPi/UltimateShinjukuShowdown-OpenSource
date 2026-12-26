const SUMMON_STOP={blink:56,catchAt:66,slash:211,end:270};

// 绝境的四段角色互动。时长、声音、镜头都按局部帧推进，不修改战斗实体。
const DUEL_FILMS={
  naoya:{end:372,sounds:{26:'naoyaSweep',72:'naoyaGlassBreak',126:'naoyaFreeze',146:'naoyaSlide',166:'naoyaEcho',186:'naoyaSlide',206:'naoyaEcho',226:'naoyaPierce',312:'miwaImpact',323:'naoyaGlassBreak'}},
  jogo:{end:738,peak:468,sounds:{}},
  jogoWin:{end:636,peak:351,sounds:{}},
  yuta:{end:244,peak:168,reply:68,lastWord:138,impact:158,sounds:{158:'miwaLateCut',228:'cutLanding'}},
  yuki:{end:286,peak:178,sounds:{4:'miwaLateCut',42:'cutLanding',57:'gravityRise',117:'gravityRise',154:'cutLanding',171:'gravityFall',202:'gravityRise',251:'cutLanding'}},
  ryomen:{end:148,peak:20,sounds:{10:'blink',16:'spaceFire'}},
  yuji:{end:240,peak:223,hits:[0,23,42,60,75,88,100,170],sounds:{149:'blink',183:'melee'}},
  miwa:{end:405,peak:371,sounds:{6:'miwaDrawBlade',11:'clash',301:'miwaDrawBlade',351:'miwaLateCut',384:'cutLanding'}},
  gojo:{delay:110,end:657,peak:572,sounds:{123:'blue',145:'red',621:'purpleHit'}},
  gojoCut:{end:252,peak:66,sounds:{23:'miwaLateCut',66:'cutLanding'}},
  netCut:{end:240,peak:114,sounds:{3:'charge',46:'enemySlash',51:'miwaLateCut',86:'shatter',153:'cutLanding',166:'melee',175:'cutLanding'}},
  kashimo:{end:283,peak:145,sounds:{42:'charge',94:'stormRoll',186:'stormRoll'}},
  higuruma:{end:276,peak:78,sounds:{18:'melee',61:'clash',82:'clash',132:'miwaLateCut',187:'charge'}}
};
function tryEightFlashes(){
  if(gojo!==A||sukuna!==B||A.key!=='yuji'||A.bfChance<1||!B.abyss||B.phase!==2||B.hp>864||B.transforming||Kamutoke.active(B)||Abyss.hidden(B)||duelFilm)return false;
  startDuelFilm('yuji');
  if(!duelFilm)return false;
  const f=duelFilm;
  B.spaceSlash=null;B.spaceLock=false;B.attacking=B.telegraph=0;
  Abyss.clear(B);Abyss.stopChant();
  f.side=B.x>=A.x?1:-1;f.x0=B.x;f.ax0=A.x;f.ay0=A.y;f.by0=B.y;
  const end=eightPose(Object.assign({},f,{t:f.end}));
  f.bx=end.bx;f.to=end.ax;
  return true;
}
// 第八拳残形，脚底为锚点。与角色共用世界镜头，不依赖额外图片。
function eightPose(f){
  const t=f.t,h=DUEL_FILMS.yuji.hits,d=f.side;
  const s=(a,n)=>{const k=clamp((t-a)/n,0,1);return k*k*(3-2*k)};
  let i=0,dist=0;
  while(i<7&&t>=h[i+1])i++;
  for(let k=0;k<7;k++)dist+=[29,32,36,44,30,35,174][k]*s(h[k]+2,k===6?16:6);
  const age=t-h[i],last=i===7,next=last?999:h[i+1]-t;
  const wall=d>0?W-49:49,room=Math.max(0,d*(wall-f.x0));
  const recoil=Math.sin(Math.PI*clamp((age-1)/10,0,1));
  const bx=clamp(f.x0+d*Math.min(room,dist)-d*(dist>=room?9*recoil:0)+d*23*s(175,8),48,W-48);
  const lift=43*Math.sin(Math.PI*clamp((t-62)/38,0,1))+40*Math.sin(Math.PI*clamp((t-102)/22,0,1));
  const chase=(s(102,16)-s(148,20))*177,run=s(147,5)-s(161,8);
  const punch=1-s(h[i]+(last?9:3),last?19:5)+(last?0:s(h[i+1]-4,4));
  const gap=54-10*punch+chase+17*s(175,12)+12*recoil;
  const ax=f.ax0+(clamp(bx-d*gap,29,W-29)-f.ax0)*s(1,17);
  return {ax,bx,ay:GROUND+(f.ay0-GROUND)*(1-s(0,18))-lift*.78-9*Math.sin(Math.PI*s(158,14)),by:GROUND+(f.by0-GROUND)*(1-s(0,18))-lift,age,last,next,i,lift,recoil,run,punch};
}
function startDuelFilm(id,tier){
  if(duelFilm||mahoCine||state!=='play'||!(mode==='story'||trainLive())||!B.abyss||A.key!==id||A.hp<=0||B.hp<=0)return;
  duelFilm={id,t:0,owner:A,boss:B,phase:B.phase,tier:tier||0,end:DUEL_FILMS[id].end};
  duelFilm.finishType=({yuji:'yuji_eight',miwa:'miwa_counter',gojo:'purple',yuta:'yuta_backstab'})[id];
  if(id==='miwa'){
    const d=duelFilm.side=B.x>=A.x?1:-1;
    // 贴墙时在黑场内留出穿身空间，避免收刀和宿傩重叠。
    B.x=clamp(B.x,100,W-100);
    A.x=d>0?Math.min(A.x,B.x-56):Math.max(A.x,B.x+56);
    duelFilm.to=clamp(B.x+d*92,34,W-34);
  }
  if(id==='gojo'){
    preparePurpleVoice();
    const side=B.x>=A.x?1:-1;
    duelFilm.side=side;
    duelFilm.bx=clamp(B.x,134,W-134);
    duelFilm.to=duelFilm.bx-side*49;
  }
  if(id==='miwa'||id==='gojo')Abyss.stopChant();
}
// 实际帧 → 原分镜帧。镜头、字幕、映光和动作共用；命中白闪仍完整保留。
const gojoShotKeys=[[0,0],[10,10],[16,24],[29,55],[101,144],[106,160],
  [123,178],[145,205],[169,242],[172,248],[200,289],[221,333],
  [282,338],[336,345],[420,350],[490,374],[537,389],[557,396],[594,413],
  [624,419],[645,432],[657,444]];
// 57.95 秒为音轨零点。末句在「虚式」后留出原声换气，再现「茈」。
const purpleVerses=[[0,59,'九纲','#99ddff'],[60,113,'偏光','#ff9684'],[114,197,'乌与声明','#eeeaff'],[198,312,'表里之间','#debaff'],[315,372,'虚式','#eecbff'],[372,423,'茈','#eecbff']];
var purpleVoice,purpleStarted=false,purpleVoicePath='';
function preparePurpleVoice(){
  const skin=matchCharacterSkin('gojo','A');
  const path=!hyDuelOn&&skin&&skin.id==='gojoCat'?'sfx/gojo-cat-purple-clear.wav':'sfx/gojo-purple-chant.wav';
  if(typeof Audio!=='undefined'&&(!purpleVoice||purpleVoicePath!==path)){
    stopPurpleVoice();purpleVoicePath=path;
    purpleVoice=new Audio();purpleVoice.preload='auto';purpleVoice.src=path;
  }
}
function stopPurpleVoice(){
  if(purpleStarted&&purpleVoice)purpleVoice.pause();purpleStarted=false;
}
function syncPurpleVoice(previewRate){
  const k=duelFilm&&duelFilm.id==='gojo'?duelFilm.t-222:-1;
  if(k<0||k>=435||state!=='play'||document.hidden||paused||!(settings.sfx>0)||(!previewRate&&(sfxMuted||replayOn&&replayPaused||replaySeekTarget!==null))){stopPurpleVoice();return;}
  preparePurpleVoice();if(!purpleVoice)return;
  const a=purpleVoice,rate=previewRate||(replayOn?replaySpeed:cheatSlow)||1;
  try{
    a.volume=settings.sfx;
    if(a.playbackRate!==rate)a.playbackRate=rate;
    if(!purpleStarted||a.readyState>=2&&Math.abs(a.currentTime-k/60)>.16)a.currentTime=k/60;
    if(!purpleStarted){purpleStarted=true;const p=a.play();if(p&&p.catch)p.catch(()=>{});}
  }catch(e){stopPurpleVoice();}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPurpleVoice()});
// 视线跟着炮束离开里香。收光时刀已举起，直接衔接下劈，不留当面蓄力段。
const yutaShotKeys=[[0,0],[58,36],[132,76],[136,78],[148,100],[152,174],
  [158,184],[165,184],[179,198],[202,222],[228,252],[244,264]];
function duelShotFrame(t,keys){
  for(let i=1;i<keys.length;i++){
    const [b,y]=keys[i];
    if(t>b)continue;
    const [a,x]=keys[i-1];
    return x+(y-x)*(t-a)/(b-a);
  }
  return keys[keys.length-1][1];
}
function yutaChantClock(t){
  const cfg=DUEL_FILMS.yuta;
  if(t>=cfg.impact)return -1;
  if(t>=cfg.lastWord)return 150+t-cfg.lastWord;
  return t<cfg.reply?t:68+t-cfg.reply;
}
function yutaFilmLine(t){
  const cfg=DUEL_FILMS.yuta;
  if(t<cfg.reply)return [4,62,'「龙鳞……」','#ffb29c'];
  if(t<cfg.lastWord)return [cfg.reply,cfg.lastWord,'「反发……」','#ffb29c'];
  if(t<cfg.impact)return [cfg.lastWord,cfg.impact,'「成双——」','#ffb29c'];
  return [cfg.impact+12,cfg.end-6,'「到此为止了。」','#b4efff'];
}
let projectionMuted=null;
function syncProjectionMusic(){
  const mute=state==='play'&&duelFilm&&duelFilm.id==='naoya'&&duelFilm.t>=26&&duelFilm.t<323;
  if(projectionMuted&&(!mute||projectionMuted!==bgmAudio)){projectionMuted.muted=false;projectionMuted=null;}
  if(mute&&bgmAudio&&!bgmAudio.muted){projectionMuted=bgmAudio;projectionMuted.muted=true;}
}
function tickDuelFilm(){
  const f=duelFilm,sound=DUEL_FILMS[f.reverse?'jogoWin':f.id].sounds[++f.t];
  // 只让命中瞬间的画面余效收尾，战斗时钟、硬直、琥珀和雷暴进度都不走。
  shake*=.81;flashAlpha=Math.max(0,flashAlpha-.054);
  if(f.id==='yuki'&&f.t===f.end){
    B.hp=0;B.spaceLock=false;
    if(trainLive())TRAIN_RESTART_PENDING='draw';
    else{recStop();state='draw';scheduleEnd(null,{t:'同归于尽',s:'忉利天坠 · 领域失控'},0);}
  }
  if(f.id==='netCut'&&f.t===f.end){
    if(!train())A.cutEnd={id:f.id,t:f.t,phase:f.phase,side:f.side,ax:f.ax,ay:f.ay,bx:f.bx,net:f.net};
    onGojoDeath();
  }
  if(f.id==='gojoCut'&&f.t===f.end){
    if(!train())A.cutEnd={id:f.id,t:f.t,phase:f.phase,ax:f.ax,ay:f.ay,bx:f.bx,side:f.side,angle:f.angle};
    onGojoDeath(true);
  }
  if(f.id==='miwa'||f.id==='gojo'||f.id==='gojoCut'){
    for(let i=slashes.length-1;i>=0;i--){const sl=slashes[i];if(sl.type==='spaceSlash'&&++sl.t>=sl.dur)slashes.splice(i,1);}
  }
  if(sound&&(f.t!==187||f.tier>=50))sfx[sound]();
  if(f.id==='naoya'&&f.t===f.end){
    B.projectionEnd={id:f.id,phase:2,t:f.t,side:f.side,alt:f.alt};onSukunaDeath();
  }
  if(f.id==='jogo'){
    fugaBeamTick();
    if(f.t===f.end){
      const still={id:f.id,t:f.t,phase:f.phase,side:f.side,ax:f.ax,ay:f.ay,bx:f.bx,by:f.by,reverse:f.reverse};
      if(f.reverse){if(!train())B.jogoWin=still;onSukunaDeath();}
      else{if(!train())A.jogoEnd=still;onGojoDeath();}
    }
  }
  if(f.id==='ryomen'&&f.t===f.end){B.x=f.to;B.facing=A.x<B.x?-1:1;B.vx=0;}
  if(f.id==='yuta'){
    const cfg=DUEL_FILMS.yuta;
    if(f.t===cfg.reply||f.t===cfg.lastWord)Abyss.chantAt(yutaChantClock(f.t));
    if(f.t===cfg.impact){Abyss.stopChant();B.spaceSlash=null;B.spaceLock=false;sfx.miwaImpact(true);}
    if(f.t===f.end){
      A.x=f.to;B.x=f.bx;A.facing=B.facing=-f.side;
      for(const e of [A,B]){e.y=GROUND;e.vx=e.vy=e.beamLock=0;e.onGround=true;}
      A.jumps=0;A.yutaCannon=false;slowmo=1;
      for(const b of BEAMS)if(b.owner===A&&b.kind==='purity')b.done=true;
      damageSukuna(B.hp,'yuta_backstab',false,true);
      if(state==='win')B.yutaEnd={id:f.id,t:f.t,phase:2,side:f.side,bx:f.bx,by:f.by,to:f.to};
    }
  }
  if(f.id==='yuji'){
    if(DUEL_FILMS.yuji.hits.includes(f.t))sfx.blackFlash();
    if(f.t===f.end){
      if(YR.on){yrForceEnd();yrStop();}
      A.x=f.to;B.x=f.bx;A.facing=f.side;B.facing=-f.side;
      for(const e of [A,B]){e.vx=e.vy=0;e.y=GROUND;e.onGround=true;}
      A.jumps=0;slowmo=1;bfBurst=null;
      damageSukuna(B.hp,'yuji_eight',false,true);
      // 战绩卡出现前保留倒地姿势，避免普通渲染把败者重新画成站立。
      if(state==='win')B.eightEnd={id:f.id,t:f.t,side:f.side,x0:f.x0,ax0:f.ax0,ay0:f.ay0,by0:f.by0};
    }
  }
  if(f.id==='miwa'){
    if(f.t===310)sfx.miwaFlash(true);
    if(f.t===314)sfx.miwaImpact(true);
    if(f.t===f.end){
      A.x=f.to;A.y=GROUND;A.onGround=true;A.jumps=A.vx=A.vy=0;A.facing=f.side;
      miwaConsumeSheath(A);A.miwaStance=null;slowmo=1;
      miwaCut(A,B,B.hp,'miwa_counter',{ignoreSpaceLock:true});
      if(state==='win')B.miwaEnd={id:f.id,t:f.t,phase:f.phase,side:f.side,to:f.to};
    }
  }
  if(f.id==='gojo'&&f.t===f.end){
    B.x=f.bx;A.x=f.to;A.y=GROUND-151;A.facing=f.side;
    A.vx=0;A.vy=0;A.jumps=0;A.onGround=false;slowmo=1;
    damageSukuna(B.hp,'purple',false,true);
    if(state==='win')B.gojoEnd={id:f.id,t:f.t,side:f.side,phase:f.phase,bx:f.bx};
  }
  if(f.id==='kashimo'&&f.t===f.end){
    const z=Kamutoke.active(B);
    if(z){z.flash=0;z.finalFxDone=true;}
  }
  if(f.t>=f.end){
    if(state==='win')B.filmFinish=true;
    duelFilm=null;
  }
}
// 网格斩：出刀、第一下错位和最后的坠落按原速，放慢中间悬空的一拍。
function netCutClock(k){
  if(k<46)return k*21/46;
  if(k<58)return k-25;
  if(k<86)return 33+(k-58)*5/28;
  if(k<94)return k-48;
  if(k<144)return 46+(k-94)*.4;
  if(k<175)return k-78;
  if(k<218)return 97+(k-175)*18/43;
  return 115+(k-218)*17/22;
}
