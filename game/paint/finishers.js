function drawDuelFilm(f){
  // 五条悟胜利演出使用映射时钟，败北演出按实际帧推进。
  const t=f.id==='gojo'?Math.min(f.t,Math.max(137,f.t-DUEL_FILMS.gojo.delay)):f.id==='netCut'?netCutClock(f.t):f.t,C=ctx,pi=Math.PI,sin=Math.sin,cos=Math.cos;
  const u=(a,n)=>clamp((t-a)/n,0,1),s=(a,n)=>{const k=u(a,n);return k*k*(3-2*k)},out=(a,n)=>1-Math.pow(1-u(a,n),3);
  const wave=sin(f.t*.068),gold='#ffda83',ice='#93eaff',red='#ff9b8b',ink='#05040a';
  function box(x,y,w,h,color,a=1){C.save();C.globalAlpha*=a;C.fillStyle=color;C.fillRect(x,y,w,h);C.restore()}
  function line(x,y,X,Y,col,w){C.beginPath();C.moveTo(x,y);C.lineTo(X,Y);C.strokeStyle=col;C.lineWidth=w;C.stroke()}
  function halo(x,y,r,col){if(r<=0)return;const g=C.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'transparent');box(x-r,y-r,2*r,2*r,g)}
  function glint(x,y,n,col){halo(x,y,n*.48,col);line(x-n,y,x+n,y,col,1.5);line(x,y-n*.3,x,y+n*.3,'white',2)}
  function caption(from,to,str,color){
    if(settings.hideSubtitles||t<from||t>=to)return;
    C.save();C.textAlign='center';C.textBaseline='middle';C.font='bold 27px "Microsoft YaHei"';C.globalAlpha=s(from,9)*(1-s(to-9,9));
    const y=H-59+(1-out(from,14))*6;C.strokeStyle='#060511';C.lineWidth=5;C.strokeText(str,480,y);C.fillStyle=color;C.fillText(str,480,y);C.restore();
  }
  function actor(boss,x,y,scale,dir,p,target=C){
    const player=f.id==='gojoCut'?'gojo':f.id==='netCut'?'kashimo':f.id;
    const classic=settings.bossModel==='classic',key=boss?(f.phase===1?'sukuna':'sukunaTrue'):player==='naoya'?(f.alt?'naoko':'naoya'):(characterSkinField(matchCharacterSkin(player,'A'),'model')||player);
    const size=scale*(key==='sukuna'&&!classic?92/TODO_EDITOR_RIG.vesselHeight:RIG.CHARS[key].gameScale||RIG_SCALE);
    const pose=Object.assign(RIG.blank(),{armA:.12+.025*wave,armB:-.12,legA:.12,legB:-.11,lean:.015*wave,armC:.2,armD:-.3},p);
    target.save();target.translate(x,y);target.scale(dir*size,size);RIG.draw(target,boss&&classic?CLASSIC_BOSS_MODELS[key]:key,null,pose);target.restore();
  }
  function street(zoom,shade,dy=0){C.save();C.translate(480,GROUND+dy);C.scale(zoom,zoom);C.translate(-480,-GROUND);drawBackground();C.restore();box(0,0,W,H,ink,shade)}
  function beam(x,y,angle,color,width){C.save();C.translate(x,y);C.rotate(angle);line(-1180,0,1180,0,color,width);line(-1180,0,1180,0,'white',Math.max(.8,width*.23));C.restore()}
  if(f.id==='naoya'){
    const alt=f.alt,d=f.side,tint=alt?'#ece8bd':'#ffca63',edge=alt?'#92adc9':'#b58136';
    const fixed={armA:-1.57,armB:.48,armC:-.6,armD:.24,lean:.08};
    const run={lean:.35,armA:.98,armB:-1.35,legA:1.1,legB:-.9,naokoRearArm:true};
    // 一次绘制原片，碎片按扇形分区取样，避免每块都重绘模型。
    function glass(x,y,boss,q){
      const size=boss?1.93:2.45,w=226,h=318;
      const tile=document.createElement('canvas');tile.width=w;tile.height=h;
      const g=tile.getContext('2d');g.fillStyle='#45537263';g.fillRect(0,0,w,h);
      actor(boss,w/2,h-20,size,1,boss?fixed:run,g);
      g.strokeStyle=tint;g.lineWidth=3;g.strokeRect(0,0,w,h);
      C.save();C.translate(x,y);C.globalAlpha*=1-q*q;
      for(let j=0;j<20;j++){
        const a=j*pi/10,b=a+pi/10,k=q*(180+((j*97)%230)),dx=cos(a)*k,dy=sin(a)*k+q*q*155;
        C.save();C.translate(dx,dy);C.rotate(q*(j%2?1:-1)*.74);
        C.beginPath();C.moveTo(0,0);C.lineTo(230*cos(a),230*sin(a));C.lineTo(230*cos(b),230*sin(b));C.closePath();C.clip();
        C.drawImage(tile,-w/2,-h/2);line(0,0,220*cos(a),220*sin(a),'#fff9df',1.5);C.restore();
      }C.restore();
    }
    function counter(n){
      C.save();C.font='bold 22px Consolas,monospace';C.textAlign='right';C.fillStyle=n>24?'#ff414e':tint;
      C.fillText('FRAME  '+String(n).padStart(2,'0')+' / 24',926,34);
      C.textAlign='left';C.font='bold 15px Consolas,monospace';C.fillText('PROJECTION   /   01 SEC',34,31);
      for(let j=0;j<24;j++)box(35+j*37.4,H-27,29,j%4?6:12,j<n?C.fillStyle:'#393544');C.restore();
    }
    // 宿傩固定在 (480,401)，摄影机沿同一条轴线运动。逐帧定位不依赖上一帧。
    const keys=[[0,354,302,1.34],[26,564,292,1.53],[58,691,296,2.07],[72,691,296,2.07],
      [99,390,298,1.53],[117,296,304,1.79],[146,425,307,1.52],[163,570,307,1.37],
      [191,439,292,1.63],[215,510,228,1.16],[243,437,293,2.02],[251,437,293,2.02],
      [277,294,305,1.85],[296,294,305,1.85],[312,419,294,1.78],[322,419,294,1.78],[351,393,282,1.14],[372,375,282,1.14]];
    let i=1;while(i<keys.length-1&&t>keys[i][0])i++;
    const lo=keys[i-1],hi=keys[i],mixShot=s(lo[0],hi[0]-lo[0]),at=j=>lo[j]+(hi[j]-lo[j])*mixShot;
    const cx=at(1),cy=at(2),z=at(3),roll=-.044*sin(pi*u(0,99))+.038*sin(pi*u(146,97));
    C.save();box(0,0,W,H,ink);C.save();if(d<0){C.translate(W,0);C.scale(-1,1)}
    C.save();C.translate(480+(480-cx)*.38,275);C.rotate(roll*.6);
    const bg=1.11+(z-1)*.43;C.scale(bg,bg);C.translate(-480,-cy);
    street(1.58,.29+.23*s(26,18)+.15*s(115,18)-.28*s(248,27),-70);C.restore();
    C.translate(480,275);C.rotate(roll);C.scale(z,z);C.translate(-cx,-cy);
    const floor=401;
    box(-500,floor,2000,600,'#100f1b',.95);line(-500,floor,1500,floor,'#726488',1);
    for(let j=0;j<9;j++)line(-500,floor+6+j*j*3,1500,floor+6+j*j*3,'#252337',1);
    if(t<312)actor(true,480,401,1.93,1,{...fixed,armA:-.3-1.27*s(9,17)});
    const strike=alt?{legA:2.24,legB:.08,lean:-.28,armA:.8,armB:-.85}:{armA:1.22,legA:.56,legB:-.45,lean:.31,armB:-.85};
    // 速度线取实际位移方向，急停后消散，不依赖渲染帧率。
    function wake(x,y,vx,vy){
      const len=Math.hypot(vx,vy),power=Math.min(1,len/145);
      if(len<14)return;
      C.save();C.translate(x,y);C.rotate(Math.atan2(vy,vx));
      const reach=Math.min(460,len*1.53),fade=C.createLinearGradient(-reach,0,0,0);
      fade.addColorStop(0,'transparent');fade.addColorStop(.76,tint);fade.addColorStop(1,'#fffbe7');
      for(let j=0;j<17;j++){
        const h=(j*47%113)-56,l=reach*(.38+((j*31+t*7)%83)/136);
        C.globalAlpha=power*(j%4?.36:.88);C.fillStyle=fade;C.beginPath();C.moveTo(-l,h+(alt?9:0));
        C.quadraticCurveTo(-l*.48,h-(alt?9:0),-7,h);C.lineTo(-19,h+(j%4?1:3));C.closePath();C.fill();
      }
      C.restore();
    }
    let exposed=24;
    if(t<72){
      const dash=k=>125-13*clamp(k/4,0,1)+575*clamp((k-4)/7,0,1)+33*(1-Math.pow(1-clamp((k-11)/9,0,1),3));
      const x=dash(t),q=out(28,23),cut=alt?316:299;
      if(t<20){
        for(let j=3;j>0;j--){const old=dash(t-j);C.globalAlpha=Math.min(.29,Math.abs(x-old)/230)*(4-j)/3;actor(false,old,401,2.45,1,run)}
        C.globalAlpha=1;wake(x,311,x-dash(t-4),0);
      }
      for(const sign of [-1,1]){
        C.save();C.beginPath();C.moveTo(0,cut+72);C.lineTo(960,cut-24);C.lineTo(960,sign<0?0:H);C.lineTo(0,sign<0?0:H);C.closePath();C.clip();
        actor(false,x-sign*q*27,401+sign*q*9,2.45,1,run);C.restore();
      }
      if(t>=26){box(0,0,W,H,'#080814',q*.48);beam(x,cut,-.10,'#ff705e',1+13*(1-q));}
      if(t>=57)for(let j=0;j<9;j++){const a=j*2.4,r=out(57,15)*112;line(x,cut,x+cos(a)*r,cut+sin(a)*r,'#ffffffa0',1)}
    }else if(t<126){
      if(t<97)glass(720,262,false,u(72,25));
      const ready=s(111,15);C.globalAlpha=s(79,10);actor(false,216,399,1.94,1,{armA:-.24*(1-ready),lean:.04+.34*ready});C.globalAlpha=1;
    }else if(t<251){
      const marks=[126,135,141,145,148,150,153,158,169,173,176,178,182,193,197,199,203,209,216,220,223,228,237,240];
      const path=[[-264,0],[-229,0],[-188,0],[-143,0],[-78,0],[73,-10],[225,0],[353,0],
        [291,0],[162,0],[80,0],[-94,0],[-239,0],[-142,-19],[-72,-36],[106,-66],
        [250,-123],[175,-193],[86,-212],[-32,-170],[-152,-104],[-229,-39],[-157,0],[-76,0]];
      function sample(k){
        let j=0;while(j<23&&k>=marks[j+1])j++;
        const a=path[j],b=path[Math.min(23,j+1)],span=j<23?marks[j+1]-marks[j]:1;
        let m=j===23?0:clamp((k-marks[j])/span,0,1);
        if(span>=9)m=m*m*m;else if(j===6||j===11||j===20)m=1-(1-m)*(1-m);
        return [a[0]+(b[0]-a[0])*m,a[1]+(b[1]-a[1])*m,j,m];
      }
      const [px,py,n,blend]=sample(t),prev=sample(t-3);exposed=n+1;
      wake(480+px,327+py,px-prev[0],py-prev[1]);
      for(const beat of [149,177,198,240])if(t>=beat&&t<beat+6){
        const a=1-u(beat,6);C.globalAlpha=a*.86;glint(beat===240?444:480,beat===198?267:325,65*a,tint);C.globalAlpha=1;
      }
      for(let j=Math.max(0,n-4);j<=n;j++){
        const m=j===n?blend:0,next=path[Math.min(23,j+1)],dx=path[j][0]*(1-m)+next[0]*m,dy=path[j][1]*(1-m)+next[1]*m,a=sin(1.68*(j+m)),hit=Math.abs(dx)<100;
        const pose={lean:hit?.21:.38,armA:hit?1.30:.85*a,armB:hit?-.85:-1.13*a,legA:a,legB:-a*.91,naokoRearArm:true};
        if(j>=22)for(const k of Object.keys(strike))pose[k]+=(strike[k]-pose[k])*(j===23?1:m);
        C.globalAlpha=j===n?1:[1,.42,.23,.11,.05][n-j]*(1-s(marks[j],15));actor(false,480+dx,399+dy,1.94,dx<0?1:-1,pose);
        if(hit)glint(480+dx*.49,326+dy,20,edge);
      }C.globalAlpha=1;
    }else{
      const back=s(251,19),q=s(265,15)*(1-s(289,20)),step=alt?s(302,59):0,walk=sin(step*12.566)*.43;
      const finishPose={armA:-(alt?3.52:2.21)*q+.12+walk,armB:-.2-walk,legA:.12-walk,legB:-.12+walk,lean:.035*q,headTilt:-.13*q,handOverHead:alt&&q>.6};
      for(const k of Object.keys(strike))finishPose[k]=strike[k]*(1-back)+finishPose[k]*back;
      if(t>=312&&t<323){
        box(-500,-500,2000,1500,t<315?'white':ink);actor(true,480,401,1.93,1,fixed);
        for(let j=0;j<24;j++)beam(480+cos(j*8)*42,289+sin(j*4)*77,j*2.39,t<315?ink:tint,2+j%4);
      }else if(t>=323&&t<365)glass(480,262,true,u(323,42));
      actor(false,404-155*back-82*step,399-21*sin(pi*back),1.94,t<269?1:-1,finishPose);
    }
    C.restore();box(0,0,W,49,ink);box(0,H-39,W,39,ink);
    if(t>=126&&t<323)counter(t>=302?25:exposed);
    caption(0,27,'「解。」',red);caption(83,126,alt?'「你不会以为，打中了吧？」':'「你在看哪里？」',tint);
    caption(251,302,alt?'「全都是杂口。」':'「太慢了。」',tint);
    if(t>=302&&t<307)for(let i=0;i<5;i++)box(i*157,92+i*74,330,4,'#ff253c',.53);
    C.restore();return;
  }
  function spark(x,y,X,Y,n,key,col,width){
    C.beginPath();C.moveTo(x,y);const seed=Math.floor(t/3)+key,len=Math.max(1,Math.hypot(X-x,Y-y));
    for(let j=1;j<14;j++){
      const k=j/14,v=sin(j*25.59+seed*19.7)*sin(5.1*j+seed)*n;
      C.lineTo(x+(X-x)*k+v*(Y-y)/len,y+(Y-y)*k-v*(X-x)/len);
    }
    C.lineTo(X,Y);C.strokeStyle=col;C.lineWidth=width;C.stroke();C.lineWidth=width*.32;C.strokeStyle='#f4fcff';C.stroke();
  }
  C.save();C.lineCap='round';C.lineJoin='round';
  if(f.id==='netCut'){
    const d=f.side,hit=t>=26,push=out(0,23),breakout=out(38,25),low=s(59,43);
    const shock=(hit?1-out(26,13):0),slam=(t>=75?1-out(75,10):0)+(f.t>=175?Math.pow(1-clamp((f.t-175)/12,0,1),3):0);
    const z=1+4.25*push+.62*shock-1.58*breakout+.54*low;
    const x=480+(f.ax-480)*(1-push)+shock*25*sin(2.4*t)-d*15*breakout;
    const y=f.ay+(266+39*z-f.ay)*push-79*low+cos(2*t)*(14*slam+9*shock);
    const floor=GROUND+Math.min(94,Math.max(0,GROUND-f.ay))*z*(1-s(46,31))+12*slam*cos(2*t);
    const rnd=i=>{const v=sin(71.123*i+12.4)*1456.41;return v-Math.floor(v)};
    box(0,0,W,H,ink);C.save();C.translate(x,y);C.scale(z,z);C.translate(-f.ax,-f.ay);
    drawBackground();if(A.amber>0&&t<42)drawAmberStormBack(frame+Math.min(26,t));
    if(t<14)actor(true,f.bx,GROUND,1,-d,{armA:1.48,armB:-.44,armC:-.8,armD:.71});C.restore();
    box(0,0,W,H,ink,.26+.49*push-.29*low);
    if(t>=49){
      box(0,floor,W,H,'#100c17',s(49,24)*.85);
      C.save();C.globalAlpha=s(49,24)*.4;line(0,floor,W,floor,'#cc977e',1.6);C.restore();
    }
    if(hit&&t<29)box(0,0,W,H,t===26?'#fafaff':'#08020a');
    C.save();C.translate(x,y);C.scale(z,z);
    const ground=(floor-y)/z,cell=14,top=-84,dir=f.net==='grid'?d:0;
    if(!hit){
      halo(0,-42,68,'#59dcff80');
      for(let i=0;i<8;i++){
        const a=i*pi/4+t*.045;
        spark(18*cos(a),-39+25*sin(a),99*cos(a),-39+100*sin(a),11,i,i%2?'#965aff':'#11deff',1.4);
      }
    }
    // 命中后只烘焙一次当前皮肤。用相同的格距切片，透明区不会变成实心方块。
    const pose={armA:1.18,armB:-.77,legA:.32,legB:-.29,lean:.09};
    if(!hit)actor(false,0,0,1,d,pose);
    else{
      const tex=drawDuelFilm.netTex||(drawDuelFilm.netTex=document.createElement('canvas'));
      const scale=Math.ceil(6*SCALE),n=cell*scale;
      const skin=characterSkinField(matchCharacterSkin('kashimo','A'),'model')||'kashimo';
      if(tex.width!==6*n||tex.skin!==skin||tex.dir!==d){
        tex.width=tex.height=6*n;tex.skin=skin;tex.dir=d;const g=tex.getContext('2d');g.scale(scale,scale);g.translate(42,84);
        actor(false,0,0,1,d,pose,g);
      }
      for(let r=5;r>=0;r--)for(let j=0;j<6;j++){
        const i=r*6+j,dx=(j-2.5)*cell,dy=top+(r+.5)*cell;
        const start=38+Math.floor(5*rnd(i)),land=96-r*4+Math.floor(rnd(i+42)*6);
        const p=u(start,land-start),e=out(start,land-start),kick=(rnd(i+70)-.5)*24;
        const angle=(rnd(i+30)-.5)*e*3,edge=7*(Math.abs(cos(angle))+Math.abs(sin(angle)));
        const bounce=Math.max(0,sin(pi*u(land,11)))*(2+5*rnd(i));
        const X=dx+(j-2.5)*(1.55+14*e)+kick*e-d*e*12+(r%2?1:-1)*(1.1+5*e);
        const Y=dy+(r-2.5)*(1.28+4*e)*(1-p)+(ground-edge-dy)*p*p*p-(3+8*rnd(i+18))*sin(pi*p)-bounce;
        C.save();C.translate(X,Y);C.rotate(angle);C.drawImage(tex,j*n,r*n,n,n,-7,-7,14,14);C.restore();
        if(r<5&&j>0&&j<5&&t>=38&&t<68&&rnd(i)>.35){
          C.save();C.globalAlpha=(1-u(44,24))*.86;spark(X,Y,X+kick*.9,Y-9,2,i,'#72dcff',.54);C.restore();
        }
      }
    }
    if(t<46){
      const gap=14+35*(1-u(5,21)),slide=dir*110*(1-u(0,26));
      C.save();C.translate(slide,-42);C.globalAlpha=(.28+.72*s(8,16))*(1-out(32,6));
      for(let j=-8;j<=8;j++)for(let a=0;a<2;a++){
        C.save();C.rotate(a*pi/2);const h=gap*j;
        line(-630,h,630,h,'#ff183d55',hit?3.5:1.45);
        line(-630,h,630,h,t===26?ink:'#ff234b',hit?1.28:.46);
        if(t>=21)line(-630,h,630,h,'#fff',hit?.48:.19);C.restore();
      }
      if(hit)for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)if((i+j)%2===0)glint(i*14,j*14,9*shock,'#fff');
      C.restore();
    }
    if(t>=33&&t<38){
      for(let i=0;i<5;i++){
        const q=u(33+i*.63,2.3),X=(i%3-1)*14,Y=-70+i*14;
        if(q>0&&q<1)glint(X,Y,6*sin(pi*q),'#aefaff');
      }
    }
    if(t>=38){
      for(let i=0;i<74;i++){
        const a=rnd(i)*pi*2,p=u(38,25+30*rnd(i+80)),r=14+out(38,44)*(30+85*rnd(i+50));
        const X=cos(a)*r-d*12,Y=-44+sin(a)*r*.54+68*p*p;
        if(Y>ground||p===1)continue;
        line(X,Y,X+cos(a)*7*(1-p),Y+sin(a)*4*(1-p),i%4?'#dd2347':'#feedd4',.35+rnd(i+26)*.86);
      }
    }
    for(let i=0;i<80;i++){
      const q=u(75+i%25,21);if(!q||q===1)continue;
      const X=(rnd(i+90)-.5)*(124+99*q),Y=ground-17*sin(q*pi)*rnd(i);
      C.save();C.globalAlpha=1-q;line(X,Y,X+Math.sign(X)*6,Y-1,i%3?'#877d8c':'#ffbd8b',.8);C.restore();
    }
    if(f.t>=177&&f.t<218){
      for(let i=0;i<6;i++){
        const q=(f.t-177-i*6)/10;if(q<0||q>=1)continue;
        const X=(i%2?1:-1)*d*(36-6*i)-d*12,Y=ground-6-5*rnd(i);
        C.save();C.globalAlpha=sin(pi*q)*(1-i*.12);
        spark(X,Y,X+d*(16-2*i),ground-1,4,i+f.t,'#64ceff',.85);halo(X,Y,10,'#7deaffaa');C.restore();
      }
    }
    C.restore();box(0,0,W,H,'#030109',s(115,17));C.restore();return;
  }
  if(f.id==='yuki'){
    const d=f.side,stage=s(45,49),sink=s(84,48),pull=.07*s(117,32)+.06*out(154,9)+.87*Math.pow(u(170,26),2),collapse=Math.pow(u(231,20),2.6),focus=s(88,122);
    const x=598+(W*.5-598)*focus,y=169*H/540+(H*.51-169*H/540)*focus;
    const r=(113+34*s(65,52)+22*s(145,25)+112*out(187,18)+120*s(206,25))*(1-collapse);
    const bx=f.bx+(x-f.bx)*pull,by=f.by+(y-f.by)*pull;
    const brace=s(76,42),fall=u(18,24);
    box(0,0,W,H,'#000');
    if(t>=251){
      const k=1-out(251,23);if(k>0){C.globalAlpha=k;glint(W/2,y,395*k,'#ffdfac');}
      C.restore();return;
    }
    if(t<4){beam(f.cx,f.cy,f.ang,'#ffc6d4',1+7*out(0,4));C.restore();return;}
    // 先取景再绘制模型；近景不再放大低分辨率底片。
    const cut=1-s(49,41),boss=s(110,34)*(1-s(169,26));
    const kick=(1-out(4,12))*19,land=(1-out(42,12))*Number(t>=42)*13,tear=(1-out(171,16))*Number(t>=171)*14;
    const zoom=1+cut*(1.82+.45*(1-out(4,12)))+boss*1.28+.14*sin(pi*u(187,22));
    const w=W/zoom,h=H/zoom,mx=W/2+(f.ax-W/2-25*d*fall)*cut+(bx-W/2)*boss,my=H/2+(f.ay-48-H/2)*cut+(by-26-H/2)*boss;
    const left=clamp(mx-w/2+sin(t*2.3)*(kick+tear),0,W-w),top=clamp(my-h/2+cos(t*2)*(land+tear),0,H-h);
    C.save();C.scale(zoom,zoom);C.translate(-left,-top);
    C.save();C.translate(x,y);C.scale(1-collapse,1-collapse);C.rotate(-d*.23*collapse);C.translate(-x,-y);
    if(t>=222){C.beginPath();C.arc(x,y,620-411*s(222,18),0,2*pi);C.clip();}
    C.save();C.scale(W/960,H/540);
    paintYukiDebris(C,960,540,GROUND*540/H,f.ax,f.bx,(f.skyT+t+t*stage*.82)/60,stage);C.restore();
    box(-W,-H,W*3,H*3,'#080817',.24*stage+.6*pull);
    if(t>=212)box(-W,-H,W*3,H*3,'#000',s(212,17));
    C.save();C.globalAlpha=stage;
    for(let i=0;i<15;i++){
      const ex=i*74-40,ey=GROUND+8+(i%4)*21;
      line(ex,ey,ex+(x-ex)*.14,ey-6,'#020208',3);
      line(ex+(x-ex)*.14,ey-6,x,y+33,'#ffcc86',.42);
    }C.restore();
    C.restore();
    // 只弯折领域背景，按物理像素拷贝可见列，人物和吸积盘不经过二次采样。
    if(r>4&&stage>0&&t<222){
      const plate=drawDuelFilm.gravity||(drawDuelFilm.gravity=document.createElement('canvas'));
      if(plate.width!==cv.width||plate.height!==cv.height){plate.width=cv.width;plate.height=cv.height;}
      plate.getContext('2d').drawImage(renderer.capture(),0,0);
      const px=SCALE*zoom,reach=r*(1.03+1.62*stage),step=SCALE<1.5?6:5;
      C.save();C.beginPath();C.arc(x,y,reach,0,pi*2);C.clip();
      const end=Math.min(cv.width,Math.ceil((x+reach-left)*px));
      for(let j=Math.max(0,Math.ceil((x-reach-left)*px));j<end;j+=step){
        const col=left+j/px,v=(col-x)/reach,bend=Math.pow(1-v*v,2)*stage,z=1+(.06+.44*pull)*bend;
        C.drawImage(plate,j,0,step,cv.height,col,y+(top-y)*z+d*v*bend*r*pull,step/px,cv.height*z/px);
      }C.restore();
    }
    if(t<166){
      const recoil=out(4,3),down=fall*fall,dir=f.ax<108?-1:f.ax>W-108?1:d;
      const waist=f.ay+(GROUND-f.ay)*down-38,pose={armA:.66+.33*sin(pi*fall),armB:-1.07+.56*down,headTilt:.21*fall,lean:0};
      for(const upper of [false,true]){
        const p=upper?sink:s(102,47),ax=f.ax-(upper?dir*(14*recoil+31*fall):0),ay=waist+(upper?24*down-6*sin(pi*u(42,10)):0);
        C.save();C.translate(ax+(x-ax)*p,ay+(y-ay)*p);C.rotate(upper?-dir*(pi*.5*down+1.4*p):dir*1.9*p);
        C.beginPath();C.moveTo(-95,19);C.lineTo(-13,19);C.lineTo(-11,0);C.lineTo(11,0);C.lineTo(13,19);C.lineTo(95,19);
        C.lineTo(95,upper?-110:110);C.lineTo(-95,upper?-110:110);C.closePath();C.clip();actor(false,0,38,1,d,pose);
        if(t>5)line(-10,upper?-1:1,10,upper?-1:1,t<11?'#fff':'#862539',2);
        C.restore();
      }
      if(t<49){
        const dt=Math.min(t-4,3)+Math.max(0,t-16);
        for(let j=0;j<34;j++){
          const vx=sin(j*7.42)*3.8,vy=-.6-2.2*cos(j*1.72),px=f.ax+vx*dt,py=f.ay-38+vy*dt+.105*dt*dt;
          if(py<GROUND)line(px,py,px-vx*1.8,py-(vy+.21*dt)*1.8,j%3?'#940f31':'#ff3854',.7+j%3*.5);
        }
      }
      if(t>=42&&t<66){
        const a=out(42,24);C.save();C.globalAlpha=1-a;
        for(let j=0;j<36;j++)box(f.ax-dir*58+sin(j*13)*a*82,GROUND-3-(j%8)*5*sin(pi*a),3+j%6,1+j%3,j%3?'#ffbd91':'#482741');C.restore();
      }
    }
    if(t<214){
      const lift=u(170,26),strain=brace*(1-lift),foot=by+(f.by-by)*strain,jerk=sin(pi*u(154,13));
      C.save();C.translate(bx+sin(t*1.7)*strain,foot-7*jerk);C.rotate(d*(lift*1.3-.16*strain));C.scale(1+.66*lift,1-.54*lift);
      actor(true,0,0,1,-d,{lean:.39*strain,headTilt:-.3*brace,armA:.3+1.11*brace+.4*jerk,armB:-.23-.95*brace,armC:-.88-1.23*brace,armD:.85+1.36*brace,legA:.17+.51*brace,legB:-.16-.39*brace});C.restore();
      if(t>119&&pull<.36)for(const side of [-1,1]){
        line(bx+side*16,GROUND,f.bx+side*16,GROUND+4,'#ffbf81',1.6);
        for(let j=0;j<14;j++){const a=(j*.37+t*.08)%1,px=bx+side*16+d*a*(13+j*3);line(px,GROUND-25*a*(1-a)*(1+j%4),px+6*d,GROUND-25*a*(1-a)*(1+j%4)+2,'#ffd58b',1.4);}
      }
    }
    if(t<27){C.save();C.globalAlpha=1-s(12,15);beam(f.cx,f.cy,f.ang,'#ff4d65',2+13*(1-out(4,5)));C.restore();}
    if(t>25){
      C.save();C.translate(x,y);C.rotate(.22-.41*focus);
      for(let i=0;i<104;i++){
        const k=(i*.618+t*(.0017+i%5*.00023))%1,dist=(r+18+680*(1-k))*(1-collapse),ang=i*2.41+d*(k*k*3+pull);
        const xx=cos(ang)*dist,yy=sin(ang)*dist*.63+(1-stage)*180;
        C.save();C.translate(xx,yy);C.rotate(ang-d*k);C.globalAlpha=stage*(1-collapse);
        box(0,0,(i%6+1)*(1+2*pull),i%5+1,i%4?'#766065':'#ffc37b');C.restore();
      }
      if(r>0){
        C.scale(r,r);C.globalAlpha=stage;halo(0,0,3.6,'#ff8933');
        function arc(rx,ry,a,b,w,color){C.beginPath();C.ellipse(0,0,rx,ry,0,a,b);C.lineWidth=w;C.strokeStyle=color;C.stroke();}
        C.save();C.scale(1,.21);halo(0,0,4.6,'#ffbb52');C.restore();
        for(let i=0;i<48;i++){
          const h=i/48,rad=1.08+2.45*h*h;
          C.globalAlpha=stage*.8*(1-h);arc(rad,.17*rad,pi,2*pi,.027,i%3?'#ffb543':'#fff3ce');
          arc(1.03+.44*h,.99+.31*h,pi,2*pi,.019,i%4?'#ff8a30':'#fff5d0');
        }
        C.globalAlpha=stage;C.fillStyle='#010104';C.beginPath();C.arc(0,0,1,0,2*pi);C.fill();
        arc(1,1,0,2*pi,.024,'#fff4cf');arc(1.055,1.055,0,2*pi,.012,'#ec8e47');
        for(let i=0;i<86;i++){
          const h=i/86,rad=1.12+2.68*h*h,at=(i*2.41+t*.067/rad)%pi;
          C.globalAlpha=stage*(1-h)*.92;arc(rad,rad*(.112+.075*h),0,pi,.018,i%4?'#ffa538':'#fff6dc');
          arc(rad,rad*(.112+.075*h),at,at+.32,.021,'#fff5ce');
        }
      }
      C.restore();
    }
    C.restore();
    if(t<8)box(0,0,W,H,'#fff2f2',.58*(1-out(4,4)));
    if(t>170&&t<201){
      C.save();C.globalAlpha=.8*sin(pi*u(170,31));
      for(let i=0;i<59;i++){const a=i*2.4,l=290+(i*43%272)-u(170,31)*174;line(x+l*cos(a),y+l*sin(a),x+(l+70)*cos(a),y+(l+70)*sin(a),'#ffebbf',.6+i%3*.44);}C.restore();
    }
    C.restore();return;
  }
  if(f.id==='gojoCut'){
    const d=f.side,y=GROUND,x=clamp(f.ax,d<0?222:113,W-(d>0?222:113)),bossX=x+d*clamp(Math.abs(f.bx-f.ax),115,173);
    // 刀过后两层错开，26–33 帧停在断面；落地单独给垂直冲击。
    const split=out(23,3),fall=u(34,32),drop=fall*fall*fall,wide=s(71,39),pan=s(111,54);
    const feet=f.ay+(y-f.ay)*s(34,32),waist=feet-37;
    const kick=t<23?0:1-out(23,8),land=t<66?0:1-out(66,17),offset=split*(1-s(34,13));
    const zoom=5.13+.51*offset-1.07*s(36,29)-1.15*wide+.24*pan+.23*land;
    const focus=x-d*(5*split+27*s(37,28)-8*wide)+(bossX-x)*.44*pan;
    C.save();C.translate(clamp(W/2-focus*zoom,W*(1-zoom),0)+d*14*kick*cos((t-23)*2),clamp(H*.49-(feet-32-8*s(9,13)-7*pan)*zoom,H*(1-zoom),0)+17*land*cos((t-66)*1.73));C.scale(zoom,zoom);
    drawBackground();
    if(offset>0){C.save();C.beginPath();C.rect(0,0,W,waist);C.clip();C.translate(-d*10*offset,0);drawBackground();C.restore();}
    box(0,0,W,H,ink,.46+.34*(1-s(7,16))+.18*offset);
    const arm=1-s(82,76);
    actor(true,bossX,y,1,-d,{armA:.28+1.28*arm,armB:-.24,armC:-.95-.36*arm,armD:.96,headTilt:.23,lean:.07});
    const pose={noShadow:true,lean:0,legA:.16,legB:-.16,armA:.26,armB:-.26,headTilt:.12+.3*s(34,18)};
    const back=10*split+32*fall*fall+4*out(66,12),rock=sin(pi*u(66,10)),topX=x-d*back,topY=waist+25*drop-3*rock-2*offset;
    C.save();C.translate(x,y);C.scale(1,.13);halo(0,0,37,'#090515');halo(-d*62,0,42*drop,'#160816');C.restore();
    // 同一条切线分出上身、下身与双手，四块都来自实战皮肤。
    for(const upper of [false,true]){
      C.save();C.translate(upper?topX:x,upper?topY:waist);
      if(upper)C.rotate(-d*(pi*.5*(.25*fall*fall+.75*drop)+.11*rock));
      C.beginPath();if(upper)C.rect(-80,-100,160,100);else{C.rect(-12,0,24,14);C.rect(-80,14,160,86);}C.clip();
      actor(false,0,37,1,d,pose);
      if(t>=23){C.globalAlpha=split;line(-10,upper?-1:1,10,upper?-1:1,'#762033',2);}
      C.restore();
    }
    for(const side of [-1,1]){
      const duration=side===d?24:19,p=u(34,duration),bounce=sin(pi*u(34+duration,9));
      const hand=side*17,shift=side*((side===d?19:8)*p+2*out(34+duration,9));
      C.save();C.translate(x+hand+shift,waist+5+29*p*p-2.5*bounce);
      C.rotate(side*(1.5*p+.27*bounce));C.translate(-hand,-5);
      C.beginPath();C.rect(side<0?-40:12,0,28,14);C.clip();actor(false,0,37,1,d,pose);C.restore();
    }
    if(t<31){C.save();C.globalAlpha=1-s(23,8);halo(x,waist,14+27*kick,'#c7eeff');line(x-240,waist,x+240,waist,'#fff',.52+2*kick);C.restore();}
    if(t>=23&&t<74)for(let i=0;i<24;i++){
      const p=clamp((Math.min(26,t)+Math.max(0,t-33)-23-i%5*2)/30,0,1);if(p<=0||p>=1)continue;
      const dx=d*(sin(i*47)*43-21),px=x+dx*p,py=waist-(12+19*cos(i*4))*p+49*p*p;
      if(py<y)line(px,py,px+dx*.08*(1-p),py+(p-.4)*2,i%3?'#a02237':'#571429',.7+i%3*.45);
    }
    if(t>=66&&t<97){
      const dust=out(66,31),hit=x-d*65;
      C.save();C.globalAlpha=.66*(1-dust);C.translate(hit,y);C.scale(1,.1);halo(0,0,20+72*dust,'#ffe8cf');C.restore();
      for(let i=0;i<26;i++){
        const p=u(66,14+i%17),px=hit+sin(i*31)*(8+56*p),py=y-4*p*(1-p)*(4+i%12);
        box(px,py,1+i%3,1.3,i%3?'#b59890':'#f7dabb',.78*(1-p));
      }
    }
    C.restore();
    if(t<15){box(0,0,W,H,'#020205',1-s(7,8));C.save();C.translate(W/2,H*.49);C.rotate(f.angle*(1-s(3,11)));C.globalAlpha=1-s(7,8);line(d*W,0,d*W*(1-2*out(0,4)),0,'white',1+5*(1-out(0,6)));C.restore();}
    caption(98,165,'「真是令人愉悦啊五条悟」',red);
    caption(166,246,'「我大概一生都不会忘了你吧」',red);
    C.restore();return;
  }
  if(f.id==='jogo'){
    const white='#fffefa',d=f.side,win=f.reverse,focusX=win?f.bx:f.ax;
    function embers(x,y,k){
      C.save();C.translate(x,y);C.globalCompositeOperation='lighter';
      for(let i=0;i<19;i++){
        const p=(i*.618+t*.037)%1,h=k*(18+54*p)*(1+.34*cos(i*2)),w=k*(5+6*(1-p)),a=sin(i*7)*k*34;
        C.globalAlpha=.8*(1-p);C.fillStyle=i%3?'#ff5819':'#ffc34e';
        C.beginPath();C.moveTo(a-w,0);C.quadraticCurveTo(a+w,-h*.55,a+sin(i+t*.14)*9,-h);C.lineTo(a+w,0);C.fill();
      }
      C.restore();
    }
    if(t<28){
      const target=win?B:A,z=1+1.45*s(0,23),cy=target.y-target.h/2;
      const tx=clamp(W/2-focusX*z,W*(1-z),0),ty=clamp(H/2-cy*z,H*(1-z),0);
      if(t>0){snapshotDimFrame();C.drawImage(_dimSnap,tx,ty,W*z,H*z);}
      const px=focusX*z+tx,py=target.y*z+ty;
      embers(px,py,z*(.4+s(0,14)));
      const r=70+out(0,26)*Math.hypot(W,H);
      C.save();C.globalCompositeOperation='lighter';
      halo(px,py-36*z,r,'#ff9d51');C.restore();
      box(0,0,W,H,white,s(10,17));C.restore();return;
    }
    const back=win?550:652;
    if(t>=back){
      drawBackground();
      if(win)actor(false,f.ax,f.ay,1,d,{armA:.18,armB:-.13,lean:.03});
      else actor(true,f.bx,f.by,1,-d,{armA:-.27,armB:.2,armC:-.62,armD:.38});
      const heat=1-.58*s(back+18,68);
      embers(focusX,GROUND,heat);
      C.save();C.globalCompositeOperation='lighter';C.globalAlpha=heat;
      halo(focusX,GROUND-18,142,'#ee521d');
      for(let i=0;i<43;i++){
        const p=(t*(.007+.004*sin(i*31))+i*.618)%1,px=focusX+sin(i*51)*54+sin(p*5+i)*11;
        const py=GROUND-p*(62+47*(1+cos(i*17)));
        C.globalAlpha=heat*(1-p);line(px,py,px+1,py+4,'#ffad4a',1+i%3);
      }
      C.restore();box(0,0,W,H,white,1-s(back,57));C.restore();return;
    }
    box(0,0,W,H,white);
    if(win){
      const reveal=s(117,55),nod=s(179,24)-s(219,38),react=sin(pi*u(190,25)),ash=s(474,64);
      const close=s(247,52)-s(404,62),bow=s(312,50)-s(407,49),release=s(373,72);
      const z=3.96-.78*reveal+.35*s(172,64)-.45*ash+3.45*close;
      C.save();C.translate(W/2,H*.47);C.scale(z,z);C.translate(d*(81*reveal-74*close),53-5*reveal+31*close);
      C.fillStyle='rgba(109,84,64,.085)';
      for(const x of [0,-d*162]){C.save();C.globalAlpha=x?1:1-ash;C.beginPath();C.ellipse(x,0,31,4,0,0,2*pi);C.fill();C.restore();}
      actor(false,-d*162,0,1,d,{noShadow:true,lean:-.07+.09*nod,headTilt:-.22+.3*nod,armA:.13+1.22*(s(132,41)-s(224,37)),armB:-.15,legA:.14,legB:-.15});
      C.save();C.beginPath();C.moveTo(-68,-135);C.lineTo(68,-135);
      for(let i=68;i>=-68;i-=2)C.lineTo(i,6-ash*128+3*sin(i*37+t*.12));
      C.closePath();C.clip();
      actor(true,0,0,1,-d,{noShadow:true,lean:.21-.19*s(102,34)-.08*react+.09*s(222,33)+.09*bow+.07*release,
        armA:-.28+.11*react-.08*release,armB:.22-.12*s(252,46)+.17*release,
        armC:-.57-.21*react+.19*release,armD:.36+.13*react+.15*bow-.06*release,
        legA:.15,legB:-.17,farewellTears:tears});C.restore();
      for(let i=0;i<290;i++){
        const k=i/290,p=(t-474-k*64)/30;if(p<=0||p>=1)continue;
        const y=5-128*k*k*(3-2*k),x=sin(i*13.7)*(Math.abs(y+50)<20?31:16);
        box(x+d*p*(21+i%53),y-p*(18+i%29),1+i%3,1+i%3,i%5?'#694a46':'#c7814d',.8*(1-p));
      }
      C.restore();box(0,0,W,H,white,1-s(35,39)+s(526,24));
      if(settings.hideSubtitles){C.restore();return;}
      const text=t<172?[92,164,'自豪吧……']:t<280?[175,246,'你很强。']:t<407?[327,397,'这是什么……？']:[412,505,'谁知道呢，我也不知道。'];
      C.globalAlpha=s(text[0],10)*(1-s(text[1]-12,12));
      C.font='bold 28px "Microsoft YaHei",sans-serif';C.textAlign='center';C.fillStyle=t>=280&&t<407?'#342827':'#914623';
      C.lineWidth=5;C.strokeStyle=white;C.strokeText('「'+text[2]+'」',W/2,H-32);
      C.fillText('「'+text[2]+'」',W/2,H-32);C.restore();return;
    }
    const reveal=s(218,65),close=s(364,53),away=s(532,68),ash=s(574,63);
    const z=2.65+1.35*s(44,139)-.84*reveal+5.5*close-5.07*away;
    const lean=.37-.4*s(206,65)-.13*sin(pi*u(193,16))+.15*s(424,62)+.011*wave;
    const reach=s(423,59)-s(544,53);
    C.save();C.translate(W/2,H*.475);C.scale(z,z);
    C.translate(-d*(9+76*reveal-80*close),41+8*reveal+7*close-13*away);
    C.fillStyle='rgba(109,84,64,.085)';
    if(t>=218&&t<410){
      C.beginPath();C.ellipse(d*170,0,36,4,0,0,2*pi);C.fill();
      actor(true,d*170,0,1,-d,{lean:.012*wave+.045*s(266,48),armA:-.28,armB:.18,armC:-.56,armD:.38+.49*(s(263,41)-s(324,46)),legA:.15,legB:-.17,noShadow:true});
    }
    C.save();C.globalAlpha=1-ash;C.beginPath();C.ellipse(0,0,26,3,0,0,2*pi);C.fill();C.restore();
    function tears(c,y,r){
      const start=win?293:405;
      if(t<=start||t>=start+74)return;
      const bead=s(start,17),slide=s(start+19,50);
      c.save();c.translate(r*((win ? .42 : .62)-.17*slide),y+r*(.17+.58*slide));
      c.globalAlpha*=bead*(1-s(start+66,8));c.scale(bead,bead);
      c.beginPath();c.ellipse(0,0,1.02,1.12,0,0,2*pi);
      c.fillStyle='rgba(199,234,249,.68)';c.fill();
      c.strokeStyle='rgba(82,140,165,.62)';c.lineWidth=.17;c.stroke();
      c.beginPath();c.arc(-.32,-.4,.32,0,2*pi);c.fillStyle='#fff';c.fill();
      c.restore();
    }
    C.save();
    if(ash>0){
      C.beginPath();C.moveTo(-50,-120);C.lineTo(50,-120);
      for(let i=50;i>=-50;i-=2)C.lineTo(i,5-ash*93+3*sin(i*37+t*.12));
      C.closePath();C.clip();
    }
    actor(false,0,0,1,d,{lean,headTilt:.24-.33*s(206,65)+.18*reach,armA:.09+4.03*reach,armB:-.12,legA:.09,legB:-.08,noShadow:true,farewellTears:tears,farewellReach:s(452,22)-s(551,23)});C.restore();
    if(t>=574)for(let i=0;i<240;i++){
      const k=i/240,p=(t-574-k*63)/33;if(p<=0||p>=1)continue;
      const y=-84*k*k*(3-2*k),x=sin(i*13.7)*(Math.abs(y+39)<15?20:12);
      const size=(1+i%4*.54)*(1-p);
      box(x+d*(p*(27+i%51)+sin(i+p*7)*p*9),y-p*(20+i%32),size,size,i%5?'#675448':'#d48b49',.74*(1-p));
    }
    C.restore();
    for(let i=0;i<28;i++){
      const p=(i*.618+t*.0015)%1;
      box(W*(.5+.49*sin(i*718)+.012*sin(t*.02+i)),H*(1-p),2+i%4,2+i%3,'#c69b72',.25*sin(pi*p));
    }
    box(0,0,W,H,white,1-s(38,42)+s(626,26));
    if(settings.hideSubtitles){C.restore();return;}
    const text=t<175?[88,168,'果然……还是不行吗……']:t<273?[183,265,'挺起胸膛吧。']:t<390?[286,351,'你很强。']:t<512?[436,509,'这是什么……？']:[523,622,'谁知道呢，我也不知道。'];
    C.globalAlpha=s(text[0],11)*(1-s(text[1]-11,11));C.textAlign='center';C.textBaseline='middle';
    C.font='bold 27px "Microsoft YaHei",sans-serif';C.fillStyle=t<175||(t>=390&&t<512)?'#914623':'#342827';
    C.lineWidth=5;C.strokeStyle=white;C.strokeText('「'+text[2]+'」',W/2,H-50);
    C.fillText('「'+text[2]+'」',W/2,H-50);C.restore();return;
  }
  if(f.id==='yuta'){
    const d=f.side,x=f.bx,ground=GROUND,beam=1-s(78,22),guard=1-s(184,12);
    const chop=s(175,12),follow=s(184,7),fall=s(226,25);
    const age=f.clock-DUEL_FILMS.yuta.impact,hit=s(182,2),shock=sin(pi*u(184,14)),sag=s(190,20),kneel=s(212,15);
    if(age>=-2&&age<19){
      const a=age<0?.18:age===0?.83:.42*(1-age/19);
      box(0,0,W,H,'#080615',a);
      halo(x,ground-40,98*(1-a*.45),'rgba(144,117,255,.26)');
    }
    if(t<113){
      const st=Object.assign({},f.rika,{filmShot:f.beam,alpha:1-s(89,24),shakeX:sin(t*1.9)*beam*1.6,glow:1.6*beam,beam,jaw:.2+beam});
      drawRika(f.rx,f.ry,RIKA_SCALE,st,A);
    }
    // 保留开炮时的实战构图。正常距离等镜头移出；近身时让炮口脉冲遮住换位。
    const behind=t>=77;
    if(!behind)drawCharBody(C,A,A.x,A.y,1,true);
    const bossPose=()=>{
      const y=ground+(f.by-ground)*(1-s(42,32));
      const drop=kneel*(1-fall);
      C.save();C.translate(x+(B.x-x)*(1-s(20,69))-d*(5*hit+12*follow+6*shock+9*fall),y+9*drop-16*fall);C.rotate(-d*(.08*hit+.17*shock+1.39*fall));
      actor(true,0,0,1,-d,{lean:.14*guard+.02*wave+.27*shock+.13*hit+.17*sag+.24*drop,
        armA:.26+1.62*guard+.45*shock-.39*sag,armB:-.18-.45*guard-.62*shock,
        armC:-.47-.68*guard-.84*shock+.23*sag,armD:.55+1.35*guard+.67*shock-.39*s(196,21),
        legA:.2+.58*drop,legB:-.22-.48*drop});C.restore();
    };
    bossPose();
    const drawCover=()=>{
      if(beam<=0)return;
      C.save();C.globalAlpha=beam;C.translate(0,f.beam.y);C.scale(1,.07+.93*beam);C.translate(0,-f.beam.y);
      drawPurityBeam(Object.assign({},f.beam,{t:f.beam.t+f.clock}));C.restore();
      if(t>72&&t<100){
        // 同一道炮光覆盖起点和落点，沿束轴收窄，不在背后点亮传送光斑。
        const k=s(72,4)*(1-s(81,19)),r=109*(1-.94*s(80,20));
        C.save();C.globalCompositeOperation='lighter';C.globalAlpha=k;
        C.translate(0,ground-54+(f.beam.y-ground+54)*s(81,19));
        const flare=C.createLinearGradient(0,-r,0,r);
        for(const stop of [0,1])flare.addColorStop(stop,'rgba(145,86,255,0)');
        for(const stop of [.1,.9])flare.addColorStop(stop,'rgba(186,141,255,.48)');
        for(const stop of [.18,.82])flare.addColorStop(stop,'#fff');
        C.fillStyle=flare;C.fillRect(-W,-r,W*3,2*r);C.restore();
      }
    };
    if(behind){
      const ready=1-s(204,31);
      const wind=1-chop,step=s(174,10),recover=s(206,18),settle=s(224,19);
      const ax=f.to+d*(5*wind-40*step-8*follow+30*recover+18*settle);
      const stride=step-recover,lean=.05-.21*wind+.31*stride+.045*ready;
      const front=.15+.24*ready+.36*stride+.21*sin(pi*u(174,9));
      const rear=-.14-.18*ready-.32*stride-.26*wind;
      const ay=ground+35*(1-cos(Math.min(front,-rear)));
      const finish=follow*(1-s(198,27));
      const pose={armA:.32+.48*ready+2.18*wind+.49*stride-.52*finish,armB:-.2+.58*wind-.94*stride,
        legA:front,legB:rear,lean,tojiBladeAngle:-1.14-.48*ready-lean-2.05*wind+.96*finish,noShadow:true};
      C.save();C.fillStyle='rgba(0,0,0,.32)';C.beginPath();C.ellipse(ax,ground,17+9*stride,4,0,0,2*pi);C.fill();C.restore();
      actor(false,ax,ay,1,-d,pose);
      if(age>=-4&&age<21){
        C.save();C.translate(x+d*53,ground-39);C.scale(-d,1);
        const end=-2.14+2.17*chop+.65*follow,start=end-(1.55*chop+.37)*(1-s(186,9));
        C.globalAlpha=1-s(185,10);C.globalCompositeOperation='lighter';
        C.beginPath();C.arc(0,0,68,start,end);
        C.quadraticCurveTo(61*cos(end),61*sin(end),58*cos(end),58*sin(end));
        for(let j=1;j<=20;j++){const r=58+j*.5,a=end+(start-end)*j/20;C.lineTo(r*cos(a),r*sin(a));}
        C.fillStyle='rgba(99,178,255,.32)';C.fill();C.strokeStyle='#e4fbff';C.lineWidth=1.25;
        C.beginPath();C.arc(0,0,68,start,end);C.stroke();
        C.restore();
      }
      if(age>=0&&age<54){
        // 刀口停顿时先迸出一小束，随下劈甩出长短不同的血滴。纯画面，不消耗战斗随机数。
        C.save();C.translate(x+d*5,ground-55);C.scale(-d,1);
        const spray=age<8?age*.4:3.2+age-8;
        for(let i=0;i<39;i++){
          const k=spray-i%5*.67;if(k<0)continue;
          const v=1.5+(i*31%47)*.092,a=-.75+(i*23%41)*.034;
          const vx=cos(a)*v,vy=sin(a)*v-.83,px=k*vx+i%7,py=k*(vy+.079*k)+i%9;
          if(py>54)continue;
          const r=.48+(i%6)*.21,len=r*(1.15+(i%4?2.1:5.1)*(1-s(185,14)));
          C.save();C.translate(px,py);C.rotate(Math.atan2(vy+.158*k,vx));
          C.fillStyle=['#750e23','#b30f22','#e52931','#9d0b17'][i%4];
          C.beginPath();C.ellipse(0,0,len,r,0,0,2*pi);C.fill();C.restore();
        }
        if(age<13){C.globalAlpha=1-age/13;line(-11,-12,23,24,'#810c1d',3);line(-13,-14,26,27,'#fff4e9',1.3);}
        C.restore();
      }
    }
    drawCover();
    C.restore();return;
  }
  if(f.id==='ryomen'){
    const dx=f.to-f.from,dir=Math.sign(dx),y=B.y,cutY=y-B.h/2;
    const run=s(9,8),slide=sin(pi*u(17,16)),turn=s(23,16),dismiss=sin(pi*u(84,37));
    const x=f.from+dx*run+dir*9*slide,face=f.to>A.x?-1:1;
    const cast=s(0,12)-s(22,25);
    actor(false,A.x,A.y,1,f.side,{armA:.3+1.35*cast,armB:-.49,armC:-.95,armD:.9,lean:.23*cast,legA:.24,legB:-.2});
    if(t<39){
      const split=out(16,21),a=f.ang;
      if(t>=10)for(const sign of [-1,1]){
        C.save();C.translate(f.from,cutY);C.rotate(a);C.translate(sign*split*23,sign*split*7);
        C.beginPath();C.rect(-120,sign<0?-140:0,240,140);C.clip();C.rotate(-a);C.globalAlpha=.54*(1-split);
        actor(true,0,y-cutY,1,-f.side,{lean:-.12,noShadow:true});C.restore();
      }
      C.save();C.translate(f.from,cutY);C.rotate(a);C.globalAlpha=1-s(17,21);
      const width=t<16?1:2+13*(1-split),reach=1400*s(0,14);
      line(-reach,0,reach,0,t<16?'#ff4853':'#170817',width*2.3);
      line(-reach,0,reach,0,'#fff9ef',width);C.restore();
      if(t>=16)box(0,0,W,H,'#fff',.44*(1-s(16,4)));
    }
    if(t>=10&&t<25)for(let i=1;i<=3;i++){
      C.save();C.globalAlpha=.23*(1-s(15,10));actor(true,f.from+dx*s(9+i*2,8),y,1,dir,{lean:.64,legA:.75,legB:-.66,noShadow:true});C.restore();
    }
    const lean=sin(pi*u(5,16));
    actor(true,x,y,1,t<10?-f.side:t<24?dir:face,{lean:.55*lean-.15*slide-.1*turn+.025*wave,
      armA:.22-lean+.71*turn+1.14*dismiss-.7*s(117,26),armB:-.29-.85*lean-.28*dismiss,legA:.14+.62*lean,legB:-.14-.49*lean});
    C.restore();return;
  }
  if(f.id==='yuji'){
    const p=eightPose(f),d=f.side,k=p.i,age=p.age,last=p.last;
    const hit=DUEL_FILMS.yuji.hits[k],swing=p.next<5?k+1:k,high=[0,-.14,.35,.65,-.24,.39,.02,-.22][swing];
    const wind=sin(pi*u(120,46)),fall=s(175,8),braced=s(109,15)-s(154,13);
    const power=p.punch,reach=.15+(1.53+high)*power,back=-.24-.81*power-.84*wind;
    const lean=.06+.47*power+.52*p.run-.32*wind+.25*fall*(1-s(183,18)),step=.25+.32*power+.68*p.run*sin(t*.78);
    const rear=swing===1||swing===3||swing===5;
    const punchPose={armA:rear?back:reach,armB:rear?reach:back,legA:step,legB:-step,lean};
    const x=p.bx-d*12,y=p.by-48-14*high;
    if(last&&age<3)box(-100,-100,W+200,H+200,age===0?'#ffffff':'#10030b',.83);
    const dur=last?17:9;
    function electricity(){
      const scale=(last?1.48:.59+.054*k)*(1-.33*age/dur);
      const key=hit+Math.floor(age/3)*3;
      const saved=RNG_S;
      RNG_S=key;
      const bolts=makeBoltSet(0,0);
      RNG_S=saved;
      C.save();C.translate(x,y);C.scale(d*scale,scale);
      drawBlackLightning({x:0,y:0,t:age,dur,bolts,film:true});C.restore();
    }
    if(age>=2&&age<dur)electricity();
    if(p.run>0)for(let j=3;j>0;j--){C.save();C.globalAlpha=.14*p.run;actor(false,p.ax-j*15*d,p.ay,1,d,punchPose);C.restore();}
    if(fall<1){
      C.save();C.translate(p.bx,p.by);C.scale(1+.25*fall,1-.8*fall);C.rotate(d*(.26*p.recoil+.18*fall));
      const fling=sin(pi*u(hit+2,11)),twist=(k%2?1:-1)*fling;
      actor(true,0,0,1,-d,{lean:(k%2?-.42:.49)*p.recoil+.25*braced,
        armA:.29+.39*p.recoil+.12*twist,armB:-.31-.42*p.recoil+.12*twist,
        armC:-1.05-.78*fling+.19*twist-.24*braced,armD:1.12+.72*fling+.23*twist+1.06*braced,
        legA:.19+p.lift*.01,legB:-.18});C.restore();
    }else drawSukunaMud(C,p.bx,GROUND,d,age);
    if(last&&age>=12&&age<35){
      const a=(age-12)/23;C.save();C.globalAlpha=1-a;
      for(let j=0;j<15;j++){C.fillStyle=j%3?'#e4d3bd':'#947566';C.beginPath();C.ellipse(p.bx+cos(j*2.4)*(18+60*a),GROUND-3-(12+j%5*9)*sin(pi*a),2+j%3,2+j%4,0,0,pi*2);C.fill();}C.restore();
    }
    C.save();C.translate(p.ax,p.ay);C.rotate(d*lean*.32);
    actor(false,0,0,1,d,punchPose);C.restore();
    if(wind>0){C.save();C.globalAlpha=wind;halo(p.ax-19*d,p.ay-38,37,'#ec002fa8');for(let j=0;j<3;j++)spark(p.ax-18*d,p.ay-34,p.ax-d*(35+j*13),p.ay-12-j*21,9,j,'#390009',2);C.restore();}
    if(age<dur){
      if(age<2)electricity();
      C.save();C.globalAlpha=1-age/dur;C.strokeStyle='#fc183d';C.lineWidth=last?5:2;
      C.beginPath();C.ellipse(x,y,(last?305:66)*out(hit,dur),(last?113:41)*out(hit,dur),0,0,2*pi);C.stroke();C.restore();
    }
    if(last&&age>=4&&age<35){
      // 以命中时的躯干为起点。贴墙时把水平冲量转向上方，不让人一出场就被裁掉。
      const start=eightPose(Object.assign({},f,{t:170})).bx;
      const room=d>0?W-start:start,side=clamp((room-40)/148,0,1);
      const ms=RIG.CHARS.megumi.gameScale||RIG_SCALE;
      function fly(a){
        const speedup=Math.max(0,a-11);
        return {x:start+d*(a*(1.1+5.2*side)+.53*side*speedup*speedup),y:GROUND-45-a*(7.2+1.8*(1-side))-.48*speedup*speedup};
      }
      const a=age-4,pt=fly(a),spin=.12+.055*a+.002*a*a;
      const lean=sin(a*.23),pose=Object.assign(RIG.blank(),{noShadow:true,lean:-.18,armA:1.19+.35*lean,armB:-1.03-.28*lean,legA:.39+.19*lean,legB:-.24-.22*lean});
      if(a<12)halo(pt.x,pt.y,54,'#c1edff99');
      if(a>4){
        C.save();C.globalAlpha=.5;
        for(let j=-1;j<=1;j++){
          const tail=fly(a-3.4-j*.6),off=j*16;
          line(tail.x+off,tail.y,pt.x+off,pt.y,'#cbecff',1.2);
        }C.restore();
      }
      C.save();C.translate(pt.x,pt.y);C.rotate(d*spin);C.translate(0,35);C.scale(-d*ms,ms);
      pose.splitSpirit=true;RIG.draw(C,'megumi',null,pose);C.restore();
    }
    if(last&&age<49){for(let j=0;j<29;j++){const a=age/49,r=a*(35+j*8);box(x-d*r,GROUND-4-(21+j%9*10)*sin(pi*a),3+j%6,3+j%4,j%3?'#30232a':'#fa3941',1-a);}}
    C.restore();return;
  }
  if(f.id==='miwa'){
    const d=f.side,run=s(310,6),sheath=s(325,26),split=out(351,3);
    const x=A.x+(f.to-A.x)*run,y=A.y+(GROUND-A.y)*s(38,42);
    const tremble=sin(t*.97)*(1-s(168,45)),blade=TODO_EDITOR_RIG.miwaSwordPose(.39-.31*s(67,98)+.34*s(265,44)+.25*run+.33*sheath);
    blade.armA+=.026*tremble;blade.lean+=.015*wave;blade.miwaDrawn=t<351;
    const foe={armA:1.44-1.28*s(54,76),armC:.55-.29*s(64,65),lean:.07-.1*s(80,52)+.01*wave};
    const cutY=B.y-40,col=miwaFestival(A)?'#ffc4fa':ice;
    // 刀入鞘时断面瞬间错开，短暂停住，再向来刀一侧倾倒。两层都保留到结算。
    const fall=u(359,25),drop=fall*fall,rock=sin(pi*u(384,10));
    if(!split)actor(true,B.x,B.y,1,-d,foe);
    else{
      const tx=B.x-d*(12*split+31*drop+4*out(384,10)),ty=cutY+22*drop-3*rock;
      C.save();C.translate(B.x-d*67,GROUND);C.scale(1,.12);halo(0,0,48*drop,'#100819');C.restore();
      for(const upper of [false,true]){
        C.save();C.translate(upper?tx:B.x,upper?ty:cutY);
        if(upper)C.rotate(-d*(pi*.5*drop+.1*rock));
        // 刀口只裁腰腹，四臂随上身落下，避免指尖悬在裤腰两侧。
        C.beginPath();C.moveTo(-110,upper?-145:100);C.lineTo(110,upper?-145:100);
        C.lineTo(110,12);C.lineTo(17,12);C.lineTo(14,0);C.lineTo(-14,0);C.lineTo(-17,12);C.lineTo(-110,12);C.closePath();C.clip();
        actor(true,0,40,1,-d,foe);
        const edge=upper?-1:1;line(-12,edge,12,edge,t<359?col:'#75162a',2);
        C.restore();
      }
      for(let i=0;i<19;i++){
        const p=u(354+i%5,27);if(!p||p>=1)continue;
        const px=B.x-d*(18+34*sin(i*17))*p,py=cutY-16*cos(i*31)*p+43*p*p;
        if(py<GROUND)line(px,py,px-d*3*(1-p),py+2*p,'#9d2336',.8+i%3*.4);
      }
      if(t>=384)for(let i=0;i<18;i++){
        const p=u(384,12+i%10);box(B.x-d*67+sin(i*19)*(9+49*p),GROUND-4*p*(1-p)*(5+i%9),2,1.4,'#cfbdb2',.8*(1-p));
      }
    }
    if(t>=310&&t<331){
      const q=1-s(316,15),col=miwaFestival(A)?'#ffc4fa':ice;
      C.save();C.globalAlpha=q;
      line(A.x,GROUND-40,x,GROUND-40,col,4*q);line(A.x,GROUND-40,x,GROUND-40,'white',1);
      for(let j=1;j<=3;j++){C.globalAlpha=.17*q;actor(false,A.x+(x-A.x)*(1-j*.21),GROUND,1,d,blade);}C.restore();
      if(t>=314)glint(B.x,cutY,87*(1-u(314,17)),col);
    }
    actor(false,x,y,1,d,blade);
    if(t>=351&&t<362)glint(B.x,cutY,97*(1-s(351,11)),col);
    C.restore();return;
  }else if(f.id==='gojo'){
    const d=f.side,x=f.bx,y=GROUND,lower=s(39,72),look=clamp((f.t-232)/16,0,1),guard=s(184,62);
    const beat=f.clock-222,phase=(a,n)=>{const k=clamp((beat-a)/n,0,1);return k*k*(3-2*k)};
    const merge=phase(272,43),burst=phase(396,13),open=phase(110,53),raise=phase(54,49);
    const lift=phase(-28,37),pressure=clamp((f.t-167)/62,0,1)*(1-s(166,65));
    box(0,0,W,H,'#100921',.42*pressure+.4*s(178,112));
    if(pressure>0){
      C.save();C.globalCompositeOperation='screen';
      for(const side of [-1,1]){
        const col=side<0?'#258cff':'#ff3c27',age=clamp((f.t-(side<0?178:205))/29,0,1);
        C.globalAlpha=.83*pressure*age;C.save();C.translate(x+side*(105-77*age),y-1);C.scale(1,.15);halo(0,0,115,col);C.restore();
        C.globalAlpha*=.4;halo(x+side*57,y-124,127,col);
      }
      C.restore();
      for(let i=0;i<24;i++){
        const a=i*27.1,h=pressure*(10+i%6*9)*(1+.12*sin(f.t*.1+i));
        box(x+sin(a)*(39+i%8*8),y-h,1+i%4,2+i%3,i%2?'#7b8499':'#342e42',pressure);
      }
    }
    if(t<329){
      C.save();C.globalAlpha=1-s(322,7);
      actor(true,x,y,1,-d,{armA:1.58-1.78*lower+.74*guard,armB:.16-.69*guard,
        armC:-.53-.32*look-1.08*guard,armD:.36+.22*look+1.43*guard,
        lean:.12*(1-lower)+.013*wave*(1-look)-.23*look+.1*guard,legA:.14+.08*guard,legB:-.14});C.restore();
    }
    // 台词期间镜头保持不动，画外蓄力用演出总帧计时。
    if(f.t>=178&&t<286){
      C.save();C.globalCompositeOperation='screen';
      for(const side of [-1,1]){
        const age=f.t-(side<0?178:205);
        C.globalAlpha=clamp(age/22,0,1)*(.28+side*.12*sin(f.t*.118))*(1-s(212,74));
        halo(x+side*35,y-88,86,side<0?'#258cff':'#ff3c27');
      }
      C.restore();
    }
    const crown=y-309;
    if(t>=138){
      const cy=y-224-1.2*sin(f.clock*.054);
      if(beat>34){
        C.save();C.globalAlpha=phase(34,60)*.65*(1-phase(120,57));C.globalCompositeOperation='screen';
        halo(x,cy-31,39,'#a2deff');C.restore();
      }
      // 两句分别聚焦苍和赫，环绕前将两球收成光点。
      function point(side,k){
        const p=clamp((k-126)/189,0,1),a=10*pi*(.7*p+.3*p*p),rise=p*p*(3-2*p);
        const shrink=phase(272+beat-k,43),depth=side*sin(a)*(1-shrink);
        const dx=side*cos(a)*(70+7*sin(a*.45))*(1-shrink);
        const dy=cy+6-9*lift;
        return {x:x+dx,y:dy+(crown-dy)*rise+depth*11,depth};
      }
      function orbs(front){
        if(beat>=316)return;
        for(const side of [-1,1]){
          const blue=side<0,p=point(side,beat),color=blue?'#199fff':'#ff3227';
          C.save();C.lineCap='round';C.globalCompositeOperation='screen';
          let prev=p;
          for(let i=1;i<=30;i++){
            const q=point(side,beat-i*.106),v=1-i/31;
            if((q.depth>=0)===front){
              C.globalAlpha=.54*lift*v*v*(1-merge);line(prev.x,prev.y,q.x,q.y,color,.6+v*4);
            }prev=q;
          }
          C.restore();if((p.depth>=0)!==front)continue;
          const accent=blue?phase(-4,23)-phase(43,22):phase(54,22)-phase(101,24);
          const age=f.clock-(blue?123:145),scale=(1-.62*lift+.52*accent-.26*phase(101,24))*(1+.28*p.depth);
          C.save();C.translate(p.x,p.y);C.scale(scale,scale);C.globalAlpha=(1-phase(310,6))*(front?1:.79);
          const orb={type:blue?'blue':'redOrb',x:0,y:0,r:blue?16:22,vx:-6,t:age,life:240};
          drawGojoSkillOrb(orb,age);
          // 与实战同样叠加皮肤材质；演出没有牵引判定和到期爆炸预警。
          if(catEffectsOn('A'))GojoCatVFX.paint(C,'orb',{...orb,life:Infinity});
          C.restore();
        }
      }
      const spread=.92*open;
      const pose={noShadow:true,armA:.14+spread,armB:-.14-spread,legA:.13,legB:-.12,lean:.24*(1-raise),headTilt:.38-.55*raise};
      orbs(false);
      actor(false,x,cy+40,1,d,pose);
      orbs(true);
      if(beat>=308){
        const power=phase(308,9),spike=phase(372,6),r=24+18*sin(beat*.13)+67*spike;
        C.save();C.globalAlpha=power;C.globalCompositeOperation='screen';
        halo(x,crown,48+48*spike,'#9900ff');halo(x,crown,12+10*spike,'#ff76ff');
        C.translate(x,crown);C.scale(1,.09);halo(0,0,104+88*spike,'#e834ff');C.restore();
        C.save();C.translate(x,crown);C.globalAlpha=power;C.fillStyle='#fff';C.beginPath();
        for(let i=0;i<8;i++){const a=pi*i/4,l=i%2?2.7:i%4?10+spike*9:22+r*.45;C.lineTo(l*cos(a),l*sin(a));}C.closePath();C.fill();C.restore();
      }
      if(burst>0){
        const radius=8+430*burst;
        C.save();C.translate(x,crown);halo(0,0,radius*1.5,'#c534ff');
        C.fillStyle='#fff';C.beginPath();C.arc(0,0,radius,0,pi*2);C.fill();C.restore();
        // 从当前皮肤提取轮廓，逆光时只留下紫黑剪影。
        if(beat>=399){
          const mask=drawDuelFilm.silhouette||(drawDuelFilm.silhouette=document.createElement('canvas'));
          if(mask.width!==640){mask.width=640;mask.height=640;}
          const m=mask.getContext('2d');m.save();m.clearRect(0,0,640,640);m.translate(320,320);m.scale(4,4);
          actor(false,0,40,1,d,pose,m);m.globalCompositeOperation='source-in';m.fillStyle='#29053c';m.fillRect(-80,-80,160,160);m.restore();
          C.save();C.globalAlpha=phase(399,3)*(1-phase(410,12));C.shadowColor='#bc17ff';C.shadowBlur=28;C.drawImage(mask,x-80,cy-80,160,160);C.restore();
        }
      }
    }
    C.restore();return;
  }else if(f.id==='kashimo'){
    const x=A.x,y=A.y,spread=s(28,65),close=s(148,33),burstT=out(184,39),rest=s(205,48);
    const power=s(8,32)*(1-s(183,30)),v='#b964ff';
    const z=Kamutoke.active(B);
    if(z){
      const pose=Object.assign({},z,{t:z.t+Math.floor(t*.44),flash:Math.max(0,z.flash-t*.44),bolts:[]});
      Kamutoke.mantle(pose);actor(true,B.x,B.y,1,B.facing,Kamutoke.pose(pose,settings.bossModel==='classic'));
    }
    if(power>0){
      C.save();C.globalAlpha=power;halo(x,y-44,92+25*close,'#22cdff99');
      for(const d of [-1,1]){
        const hand=x+d*(15+19*spread-18*close),h=y-31-24*spread+14*close;
        const far=x+d*(144+36*sin(t*.083+d)-112*close);
        spark(far,y-240+135*close,hand,h,28-16*close,3+d,v,3);
        spark(x+d*(89+11*wave),y-2,hand,h,14,d+9,'#56edff',2);
        halo(hand,h,18+12*close,'#83ffff');
      }
      C.restore();
    }
    const arm=.15+(1-rest)*(1.62*spread-1.01*close+1.13*burstT);
    drawAmberFlames(x,y,frame+t);
    actor(false,x,y,1,A.facing,{armA:arm,armB:-arm,lean:(.15*(1-spread)-.11*spread+.27*close-.26*burstT)*(1-rest)+.017*wave,legA:.18,legB:-.2});
    if(t>=184&&t<224){
      C.save();C.globalAlpha=1-burstT;halo(x,y-43,162,'#acffff');
      C.strokeStyle=ice;C.lineWidth=4;C.beginPath();C.ellipse(x,y-44,390*burstT,132*burstT,0,0,pi*2);C.stroke();
      for(let i=0;i<8;i++){const a=i*pi/8;spark(x,y-44,x+cos(a)*360*burstT,y-44-sin(a)*279*burstT,26,i,ice,2);}
      C.restore();
    }
    C.restore();return;
  }else{
    const pull=s(78,53),breakT=out(131,30),death=f.tier>=50,ready=s(151,34)-s(226,42);
    const blade=death?s(179,16)*(1-s(246,25)):0,bang=s(0,14)-s(14,7);
    const resist=sin(pi*u(61,34)),grip=1-s(83,43);
    actor(false,A.x,A.y,1,1,{armA:.28+2*bang+.97*ready,armB:-.14-.19*ready,lean:.013*wave+.13*sin(pi*u(14,16)),hideGavel:blade>0,filmBlade:blade});
    actor(true,B.x,B.y,1,-1,{armA:.19+1.22*grip+.24*resist,armB:-.25,armC:.26+.37*resist,lean:.02*wave-.09*resist+.09*sin(pi*pull)});
    const X=(B.x-40)*(1-pull)+W/2*pull,Y=B.y-65-49*pull-17*sin(pi*pull)-6*resist;
    if(t<132){
      C.save();C.translate(X,Y);C.rotate(-1.85+pull*.65+.08*resist);Kamutoke.pose({p:0,t},false).fistFx(0,0);C.restore();
      for(const side of [-1,1]){
        const reach=out(side===1?24:33,side===1?37:34),dx=W/2+side*48-X,dy=GROUND-161-Y;
        C.save();C.translate(X,Y);C.rotate(Math.atan2(dy,dx));
        const length=Math.hypot(dx,dy);
        for(let j=0;j<length*reach;j+=10){
          C.beginPath();C.ellipse(length-j,5*sin(j*.05+t*.22)*(1-pull),6.7,j%20?1.6:3.8,0,0,2*pi);
          C.lineWidth=2.7;C.strokeStyle='#472418';C.stroke();C.lineWidth=1.4;C.strokeStyle=gold;C.stroke();
        }C.restore();
      }
      if(t>=61&&t<85)glint(X,Y,41*(1-s(61,24)),gold);
    }else if(t<164){
      glint(X,Y,120*(1-breakT),gold);
      for(let j=0;j<29;j++){const r=breakT*(14+j*2.8);box(X+r*cos(j*41),Y+r*sin(j*41)+breakT*breakT*39,2+j%3,3,gold,1-s(139,22));}
    }
    if(death&&t>=179&&t<202)halo(A.x+30,A.y-52,67*sin(pi*u(179,23)),'#ffdc9199');
  }
  C.restore();
}

