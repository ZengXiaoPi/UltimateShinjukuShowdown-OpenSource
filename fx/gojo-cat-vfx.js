// 第七版 · 由不传B站/sync-cat-vfx.cjs提取纯绘制部分。只读战斗帧，不使用战斗随机数。
window.GojoCatVFX=(function(){
let c;
const baseOnly=false,tau=2*Math.PI,{sin,cos,PI}=Math,ice='#e9faff',clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const unit=v=>clamp(v,0,1),out=v=>1-(1-unit(v))**3,frac=x=>x-Math.floor(x),rand=i=>frac(sin(i*322.7+6.3)*2554);
function local(x,y,a,s,fn){c.save();c.translate(x,y);c.rotate(a);c.scale(s,s);fn();c.restore()}
function fade(a,fn){if(a<=0)return;c.save();c.globalAlpha*=unit(a);fn();c.restore()}
function shape(d,col,w=0){let p=new Path2D(d);if(w){c.strokeStyle=col;c.lineWidth=w;c.stroke(p)}else{c.fillStyle=col;c.fill(p)}}
function oval(x,y,r,h,col,w=0,a=0,b=tau){c.beginPath();c.ellipse(x,y,Math.abs(r),Math.abs(h),0,a,b);if(w){c.strokeStyle=col;c.lineWidth=w;c.stroke()}else{c.fillStyle=col;c.fill()}}
function glow(x,y,r,col,a=1){if(r<.1)return;fade(a,()=>{let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(.38,col+'63');g.addColorStop(1,col+'00');c.globalCompositeOperation='lighter';oval(x,y,r,r,g)})}

function line(x,y,r,col,width,dash=[]){c.save();c.setLineDash(dash);oval(x,y,r,r,col,width);c.restore()}

const cyan='#7ecbff',purple='#c07aff';
function trim(x,y,r,f,col){if(baseOnly)return;local(x,y,-f*.052,1,()=>{for(let j=0;j<2;j++){let a=j*PI;oval(0,0,r,r,col,1.3,a,a+1.04);oval(0,0,r-3,r-3,'#ffffffb0',.8,a+.14,a+.6);oval(r*cos(a),r*sin(a),1.8,1.8,ice)}})}
function converge(x,y,k){for(let j of [-1,1]) glow(x+j*68*(1-k),y,52,j>0?'#ff467d':'#428aff',.65)}
function nucleus(x,y,r,f,type){
 const cold=type==='blue',hot=type==='redOrb',tone=cold?'#3ecaff':hot?'#ff314d':'#b770ff';
 glow(x,y,r*2.5,tone,.52);
 local(x,y,-.32,r/20,()=>{
  const g=c.createRadialGradient(0,0,1,0,0,20);g.addColorStop(0,cold?'#06153b':ice);g.addColorStop(.53,cold?'#102882':hot?'#ffbeb6':'#f5caff');g.addColorStop(.85,tone);g.addColorStop(1,ice);oval(0,0,20,20,g);
  oval(0,0,34,8,ice,1.5,0,PI);oval(0,0,34,8,tone,1.5,PI,PI*2);
  for(let j of [-1,1]){let a=f*.1+(j<0?PI:0);glow(33*cos(a),8*sin(a),7,'#ffffff',.9)}
 });
}
function ball(type,x,y,r,f,vx=0,pullR=0){
 if(!baseOnly&&type==='purpleOrb'){
  const l=Math.min(f*14,158);
  for(let j of [-1,1]){c.save();c.translate(x,y);c.scale(vx<0?-1:1,j);const col=j>0?'#ff8aca':'#6fcaff';
   for(let i=1;i<=l;i+=3){const q=i/l,k=sin(i*.052-f*.32);fade(1-q,()=>{c.fillStyle=col;c.fillRect(-i,18*k-3,4,7);c.fillStyle=ice;c.fillRect(-i,18*k,4,1.6)})}c.restore()}
 }
 
 if(pullR)for(let i=0;i<26;i++){
  const k=frac(f/38+rand(i+32)),a=rand(i+93)*tau,d=135-110*k*k;
  local(x,y,a,1,()=>fade(sin(PI*k)*.8,()=>{c.fillStyle=i%3?'#89eaff':ice;c.fillRect(d,-.8,2+14*k*k,1.6)}))
 }
 if(type==='redOrb'&&r>15)for(let j=0;j<3;j++){let k=frac(f/24+j/3);fade(1-k,()=>{for(let side of [0,PI])oval(x,y,26+41*k,24+28*k,j%2?'#ffd3c4':'#ff5063',4-3*k,side-.78,side+.78)})}
 nucleus(x,y,r,f,type);trim(x,y,r+13,f,type==='redOrb'?'#ffb3ab':type==='blue'?'#b4f4ff':'#e0c3ff')}
function detonate(x,y,a,dual,radius){if(baseOnly||a<0||a>22)return;let k=out(a/22);fade(1-a/22,()=>{
 for(let i=0;i<28;i++)local(x,y,i*tau/28+rand(i)*.15,1,()=>{let d=(.55+.45*rand(i+21))*radius*k;c.translate(d,0);c.scale(.2+sin(PI*a/22),1);shape('M-38 0L0 -2L12 0L0 2Z',i%3?dual?(i%2?'#ffb2d8':'#96d5ff'):'#8feaff':ice)});
 line(x,y,radius*k,dual?'#ffe5ff':'#aeedff',4);glow(x,y,100*(1-k),dual?'#bd73ff':'#5fdcff')})}

let cloudLayer;
function starField(f){
 if(!cloudLayer){
  cloudLayer=document.createElement('canvas');cloudLayer.width=1152;cloudLayer.height=680;
  const b=cloudLayer.getContext('2d');b.globalCompositeOperation='lighter';
  for(let i=0;i<3500;i++){
   const x=rand(i+10)*1152,q=x/1152,y=449-275*q+45*sin(q*10)+17*sin(q*26)+8*sin(q*71),
    spread=(rand(i+80)-.5)*(32+186*rand(i+9)),h=y+spread,r=i<580?8+rand(i+66)*93:.25+rand(i+63)**6*2.2;
   const col=q<.5?i%3?'#288dff':'#96eeff':i%3?'#8349ff':'#ffa8f5';
   if(i<580){let g=b.createRadialGradient(x,h,0,x,h,r);g.addColorStop(0,col+'20');g.addColorStop(1,col+'00');b.fillStyle=g;b.fillRect(x-r,h-r,r*2,r*2)}
   else{b.fillStyle=i%5?col+'92':'#ffffffcb';b.fillRect(x,h,r,r)}
  }
 }
 fade(.73,()=>c.drawImage(cloudLayer,-92+32*sin(f*.009),-45+15*cos(f*.014)));
}
function memoryStream(f){
 const surge=Math.pow(.5+.5*cos((f-180)*tau/146),4);
 for(let i=0;i<118;i++){
  const a=rand(i+508)*tau,k=frac(rand(i+314)+f*(.002+rand(i+90)*.004)),d=182+415*k*k,
   x=d*cos(a),y=d*sin(a),l=(6+rand(i+24)*60)*(.3+k)*(.6+surge);
  if(y>172||y< -230||Math.abs(x)>580)continue;
  local(x,y,a,1,()=>fade((.18+.68*surge)*sin(k*PI),()=>{
   c.fillStyle=i%3?'#c9f7ff':'#eacfff';c.fillRect(0,0,l,.9+rand(i+18)*1.4);
   if(i%3===0){c.fillRect(l+4,-1,4,3);c.fillRect(l+12,-1,2,3);c.fillRect(0,4,l*.38,1)}
  }))
 }
 for(let i=0;i<38;i++){
  const a=rand(i+405)*tau,k=frac(rand(i+40)+f*.0026),d=205+355*k,x=d*cos(a),y=d*sin(a);
  if(y>175||y< -215||Math.abs(x)>505)continue;
  local(x,y,a+.22*sin(f*.02+i),.4+k,()=>fade(.75*sin(k*PI),()=>{
   shape('M-16 0L9 -7L22 2L-2 6Z',i%2?'#82d7ff56':'#b992ff66');shape('M-16 0L9 -7L22 2','#effaffbd',1.2);
  }))
 }
}
function infiniteSea(f){
 const intro=unit(f/84),end=unit((480-f)/100),open=out(intro)*out(end),r=164*open;
 if(!r)return;
 fade(unit(f/48)*unit(end*3),()=>{
  const sky=c.createLinearGradient(0,0,0,540);
  ['#01030d','#03081c','#120e29','#060618','#010312','#02051a'].forEach((col,i)=>sky.addColorStop([0,.39,.62,.69,.73,1][i],col));c.fillStyle=sky;c.fillRect(0,0,960,540);
  glow(325,170,305,'#245acc',.46);glow(635,304,280,'#8139da',.43);
  fade(open,()=>starField(f));
  local(480,221,0,1,()=>{
   fade(open,()=>memoryStream(f));
   for(let i=0;i<510;i++){
    const k=frac(rand(i+31)+f*(.002+rand(i+72)*.0025)+intro*.84),a=rand(i+100)*tau,d=r+530*k*k;
    const l=(1+rand(i+3)*4+(1-intro)*110+(1-end)*72)*k;
    c.strokeStyle=i%3?'#abdeff99':'#fffaffdc';c.lineWidth=.4+rand(i+11)*1.4;c.beginPath();c.moveTo(d*cos(a),d*sin(a));c.lineTo((d+l)*cos(a),(d+l)*sin(a));c.stroke();
   }
   local(0,0,0,open,()=>{
    const g=c.createRadialGradient(0,0,0,0,0,235);
    for(const [p,col] of [[0,'#01010b'],[.27,'#020419'],[.51,'#0d1946'],[.625,'#28449a'],[.68,'#73c6ff'],[.698,'#ffffff'],[.72,'#529dff9e'],[.8,'#395df839'],[1,'#1222ff00']])g.addColorStop(p,col);
    oval(0,0,235,235,g);
    for(let j=0;j<4;j++){
     const k=frac(f/146+j*.25),radius=12+138*(1-k)**2;
     fade(sin(k*PI)*.74,()=>{
      line(0,0,radius,'#84afff38',8);line(0,0,radius,'#99ccff98',1.2);
      for(let m=0;m<6;m++){let a=m*PI/3+f*.009+j;oval(0,0,radius,radius,m%2?'#cbbaff':'#bcf8ff',2,a,a+.34)}
     })
    }
    for(let i=0;i<640;i++){
     const t=frac(rand(i+78)-f*(.0014+.003*rand(i+7))),a=rand(i+33)*tau+f*.0015,d=12+149*t,len=(2+24*rand(i+9))*t*t;
     c.strokeStyle=i%4?'#94dfff80':'#efdaffbd';c.lineWidth=.35+rand(i+21)*1.45;
     c.beginPath();c.moveTo(d*cos(a),d*sin(a));c.lineTo((d-len)*cos(a),(d-len)*sin(a));c.stroke();
    }
    for(let i=0;i<110;i++){
     const a=rand(i)*tau+f*(i%2?.004:-.006),h=159+rand(i+90)*22;
     oval(0,0,h,h,i%3?'#80cfff80':'#fbeaffab',.5+2*rand(i+11),a,a+.04+.43*rand(i+92));
    }
    line(0,0,164,'#f8ffff',7);line(0,0,173,'#cadfff',1.3);
    for(let j=0;j<2;j++){const a=f*.009+j*PI;glow(164*cos(a),164*sin(a),54,j?'#61dcff':'#e0a6ff',.92)}
    const pulse=.5+.5*cos((f-180)*tau/146);
    glow(0,0,38+32*pulse,'#648cff',.85);oval(0,0,4,4,ice);
    local(0,0,-.24,1,()=>{oval(0,0,18+52*pulse,1.1,'#defaffd0');oval(0,0,1,8+11*pulse,ice)});
   });
  });
  glow(480,460,158,'#4d76f1',.17*open);
 });
 if(end<.34)glow(480,221,63,'#bfeaff',sin(PI*end/.34));
}

function paint(ctx,kind,p){
 c=ctx;c.save();try{
 const {x,y,t}=p;
 if(kind==='domain'){infiniteSea(t);return}
 if(kind==='orb'){
  ball(p.type,x,y,p.r,t,p.vx,p.pullR);
  if(p.type==='blue'&&p.life-t<=54)glow(x,y,38,'#c1f7ff',unit(1-(p.life-t)/54)*(.49+.29*sin(t*.44)));
 }else if(kind==='fusion'){
  const k=unit(t/p.fuse);trim(x,y,p.r*(.55+.75*k)+14,t,'#dfc4ff');converge(x,y,k);nucleus(x,y,15+18*k,t,'purpleOrb');
  line(x,y,p.blastR,'#edd8ff75',1.2,[13,10]);oval(x,y,p.blastR-3,p.blastR-3,'#eedaff',2,-PI/2,-PI/2+tau*k);
 }else if(kind==='charge')nucleus(x,y,p.r,t,p.type);
 else if(kind==='punch')local(x,y,p.dir<0?PI:0,1,()=>fade(1-t/p.dur,()=>{const r=p.radius-4;oval(0,0,r,r,ice,1,-.55,.55)}));
 else if(kind==='block')fade(1-t/14,()=>local(x,y,p.dir<0?PI:0,1,()=>oval(0,0,28,40,ice,1.5,-.7,.7)));
 else if(kind==='blink')fade(1-t/26,()=>trim(x,y,12+t,t,ice));
 else if(kind==='blast')detonate(x,y,t,p.dual,p.radius);
 }finally{c.restore();c=null}
}
return {paint};})();