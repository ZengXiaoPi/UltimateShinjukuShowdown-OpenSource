// 五条悟难度演出。只读战斗状态；所有分支、碎片和弧光由帧号采样。
const AbyssArt=(()=>{
  'use strict';
  const tau=Math.PI*2,cos=Math.cos,sin=Math.sin;
  const sat=n=>Math.max(0,Math.min(1,n));
  function noise(n){const x=sin(n*41.77+11)*4531.79;return x-Math.floor(x);}
  function path(points,col,w){
    ctx.beginPath();ctx.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1]);
    if(w){ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke();}
    else{ctx.closePath();ctx.fillStyle=col;ctx.fill();}
  }
  function line(x,y,u,v,col,w=1){path([x,y,u,v],col,w);}
  function box(x,y,w,h,col){ctx.fillStyle=col;ctx.fillRect(x,y,w,h);}
  function ring(x,y,w,h,col,weight=0,r=0){
    ctx.beginPath();ctx.ellipse(x,y,w,h,r,0,tau);
    if(weight){ctx.lineWidth=weight;ctx.strokeStyle=col;ctx.stroke();}else{ctx.fillStyle=col;ctx.fill();}
  }
  function aura(x,y,r,col){const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');box(x-r,y-r,r*2,r*2,g);}
  function ray(arr,col,core,w){path(arr,col+'38',w*4);path(arr,col,w*1.65);path(arr,core,w);}
  function star(x,y,r,col){path([x-r,y,x-2,y-2,x,y-r*.6,x+2,y-2,x+r,y,x+2,y+2,x,y+r*.6,x-2,y+2],col);}
  function debris(x,y,p,n,r,col){
    for(let i=0;i<n;i++){
      const q=sat(p*1.4-noise(i)*.35),u=x+(noise(i+57)-.5)*2*r*q,v=y-(22+noise(i+3)*r*.44)*4*q*(1-q),a=(1-q)*(3+noise(i)*7);
      path([u-a,v,u+a*.4,v-a*1.6,u+a,v+a*.5],i%3?col:'#230f20');
    }
  }
  function rabbit(c){
    const y=GROUND,t=c.age,dx=c.x-c.sx;
    // 下潜后黑影贴地前行，破影前在落点铺开。
    if(t<23){
      const head=sat((t-7)/9),tail=sat((t-10)/10);
      const x=c.sx+dx*head,z=c.sx+dx*tail,m=(x+z)/2;
      path([z,y,m,y-10,x,y-4,m,y+3],'#100d21');
      line(m,y-6,x,y-4,'#776899',1.5);
    }
    for(let side=0;side<2;side++){
      const age=t-side*15,origin=side?c.x:c.sx;
      if(age<0||age>=26)continue;
      const spread=sat((age+2)/6)*sat((25-age)/13);
      ring(origin,y,69*spread,8*spread,'#110e20');
      for(let i=0;i<10;i++){
        const d=i%2?1:-1,x=origin+d*(9+noise(i)*63)*spread;
        const h=(12+noise(i+5)*29)*spread;
        path([x-13*spread,y,x+d*h*.52,y-h,x+10*spread,y],'#110e20');
      }
      for(let i=0;i<14;i++){
        const j=i+side*24,dir=i%2?1:-1;
        const q=(age-(i%4)*1.6)/(15+noise(j+8)*6);
        if(q<0||q>=1)continue;
        const hop=4*q*(1-q),k=(.55+.42*noise(j+4))*sat((1-q)*6);
        const x=origin+dir*(6+noise(j+9)*34+q*(46+noise(j+7)*113));
        const h=hop*(23+noise(j+31)*75);
        ctx.save();ctx.translate(x,y-8*k-h);ctx.scale(dir*k,k);ctx.rotate((q-.5)*.93);
        const col=i<5?'#ccc4e0':'#fffaff';
        ring(-14,-2,4,4,col);ring(0,0,14,8,col);
        ring(-7,1,8,7,'#b8afd1');ring(-6-8*hop,6,8,3,col,0,-.16);ring(8+6*hop,6,7,2.6,col);
        for(let ear=0;ear<2;ear++){
          const rot=-.32-ear*.45-hop*.55,ex=10+10*sin(rot),ey=-7-10*cos(rot);
          ring(ex,ey,3.4,12,col,0,rot);ring(ex,ey,1.4,8,'#ef9fae',0,rot);
        }
        ring(12,-6,8,7,col);ring(15,-7,1.8,1.8,'#aa1738');ctx.restore();
      }
    }
  }
  function water(c,p,live){
    ctx.translate(c.sx,c.sy);ctx.rotate(Math.atan2(c.y-c.sy,c.x-c.sx));
    if(!live){
      const fixed=c.t>=c.lockAt;
      ctx.setLineDash(fixed?[]:[8,6]);
      line(0,0,1160,0,fixed?'#a7faff':'#54cfffba',fixed?1.6:1);
      ctx.setLineDash([]);
      const r=4+5*sin(p*2.55);
      for(let i=0;i<6;i++){
        const a=i*tau/6+p*2,d=r+22*((i*.37+1-p)%1);
        box(24+d*cos(a),d*sin(a),3,3,'#91e6ff');
      }
      ring(25,0,r,r,'#2985be');ring(25,0,r,r,'#99edff',2);
      if(fixed)star(25,0,4+9*sat(1-(c.t-c.lockAt)/7),'#ffffff');
      return;
    }
    // 两层平涂和少量断开的浪尖，沿同一条判定轴推进。
    const w=sat((.88-p)*1.6),drift=c.age*16;
    if(w>0){
      const stream=[12,0];
      for(let x=32;x<1190;x+=24)stream.push(x,1.5*sin((x-drift)*.067));
      path(stream,'#226ba4',10*w);path(stream,'#61cff1',6*w);
      for(let i=0;i<12;i++){
        const x=24+(i*98+drift)%1176,d=i%2?1:-1;
        path([x,0,x+16,d*8*w,x+13,d*4*w,x+52,0],'#c4f6ff');
      }
    }
    for(let i=0;i<26;i++){
      const x=22+(noise(i)*1120+drift)%1120,y=(i%2?1:-1)*(6+noise(i+8)*(8+p*15));
      box(x,y,3+i%5,2,i%3?'#61cff1':'#c4f6ff');
    }
  }
  function thunder(c,p,live){
    const x=c.x,y=GROUND;
    const purple=c.purple;
    box(x-36,0,72,y,purple?'#b350ff30':'#ffd6491c');
    for(const d of [-1,1])line(x+d*36,0,x+d*36,y,purple?'#cf83ffdd':'#ffc440ab');
    ring(x,y,36,8,purple?'#f2d6ff':'#fff2a0',2);ring(x,y,live?40+p*135:36+(1-p)*66,live?9+p*26:12,purple?'#ba56ff':'#ffbe39',3);
    aura(x,live?y-35:100,live?155:90,purple?'#a12affcc':'#ffb300aa');
    const seed=Math.floor(frame/2)+c.n*71,end=live?y:50+240*p;
    let u=x+24,v=-8;const arr=[u,v];
    for(let i=1;i<=21;i++){
      const t=i/21;u=x+(noise(seed+i)-.5)*79*(1-t*t);v=t*end;arr.push(u,v);
      if(i%3===1){const d=i%2?1:-1;ray([u,v,u+d*30,v+14,u+d*23,v+30,u+d*80,v+61],purple?'#912bff':'#ff9900',purple?'#efcaff':'#fff3a0',live?1.7:.7);}
    }
    ray(arr,purple?'#b043ff':'#ffad13',purple?'#fcf0ff':'#fffbe7',live?7*(1-p)+1:1.6);
    if(live){
      star(x,y-12,117*(1-p),purple?'#f5dfff':'#fff7ba');debris(x,y,p,26,155,purple?'#cd77ff':'#ffc23d');
      for(let d of [-1,1])ray([x,y,x+36*d,y-18,x+54*d,y-6,x+134*d,y-34],purple?'#9b38ff':'#ff9d0d',purple?'#f4e0ff':'#fffaca',2);
    }
  }
  function lattice(c,p,live){
    box(0,0,W,H,live?'#28011080':'#08021055');
    const r=c.radius,hot=p>.74;
    function blade(x,y,u,v){
      if(live){ray([x,y,u,v],'#ff2741','#fff7df',1+6*(1-p));return;}
      const core=14; // 细线贴主色带，外层淡色仍覆盖实际判定。
      box(x-(x===u?r:0),y-(y===v?r:0),u-x||2*r,v-y||2*r,hot?'#ff334422':'#ff334414');
      box(x-(x===u?core:0),y-(y===v?core:0),u-x||2*core,v-y||2*core,hot?'#f72a4238':'#ff243324');
      for(const d of [-core,core])line(x+(x===u?d:0),y+(y===v?d:0),u+(x===u?d:0),v+(y===v?d:0),hot?'#ff817ca0':'#ff817c78',.8);
      line(x,y,u,v,'#ff304b',2);line(x,y,x+(u-x)*p,y+(v-y)*p,'#fff1c9',2.5);
    }
    for(const x of c.cols)blade(x,0,x,H);
    for(const y of c.rows)blade(0,y,W,y);
    for(const x of c.cols)for(const y of c.rows)star(x,y,live?1.7*r*(1-p):r*(.38+.26*p),'#fff9e3');
    if(live)for(let i=0;i<38;i++){
      const x=c.cols[i%c.cols.length]+(noise(i)-.5)*p*130,y=H*noise(i+3)-p*32;
      path([x,y,x+16,y-12,x+4,y+16],'#ffccd555');
    }
  }
  function ground(c,p,live){
    const y=GROUND,reach=live?W:W*sat(.03+p*1.6),heat=live?1-p:sat((p-.65)/.35);
    const shade=ctx.createLinearGradient(0,y,0,H);
    shade.addColorStop(0,'#240315ed');shade.addColorStop(1,'#56041722');
    box(0,y,W,H-y,shade);line(0,y,W,y,'#f74157',2);
    ctx.save();ctx.beginPath();ctx.rect(c.sx-reach,y,2*reach,H-y);ctx.clip();
    // 错位断层相连，短裂纹从主断面分叉。
    const root=i=>i*54+noise(i+70)*28;
    const joint=i=>[root(i)+noise(i+18)*40-20,y+12+noise(i+12)*26];
    for(let i=-1;i<19;i++){
      const x=root(i),[u,v]=joint(i),[X,Y]=joint(i+1),d=noise(i+7)>.5?1:-1;
      const fissure=[x,y,x+8*d,y+7,u,v,u+16*d,v+13,u+9*d,v+17,u+32*d,y+75];
      path(fissure,'#0b0815',6);path(fissure,live?'#ffedb3':'#ff4355',1.4+heat);
      path([u,v,u+11,v-5,(u+X)/2,Y+noise(i)*13,X,Y],'#ff544b',1.2);
      path([u,v,u-16*d,v+6,u-28*d,v+27],'#bd324d',1);
    }
    ctx.restore();
    ray([Math.max(0,c.sx-reach),y,Math.min(W,c.sx+reach),y],'#fb133c','#fff1dc',1+heat*3);
    for(let i=0;i<18;i++){
      const x=root(i);if(Math.abs(x-c.sx)>reach+10)continue;
      if(!live){star(x,y,3+heat*8,'#ffe3b5');continue;}
      const rise=sat((p+.04)*7)*sat((1-p)*1.6),d=noise(i+43)>.5?1:-1;
      ctx.save();ctx.translate(x,y);ctx.scale(d,rise);
      for(let j=1;j>=0;j--){
        const h=(j?19:39)+noise(i+22*j)*(j?22:47),w=j?10:18,t=j?-26:8+noise(i+32)*24;
        path([-w,3,-w+3,-h*.32,t,-h,w+3,-h*.22,w,4],'#160f21');
        path([-w,3,-w+3,-h*.32,t,-h,1,-h*.28,4,2],'#842739');
        path([t,-h,1,-h*.28,4,2,10,-h*.32],'#ed4540');
        path([-w,2,-w+3,-h*.32,t,-h],'#ffca92',1.7);
        path([t,-h,w+3,-h*.22,w,3],'#f44b42',1.5);
      }
      ctx.restore();debris(x,y,p,6,62,'#ff6743');
    }
  }
  function grid(c,p,live){
    ctx.translate(live?c.head:c.sx,GROUND);ctx.scale(c.dir,1);
    const t=live?c.age:c.t,launch=live?sat(t/5):0,flash=live?1-launch:sat((p-.8)*5);
    const cell=180/8,fade=live?sat((c.life-t)/9):1;
    // 两列八行正方格，前摇只改变刀线长度，不拉伸格子。
    if(live){
      for(let i=0;i<=8;i++){
        const h=i*cell,x=cell,len=(55+noise(i+12)*74)*launch;
        const trail=ctx.createLinearGradient(x-len-1,0,x,0);
        trail.addColorStop(0,'#ab062100');trail.addColorStop(.7,'#ed143655');trail.addColorStop(1,'#ff977aaf');
        path([x-len,-h+3,x,-h-2,x,-h+2],trail);
      }
    }
    for(let j=-1;j<=1;j++){
      const k=live?1:sat((p-.09*Math.abs(j))/.5),x=j*cell;
      if(k)ray([x,-90-90*k,x,-90+90*k],'#ed1639','#fff0d8',.88+.24*j+flash*.5);
    }
    for(let i=0;i<=8;i++){
      const k=live?1:sat((p-.16-.076*Math.abs(i-4))/.28);
      if(!k)continue;
      const y=-i*cell,x=cell*(2*k-1);
      ray([-cell,y,x,y],'#ef203c','#ffecd7',1+flash*.6);
      if(k>.5)star(0,y,2.8+flash*2,'#fffbe8');
      if(k<1)star(x,y,4,'#ffb2a0');
    }
    if(live||p>.72){
      ctx.save();ctx.globalAlpha*=live?1:sat((p-.72)/.24);
      for(let i=0;i<=8;i++){
        const h=i*cell,x=cell,tip=3+noise(31+i)*4+flash*4;
        path([x-10,-h,x,-h-2,x+tip,-h,x,-h+2],'#fff9df');
      }
      if(live){
        for(let i=0;i<17;i++){
          const q=(noise(i)+t*.055)%1,h=180*noise(i+40),x=cell-q*87*launch;
          const y=-h+(noise(i+33)-.5)*q*29;
          line(x,y,x-3-10*(1-q),y+2,i%3?'#ff5166ac':'#ffe2bc',1.2);
        }
        for(let i=0;i<7;i++){
          const q=(noise(i+4)+t*.085)%1,x=3-q*77*launch,y=-Math.sin(q*Math.PI)*(5+noise(i+1)*14);
          path([x,y,x-7,y+4,x-3,y-2],i%2?'#ff5c45':'#ffbd7f');
        }
        aura(2,0,21*fade,'#ff3b3477');
      }
      ctx.restore();
    }
  }
  function blackCharge(s,width,length){
    const t=26-s.telegraph,p=sat(t/26),snap=sat((t-20)/5),beat=Math.floor(t/3);
    ctx.save();
    // 局部负 X 沿手臂指向肩膀。螺旋绕到背面时只露出轮廓以外的一小截。
    const half=width*.5,reach=length*(.8-.19*snap),radius=half+1.9+.6*sin(t*.8);
    aura(-3,0,half+8,'#ed102b88');
    ctx.lineJoin='bevel';
    const pts=[];
    for(let i=0;i<=48;i++){
      const q=i/48,a=q*tau*2.15-t*.31;
      const x=-reach+(reach+1.5)*q+1.35*cos(a)+(noise(beat*73+i)-.5)*1.8;
      const y=radius*sin(a)+(noise(beat*31+i)-.5)*1.2;
      if(cos(a)<0&&Math.abs(y)<half+.45){pts.push(null);continue;}
      pts.push([x,y]);
    }
    for(const [col,w] of [['#fd143942',4.3],['#ff2344',2.6],['#150819',1.35]]){
      ctx.beginPath();let pen=false;
      for(const pt of pts){if(!pt){pen=false;continue;}if(pen)ctx.lineTo(...pt);else ctx.moveTo(...pt);pen=true;}
      ctx.lineWidth=w;ctx.strokeStyle=col;ctx.stroke();
    }
    const side=beat%2?1:-1;
    path([-6,side*half,-3,side*(half+2),-2,side*(half-.6),2,side*half,3,side*1.5],'#ff3653',1+p*.5);
    if(snap>0)star(2,1,2+3*snap,'#ffb49d');
    ctx.restore();
  }
  function effect(c,live){
    const p=live?c.age/c.life:c.t/c.end;
    if(live)ctx.globalAlpha*=sat((c.life-c.age)/9);
    ({rabbit,water,thunder,lattice,ground,grid})[c.id](c,p,live);
  }
  function marker(unsafe){
    const u=gojo.x,v=gojo.y-gojo.h/2;
    ring(u,v,7,7,'#120715');ring(u,v,4.5,4.5,unsafe?'#ff6c58':'#74ffe3');
  }
  return {effect,marker,blackCharge};
})();
