// 640 × 210 logical coordinates. Shared by game and preview; no battle RNG.
window.TitleArt=(()=>{
const names=['','挑战者','一级术师','特级术师','超越特级','当代最强','不可触及','逆天改命','超越最强之人'];
const rules=['','首次通关','3 名角色通关','6 名角色通关','12 名角色通关','18 名角色通关','任意角色无伤通关','三轮霞无伤通关','18 名角色无伤通关'];
const hues=['','#d7e4f3','#65edbc','#898aff','#ec71fd','#34c7ff','#aeeaff','#8bc6ff','#ffd278'];
const still=[0,2,1.4,2,3,4,3.2,2.28,4];
names.push('唯我独尊');rules.push('离线版默认解锁');hues.push('#77dcff');still.push(2.35);
const {PI,sin,cos,pow}=Math,T=2*PI,cl=x=>Math.min(1,Math.max(0,x)),smooth=x=>cl(x)**2*(3-2*cl(x)),fract=x=>x-Math.floor(x);
function draw(c,id,time,w,h,mode='full'){
 if(!names[id])return;
 const compact=mode==='compact',fixed=mode==='still',t=fixed?still[id]:time,age=fixed?10:time,ink=hues[id],white='#f7fcff',N=compact?10:30;
 const width=id===8?174:id===1?119:139,scale=Math.min(w/640,h/210),intro=smooth(age/(id===8?1.2:.7));
 c.save();c.translate(w/2,h/2);c.scale(scale,scale);c.lineJoin='round';
 function path(points,color,l=0){c.beginPath();for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);if(l){c.strokeStyle=color;c.lineWidth=l;c.stroke()}else{c.fillStyle=color;c.fill()}}
 function arc(x,y,r,color,l=1,a=0,b=T,ry=r){c.strokeStyle=color;c.lineWidth=l;c.beginPath();c.ellipse(x,y,r,ry,0,a,b);c.stroke()}
 function glow(x,y,r,col){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)}
 function spark(x,y,r,col){path([x-r*1.6,y,x-r*.16,y-r*.17,x,y-r,x+r*.16,y-r*.17,x+r*1.6,y,x+r*.16,y+r*.17,x,y+r,x-r*.16,y+r*.17],col)}
 function orbit(n,r,v,col){for(let i=0;i<n;i++){let a=T*i/n+v;path([r*cos(a),r*sin(a),(r+5)*cos(a),(r+5)*sin(a)],col,1.4)}}
 function ray(x,y,len,col){path([x-len,y,x,y-2,x+len,y,x,y+2],col);spark(x,y,8,white)}
 function sides(fn){for(const d of [-1,1]){c.save();c.scale(d,1);fn(d);c.restore()}}
 function band(col){const k=width+39;path([-k-29,28,-k+7,9,-k-14,1,-k+20,-8,-k-8,-21,-k+40,-21,-k+9,-32,k+45,-37,k,-22,k+24,-21,k-16,0,k+18,-3,k-8,19,k+12,24,k-41,26,k-17,32,-k,36,-k+18,25],col)}
 c.save();c.scale(.15+.85*smooth(age/.42),1);c.globalAlpha=cl(age*7);
 glow(0,0,100,ink+'23');band('#050712');
 if(id===1){
  for(let i=0;i<28;i++){let x=fract(i*.618)*95,y=(i%2?1:-1)*(23+fract(i*.39)*17);path([-227+x,y,198-x,y-10],i%4?'#070910':'#dcecff5e',.6+i%3)}
  sides(()=>{for(let j=0;j<3;j++)path([142+j*10,13,164+j*10,-14,155+j*10,6],j?'#8993a2':white)});
 }else if(id===2){
  path([-205,-29,202,-29,187,30,-192,30],'#10312c');
  sides(d=>{path([0,-34,147,-34,165,-15,195,-15,214,0,195,15,165,15,147,34,0,34],ink,1.5);
   c.translate(174+40*(1-intro),0);c.globalAlpha=.65+.34*sin(t*3*d);glow(0,0,36,ink+'85');
   for(let j=0;j<4;j++){c.rotate(PI/2);path([0,0,14,-12,25,0,14,12,0,0],ink,2.5);path([9,0,14,-4,18,0,14,4],white)} });
  for(let i=0;i<N;i++){let p=fract(t*.45+i*.37);c.globalAlpha=sin(p*PI);spark(300*fract(i*.62)-150,36-p*101,2+p*2,ink)}c.globalAlpha=1;
 }else if(id===3){
  c.save();c.scale(1.45-.45*intro,1);band('#14153a');
  for(let i=0;i<N;i++){let p=fract(i*.31+t*.78),x=fract(i*.618)*386-193,y=46-72*p;c.globalAlpha=sin(PI*p);let col=i%2?'#6055ff':'#389cff';path([x-14,30,x+7,y+10,x-3,y-24,x+20,y+3,x+9,29],col+'79');glow(x,29,24,col+'77')}c.restore();
  sides(d=>{for(let j=0;j<2;j++){c.save();c.translate(157+j*31,(j?1:-1)*20+5*sin(t*3+d));c.rotate(.785);c.strokeStyle=ink;c.lineWidth=2;c.strokeRect(-9,-9,18,18);path([-16,0,16,0],white,2);c.restore()}
   if(fract(t*.63)<.17)path([198,30,161,17,169,4,131,-16,117,-33,81,-41],'#dfcfff',2)});
 }else if(id===4){
  for(let i=0;i<20;i++){let a=T*i/20,r=1+(.09*sin(t*2+i)+.1)*intro,x=191*r*cos(a),y=51*r*sin(a),v=14+8*sin(i);c.globalAlpha=.55+.4*sin(t*3+i*.5);path([x-v,y+5,x+v,y-11,x+v/2,y+7],i%3?'#742a9e':'#eb8aff');path([x-v,y+5,x+v,y-11],white,1.4)}c.globalAlpha=1;
  sides(d=>{glow(151,0,63,'#c700ff62');path([219,-43,150,-14,177,-4,121,32,146,22,125,52],ink,2.4);path([171,-6,190,22,211,25],'#ffbaff',1.5)});
 }else if(id===5){
  for(let i=0;i<N*2;i++){let p=fract(i*.381-t*.25),a=i*2.4;path([243*p*cos(a),86*p*sin(a),(246*p+3)*cos(a),(88*p+2)*sin(a)],i%3?ink:white,1.3)}
  const open=Math.max(1-intro,1-smooth(Math.abs(t%5-4)/.92));
  c.save();c.translate(0,-35);c.scale(1,.08+.92*open);glow(0,0,65,'#00bfffba');
  for(let d of [-1,1]){c.beginPath();c.moveTo(-119,0);c.quadraticCurveTo(0,83*d,119,0);c.strokeStyle=ink;c.lineWidth=3;c.stroke()}
  orbit(36,20,t*.44,ink);arc(0,0,29,white,2);arc(0,0,16,'#069af9',7);arc(0,0,8,'#020c25',12);spark(-8,-9,6,white);c.restore();
  sides(d=>{glow(173,0,54,'#008affe0');for(let j=0;j<3;j++){let a=t*2+j*T/3;arc(172,0,30,ink,2,a,a+1.3);spark(172+30*cos(a),30*sin(a),4,white)}});
 }else if(id===6){
  for(let j=0;j<2;j++){let a=(j?1:-1)*t*.7;for(let i=0;i<2;i++)arc(0,0,177+j*13,ink+(j?'85':'cc'),1.6,a+i*PI,a+i*PI+2.68,53+j*9+sin(t*3)*2)}
  sides(d=>{for(let i=0;i<N;i++){let p=fract(i*.414+t*.34),y=80*fract(i*.618)-40,x=165-y*y*.01+115*pow(1-p,4);c.globalAlpha=sin(p*PI);spark(x,y,2+i%4,white);path([x,y,x+pow(1-p,3)*38,y],ink,1)}});
 }else if(id===7){
  for(let j=0;j<3;j++)arc(0,0,63+j*8,ink+'85',j===1?2:1);orbit(32,68,t*.4,ink);
  c.save();c.rotate(t*.4);for(let i=0;i<4;i++){c.rotate(PI/2);path([0,-69,69,0,0,69],ink+'88',1);spark(0,-70,5,white)}c.restore();
  c.translate(0,39);path([-120,2,161,-3,195,-10,167,1,-120,8],white);path([-211,0,-120,0,-120,10,-211,10],'#5d1523');for(let i=-207;i<-124;i+=10)path([i,1,i+6,9],ink,2);path([-121,-8,-116,16],'#fdd393',5);ray(-100+fract(t*.44)*275,2,41,ink);
 }else if(id===9){
  const r=81+3*sin(t*1.6),pulse=fract(t/4);
  glow(-98,0,97,'#1750d884');glow(98,0,97,'#653df282');
  glow(0,0,105,'#28caffee');
  c.beginPath();c.arc(0,0,r,0,T);c.fillStyle='#03081e';c.fill();
  for(let j=0;j<3;j++){
   const a=fract(pulse+j/3);arc(0,0,r*(1-a*.68),'#559dff80',1.5);
   const u=t*.48+j*T/3;arc(0,0,r+7,ink,1.6,u,u+1.42);
  }
  for(let i=1;i<=N*2;i++){
   const a=i*2.4+t*.08,v=fract(i*.618-t*.14),x=cos(a)*v*258,y=sin(a)*v*82;
   if(i%5===0)spark(x,y,1+v*3,white);else path([x,y,x*1.08,y*1.08],i%2?'#82dfff99':'#a1a0ffba',1.4);
  }
  arc(0,0,r,'#448fff96',10);arc(0,0,r,white,3.6);arc(0,0,r-5,ink,1);
  sides(d=>{
   for(let j=0;j<(compact?4:12);j++){
    const p=fract(j*.381+t*.24),x=130+p*145,y=(j%2?1:-1)*(7+fract(j*.713)*39);
    path([x,y,x+7+j%5*6,y],j%3?'#77dcff9a':'#f1fbff',j%3+1);
    if(j%3===0)path([x,y,x-18,y+9*d,x-7,y-d*5],j%2?'#7bbcffaa':'#bbbcffbf');
   }
   const a=t*.7+1.57;glow(r*cos(a),d*r*sin(a),19,'#65edffff');spark(r*cos(a),d*r*sin(a),11,white);
   path([5,-34,144,-34,200,-15,269,0,189,13,137,34,5,34],'#9eeaffad',1.4);
   ray(181+9*sin(t*2),0,62,ink);
  });
 }else{
  const u=t%8,k=smooth(u-4)-smooth((u-5.45)/.65),merge=Math.max(k,1-smooth((age-.63)/.55));
  for(let i=0;i<6;i++){let a=i*PI/3+t*.17;arc(0,0,78,ink+'ba',2,a,a+.82);arc(0,0,83,ink+'68',1,a+.3,a+.92)}
  for(let i=0;i<18;i++){let a=T*i/18-PI/2;const lit=u>=4||i<18*cl((u-2)/2)||age<1.2;path([69*cos(a),69*sin(a),77*cos(a),77*sin(a)],lit?ink:'#544431',3);if(lit)spark(86*cos(a),86*sin(a),2.4,white)}
  sides(d=>{path([0,-38,137,-38,165,-24,192,-24,230,0,192,24,165,24,137,38,0,38],ink,1.3);
   let x=195*(1-merge),col=d>0?'#ff293f':'#168cff';glow(x,0,54,col+'ea');arc(x,0,14,col,6);arc(x,0,24,white,1.5,t*3,t*3+3);spark(x,0,10,white)});
  if(merge){c.globalAlpha=merge;glow(0,0,91,'#b539ffff');arc(0,0,20+cl((u-5)*1.4)*82,'#db97ff',2,0,T,20+cl((u-5)*1.4)*61)}
 }
 c.restore();
 const reveal=smooth((age-(id===8?.56:.08))/(id===8?.6:.36));c.globalAlpha=reveal;
 if(id===1)c.transform(1,0,-.14,1,0,0);
 const size=(id===8?52:id===6?53:58)+(compact?4:0),spacing=id===8?3:7;
 c.font=`${id===6?600:900} ${size}px ${[2,6].includes(id)?'SimSun':'KaiTi, STKaiti'},serif`;c.textAlign='center';c.textBaseline='middle';
 const grad=c.createLinearGradient(-160,0,160,0),pos=.06+.88*fract(t/(id===1?4:3));
 const base=id===8?ink:id===2?'#b7ffe3':id===6?'#c0ecff':white;
 grad.addColorStop(0,base);grad.addColorStop(pos-.055,base);grad.addColorStop(pos,id===8?white:ink);grad.addColorStop(pos+.055,base);grad.addColorStop(1,base);
 function letters(offset){const str=names[id];for(let i=0;i<str.length;i++){const x=(i-(str.length-1)/2)*(size+spacing)+offset;
 c.strokeStyle='#050713';c.lineWidth=5;c.strokeText(str[i],x,2);c.fillStyle=grad;c.fillText(str[i],x,2)}}
 c.shadowColor=ink;c.shadowBlur=compact?0:7*scale;
 const cut=1-smooth(Math.abs(t%6-2.2)/.36);
 if(id===7&&cut){for(let d of [-1,1]){c.save();c.beginPath();c.rect(-250,0,500,100*d);c.clip();letters(d*cut*6);c.restore()}ray(0,0,260*cut,white)}else letters(0);
 if(id===1)ray(-220+cl((t%4-1.5)*1.5)*440,14,42,white);
 c.restore();
}
return {draw,names,rules,hues,still};
})();
