let yukiDebrisCanvas=null;
function paintYukiDebris(c,W,H,G,X,foeX,t,overload=0) {
  const palette=['#171121','#702c44','#ffad7b','#e7667e','#2a1828'];
  function path(points,fill,stroke,width=1){
    c.beginPath();c.moveTo(...points[0]);
    for(const p of points.slice(1))c.lineTo(...p);
    if(fill){c.closePath();c.fillStyle=fill;c.fill();}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
  }
  function ellipse(x,y,rx,ry,color,width=1,rotation=0,start=0,end=Math.PI*2){
    c.beginPath();c.ellipse(x,y,rx,ry,rotation,start,end);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function disk(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
  function glow(x,y,r,color){
    const light=c.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,color);light.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=light;c.fillRect(x-r,y-r,r*2,r*2);
  }
  function floor(p,t){
    const gradient=c.createLinearGradient(0,G-12,0,H);
    gradient.addColorStop(0,p[1]);gradient.addColorStop(.2,p[4]);gradient.addColorStop(1,'#090912');
    c.fillStyle=gradient;c.fillRect(0,G,W,H-G);
    for(let i=-10;i<=10;i++) path([[W*.5+i*19,G],[W*.5+i*95,H]],null,hexA(p[2],55/255));
    for(const y of [4,12,29,59,93])path([[0,G+y],[W,G+y]],null,hexA(p[3],80/255));
    const r=30+(t*66)%250;
    c.globalAlpha*=1-r/290;
    ellipse(X,G+3,r,r*.12,p[2],1.4);
    c.globalAlpha*=1/(1-r/290);
  }
  function stars(p,t){
    for(let i=0;i<125;i++){
      const x=(i*137.17)%W,y=(i*79.37)%(G-5);
      const a=.1+.65*(.5+.5*Math.sin(i*3+t*(.8+i%4)));
      c.fillStyle=hexA(i%5?p[2]:p[3],a);
      c.fillRect(x,y,i%13===0?2.4:1.15,i%13===0?2.4:1.15);
    }
  }
  function lens(x,y,r,p,t,tilt){
    glow(x,y,r*3,hexA(p[3],136/255));
    if (c.device) c.submit([x-3*r,y-3*r,6*r,6*r],'rgba(255,255,255,.16)',[13,0,0,0],null,undefined,[x,y,r,t]);
    for(let i=0;i<13;i++){
      ellipse(x,y-6,r+i*4,r*.85+i*3,hexA(p[i%4===0?2:3],114/255),i%4===0?2:1,tilt,Math.PI,Math.PI*2);
    }
    disk(x,y,r,'#05050e');
    ellipse(x,y,r+2,r+2,p[2],2,0,Math.PI,Math.PI*2);
    for(let i=0;i<16;i++){
      const end=Math.PI-.02-(i%4)*.055;
      ellipse(x,y+7,r*1.26+i*13,r*.19+i*1.4,hexA(p[i%3===0?2:3],(i<6?174:83)/255),i%3===0?2.4:1.2,tilt,0,end);
    }
    for(let i=0;i<13;i++){
      const phase=(t*(.9+i%3*.22)+i*2.4)%(Math.PI*2);
      const r2=r*1.32+(i%6)*17;
      if(Math.sin(phase)<0)continue;
      ellipse(x,y+8,r2,r*.20+(i%6)*2.2,p[2],i%4===0?3:1.2,tilt,phase,phase+.15);
    }
  }
  function debris(p,t){
    for(const [x,y,r,color] of [[110,155,250,'rgba(131,55,78,0.54902)'],[805,255,285,'rgba(132,58,97,0.4)'],[366,58,210,'rgba(155,78,70,0.360784)']]){
      glow(x,y,r,color);
    }
    for(let i=0;i<16;i++){
      c.beginPath();
      c.moveTo(-20,57+i*17);
      c.bezierCurveTo(199,18+i*21,417,183+i*7,588,182+i*1.8);
      c.strokeStyle=i%4===0?'rgba(255,167,140,0.313725)':'rgba(198,93,136,0.313725)';
      c.lineWidth=i%4===0?2.4:1;c.stroke();
    }
    disk(175,100,28,'#3a2438');
    ellipse(175,100,29,29,'rgba(212,140,134,0.490196)',2,0,Math.PI*.94,Math.PI*1.81);
    disk(842,325,21,'#412735');
    ellipse(842,325,22,22,'rgba(214,143,123,0.537255)',1.5,0,Math.PI,Math.PI*1.88);
    if(overload<1){c.save();c.globalAlpha*=1-overload;lens(598,169,113,p,t,.22);c.restore();}
    for(let i=0;i<13;i++){
      const k=((i*.19-t*.075)%1+1)%1;
      const a=i*2.399+(1-k)*1.5;
      const dx=Math.cos(a),dy=Math.sin(a);
      const x=598+dx*(140+k*525),y=169+dy*(87+k*256);
      path([[x+dx*39,y+dy*23],[x+dx*12,y+dy*7],[x,y]],null,
        ['rgba(255,198,166,0.498039)','rgba(255,143,152,0.458824)','rgba(196,106,197,0.427451)'][i%3],i%4===0?2:1);
    }
    for(let i=0;i<42;i++){
      const k=((i*.173-t*(i%3===0?.095:.045))%1+1)%1;
      const a=i*2.399+(1-k)*2.8;
      const x=598+Math.cos(a)*(151+k*565),y=169+Math.sin(a)*(105+k*203);
      if(y>G-47 && (Math.abs(x-X)<80 || Math.abs(x-foeX)<80))continue;
      const size=3+(i%6)*2+k*14, s=c.device?16:size;
      c.save();c.translate(x,y);c.rotate(a+t*.27);
      if(c.device)c.scale(size/s,size/s);
      path([[-s,0],[-s*.33,-s*.67],[s*.7,-s*.42],[s,s*.21],[0,s*.76]],'#492f49',hexA(p[2],156/255));
      path([[-s,0],[-s*.33,-s*.67],[0,0],[0,s*.76]],'#2a2035');
      c.restore();
    }
  }
  const sky=c.createLinearGradient(0,0,0,G);
  sky.addColorStop(0,palette[0]);sky.addColorStop(1,palette[1]);
  c.fillStyle=sky;c.fillRect(0,0,W,H);
  stars(palette,t);debris(palette,t);floor(palette,t);
}
let yukiCache={};
function drawYukiSky(d) {
  if(d.t<=0 || d.t>=d.dur) return;
  if (ctx.device) {
    const foe=brawl()?foeOfF(d.owner):sukuna;
    const x=d.cx==null?d.owner.x:d.cx,y=d.cy==null?d.owner.y-d.owner.h*.55:d.cy;
    return domainReveal(d,x,y,()=>paintYukiDebris(ctx,W,H,GROUND,d.owner.x,foe?foe.x:W*.69,d.t/60));
  }
  if(!yukiDebrisCanvas) yukiDebrisCanvas=document.createElement('canvas');
  const scale=Math.min(domainWidth()/W,FX_LOW?.6:1);
  const width=Math.round(W*scale),height=Math.round(H*scale);
  if(yukiDebrisCanvas.width!==width || yukiDebrisCanvas.height!==height){
    yukiDebrisCanvas.width=width;yukiDebrisCanvas.height=height;
  }
  const c=yukiDebrisCanvas.getContext('2d');
  c.setTransform(width/960,0,0,height/540,0,0);
  const cx=d.cx == null ? d.owner.x : d.cx,cy=d.cy == null ? d.owner.y-d.owner.h*.55 : d.cy;
  const foe=brawl()?foeOfF(d.owner):sukuna;
  const tick=Math.floor(d.t/(FX_LOW?4:2));
  if(yukiCache.owner!==d || yukiCache.tick!==tick || yukiCache.width!==width){
    paintYukiDebris(c,960,540,GROUND*540/H,d.owner.x*960/W,(foe && foe.x != null ? foe.x : W*.69)*960/W,d.t/60);
    yukiCache={owner:d,tick,width};
  }
  domainReveal(d,cx,cy,()=>ctx.drawImage(yukiDebrisCanvas,0,0,W,H),true);
}
function yukiGarudaOrbit(actor) {
  const phase=frame*.047+(actor===B?Math.PI:0);
  return {x:actor.x+Math.cos(phase)*62,
    y:actor.y-actor.h*.43+Math.sin(phase)*24,phase};
}
function drawYukiGaruda(front=false) {
  for(const actor of [A,B]){
    if(!actor || actor.key!=='yuki' || actor.hp<=0 || (actor===B && !brawl())) continue;
    const ball=actor.yukiGaruda,d=yukiDomain(actor);
    const whip=actor.yukiMotion && actor.yukiMotion.slot==='q' ? actor.yukiMotion : null;
    const opacity=frame<(actor.yukiShieldAt||0) ? .5 : 1;
    const orbit=yukiGarudaOrbit(actor);
    const x=ball && ball.x != null ? ball.x : orbit.x, y=ball && ball.y != null ? ball.y : orbit.y;
    ctx.save();ctx.translate(x,y);
    ctx.globalAlpha*=opacity;
    const ready=!!d;
    const k=ball?(ready?2:1.75):1.45;
    const binding=ball && ball.mode==='bind';
    const facing=binding?ball.bindFacing:(actor.facing||1);
    ctx.scale(facing*k,k);
    const pose={garudaTime:frame/60};
    if(!ball) {
      pose.orbit={phase:orbit.phase,scale:k,facing:actor.facing||1};
      pose.visible=t=>(Math.sin(orbit.phase-t*1.85)>=0)===front;
    } else if (ball.mode==='kick') {
      pose.orbit={phase:ball.phase,scale:k,facing:actor.facing||1};
      pose.coil=clamp(ball.age/8,0,1);
    } else if(ball.mode==='flight' || ball.mode==='kickReturn'){
      if(ball.mode==='kickReturn') {
        pose.orbit={phase:orbit.phase,scale:k,facing:actor.facing||1};
        pose.coil=clamp(Math.hypot(orbit.x-x,orbit.y-y)/95,0,1);
      }
      pose.roll=frame*.24;
    } else if(ball.mode==='seek' || ball.mode==='return' || ball.mode==='bind'){
      const dx=ball.travelX == null ? (actor.facing||1) : ball.travelX, dy=ball.travelY == null ? 0 : ball.travelY;
      pose.swim={x:dx*facing,y:dy};
      if(ball.mode==='bind') {
        pose.bind={width:(ball.target.w||34)/k,height:ball.target.h/k};
        pose.coil=clamp(ball.age/7,0,1);
      }
    }
    if(!whip && ball && !front){ctx.restore();continue;}
    if(!whip) drawGaruda(ctx,ready?YUKI_GARUDA_CHARGED:YUKI_GARUDA,pose,
      ball && ball.mode==='kick' || ball && ball.mode==='flight' || ball && ball.mode==='kickReturn');
    ctx.restore();
    if(whip && front){
      ctx.save();ctx.translate(actor.x+whip.dir*14,actor.y-actor.h*.65);
      ctx.globalAlpha*=opacity;
      ctx.scale(whip.dir,1);
      drawGaruda(ctx,YUKI_GARUDA_CHARGED,{whip:whip.steps},false);
      ctx.restore();
    }
    if(front && binding && yukiGarudaRestrained(ball.target)){
      const foe=ball.target;
      const ratio=clamp(1-ball.age/YUKI_GARUDA_BIND_FRAMES,0,1);
      const barX=foe.x-23,barY=foe.y-foe.h-26;
      ctx.save();
      ctx.fillStyle='#221a22';ctx.fillRect(barX,barY,46,5);
      ctx.fillStyle='#f4ca89';ctx.fillRect(barX+1,barY+1,44*ratio,3);
      ctx.restore();
    }
    if(front) for(const drop of actor.yukiMeteors||[]){
      const progress=clamp((frame-drop.lockAt)/(drop.impactAt-drop.lockAt),0,1);
      const x=drop.x == null ? drop.target.x : drop.x,y=drop.y == null ? drop.target.y-drop.target.h*.5 : drop.y;
      ctx.save();ctx.strokeStyle='#ffe2a7';ctx.lineWidth=3;
      ctx.beginPath();ctx.ellipse(x,y+drop.target.h*.5-3,65,12,0,0,Math.PI*2);ctx.stroke();
      ctx.translate(x,y-360*(1-progress*progress));
      const forming=clamp(1-(drop.lockAt-frame)/30,0,1);
      const scale=.12+.88*forming*forming*(3-2*forming);
      ctx.scale(scale,scale);
      ctx.rotate(frame*.065);
      ctx.fillStyle='#492f49';ctx.strokeStyle='#ffad7b';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(-39,0);ctx.lineTo(-13,-26);ctx.lineTo(27,-16);
      ctx.lineTo(39,8);ctx.lineTo(0,30);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.fillStyle='#2a2035';ctx.beginPath();ctx.moveTo(-39,0);ctx.lineTo(-13,-26);
      ctx.lineTo(0,0);ctx.lineTo(0,30);ctx.closePath();ctx.fill();
      ctx.restore();
    }
  }
}
function drawGaruda(c,ch,pose,coiled){
  const time=pose.garudaTime||0;
  const spine=t=>{
    if(pose.whip!==undefined) return yukiWhipPoint(pose.whip,t);
    const wrap=t*Math.PI*4.1-time*.8;
    const sway=[10-23*t+Math.sin(t*7.5-time*2.9)*10,-29-44*t+Math.cos(t*5-time*2.5)*4];
    let from=sway;
    if(pose.swim){
      const {x,y}=pose.swim;
      const wave=Math.sin(t*8-time*19)*t*9;
      from=[-x*t*46-y*wave,-y*t*46+x*wave];
    }
    if(pose.orbit){
      const {phase,scale,facing}=pose.orbit;
      const trailing=phase-t*1.85;
      from=[(Math.cos(trailing)-Math.cos(phase))*62/(scale*facing),
        (Math.sin(trailing)-Math.sin(phase))*24/scale];
    }
    if(pose.bind){
      const amount=pose.coil;
      const x=Math.cos(wrap)*(pose.bind.width*.56+2),y=(t-.5)*pose.bind.height*.79+Math.sin(wrap)*3.8;
      return [from[0]*(1-amount)+x*amount,from[1]*(1-amount)+y*amount];
    }
    if(coiled){
      const amount=pose.coil == null ? 1 : pose.coil;
      const angle=1.15-t*Math.PI*3.2+(pose.roll||0), radius=13-12*t+(pose.roll ? Math.sin(time*13-t*8)*1.4 : 0);
      return [from[0]*(1-amount)+Math.cos(angle)*radius*amount,from[1]*(1-amount)+Math.sin(angle)*radius*amount];
    }
    return from;
  };
  const plate=(points,color)=>{
    c.fillStyle=color; c.beginPath();
    c.moveTo(...points[0]);
    for(const point of points.slice(1)) c.lineTo(...point);
    c.closePath(); c.fill();
  };
  c.save();
  const freeFlight=!coiled && !pose.orbit && !pose.swim && pose.whip===undefined;
  c.translate((pose.lunge||0)+(freeFlight?Math.sin(time*1.6)*12:0),(pose.bob||0)+(freeFlight?Math.sin(time*2.1)*5:0));
  if(!coiled){
    for(const [joint,length] of [[.19,9],[.39,7.5],[.59,6]]){
      if(pose.visible && !pose.visible(joint)) continue;
      const [x,y]=spine(joint),[nextX,nextY]=spine(joint+.015);
      const flutter=Math.sin(time*18-joint*10)*.24;
      c.save();c.translate(x,y);c.rotate(Math.atan2(y-nextY,x-nextX));
      for(const side of [-1,1]){
        c.save();c.scale(.68,side);c.rotate(flutter*.72);
        plate([[0,0],[-2,length*.45],[-8,length],[-10,length*.87],[-8,length*.37],[-3,0]],'rgba(237,244,248,.86)');
        plate([[-2,0],[-5,length*.42],[-8,length],[-7,length*.48]],'rgba(154,172,184,.72)');
        c.restore();
      }
      c.restore();
    }
  }
  const count=12;
  const [tailX,tailY]=spine(1), [beforeX,beforeY]=spine(.96);
  if(!pose.visible || pose.visible(1)){
  c.save(); c.translate(tailX,tailY); c.rotate(Math.atan2(tailY-beforeY,tailX-beforeX));
  for(const side of [-1,1]){
    const tip=12;
    plate([[0,0],[tip*.42,side*2.7],[tip,side*4],[tip*.70,side*.6],[tip*.28,0]],ch.clothDark);
    plate([[1,0],[tip*.43,side*2],[tip*.88,side*3.2],[tip*.61,side*.5]],ch.cloth);
  }
  c.restore();
  }
  for(let i=count;i>=0;i--){
    const t=i/count;
    if(pose.visible && !pose.visible(t)) continue;
    const [x,y]=spine(t), [nx,ny]=spine(t+.004);
    const width=(1-t*.66)*3.7;
    const span=(1-t*.35)*(i===0?8:6.8);
    c.save(); c.translate(x,y);
    c.rotate(Math.atan2(y-ny,x-nx));
    if(coiled && i>0) c.scale(1.18,1);
    if(i===0){
      const tip=20;
      plate([[-6,-4],[-3,-6],[4,-5],[8,-2.7],[tip,-2.7],[tip+1,2.4],[8,2.4],[4,5],[-4,5]],ch.clothDark);
      plate([[-5,-3.4],[-2,-4.8],[4,-4],[7,-1.7],[tip,-1.7],[tip,.8],[7,.8],[3,3.8],[-4,3.5]],ch.cloth);
      plate([[7,.7],[tip,.7],[tip,1.9],[7,1.9]],ch.accent);
      plate([[-2,-3],[1,-3.4],[4,-1.8],[1,-.7],[-2,-1.6]],'#352733');
    } else {
      plate([[-width-1.25,-1.35],[width+1.15,-1.2],[width+1.15,1.3],[-width-1.25,1.4]],'#443a40');
      if(!coiled){
        c.fillStyle='#776366';
        c.fillRect(-width-2,-1.2,width+3,.5);
        c.fillRect(-width-2,.7,width+3,.5);
      }
      plate([[-width,-span*.38],[-width*.34,-span],[width*.28,-span*.66],[width,-span*.31],[width,span*.35],[0,span*.82],[-width,span*.44]],ch.clothDark);
      plate([[-width*.91,-span*.36],[-width*.34,-span*.91],[width*.27,-span*.59],[width*.91,-span*.29],[width*.89,span*.31],[0,span*.72],[-width*.91,span*.39]],ch.cloth);
      plate([[-width*.57,-.32],[width*.59,-.67],[width*.56,-.13],[-width*.55,.36]],ch.accent);
    }
    c.restore();
  }
  c.restore();
}
const YUKI_GARUDA={garuda:'snake',cloth:'#f1efeb',clothDark:'#66554f',accent:'#b6a99d'};
const YUKI_GARUDA_CHARGED={...YUKI_GARUDA,accent:'#ffe2a7'};
