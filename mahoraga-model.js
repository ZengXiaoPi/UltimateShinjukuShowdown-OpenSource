/* 魔虚罗工坊贴图版：只处理外观和姿态，不参与战斗判定。 */
const MAHORAGA_MODEL = (() => {
  const unit=.0717, body={chest:30,leg:24,wheel:true};
  const hits=new WeakMap();
  const smooth=x=>x*x*(3-2*x), easeIn=x=>x*x, easeOut=x=>1-(1-x)*(1-x);
  function track(t,points){
    if(t<=points[0][0])return points[0][1];
    for(let i=1;i<points.length;i++){
      const [start,from]=points[i-1], [end,to,curve=smooth]=points[i];
      if(t<=end)return from+(to-from)*curve((t-start)/(end-start));
    }
    return points[points.length-1][1];
  }
  function walk(ph){
    const p=ph*Math.PI*2,stride=Math.cos(p),step=Math.sin(p);
    return {mahoCut:true,legA:-stride*.17,legB:stride*.17,
      legLiftA:Math.max(0,step)**1.7*2.7,legLiftB:Math.max(0,-step)**1.7*2.7,
      armA:stride*.085,armB:-stride*.1,bob:.30+2.65*stride*stride,lean:0,headTilt:0,mahoGround:true,
      skirtFlap:-step*.35,lunge:0};
  }
  function attack(ap){
    const k=keys=>track(ap,keys);
    return {mahoCut:true,ap,mahoSwordFront:true,mahoGround:true,
      armA:k([[0,0],[.20,1.17,smooth],[.36,2.64,easeOut],[.47,2.76],[.56,.10,easeIn],[.61,.06,easeOut],[.75,.12],[.87,.47,smooth],[1,0,smooth]]),
      mahoElbow:k([[0,0],[.23,.62,smooth],[.47,.36],[.56,.03,easeIn],[.75,.02],[.87,.31,smooth],[1,0,smooth]]),
      armB:k([[0,0],[.32,-.24,smooth],[.47,-.30],[.59,-.44,smooth],[.73,-.34],[1,0,smooth]]),
      legA:k([[0,0],[.44,.025],[.57,.061,smooth],[.74,.051],[1,0,smooth]]),
      legB:k([[0,0],[.44,-.02],[.57,-.052,smooth],[.74,-.048],[1,0,smooth]]),
      legLiftA:0,legLiftB:0,
      bob:k([[0,0],[.36,.9],[.47,1.15],[.56,5.85,easeIn],[.63,4.85,easeOut],[.75,3.65],[1,0,smooth]]),
      lunge:k([[0,0],[.47,-1.9,smooth],[.56,3.85,easeIn],[.75,2.65],[1,0,smooth]]),
      lean:k([[0,0],[.34,.09,smooth],[.47,.11],[.56,-.16,easeIn],[.64,-.13,easeOut],[.77,-.095],[1,0,smooth]]),
      headTilt:k([[0,0],[.47,-.06,smooth],[.56,.07,easeIn],[.75,.05],[1,0,smooth]]),
      skirtFlap:k([[0,0],[.42,-.19],[.60,.52,easeOut],[.82,-.14],[1,0,smooth]])};
  }
  function image(){
    const im=typeof document!=='undefined'&&document.getElementById('mahoraga-reference');
    return typeof Path2D!=='undefined'&&im&&im.complete&&im.naturalWidth===1199&&im.naturalHeight===1312?im:null;
  }
  const paths=new Map();
  function path(d){if(!paths.has(d))paths.set(d,GameRender.path(d));return paths.get(d);}
  const sword='M0 485L425 494L437 548L418 596L421 681L384 851L388 956H290L272 1128H0Z';
  // 腋下的暗面属于胸腹侧面；空手旋转时不能把这块阴影带走。
  const free='M779 509L1199 486V991L836 981L790 847L774 755L765 715L779 690L781 677L780 609Z';
  const torso='M449 508L528 429H670L745 508L778 535L780 609L781 677L779 690L765 715L741 772L762 809L655 812L653 835L635 863L568 860L548 833L553 811H433L454 769L442 709L419 653L411 608L415 533Z';
  const waist='M448 752L755 752L774 836L822 973L870 1120H328L371 973L415 836Z';
  const head='M282 229H917V397L809 403L830 511L751 514L704 458L673 450L617 478L580 479L543 452L500 438L478 403L282 397Z';
  function wheel(c,img,w){
    c.save();c.translate(599,119);
    const nodes=[];
    for(let i=0;i<8;i++){const a=w+i*Math.PI/4;nodes.push([Math.cos(a)*190,Math.sin(a)*79]);}
    nodes.sort((a,b)=>a[1]-b[1]);
    function rim(color,width,y){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.ellipse(0,y,157,63,0,0,Math.PI*2);c.stroke();}
    function spoke(x,y,color,width,offset){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(0,offset);c.lineTo(x,y+offset);c.stroke();}
    function cap(x,y,sx,sy,r){
      c.save();c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.clip();
      c.drawImage(img,sx-r,sy-r,r*2,r*2,x-r,y-r,r*2,r*2);c.restore();
    }
    rim('#85713b',17,5);rim('#c4aa61',12,0);
    for(const [x,y] of nodes){spoke(x,y,'#8f7840',13,3);spoke(x,y,'#c7ad65',7,-2);}
    rim('#cbb16a',6,-3);
    for(const [x,y] of nodes)if(y<0)cap(x,y,599,33,29);
    cap(0,0,599,122,23);
    for(const [x,y] of nodes)if(y>=0)cap(x,y,599,33,29);
    c.restore();
  }
  function draw(c,p,t=body){
    const img=image();if(!img)return false;
    const cut=p.mahoCut;
    function joint(x,y,angle){c.translate(x,y);c.rotate(angle||0);c.translate(-x,-y);}
    function whole(){c.drawImage(img,0,229,1199,1083,0,229,1199,1083);}
    function section(d){c.clip(path(d));whole();}
    function piece(d,x,y,angle){c.save();joint(x,y,angle);section(d);c.restore();}
    function rect(x,y,w,h){c.beginPath();c.rect(x,y,w,h);c.clip();}
    c.save();
    if(!p.noShadow){c.fillStyle='rgba(0,0,0,.34)';c.beginPath();c.ellipse(0,.6,t.chest*.48+3,4.2,0,0,Math.PI*2);c.fill();}
    // 原图剑在左，模型的局部正向为右；游戏 facing 再镜像到敌方。
    c.translate(cut?p.lunge||0:0,cut?p.bob||0:0);c.scale(-unit*t.chest/30,unit*t.leg/24);c.translate(-599,-1306);
    if(t.wheel!==false&&!p.noWheel){
      const a=p.lean||0;
      c.save();c.translate(383*Math.sin(a),383*(1-Math.cos(a)));wheel(c,img,p.wheel||0);c.restore();
    }
    // 腰布和大腿同一张原图；仅从裆点以下形变裤脚，所有动作保留原来的褶面。
    const seam=1075;
    function crop(x,y,w,h){c.drawImage(img,x,y,w,h,x,y,w,h);}
    function cuff(x,w,angle,lift){
      const drop=((p.mahoGround?p.bob||0:0)+(lift||0))/(unit*t.leg/24);
      const brace=(p.mahoGround?p.lunge||0:0)/(unit*t.chest/30*(1306-seam));
      if (c.device) return GameRender.SkeletonRenderer.cuff(c,img,x,seam-4,w,1316-seam,brace-1.55*(angle||0),drop);
      c.save();c.translate(0,seam);c.transform(1,0,brace-1.55*(angle||0),1-drop/(1306-seam),0,0);c.translate(0,-seam);
      crop(x,seam-4,w,1316-seam);c.restore();
    }
    if(cut){
      cuff(335,265,p.legA,p.legLiftA);cuff(599,265,p.legB,p.legLiftB);
    }else crop(335,seam,529,1312-seam);
    // 待机用同一段裤子；上半身不分片以保留原图边缘。
    if(!cut||(!p.armA&&!p.armB&&!p.legA&&!p.legB&&!p.bob&&!p.lean)){
      crop(0,229,1199,seam-229);crop(0,seam,335,57);c.restore();return true;
    }
    c.save();rect(0,750,1199,seam-750);section(waist);c.restore();
    function swordArm(){
      c.save();joint(383,547,p.armA);
      if(!p.mahoElbow){section(sword);c.restore();return;}
      c.save();rect(0,480,450,237);section(sword);c.restore();
      c.save();joint(358,704,p.mahoElbow);rect(0,690,450,460);section(sword);c.restore();c.restore();
    }
    c.save();joint(599,820,p.lean);
    if(!p.mahoSwordFront)swordArm();
    piece(free,816,547,p.armB);
    piece(torso,599,819,0);piece(head,599,437,p.headTilt);
    if(p.mahoSwordFront)swordArm();
    c.restore();c.restore();return true;
  }
  return {ready:()=>!!image(),walk,attack,draw,top:unit*1300,
    impact(m,frame){hits.set(m,frame);},
    bossProgress(m,frame){
      if(m.telegraph>0)return .56*Math.max(0,1-m.telegraph/24);
      const hit=hits.get(m),age=frame-hit;
      return age>=0&&age<16?.56+.44*age/16:null;
    }};
})();
