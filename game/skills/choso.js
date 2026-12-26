const CHOSO_RED = '#e45166';
const chosoSfx = {
  beamStart() {
    fxStream(()=>noiseHit(.19,.16,2400));
    audioTone(190,720,.14,'triangle',.095);
    audioTone(112,55,.24,'sine',.14);
  },
  beamPulse(hit) {
    fxStream(()=>noiseHit(.23,.085,1550));
    if(!hit) return;
    fxStream(()=>noiseHit(.065,.14,3500));
    audioTone(138,65,.085,'sine',.12);
  },
  beamEnd() {
    fxStream(()=>noiseHit(.095,.075,1100));
    audioTone(270,83,.13,'triangle',.065);
  },
  stoneThrow() {
    fxStream(()=>noiseHit(.15,.16,2450));
    audioTone(490,160,.17,'triangle',.115);
  },
  stoneHit() {
    fxStream(()=>{noiseHit(.075,.22,950);noiseHit(.095,.10,4100);});
    audioTone(125,47,.19,'sine',.22);
  },
  novaCharge() {
    fxStream(()=>noiseHit(.36,.10,750));
    audioTone(92,250,.42,'sawtooth',.063);
    audioTone(420,920,.27,'triangle',.054,.10);
  },
  novaBurst() {
    fxStream(()=>{noiseHit(.27,.27,1050);noiseHit(.085,.15,4800);});
    audioTone(93,31,.36,'sine',.26);
    audioTone(220,63,.21,'triangle',.16);
  },
  surge() {
    audioTone(87,43,.19,'sine',.19);
    audioTone(97,45,.23,'sine',.23,.21);
    audioTone(118,255,.58,'sawtooth',.075,.23);
    fxStream(()=>noiseHit(.55,.13,820));
  },
};
function chosoImpact(x,y,r,strong) {
  fxRings.push({x,y,t:0,dur:strong?23:13,r0:5,r1:r,color:CHOSO_RED,w:strong?6:3});
  fxStream(()=>burst(x,y,strong?26:8,CHOSO_RED,strong?10:5,strong?28:16));
  doShake(strong?15:4);
}

