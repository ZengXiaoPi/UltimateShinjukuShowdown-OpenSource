function drawChosoFacet(c,color,points){
  c.fillStyle=color;c.beginPath();c.moveTo(points[0][0],points[0][1]);
  for(let i=1;i<points.length;i++) c.lineTo(points[i][0],points[i][1]);
  c.closePath();c.fill();
}
function drawChosoBeamTimers(){
  ctx.save();
  for(const a of [A,B]){
    const beam=a && a.chosoBeam;
    if(!beam || a.hp<=0) continue;
    const width=56;
    const x=a.x-width/2,y=a.y-rigTop(a.key)-30;
    const progress=clamp(1-beam.age/beam.duration,0,1);
    ctx.fillStyle='#270f1d';
    ctx.fillRect(x-1,y-1,width+2,7);
    ctx.fillStyle='#ff7189';
    ctx.fillRect(x,y,width*progress,5);
  }
  ctx.restore();
}
function drawChosoSurgeScene(){
  const users=[A,B].filter(a=>a && a.key==='choso' && a.hp>0 && a.chosoSurge>0);
  if(!users.length) return;
  const width=duelRight(0);
  const strength=Math.max(...users.map(a=>Math.min(1,(360-a.chosoSurge)/12,a.chosoSurge/32)));
  ctx.save();
  ctx.globalAlpha*=strength;
  const tint=ctx.createLinearGradient(0,0,0,H);
  tint.addColorStop(0,'rgba(150,13,57,0.2471)');
  tint.addColorStop(.30,'rgba(95,8,33,0)');
  tint.addColorStop(.66,'rgba(95,8,33,0)');
  tint.addColorStop(1,'rgba(187,23,57,0.4196)');
  ctx.fillStyle=tint;
  ctx.fillRect(0,0,width,H);
  for(const a of users){
    const t=360-a.chosoSurge;
    const x=a.chosoSurgeOrigin == null ? a.x : a.chosoSurgeOrigin;
    const wave=clamp(t/38,0,1);
    if(wave<1){
      const radius=18+width*.68*(1-(1-wave)**2);
      ctx.strokeStyle=hexA('#f64b65',(1-wave)*.66);
      ctx.lineWidth=2+5*(1-wave);
      ctx.beginPath();ctx.ellipse(x,GROUND,radius,8+radius*.05,0,0,Math.PI*2);ctx.stroke();
    }
    for(let i=0;i<24;i++){
      const p=(t+i*19)%96/96;
      const emberX=(i*.61803398875%1)*width+Math.sin(p*4+i)*14;
      const emberY=GROUND+18-p*(110+i%6*25);
      ctx.fillStyle=hexA(i%5===0?'#ff9b6c':'#e34362',Math.sin(Math.PI*p)*.62);
      ctx.beginPath();ctx.moveTo(emberX-1,emberY+4);
      ctx.lineTo(emberX+1,emberY-2-i%4);ctx.lineTo(emberX+2,emberY+2);ctx.fill();
    }
  }
  ctx.restore();
}
function drawChosoEffects(){
  ctx.save();
  ctx.lineCap='round';
  for(const a of [A,B]){
    if(!a || a.key!=='choso') continue;
    if(a.chosoSurge>0){
      const t=360-a.chosoSurge, fade=Math.min(1,a.chosoSurge/20);
      ctx.save();ctx.translate(a.x,a.y);ctx.globalAlpha=fade;
      const heat=ctx.createLinearGradient(0,5,0,-a.h-20);
      heat.addColorStop(0,'rgba(123,18,54,0)');heat.addColorStop(.26,'rgba(168,13,62,0.5333)');
      heat.addColorStop(.68,'rgba(226,36,76,0.7529)');heat.addColorStop(1,'rgba(255,97,63,0)');
      const w=a.w*.78, h=a.h;
      const aura=ctx.createRadialGradient(0,-h*.45,8,0,-h*.45,h*.95);
      aura.addColorStop(0,'rgba(242,52,93,0.3961)');
      aura.addColorStop(.55,'rgba(163,15,57,0.298)');
      aura.addColorStop(1,'rgba(100,5,35,0)');
      ctx.fillStyle=aura;
      ctx.fillRect(-h,-h*1.45,h*2,h*2);
      for(const side of [-1,1]){
        const flicker=Math.sin(t*.29+side)*8;
        ctx.fillStyle=heat;ctx.beginPath();ctx.moveTo(side*w,-2);
        ctx.bezierCurveTo(side*(w+15),-h*.28,side*(w-2),-h*.44,side*(w+3),-h*.61);
        ctx.quadraticCurveTo(side*(w+17),-h*.72,side*(w-7),-h-11-flicker);
        ctx.quadraticCurveTo(side*(w+3),-h*.77,side*(w-8),-h*.61);
        ctx.bezierCurveTo(side*(w-15),-h*.41,side*(w-2),-h*.30,side*(w-8),-4);
        ctx.closePath();ctx.fill();
      }
      for(let i=0;i<9;i++){
        const phase=(t+i*7)%36/36;
        const x=(i-4)*w*.29+Math.sin(i*4+t*.16)*5;
        const y=-phase*h*.85;
        const height=h*(.55+.4*Math.sin(Math.PI*phase));
        const curl=Math.sin(i*2+t*.21)*12;
        ctx.globalAlpha=fade*(1-phase)*.85;
        ctx.fillStyle=i%3===0?'#ff6e65':i%3===1?'#e23053':'#94133b';
        ctx.beginPath();ctx.moveTo(x-7,y+6);
        ctx.quadraticCurveTo(x-16,y-height*.45,x+curl,y-height);
        ctx.quadraticCurveTo(x+curl*.35,y-height*.45,x+7,y-9);
        ctx.quadraticCurveTo(x+10,y+3,x-7,y+6);ctx.fill();
      }
      const launch=1-clamp(t/24,0,1);
      if(launch>0){
        ctx.globalAlpha=launch*.8;
        for(let i=0;i<7;i++){
          const x=(i-3)*8, end=x*(2.5-1.5*launch), y=-h*(1.5-launch*.60);
          drawChosoFacet(ctx,i%2?'#ff776e':'#cf204e',[[x-4,2],[end-2,y*.55],[end,y],[end+4,y*.47],[x+4,2]]);
        }
      }
      for(let i=0;i<14;i++){
        const p=((t+i*11)%43)/43,side=i%2?1:-1;
        const x=side*(w+Math.sin(i*2.37+t*.08)*7+9*p),y=2-p*(h+24);
        ctx.globalAlpha=fade*(1-p)*.85;ctx.fillStyle=i%3?'#fa3655':'#ff9b63';
        ctx.fillRect(x,y,1.7+i%2,3.5+i%3);
      }
      ctx.restore();
    }
    const novaCenter=a.chargeSkill==='f' && a.charging>0 && chosoNovaCenter(a);
    if(novaCenter){
      const charge=clamp(1-a.charging/a.chargeMax,0,1);
      ctx.save();
      ctx.globalAlpha*=charge*charge*(3-2*charge);
      for(let i=0;i<3;i++){
        const angle=-Math.PI/2+i*Math.PI*2/3-(1-charge)*.7;
        const orbit=48+24*(1-charge);
        const x=novaCenter.x+Math.cos(angle)*orbit,y=novaCenter.y+Math.sin(angle)*orbit;
        const radius=3+8*charge;
        ctx.fillStyle='#bd244a';
        ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#82162f';
        ctx.beginPath();ctx.arc(x,y,radius,.03,2.77);
        ctx.quadraticCurveTo(x,y+radius*.46,x+radius*Math.cos(.03),y+radius*Math.sin(.03));
        ctx.fill();
      }
      ctx.restore();
    }
    const q=a.chosoBeam;
    if(q){
      const x=a.x+q.dir*22,y=a.y-a.h*.55;
      ctx.save();ctx.translate(x,y);ctx.scale(q.dir,1);ctx.rotate(q.angle);
      const distance=Math.abs((q.dir>0?duelRight(0):0)-x)/Math.cos(q.angle);
      const reach=distance*Math.min(1,(q.age+1)/4);
      const pulse=Math.pow(1-q.age%12/12,2);
      const width=8+5*pulse;
      const glow=ctx.createLinearGradient(0,-width*2.6,0,width*2.6);
      glow.addColorStop(0,'rgba(104,3,34,0)');glow.addColorStop(.5,'rgba(227,44,101,0.4706)');glow.addColorStop(1,'rgba(104,3,34,0)');
      ctx.fillStyle=glow;ctx.fillRect(0,-width*2.6,reach,width*5.2);
      const blood=ctx.createLinearGradient(0,-width,0,width);
      blood.addColorStop(0,'#4b0b27');blood.addColorStop(.26,'#9d1236');
      blood.addColorStop(.55,'#ea355b');blood.addColorStop(1,'#610925');
      ctx.fillStyle=blood;ctx.beginPath();ctx.moveTo(0,-width*.62);
      ctx.quadraticCurveTo(reach*.17,-width*1.05,reach*.51,-width*.74);
      ctx.lineTo(reach,-width*.50);ctx.lineTo(reach,width*.51);
      ctx.quadraticCurveTo(reach*.34,width*1.08,0,width*.58);ctx.closePath();ctx.fill();
      ctx.strokeStyle='#ffe4db';ctx.lineWidth=2.4+pulse*2.3;
      ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(reach*.38,-width*.22,reach,0);ctx.stroke();
      for(let i=0;i<3;i++){
        const side=i%2?1:-1;
        const phase=q.age*.48+i*2;
        const arc=width*(1.5+.24*Math.sin(phase));
        ctx.strokeStyle=i===1?'rgba(255,130,154,0.6)':'rgba(226,42,82,0.6667)';
        ctx.lineWidth=1.1+pulse*.9;
        ctx.beginPath();ctx.moveTo(0,side*width*.35);
        ctx.bezierCurveTo(reach*.15,side*arc,reach*(.34+i*.08),-side*arc*.65,reach*(.71+i*.12),side*width*.38);
        ctx.stroke();
      }
      for(let i=0;i<23;i++){
        const t=((q.age*(38+(i%5)*9)+i*71)%Math.max(1,reach))/Math.max(1,reach);
        const px=t*reach,side=i%2?1:-1;
        const offset=side*(3+t*(6+(i%4)*5));
        ctx.strokeStyle=i%4===0?'#ff9d9b':'#b3264f';ctx.lineWidth=1+i%3*.52;
        ctx.beginPath();ctx.moveTo(Math.max(0,px-13-i%5*7),offset*.78);
        ctx.lineTo(px,offset);ctx.stroke();
      }
      ctx.fillStyle='#861234';ctx.beginPath();ctx.ellipse(0,0,5+pulse*3,9+pulse*4,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#ffb8b1';ctx.beginPath();ctx.ellipse(1,0,2+pulse,4+pulse*2,0,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle='rgba(255,109,137,0.6667)';ctx.lineWidth=1.5+pulse;
      ctx.beginPath();ctx.ellipse(2+q.age%12*1.5,0,3+pulse,7+(1-pulse)*9,0,0,Math.PI*2);ctx.stroke();
      ctx.restore();
    }
    for(const s of a.chosoStones||[]){
      ctx.save();ctx.translate(s.x,s.y);ctx.scale(s.dir,1);
      const trail=Math.min(46,20+s.age*7);
      const wake=ctx.createLinearGradient(-trail,0,-10,0);
      wake.addColorStop(0,'rgba(102,20,41,0)');wake.addColorStop(1,'rgba(128,23,55,0.6)');
      ctx.fillStyle=wake;
      ctx.beginPath();ctx.moveTo(-trail,0);
      ctx.quadraticCurveTo(-trail*.65,-4,-11,-9);
      ctx.lineTo(-11,8);
      ctx.quadraticCurveTo(-trail*.65,3,-trail,0);ctx.fill();
      for(let i=0;i<5;i++){
        const phase=(s.age*.24+i*.37)%1;
        const y=(i-2)*6;
        const tip=-8-phase*24;
        const tail=tip-(24+i%3*12+phase*16);
        const streak=ctx.createLinearGradient(tail,0,tip,0);
        streak.addColorStop(0,'rgba(120,22,50,0)');
        streak.addColorStop(1,i%2?'rgba(192,57,85,0.6)':'rgba(158,37,70,0.7333)');
        ctx.fillStyle=streak;
        ctx.beginPath();ctx.moveTo(tail,y+1);
        ctx.lineTo(tip,y-1);ctx.lineTo(tip-4,y+1.6);ctx.fill();
      }
      for(let i=0;i<7;i++){
        const phase=((s.age*.19+i*.381)%1);
        const side=i%2?1:-1;
        const x=-8-phase*trail;
        const y=side*(8+phase*(12+i%3*4));
        ctx.globalAlpha=(1-phase)*.9;
        ctx.fillStyle=i===0?'#d85468':'#a41e42';
        ctx.beginPath();ctx.moveTo(x+5,y-side*2);
        ctx.quadraticCurveTo(x-5,y-side*1.3,x-3,y+side*2);
        ctx.quadraticCurveTo(x,y+side*4,x+5,y-side*2);ctx.fill();
      }
      ctx.globalAlpha=1;
      ctx.rotate(s.age*.14);ctx.scale(1.45,1.45);
      drawChosoFacet(ctx,'#77132f',[[-15,-5],[-9,-15],[6,-14],[16,-4],[13,10],[0,15],[-13,9]]);
      drawChosoFacet(ctx,'#ce3452',[[-15,-5],[-9,-15],[6,-14],[12,-4],[-2,2]]);
      drawChosoFacet(ctx,'#f56d80',[[-9,-15],[6,-14],[2,-8],[-9,-5]]);
      drawChosoFacet(ctx,'#9e2344',[[16,-4],[13,10],[0,15],[4,6]]);
      drawChosoFacet(ctx,'#591027',[[-13,9],[-5,5],[4,6],[0,15]]);
      drawChosoFacet(ctx,'#ad2545',[[-8,-6],[-3,-9],[7,-6],[2,-4],[-2,-5]]);
      drawChosoFacet(ctx,'#db526a',[[4,6],[9,2],[12,1],[10,6],[6,9]]);
      ctx.restore();
    }
    for(const nova of a.chosoBursts||[]){
      const t=nova.t/22, spread=1-Math.pow(1-t,2.7);
      ctx.save();ctx.translate(nova.x,nova.y);ctx.globalAlpha=1-t;
      const radius=12+113*spread;
      ctx.strokeStyle='#f65370';ctx.lineWidth=3*(1-t)+1;
      ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.stroke();
      for(let i=0;i<3;i++){
        const angle=-Math.PI/2+i*Math.PI*2/3;
        ctx.save();ctx.translate(Math.cos(angle)*48,Math.sin(angle)*48);ctx.rotate(angle);
        for(let j=0;j<5;j++){
          const length=(24+(j%3)*14)*spread;
          ctx.save();ctx.rotate((j-2)*.69);
          drawChosoFacet(ctx,'#8e153c',[[-5,-7],[length,0],[-3,7],[3,0]]);
          drawChosoFacet(ctx,'#f35870',[[-5,-7],[length,0],[3,0]]);
          ctx.restore();
        }
        ctx.restore();
      }
      for(let i=0;i<25;i++){
        const angle=i*2.399, reach=radius*(.62+(i%7)*.065);
        ctx.save();ctx.rotate(angle);ctx.translate(reach,0);
        ctx.strokeStyle='#aa2042';ctx.lineWidth=2;
        ctx.beginPath();ctx.moveTo(-12-t*12,0);ctx.lineTo(0,0);ctx.stroke();
        ctx.fillStyle=i%4?'#d83357':'#ff8b91';
        ctx.beginPath();ctx.ellipse(0,0,3.5+(i%3),2+(i%2),0,0,Math.PI*2);ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
  }
  ctx.restore();
}
