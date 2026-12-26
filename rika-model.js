/* Rika's workshop artwork. Rendering only; the game owns animation clocks and combat. */
const RIKA_MODEL = (() => {
  // 恢复旧游戏里约 180 px 的体量；绘制与眼部定位共享这个倍率。
  const X=599, WAIST=840, BASE=1290, EYE=392, SCALE=.144;
  let cuts=null;
  const image=id=>document.getElementById(id);
  const loaded=i=>i&&i.complete&&i.naturalWidth===1199&&i.naturalHeight===1312;
  const ready=()=>typeof Path2D!=='undefined'&&loaded(image('rika-closed'))&&loaded(image('rika-open'));
  function layers(src,scale){
    if(cuts&&cuts.src===src && cuts.scale===scale)return cuts;
    const paths=[
      'M352 838L515 819L555 833L600 870L647 834L688 819L853 838L858 1312H344Z',
      'M410 499L465 530L451 569L401 613L403 657L354 762L344 896L344 1312H0V493L299 568Z',
      'M788 499L733 530L747 569L797 613L795 657L844 762L854 896L854 1312H1199V493L899 568Z'
    ].map(d=>GameRender.path(d));
    function layer(include,excludes,x,y,w,h){
      const canvas=document.createElement('canvas');canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale);
      const c=canvas.getContext('2d');
      c.scale(canvas.width/w,canvas.height/h);c.translate(-x,-y);
      if(include)c.clip(include);
      c.drawImage(src,0,0);c.globalCompositeOperation='destination-out';
      for(const p of excludes)c.fill(p);
      canvas.renderVersion=1;
      return [canvas,x,y,w,h];
    }
    return cuts={src,scale,tail:layer(paths[0],[],342,817,518,495),
      left:layer(paths[1],[paths[0]],0,491,467,821),
      right:layer(paths[2],[paths[0]],731,491,468,821),body:layer(null,paths,0,0,1199,898),
      jaw:GameRender.path('M507 542L537 567L600 579L662 562L695 542L655 663L638 727L616 765H586L559 731L542 673Z'),
      eye:GameRender.path('M599 207L685 312L686 478L600 574L514 478L515 312Z')};
  }
  const clamp01=v=>Math.max(0,Math.min(1,v));
  function bowAtHeight(y){
    const cosine=(y/SCALE+BASE-WAIST)/(EYE-WAIST);
    return Math.acos(Math.max(-1,Math.min(1,cosine)));
  }
  function eyeAt(bow){
    return {x:(WAIST-EYE)*Math.sin(bow)*SCALE,y:(WAIST-BASE+(EYE-WAIST)*Math.cos(bow))*SCALE};
  }
  function pose(st,bow,firing){
    const attack=st.bow>0||st.eye>0;
    return {bow:firing?bow:attack?bow*clamp01(st.lunge||0):Math.min(0,(st.lean||0)*1.36),
      eye:firing?1:clamp01(st.eye||0),jaw:.27*clamp01(((st.jaw||0)-.15)/(attack?1.10:.90)),
      left:Math.max(0,((st.armL||0)-.10)*(attack?.48:.765)),right:Math.max(0,((st.armR||0)-.10)*(attack?.48:.765))};
  }
  function draw(c,x,y,dir,st,bow,firing){
    const p=pose(st,bow,firing), src=image('rika-closed');
    c.save();c.translate(x+(firing?0:(st.shakeX||0)),y+(firing?0:(st.bob||0)*.5));c.scale(dir*SCALE,SCALE);
    c.globalAlpha*=st.alpha;c.translate(-X,-BASE);
    if(!p.bow&&!p.eye&&!p.jaw&&Math.max(p.left,p.right)<.08){c.drawImage(src,0,0);c.restore();return;}
    const m=c.getTransform && c.getTransform();
    const l=layers(src,m && Math.hypot(m.a,m.b)>.4 ? .75 : .375);
    c.drawImage(...l.tail);
    c.translate(X,WAIST);c.rotate(p.bow);c.translate(-X,-WAIST);
    function arm(px,a,s){c.save();c.translate(px,552);c.rotate(a);c.translate(-px,-552);c.drawImage(...s);c.restore();}
    arm(401,p.left,l.left);arm(797,-p.right,l.right);c.drawImage(...l.body);
    if(p.jaw>0){c.save();c.translate(0,550);c.scale(1,1+p.jaw);c.translate(0,-550);c.clip(l.jaw);c.drawImage(src,0,0);c.restore();}
    if(p.eye>0){c.save();c.clip(l.eye);c.globalAlpha*=p.eye;c.drawImage(image('rika-open'),0,0);c.restore();}
    c.restore();
  }
  return {ready,bowAtHeight,eyeAt,pose,draw};
})();