const CHOSO_BLOOD_CAP=300;
function chosoGain(a,amount,boost=true){
  a.chosoLife=Math.min(CHOSO_BLOOD_CAP,(a.chosoLife||0)+Math.round(amount*(boost && a.chosoSurge>0?1.5:1)));
}
function chosoDamage(a,f,amount,type){
  return miwaCut(a,f,Math.round(amount*(a.chosoSurge>0?1.3:1)),'choso_'+type)>0;
}
function chosoJ(){
  const a=gojo,dir=skillDir(a);
  setCd('atk',a.cdMax.atk);
  const f=yukiHitTargets(a,a.x-dir*20,a.x+dir*64,a.y-a.h-22,a.y+23)[0];
  if(f && chosoDamage(a,f,28,'atk')){
    chosoGain(a,15);applyBasicKnockback(f,dir);sfx.melee();
  }
}
function chosoQ(){
  const a=gojo;
  if(a.chosoBeam) return;
  const dir=skillDir(a);
  a.facing=dir;
  a.chosoBeam={age:0,dir,x:a.x,angle:0,
    duration:48+11*Math.floor((a.chosoLife||0)/25)};
  a.chosoLife=0;a.vx=0;a.vy=Math.max(0,a.vy);
  a.blinkInvuln=Math.max(a.blinkInvuln||0,2);
  announce(CHARS.choso.skills.q.name,'「赤血操术。」',CHOSO_RED,54);chosoSfx.beamStart();
  doShake(4);
}
function chosoEndBeam(a){
  if(!a.chosoBeam) return;
  a.chosoBeam=null;setCd('q',a.cdMax.q,a);
  chosoSfx.beamEnd();
  a.blinkInvuln=Math.max(a.blinkInvuln||0,60);
}
function chosoE(){
  const a=gojo,dir=skillDir(a);
  setCd('e',a.cdMax.e);
  (a.chosoStones || (a.chosoStones = [])).push({x:a.x+dir*24,y:a.y-a.h*.52,dir,age:0});
  announce('血腥磊','「接住了。」',CHOSO_RED,50);chosoSfx.stoneThrow();
}
function chosoF(){
  const a=gojo;
  a.chosoBufferedQ=false;
  const target=todoTarget(a,Infinity);
  a.chosoNovaTarget=target ? {maho:target===mahoraga,agito:target.key==='agito',x:target.x,y:target.y-target.h*.5} : null;
  setCd('f',a.cdMax.f);
  a.vx=0;
  startCharge('f',27,'超新星','「全都炸开吧。」',CHOSO_RED,chosoSfx.novaCharge);
}
function chosoNovaCenter(a){
  const lock=a.chosoNovaTarget;
  if(!lock) return null;
  const target=lock.agito?agitoTarget():lock.maho?mahoraga:foeOfF(a);
  if(target && target.hp>0 && !tbossGhost(target)){
    return {x:target.x,y:target.y-target.h*.5};
  }
  return lock;
}
function chosoFireF(){
  const a=gojo,center=chosoNovaCenter(a);
  a.chosoNovaTarget=null;
  if(!center) return;
  a.facing=Math.sign(center.x-a.x)||a.facing;
  chosoNovaBurst(a,center.x,center.y);
}
function chosoNovaBurst(a,x,y){
  (a.chosoBursts || (a.chosoBursts = [])).push({x,y,t:0});
  chosoImpact(x,y,162,true);chosoSfx.novaBurst();doFlash('#ed4865',.18);
  let hit=false;
  for(const f of yukiHitTargets(a,x-126,x+126,y-107,y+107)){
    if(Math.hypot(f.x-x,f.y-f.h*.5-y)>135) continue;
    if(brawlThreeVsThree() && f.dodgeInvuln>0) continue;
    if(!chosoDamage(a,f,260,'nova')) continue;
    hit=true;
    if(!f.spaceLock && !f.transforming) f.stun=Math.max(f.stun||0,60);
  }
  if(hit) chosoGain(a,100);
}
function chosoR(){
  const a=gojo;
  if(a.chosoSurge>0) return;
  a.chosoSurge=360;chosoGain(a,150,false);
  a.chosoSurgeOrigin=a.x;
  setCd('r',a.cdMax.r);
  for(const f of jogoFoesOf(a)){
    if(!tbossGhost(f) && !f.spaceLock && !f.transforming) f.stun=Math.max(f.stun||0,60);
  }
  for(const p of projectiles){
    if(!p || p.dead) continue;
    const owner=(p.cast && p.cast.caster) || p.owner || (p.type==='dismantle'?B:A);
    if(owner!==foeOfF(a) && (brawl() || !mahoraga || owner!==mahoraga)) continue;
    p.dead=true;
    if(!p.noDmg && !(p.spawnWait>0)) fxStream(()=>burst(p.x,p.y,5,CHOSO_RED,4,12));
  }
  announce('赫鳞跃动','「血液，奔涌起来吧。」',CHOSO_RED,72);
  chosoImpact(a.x,a.y-a.h*.5,105,true);chosoSfx.surge();
  fxRings.push({x:a.x,y:a.y-a.h*.46,t:0,dur:27,r0:24,r1:154,color:'#a41a43',w:8});
  doFlash('#a90e37',.23);
}
function chosoBlink(){
  const a=gojo;
  chosoEndBeam(a);setCd('blink',a.cdMax.blink);
  const invuln=a.blinkInvuln||0,dodgeInvuln=a.dodgeInvuln||0;
  blinkMove(180,21,0,CHOSO_RED,'闪避');
  a.blinkInvuln=Math.max(a.blinkInvuln,invuln);
  a.dodgeInvuln=Math.max(a.dodgeInvuln,dodgeInvuln);
}
function chosoTick(){
  for(const a of [A,B]){
    if(!a || a.key!=='choso' || a.hp<=0) continue;
    if(a.chosoSurge>0) a.chosoSurge--;
    a.chosoRegen=(a.chosoRegen||0)+1;
    if(a.chosoRegen>=60){a.chosoRegen=0;chosoGain(a,3,false);}
    const q=a.chosoBeam;
    if(q){
      if(uraumeFallFrozen(a)||naoyaFrozen(a)||a.stun>0||a.bind>0||a.paralyze>0||
         a.domainStun>0||a.ryoHeld>0||a.kotodamaLock>0) chosoEndBeam(a);
      else {
        a.x=q.x;a.vx=0;
        a.blinkInvuln=Math.max(a.blinkInvuln||0,2);
        a.facing=q.dir;
        if(++q.age%12===0){
          const x=a.x+q.dir*22,y=a.y-a.h*.55,dx=q.dir,dy=0;
          let hit=false;
          for(const f of jogoFoesOf(a)){
            if(tbossGhost(f)) continue;
            const fx=f.x-x,fy=f.y-f.h*.5-y;
            if(fx*dx+fy*dy < -12 || Math.abs(fx*dy-fy*dx)>12+f.h*.28) continue;
            if(chosoDamage(a,f,50,'beam')){
              if(!f.spaceLock && !f.transforming) f.stun=Math.max(f.stun||0,14);
              hit=true;
              const impactY=f.y-f.h*.5;
              fxRings.push({x:f.x,y:impactY,t:0,dur:9,r0:4,r1:34,color:'#ff8094',w:3});
              fxStream(()=>burst(f.x,impactY,9,'#d52550',8,14));
            }
          }
          if(hit) doShake(5);
          if(q.age<q.duration || hit) chosoSfx.beamPulse(hit);
        }
        if(q.age>=q.duration) chosoEndBeam(a);
      }
    }
    if(a.chosoStones) a.chosoStones=a.chosoStones.filter(stone=>{
      const old=stone.x;stone.x+=stone.dir*18;stone.age++;
      const f=yukiHitTargets(a,old,stone.x,stone.y-25,stone.y+25).sort((x,y)=>(x.x-y.x)*stone.dir)[0];
      if(!f) return stone.x>=0 && stone.x<=duelRight(0);
      if(chosoDamage(a,f,150,'stone')){
        chosoGain(a,50);
        if(!f.spaceLock&&!f.transforming) f.stun=Math.max(f.stun||0,90);
        chosoImpact(f.x,stone.y,52,false);
        fxStream(()=>burst(f.x,stone.y,6,'#a52546',7,16));
        chosoSfx.stoneHit();
      }
      return false;
    });
    if(a.chosoBursts) a.chosoBursts=a.chosoBursts.filter(burst=>++burst.t<=22);
  }
}
