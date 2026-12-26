// 里梅、万、五条悟 · 原身半血。低两档单独存雷暴，不启用绝境 AI。
const Kamutoke=(()=>{
  function data(s){return s.abyss||s.thunder;}
  function active(s){const a=data(s);return a&&a.storm;}
  const rise=120,finish=792,land=882,half=720;
  // 间隔、预警、道数、普通半径、终击半径。终击共用时间轴，只有最后一下触发特殊演出。
  const tiers=[
    {rate:[48,45,42],delay:[30,28,34],count:[1,3,4],r:41,end:[57,62,67]},
    {rate:[45,36,36],delay:[28,26,31],count:[1,4,5],r:43,end:[62,67,72]},
    {rate:[36,30,32],delay:[26,24,28],count:[1,4,5],r:45,end:[67,72,77]}
  ];
  function smooth(n){n=clamp(n,0,1);return n*n*(3-2*n);}
  // 仅用于单人原身转场；不走结界碎裂、审判结算或开奖。
  function closeDomains(s){
    const g=A,normal=playerDomainActive(),gravity=yukiDomain(g);
    if(normal)g.cds.r=curChar().skills.r.cd;
    if(gravity)setCd('r',g.cdMax.r,g);
    playerDomWas=false;playerDomWho=null;
    if(YR.on)yrStop();
    g.field=g.fieldIntro=g.trueDomain=g.rolling=0;
    yutaClearDomain();
    if(g.yukiMeteors)g.yukiMeteors.length=0;
    if(g.yukiMotion&&g.yukiMotion.slot==='r')g.yukiMotion=null;
    court=slot=slotIntro=slotPending=slotLast=clash=null;
    if(miwaDomainActive(g))miwaEndDomain(g);
    const ripper=gtOnField(g,'ripper');
    if(ripper){gtUnits.splice(gtUnits.indexOf(ripper),1);gtUnitLeaveCd(ripper);}
    if(domains.length||ripper){
      flashAlpha=0;slowmo=1;
      announcements=announcements.filter(v=>!/领域|忉利天坠|裂口女/.test(v.main));
    }
    s.mgSlowT=s.jogoSlowT=s.domainStun=0;if(s.abyss)s.abyss.voidFrame=-1;
    g.ryoShrineAcc=0;
    domains.length=0;
    // 可能正是这组必中斩触发半血；同步移除，同帧遍历由主循环检查下标。
    for(let i=slashes.length-1;i>=0;i--){
      const cut=slashes[i];
      if(cut.type==='ryomenShrine'||cut.dmgType==='ryomen_domain'||(ripper&&cut.dmgType==='geto_e'))slashes.splice(i,1);
    }
  }
  function start(s){
    const a=data(s);
    a.stormUsed=true;
    a.storm={t:0,x:s.x,y:s.y,extra:0,zoom:1,p:0,bolts:[],guard:0,flash:0};
    if(s.abyss)Abyss.clear(s);
    Abyss.release(s);shatterShrineDomain();closeDomains(s);fugaBoss=null;
    // 解除起手前尚在蓄力、引导或突进的动作，不重置冷却与被动。
    A.charging=A.dash=A.mDash=A.mLock=A.mFinal=A.swing=A.eWind=A.qWind=0;
    A.chargeSkill=null;A.chosoBufferedQ=A.execCast=false;
    if(A.chosoBeam)chosoEndBeam(A);
    for(const beam of BEAMS)if(beam.owner===A)beam.done=true;
    for(let i=mgUnits.length-1;i>=0;i--){
      const u=mgUnits[i];if(u.owner===A&&u.kind==='eleph'&&u.chg>0)mgUnits.splice(i,1);
    }
    s.domainStun=0;s.onGround=false;s.facing=-1;
    announce('神武解 · 万雷降临','「来试试吧，你究竟能撑到什么时候。」','#ffdb79',114,true);
    doShake(6);sfx.stormRoll(2);
    // 神武解取消了蓄力和光束，不能再等冲击波自然结束才结算已耗尽的幻兽。
    if(A.key==='kashimo'&&A.amberPendingDeath&&A.amber<=0){
      A.amberPendingDeath=false;
      kashiAmberDeath('幻兽琥珀耗尽了 —— 宿傩还站着。');
    }
  }
  function warn(z,tier,phase){
    const cfg=tiers[tier],delay=cfg.delay[phase],n=cfg.count[phase],dense=phase===2,r=dense?34+tier*2:cfg.r;
    const origin=clamp(A.x,-210,1170),spots=[origin];
    // 预判和随机雷按伤害边缘留 92 / 84 / 76，近身不再额外放宽。
    const pitch=2*r+92-tier*8;
    const fits=x=>spots.every(v=>Math.abs(v-x)>=pitch);
    const dir=Math.sign(A.vx),ahead=origin+dir*(pitch+6);
    if(tier+phase>=3&&Math.abs(A.vx)>1&&ahead>=-210&&ahead<=1170&&fits(ahead))spots.push(ahead);
    // 密集阶段只锁脚下一道，左右留足普通跑动距离。其余雷同拍结束，不跨轮补刀。
    for(let i=0;i<64&&spots.length<n;i++){
      const x=Math.round(-210+rnd()*1380);
      if(fits(x))spots.push(x);
    }
    if(spots.length<n){
      // 随机落点把远处切得过碎时从两端向内排，保留锁定点与预判点。
      spots.length=tier+phase>=3&&Math.abs(A.vx)>1&&spots[1]===ahead?2:1;
      for(let i=0;i<=1380&&spots.length<n;i+=pitch){
        for(const x of [-210+i,1170-i])if(spots.length<n&&fits(x))spots.push(x);
      }
    }
    for(const x of spots)z.bolts.push({x,r,hit:z.t+delay,delay,dense});
  }
  function finale(z,tier,round){
    // 可走区恰好六个周期。边界只会位于雷心或安全区中心，不会留下半个死角。
    if(round===0)z.offset=rnd()<.5?0:1;
    const shift=((z.offset+round)%2)*115,r=tiers[tier].end[round],delay=[48,39,45][round];
    for(let x=-210+shift;x<=1170;x+=230){
      z.bolts.push({x,r,hit:z.t+delay,delay,round:round+1,final:round===2});
    }
    sfx.stormRoll(1);
  }
  function tick(s){
    const a=data(s),z=a.storm;
    if(!s.kamutoke && z.t<finish){z.t=finish;z.bolts=[];}
    const t=++z.t,u=t-rise;
    const up=smooth(t/rise),down=smooth((t-finish)/90),p=z.p=up*(1-down);
    z.extra=(half-W/2)*p;z.zoom=W/(W+2*z.extra);
    A.x=clamp(A.x,30-z.extra,W-30+z.extra);
    Abyss.release(s);s.domainStun=0;s.vx=s.vy=0;s.onGround=false;s.facing=-1;
    s.x=z.x+(W/2-z.x)*up;
    s.y=z.y+(GROUND-z.y)*up-405*p+Math.sin(t*.064)*6*p;
    if(z.flash>0)z.flash--;if(z.guard>0)z.guard--;
    const tier=s.abyss?2:a.tier||0;
    if(u>=0&&u<=510){
      const phase=Math.floor(u/180);
      if(u%180%tiers[tier].rate[phase]===0)warn(z,tier,phase);
    }
    if(t===660||t===708||t===747)finale(z,tier,t===660?0:t===708?1:2);
    z.bolts=z.bolts.filter(b=>t-b.hit<42);
    const hits=z.bolts.filter(b=>b.hit===t);
    if(hits.length){
      const big=hits[0].final;
      z.flash=big?13:6;doShake(big?12:4);sfx.stormRoll(big?1:0);
      if(!z.guard&&hits.some(b=>Math.abs(A.x-b.x)<=b.r)){
        if(A.key==='kashimo'){
          if(!z.taunted){
            z.taunted=true;
            announce('鹿紫云一','「音量给我放大声点！」','#71eeff',108,true);
          }
          if(A.amber>0&&A.hp>0){
            const seconds=(hits[0].round||big)?3:1;
            A.amber+=seconds*60;
            z.absorbAt=t;
            if(big&&s.abyss)startDuelFilm('kashimo');
            floater(A.x,A.y-A.h-35,'幻兽琥珀 +'+seconds+'s','#71eeff',18);
          }
        }else if(damageGojo(big?300:hits[0].round===1?100:150,'kamutoke')>0){
          A.abyssShock=Math.max(A.abyssShock||0,12);z.guard=30;
        }
      }
    }
    if(t>=land){
      a.storm=null;a.gap=140;s.onGround=true;s.y=GROUND;s.stun=120;s.aiTimer=30;
      s.domainCd=Math.max(s.domainCd,150);
      fxRings.push({x:s.x,y:GROUND,t:0,dur:22,r0:4,r1:215,color:'#ffda80',w:4});
      burst(s.x,GROUND-4,30,'#ffdc82',8);doShake(8);sfx.stormRoll(1);
    }
  }
  const sin=Math.sin,cos=Math.cos;
  // 紫雷仅限鹿紫云一对局，常态与幻兽琥珀共用。
  function tint(gold,violet){return A&&A.key==='kashimo'?violet:gold;}
  function hash(i){const h=sin(i*17.812+3.27)*5451.31;return h-Math.floor(h);}
  function line(points,color,w){
    ctx.beginPath();ctx.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
    if(w){ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke();}
    else{ctx.fillStyle=color;ctx.closePath();ctx.fill();}
  }
  function box(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h);}
  function glow(x,y,r,col){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
    box(x-r,y-r,2*r,2*r,g);
  }
  function arc(x,y,X,Y,n,spread,seed,width){
    const pts=[x,y];
    for(let i=1;i<n;i++){
      const f=i/n,dx=hash(i+seed)-.5,dy=hash(i+seed+80)-.5;
      pts.push(x+(X-x)*f+dx*spread,y+(Y-y)*f+dy*spread*.48);
    }
    pts.push(X,Y);line(pts,tint('#ff9f2439','#9020ff68'),width*5);line(pts,tint('#ffc140','#d877ff'),width*2);line(pts,tint('#fffbe5','#fff6ff'),width);
  }
  function pose(z,classic){
    const p=smooth(z.p*1.6),wave=sin(z.t*.071),angle=.65+2.01*p;
    function weapon(w,len){
      if(p>.1){
        const seed=Math.floor(z.t/4),power=charge(z);
        ctx.save();ctx.globalAlpha*=p;
        for(let i=0;i<2;i++){
          const pts=[];
          for(let j=0;j<=14;j++){
            const a=j*.57-z.t*.24+i*Math.PI;
            pts.push((w*.61+hash(seed+j)*2)*cos(a),-len*j/14);
          }
          line(pts,tint('#ff602f96','#ae33ffd6'),2.4);line(pts,tint('#fffabb','#ffeaff'),.68);
        }
        ctx.rotate(angle+.035);
        glow(0,0,17+power*11,tint('#ffcc5680','#d579ff98'));
        if(z.p>.75){
          ctx.globalAlpha*=smooth((z.p-.75)*4)*(.5+.5*power);
          arc(0,-2,-12,-120,17,13,seed,1+power);
          arc(-3,-46,34,-95,10,13,seed+6,.7);
          line([-24,0,0,-1.4,26,0,0,1.4],'#fff6bb');
        }
        ctx.restore();
      }
      ctx.save();ctx.rotate(angle-.24);
      // 神武解：长尖锥、鎏金节环、反向三股金刚杵，掌心握住中轴。
      glow(0,0,25,'#ffb82e83');
      line([-14,0,14,0],'#25191a',4);line([-14,-.5,14,-.5],'#ffce67',1.8);
      line([7,-2.4,23,0,7,2.4],'#f6c05b');line([7,0,23,0,7,2.4],'#9c541c');
      for(const d of [-1,1]){
        line([-6,0,-10,d*4,-14,d*4.8,-18,d*2,-14,d*2.7,-11,d*1,-9,0],'#ffda76');
        box(d*6-1,-3,2,6,'#ffdc86');
      }
      line([-10,-1,-19,0,-10,1],'#fff3ac');
      box(-4,-3.4,8,7,'#302129');box(-3.7,-3,7,4.7,'#efb39b');box(-3.7,.2,7,1.4,'#b67862');
      if(p>.65){const k=Math.floor(z.t/4);arc(-17,-1,-4,-6-hash(k)*6,5,4,k,1);arc(21,0,6,6,5,4,k+3,.8);}
      ctx.restore();
    }
    return {noShadow:true,lean:-.035,legA:.26+wave*.055,legB:.04,armA:classic?angle:.1,armB:-.08,armC:-.9+wave*.06,
      armD:classic ? .48 : angle-8.4*Math.PI/180,fistFx:weapon};
  }
  function charge(z){
    return Math.max(z.flash/13,z.bolts.reduce((n,b)=>b.hit>z.t?Math.max(n,smooth(1-(b.hit-z.t)/b.delay)):n,0));
  }
  // 两层雷云只旋转，尺寸不跟随蓄雷强度变化。
  let cloud;
  function cloudBank(){
    if(cloud)return cloud;
    cloud=document.createElement('canvas');cloud.width=cloud.height=768;
    const c=cloud.getContext('2d');c.translate(384,384);
    for(let i=0;i<860;i++){
      const f=i/860,a=i*2.39996,r=345-278*f+hash(i)*29+14*sin(a*5+f*6);
      const size=13+(1-f)*43+hash(i+13)*28;
      c.save();c.rotate(a);c.translate(r,0);c.rotate(.38);c.scale(1,1.85);
      const g=c.createRadialGradient(0,0,0,0,0,size);
      g.addColorStop(0,'#100e1c');g.addColorStop(.56,'#231525ee');g.addColorStop(.84,f>.71?'#b8553090':'#63304380');g.addColorStop(1,'#59203300');
      c.fillStyle=g;c.fillRect(-size,-size,size*2,size*2);c.restore();
    }
    const fade=c.createRadialGradient(0,0,120,0,0,380);
    fade.addColorStop(0,'#fff');fade.addColorStop(.48,'#ffffffbf');fade.addColorStop(1,'#ffffff00');
    c.globalCompositeOperation='destination-in';c.fillStyle=fade;c.fillRect(-384,-384,768,768);
    return cloud;
  }
  function tempest(z){
    const t=z.t,p=z.p,lit=z.flash/13;
    ctx.save();ctx.globalAlpha=p;
    glow(460,-122,460,tint('#ff7b32ae','#922affae'));glow(460,-120,174,tint('#fff5bb','#ffdfff'));
    for(let i=0;i<2;i++){
      ctx.save();ctx.translate(460,-120);ctx.scale(2.72-i*.75,.48-i*.13);ctx.rotate(t*(i?-.005:.002));
      ctx.globalAlpha*=i?.55:.96;ctx.drawImage(cloudBank(),-384,-384);ctx.restore();
    }
    for(let d of [-1,1]){
      ctx.save();ctx.translate(480,GROUND);ctx.scale(d,1);
      for(let i=0;i<5;i++){
        const x=312+i*88+34*(1-p)+hash(i+d*13)*29,h=76+i*71+hash(i+d*9)*144+(i%2?48:-24);
        ctx.save();ctx.translate(x,-h);ctx.transform(1,-.12,.036,1,0,0);
        box(0,0,122,h+40,'#261623');box(0,0,21,h+40,'#52252b');
        box(0,0,122,3,'#d5764b');box(0,0,2,h,'#bb5239');
        for(let j=12;j<h+22;j+=21){
          box(0,j,122,11,'#140f1c');box(0,j,21,9,'#301721');
          if(hash(j+i+d)>.54)box(25+hash(j)*32,j,18,6,'#e2785059');
          if(lit)box(0,j-2,92,2,tint('rgba(255,174,84,','rgba(218,156,255,')+lit+')');
        }
        ctx.restore();
      }
      ctx.restore();
    }
    const haze=ctx.createLinearGradient(0,235,0,470);haze.addColorStop(0,'#100c1800');haze.addColorStop(1,'#100c18ed');box(-270,235,1500,235,haze);
    for(let i=0;i<82;i++){
      const q=(hash(i)+t*(.0016+.001*hash(i+1)))%1,a=i*2.4+t*.018+q*3;
      const x=470+cos(a)*(720-650*q),y=445-q*535+sin(a)*48;
      ctx.globalAlpha=p*sin(q*Math.PI)*.86;
      const w=2+hash(i+9)*6;
      line([x-w,y,x+2,y-w*.61,x+w,y+1,x,y+w*.48],i%4?'#140d19':'#ffb54a');
    }
    ctx.restore();
  }
  function mantle(z){
    const p=z.p,t=z.t,power=charge(z);
    ctx.save();ctx.translate(sukuna.x,sukuna.y-55);ctx.globalAlpha*=p;
    glow(0,-24,99+power*34,tint('#ff732ca0','#8025f8a0'));glow(-14,-35,62,tint('#ffec9ac0','#facaffc0'));
    for(let i=0;i<15;i++){
      const a=i*2.4+t*.045,dx=cos(a),dy=sin(a),r=42+hash(i)*28+power*14;
      line([dx*26,dy*38,dx*r-dy*12,dy*r+dx*12,dx*(r+14)-dy*28,dy*(r+14)+dx*28,dx*r-dy*8,dy*r+dx*8],tint('#ffb23674','#da8bff74'));
    }
    for(const d of [-1,1]){
      const seed=Math.floor(t/5)+d*9;
      arc(d*12,-30,d*(39+power*14),10,8,17,seed,1.3);
      arc(d*(39+power*14),10,d*14,44+sin(t*.12)*9,7,17,seed+7,.9);
    }
    ctx.restore();
  }
  function sky(z){
    ctx.save();const p=z.p,t=z.t;
    // 远处的建筑随镜头慢移，保持地平线与实际落脚点一致。
    ctx.save();ctx.translate(480,GROUND);ctx.scale(1/z.zoom,1/z.zoom);ctx.translate(-480,-GROUND);drawBackground();ctx.restore();
    ctx.globalAlpha=p;
    const sky=ctx.createLinearGradient(0,-250,0,530);
    sky.addColorStop(0,'#100d1afd');sky.addColorStop(.42,'#342030ed');sky.addColorStop(.72,'#722d2680');sky.addColorStop(.99,'#100d17d4');
    box(-270,-275,1500,880,sky);
    const g=ctx.createLinearGradient(0,-220,0,340);g.addColorStop(0,tint('#fff7cbcb','#fae0ffcb'));g.addColorStop(.55,tint('#ffb33d52','#bf56ff52'));g.addColorStop(1,tint('#ff804000','#9840ff00'));
    for(let j=0;j<9;j++){
      ctx.globalAlpha=p*.115;line([410+j*9,-255,545-j*7,-255,800-j*32,365,150+j*32,365],g);
    }
    tempest(z);
    for(let i=0;i<3;i++){
      const k=Math.floor(t/12)+17*i, x=-230+hash(k)*1440;
      ctx.globalAlpha=p*(1-t%12/12)*.75;
      arc(x,-140,x+hash(k+3)*260-130,-90+hash(k+5)*72,12,43,k,1.4);
    }
    ctx.globalAlpha=p;glow(480,-2,103,tint('#fff3af8a','#f9cfff8a'));
    for(let i=0;i<65;i++){
      const x=-280+hash(i)*1530,y=-240+((t*10+hash(i*12)*770)%740);
      line([x,y,x-6,y+18],'#ffdeaa36',1.1);
    }
    box(-280,GROUND,1520,150,'#130e18db');box(-280,GROUND,1520,3,'#ecac70');
    for(let j=-6;j<=6;j++)line([480+j*130,GROUND,480+j*171,605],'#7b4e423f',2);
    if(z.flash)box(-270,-260,1500,860,tint('rgba(255,222,145,','rgba(214,159,255,')+z.flash*.019+')');
    ctx.restore();
  }
  function bolts(z){
    ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
    for(const b of z.bolts){
      const x=b.x,r=b.r,y=GROUND,age=z.t-b.hit,k=b.hit+x*2;
      ctx.save();
      if(age<0){
        const f=1+age/b.delay;
        const haze=ctx.createLinearGradient(0,y-300,0,y);haze.addColorStop(0,tint('#ffc64800','#be48ff00'));haze.addColorStop(1,tint('rgba(255,171,35,'+(.18+f*.38)+')','rgba(205,72,255,'+(.22+f*.42)+')'));
        box(x-r,y-300,r*2,300,haze);box(x-r,y-5,2*r,6,tint('#ffab31','#e58aff'));
        box(x-r*f,y-5,2*r*f,5,tint('#fffbe4','#fff6ff'));
        for(const d of [-1,1]){
          const edge=x+d*r;line([edge,y,edge,y-78],tint('#ffda7b','#f3acff'),2);
          line([edge,y-12,edge-d*10,y-21,edge,y-30],tint('#fff1ac','#fff1ff'),2);
        }
        ctx.globalAlpha=.32+.54*f;line([x,-250,x,y],tint('#ffe4a1','#f4c2ff'),1.5);
        arc(x,-235,x,-190+f*485,14,28,k+Math.floor(z.t/4),1+f*1.3);
      }else if(age<16){
        const wide=b.final?1.65:b.round?1.15+.12*b.round:1,seed=k+Math.floor(age/3);
        ctx.globalAlpha=Math.pow(1-age/16,b.dense||b.round?2:1);glow(x,y-30,r*3,tint('#ffb127d8','#bd3affdf'));
        const dx=sin(k)*85;
        arc(x+dx,-260,x,y,32,58*wide,seed,7*wide);
        for(let i=0;i<6;i++){
          const d=i%2?1:-1;
          const j=6+Math.floor(hash(seed+i)*20),root=x+dx*(1-j/32)+(hash(j+seed)-.5)*58*wide;
          arc(root,-260+730*j/32+(hash(j+seed+80)-.5)*58*wide*.48,root+d*(50+hash(i+k)*83),-110+730*j/32,9,32,seed+i,2.3);
          arc(x,y-2,x+d*r*(1+hash(k+i)),y-4,8,36,seed+i,2);
        }
        line([x-r*1.5,y,x-r*.44,y-18,x-r,y-80,x-7,y-40,x,y-156,x+9,y-25,x+r,y-84,x+r*.42,y-12,x+r*1.7,y],tint('#fff6c5','#ffeaff'));
      }
      if(age>=0){
        ctx.globalAlpha=b.dense||b.round?Math.max(0,1-age/12):1-age/42;box(x-r,y+2,r*2,4,tint('#ff8b26','#ce56ff'));
        for(let i=0;i<14;i++){
          const a=hash(k+i),dx=(a-.5)*age*7,dy=age*(1+hash(i+k+9)*6)-age*age*.16;
          if(dy>0)box(x+dx,y-dy,3+a*5,3+a*4,i%3?tint('#38232a','#38233e'):tint('#ffdf7c','#ecb7ff'));
        }
      }
      ctx.restore();
    }
    if(z.absorbAt&&z.t-z.absorbAt<20){
      const age=z.t-z.absorbAt,x=A.x,y=A.y,span=z.absorbAt===finish?52:36;
      ctx.globalAlpha=1-age/20;
      for(const d of [-1,1]){
        const w=d*span*(1+age*.025),j=hash(Math.floor(age/2)+d)*13;
        const pts=[x,y-5,x+w,y-20-j,x+w*.54,y-28,x+w*1.1,y-56+j,x+w*.4,y-A.h-10,x,y-A.h];
        line(pts,'#008edb',5);line(pts,'#74faff',3);line(pts,'#fff',1);
      }
    }
    ctx.restore();
  }
  return {data,active,start,tick,sky,bolts,pose,mantle};
})();