function drawSukunaMud(c,x,y,d,age){
  const a=Math.max(0,age-13),bounce=Math.sin(Math.PI*Math.min(1,a/13));
  const squash=.55*Math.exp(-a/8)*Math.cos(a*.49),ink='#351e23';
  c.save();c.translate(x,y);c.scale(d,1);
  function oval(x,y,w,h,color){c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fillStyle=color;c.fill();}
  function fill(path,color){c.fillStyle=color;c.fill(GameRender.path(path));}
  oval(0,0,33,4,'#190e1799');
  c.translate(0,-bounce*7);c.scale(.63*(1+.56*squash),.63*(1-squash));
  const body=GameRender.path('M-39 -20 Q-44 -35 -27 -41 Q-20 -68 0 -67 Q21 -67 28 -41 Q42 -38 39 -23 Q58 -14 45 -9 Q49 1 29 -2 Q8 4 -11 1 Q-54 5 -46 -9 Q-56 -16 -39 -20Z');
  c.fillStyle='#c4ad9a';c.fill(body);c.strokeStyle=ink;c.lineWidth=2.4;c.stroke(body);
  fill('M-46 -13 Q-45 -17 -35 -20 Q-42 -32 -25 -40 Q-18 -66 0 -65 Q20 -64 24 -41 L20 -34 Q37 -39 37 -24 L30 -21 Q46 -23 47 -13 Q33 -17 22 -10 L29 -5 Q9 -8 2 -2 Q-18 -3 -24 -9 L-41 -5 Q-39 -12 -31 -16Z','#eddfc9');
  fill('M-28 -39Q-17 -57 -9 -59L-17 -45Z M-34 -30L-27 -36L-23 -34Z','#fff3de');
  oval(0,-47,21,16,ink);oval(0,-47,18.8,14,'#cbb9b2');oval(0,-49,18,12,'#fff5e7');
  const eye=-3+Math.max(0,1-a/16)*3;
  oval(eye,-48,7.9,7.9,ink);oval(eye,-48,6.2,6.2,'#df4a30');oval(eye,-48,2.8,3.2,'#521c1e');oval(eye-2.5,-51,1.6,1.6,'#fff');
  fill('M-25 -29 Q-2 -23 24 -29 Q17 -25 11 -12 Q0 4 -13 -12 Z M-4 -30L3 -30L0 -27Z',ink);
  fill('M-17 -26 Q0 -23 16 -26L13 -21 Q0 -18 -14 -21Z M-9 -12Q0 -9 9 -12Q0 -1 -9 -12','#fff7ea');
  fill('M-12 -16 Q-9 -20 0 -17 Q8 -20 11 -16 Q0 -10 -12 -16','#d2766c');
  fill('M-8 -26L-6 -20L-6 -25 M0 -26L1 -20L2 -25 M8 -26L7 -20L10 -26 M-38 -33Q-32 -43 -23 -37L-29 -37L-31 -28L-33 -36Z M24 -36Q35 -40 37 -30L32 -34L27 -26L29 -35Z M-33 -15Q-24 -28 -17 -9Q-24 -22 -33 -15 M18 -10Q25 -23 35 -22Q26 -19 18 -10','#432a27');
  for(const j of [-1,1]){oval(j*38,-12,3.9,2.2,'#533225');oval(j*31,-8,3,1.9,'#533225');}
  c.restore();
}

function drawPurpleVerse(k,bx){
  const v=purpleVerses.find(a=>k>=a[0]&&k<a[1]);if(!v)return;
  const text=v[2];
  ctx.save();ctx.textAlign='center';ctx.globalAlpha=clamp(Math.min(k-v[0],v[1]-k)/6,0,1);
  ctx.font='bold '+(text==='茈'?35:27)+'px "Microsoft YaHei"';ctx.strokeStyle='#090612';ctx.lineWidth=5;
  ctx.fillStyle=v[3];ctx.shadowColor=v[3];ctx.shadowBlur=9;
  const x=bx>=W/2?W*.20:W*.80;
  ctx.strokeText(text,x,H-45);ctx.fillText(text,x,H-45);ctx.restore();
}
