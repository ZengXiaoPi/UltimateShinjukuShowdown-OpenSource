// 第五档专属。逻辑时间按战斗帧推进；绘制不消费战斗随机数。
const Abyss=(()=>{
  'use strict';
  const moves={
    rabbit:['十种影法术 · 兔脱',900,0,'瞬时脱离','加油，加油。'],
    water:['水仿 · 穿血',600,36,'避开水线','就用你最擅长的来吧。'],
    grid:['解 · 斩击之网',720,40,'迎着斩网闪身','摆好架势。'],
    lattice:['解 · 全境网格斩',1200,60,'站进空格，避开红线','大开杀戒。'],
    ground:['捌 · 蛛网',900,78,'落刀时离开地面','认清自己的分寸，蠢货。'],
    thunder:['神武解',1080,36,'三次落雷，保持移动','来比比火力吧。'],
    cut:['空间斩断',0,0,'半血瞬斩','我说过，没有第二次。'],
    final:['世界斩 · 空间斩断',0,264,'跳过横斩','以此为荣吧，你很强。'],
    black:['捌 · 黑闪',0,26,'远离身前','让我见识一下。'],
    beast:['嵌合兽 · 颚吐',0,0,'每秒治疗 30','现在是三对一。']
  };
  const chantFrames=[0,68,150],voices=[];
  let speaking=null;
  function prepareChant(){
    if(voices.length||typeof Audio==='undefined')return;
    for(const url of ['sfx/sukuna-chant-1.wav','sfx/sukuna-chant-2.wav','sfx/sukuna-chant-3.wav']){
      const voice=new Audio();voice.preload='auto';voice.src=url;voices.push(voice);
    }
  }
  function stopChant(){if(speaking){speaking.pause();speaking=null;}}
  function chantAt(t,previewRate,resume){
    if(t>=moves.final[2]){stopChant();return;}
    const k=resume?(t<chantFrames[1]?0:t<chantFrames[2]?1:2):chantFrames.indexOf(t);
    if(k<0)return;
    stopChant();
    if((sfxMuted&&!previewRate)||!(settings.sfx>0)||!voices[k])return;
    try{
      speaking=voices[k];speaking.volume=settings.sfx; speaking.currentTime=(t-chantFrames[k])/60;
      speaking.playbackRate=previewRate||1;
      const play=speaking.play();if(play&&play.catch)play.catch(()=>{});
    }catch(e){stopChant();}
  }
  // 字幕与语音共用战斗帧，不靠渲染次数触发声音。
  function drawChant(ss){
    const t=ss.t,k=t<chantFrames[1]?0:t<chantFrames[2]?1:2,age=t-chantFrames[k];
    const word=['「龙鳞」','「反发」','「成双之流星」'][k],size=[36,40,48][k];
    const enter=Math.pow(1-Math.min(1,age/12),3),last=Math.max(0,1-(ss.charge-t)/26);
    const span=size+10+enter*18+last*6;
    ctx.save();ctx.translate(W/2,181);
    const shade=ctx.createLinearGradient(0,-124,0,121);
    shade.addColorStop(0,'#08010700');shade.addColorStop(.5,'#090005c9');shade.addColorStop(1,'#08010700');
    ctx.fillStyle=shade;ctx.fillRect(-W/2,-124,W,245);
    const light=ctx.createLinearGradient(-465,0,465,0);
    light.addColorStop(0,'#ed142000');light.addColorStop(.27,'#f33439');light.addColorStop(.5,'#ffead5');light.addColorStop(.73,'#f33439');light.addColorStop(1,'#ed142000');
    const reach=460*(1-enter);
    for(let j=0;j<3+k*2;j++){
      const y=(j%2?1:-1)*(11+j*7),d=j%2?1:-1;
      const x=d*(115+((t*3+j*71)%305));
      line(x,y,x+d*(28+19*(j%3)),y-4,'#ff524d86',1.4);
    }
    ctx.shadowBlur=0;
    line(-reach,14,reach,-14,light,1+enter*3+last*3);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
    ctx.font='bold '+size+'px "Microsoft YaHei", sans-serif';
    const scale=1+.14*enter+.05*last;
    ctx.scale(scale,scale);
    for(let i=0;i<word.length;i++){
      const x=(i-(word.length-1)/2)*span;
      ctx.save();ctx.translate(x,0);
      ctx.strokeStyle='rgba(0,0,0,.8)';ctx.lineWidth=5;ctx.strokeText(word[i],0,0);
      ctx.fillStyle=last>.62?'#fff':'#ff8875';ctx.fillText(word[i],0,0);
      if(last>0){
        ctx.beginPath();ctx.rect(-52,1,104,50);ctx.clip();
        ctx.fillStyle='#ff5250';ctx.globalAlpha=.65*last;ctx.fillText(word[i],last*4,0);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function init(s){
    prepareChant();
    s.abyss={cd:{},gap:145,black:false,blackCd:0,used:false,called:false,beast:null,cast:null,fx:null,skip:false,storm:null,stormUsed:false};
    Object.assign(s.abyss,{wheel:null,casts:{},broken:false});
    s.aiTimer=120;
  }
  function banner(s,id,life){
    const m=moves[id],col={water:'#80eaff',thunder:'#ffda6b',rabbit:'#e5dcff',beast:'#ffe49e'}[id]||'#ff8875';
    announce(m[0],'「'+m[4]+'」',col,life,true);
  }
  function clear(s){if(s.abyss.beast)s.abyss.beast.hp=0;Object.assign(s.abyss,{wheel:null,black:false,cast:null,fx:null,beast:null,gap:100,banner:null,veil:0});}
  function breakShadows(s){
    const a=s.abyss,b=a.beast;
    if(a.broken)return;
    a.broken=a.called=true;
    if(b){b.hp=0;b.bolt=null;burst(b.x,b.y-42,24,'#bda6da',6);}
    a.beast=a.wheel=null;
    if(a.cast&&a.cast.id==='water')cancel(s);
    if(a.fx&&(a.fx.id==='rabbit'||a.fx.id==='water')){a.fx=null;a.veil=0;}
  }
  const wheelSlots={blue:'q',red:'e',purple:'f',voidPurple:'f',void_dot:'r',domain:'r',
    yuta_rika:'r',hakari_ball:'f',kashi_beam:'r',choso_beam:'q',choso_nova:'f',choso_stone:'e',
    ryomen_burn:'f',ryomen_bleed:'e',yuta_bleed:'e',jogo_burn:'q',jogo_f_fire:'f',jogo_f_explode:'f',
    naoya_echo:'e',yuki_ball:'e',yuki_bind:'f',uraume_frostbite:'r'};
  function wheelDamage(s,n,type){
    const a=s.abyss;
    if(s.phase!==1||s.transforming||s.mahoSummoned||a.broken)return n;
    if(!a.wheel)wound(s);
    if(!a.wheel||!type)return n;
    const w=a.wheel,old=w.seen[type];
    // 用同一技能槽的施放序号合并多段命中，持续伤害不因每跳重新转轮。
    const slot=wheelSlots[type]||
      ((/_(atk|blink|q|e|f|r)\d*$/.exec(type)||[])[1])||(/_domain$/.test(type)?'r':null);
    const serial=slot&&a.casts[slot];
    if(old){
      if(serial&&old.serial===serial)return n;
      if(!old.shown){old.shown=true;floater(s.x,s.y-143,'已适应 · 减伤 25%','#ffe194',14);}
      const scaled=n*.75+old.fraction,actual=Math.floor(scaled);
      old.fraction=scaled-actual;
      return actual;
    }
    w.seen[type]={serial,fraction:.5};w.steps++;
    w.end=Math.max(frame,w.end)+w.duration;sfx.adapt();
    return n;
  }
  function showWheel(s){
    s.abyss.wheel={seen:Object.create(null),steps:0,end:frame,duration:36};
    announce('十种影法术 · 法轮','「那么，就让我来承担适应吧。」','#efcf77',110,true);
  }
  function hidden(s){return s.abyss.veil>0;}
  function rollBlack(s){const a=s.abyss;a.black=s.phase===2&&!a.blackCd&&rnd()<.5;if(a.black){a.blackCd=480;banner(s,'black',52);}}
  function halfCut(s,cutHp){
    s.abyss.used=true;s.hp=cutHp;fugaBoss=null;
    if(YR.on)yrForceEnd();
    resolveSpaceSlash(s,{yTop:GROUND-110,yBot:GROUND},true);
  }
  function blackHit(s){
    todoBroBlackFlash(gojo.x,gojo.y-gojo.h/2,true,false);
    gojo.vx=s.facing*13;gojo.vy=-8;gojo.onGround=false;
    if(s.rctBlock<=0)s.hp=Math.min(s.maxHp,s.hp+3000);
    floater(s.x,s.y-100,'黑 闪','#ff5362',23);
  }
  function hurt(s,n,type){
    const b=s.abyss.beast;if(!b||!(n>0)||todoDuelBystander(b))return 0;
    const d=Math.min(b.hp,naoyaShatter(b,Math.ceil(n*uraumeDamageRate(b,type))));b.hp-=d;
    // 命中由招式特效和飘字反馈。持续伤害、连打和普通攻击都不改变模型透明度。
    floater(b.x,b.y-92,d,'#f0c781',14);
    if(!b.hp){
      burst(b.x,b.y-42,24,'#ffd99e',6);s.abyss.beast=null;
      announce('嵌合兽 · 颚吐击破','「从刚才开始，就只有你一直跟不上啊」','#ffe49e',150,true);
    }
    return d;
  }
  function cancel(s){s.abyss.cast=null;s.abyss.gap=96;s.aiTimer=45;}
  function wound(s){
    if(s.phase===1&&!s.transforming&&!s.mahoSummoned&&!s.abyss.broken&&!s.abyss.wheel&&s.hp<=5000&&s.hp>=s.maxHp*55/100)showWheel(s);
  }
  function lightning(x){
    if(Math.abs(gojo.x-x)<36+gPadX()&&strike(sukuna,44)>0){
      gojo.vx=0;gojo.abyssShock=Math.max(gojo.abyssShock||0,10);
    }
    burst(x,GROUND,22,'#ffe393',8);doShake(9);doFlash('#ffe5a0',.16);sfx.clash();sfx.melee();
  }
  const timers=['stun','bind','paralyze','kotodamaLock','redPin','beamLock','ripperLock','pullHold','ryoHeld','domainStun'];
  function beastBolt(b,held){
    // 每300帧一轮，最后36帧定点预警。控制能打断蓄雷，但不影响治疗。
    const c=b.bolt;
    if(c&&c.live){if(++c.age>=c.life)b.bolt=null;return;}
    if(held){b.bolt=null;return;}
    if(b.age%300===264){
      b.bolt={id:'thunder',purple:true,x:gojo.x,n:0,t:0,end:36,age:0,life:15};
      sfx.charge();return;
    }
    if(!c||++c.t<c.end)return;
    c.live=true;
    if(Math.abs(gojo.x-c.x)<36+gPadX()&&damageGojo(50,'agito_thunder')>0){
      gojo.vx=0;gojo.abyssShock=Math.max(gojo.abyssShock||0,30);
    }
    burst(c.x,GROUND,22,'#d59aff',8);doShake(7);doFlash('#cf90ff',.13);sfx.clash();sfx.melee();
  }
  function beastTick(s){
    const a=s.abyss;
    if(s.hp<=0||s.transforming||s.phase!==1||a.broken)return;
    if(!a.called&&s.phase===1&&mahoraga&&mahoraga.alive&&s.hp<=s.maxHp*.50){
      const flank=s.x>=gojo.x?1:-1;
      a.called=true;a.beast={key:'agito',x:clamp(s.x+160*flank,48,W-48),y:GROUND,w:48,h:82,hp:500,maxHp:500,age:0,dir:-flank,facing:-flank,step:0,moving:false,vx:0,vy:0,onGround:true,blown:0,side:flank};
      for(const k of timers)a.beast[k]=0;
      banner(s,'beast',125);doShake(7);
    }
    const b=a.beast;if(!b||todoDuelBystander(b))return;
    b.age++;
    // 60 Hz：每两帧恢复一点，禁疗和满血期间不积攒。
    if(!(b.age%2)&&s.hp<s.maxHp&&!(s.rctBlock>0))s.hp=Math.min(s.maxHp,s.hp+1);
    const wasMoving=b.moving;
    b.moving=false;
    const held=timers.some(k=>b[k]>0);
    for(const k of timers)if(b[k]>0)b[k]--;
    const locked=naoyaFrozen(b)||uraumeFallFrozen(b)||naoyaRushCaught(b)||yukiGarudaRestrained(b)||b.todoDuelCaught||yrLocked(b)||b.ryoHeld>0||miwaActionLocked(b);
    beastBolt(b,held||locked||b.blown>0);
    if(locked)return;
    if(b.blown>0){
      b.vx=b.blownDir*RED_PUSH_SPD;
      if(--b.blown===0||(b.x+b.vx-b.blownTargetX)*b.blownDir>=0){
        b.x=b.blownTargetX;b.blown=b.vx=0;b.redPin=redPinTail(b,b.x<=30||b.x>=W-30);
      }
    }
    const before=b.x;
    physics(b);
    if(held||b.blown>0||!b.onGround||Math.abs(b.vx)>1||Math.abs(b.x-before)>2)return;
    // 被绕后时先朝远离玩家的方向退；只在被逼到墙角时穿过玩家换边。
    const dx=b.x-gojo.x,behind=Math.sign(s.x-gojo.x)||b.side;
    if(b.escape && dx*b.escape>130)b.escape=0;
    if(!b.escape){
      if(Math.abs(dx)>2)b.side=Math.sign(dx);
      const room=behind>0?W-48-gojo.x:gojo.x-48;
      if(behind!==b.side&&Math.abs(dx)>210&&Math.abs(s.x-gojo.x)>65&&room>145)b.escape=behind;
      if(Math.abs(dx)<120&&(b.side<0?b.x<55:b.x>W-55))b.escape=-b.side;
    }
    const side=b.escape||b.side;
    const target=clamp(side>0?Math.max(s.x+160,gojo.x+240):Math.min(s.x-160,gojo.x-240),48,W-48);
    const delta=target-b.x;
    // 面向玩家侧移；贴身交错时保留朝向，避免蛇尾瞬间反复换边。
    if(Math.abs(dx)>26)b.dir=-Math.sign(dx);
    b.facing=b.dir;
    const move=Math.sign(delta),dist=Math.abs(delta);
    const continuing=wasMoving&&b.followDir===move;
    // 起步和停车用不同距离。小幅跟随要持续偏离，换边或避险不延迟。
    const urgent=b.escape||Math.abs(dx)<165||dist>70;
    if(continuing||urgent||dist<=32){b.intent=0;b.waitMove=0;}
    else if(b.intent!==move){b.intent=move;b.waitMove=1;}
    else b.waitMove++;
    b.moving=dist>7&&!!(continuing||urgent||b.waitMove>=6);
    if(b.moving){
      const speed=(Math.abs(dx)<165?3.1:2.25)*uraumeSlowRate(b)*(b.slowT>0?.5:1)*(b.hySlow>0?.5:1)*(b.mgSlowT>0?MG.rSlow:1)*(b.jogoSlowT>0?JOGO.rSlow:1);
      b.followDir=move;
      b.x+=move*speed;b.step=(1+b.step+move*b.dir*speed/63)%1;
    }
  }
  function blocked(s){return s.stun>0||s.redPin>0||s.beamLock>0||s.domainStun>0||s.bind>0||s.ryoHeld>0||s.kotodamaLock>0||s.paralyze>0||s.blown>0||s.todoDuelCaught||naoyaRushCaught(s)||yukiGarudaRestrained(s)||uraumeFallFrozen(s)||yrLocked(s);}
  function sealed(s,id){
    if((id==='water'||id==='rabbit')&&(s.abyss.broken||s.phase!==1))return true;
    return id==='thunder'?!s.kamutoke:(s.skillSeal>0||s.jutsuSealed>0||((id==='lattice'||id==='grid')&&s.dismantleSealed>0));
  }
  const special=id=>id==='ground'||id==='lattice';
  function release(s){
    if(A.naoyaRush&&A.naoyaRush.target===s)naoyaReleaseOnHpLock(s,'naoya_r');
    if(A.yukiGaruda&&A.yukiGaruda.target===s)A.yukiGaruda.mode='return';
    if(A.todoBroSequence&&A.todoBroSequence.target===s){A.todoBroSequence.launch=false;A.todoBroSequence.end=frame;todoBroSequenceTick(A);}
    for(let i=ryoGrabs.length-1;i>=0;i--)if(ryoGrabs[i].target===s){ryoGrabEnd(ryoGrabs[i]);ryoGrabs.splice(i,1);}
    if(yrLocked())yrForceEnd();
    for(const k of timers)if(k!=='domainStun')s[k]=0;
    s.naoyaFreezeUntil=s.uraumeFallFreezeUntil=s.blown=s.ryoThrow=s.vx=s.vy=0;
    s.uraumeFrozenPose=s.todoWallFlight=null;s.todoDuelCaught=false;
  }
  function inVoid(s){return s.domainStun>0||s.abyss.voidFrame===frame;}
  function lockDomain(s){
    const a=s.abyss;
    if(a.veil>0){a.veil=0;if(a.fx&&a.fx.id==='rabbit')a.fx=null;}
    if(a.cast)cancel(s);
  }
  function waterOrigin(s,c){c.sx=s.x;c.sy=s.y-s.h*.74;}
  function begin(s,id){
    if(bossDomainLocked(s)||inVoid(s)||s.spaceLock||s.transforming||sealed(s,id))return false;
    const a=s.abyss,m=moves[id],dir=gojo.x>=s.x?1:-1;
    const c=a.cast={id,t:0,end:m[2],dir,x:gojo.x,y:gojo.y-gojo.h/2,sx:s.x,sy:s.y-s.h/2,n:0};
    s.attacking=s.telegraph=0;
    if(id==='water'){waterOrigin(s,c);c.lockAt=c.end-18;}
    if(id==='lattice'){
      // 按角色中心判定，地面站姿始终位于一行空格内。
      const step=100+Math.floor(rnd()*31);
      c.cols=[];c.rows=[];c.radius=25;
      a.gridX=(a.gridX==null?Math.floor(rnd()*step):a.gridX+Math.round(step*(.24+.52*rnd())))%step;
      const mid=GROUND-gojo.h/2+Math.floor(rnd()*13)-6;
      for(let x=a.gridX-step;x<W+step;x+=step)c.cols.push(x);
      for(let y=mid+step*2.5;y>-step;y-=step)c.rows.push(y);
    }
    if(special(id)){
      a.nextBig=id==='ground'?'lattice':'ground';
      if(yrLocked())yrForceEnd();
      if(s.todoDuelCaught)release(s);
      sfx.charge();
    }
    a.cd[id]=m[1];a.black=false;s.vx=0;s.facing=dir;
    banner(s,id,id==='thunder'?106:Math.max(64,m[2]+14));
    if(id==='rabbit'){
      release(s);c.x=gojo.x<W/2?W-88:88;s.x=c.x;s.y=GROUND;s.onGround=true;s.facing=-Math.sign(s.x-gojo.x);
      a.veil=24;fire(s,c);
    }
    return true;
  }
  function choose(s,d){
    const a=s.abyss;
    if(a.gap||s.domainActive>0||s.telegraph>0||s.attacking>9||s.domainCd<90||fugaBoss||!s.onGround)return false;
    // 魔虚罗仍走适应触发的专用版本，避免两种同预警火斩交替出现。
    if(s.phase===2&&!s.spaceSlashUsed&&gojo.key!=='mahoraga'&&!a.cd.fuga&&!sealed(s,'fuga')){
      startBossFuga(true);
      a.cd.fuga=1800;a.gap=FUGA_BOSS.aim+60;s.aiTimer=58;
      return true;
    }
    const big=a.nextBig||'lattice';
    const list=s.phase===1?(d<150?['rabbit']:['water']):
      (d<155?['ground','lattice']:[big,'grid','lattice','ground']);
    const id=list.find(k=>!a.cd[k]&&!sealed(s,k));if(!id)return false;
    return begin(s,id);
  }
  function strike(s,n,net){return damageGojo(n*s.dmgMult*sukunaAtkMul()*(s.daze>0 ? .75 : 1),'slash',net?{netBoss:s,netKind:net}:undefined);}
  function unsafe(c,g){return c.id==='ground'?g.onGround||g.y>=GROUND:
    c.cols.some(x=>Math.abs(g.x-x)<=c.radius)||c.rows.some(y=>Math.abs(g.y-g.h/2-y)<=c.radius);}
  function fire(s,c){
    const a=s.abyss,g=gojo,id=c.id;
    a.fx=Object.assign({},c,{age:0,life:15});
    const dx=g.x-c.sx,dy=g.y-g.h/2-c.sy;
    if(id==='rabbit'){
      a.fx.life=42;sfx.shatter();
    }else if(id==='water'){
      const vx=c.x-c.sx,vy=c.y-c.sy;
      if(dx*vx+dy*vy>=0&&Math.abs(dx*vy-dy*vx)<(28+gPadX())*Math.hypot(vx,vy))strike(s,65);
      sfx.enemySlash();
    }else if(special(id)){
      a.fx.life=28;
      if(state==='play'&&g.hp>0&&unsafe(c,g))strike(s,id==='ground'?74:78,id==='lattice'?id:null);
      doShake(12);sfx.shrineSlash();sfx.melee();
    }else if(id==='thunder'){
      lightning(c.x);if(++c.n<3){c.t=0;c.end=27;c.x=g.x;return;}
    }else if(id==='grid'){
      a.fx.life=60;a.fx.head=c.sx;a.fx.hit=false;sfx.enemySlash();
    }
    a.cast=null;a.gap=156;s.aiTimer=58;
  }
  function tick(s){
    const a=s.abyss;
    if(s.hp<=0)return true;
    const domainHold=bossDomainLocked(s);
    if(domainHold)lockDomain(s);
    if(a.veil>0){release(s);s.x=a.fx.x;s.y=GROUND;a.veil--;}
    if(a.gap)a.gap--;if(a.blackCd)a.blackCd--;
    for(const k in a.cd)if(a.cd[k])a.cd[k]--;
    const f=a.fx;
    if(f){
      if(++f.age>=f.life)a.fx=null;
      else if(f.id==='grid'){
        f.head+=f.dir*18;
        if(!f.hit&&Math.abs(gojo.x-f.head)<24+gPadX()&&gojo.y>GROUND-180){f.hit=true;strike(s,78,'grid');if(gojo.hp<=0)return true;}
      }
    }
    if(state!=='play'||a.veil>0||domainHold)return true;
    // 合击最后一脚的飞行和撞墙只保护自身硬直，普通踢击照常触发兔脱。
    if(a.duelStun>0){
      if(s.stun>0){a.duelStun--;return false;}
      a.duelStun=0;
    }
    const stop=blocked(s)||naoyaFrozen(s)||s.pullHold>0||s.ripperLock>0||s.ryoThrow>0;
    if(inVoid(s)){if(a.cast)cancel(s);return true;}
    // 反制只在空闲时起手，不覆盖已经给出预警的招式。
    if(stop&&!s.spaceSlashUsed&&!fugaBoss&&!a.cast){
      const options=s.phase===1?['rabbit']:a.gap?[]:[a.nextBig||'lattice','ground','lattice'];
      const counter=options.find(id=>!a.cd[id]&&!sealed(s,id));
      if(counter)return begin(s,counter);
    }
    const c=a.cast;if(!c)return false;
    if(sealed(s,c.id)){cancel(s);return false;}
    if(s.stun>0)s.stun--;
    if(!stop)s.vx=0;
    c.t++;
    if(c.id==='water'&&c.t<=c.lockAt){
      waterOrigin(s,c);c.x=gojo.x;c.y=gojo.y-gojo.h/2;
      if(c.x===c.sx&&c.y===c.sy)c.x+=c.dir;
      if(c.x!==c.sx)s.facing=Math.sign(c.x-c.sx);
    }
    if(c.t>=c.end)fire(s,c);
    return true;
  }
  function line(x,y,X,Y,col,w){ctx.strokeStyle=col;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke();}
  function healFlow(b,s){
    if(s.hp<=0||s.hp>=s.maxHp||s.rctBlock>0||s.transforming||s.phase!==1||s.abyss.broken||todoDuelBystander(b))return;
    const t=b.age,pulse=.5+.5*Math.sin(t*Math.PI/36),alpha=ctx.globalAlpha;
    ctx.save();
    function healingLight(x,y,d){
      const r=20+4*pulse;
      const light=ctx.createRadialGradient(x,y,0,x,y,r);
      light.addColorStop(0,'#ebfff6');light.addColorStop(.32,'rgba(71,255,172,.75)');light.addColorStop(1,'rgba(26,255,153,0)');
      ctx.globalAlpha=alpha*(.72+.28*pulse);ctx.fillStyle=light;ctx.fillRect(x-r,y-r,2*r,2*r);
      ctx.fillStyle='#e2fff1';
      for(let i=0;i<3;i++){
        const p=((t+i*18+(d>0?8:0))%54)/54;
        const u=x+d*(8+i*4),v=y+18-34*p,size=3*Math.sin(p*Math.PI);
        ctx.beginPath();ctx.moveTo(u,v-size*1.7);ctx.lineTo(u+size,v);ctx.lineTo(u,v+size*1.7);ctx.lineTo(u-size,v);ctx.fill();
      }
    }
    for(const d of [-1,1]){
      healingLight(b.x+d*16,b.y-149,d);
      healingLight(s.x+d*16,s.y-s.h*.44,d);
    }
    ctx.restore();
  }
  function beast(b){
    ctx.save();ctx.translate(b.x,b.y);ctx.scale(b.dir,1);
    const pose=b.moving?AgitoRig.walk(b.step):AgitoRig.idle(b.age/60);
    const bolt=b.bolt;
    if(bolt){
      // 最后四帧落爪，命中后收势。保留步态与落脚位置。
      const t=bolt.t,ap=bolt.live?.54+.46*bolt.age/bolt.life:
        t<23?.38*t/23:t<32?.38+.04*(t-23)/9:.42+.12*(t-32)/4;
      const swing=AgitoRig.attack(ap),mixIn=Math.min(1,t/6,bolt.live?(bolt.life-bolt.age)/6:1);
      pose.shoulder=(pose.shoulder||0)*(1-mixIn)+swing.shoulder;
      pose.guard=swing.guard;pose.lean=(pose.lean||0)+swing.lean;pose.nod=(pose.nod||0)+swing.nod;
    }
    AgitoRig.draw(ctx,pose);
    if(bolt){
      const power=bolt.live?Math.max(0,1-bolt.age/8):bolt.t/bolt.end;
      ctx.globalAlpha*=power;
      ctx.translate((pose.shift||0)*1.75,-522*.1435+(pose.weight||0)*1.75);
      ctx.rotate(pose.lean||0);ctx.translate(168*.1435,-215*.1435);ctx.rotate(pose.shoulder);
      ctx.translate(137*.1435,401*.1435);
      ctx.fillStyle='#b76dff66';ctx.beginPath();ctx.arc(0,0,8+power*6,0,Math.PI*2);ctx.fill();
      ctx.rotate(Math.floor(b.age/3)*1.7);
      for(let i=0;i<3;i++){
        ctx.rotate(2.094);line(0,0,5,-10,'#fbeaff',2);line(5,-10,0,-8,'#fbeaff',2);line(0,-8,4,-19,'#d496ff',1.6);
      }
    }
    ctx.restore();
    drawSummonBar(b,b.y-174,'颚吐');drawMahoStatus(b,b.y-174);
    if(naoyaFrozen(b))drawNaoyaGlass(b);
    if(uraumeFallFrozen(b))drawUraumeFrozenShell(b);
  }
  function label(text,x,y,size,col){ctx.textAlign='center';ctx.font='900 '+size+'px Microsoft YaHei';ctx.strokeStyle='#100814';ctx.lineWidth=4;ctx.strokeText(text,x,y);ctx.fillStyle=col;ctx.fillText(text,x,y);}
  function effect(c,live){
    ctx.save();AbyssArt.effect(c,live);ctx.restore();
  }
  function world(s){
    const a=s.abyss;ctx.save();
    if(a.fx){ctx.save();effect(a.fx,true);ctx.restore();}
    if(a.cast)effect(a.cast,false);
    if(a.beast&&a.beast.bolt)effect(a.beast.bolt,!!a.beast.bolt.live);
    if(a.beast){beast(a.beast);healFlow(a.beast,s);}
    ctx.restore();
  }
  function hud(s){
    const a=s.abyss,c=a.cast;ctx.save();
    if(c&&special(c.id))AbyssArt.marker(unsafe(c,gojo));
    if(!s.spaceSlash&&frame<120&&!a.skip&&!s.transforming&&!c&&!a.fx){
      ctx.globalAlpha=Math.min(1,(120-frame)/24);ctx.fillStyle='#100614a0';ctx.fillRect(0,140,W,86);
      label('人 外 魔 境   /   新 宿 决 战',480,164,13,'#efb796');label('诅咒之王 · 两面宿傩',480,204,30,'#fff1d8');
      line(310,218,650,218,'#c63b43',2);
    }
    ctx.restore();
  }
  function skip(){if(typeof sukuna!=='undefined'&&sukuna&&sukuna.abyss)sukuna.abyss.skip=true;}
  window.addEventListener('pointerdown',skip);window.addEventListener('keydown',skip);
  return {init,choose,begin,clear,release,hidden,lockDomain,rollBlack,blackHit,hurt,wound,beastTick,tick,world,hud,halfCut,banner,drawChant,chantAt,stopChant,wheelDamage,breakShadows};
})();
