function yukiDomain(actor) {
  return domains.find(d => d.type === 'yuki' && d.owner === actor && !d.collapsing);
}
function yukiScheduleDomainDrop(actor, target) {
  const domain=yukiDomain(actor);
  if(domain) (actor.yukiMeteors || (actor.yukiMeteors = [])).push({target, lockAt:frame+30, impactAt:frame+37});
}
const YUKI_SHIELD_RECHARGE = 600;
function yukiShield(actor) {
  if(actor.key!=='yuki') return false;
  if(frame<(actor.yukiShieldInvulnUntil||0)) return true;
  if(frame<(actor.yukiShieldAt||0)) return false;
  actor.yukiShieldInvulnUntil=frame+60;
  actor.yukiShieldAt=frame+YUKI_SHIELD_RECHARGE;
  yukiRing(actor.x,actor.y-actor.h*.55,88);
  floater(actor.x,actor.y-actor.h-25,'凰轮 · 庇护','#ffe2a7',18);
  sfx.yukiGuard();
  return true;
}

function yukiStrike(actor, target, damage, kind) {
  const distance = Math.hypot(target.x - actor.x, (target.y - target.h / 2) - (actor.y - actor.h / 2));
  const bonus = kind === 'domain' ? 0 : .50 * clamp((400 - distance) / 300, 0, 1);
  return miwaCut(actor,target,Math.round(damage * (1 + bonus)),'yuki_'+kind)>0;
}
function yukiHitTargets(actor, x0, x1, top, bottom) {
  const left = Math.min(x0, x1), right = Math.max(x0, x1);
  return jogoFoesOf(actor).filter(foe => {
    if (tbossGhost(foe) || foe.transforming || foe.spaceLock) return false;
    const halfW = (foe.w || 34) / 2;
    return foe.x + halfW >= left && foe.x - halfW <= right
      && foe.y >= top && foe.y - foe.h <= bottom;
  });
}
function yukiJ() {
  const actor=gojo, dir=skillDir(actor);
  actor.yukiMotion=null;
  setCd('atk',actor.cdMax.atk);
  const foe=yukiHitTargets(actor,actor.x-dir*24,actor.x+dir*62,actor.y-actor.h-12,actor.y+28)[0];
  if(foe && yukiStrike(actor,foe,J_DMG.yuki,'atk')){
    applyBasicKnockback(foe, Math.sign(foe.x-actor.x)||dir); sfx.melee();
  }
}
function yukiRing(x,y,r) {
  fxRings.push({x,y,t:0,dur:18,r0:8,r1:r,color:'#f4ca89',w:4});
}
function yukiQ() {
  const actor=gojo;
  const target=todoTarget(actor,Infinity);
  const dir=skillDir(actor, (target && Math.sign(target.x-actor.x)) || actor.facing);
  actor.facing=dir;
  setCd('q',actor.cdMax.q);
  actor.yukiMotion={slot:'q',dir,steps:0};
  sfx.yukiWhipLift();
  announce('假想质量','「星之怒——！」','#f4ca89',54);
}
function yukiWhipPoint(age, t) {
  const reach=1-t;
  const lift=clamp(age/6,0,1);
  const sweep=clamp((age-6)/4,0,1);
  const snap=sweep*sweep*(3-2*sweep);
  const recover=clamp((age-10)/9,0,1);
  const root=-1.05-.82*lift+2.43*snap+.18*recover;
  const bend=-1.65-.48*Math.sin(Math.PI*sweep)+1.49*snap+1.28*recover;
  const tip=root+bend*reach;
  return [142*(Math.sin(tip)-Math.sin(root))/bend,142*(Math.cos(root)-Math.cos(tip))/bend];
}
function yukiWhipBreak(actor, motion) {
  const foe=foeOfF(actor);
  const duel=brawl(), x=actor.x+motion.dir*14, y=actor.y-actor.h*.65;
  const sweep=Array.from({length:25},(_,i)=>[
    yukiWhipPoint(motion.steps-1,i/24),yukiWhipPoint(motion.steps,i/24)
  ]);
  for(let i=projectiles.length-1;i>=0;i--){
    const p=projectiles[i];
    if(!p || p.dead || p.spawnWait>0) continue;
    const owner=(p.cast && p.cast.caster) || p.owner || (p.type==='dismantle' && !duel?B:A);
    if(owner===actor || (owner!==foe && (duel || owner!==mahoraga))) continue;
    const r=(p.r||0)+8;
    const dx=(p.x-x)*motion.dir,dy=p.y-y;
    if(Math.abs(dx)>155+r || Math.abs(dy)>155+r) continue;
    // 下挥时护住膝部到脚边，防止低飞弹体从鞭身下方穿进近身。
    const lowIncoming=(p.vx||0)*motion.dir<0 &&
      (p.x-actor.x)*motion.dir>=0 && dx<=52+r &&
      p.y+r>=actor.y-actor.h*.35 && p.y-r<=actor.y+8;
    const touched=sweep.some(([[ax,ay],[bx,by]])=>{
      const sx=bx-ax,sy=by-ay;
      const t=clamp(((dx-ax)*sx+(dy-ay)*sy)/(sx*sx+sy*sy||1),0,1);
      return Math.hypot(dx-ax-t*sx,dy-ay-t*sy)<=r;
    });
    if(!touched && !lowIncoming) continue;
    yukiRing(p.x,p.y,35);
    fxStream(()=>burst(p.x,p.y,9,'#ffe2a7',5,17));
    projectiles.splice(i,1);
  }
}
function yukiWhipTick(actor, motion) {
  if (uraumeFallFrozen(actor) || naoyaFrozen(actor)) return;
  actor.facing=motion.dir;
  motion.steps++;
  if(motion.steps>=19){actor.yukiMotion=null;return;}
  if(motion.steps>=7 && motion.steps<=10) yukiWhipBreak(actor,motion);
  if(motion.steps!==10) return;
  const dir=motion.dir, x=actor.x, y=actor.y;
  // 外段沿着挥落方向扫，近身段覆盖肩后和脚下，避免从高处下砸时擦过头顶。
  const front=yukiHitTargets(actor,x-dir*8,x+dir*154,y-actor.h-36,y+58);
  const close=yukiHitTargets(actor,x-dir*42,x+dir*82,y-actor.h-12,y+112);
  const distance=foe=>Math.hypot(foe.x-x,clamp(y-actor.h*.5,foe.y-foe.h,foe.y)-(y-actor.h*.5));
  const target=front.concat(close).sort((a,b)=>distance(a)-distance(b))[0];
  const impactX=clamp(x+dir*145,20,duelRight(20));
  yukiRing(impactX,actor.y-5,103);
  doShake(7);sfx.yukiWhipLand();
  if(!target || !yukiStrike(actor,target,80,'q')) return;
  sfx.yukiWhipHit();
  const hitY=target.y-target.h*.5;
  yukiRing(target.x,hitY,104);
  fxStream(()=>burst(target.x,hitY,14,'#ffe2a7',8,23));
  doShake(19);
  doFlash('#ffe5bf',.13);
  const ball=actor.yukiGaruda;
  if(ball && ball.mode==='bind' && ball.target===target) ball.mode='return';
  yukiScheduleDomainDrop(actor,target);
  if(!target.transforming && !target.spaceLock){
    const knockDir=Math.sign(target.x-x)||dir;
    target.vx=knockDir*34;target.vy=-7;
    target.stun=Math.max(target.stun||0,30);
    target.onGround=false;target.platY=undefined;
    target.yukiWall={dir:knockDir,until:frame+34};
  }
}
function yukiE() {
  const actor=gojo,dir=skillDir(actor);
  setCd('e',actor.cdMax.e);
  actor.yukiMotion={slot:'e',start:frame};
  const start = actor.yukiGaruda || yukiGarudaOrbit(actor);
  const phase = yukiGarudaOrbit(actor).phase;
  actor.yukiGaruda={mode:'kick',age:0,dir,x:start.x,y:start.y,
    startX:start.x-actor.x,startY:start.y-actor.y,phase,hits:[]};
  announce('凰轮·流星踢','「凰轮！」','#f4ca89',54);
}
const YUKI_GARUDA_BIND_FRAMES = 120;
function yukiGarudaRestrained(foe) {
  if (!foe || foe.hp<=0 || foe.transforming || foe.spaceLock) return false;
  return [A,B].some(owner => owner && owner.hp>0 && owner.yukiGaruda && owner.yukiGaruda.mode==='bind' &&
    owner.yukiGaruda.target===foe && owner.yukiGaruda.age<YUKI_GARUDA_BIND_FRAMES);
}
function yukiIsMahoraga(foe) {
  return foe===mahoraga || foe.key==='mahoraga';
}
function yukiF() {
  const actor=gojo, target=todoTarget(actor,Infinity,false,yukiIsMahoraga);
  if(!target) return;
  actor.yukiMotion=null;
  const old=actor.yukiGaruda;
  setCd('f',actor.cdMax.f);
  const dir=Math.sign(target.x-actor.x)||actor.facing||1;
  actor.facing=dir;
  const pullX=clamp(actor.x+dir*34,30,duelRight(30));
  actor.yukiGaruda={mode:'seek',age:0,target,pullX,passed:new Set(),
    x:old ? old.x : yukiGarudaOrbit(actor).x,y:old ? old.y : yukiGarudaOrbit(actor).y};
  announce('凰轮·缠绕','「凰轮，缠住他！」','#f4ca89',54);
}
function yukiBlink() {
  setCd('blink',gojo.cdMax.blink);
  blinkMove(190,20,0,'#f4ca89','侧步');
}
function yukiR() {
  const actor=gojo;
  if(yukiDomain(actor)) return;
  actor.yukiMotion={slot:'r',start:frame};
  for(const foe of jogoFoesOf(actor)){
    if(foe.y<GROUND && !foe.transforming && !foe.spaceLock && !tbossGhost(foe)){
      foe.vy=Math.max(foe.vy,24);foe.platY=undefined;
    }
  }
  domains.push({type:'yuki',owner:actor,t:0,dur:480,cx:actor.x,cy:actor.y-actor.h*.55});
  announce('忉利天坠','「领域展开——忉利天坠。」','#f4ca89',120);
  doShake(12);sfx.yukiDomainOpen();
}
function yukiClearGarudaProjectiles(actor,ball,oldX,oldY) {
  const pathY=(oldY+ball.y)/2;
  for(const p of projectiles){
    if(!p || p.dead || p.noDmg || p.spawnWait>0) continue;
    const owner=(p.cast && p.cast.caster) || p.owner || (p.type==='dismantle' ? B : A);
    if(owner===actor || (owner!==foeOfF(actor) && (brawl() || owner!==mahoraga))) continue;
    const r=p.r||0;
    if(p.x<Math.min(oldX,ball.x)-30-r || p.x>Math.max(oldX,ball.x)+30+r ||
        Math.abs(p.y-pathY)>38+r+Math.abs(ball.y-oldY)/2) continue;
    p.dead=true;
    burst(p.x,p.y,8,'#ffe2a7',5,16);
  }
}
function yukiTick() {
  if(state!=='play' || clashActive() || cutsceneHold()) return;
  for(const foe of [A,B,mahoraga]){
    const wall=foe && foe.yukiWall;
    if(!wall) continue;
    if(foe.hp<=0 || frame>wall.until){foe.yukiWall=null;continue;}
    if(wall.dir*(foe.x-(wall.dir>0?duelRight(30):30))>=0){
      foe.yukiWall=null;
      foe.stun=Math.max(foe.stun||0,60);
      yukiRing(foe.x,foe.y-foe.h*.5,84);doShake(8);
    }
  }
  for(const actor of [A,B]){
    if(!actor || actor.key!=='yuki' || actor.hp<=0 || (actor===B && !brawl())) continue;
    if(actor.yukiMotion && actor.yukiMotion.slot==='q') yukiWhipTick(actor,actor.yukiMotion);
    const ball=actor.yukiGaruda;
    if(!ball) continue;
    const oldX=ball.x,oldY=ball.y;
    ball.age++;
    if(ball.mode==='kick'){
      const progress=clamp(ball.age/8,0,1);
      ball.x=actor.x+ball.startX*(1-progress)+ball.dir*26*progress;
      ball.y=actor.y+ball.startY*(1-progress)-actor.h*.25*progress;
      yukiClearGarudaProjectiles(actor,ball,oldX,oldY);
      if(ball.age>=8){ball.mode='flight';ball.age=0;sfx.yukiKick();}
    } else if(ball.mode==='flight' || ball.mode==='kickReturn'){
      const returning=ball.mode==='kickReturn';
      const orbit=returning ? yukiGarudaOrbit(actor) : null;
      const dx=orbit ? orbit.x-oldX : 0, dy=orbit ? orbit.y-oldY : 0;
      const distance=Math.hypot(dx,dy);
      const step=returning && distance ? Math.min(1,25/distance) : 0;
      const hitDir=returning ? (Math.sign(dx)||-ball.dir) : ball.dir;
      ball.x=returning ? oldX+dx*step : clamp(oldX+ball.dir*24,26,duelRight(26));
      if(returning) ball.y=oldY+dy*step;
      yukiClearGarudaProjectiles(actor,ball,oldX,oldY);
      const launchX=!returning && ball.age===1 ? actor.x-ball.dir*28 : oldX;
      for(const foe of yukiHitTargets(actor,launchX,ball.x,
        Math.min(oldY,ball.y)-25,Math.max(oldY,ball.y)+34)){
        if(ball.hits.includes(foe)) continue;
        ball.hits.push(foe);
        if(!yukiStrike(actor,foe,80,'ball')) continue;
        yukiScheduleDomainDrop(actor,foe);
        const qKnockbackActive=foe.yukiWall && frame<=foe.yukiWall.until;
        if(!foe.transforming && !foe.spaceLock) foe.stun=Math.max(foe.stun||0,30);
        if(!foe.transforming && !foe.spaceLock && !qKnockbackActive){
          foe.vx=hitDir*8;
          foe.vy=-5;
          foe.onGround=false;foe.platY=undefined;
        }
        yukiRing(foe.x,ball.y,110);doShake(10);sfx.yukiBallHit();
      }
      if(returning && distance<=25) actor.yukiGaruda=null;
      else if(!returning && (ball.x<=26 || ball.x>=duelRight(26))) {
        ball.mode='kickReturn';
        ball.age=0;
        ball.hits=[];
      }
    } else {
      const foe=ball.target;
      const grabbing=ball.mode==='seek';
      if(grabbing && (foe.hp<=0 || foe.transforming || foe.spaceLock || tbossGhost(foe) || ball.age>100)){
        ball.mode='return';continue;
      }
      if(ball.mode==='bind'){
        if(foe.hp<=0 || foe.transforming || foe.spaceLock || ball.age>=YUKI_GARUDA_BIND_FRAMES){ball.mode='return';continue;}
        const gap=ball.pullX-foe.x;
        foe.x+=Math.abs(gap)<=2 ? gap : clamp(gap*.30,-24,24);
        foe.vx=foe.vy=0;
        foe.facing=ball.targetFacing;
        ball.x=foe.x;ball.y=foe.y-foe.h*.52;
        continue;
      }
      const target=grabbing?{x:foe.x,y:foe.y-foe.h*.52}:yukiGarudaOrbit(actor);
      const dx=target.x-ball.x,dy=target.y-ball.y,dist=Math.hypot(dx,dy);
      if(dist>0) {
        ball.travelX=dx/dist;
        ball.travelY=dy/dist;
      }
      ball.x=dist>25 ? oldX+ball.travelX*25 : target.x;
      ball.y=dist>25 ? oldY+ball.travelY*25 : target.y;
      yukiClearGarudaProjectiles(actor,ball,oldX,oldY);
      if(grabbing){
        const pathY=(oldY+ball.y)/2;
        for(const crossed of yukiHitTargets(actor,oldX,ball.x,pathY-26,pathY+34)){
          if(!yukiIsMahoraga(crossed) || ball.passed.has(crossed)) continue;
          if(yukiStrike(actor,crossed,150,'bind')){
            ball.passed.add(crossed);
            yukiScheduleDomainDrop(actor,crossed);
          }
        }
      }
      if(dist>25 && (!grabbing || !yukiHitTargets(actor,ball.x-12,ball.x+12,ball.y-12,ball.y+12).includes(foe))) continue;
      if(!grabbing){
        burst(oldX,oldY,8,'#f7e8bc',3,13);
        burst(target.x,target.y,8,'#fff6de',3,13);
        actor.yukiGaruda=null;continue;
      }
      if(!yukiStrike(actor,foe,150,'bind')){ball.mode='return';continue;}
      ball.mode='bind';ball.age=0;
      ball.bindFacing=Math.sign(ball.travelX)||actor.facing||1;
      ball.targetFacing=foe.facing||-ball.bindFacing;
      if(dist>8){
        burst(oldX,oldY,7,'#f7e8bc',3,13);
        burst(target.x,target.y,9,'#fff6de',3,13);
      }
      foe.attacking=foe.telegraph=0;
      foe.charging=foe.dash=foe.mDash=0;
      foe.vx=0;foe.vy=0;
      yukiScheduleDomainDrop(actor,foe);
      yukiRing(foe.x,foe.y-foe.h*.52,75);sfx.yukiBind();
    }
  }
  for(const actor of [A,B]){
    if(!actor || !actor.yukiMeteors || !actor.yukiMeteors.length) continue;
    actor.yukiMeteors=actor.yukiMeteors.filter(drop=>{
      const foe=drop.target;
      if(actor.hp<=0 || foe.hp<=0 || !jogoFoesOf(actor).includes(foe)) return false;
      if(frame<drop.lockAt) return true;
      if (drop.x == null) drop.x = foe.x;
      if (drop.y == null) drop.y = foe.y-foe.h*.5;
      if(frame<drop.impactAt) return true;
      const halfW=(foe.w||34)*.5;
      const hitX=clamp(drop.x,foe.x-halfW,foe.x+halfW);
      const hitY=clamp(drop.y,foe.y-foe.h,foe.y);
      const close=Math.hypot(hitX-drop.x,hitY-drop.y)<=65;
      if(close && yukiStrike(actor,foe,180,'domain') && !foe.transforming && !foe.spaceLock)
        foe.stun=Math.max(foe.stun||0,60);
      yukiRing(drop.x,drop.y,182);doShake(16);sfx.yukiMeteor();
      return false;
    });
  }
}
