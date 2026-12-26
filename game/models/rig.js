const RIG = (() => {

/* ============================================================
   基础工具
   ============================================================ */


function shade(hex,k){
  const n=parseInt(hex.slice(1),16);
  const f=v=>Math.round(Math.max(0,Math.min(255,v*(1+k))));
  return '#'+[f((n>>16)&255),f((n>>8)&255),f(n&255)].map(v=>v.toString(16).padStart(2,'0')).join('');
}
function mix(a,b,t){
  const pa=parseInt(a.slice(1),16), pb=parseInt(b.slice(1),16);
  const f=sh=>Math.round(((pa>>sh)&255)*(1-t)+((pb>>sh)&255)*t);
  return '#'+[f(16),f(8),f(0)].map(v=>v.toString(16).padStart(2,'0')).join('');
}
function lum(hex){
  const n=parseInt(hex.slice(1),16);
  return (0.299*((n>>16)&255)+0.587*((n>>8)&255)+0.114*(n&255))/255;
}
// 从底色拉开一档：没有描边，明度差就是唯一的形体线索
function tone(hex,amt){
  return lum(hex)>0.55 ? mix(hex,'#39424f',amt*0.6) : mix(hex,'#aebbd2',amt);
}
function hexA(hex,a){
  const n=parseInt(hex.slice(1),16);
  return 'rgba('+((n>>16)&255)+','+((n>>8)&255)+','+(n&255)+','+a+')';
}
const lerp=(a,b,t)=>a+(b-a)*t;
const easeOut=t=>1-(1-t)*(1-t);
const easeIn=t=>t*t;
const smooth=t=>t*t*(3-2*t);

/* ============================================================
   骨架尺寸：每个角色一套，不是把七人拉伸
   ============================================================ */
const BASE = {
  headR:12, neck:1, torso:19, leg:16,
  chest:19, hip:17,
  armW:6.2, armL:14, legW:9.2,
  hipSpread:2.3,
};
// 当前正在画的骨架尺寸（drawFigure 进来时切一次）
let T = BASE;
// 旧名字：七人素体时代这套尺寸叫 R，总高叫 TOTAL（60 单位）
const R = BASE;
const TOTAL = BASE.leg + BASE.torso + BASE.neck + BASE.headR*2;

function rigOf(ch){ return Object.assign({}, BASE, ch.pro||{}); }
function heightOf(ch){ const m=rigOf(ch); return m.leg+m.torso+m.neck+m.headR*2; }

/* 姿势 / 衣装的分支是按角色 key 写死的（四臂张开、敞开和服、行走、出招）。
   玩家可操作的两面宿傩除了体格以外和「原身」是同一具身体，所以在这里做一次 key 别名：
   各自保留自己的色板与 gameScale，凡是「按 key 挑分支」的地方都先过一遍 rigKey()。 */
const RIG_ALIAS = { ryomen: 'sukunaTrue' };
function rigKey(k){ return RIG_ALIAS[k] || k; }

/* ============================================================
   角色色板
   ============================================================ */
const CHARS = {
  uraume: TODO_EDITOR_RIG.CHARS.uraume,
  choso: TODO_EDITOR_RIG.CHARS.choso,
  yuki: TODO_EDITOR_RIG.CHARS.yuki,
  yukiMaoniang: TODO_EDITOR_RIG.CHARS.yukiMaoniang,
  takada: TODO_EDITOR_RIG.CHARS.takada,
  todoMaoniang: TODO_EDITOR_RIG.CHARS.todoMaoniang,
  // 黑色紧身短袖 + 浅灰白袴 + 腰间藏青绳结（怀玉篇造型）
  gojo: TODO_EDITOR_RIG.CHARS.gojo,

  // 高专五条悟（只在怀玉篇登场）：只换衣服 —— 高专制服（黑色立领 + 左胸金扣 + 黑裤黑靴），
  // 发型 / 脸完全沿用原本的五条悟。外观专用 key —— 操作、技能仍然走 gojo，不复制一套逻辑
  gojoHy:{ name:'五条悟', tag:'高专 / 制服',
    hair:'#f3f6ff', hairDark:'#bcc7de', skin:'#f1d5c6',
    cloth:'#303547', clothDark:'#1b2030', lower:'#2d3244',
    accent:'#7ecbff', collar:'#252b3c', pin:'#c8a24a', cuff:'#242936',
    hairType:'spike', spikeLen:.66, spikeCount:6,
    outfit:'offsetJacket', singleButton:true, pattern:'none', armStyle:'sleeve', outfitLine:false,
    shoe:'boot', shoeColor:'#1b1c22', soleColor:'#0a0a0e',
    weapon:'none', atk:'punch',
    pro:{headR:11.6,chest:18.2,hip:16.4,leg:17.5,armW:5.5,legW:8.3},
    gameScale:1.18, height:60 },

  // 深蓝外套 + 红色高领 + 金色纽扣 + 袖口红衬
  yuji:{ name:'虎杖悠仁', hair:'#f0a0a8', hairDark:'#bd737d', skin:'#f4dcc4',
    cloth:'#1e2542', clothDark:'#121730', lower:'#1e2542', accent:'#b8342f',
    collar:'#b8342f', cuff:'#b8342f', pin:'#c8a24a',
    hairType:'spike', spikeLen:.54, spikeCount:7, armStyle:'sleeve', weapon:'none', atk:'punch' },

  // 前刺发型 + 黑西装 + 白衬衫 + 深绿领带 + 金色领针
  higuruma:{ name:'日车宽见', hair:'#14141a', hairDark:'#08080c', skin:'#e8d2b8',
    cloth:'#15161c', clothDark:'#0a0b0f', lower:'#15161c', accent:'#6fbf9a',
    shirt:'#eaedf3', tie:'#24493b', pin:'#b99a4e',
    hairType:'spike', spikeLen:.34, spikeCount:9, spikeBias:.34,
    vol:{top:1.20, side:1.13, line:0.26},
    armStyle:'sleeve', weapon:'hammer', atk:'hammer' },

  todo:{ name:'东堂葵', tag:'宽肩壮体 / 黑色束发 / 白腰布',
    hair:'#27262c', hairDark:'#141318', hairType:'todoSweep',
    skin:'#dfac83', skinDark:'#ae795f', cloth:'#dfac83', clothDark:'#a06e58',
    lower:'#303746', accent:'#e7e4dc', outfit:'todoWrap', sash:'#eeeae3',
    muscle:true, armStyle:'bare', hakama:true, darkInnerHakama:true, shoe:'sneaker',
    shoeColor:'#252a2d', soleColor:'#deddd8', weapon:'none', atk:'punch', gameScale:1.24,
    pro:{headR:11.4,neck:1.2,chest:23.8,waist:16.5,hip:17.6,torso:21,armW:7.1,armL:15.5,leg:17,legW:9.6,hipSpread:2.1}
  },
  miwa: TODO_EDITOR_RIG.CHARS.miwa,
  gojoSwim: TODO_EDITOR_RIG.CHARS.gojoSwim,
  gojoYouth: TODO_EDITOR_RIG.CHARS.gojoYouth,
  gojoCat: TODO_EDITOR_RIG.CHARS.gojoCat,
  miwaSwimsuit: TODO_EDITOR_RIG.CHARS.miwaSwimsuit,
  miwaCatYukata: TODO_EDITOR_RIG.CHARS.miwaCatYukata,
  naoko: TODO_EDITOR_RIG.CHARS.naoko,
  naoya:{ name:'禅院直哉', tag:'人形 / 金色短发 / 深色和装',
    hair:'#b4ac64', hairDark:'#5e593a', hairType:'naoyaCrop',
    skin:'#efd2b6', skinDark:'#cfa68e', cloth:'#303c47', clothDark:'#1c2631', lower:'#bfc8ce',
    outfit:'naoyaKimono', inner:'#f0f0e9', collar:'#c4cac3', cuff:'#eeeee7', accent:'#b4ac64',
    wideSleeves:true, pleatedHakama:true,
    armStyle:'sleeve', hakama:true, shoe:'sneaker', flipflop:true,
    shoeColor:'#42484b', soleColor:'#5e5637', strapColor:'#a39859',
    weapon:'none', atk:'punch', gameScale:1.18,
    pro:{chest:18,hip:16,leg:17,legW:8.6}
  },
  // 丸子头 + 白色高领、长裤和绑带
  kashimo:{ name:'鹿紫云一', hair:'#bff0e2', hairDark:'#86c9b9', skin:'#f4e4d2',
    cloth:'#f2f6f8', clothDark:'#c8d2dc', lower:'#efeee8', accent:'#9fe8dc',
    outfit:'highneck', collar:'#fffdf6', wraps:'#f8f6ef', wrapShade:'#cdd0cc',
    shoe:'boot', shoeColor:'#f8f6ef', soleColor:'#d2d4d1',
    hairType:'topknot', armStyle:'sleeve', weapon:'staff', atk:'staff' },

  // 黑色紧身短袖 + 浅灰白袴 + 藏青腰带
  toji:{ name:'伏黑甚尔', hair:'#16161c', hairDark:'#08080c', skin:'#e8cfa8', inventoryCurse:true,
    cloth:'#23262c', clothDark:'#121418', lower:'#d5d8df', accent:'#cfd6e2',
    sash:'#2e3c58',
    hairType:'part', armStyle:'short', weapon:'blade', atk:'slash' },

  // 大背头 + 白色背心 + 深色裤
  hakari:{ name:'秤 金次', hair:'#f2d585', hairDark:'#bf9c42', skin:'#f0d8b8',
    cloth:'#e8e8ea', clothDark:'#bcbcc2', lower:'#2a2a33', accent:'#5affc8',
    hairType:'slick', armStyle:'bare', weapon:'none', atk:'punch' },

  // 白色偏襟立领制服 + 深色长裤 + 白鞋 + 刀
  yuta:{ name:'乙骨忧太', hair:'#23232d', hairDark:'#0d0d13', skin:'#f2e0cc',
    cloth:'#f2f4f4', clothDark:'#bdcdd5', lower:'#2b2d32', accent:'#a8d8ff',
    outfit:'offsetJacket', collar:'#f8faf9', cuff:'#d4e0e4', shoe:'sneaker', shoeColor:'#f4f3ed', soleColor:'#d0cbc0',
    pin:'#be9d4d',
    hairType:'part37', armStyle:'sleeve', weapon:'katana', atk:'slash' },

  /* ---- 漏瑚：火山咒灵，斗篷 + 墨点 + 白色毛领 + 头顶火山口 ---- */
  jogo:{
    name:'漏瑚',
    hair:null, skin:'#cdd6de', skinDark:'#a9b4bf',
    cloth:'#242a33', clothDark:'#161b22', lower:'#20252d',
    accent:'#ff7a3a', eye:null, marks:'#2a1712',
    cape:'#c3cb57', capeDark:'#8d9538', spot:'#1b1b18',
    fur:'#eee7d5', furDark:'#c9bf9f',
    boot:'#4a2e23', sole:'#7d2c24',
    volcano:'#5d3a2a', volcanoDark:'#361f16',
    jogo:true,
    hairType:null, armStyle:'bare', weapon:'none', atk:'punch',
    pro:{ headR:11.8, neck:0.8, torso:17.4, leg:13.8, chest:20.5, hip:18.5, armW:6.0, armL:13.0, legW:9.4, hipSpread:2.35 },
    height:58, gameScale:1.18,          // 含火山口约 58 单位（标准 60），同缩放绘制，只矮一点点
  },

  /* ---- 宿傩 · 十影：伏黑惠的身体，深色高专制服 ---- */
  sukuna: TODO_EDITOR_RIG.CHARS.sukuna,

  /* ---- 宿傩 · 原身：四臂两面，苍白肉体 + 敞开和服 ---- */
  sukunaTrue:{
    name:'宿傩 · 原身', tag:'四臂 / 两面 / 苍白肉体 / 粉色短发 / 深色袴',
    // 皮肤比白和服暖一档、暗一档：四臂全是裸臂，同明度就会糊成一块白板
    hair:'#df8080', hairDark:'#9c4c4c', skin:'#e6c5ae', skinDark:'#c49a80',
    cloth:'#f6f1e9', clothDark:'#cdc3b2', lower:'#4b3740',
    accent:'#ff3a3a', marks:'#2a1214', eye:'#ff4a4a',
    hairType:'spike', spikeLen:.42, spikeCount:6, armStyle:'bare',
    arms:4, openChest:true, robe:true, sash:'#432730',
    pro:{ headR:12, neck:1, torso:24, leg:22, chest:26, hip:22, armW:8, armL:18, legW:11, hipSpread:2.8 },
    atk:'punch', height:71, gameScale:1.409,    // 71 单位 ×1.409 = 100px
  },

  /* ---- 两面宿傩（玩家可操作）：与原身宿傩完全同一套四臂模型，只是体型缩到 88px ---- */
  ryomen:{
    name:'两面宿傩', tag:'四臂 / 两面 / 苍白肉体 / 粉色短发 / 深色袴',
    hair:'#df8080', hairDark:'#9c4c4c', skin:'#e6c5ae', skinDark:'#c49a80',
    cloth:'#f6f1e9', clothDark:'#cdc3b2', lower:'#4b3740',
    accent:'#ff5a4a', marks:'#2a1214', eye:'#ff4a4a',
    hairType:'spike', spikeLen:.42, spikeCount:6, armStyle:'bare',
    arms:4, openChest:true, robe:true, sash:'#432730',
    pro:{ headR:12, neck:1, torso:24, leg:22, chest:26, hip:22, armW:8, armL:18, legW:11, hipSpread:2.8 },
    atk:'punch', height:71, gameScale:1.2394,   // 71 单位 ×1.2394 ≈ 88px（BOSS 版 100px，小一号）
  },

  /* ---- 魔虚罗：灰白巨躯 + 头顶八辐法轮 ---- */
  mahoraga:{
    name:'魔虚罗', tag:'灰白巨躯 / 黑色咒纹 / 头顶八握剑法轮',
    // 躯干中调、手臂再压一档、腿再压一档：三层明度把宽肩巨躯拆开
    hair:null, skin:'#e3dcee', skinDark:'#bdb4d0',
    cloth:'#ddd6ea', clothDark:'#b0a7c6', lower:'#c3b9d6',
    accent:'#c8b878', marks:'#463d5e',
    hairType:null, armStyle:'bare', armTone:-0.09,
    wheel:true,
    pro:{ headR:13, neck:1, torso:27, leg:24, chest:30, hip:25, armW:11.0, armL:26, legW:13, hipSpread:3.2 },
    atk:'hammer', height:78, gameScale:1.8456,  // 78 单位 ×1.8456 ≈ 144px（体型再做 1.2 倍）
  },

  /* ---- 伏黑惠：十种影法术师。深色高专制服 / 黑色刺发 / 无咒纹 ----
     「无咒纹」的查证结果：drawFace() 的第一行就是 if(!ch.eye) return;
     也就是说脸部的一切（眼缝 + ch.marks 咒纹 + 鼻梁 + 颊纹）都只在写了 eye 时才画。
     伏黑惠与宿傩 · 十影共用这一套衣装与色板，区别只在宿傩写了
     eye:'#ff4a4a' 与 marks:'#3c1014'。因此这里刻意省略 eye 与 marks，
     就得到一张完全干净、没有咒纹也没有眼缝的脸 —— 无需新增任何绘制分支。
     （drawFaceMarks 只认 stitches / faceMarks / skull / fangs，与本模型的 marks 无关。） */
  megumi:{
    name:'伏黑惠', tag:'十种影法术 / 深色制服 / 黑刺发 / 无咒纹',
    hair:'#15151f', hairDark:'#07070c', skin:'#e0bfa5', skinDark:'#d6c2b0',
    cloth:'#182238', clothDark:'#0c1220', lower:'#182238',
    accent:'#c8a24a', sash:'#70623d', bandColor:'#8e96a4', cuff:'#0d1524',
    hairType:'spike', spikeLen:0.9, spikeCount:8, spikeBias:0,
    outfit:'school', pattern:'none', armStyle:'sleeve',
    shoe:'sneaker', shoeColor:'#70623d', soleColor:'#20222a',
    weapon:'none', atk:'slash',
    // 与五条悟同一套素体比例（不再单独立 pro）：60 单位 ×1.18 ≈ 71px，身高与五条悟一致
    gameScale:1.18, height:60,
  },

  /* ---- 夏油杰：咒灵操术。深蓝袈裟 / 丸子头 + 单侧刘海 / 绿金田相腰布 / 袴 / 草履 ----
     bun / sideBang / panel / hakama / flipflop 都是本模型新增的可选字段 */
  geto:{
    name:'夏油杰', tag:'咒灵操术 / 深蓝袈裟 / 丸子头 / 右侧刘海',
    hair:'#1b1b24', hairDark:'#08080e',
    hairType:'buzz', bun:true, sideBang:1,
    trapHair:{ count:3, len:1.5, w0:2.15, w1:2.9, angle:0, dx:0, dy:-0.4 },
    skin:'#f0dcc6', skinDark:'#d6bfa6', marks:'#3a2b24',
    cloth:'#2c3049', clothDark:'#191d31', lower:'#2a2e43',
    accent:'#b49cff', sash:'#ad833b',
    outfit:'robe', pattern:'none', armStyle:'sleeve', drapedSleeves:true,
    panel:true, patchworkKesa:true, panelColor:'#314b36', panelLine:'#b78e42',
    shoe:'sneaker', shoeColor:'#f2f3f5', soleColor:'#b99a5e',
    flipflop:true, strapColor:'#8f2b25', pleatedHakama:true,
    weapon:'none', atk:'punch',
    pro:{ headR:12, neck:1, torso:19, leg:16, chest:19, hip:17, armW:6.2, armL:14, legW:9.2, hipSpread:2.45 },
    gameScale:1.18,
  },

  /* ---- 高专夏油杰（只在怀玉篇 · 夏油杰线登场）：只换衣服 ----
     与 gojoHy 同一套写法：高专制服（黑色立领 + 前襟 + 左胸金扣 + 黑裤黑靴），
     发型（丸子头 + 单侧刘海 + 梯形叠片长发）、脸、身材比例全部沿用原本的夏油杰。
     注意要显式去掉袈裟那一套字段（robe / panel / hakama / flipflop）——
     它们都是「有就画」的可选字段，留着就会在制服上再披一层袈裟和草履。
     外观专用 key —— 操作、技能、血条仍然走 geto，不复制一套逻辑 */
  getoHy:{ name:'夏油杰', tag:'高专 / 制服',
    hair:'#1b1b24', hairDark:'#08080e',
    hairType:'buzz', bun:true, sideBang:1,
    skin:'#f0dcc6', skinDark:'#d6bfa6', marks:'#3a2b24',
    cloth:'#303746', clothDark:'#202633', lower:'#303746',
    accent:'#b49cff', collar:'#272e3d', pin:'#c8a24a', cuff:'#202633',
    outfit:'offsetJacket', singleButton:true, hakama:true, darkInnerHakama:true, pattern:'none', armStyle:'sleeve', outfitLine:false,
    shoe:'boot', shoeColor:'#292a2f', soleColor:'#14171c',
    weapon:'none', atk:'punch',
    pro:{ headR:12, neck:1, torso:19, leg:16, chest:19, hip:17, armW:6.2, armL:14, legW:9.2, hipSpread:2.45 },
    gameScale:1.18, height:60,
  },
};


/* ============================================================
   躯干 / 腿 / 手臂 / 头发 / 头（与七人素体同一套，改成按 T 取尺寸）
   ============================================================ */
function torsoPath(c){
  c.beginPath();
  c.rect(-T.chest/2, -T.torso, T.chest, T.torso);
}

function drawInventoryCurse(c, behind){
  const segments = behind
    ? [[-.39,-1.03,.23,.23,-.28,'#735078'],[-.15,-1.14,.23,.18,-.08,'#68466e'],[.14,-1.12,.23,.18,.08,'#64436a'],[.41,-1.05,.23,.19,.24,'#735078'],[.48,-.24,.19,.17,.44,'#68466e'],[-.46,-.19,.16,.16,-.40,'#68466e']]
    : [[-.43,-.16,.14,.13,-.35,'#755079'],[-.30,-.13,.12,.11,-.22,'#825885'],[.43,-.28,.16,.15,-.44,'#755079'],[.25,-.37,.18,.18,-.51,'#815984'],[.04,-.49,.19,.21,-.58,'#8d638e'],[-.16,-.68,.19,.22,-.51,'#906491'],[-.34,-.91,.19,.23,-.31,'#865a87']];
  const w=T.chest, h=T.torso;
  for(const [x,y,rx,ry,angle,light] of segments){
    c.save(); c.translate(x*w,y*h); c.rotate(angle);
    c.fillStyle='#503354';
    c.beginPath(); c.ellipse(0,0,w*rx,h*ry,0,0,Math.PI*2); c.fill();
    c.fillStyle=light;
    c.beginPath(); c.ellipse(-w*rx*.17,-h*ry*.13,w*rx*.77,h*ry*.76,0,0,Math.PI*2); c.fill();
    c.restore();
  }
}

function drawInventoryCurseHead(c){
  // 独立前景层，抬臂和转头时也能看见肩外的脸。
  c.save();
  c.scale(T.chest,T.torso);
  c.translate(.09,.53);
    c.fillStyle='#503354';
    c.beginPath();
    c.moveTo(.42,-1.44);
    c.bezierCurveTo(.41,-1.57,.46,-1.70,.58,-1.72);
    c.bezierCurveTo(.70,-1.76,.84,-1.69,.86,-1.57);
    c.quadraticCurveTo(.88,-1.49,.81,-1.43);
    c.quadraticCurveTo(.64,-1.29,.42,-1.44);
    c.fill();
    c.fillStyle='#946897';
    c.beginPath(); c.ellipse(.64,-1.59,.17,.12,-.15,0,Math.PI*2); c.fill();
    c.fillStyle='#352139';
    c.beginPath(); c.ellipse(.61,-1.60,.046,.028,.2,0,Math.PI*2); c.fill();
    c.beginPath(); c.ellipse(.77,-1.57,.043,.026,.2,0,Math.PI*2); c.fill();
    c.beginPath(); c.ellipse(.69,-1.49,.051,.032,.15,0,Math.PI*2); c.fill();
  c.restore();
}

function drawTorso(c,ch){
  torsoPath(c);
  c.fillStyle=ch.cloth; c.fill();
  c.save();
  torsoPath(c); c.clip();
  c.fillStyle=ch.clothDark; c.globalAlpha=.92;            // 背侧暗面
  c.fillRect(-T.chest*0.5,-T.torso-4,T.chest*0.40,T.torso+8);
  c.fillStyle='#ffffff'; c.globalAlpha=.09;              // 正面受光
  c.fillRect(T.chest*0.14,-T.torso-4,T.chest*0.30,T.torso+8);
  c.fillStyle='#000000'; c.globalAlpha=.34;              // 下摆压暗，和同色裤子分开
  c.fillRect(-T.chest*0.5,-3.2,T.chest,3.2);
  c.restore();
}

/* ============================================================
   腿：矩形长条，平切收口，没有脚
   ============================================================ */
function drawLeg(c,ch,hipY,side,ang,main,dark){
  c.save();
  c.translate(side*T.hipSpread,hipY);
  c.rotate(-ang);
  const w=T.legW, L=T.leg;
  c.beginPath();
  if(ch.pleatedHakama){
    c.rect(-w*.40,L-6,w*.80,6);
  } else if(ch.hakama){
    // 袴：裤腿比腿宽、膝下收口。只换轮廓，骨架尺寸不动
    c.moveTo(-w*0.52,-1); c.lineTo(w*0.52,-1);
    c.lineTo(w*0.82,L*0.66); c.lineTo(w*0.62,L-3.2);
    c.lineTo(-w*0.62,L-3.2); c.lineTo(-w*0.82,L*0.66);
  } else {
    c.rect(-w/2,-1,w,L+1);
  }
  c.fillStyle=main; c.fill();
  c.save(); c.clip();
  c.fillStyle=dark; c.globalAlpha=.95;
  if(ch.hakama && ch.darkInnerHakama){
    // 裤腿最宽处超出常规裤管，内侧阴影从外缘铺满以免露出亮楔。
    const inside=side<0?1:-1;
    c.fillRect(inside<0?-w*.85:w*.18,-2,w*.67,L+6);
    c.fillStyle='#ffffff'; c.globalAlpha=.06;
    c.fillRect(inside<0?w*.18:-w*.50,-2,w*.32,L+6);
  } else {
    c.fillRect(-w/2-1,-2,w*0.38,L+6);
    c.fillStyle='#ffffff'; c.globalAlpha=.06;
    c.fillRect(w*0.18,-2,w*0.32,L+6);
  }
  c.restore();
  // 漏瑚：靴筒 + 暗红鞋底（跟着腿的旋转一起走）
  if(ch.boot){
    c.fillStyle=ch.boot; c.fillRect(-w/2-0.5, L-4.4, w+1, 4.6);
    c.fillStyle=ch.sole; c.fillRect(-w/2-0.5, L-0.8, w+1, 1.0);
    c.fillStyle=hexA('#ffffff',.08); c.fillRect(-w/2-0.5, L-4.4, w+1, 0.8);
  }
  if(ch.wraps){
    c.fillStyle=ch.wraps; c.fillRect(-w*.43,L*.54,w*.86,L*.46);
    c.fillStyle=ch.wrapShade;
    for(let y=L*.57;y<L-3;y+=2.1) c.fillRect(-w*.43,y,w*.86,.55);
  }
  // 编辑器：鞋。仍是同一套矩形语言 —— 腿末一截色块 + 一条鞋底线，不画鞋头曲线
  if(ch.shoe && ch.shoe!=='none'){
    const sc=ch.shoeColor||'#f0f1f4', so=ch.soleColor||'#20222a';
    if(ch.shoe==='boot'){
      c.fillStyle=sc; c.fillRect(-w/2-0.7, L-4.2, w+1.4, 4.4);
      c.fillStyle=hexA('#000000',.26); c.fillRect(-w/2-0.7, L-4.2, w*0.32, 4.4);
      c.fillStyle=so; c.fillRect(-w/2-0.7, L-0.6, w+1.4, 1.0);
    } else if(ch.flipflop){
      // 白袜 + 平底草履：袜筒贴腿、鞋底只比脚大一圈，横带 + 竖绊是人字
      const st=ch.strapColor||so;
      c.fillStyle=sc; c.fillRect(-w*0.52, L-3.0, w*1.04, 3.1);
      c.fillStyle=hexA('#000000',.14); c.fillRect(-w*0.52, L-3.0, w*0.30, 3.1);
      c.fillStyle=so; c.fillRect(-w*0.62, L-0.9, w*1.24, 1.1);
      c.fillStyle=hexA(st,.95);
      c.fillRect(-w*0.54, L-2.3, w*1.08, 0.75);
      c.fillRect(-0.35, L-2.3, 0.70, 1.5);
    } else {
      c.fillStyle=sc; c.fillRect(-w/2-0.7, L-3.4, w+1.4, 3.6);
      c.fillStyle=hexA('#000000',.16); c.fillRect(-w/2-0.7, L-3.4, w*0.32, 3.6);
      c.fillStyle=hexA('#ffffff',.40); c.fillRect(-w/2-0.7, L-3.4, w+1.4, 0.6);
      c.fillStyle=so; c.fillRect(-w/2-0.7, L-0.5, w+1.4, 1.0);
    }
  }
  c.restore();
}

/* ============================================================
   手臂：三种袖型（长袖 / 短袖 / 背心）+ 方块手，全矩形
   ============================================================ */
function drawPleatedSkirt(c,ch,hipY,stride){
  const kesa=ch.patchworkKesa;
  const waist=T.hip*(kesa?.53:.49);
  const hem=Math.max(waist*(kesa?1.24:1.48),T.legW*(kesa?1.26:1.42))+stride*T.leg*(kesa?.18:.24);
  const length=T.leg-(kesa?1.9:2.6)-stride*T.leg*.05;
  c.save();
  c.translate(0,hipY);
  c.fillStyle=ch.lower||ch.cloth;
  c.beginPath();
  c.moveTo(-waist,-1); c.lineTo(waist,-1);
  if(kesa){
    c.quadraticCurveTo(hem*.88,length*.48,hem,length-.65);
    c.quadraticCurveTo(0,length+.60,-hem,length-.65);
    c.quadraticCurveTo(-hem*.88,length*.48,-waist,-1);
  } else {
    for(let i=6;i>=0;i--){
      c.lineTo(hem*(i/3-1),length-(i%2?0:.85));
    }
  }
  c.closePath(); c.fill();
  c.clip();
  const folds=kesa
    ? [[-.75,.25,-.26],[-.12,.10,-.20],[.27,.24,.11],[.76,.12,-.24]]
    : [[-.85,.15,-.21],[-.51,.10,-.16],[-.13,.09,-.25],[.21,.12,.10],[.56,.11,-.18],[.82,.12,.08]];
  for(const [position,width,shadeAmount] of folds){
    c.fillStyle=shade(ch.lower||ch.cloth,shadeAmount);
    c.beginPath();
    c.moveTo(waist*position,-1); c.lineTo(waist*(position+width),-1);
    c.lineTo(hem*(position+width),length+1);
    c.lineTo(hem*position,length+1);
    c.closePath(); c.fill();
  }
  c.restore();
}

function drawArm(c,ch,shX,shY,ang,dark,short,lenMul){
  c.save();
  c.translate(shX,shY);
  c.rotate(-ang);
  const lm=lenMul||1;
  const w=T.armW*(short?0.94:1), L=T.armL*lm;
  const st=ch.armStyle||'sleeve';

  if(ch.drapedSleeves){
    c.fillStyle=dark?shade(ch.cloth,-.24):ch.cloth;
    c.beginPath();
    c.moveTo(-w*.48,-w*.40); c.lineTo(w*.51,-w*.38);
    c.quadraticCurveTo(w*.73,L*.46,w*1.02,L*.91);
    c.quadraticCurveTo(w*.20,L*1.04,-w*.90,L*1.38);
    c.quadraticCurveTo(-w*.65,L*.62,-w*.48,-w*.40);
    c.closePath(); c.fill();
    c.fillStyle=dark?ch.clothDark:shade(ch.cloth,.31);
    c.beginPath();
    c.moveTo(w*.27,L*.19); c.quadraticCurveTo(w*.55,L*.74,w*.87,L*.89);
    c.quadraticCurveTo(-w*.26,L*1.09,-w*.66,L*1.24);
    c.quadraticCurveTo(w*.11,L*.90,w*.54,L*.86);
    c.closePath(); c.fill();
  } else if(ch.wideSleeves){
    c.fillStyle=dark ? shade(ch.cloth,-.34) : ch.cloth;
    c.beginPath();
    c.moveTo(-w*.46,-w*.45); c.lineTo(w*.46,-w*.45);
    c.quadraticCurveTo(w*.62,L*.25,w*.88,L*.73);
    c.lineTo(-w*.79,L*.81); c.quadraticCurveTo(-w*.53,L*.36,-w*.46,-w*.45);
    c.closePath(); c.fill();
    c.fillStyle=dark ? shade(ch.cuff,-.24) : ch.cuff;
    c.fillRect(-w*.45,L*.69,w*.90,L*.32);
  } else if(st==='bare'){
    // 背心：整条手臂裸露。肩头压暗一档，再按角色的 armTone 整体沉一档，
    // 否则浅色皮肤 + 浅色躯干会连成一块板
    const skinTone = ch.armTone ? shade(ch.skin, ch.armTone) : ch.skin;
    c.beginPath(); c.rect(-w/2,-w*0.44,w,L+w*0.44);
    c.fillStyle = dark? shade(skinTone,-0.20) : skinTone; c.fill();
    c.fillStyle = hexA('#000000', dark? .20 : .11);
    c.fillRect(-w/2,-w*0.44,w,w*1.05);
    // 外侧一条暗缝：把手臂从躯干里“切”出来
    c.fillStyle = hexA('#000000',.16);
    c.fillRect(-w/2,-w*0.44,w*0.16,L+w*0.44);
    // 编辑器：肌肉。肱二头肌一块受光 + 遍杀的横向肌纤维
    if(ch.muscle){
      c.fillStyle=hexA('#ffffff',.10);
      c.fillRect(-w*0.30,-w*0.18,w*0.56,L*0.34);
      c.fillStyle=hexA('#000000',.12);
      c.fillRect(-w*0.44,L*0.42,w*0.88,w*0.10);
      if(ch.muscle==='fiber'){
        c.save();
        c.beginPath(); c.rect(-w/2,-w*0.44,w,L+w*0.44); c.clip();
        c.fillStyle=hexA(ch.muscleColor||'#9aa0a8',.30);
        for(let i=-w*0.2;i<L;i+=w*0.52) c.fillRect(-w*0.44,i,w*0.88,w*0.11);
        c.restore();
      }
    }
  } else {
    const cut = st==='short' ? L*0.40 : L*0.60;
    // 深色制服上少提一档，否则袖子会像另一件衣服
    const lift = lum(ch.cloth) < 0.22 ? 0.19 : 0.32;
    c.beginPath(); c.rect(-w/2,-w*0.5,w,cut+w*0.5);
    c.fillStyle = dark? mix(ch.cloth,'#000000',0.50) : tone(ch.cloth,lift);
    c.fill();
    if(ch.cuff){
      c.fillStyle = ch.cuff;
      c.fillRect(-w/2,cut-1.3,w,1.9);
    }
    c.beginPath(); c.rect(-w*0.46,cut-0.4,w*0.92,L-cut+0.5);
    c.fillStyle = dark? shade(ch.skin,-0.24) : ch.skin;
    c.fill();
    if(ch.wraps){
      c.fillStyle=dark ? shade(ch.wraps,-.14) : ch.wraps;
      c.fillRect(-w*.46,cut,w*.92,L-cut);
      c.fillStyle=ch.wrapShade;
      for(let y=cut+1;y<L;y+=1.7) c.fillRect(-w*.46,y,w*.92,.5);
    }
    // 编辑器：袖面图案（网格 T 恤的格线要跟着袖子走，不能只铺躯干）
    if(ch.pattern && ch.pattern!=='none' && !dark){
      c.save();
      c.beginPath(); c.rect(-w/2,-w*0.5,w,cut+w*0.5); c.clip();
      const pc=ch.patternColor||'#f2f4f8';
      if(ch.pattern==='grid'){
        c.strokeStyle=hexA(pc,.30); c.lineWidth=0.5;
        for(let gy=-w*0.5; gy<cut+w*0.5; gy+=2.4){ c.beginPath(); c.moveTo(-w/2,gy); c.lineTo(w/2,gy); c.stroke(); }
        for(let gx=-w/2; gx<w/2; gx+=2.4){ c.beginPath(); c.moveTo(gx,-w*0.5); c.lineTo(gx,cut+w*0.5); c.stroke(); }
      } else if(ch.pattern==='stripe'){
        c.fillStyle=hexA(pc,.26);
        for(let gx=-w/2; gx<w/2; gx+=3.2) c.fillRect(gx,-w*0.5,1.2,cut+w*0.5);
      }
      c.restore();
    }
    // 编辑器：前臂缝合线（一道亮缝 + 深色针脚，和脸同一个语言）
    if(ch.stitches && !dark){
      const M=ch.stitchColor||'#3b2f33';
      const f0=cut+w*0.52, f1=L-w*0.70;
      for(let i=0;i<2;i++){
        const sy=f0+(f1-f0)*i;
        c.strokeStyle=hexA('#ffffff',.40); c.lineWidth=0.8;
        c.beginPath(); c.moveTo(-w*0.42,sy); c.lineTo(w*0.42,sy); c.stroke();
        c.strokeStyle=hexA(M,.52); c.lineWidth=0.45;
        for(let k=0;k<3;k++){
          const sx=-w*0.28+k*w*0.28;
          c.beginPath(); c.moveTo(sx,sy-0.70); c.lineTo(sx,sy+0.70); c.stroke();
        }
      }
    }
  }

  // 手：小方块，和整体矩形语言一致
  const hs=w*0.84;
  if(ch.claw){
    // 编辑器：爪（遍杀）。掌仍是一个小方块，三根爪是三个尖三角
    const cc=ch.clawColor||'#e8e6de';
    c.beginPath(); c.rect(-hs*0.46,L-hs*0.30,hs*0.92,hs*0.56);
    c.fillStyle = dark? shade(ch.skin,-0.30) : shade(ch.skin,-0.14); c.fill();
    for(let i=0;i<3;i++){
      const bx=-hs*0.34+i*hs*0.34;
      c.beginPath();
      c.moveTo(bx-hs*0.13, L+hs*0.16);
      c.lineTo(bx, L+hs*1.45);
      c.lineTo(bx+hs*0.13, L+hs*0.16);
      c.closePath();
      c.fillStyle = dark? shade(cc,-0.30) : cc; c.fill();
    }
  } else {
    c.beginPath(); c.rect(-hs/2,L-hs*0.15,hs,hs);
    c.fillStyle = dark? shade(ch.skin,-0.30) : shade(ch.skin,-0.14); c.fill();
  }
  c.restore();
}

/* ============================================================
   头发：发帽整体包住头骨，发际线压到眉骨以下
   ============================================================ */
const HAIRVOL={
  spike:  {top:1.36, side:1.20, line:0.22},
  slick:  {top:1.15, side:1.11, line:0.20},
  part:   {top:1.28, side:1.18, line:0.24},
  part37: {top:1.24, side:1.16, line:0.24},
  buzz:   {top:1.11, side:1.11, line:0.30},
  bob:    {top:1.30, side:1.22, line:0.22},
  topknot:{top:1.28, side:1.18, line:0.24},
  // 编辑器新增：短发 / 长发 / 低马尾 / 飞机头
  short:  {top:1.17, side:1.12, line:0.27},
  long:   {top:1.20, side:1.14, line:0.26},
  longpony:{top:1.18, side:1.12, line:0.26},
  pomp:   {top:1.56, side:1.06, line:0.32},
  // 编辑器新增：几魂的鬃毛（像兜帽一样从头顶披到胸口）
  mane:   {top:1.32, side:1.16, line:0.30},
};
// 后画上去的发片要补同一套明暗，否则会和发帽之间露出一条亮接缝
function hairShade(c,hair,dark,r){
  const hiA=0.05+lum(hair)*0.19;
  c.save(); c.clip();
  const dg=c.createLinearGradient(-r*1.32,0,r*0.55,0);
  dg.addColorStop(0,hexA(dark,.58));
  dg.addColorStop(1,hexA(dark,0));
  c.fillStyle=dg; c.fillRect(-r*2.2,-r*3,r*4.4,r*6);
  const hg=c.createLinearGradient(r*0.18,0,r*1.36,0);
  hg.addColorStop(0,'rgba(255,255,255,0)');
  hg.addColorStop(1,'rgba(255,255,255,'+hiA.toFixed(3)+')');
  c.fillStyle=hg; c.fillRect(-r*2.2,-r*3,r*4.4,r*6);
  c.restore();
}
function hairCfg(ch){
  return Object.assign({},HAIRVOL[ch.hairType]||HAIRVOL.part,ch.vol||{});
}
function hairCap(c,hy,r,cfg){
  const T=hy-r*cfg.top, X=r*cfg.side, lin=hy-r*cfg.line;
  c.beginPath();
  c.moveTo(-X*0.99, hy+r*0.16);
  c.bezierCurveTo(-X-r*0.14, hy-r*0.52, -r*0.90, T, 0, T);
  c.bezierCurveTo( r*0.90, T, X+r*0.14, hy-r*0.52, X*0.99, hy+r*0.12);
  // 发际线：从鬓角往上收到眉骨，头皮不可能露出来
  c.quadraticCurveTo( r*0.88, hy-r*0.26,  r*0.30, lin);
  c.quadraticCurveTo(-r*0.10, lin+r*0.12, -r*0.58, lin-r*0.02);
  c.quadraticCurveTo(-r*0.98, hy-r*0.32, -X*0.99, hy+r*0.16);
  c.closePath();
}

// ① 脑后层：先于头部绘制，只在头顶和两侧露出一圈，绝不在脸周围围成整圈
function drawHairBack(c,ch,hy,r){
  const cfg=hairCfg(ch);
  const X=r*cfg.side*1.06;
  const dark=ch.hairDark;
  c.fillStyle=ch.hairDark;
  c.beginPath();
  c.moveTo(-X, hy+r*0.26);
  c.bezierCurveTo(-X, hy-r*1.02, -r*0.86, hy-r*(cfg.top+0.06), 0, hy-r*(cfg.top+0.06));
  c.bezierCurveTo( r*0.86, hy-r*(cfg.top+0.06), X, hy-r*1.02, X, hy+r*0.20);
  c.quadraticCurveTo(0, hy+r*0.58, -X, hy+r*0.26);
  c.closePath(); c.fill();

  // 尖发的后层帮子：让发量往两侧再撑出去
  if(ch.hairType==='spike'){
    const n=3, len=(ch.spikeLen||.5)*r*1.18;
    for(let i=0;i<n;i++){
      const a=Math.PI*(1.12+i*0.38);
      const bx=Math.cos(a)*X*0.94, by=hy+Math.sin(a)*r*(cfg.top+0.02)*0.94;
      const dx=bx, dy=by-hy, m=Math.hypot(dx,dy)||1;
      const l=len*(0.78+0.34*Math.abs(Math.sin(i*3.1)));
      const w=r*0.30, px=-dy/m*w, py=dx/m*w;
      c.beginPath();
      c.moveTo(bx+px,by+py);
      c.lineTo(bx+dx/m*l,by+dy/m*l);
      c.lineTo(bx-px,by-py);
      c.closePath();
      c.fillStyle=ch.hairDark; c.fill();
    }
  }

  if(ch.hairType==='bob'){          // 及肩长发
    c.fillStyle=ch.hairDark;
    c.beginPath();
    c.moveTo(-r*1.04, hy-r*0.34);
    c.quadraticCurveTo(-r*1.50, hy+r*0.62, -r*1.12, hy+r*1.14);
    c.lineTo(-r*0.36, hy+r*1.14);
    c.quadraticCurveTo(-r*0.66, hy+r*0.34, -r*0.86, hy-r*0.28);
    c.closePath(); c.fill();
    c.beginPath();
    c.moveTo( r*0.98, hy-r*0.34);
    c.quadraticCurveTo( r*1.42, hy+r*0.56, r*1.04, hy+r*1.02);
    c.lineTo( r*0.46, hy+r*1.02);
    c.quadraticCurveTo( r*0.72, hy+r*0.30, r*0.86, hy-r*0.28);
    c.closePath(); c.fill();
  }
  // 编辑器：长发后层。整块垂到胸前，宽度收在大半个头以内，
  // 先在头之前落，脸永远不会被后发咬掉
  if(ch.hairType==='long'||ch.hairType==='longpony'){
    const len=(ch.hairLen||2.9);
    c.fillStyle=dark;
    c.beginPath();
    c.moveTo(-r*1.02, hy-r*0.30);
    c.bezierCurveTo(-r*1.24, hy+r*0.80, -r*1.16, hy+r*(len*0.72), -r*0.84, hy+r*len);
    c.lineTo(r*0.84, hy+r*len);
    c.bezierCurveTo(r*1.16, hy+r*(len*0.72), r*1.24, hy+r*0.80, r*1.02, hy-r*0.30);
    c.closePath(); c.fill();
    // 后层的明暗：中段一条更深的竖带，读出发束
    c.fillStyle=hexA('#000000',.16);
    c.fillRect(-r*0.22, hy+r*0.20, r*0.30, r*len*0.82);
    c.fillStyle=hexA('#ffffff',.05);
    c.fillRect(r*0.44, hy+r*0.24, r*0.26, r*len*0.78);
  }
  // 编辑器：低马尾（真人）。从颈后扎出，垂在右肩外侧，末端收尖
  if(ch.hairType==='longpony'){
    c.fillStyle=ch.hair;
    c.beginPath();
    c.moveTo(r*0.44, hy+r*0.30);
    c.quadraticCurveTo(r*1.14, hy+r*0.80, r*1.14, hy+r*1.86);
    c.quadraticCurveTo(r*1.12, hy+r*2.44, r*0.78, hy+r*2.60);
    c.lineTo(r*0.64, hy+r*2.36);
    c.quadraticCurveTo(r*0.92, hy+r*2.10, r*0.86, hy+r*1.48);
    c.quadraticCurveTo(r*0.78, hy+r*0.84, r*0.40, hy+r*0.46);
    c.closePath(); c.fill();
    // 靠颈一侧压一档：马尾和背后的长发同色，不压就糊成一块
    c.fillStyle=hexA('#000000',.18);
    c.beginPath();
    c.moveTo(r*0.44, hy+r*0.30);
    c.quadraticCurveTo(r*1.14, hy+r*0.80, r*1.14, hy+r*1.86);
    c.lineTo(r*1.02, hy+r*1.86);
    c.quadraticCurveTo(r*1.00, hy+r*0.86, r*0.34, hy+r*0.44);
    c.closePath(); c.fill();
    // 束发点：一小段更深的环，别做成蝴蝶结
    c.fillStyle=ch.bandColor||shade(dark,0.30);
    c.fillRect(r*0.60, hy+r*0.34, r*0.34, r*0.14);
  }
  // 编辑器：鬃毛后层（几魂）。像兜帽一样从头顶两侧铺开，比肩更宽，
  // 下缘做成一根根发束尖；因为它在躯干之前落下，只会从身体两侧露出来
  if(ch.hairType==='mane'){
    const len=(ch.hairLen||2.6);
    c.fillStyle=dark;
    c.beginPath();
    c.moveTo(-r*0.94, hy-r*0.52);
    c.bezierCurveTo(-r*1.46, hy+r*0.34, -r*1.58, hy+r*(len*0.62), -r*1.30, hy+r*len);
    for(let i=0;i<4;i++){
      const x0=-r*1.30+i*r*0.65;
      c.lineTo(x0+r*0.22, hy+r*(len-0.42));
      c.lineTo(x0+r*0.44, hy+r*len);
    }
    c.bezierCurveTo(r*1.58, hy+r*(len*0.62), r*1.46, hy+r*0.34, r*0.94, hy-r*0.52);
    c.closePath(); c.fill();
    // 竖向发束：后层只压两档，太花会在轮廓上读成一排牙齿
    c.fillStyle=hexA('#000000',.22);
    for(let i=0;i<3;i++){
      const x=-r*1.02+i*r*0.86;
      c.fillRect(x, hy+r*0.10, r*0.16, r*(len-0.30));
    }
    c.fillStyle=hexA('#ffffff',.05);
    c.fillRect(r*0.86, hy+r*0.16, r*0.22, r*(len-0.55));
  }
  // 鹿紫云是双丸子头，后面不需要再拖一束长发
}

// ② 头顶层：发帽 + 类型细节
function drawHair(c,ch,hy,r){
  if(ch.hairType==='long' && ch.miwaFringe){
    c.save();
    c.translate(0,hy); c.scale(r,r);
    c.fillStyle=ch.hairDark;
    c.beginPath();
    c.moveTo(-1.03,.49);
    c.bezierCurveTo(-1.19,-.53,-.98,-1.23,-.28,-1.36);
    c.bezierCurveTo(.58,-1.57,1.12,-.88,1.08,-.06);
    c.quadraticCurveTo(1.05,1.05,1.15,1.95);
    c.quadraticCurveTo(.86,1.65,.76,.47);
    c.lineTo(.88,-.41); c.lineTo(-.81,-.26);
    c.lineTo(-.85,1.45); c.lineTo(-1.10,1.88);
    c.closePath(); c.fill();
    c.fillStyle=ch.hair;
    c.beginPath();
    c.moveTo(-1.04,1.78);
    c.bezierCurveTo(-.94,.67,-1.15,-.53,-.93,-.87);
    c.bezierCurveTo(-.63,-1.55,.38,-1.58,.84,-.92);
    c.quadraticCurveTo(1.07,-.60,.99,.40);
    c.quadraticCurveTo(.97,1.31,1.08,1.77);
    c.quadraticCurveTo(.82,1.41,.84,.37);
    c.quadraticCurveTo(.85,-.32,.70,-.87);
    c.quadraticCurveTo(.77,-.55,.68,-.34);
    c.lineTo(.50,-.32); c.lineTo(.45,-.57);
    c.lineTo(.42,-.31); c.lineTo(-.04,-.20);
    c.lineTo(-.07,-.49); c.lineTo(-.17,-.18);
    c.lineTo(-.49,-.10); c.lineTo(-.50,-.34);
    c.lineTo(-.59,-.07); c.lineTo(-.79,-.02);
    c.quadraticCurveTo(-.84,1.15,-.55,2.02);
    c.quadraticCurveTo(-.91,1.74,-.94,.74);
    c.quadraticCurveTo(-.91,1.51,-1.04,1.78);
    c.closePath(); c.fill();
    c.fillStyle=shade(ch.hair,.19);
    c.beginPath();
    c.moveTo(-.94,-.40);
    c.quadraticCurveTo(-.91,-1.08,-.37,-1.27);
    c.quadraticCurveTo(-.68,-1.01,-.80,-.62);
    c.lineTo(-.87,-.23); c.closePath(); c.fill();
    c.restore();
    return;
  }
  if(ch.hairType==='todoSweep'){
    c.save();c.translate(0,hy);c.scale(r,r);
    c.fillStyle=ch.hairDark;
    c.beginPath();c.moveTo(-.33,-.95);
    c.bezierCurveTo(-.68,-1.25,-.49,-1.74,-.28,-1.55);
    c.bezierCurveTo(-.23,-1.83,.04,-1.82,.12,-1.61);
    c.bezierCurveTo(.37,-1.84,.59,-1.56,.49,-1.38);
    c.quadraticCurveTo(.66,-1.11,.29,-.98);c.closePath();c.fill();
    c.fillStyle=ch.hair;
    c.beginPath();c.moveTo(-1,.30);c.quadraticCurveTo(-1.14,-.78,-.60,-1.01);
    c.quadraticCurveTo(0,-1.32,.60,-1.01);c.quadraticCurveTo(1.10,-.81,1,.30);
    c.lineTo(.84,.14);c.lineTo(.75,-.45);c.quadraticCurveTo(0,-.29,-.75,-.45);
    c.lineTo(-.84,.14);c.closePath();c.fill();
    c.fillStyle=shade(ch.hair,.22);
    for(const offset of [-.51,-.20,.12,.45]){
      c.beginPath();c.moveTo(offset,-.57);c.quadraticCurveTo(offset-.12,-.86,offset*.61,-1.04);
      c.quadraticCurveTo(offset-.02,-.89,offset,-.57);c.fill();
    }
    c.restore();return;
  }
  if(ch.hairType==='naoyaCrop'){
    c.save();
    c.translate(0,hy); c.scale(r,r);
    c.fillStyle=ch.hairDark;
    c.beginPath();
    c.moveTo(-1.04,.16);
    c.quadraticCurveTo(-1.20,-.61,-.85,-.98);
    c.quadraticCurveTo(-.27,-1.45,.39,-1.20);
    c.quadraticCurveTo(.93,-1.04,1.04,-.50);
    c.lineTo(1.10,-.11); c.lineTo(.99,-.19); c.lineTo(.92,.18);
    c.lineTo(.70,-.29); c.lineTo(-.72,-.16); c.lineTo(-.88,.37);
    c.closePath(); c.fill();
    c.fillStyle=ch.hair;
    c.beginPath();
    c.moveTo(-1.12,-.02);
    c.quadraticCurveTo(-1.05,-.78,-.73,-1.04);
    c.quadraticCurveTo(-.30,-1.34,.12,-1.27);
    c.lineTo(.26,-1.20);
    c.quadraticCurveTo(.82,-1.14,.97,-.57);
    c.lineTo(1.08,-.22); c.lineTo(.89,-.34); c.lineTo(.88,-.15);
    c.lineTo(.57,-.46); c.lineTo(.60,-.29);
    c.lineTo(.27,-.56); c.lineTo(.18,.16);
    c.lineTo(.04,-.17); c.lineTo(-.08,.25);
    c.lineTo(-.20,-.23); c.lineTo(-.44,.06);
    c.lineTo(-.40,-.30); c.lineTo(-.69,.21);
    c.lineTo(-.77,-.17); c.lineTo(-.94,.12); c.lineTo(-.93,-.29);
    c.closePath(); c.fill();
    c.fillStyle=shade(ch.hair,.15);
    c.beginPath();
    c.moveTo(-.74,-.87);
    c.quadraticCurveTo(-.37,-1.22,.11,-1.18);
    c.quadraticCurveTo(-.15,-.96,-.25,-.69);
    c.lineTo(-.36,-.82); c.lineTo(-.57,-.52);
    c.lineTo(-.53,-.83); c.closePath(); c.fill();
    c.restore();
    return;
  }
  const cfg=hairCfg(ch);
  const hair=ch.hair, dark=ch.hairDark;
  c.save();

  // 发帽本体，完全盖住头皮
  hairCap(c,hy,r,cfg);
  c.fillStyle=hair; c.fill();

  // 左后压暗 + 右侧受光：全部用渐变，避免出现方形高光块
  // 高光强度跟发色明度走 —— 深色头发上打白光会变成一块灰补丁
  const hiA=0.05+lum(hair)*0.19;
  c.save();
  hairCap(c,hy,r,cfg); c.clip();
  const dg=c.createLinearGradient(-r*1.32,0,r*0.55,0);
  dg.addColorStop(0,hexA(dark,.58));
  dg.addColorStop(1,hexA(dark,0));
  c.fillStyle=dg; c.fillRect(-r*2.2,-r*3,r*4.4,r*6);
  const hg=c.createLinearGradient(r*0.18,0,r*1.36,0);
  hg.addColorStop(0,'rgba(255,255,255,0)');
  hg.addColorStop(1,'rgba(255,255,255,'+hiA.toFixed(3)+')');
  c.fillStyle=hg; c.fillRect(-r*2.2,-r*3,r*4.4,r*6);
  c.restore();

  if(ch.hairType==='spike'){
    const n=ch.spikeCount||6, len=(ch.spikeLen||.5)*r;
    const X=r*cfg.side, TY=r*cfg.top;
    const bias=ch.spikeBias||0;              // 正数 = 整片发梢往前上方倒（前刺）
    for(let i=0;i<n;i++){
      const a=Math.PI*(1.03+(i/(n-1))*0.94);
      const bx=Math.cos(a)*X*0.96;
      const by=hy+Math.sin(a)*TY*0.96;
      const dx=bx, dy=by-hy, m=Math.hypot(dx,dy)||1;
      const l=len*(0.72+0.54*Math.abs(Math.sin(i*2.7)));
      const tx=bx+dx/m*l+bias*r*0.95, ty=by+dy/m*l-bias*r*0.60;
      const w=r*0.31, px=-dy/m*w, py=dx/m*w;
      c.beginPath();
      c.moveTo(bx+px,by+py); c.lineTo(tx,ty); c.lineTo(bx-px,by-py);
      c.closePath();
      c.fillStyle=i%2?hair:shade(hair,-0.05); c.fill();
    }
  }

  if(ch.hairType==='slick'){
    const X=r*cfg.side;
    // 金色背头：顶部压平、整体往后梳，只比发帽高一点点
    c.beginPath();
    c.moveTo(-r*0.92, hy-r*0.58);
    c.bezierCurveTo(-r*0.98, hy-r*1.22, -r*0.64, hy-r*1.48, -r*0.18, hy-r*1.48);
    c.lineTo(r*0.46, hy-r*1.46);
    c.bezierCurveTo(r*0.88, hy-r*1.44, r*1.08, hy-r*1.16, r*1.08, hy-r*0.84);
    c.lineTo(r*0.94, hy-r*0.56);
    c.bezierCurveTo(r*0.54, hy-r*1.02, -r*0.38, hy-r*1.02, -r*0.92, hy-r*0.58);
    c.closePath();
    c.fillStyle=hair; c.fill();
    hairShade(c,hair,dark,r);
    // 后颈甩出的一撮
    c.beginPath();
    c.moveTo(r*1.02, hy-r*0.98);
    c.quadraticCurveTo(r*1.38, hy-r*0.90, r*1.26, hy-r*0.54);
    c.quadraticCurveTo(r*1.12, hy-r*0.78, r*0.94, hy-r*0.74);
    c.closePath(); c.fill();
    c.strokeStyle=hexA(dark,.55); c.lineWidth=1.1; c.lineCap='round';
    for(let i=0;i<2;i++){
      c.beginPath();
      c.moveTo(-r*0.76+i*r*0.30, hy-r*0.32);
      c.bezierCurveTo(-r*0.66+i*r*0.34, hy-r*0.98, r*0.00+i*r*0.36, hy-r*1.36, r*0.82+i*r*0.10, hy-r*1.20);
      c.stroke();
    }
  }

  if(ch.hairType==='part'){
    // 右分：大片斜扫过额头，发梢压到左眉
    c.beginPath();
    c.moveTo(r*0.16, hy-r*1.22);
    c.bezierCurveTo(-r*0.12, hy-r*1.02, -r*0.60, hy-r*0.74, -r*0.98, hy-r*0.30);
    c.lineTo(-r*0.74, hy-r*0.04);
    c.bezierCurveTo(-r*0.52, hy-r*0.52, r*0.02, hy-r*0.90, r*0.34, hy-r*0.94);
    c.closePath();
    c.fillStyle=hair; c.fill();
    // 发梢：三撮尖角压下来，破掉头盔那条直边
    for(let i=0;i<3;i++){
      const bx=-r*0.86+i*r*0.60;
      const tipY=hy-r*(0.02+0.16*Math.abs(Math.sin(i*1.9)));
      c.beginPath();
      c.moveTo(bx-r*0.26, hy-r*0.54);
      c.lineTo(bx-r*0.02, tipY);
      c.lineTo(bx+r*0.24, hy-r*0.58);
      c.closePath();
      c.fillStyle=i===1?hair:shade(hair,0.07);
      c.fill();
    }
    // 分缝
    c.strokeStyle=hexA(dark,.9); c.lineWidth=1.2; c.lineCap='round';
    c.beginPath(); c.moveTo(r*0.16, hy-r*1.20); c.lineTo(r*0.10, hy-r*0.34); c.stroke();
    c.save();
    c.fillStyle=dark; c.globalAlpha=.42;
    c.beginPath();
    c.moveTo(-r*1.16, hy+r*0.10);
    c.quadraticCurveTo(-r*1.22, hy-r*0.70, -r*0.30, hy-r*1.12);
    c.quadraticCurveTo(-r*0.70, hy-r*0.40, -r*0.94, hy+r*0.10);
    c.closePath(); c.fill();
    c.restore();
  }

  if(ch.hairType==='part37'){
    // 三七分：分缝偏左，右七左三，发长和甚尔接近（到耳下）
    const PX=-r*0.30;
    // 左三：短，发际线基本保持在额头上方
    c.beginPath();
    c.moveTo(PX, hy-r*1.08);
    c.bezierCurveTo(-r*0.74, hy-r*1.00, -r*1.00, hy-r*0.64, -r*1.02, hy-r*0.06);
    c.lineTo(-r*0.88, hy+r*0.24);
    c.bezierCurveTo(-r*0.86, hy-r*0.40, PX-r*0.12, hy-r*0.70, PX, hy-r*0.94);
    c.closePath();
    c.fillStyle=hair; c.fill();
    hairShade(c,hair,dark,r);
    // 右七：一大片斜扫下来压过额头
    c.beginPath();
    c.moveTo(PX, hy-r*1.10);
    c.bezierCurveTo(r*0.50, hy-r*1.16, r*1.06, hy-r*0.72, r*1.08, hy-r*0.04);
    c.lineTo(r*0.90, hy+r*0.30);
    c.bezierCurveTo(r*0.88, hy+r*0.06, r*0.52, hy+r*0.10, PX+r*0.08, hy-r*0.54);
    c.closePath();
    c.fillStyle=hair; c.fill();
    hairShade(c,hair,dark,r);
    // 分缝线：一直拉到发际线，才看得出是“分”出来的
    c.strokeStyle=hexA(dark,.88); c.lineWidth=1.1; c.lineCap='round';
    c.beginPath();
    c.moveTo(PX, hy-r*1.10);
    c.quadraticCurveTo(PX+r*0.10, hy-r*0.62, PX+r*0.04, hy-r*0.22);
    c.stroke();
    // 右侧一缕垂到耳下
    c.fillStyle=shade(hair,0.05);
    c.beginPath();
    c.moveTo(r*1.02, hy-r*0.16);
    c.lineTo(r*0.80, hy-r*0.12);
    c.lineTo(r*0.76, hy+r*0.30);
    c.lineTo(r*0.98, hy+r*0.26);
    c.closePath(); c.fill();
  }

  if(ch.hairType==='buzz'){
    // 极短发：紧贴头骨，再加一层更深的发根
    c.save();
    hairCap(c,hy,r,cfg); c.clip();
    c.fillStyle=dark; c.globalAlpha=.30;
    c.fillRect(-r*1.6, hy-r*1.6, r*3.2, r*1.9);
    c.restore();
  }

  if(ch.hairType==='topknot'){
    // 双丸子头：左右各一、对称、更靠外。填色就是发色本身，不加白也不压深，
    // 和发帽是同一个色；只靠轮廓 + 下缘暗面把球读出来
    const BY=hy-r*1.12, BR=r*0.54;
    const BX=[-r*0.92, r*0.92];

    for(const bx of BX){
      // 填色 = hair，一点白都不加
      c.beginPath(); c.arc(bx,BY,BR,0,Math.PI*2);
      c.fillStyle=hair; c.fill();
      c.save();
      c.beginPath(); c.arc(bx,BY,BR,0,Math.PI*2); c.clip();
      // 只给下缘压暗，读成球；上方受光交给发帽原有的明暗，不能比头发更亮
      const g=c.createLinearGradient(bx, BY+BR, bx, BY-BR*0.60);
      g.addColorStop(0,   hexA(dark,.40));
      g.addColorStop(0.62,'rgba(0,0,0,0)');
      g.addColorStop(1,   hexA(dark,.05));
      c.fillStyle=g; c.fillRect(bx-BR, BY-BR, BR*2, BR*2);
      c.restore();
    }
  }

  if(ch.hairType==='bob'){
    // 前侧发绺压住脸颊两侧
    c.fillStyle=hair;
    c.beginPath();
    c.moveTo(-r*1.14, hy-r*0.26);
    c.quadraticCurveTo(-r*1.36, hy+r*0.60, -r*0.92, hy+r*0.96);
    c.quadraticCurveTo(-r*0.98, hy+r*0.26, -r*0.82, hy-r*0.20);
    c.closePath(); c.fill();
    c.beginPath();
    c.moveTo( r*1.08, hy-r*0.30);
    c.quadraticCurveTo( r*1.30, hy+r*0.54,  r*0.90, hy+r*0.88);
    c.quadraticCurveTo( r*0.94, hy+r*0.22,  r*0.80, hy-r*0.24);
    c.closePath(); c.fill();
  }

  // 编辑器：长发前层。两侧鬓发垂到下颌，再补一片斜刘海压过眉骨
  if(ch.hairType==='long'||ch.hairType==='longpony'){
    c.fillStyle=hair;
    for(const s of [-1,1]){
      c.beginPath();
      c.moveTo(s*r*1.02, hy-r*0.56);          // 鬓发从太阳穴起，别只从眉骨往下
      c.quadraticCurveTo(s*r*1.14, hy+r*0.52, s*r*0.74, hy+r*1.02);
      c.lineTo(s*r*0.42, hy+r*0.96);
      c.quadraticCurveTo(s*r*0.72, hy+r*0.40, s*r*0.62, hy-r*0.50);
      c.closePath(); c.fill();
    }
    hairShade(c,hair,dark,r);
    // 斜刘海：右侧长、压到眼线；左侧也要一路盖到鬓发，留一条缝就会在太阳穴
    // 露出一块皮肤方块，读成「贴了块胶布」
    c.beginPath();
    c.moveTo(-r*0.92, hy-r*0.40);
    c.bezierCurveTo(-r*0.24, hy-r*0.70, r*0.46, hy-r*0.52, r*0.96, hy-r*0.04);
    c.lineTo(r*0.64, hy+r*0.10);
    c.bezierCurveTo(r*0.18, hy-r*0.06, -r*0.24, hy-r*0.16, -r*0.66, hy-r*0.06);
    c.closePath();
    c.fillStyle=hair; c.fill();
    hairShade(c,hair,dark,r);
  }

  // 编辑器：飞机头。顶面压平、整体往前上方梳，两侧收得比刺猬头更紧
  if(ch.hairType==='pomp'){
    c.beginPath();
    c.moveTo(-r*0.96, hy-r*0.30);
    c.bezierCurveTo(-r*1.06, hy-r*1.12, -r*0.70, hy-r*1.62, -r*0.08, hy-r*1.58);
    c.lineTo(r*0.44, hy-r*1.62);
    c.bezierCurveTo(r*1.04, hy-r*1.66, r*1.18, hy-r*1.06, r*1.06, hy-r*0.40);
    c.bezierCurveTo(r*0.66, hy-r*0.86, -r*0.30, hy-r*0.90, -r*0.96, hy-r*0.30);
    c.closePath();
    c.fillStyle=hair; c.fill();
    hairShade(c,hair,dark,r);
    // 梳齿：三条后掠的细线
    c.strokeStyle=hexA(dark,.42); c.lineWidth=0.9; c.lineCap='round';
    for(let i=0;i<3;i++){
      c.beginPath();
      c.moveTo(-r*0.70+i*r*0.40, hy-r*0.48);
      c.bezierCurveTo(-r*0.56+i*r*0.42, hy-r*1.08, r*0.00+i*r*0.38, hy-r*1.40, r*0.78+i*r*0.08, hy-r*1.30);
      c.stroke();
    }
  }

  // 编辑器：鬃毛前层（几魂）。两片厚鬓发从太阳穴一路披到胸口，边缘做成发束尖，
  // 中间留出脸 —— 后层已经在躯干下面铺过，这一层只负责“盖在肩膀上”
  if(ch.hairType==='mane'){
    for(const s of [-1,1]){
      c.beginPath();
      c.moveTo(s*r*1.00, hy-r*0.62);
      c.bezierCurveTo(s*r*1.22, hy+r*0.50, s*r*1.06, hy+r*1.24, s*r*0.90, hy+r*1.86);
      c.lineTo(s*r*0.68, hy+r*1.54);
      c.lineTo(s*r*0.58, hy+r*1.92);
      c.lineTo(s*r*0.40, hy+r*1.48);
      c.lineTo(s*r*0.34, hy+r*1.70);
      c.quadraticCurveTo(s*r*0.50, hy+r*0.44, s*r*0.56, hy-r*0.54);
      c.closePath();
      c.fillStyle=hair; c.fill();
      hairShade(c,hair,dark,r);
    }
    // 额前压一条深色发际：不然发帽和前层之间会露出一道亮的接缝
    c.fillStyle=hexA(dark,.34);
    c.fillRect(-r*0.98, hy-r*0.58, r*1.96, r*0.16);
  }

  c.restore();
}

/* ---------------- 头部 ---------------- */
function drawHead(c,ch,hy){
  const r=T.headR*0.96;
  if(T.neck>0){
    c.fillStyle=shade(ch.skin,-0.24);
    c.fillRect(-r*0.30, hy+r*0.42, r*0.60, T.neck+r*0.62);
  }
  // 编辑器：颈环（真人）。画在最后：长发后层会盖住脖子，颈环必须压在发丝之上
  // 长发族（long / longpony）的后层已在 drawFigure 里先画过，这里跳过避免叠色
  if(ch.hairType && ch.hairType!=='long' && ch.hairType!=='longpony' && ch.hairType!=='mane')
    drawHairBack(c,ch,hy,r);
  c.beginPath(); c.arc(0,hy,r,0,Math.PI*2);
  c.fillStyle=ch.skin; c.fill();
  // 极轻的上下明度差：脸不糊成一块，但也不用画五官
  const sg=c.createLinearGradient(0,hy-r,0,hy+r);
  sg.addColorStop(0,'rgba(0,0,0,.13)');
  sg.addColorStop(0.42,'rgba(0,0,0,0)');
  sg.addColorStop(1,'rgba(0,0,0,.14)');
  c.fillStyle=sg;
  c.beginPath(); c.arc(0,hy,r,0,Math.PI*2); c.fill();
  if(ch.hairType) drawHair(c,ch,hy,r);
  drawFace(c,ch,hy,r);
  drawFaceMarks(c,ch,hy,r);
  // 颈环：压在颈根、发丝之上（必须落在下颌线以下，否则会读成嘴）
  if(ch.choker){
    c.fillStyle=ch.choker;
    c.fillRect(-r*0.34, hy+r*1.00, r*0.68, r*0.18);
    c.fillStyle=hexA('#ffffff',.12);
    c.fillRect(-r*0.34, hy+r*1.00, r*0.68, r*0.05);
    c.fillStyle=hexA('#000000',.22);
    c.fillRect(-r*0.34, hy+r*1.14, r*0.68, r*0.04);
  }
  // 编辑器：骨冠（遍杀）。压在头发之上，六根锯齿朝上外张
  if(ch.crest) drawCrest(c,ch,hy,r);
}

/* ============================================================
   脸：只允许极窄的色带，不画眼白瞳孔
   ============================================================ */
function drawFace(c,ch,hy,r){
  if(!ch.eye) return;
  const E=ch.eye, M=ch.marks||'#2a1214';
  // 魔虚罗：按「不要五官」处理——整张脸留空，只靠头和法轮认人
  // 宿傩：眼缝 + 咒纹。窄到只剩一条色带，不构成“五官”
  // 眼缝要压在眼睛的高度上、薄一半——太厚会读成“眉毛”，整张脸就凶错了方向
  c.fillStyle=M;
  c.beginPath();
  c.moveTo(-r*0.80, hy-r*0.05); c.lineTo(-r*0.18, hy+r*0.01);
  c.lineTo(-r*0.20, hy+r*0.11); c.lineTo(-r*0.82, hy+r*0.04);
  c.closePath(); c.fill();
  c.beginPath();
  c.moveTo( r*0.14, hy-r*0.02); c.lineTo( r*0.78, hy-r*0.12);
  c.lineTo( r*0.80, hy-r*0.02); c.lineTo( r*0.16, hy+r*0.09);
  c.closePath(); c.fill();
  // 瞳光：两道极窄的红，压在内眼角
  c.fillStyle=E;
  c.fillRect(-r*0.74, hy-r*0.015, r*0.34, r*0.045);
  c.fillRect( r*0.22, hy-r*0.065, r*0.34, r*0.045);
  // 鼻梁一小竖 + 两颊横纹（横着走，别竖着，竖的会读成胡子）
  c.fillStyle=hexA(M,.90);
  c.fillRect(-r*0.05, hy+r*0.16, r*0.10, r*0.20);
  c.fillRect(-r*0.88, hy+r*0.34, r*0.34, r*0.055);
  c.fillRect( r*0.54, hy+r*0.30, r*0.34, r*0.055);
  if(ch.openChest){
    // 原身：只在下颌多一道，别往两颊加——加满四道就变成猫胡子了
    c.fillStyle=hexA(M,.62);
    for(const s of [-1,1]){
      c.save(); c.scale(s,1);
      c.translate(r*0.30, hy+r*0.62); c.rotate(-0.22);
      c.fillRect(0,-0.6,r*0.34,1.2);
      c.restore();
    }
  }
  // 原身：后脑的“第二张脸”在这个 2.5 头身的正面视角里没有落脚点——
  // 画在轮廓上会穿过头发读成一道疤，画在下颌又会读成一道伤。直接不画。
}

/* ============================================================
   长下摆（原身的白和服）
   ============================================================ */
function drawRobe(c,ch){
  const bw=T.chest/2, hem=T.leg*0.54;
  const wTop=bw*0.94, wBot=bw*1.14;
  c.save();
  c.beginPath();
  c.moveTo(-wTop,-1); c.lineTo(wTop,-1);
  c.lineTo(wBot,hem); c.lineTo(-wBot,hem);
  c.closePath();
  c.fillStyle=ch.cloth; c.fill();
  c.save(); c.clip();
  c.fillStyle=ch.clothDark; c.globalAlpha=.95;         // 背侧暗面
  c.fillRect(-wBot-2,-2, wBot*0.66, hem+4);
  c.fillStyle='#ffffff'; c.globalAlpha=.10;            // 正面受光
  c.fillRect(wBot*0.22,-2, wBot*0.46, hem+4);
  c.fillStyle=hexA('#000000',.18);                     // 中缝
  c.fillRect(-0.7,-2,1.4,hem+2);
  c.fillStyle=hexA('#000000',.34);                     // 下摆压暗，和深色袴咬合
  c.fillRect(-wBot-2, hem-2.4, wBot*2+4, 3.2);
  c.restore();
  c.restore();
}

/* ============================================================
   身上的细节
   ============================================================ */
function drawAccents(c,ch,key){
  key = rigKey(key);                     // 玩家版宿傩 → 走原身的敞开和服
  const h=T.torso, bw=T.chest/2;
  // 编辑器：spec 自带 outfit 时走通用衣装分支；预设角色不填 outfit，保持原作画法
  if(ch.outfit){ drawOutfit(c,ch); return; }
  // 编辑器：赤裸的肌肉躯干（几魂 / 遍杀）。胸肌 + 三排腹肌，全部靠明暗块
  if(ch.muscle) drawMuscle(c,ch);
  if(key==='sukuna'){
    // 立领 + 前襟。之前领口那一块红色三角正好被两道斜线夹住，读成了领带；
    // 改成“立起来的领子 + 领口里透出的一条红线 + 中缝一颗扣”
    // 立领：一块比躯干窄的梯形，压在肩线上
    c.fillStyle=ch.clothDark;
    c.beginPath();
    c.moveTo(-bw*0.50,-h); c.lineTo(bw*0.50,-h);
    c.lineTo(bw*0.38,-h+4.4); c.lineTo(-bw*0.38,-h+4.4);
    c.closePath(); c.fill();
    c.fillStyle=hexA('#ffffff',.10);
    c.fillRect(-bw*0.50,-h,bw,0.9);
    // 领口透光：一条横着的红线，只有一线
    c.fillStyle=hexA(ch.accent,.55);
    c.fillRect(-bw*0.36,-h+3.1,bw*0.72,0.9);
    // 中缝 + 扣
    c.fillStyle=hexA('#000000',.22);
    c.fillRect(-0.6,-h+4.4,1.2,h*0.48);
    c.fillStyle=tone(ch.cloth,.16);
    c.beginPath(); c.arc(0,-h+9.0,1.1,0,Math.PI*2); c.fill();
    // 腰绳
    c.fillStyle='#080d16';
    c.fillRect(-bw,-h*0.40,bw*2,3.0);
    c.fillStyle=hexA('#ffffff',.08);
    c.fillRect(-bw,-h*0.40,bw*2,0.8);
    return;
  }
  if(key==='sukunaTrue'){
    // 敞开的白和服：胸腹整片露到帯，两片衣襟只是压在两侧的窄布
    const vTop=bw*0.56, vBot=bw*0.34;
    const beltY=-h*0.26;
    // 1) 露出来的皮肤
    c.fillStyle=ch.skin;
    c.beginPath();
    c.moveTo(-vTop,-h); c.lineTo(vTop,-h);
    c.lineTo(vBot,beltY); c.lineTo(-vBot,beltY);
    c.closePath(); c.fill();
    // 2) 明暗：锁骨下压暗、胸腹受光、腹部两道横断
    c.fillStyle=hexA('#000000',.14);
    c.fillRect(-vTop,-h,vTop*2,h*0.19);
    c.fillStyle=hexA('#ffffff',.11);
    c.fillRect(-vTop*0.78,-h*0.60,vTop*1.56,h*0.26);
    c.fillStyle=hexA('#000000',.07);
    c.fillRect(-vBot*1.05,-h*0.40,vBot*2.1,1.2);
    c.fillRect(-vBot*1.12,-h*0.29,vBot*2.24,1.2);
    // 3) 咒纹：胸骨一竖，锁骨两笔从胸骨往外下斜，腰侧两道短斜纹
    c.fillStyle=hexA(ch.marks,.85);
    c.fillRect(-0.55,-h*0.88,1.1,h*0.32);
    for(const s of [-1,1]){
      c.save(); c.scale(s,1);
      c.translate(1.0,-h*0.82); c.rotate(0.44);
      c.fillRect(0,-0.5,vTop*0.82,1.0);
      c.restore();
    }
    for(const s of [-1,1]){
      c.save(); c.scale(s,1);
      c.translate(vBot*0.50,-h*0.22); c.rotate(0.50);
      c.fillRect(0,-0.5,1.0,h*0.26);
      c.restore();
    }
    // 4) 两片衣襟压回来
    for(const s of [-1,1]){
      c.fillStyle=ch.cloth;
      c.beginPath();
      c.moveTo(s*bw,-h); c.lineTo(s*vTop,-h);
      c.lineTo(s*vBot,beltY); c.lineTo(s*bw,beltY);
      c.closePath(); c.fill();
      c.strokeStyle=hexA('#000000',.17);
      c.lineWidth=1.0;
      c.beginPath();
      c.moveTo(s*vTop,-h); c.lineTo(s*vBot,beltY);
      c.stroke();
    }
    // 5) 帯：整块白布上唯一的水平分割
    c.fillStyle=ch.sash;
    c.fillRect(-bw,beltY,bw*2,-beltY);
    c.fillStyle=hexA('#ffffff',.10);
    c.fillRect(-bw,beltY,bw*2,1.0);
    c.fillStyle=hexA('#000000',.32);
    c.fillRect(-bw,-1.5,bw*2,1.5);
    // 结：帯正中的一块小方，不要做成下尖的三角——那会读成腰包里塞了东西
    c.fillStyle=mix(ch.sash,'#ffffff',0.16);
    c.fillRect(-bw*0.16,beltY+1.5,bw*0.32,-beltY-3.0);
    c.fillStyle=hexA('#000000',.22);
    c.fillRect(-bw*0.16,beltY+1.5,bw*0.32,0.9);
    return;
  }
  if(key==='mahoraga'){
    // 1) 肩线 + 腰线：宽肩要有上下两个端点，否则就是一个没有尽头的方块
    c.fillStyle=hexA('#000000',.13);
    c.fillRect(-bw,-h,bw*2,1.8);
    c.fillStyle=hexA(ch.marks,.34);
    c.fillRect(-bw,-3.0,bw*2,3.0);
    // 2) 肋骨：三道，从外往内下斜。横平竖直的一排短横会读成“打勾表”，
    //    斜一点才像胸腔
    c.fillStyle=hexA(ch.marks,.40);
    for(const s of [-1,1]){
      c.save(); c.scale(s,1);
      for(let i=0;i<3;i++){
        c.save();
        c.translate(bw*0.46,-h*(0.92-i*0.17));
        c.rotate(0.30);
        c.fillRect(0,-0.8,bw*(0.44-i*0.05),1.6);
        c.restore();
      }
      c.restore();
    }
    // 3) 胸口中线：没有水晶之后，靠一道纵线稳住整块胸板的中心
    c.fillStyle=hexA(ch.marks,.34);
    c.fillRect(-0.7,-h*0.92,1.4,h*0.80);
    // 4) 腰两侧各两道短横
    c.fillStyle=hexA(ch.marks,.42);
    for(const s of [-1,1]){
      c.save(); c.scale(s,1);
      c.fillRect(bw*0.24,-h*0.30,bw*0.30,1.2);
      c.fillRect(bw*0.30,-h*0.14,bw*0.24,1.2);
      c.restore();
    }
    return;
  }
switch(key){
    case 'gojo':                      // 黑紧身短袖 + 腰间藏青绳结
      drawSash(c,ch);
      break;
    case 'yuji': {                    // 深蓝外套 + 红高领 + 金扣
      c.fillStyle=ch.collar;
      c.beginPath();
      c.moveTo(-bw*0.80,-h+0.3); c.lineTo(bw*0.80,-h+0.3);
      c.lineTo(bw*0.64,-h+5.2); c.lineTo(-bw*0.64,-h+5.2);
      c.closePath(); c.fill();
      c.fillStyle=hexA('#000000',.20);
      c.fillRect(-bw*0.64,-h+3.9,bw*1.28,1.4);
      c.strokeStyle=hexA('#93a0c8',.30); c.lineWidth=1.1;
      c.beginPath(); c.moveTo(-bw*0.92,-h+8.4); c.lineTo(bw*0.42,-h*0.46); c.stroke();
      c.fillStyle=ch.pin;
      c.fillRect(bw*0.30,-h+9.4,2.0,2.0);
      break;
    }
    case 'higuruma':                  // 黑西装 + 白衬衫 + 深绿领带
      c.fillStyle=ch.shirt;
      c.beginPath();
      c.moveTo(-bw*0.42,-h+0.3); c.lineTo(bw*0.42,-h+0.3); c.lineTo(0,-h*0.40);
      c.closePath(); c.fill();
      c.fillStyle=ch.tie;
      c.beginPath();
      c.moveTo(-1.55,-h+2.4); c.lineTo(1.55,-h+2.4);
      c.lineTo(1.15,-h*0.44); c.lineTo(-1.15,-h*0.44);
      c.closePath(); c.fill();
      c.fillStyle=ch.pin;
      c.fillRect(bw*0.56,-h+7.4,1.8,1.8);
      break;
    case 'kashimo':                   // 和服交襟 + 深色袴
      c.fillStyle=ch.lower;
      c.fillRect(-bw,-h*0.28,bw*2,h*0.28);
      c.fillStyle=hexA('#ffffff',.55);
      c.beginPath();
      c.moveTo(-bw*0.52,-h+2); c.lineTo(bw*0.26,-h*0.54); c.lineTo(bw*0.06,-h*0.48);
      c.lineTo(-bw*0.70,-h+2); c.closePath(); c.fill();
      break;
    case 'toji':                      // 黑紧身短袖 + 腰间藏青腰带
      drawSash(c,ch);
      break;
    case 'hakari':                    // 白色背心
      c.fillStyle=shade(ch.skin,-0.08);
      c.beginPath();
      c.moveTo(-bw*0.30,-h); c.lineTo(bw*0.30,-h); c.lineTo(0,-h+4.0);
      c.closePath(); c.fill();
      c.fillStyle=hexA('#000000',.10);
      c.fillRect(-bw,-3.2,bw*2,3.2);
      break;
    case 'yuta':                      // 白外套敞开，中间露出青色内层
      c.fillStyle=ch.inner;
      c.beginPath();
      c.moveTo(-bw*0.26,-h); c.lineTo(bw*0.26,-h);
      c.lineTo(bw*0.34,0); c.lineTo(-bw*0.34,0);
      c.closePath(); c.fill();
      c.fillStyle=ch.clothDark;       // 立领
      c.fillRect(-bw*0.56,-h,bw*1.12,2.4);
      c.fillStyle=ch.pin;             // 纽扣
      c.fillRect(bw*0.40,-h+6.2,1.8,1.8);
      break;
  }}


/* ---------------- 武器（七人：刀 / 棒 / 法槌） ---------------- */
const WCFG={
  katana:{len:28,w:2.6,tiltRest:-2.30,tiltWind:0.55,tiltHit:-0.30,blade:'#e6eefa',edge:'#ffffff',grip:'#2a2f3a',guard:7},
  blade: {len:25,w:3.4,tiltRest:-2.24,tiltWind:0.50,tiltHit:-0.25,blade:'#eaf0fa',edge:'#ffffff',grip:'#1b1f28',guard:0},
  staff: {len:22,w:3.6,tiltRest:-2.42,tiltWind:0.44,tiltHit:-0.16,blade:'#8c7d66',edge:'#b7a88c',grip:'#3a332a',guard:0},
  hammer:{len: 8,w:3.6,tiltRest:-0.46,tiltWind:0.34,tiltHit:-0.14,blade:'#d9b070',edge:'#f5dfa8',grip:'#8a6a44',guard:0},
  // 编辑器新增：长枪 / 短匕（仍走同一套细长刃形，只是长度与厚度不同）
  spear: {len:36,w:1.9,tiltRest:-2.36,tiltWind:0.54,tiltHit:-0.22,blade:'#c9d2de',edge:'#ffffff',grip:'#3a2a22',guard:3},
  dagger:{len:12,w:2.2,tiltRest:-2.18,tiltWind:0.46,tiltHit:-0.18,blade:'#e6eefa',edge:'#ffffff',grip:'#1b1f28',guard:4},
};
function drawWeapon(c,ch,shX,shY,ang,tilt){
  const cfg=WCFG[ch.weapon];
  if(!cfg) return;
  const hx=shX+Math.sin(ang)*T.armL, hy=shY+Math.cos(ang)*T.armL;
  c.save();
  c.translate(hx,hy);
  c.rotate(-ang+tilt);
  c.lineCap='butt';
  if(ch.weapon==='hammer'){
    c.strokeStyle=cfg.grip; c.lineWidth=3.0;
    c.beginPath(); c.moveTo(0,-3); c.lineTo(0,cfg.len+4); c.stroke();
    c.fillStyle=cfg.blade;
    c.fillRect(-3.8,cfg.len+2,7.6,6.2);
    c.fillStyle=cfg.edge;
    c.fillRect(-3.8,cfg.len+6.8,7.6,1.3);
  } else if(ch.weapon==='staff'){
    const top=-3, length=cfg.len+10, cap=5;
    c.fillStyle='#a42a32';
    c.fillRect(-cfg.w/2,top,cfg.w,length);
    c.fillStyle='#e2ad45';
    c.fillRect(-cfg.w/2,top,cfg.w,cap);
    c.fillRect(-cfg.w/2,top+length-cap,cfg.w,cap);
    c.fillStyle='#ffe08a';
    c.fillRect(cfg.w*0.15,top,0.7,cap);
    c.fillRect(cfg.w*0.15,top+length-cap,0.7,cap);
  } else {
    c.strokeStyle=(ch.weapon==='katana' && ch.katanaGrip)||cfg.grip; c.lineWidth=3.6;
    c.beginPath(); c.moveTo(0,-3); c.lineTo(0,6); c.stroke();
    if(cfg.guard){
      c.strokeStyle='#2f3542'; c.lineWidth=3;
      c.beginPath(); c.moveTo(-cfg.guard/2,6); c.lineTo(cfg.guard/2,6); c.stroke();
    }
    c.beginPath();
    c.moveTo(-cfg.w/2,7);
    c.lineTo(cfg.w/2,7);
    c.lineTo(cfg.w*0.26,7+cfg.len);
    c.lineTo(-cfg.w*0.26,7+cfg.len);
    c.closePath();
    c.fillStyle=cfg.blade; c.fill();
    c.fillStyle=cfg.edge;
    c.fillRect(cfg.w*0.06,8,cfg.w*0.2,cfg.len-2);
  }
  c.restore();
}

/* ---------------- 腰间绳结（参照角色用） ---------------- */
function drawSash(c,ch){
  const bw=T.chest/2, col=ch.sash||'#2e3c58';
  c.fillStyle=col;
  c.fillRect(-bw,-7.4,bw*2,4.2);
  c.fillRect(-2.0,-3.4,1.6,3.6);
  c.fillRect(0.4,-3.4,1.6,3.6);
  c.beginPath();
  c.moveTo(-2.9,-7.6); c.lineTo(2.9,-7.6);
  c.lineTo(1.6,-3.0); c.lineTo(-1.6,-3.0);
  c.closePath(); c.fill();
}

/* ============================================================
   法轮（魔虚罗）
   ============================================================ */
function drawWheel(c,cy,r,spin){
  c.save();
  c.translate(0,cy);
  c.rotate(spin);
  const R0=r*1.14, R1=r*1.52;

  // 外圈：一道细金环。先垫一层暗，深色背景上才不会发飘
  c.strokeStyle=hexA('#2a2438',.55); c.lineWidth=3.4;
  c.beginPath(); c.arc(0,0,R0,0,Math.PI*2); c.stroke();
  c.strokeStyle=hexA('#c8b878',.95); c.lineWidth=1.9;
  c.beginPath(); c.arc(0,0,R0,0,Math.PI*2); c.stroke();

  for(let i=0;i<8;i++){
    const a=Math.PI/4*i, ca=Math.cos(a), sa=Math.sin(a);
    // 辐条
    c.strokeStyle=hexA('#c8b878',.88); c.lineWidth=1.7;
    c.beginPath(); c.moveTo(ca*R0, sa*R0); c.lineTo(ca*R1, sa*R1); c.stroke();
    // 辐条末端：一小片直刃（不是箭头，箭头会读成“星星”）
    c.save();
    c.translate(ca*R1, sa*R1); c.rotate(a);
    c.fillStyle=hexA('#e6d59a',.90);
    c.beginPath();
    c.moveTo(0,-1.9); c.lineTo(r*0.34,-0.5);
    c.lineTo(r*0.34, 0.5); c.lineTo(0, 1.9);
    c.closePath(); c.fill();
    c.restore();
  }

  // 轮心：一块暗紫 + 一圈金，压住八根辐条的交点
  c.fillStyle=hexA('#332c48',.95);
  c.beginPath(); c.arc(0,0,r*0.30,0,Math.PI*2); c.fill();
  c.strokeStyle=hexA('#c8b878',.85); c.lineWidth=1.4;
  c.beginPath(); c.arc(0,0,r*0.30,0,Math.PI*2); c.stroke();
  c.fillStyle=hexA('#e6d59a',.55);
  c.beginPath(); c.arc(0,0,r*0.10,0,Math.PI*2); c.fill();
  c.restore();
}

/* ============================================================
   姿势
   ============================================================ */
const POSE_KEYS=[
  'legA','legB','armA','armB','armC','armD',
  'yutaWrist','bob','lean','lunge','strike','fx','ap','armFrom','armNow',
  'strike2','armFrom2','armNow2','wheel','wheelBoost',
  /* 魔虚罗 v7 模块专用通道：抬脚 / 裙摆前后甩 / 裙摆开合 / 头倾角 */
  'legLiftA','legLiftB','skirtFlap','skirtBack','headTilt',
];
function blankPose(){const o={};POSE_KEYS.forEach(k=>o[k]=0);return o;}
function blendPose(cur,tgt,k){
  for(const p of POSE_KEYS){
    const t=tgt[p]||0;
    cur[p]=(cur[p]===undefined?t:lerp(cur[p],t,k));
  }
  return cur;
}

/* 关键帧轨道：pts=[[时间, 值, 到达该点用的缓动], ...]，时间递增，两端之外取端点值。
   有了它就能把一条通道单独写出来（手臂什么时候起、什么时候落），
   不用像 attackPose 那样在一堆 if 里算同一个变量。 */
function track(t,pts){
  if(t<=pts[0][0]) return pts[0][1];
  for(let i=0;i<pts.length-1;i++){
    const a=pts[i], b=pts[i+1];
    if(t<b[0]){
      const k=(b[2]||smooth)((t-a[0])/((b[0]-a[0])||1e-6));
      return lerp(a[1],b[1],k);
    }
  }
  return pts[pts.length-1][1];
}

/* ---------------- 通用兜底（给参照角色用） ---------------- */
const ATTACK={
  punch: {wind:2.55, hit:0.50, lunge:9,  lean:0.28},
  slash: {wind:2.78, hit:0.30, lunge:8,  lean:0.26},
  hammer:{wind:3.00, hit:0.72, lunge:6,  lean:0.34},
};
function attackPose(kind,ap){
  const A=ATTACK[kind]||ATTACK.punch;
  const W=0.34,H=0.54,E=0.76;
  let arm=0,lean=0,lunge=0,strike=0;
  if(ap<W){
    const k=easeOut(ap/W);
    arm=A.wind*k; lean=-0.12*k; lunge=-3*k;
  } else if(ap<H){
    const k=easeIn((ap-W)/(H-W));
    arm=lerp(A.wind,A.hit,k);
    lean=lerp(-0.12,A.lean,k);
    lunge=lerp(-3,A.lunge,k);
    strike=k;
  } else if(ap<E){
    const k=(ap-H)/(E-H);
    arm=lerp(A.hit,A.hit*0.92,k);
    lean=lerp(A.lean,A.lean*0.74,k);
    lunge=lerp(A.lunge,A.lunge*0.82,k);
    strike=1;
  } else {
    const k=smooth((ap-E)/(1-E));
    arm=lerp(A.hit*0.92,0,k);
    lean=lerp(A.lean*0.74,0,k);
    lunge=lerp(A.lunge*0.82,0,k);
    strike=1;
  }
  return {armA:arm, armB:-arm*0.38, lean, lunge, strike, armFrom:A.wind, armNow:arm, ap};
}
function idlePose(t){
  const b=Math.sin(t*1.7);
  return {legA:0.02,legB:-0.02,armA:-0.04+b*0.03,armB:0.03-b*0.03,
          bob:b*0.7,lean:0.01,lunge:0,strike:0};
}
function walkPose(ph,rig){
  const m=rig||BASE;
  const p=ph*Math.PI*2*1.5;
  const s=Math.sin(p);
  const spread=Math.abs(s)*0.68;
  return {
    legA:s*0.68, legB:-s*0.68,
    armA:-s*0.55, armB:s*0.55,
    bob:m.leg*(1-Math.cos(spread))-0.35,
    lean:0.07, lunge:0, strike:0,
  };
}

/* ============================================================
   宿傩 / 魔虚罗 各自的动作
   ------------------------------------------------------------
   三个人都不是套通用那套：步态的频率、上身压多少、手臂摆不摆、
   攻击分几段，全部单独写。参数里的正负号约定：
     armA = 右手（画面右侧那条），armB = 左手；ang>0 表示手往 +x 方向甩
     legA = 右腿，legB = 左腿
   ============================================================ */

/* ---------------- 宿傩 · 十影 ---------------- */
// 走：步幅比七人大，手臂几乎不摆（他是背着手走的），上身压得很低，
// 端点处用 pow 做滞留，落地那一下才有重量
function walkSukuna(ph,rig){
  const p=ph*Math.PI*2*1.45;
  const s=Math.sin(p);
  const ss=Math.sign(s)*Math.pow(Math.abs(s),0.72);
  return {
    legA: ss*0.72, legB: -ss*0.72,
    armA: -ss*0.20, armB: ss*0.26,
    armC: 0, armD: 0,
    bob:  rig.leg*(1-Math.cos(Math.abs(ss)*0.74))*1.05 - 0.75,
    lean: 0.11 + s*0.018,
    lunge: 0, strike: 0,
  };
}
// 攻：先把刀抽到身后（手走到 -1.45），然后一文字横斩抬到 2.3。
// 中间那段用 easeIn，前 40% 几乎不动、最后几帧一口气扫过去
function atkSukuna(ap){
  const arm  = track(ap,[[0,0],[0.30,-1.45,easeOut],[0.44,2.30,easeIn],[0.68,2.02,smooth],[1,0,smooth]]);
  const back = track(ap,[[0,0],[0.30,0.62,easeOut],[0.44,-0.58,easeIn],[0.68,-0.46,smooth],[1,0,smooth]]);
  const lean = track(ap,[[0,0],[0.30,-0.16,easeOut],[0.44,0.32,easeIn],[0.68,0.26,smooth],[1,0,smooth]]);
  const lunge= track(ap,[[0,0],[0.30,-2.6,easeOut],[0.44,11.5,easeIn],[0.68,9.0,smooth],[1,0,smooth]]);
  const bob  = track(ap,[[0,0],[0.30,-1.0,easeOut],[0.44,0.7,easeIn],[0.68,0.4,smooth],[1,0,smooth]]);
  const la   = track(ap,[[0,0],[0.30,-0.18,easeOut],[0.44,0.36,easeIn],[0.68,0.30,smooth],[1,0,smooth]]);
  return {
    armA:arm, armB:back, legA:la, legB:-la,
    bob, lean, lunge,
    strike: track(ap,[[0,0],[0.35,1,easeIn],[0.52,0.92],[0.90,0,smooth]]),
    fx:     track(ap,[[0,0],[0.36,0.2],[0.44,1,easeIn],[0.56,0.7],[0.66,0,smooth]]),
    armFrom:-1.45, armNow:arm, ap,
  };
}

/* ---------------- 宿傩 · 原身 ---------------- */
// 走：四臂。后排本来就在外侧张开 58°，只在这个基础上小幅跟着摆——
// 所以四条手臂是“淌”过去的，不会整齐地同时甩，也不会收回身前糊成一条
function walkSukunaTrue(ph,rig){
  const p=ph*Math.PI*2*1.30;
  const s=Math.sin(p), sr=Math.sin(p-0.62);
  const ss=Math.sign(s)*Math.pow(Math.abs(s),0.78);
  return {
    legA: ss*0.64, legB: -ss*0.64,
    armA: -ss*0.24, armB: ss*0.26,
    armC: -1.02 + sr*0.20, armD: 1.02 - sr*0.20,
    bob:  rig.leg*(1-Math.cos(Math.abs(ss)*0.62))*1.15 - 1.05,
    lean: 0.09 + s*0.020,
    lunge: 0, strike: 0,
  };
}
// 攻：贴身体的前排两条猛地向两侧张开到肩高，再砸下去；后排两条只收一下、
// 随即回位——它们全程停在外侧，落招那一帧四只手才都留在画面里。
// 前排峰值压在 85°（不过水平），否则小尺寸下会变成一条横杠压在脸上
function atkSukunaTrue(ap){
  const fA = track(ap,[[0,-0.06],[0.30, 1.42,easeOut],[0.44,1.48,smooth],[0.58,-0.10,easeIn],[0.80,-0.04,smooth],[1,-0.06,smooth]]);
  const fB = track(ap,[[0, 0.06],[0.30,-1.42,easeOut],[0.44,-1.48,smooth],[0.58, 0.10,easeIn],[0.80, 0.04,smooth],[1, 0.06,smooth]]);
  const cA = track(ap,[[0,-1.02],[0.28,-0.78,easeOut],[0.46,-0.74,smooth],[0.62,-1.04,easeIn],[0.84,-0.98,smooth],[1,-1.02,smooth]]);
  const cD = track(ap,[[0, 1.02],[0.28, 0.78,easeOut],[0.46, 0.74,smooth],[0.62, 1.04,easeIn],[0.84, 0.98,smooth],[1, 1.02,smooth]]);
  const lean = track(ap,[[0,0],[0.30,-0.14,easeOut],[0.46,0.30,easeIn],[0.70,0.24,smooth],[1,0,smooth]]);
  const lunge= track(ap,[[0,0],[0.30,-3.4,easeOut],[0.46,13.0,easeIn],[0.70,10.0,smooth],[1,0,smooth]]);
  const bob  = track(ap,[[0,0],[0.30,-1.6,easeOut],[0.46,1.8,easeIn],[0.70,1.2,smooth],[1,0,smooth]]);
  const la   = track(ap,[[0,0],[0.30,-0.24,easeOut],[0.46,0.40,easeIn],[0.70,0.34,smooth],[1,0,smooth]]);
  return {
    armA:fA, armB:fB, armC:cA, armD:cD, legA:la, legB:-la,
    bob, lean, lunge,
    strike:  track(ap,[[0,0],[0.36,1,easeIn],[0.54,0.90],[0.90,0,smooth]]),
    strike2: track(ap,[[0,0],[0.28,0.24],[0.46,0.10],[0.70,0.18],[0.94,0,smooth]]),
    fx:      track(ap,[[0,0],[0.38,0.2],[0.46,1,easeIn],[0.58,0.65],[0.68,0,smooth]]),
    armFrom:1.48, armNow:fA, armFrom2:-0.78, armNow2:cA, ap,
  };
}

/* ---------------- 魔虚罗 ----------------
   动作数值全部取自「魔虚罗-三态演出v7」：小步幅（腿摆 ±0.23）+ 抬脚 0.95，
   上身靠 lunge 换重心把步子读出来 —— 腿摆大了会顶穿 13 条破布裙，
   这正是 v7 演出里刻意压住的地方。 */
// 走：慢、沉，一个循环 1.28 秒（演出里 mt/1.28）
function walkMahoraga(ph){
  const p=ph*Math.PI*2;
  const s=Math.sin(p), c=Math.cos(p), ac=Math.abs(c);
  return {
    legA: 0.05 + s*0.23, legB: -0.05 - s*0.23,
    legLiftA: Math.max(0,  s)*0.95,
    legLiftB: Math.max(0, -s)*0.95,
    armA: 0.265 + 0.075*Math.sin(p+Math.PI),
    armB: -0.13 + 0.050*s,
    bob: 1.15*ac - 0.15,                 // 演出里 bob 正=上抬，游戏这边正=下沉
    lean: 0.055 + ac*0.012,
    lunge: s*2.20,                       // 腿被裙子盖住，靠上身换重心把步子读出来
    strike: 0,
    skirtBack: 1.0,
    skirtFlap: -s,                       // 反相：身体往左，裙摆往右甩
    headTilt: -0.02 + s*0.018,
    wheelBoost: 0.25,
  };
}
// 攻：八握剑·落。起手占 40%（极慢）→ 砸落只占 12% → 压在低位喘到 76% → 缓慢回正。
// 和 RIG 旧版的区别：双臂反向对开（尖刺臂举天、另一条沉到身后），砸下来是垂直落，
// 砸完不起身。关键帧时间轴与 RIG 的 atkMahoraga 一致，0.52 就是砸到底。
function atkMahoraga(ap){
  const u = ap;
  const arm = track(u,[[0,0.265],[0.40,2.95,easeOut],[0.52,0.16,easeIn],
                       [0.60,0.11],[0.76,0.19,smooth],[1,0.265,smooth]]);
  const back= track(u,[[0,-0.12],[0.40,-2.55,easeOut],[0.52,-0.02,easeIn],
                       [0.76,-0.11,smooth],[1,-0.12,smooth]]);
  const lean= track(u,[[0,0.014],[0.40,-0.20,easeOut],[0.52,0.34,easeIn],
                       [0.76,0.24,smooth],[1,0.014,smooth]]);
  const lunge= track(u,[[0,0],[0.40,-4.5,easeOut],[0.52,9.2,easeIn],
                        [0.76,7.0,smooth],[1,0,smooth]]);
  const up  = track(u,[[0,0],[0.40,2.0,easeOut],[0.52,-4.2,easeIn],
                       [0.62,-3.3],[0.76,-3.6,smooth],[1,0,smooth]]);
  const la  = track(u,[[0,0.03],[0.40,0.15,easeOut],[0.52,-0.27,easeIn],
                       [0.76,-0.22,smooth],[1,0.03,smooth]]);
  return {
    armA:arm, armB:back, legA:la, legB:-la,
    legLiftA:0, legLiftB:0,
    bob: -up,                            // up 是模块方向（正=上抬）
    lean, lunge,
    skirtBack: track(u,[[0,0],[0.40,-0.8,easeOut],[0.52,1.8,easeIn],[0.70,0.6],[1,0,smooth]]),
    skirtFlap: 0,
    headTilt: track(u,[[0,0],[0.40,-0.06,easeOut],[0.52,0.15,easeIn],
                      [0.76,0.10,smooth],[1,0,smooth]]),
    strike: track(u,[[0,0],[0.45,1,easeIn],[0.60,0.85],[0.92,0,smooth]]),
    fx:     track(u,[[0,0],[0.46,0.25],[0.54,1,easeIn],[0.68,0.6],[0.78,0,smooth]]),
    // 残影只在砸落那一下出现（演出里 u 在 0.44~0.62 才把起手角钉在 2.95）
    armFrom: (u>0.44 && u<0.62) ? 2.95 : arm, armNow:arm, ap,
    wheelBoost: track(u,[[0,0.25],[0.40,0.4],[0.50,3.4,easeIn],[0.78,0.9,smooth],[1,0.25,smooth]]),
  };
}

/* ---------------- 分派 ---------------- */
const WALK_OF={sukuna:walkSukuna, sukunaTrue:walkSukunaTrue, mahoraga:walkMahoraga};
const ATK_OF ={sukuna:atkSukuna,  sukunaTrue:atkSukunaTrue,  mahoraga:atkMahoraga};
function walkOf(key,ph,rig){ return (WALK_OF[rigKey(key)]||walkPose)(ph,rig); }
function atkOf(key,ap){ return (ATK_OF[rigKey(key)]||function(a){return attackPose(CHARS[key].atk,a);})(ap); }
function idleOf(key,t){
  if(key==='gojo'||key==='gojoHy'||key==='gojoSwim'){
    const phase=(t||0)*1.85,sway=Math.sin(phase-.48);
    const pose=blankPose();
    delete pose.ap;
    pose.gojoBreath=Math.sin(phase);
    pose.armA=.05+.022*sway;
    pose.armB=-.05-.0215*Math.sin(phase-.62);
    return pose;
  }
  key = rigKey(key);                     // 玩家版宿傩 → 复用原身的四臂张开待机
  if(key==='sukunaTrue'){
    const b=Math.sin(t*1.55);
    return {legA:0.02,legB:-0.02,armA:-0.06+b*0.025,armB:0.06-b*0.025,
            armC:-1.02+b*0.035,armD:1.02-b*0.035,
            bob:b*0.8,lean:0.02,lunge:0,strike:0};
  }
  if(key==='mahoraga'){
    /* v7 演出里的待机：法轮缓转、呼吸 1.15 一个来回、头微微左右晃 */
    const b=Math.sin(t*1.15);
    return {legA:0.03,legB:-0.03,
            armA:0.265+b*0.024, armB:-0.12-b*0.015,
            legLiftA:0, legLiftB:0,
            bob:-(b*0.62-0.2), lean:0.014+b*0.004, lunge:0, strike:0,
            skirtBack:0, skirtFlap:0,
            headTilt:Math.sin(t*0.62)*0.022,
            wheelBoost:0.25};
  }
  if(key==='sukuna'){
    const b=Math.sin(t*1.45);
    return {legA:0.02,legB:-0.02,armA:-0.03+b*0.02,armB:0.03-b*0.02,
            bob:b*0.5,lean:0.03,lunge:0,strike:0};
  }
  return idlePose(t);
}

/* 竖幅立绘（选人界面 / 乱斗编成 / 战绩卡 / 剧情卡）专用的待机。
   原身那套待机把上面两条臂张到 ±1.02 弧度，读起来才像「四只手」，
   所以这里不把手臂放下来（试过 0.62 弧度，四臂会糊成一整块「披风」），
   而是把呼吸放慢、重心起伏减小，更像立绘而不是战斗待机；
   宽度问题交给下面的 poseBox + drawSelActor 里的等比兜底。 */
function portraitIdle(key,t){
  const k = rigKey(key);
  if(k==='sukunaTrue'){
    const b=Math.sin(t*0.92), c=Math.sin(t*0.92+1.05);
    return {legA:0.03,legB:-0.03,
            armA:-0.08+b*0.022, armB:0.08-b*0.022,
            armC:-1.02+c*0.030, armD:1.02-c*0.030,
            bob:b*0.45,lean:0.015,lunge:0,strike:0};
  }
  return idleOf(key,t);
}

/* 竖幅立绘的外框：把待机姿势按 3 倍画进一张离屏画布，量一遍不透明像素的包围盒。
   立绘画布是窄高的，按身高定标之后四臂角色会左右顶出去被裁掉；
   而且剪影不一定左右对称（伏黑甚尔的天逆鉾、乙骨的刀都只长在一边），
   所以中轴两侧各自量一份：l 是原点左边的宽度、r 是右边，r 超过半宽就先挪正再缩。
   每个角色只量一次，结果缓存。 */
const POSE_BOX = {};
function poseBox(key, force){
  if (!force && POSE_BOX[key]) return POSE_BOX[key];
  const hFallback = heightOf(CHARS[key] || {});
  let box = { l: 13, r: 13, w: 26, h: hFallback };
  try {
    const S = 3, CW = 380, CH2 = 380;      // 3 倍画布：要装得下四臂张开 + 及腰的长度，别把包围盒裁掉
    const BASE_Y = CH2 - 60;               // 脚底
    const cv = document.createElement('canvas');
    cv.width = CW; cv.height = CH2;
    const c = cv.getContext('2d');
    c.translate(CW / 2, BASE_Y);
    c.scale(S, S);
    T = rigOf(CHARS[key] || {});
    const p = portraitIdle(key, 0);
    p.noShadow = true;
    drawFigure(c, key, null, p);
    const d = c.getImageData(0, 0, CW, CH2).data;
    let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
    for (let y = 0; y < CH2; y++) {
      for (let x = 0; x < CW; x++) {
        if (d[(y * CW + x) * 4 + 3] > 8) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 > x0) {
      box = {
        l: (CW / 2 - x0) / S,
        r: (x1 - CW / 2) / S,
        w: (x1 - x0 + 1) / S,
        h: (y1 - y0 + 1) / S,
      };
    }
  } catch (e) { }
  return (POSE_BOX[key] = box);
}

/* 立绘落地用的缩放 / 水平偏移：
   按身高定标之后，如果剪影一侧顶出画布，就先把中轴挪正，再按需等比缩小。
   返回 { s: 相对 sc*gs 的额外倍率, dx: 以单位计的横向偏移 } */
function fitPortrait(key, sc, gs, w){
  const bx = poseBox(key);
  const S0 = sc * gs;
  const halfLimit = w * 0.5 * 0.88;        // 左右各留 12% 的边
  if (Math.max(bx.l, bx.r) * S0 <= halfLimit) return { s: 1, dx: 0 };
  const dx = (bx.l - bx.r) * 0.5;          // 先让剪影水平居中
  const half = (bx.l + bx.r) * 0.5;
  const lim = halfLimit / S0;
  return { s: half > lim ? lim / half : 1, dx };
}

/* ============================================================
   整体绘制
   ============================================================ */
/* 挥击残影：一段收尖的圆弧。
   三个坑：
   ① 弧长不封顶 → 从 -1.45 扫到 2.3 就是一块红布；这里最多拖 109°
   ② 线太粗 → 之前 7 单位，读成一根红管子；改成三根细线叠出收尖
   ③ 画在手臂之后 → 把躯干整个盖住；改成在手臂之前落 */
function drawTrail(c,ch,shX,shY,from,now,fade,radMul){
  if(fade<=0.01) return;
  const f=Math.min(1,fade);
  const span=1.30;
  let a0=from, a1=now;
  const dir=a1>=a0?1:-1;
  if(Math.abs(a1-a0)>span) a0=a1-dir*span;
  const rad=(T.armL+4)*(radMul||1);
  c.save();
  c.translate(shX,shY);
  c.lineCap='round';
  // 分四段画，越靠近手越亮：尾巴不能和刃口一个亮度，否则整条就是一个红圈
  const N=4;
  for(let seg=0;seg<N;seg++){
    const t0=a0+(a1-a0)*(seg/N), t1=a0+(a1-a0)*((seg+1)/N);
    const kf=(0.26+0.74*((seg+1)/N))*f;
    const sa=Math.PI/2-t0, ea=Math.PI/2-t1;
    const ccw=ea<sa;
    for(let i=0;i<2;i++){
      c.beginPath();
      c.arc(0,0,rad-i*2.4,sa,ea,ccw);
      c.strokeStyle=hexA(ch.accent,(0.36-i*0.13)*kf);
      c.lineWidth=(3.4-i*0.95)*(radMul||1);
      c.stroke();
    }
  }
  // 刃口：贴着手的最后一段白亮
  const saW=Math.PI/2-(a0+(a1-a0)*0.80), eaW=Math.PI/2-a1;
  c.beginPath();
  c.arc(0,0,rad+1.2,saW,eaW,eaW<saW);
  c.strokeStyle=hexA('#ffffff',0.58*f);
  c.lineWidth=1.1*(radMul||1);
  c.stroke();
  c.restore();
}
/* 命中火花：fx 是 0..1 的强度，各人自己控制什么时候亮、亮多久 */
// 拳头外的爆点：位置要落在手的外沿，不能压在手心（否则读成一块血迹）
function drawBurst(c,ch,shX,shY,pose,radMul){
  const k=pose.fx||0;
  if(k<=0.02) return;
  const a=pose.armNow||0;
  const L=(T.armL+7)*(radMul||1);
  const px=shX+Math.sin(a)*L, py=shY+Math.cos(a)*L;
  c.save();
  c.translate(px,py);
  c.strokeStyle=hexA('#ffffff',k*0.85);
  c.lineWidth=1.3; c.lineCap='round';
  for(let i=0;i<5;i++){
    const ang=i*Math.PI*2/5+0.6;
    const r0=2.0+k*1.6, r1=4.6+k*6.0;
    c.beginPath();
    c.moveTo(Math.cos(ang)*r0,Math.sin(ang)*r0);
    c.lineTo(Math.cos(ang)*r1,Math.sin(ang)*r1);
    c.stroke();
  }
  c.beginPath(); c.arc(0,0,1.1+k*2.1,0,Math.PI*2);
  c.fillStyle=hexA(ch.accent,k*0.9); c.fill();
  c.restore();
}

/* ============================================================
   漏瑚专用部件：斗篷（墨点）、白色毛领、火山口、单眼脸
   全部沿用同一套「平涂 + 矩形」语言，不引入描边 / 渐变
   ============================================================ */
// 斗篷上的墨点（与斗篷同坐标系；避开中缝、毛领和手臂）
const JOGO_SPOTS = [
  [-10.2, -11.2, 1.8], [-5.4, -10.0, 1.4], [3.8, -10.4, 1.6], [8.8, -10.2, 1.4],
  [-9.4, -6.2, 1.7], [-4.6, -3.4, 1.3], [3.4, -5.6, 1.4], [8.0, -3.0, 1.9],
];
function jogoCape(c,ch){
  const top=-T.torso*0.96, bot=T.leg*0.42;
  const wTop=T.chest*0.54, wBot=T.chest*0.80, gap=2.4;
  const panel=(s)=>{
    c.beginPath();
    c.moveTo(s*wTop, top);
    c.lineTo(s*gap, top);
    c.lineTo(s*gap, bot);
    c.lineTo(s*wBot, bot);
    c.closePath();
  };
  // 两片开襟，中间留一道缝（不画整块布，才看得出是外套）
  c.fillStyle=ch.cape; panel(-1); c.fill(); panel(1); c.fill();
  c.save();
  // 两片都要进同一条路径里再 clip —— 分两次 beginPath 会把左襟的子路径冲掉，
  // 结果只有右襟有裁剪区，左襟的暗面和墨点全被裁没
  c.beginPath();
  c.moveTo(-wTop, top); c.lineTo(-gap, top); c.lineTo(-gap, bot); c.lineTo(-wBot, bot); c.closePath();
  c.moveTo( wTop, top); c.lineTo( gap, top); c.lineTo( gap, bot); c.lineTo( wBot, bot); c.closePath();
  c.clip();
  c.fillStyle=ch.capeDark; c.globalAlpha=.9;
  c.fillRect(-wBot-2, top, (wBot-gap)*0.52, bot-top);        // 左襟背光
  c.fillStyle='#ffffff'; c.globalAlpha=.10;
  c.fillRect(gap+(wBot-gap)*0.42, top, (wBot-gap)*0.42, bot-top);   // 右襟受光
  c.globalAlpha=1;                                            // 复位，否则下面三层都只剩一成不透明度
  c.fillStyle=hexA('#000000',.30);
  c.fillRect(-wBot-2, bot-2.6, wBot*2+4, 3.2);               // 下摆压暗
  c.fillStyle=hexA('#000000',.22);
  c.fillRect(gap-0.8, top, 1.6, bot-top);                    // 中缝
  // 墨点
  c.fillStyle=ch.spot;
  for(const [x,y,r] of JOGO_SPOTS){
    c.beginPath(); c.ellipse(x, y, r, r*0.86, 0, 0, Math.PI*2); c.fill();
  }
  c.restore();
}
function jogoFur(c,ch){
  const blobs=[
    [-11.2,-17.2,3.1],[-7.6,-18.0,3.5],[-3.6,-18.4,3.8],[0,-18.5,3.9],
    [3.6,-18.4,3.8],[7.6,-18.0,3.5],[11.2,-17.2,3.1],
    [-6.0,-15.2,3.0],[0,-14.6,3.6],[6.0,-15.2,3.0],
  ];
  c.beginPath();
  for(const [x,y,r] of blobs) c.ellipse(x,y,r,r*0.92,0,0,Math.PI*2);
  c.fillStyle=ch.fur; c.fill();
  c.save(); c.clip();
  c.fillStyle=hexA('#000000',.18); c.fillRect(-15,-14.8,30,5.2);     // 领口下缘暗部
  c.fillStyle=hexA('#ffffff',.30); c.fillRect(-13,-21.8,26,1.6);     // 顶部提亮
  c.strokeStyle=hexA(ch.furDark,.55); c.lineWidth=.5; c.lineCap='round';
  for(const [x,y,len] of [[-8,-14.6,2.0],[-2,-13.8,2.2],[4,-14.6,1.8],[9,-14.8,2.0]]){
    c.beginPath(); c.moveTo(x,y); c.lineTo(x+len*.5,y+1.8); c.stroke();
  }
  c.restore();
}
function jogoFace(c,ch,hy,r){
  const E=ch.eye||'#e9b23c', M=ch.marks||'#2a1712';
  // 眼带：水平居中（原来 -0.66r → +0.44r 是偏左的），厚度压到 0.13r；上眼睑压在它上沿
  c.fillStyle=E;
  c.fillRect(-r*0.55, hy-r*0.065, r*1.10, r*0.13);
  c.fillStyle=hexA(M,.92);
  c.fillRect(-r*0.58, hy-r*0.120, r*1.16, r*0.055);
  // 两颊闭眼短带
  c.fillStyle=hexA(M,.72);
  c.fillRect(-r*0.80, hy+r*0.30, r*0.30, r*0.055);
  c.fillRect( r*0.48, hy+r*0.30, r*0.30, r*0.055);
  // 鼻梁细竖 + 嘴横带
  c.fillStyle=hexA(M,.55);
  c.fillRect(-r*0.045, hy+r*0.14, r*0.09, r*0.17);
  c.fillStyle=hexA(M,.80);
  c.fillRect(-r*0.26, hy+r*0.52, r*0.50, r*0.055);
}
function jogoVolcano(c,ch,hy,r){
  const topY=hy-r*1.32, botY=hy-r*0.58;
  const wBot=r*0.86, wTop=r*0.40;
  // 锥体：底宽顶窄的梯形
  c.beginPath();
  c.moveTo(-wBot, botY); c.lineTo(wBot, botY);
  c.lineTo(wTop, topY); c.lineTo(-wTop, topY);
  c.closePath();
  c.fillStyle=ch.volcano; c.fill();
  c.save(); c.clip();
  c.fillStyle=ch.volcanoDark; c.globalAlpha=.95;
  c.fillRect(-wBot-1, topY-1, wBot*0.52, botY-topY+2);          // 左侧暗面
  c.fillStyle='#ffffff'; c.globalAlpha=.06;
  c.fillRect(wBot*0.18, topY-1, wBot*0.46, botY-topY+2);         // 右侧受光
  c.restore();
  // 顶沿 + 火山口 + 熔岩
  c.beginPath(); c.ellipse(0, topY, wTop, r*0.14, 0, 0, Math.PI*2);
  c.fillStyle=ch.volcanoDark; c.fill();
  c.beginPath(); c.ellipse(0, topY, wTop*0.72, r*0.095, 0, 0, Math.PI*2);
  c.fillStyle='#121014'; c.fill();
  c.beginPath(); c.ellipse(0, topY+r*0.012, wTop*0.38, r*0.045, 0, 0, Math.PI*2);
  c.fillStyle=ch.accent; c.fill();
}
// 两侧的「耳塞」：参考图这里是两块褐色塞子，端面朝前贴在脸侧，
// 不是向外斜着长、口子还亮着熔岩的小火山。
// 画成一截短圆柱的正面：柱体 + 内侧暗面 + 端面 + 中心小凹 + 顶沿亮边
function jogoEars(c,ch,hy,r){
  for(const s of [-1,1]){
    const cx=s*r*1.06, cy=hy+r*0.10;
    const w=r*0.34, h=r*0.46;
    // 柱体
    c.beginPath(); c.rect(cx-w/2, cy-h/2, w, h);
    c.fillStyle=ch.volcano; c.fill();
    // 贴脸的那一侧压暗：塞子是从脸里「塞」进去的，靠内侧必须沉下去
    c.fillStyle=hexA(ch.volcanoDark,.52);
    c.fillRect(s>0 ? cx-w*0.50 : cx+w*0.26, cy-h/2, w*0.24, h);
    // 端面
    c.beginPath(); c.rect(cx-w*0.32, cy-h*0.35, w*0.64, h*0.70);
    c.fillStyle=shade(ch.volcano,0.07); c.fill();
    // 端面中心的小凹
    c.beginPath(); c.rect(cx-w*0.14, cy-h*0.14, w*0.28, h*0.28);
    c.fillStyle=hexA(ch.volcanoDark,.72); c.fill();
    // 顶沿亮边
    c.fillStyle=hexA('#ffffff',.13);
    c.fillRect(cx-w/2, cy-h/2, w, r*0.045);
  }
}

/* ============================================================
   夏油杰：丸子头 / 单侧刘海 / 斜披袈裟 + 田相腰布
   ------------------------------------------------------------
   和上面同一套语言：平涂 + 一层明暗，不引入描边与贴图。
   ============================================================ */
// 头顶的丸子：压在发帽之后画，所以只露出后半圈
function drawBun(c,ch,hy,r){
  const cfg=hairCfg(ch);
  const by=hy-r*(cfg.top*1.04);
  c.fillStyle=ch.hairDark;
  c.beginPath(); c.ellipse(0,by,r*0.34,r*0.26,0,0,Math.PI*2); c.fill();
  c.fillStyle=ch.hair;
  c.beginPath(); c.ellipse(0,by-r*0.03,r*0.29,r*0.21,0,0,Math.PI*2); c.fill();
  c.fillStyle=hexA('#ffffff',.06);
  c.fillRect(-r*0.18,by-r*0.15,r*0.30,r*0.055);
  c.fillStyle=hexA('#000000',.20);
  c.fillRect(-r*0.28,by+r*0.15,r*0.56,r*0.045);
}
/* 单侧刘海：从发缝甩下来的一细束，压在脸侧、发尾收在下颌外。
   side=+1 是画面右侧。整束单独压一档色，和发帽之间才不会糊成一片 */
function drawSideBang(c,ch,hy,r,side){
  const s=side||-1;
  const dark=ch.hairDark;
  const lock=shade(ch.hair,-0.16);   // 比发帽暗一档，边界才出来
  c.beginPath();
  c.moveTo(s*r*0.22, hy-r*0.31);
  c.quadraticCurveTo(s*r*0.48, hy-r*0.40, s*r*0.70, hy-r*0.24);
  c.quadraticCurveTo(s*r*0.84, hy-r*0.02, s*r*0.76, hy+r*0.30);
  c.quadraticCurveTo(s*r*0.71, hy+r*0.62, s*r*0.68, hy+r*0.82);
  c.quadraticCurveTo(s*r*0.64, hy+r*0.44, s*r*0.62, hy+r*0.06);
  c.quadraticCurveTo(s*r*0.58, hy-r*0.16, s*r*0.22, hy-r*0.31);
  c.closePath();
  c.fillStyle=lock; c.fill();
  c.save();
  c.clip();
  const lg=c.createLinearGradient(s*r*0.30, hy-r*0.10, s*r*0.80, hy+r*0.20);
  lg.addColorStop(0, hexA(dark,.50));
  lg.addColorStop(.55, 'rgba(0,0,0,0)');
  lg.addColorStop(1, 'rgba(255,255,255,.11)');
  c.fillStyle=lg; c.fillRect(-r*1.6,-r*1.6,r*3.2,r*3.4);
  c.restore();
  c.strokeStyle=hexA(dark,.85); c.lineWidth=.45; c.lineCap='round';
  c.beginPath();
  c.moveTo(s*r*0.26, hy-r*0.29);
  c.quadraticCurveTo(s*r*0.46, hy-r*0.14, s*r*0.60, hy+r*0.10);
  c.quadraticCurveTo(s*r*0.66, hy+r*0.40, s*r*0.67, hy+r*0.78);
  c.stroke();
}
/* 长发 · 梯形叠片：n 片梯形从发根往下垂，每片各自倾斜、层层叠压。
   count / len / w0 / w1 / angle / dx / dy 全部可调（编辑器「发型 → 长发 · 梯形叠片」） */
function drawTrapHair(c,ch,hy,r){
  const H=ch.trapHair; if(!H) return;
  const n=Math.max(1,Math.round(H.count||5));
  const len=(H.len||3.4)*r;              // 总长（头半径的倍数）
  const w0=(H.w0||1.5)*r;                // 单片的顶宽
  const w1=(H.w1||1.9)*r;                // 单片的底宽
  const ang=((H.angle===undefined?12:H.angle)*Math.PI)/180;
  const off=(H.dx||0)*r;                 // 整束左右偏移
  const offY=(H.dy||0)*r;                // 整束上下偏移
  const seg=len/n, ph=seg*1.55;          // 每片比层距高，叠压着接成长发
  const baseY=hy+r*0.42+offY;
  for(let i=n-1;i>=0;i--){
    const t=n>1?i/(n-1):0.5;
    const rot=ang*(t*2-1);               // 从 -angle 扫到 +angle，整束成扇形
    c.save();
    c.translate(off, baseY+i*seg*0.62); c.rotate(rot);
    c.beginPath();
    c.moveTo(-w0/2,0); c.lineTo(w0/2,0);
    c.lineTo(w1/2,ph); c.lineTo(-w1/2,ph);
    c.closePath();
    const col=i%2 ? mix(ch.hair,ch.hairDark,0.60) : mix(ch.hair,ch.hairDark,0.32);
    const gr=c.createLinearGradient(0,0,0,ph);
    gr.addColorStop(0, col);
    gr.addColorStop(1, mix(col,ch.hairDark,0.82));
    c.fillStyle=gr; c.fill();
    c.save(); c.clip();
    c.fillStyle=hexA('#ffffff',.03); c.fillRect(-w0/2,0,w0*0.34,ph);
    c.fillStyle=hexA('#000000',.22); c.fillRect(w0*0.16,0,w0*0.34,ph);
    c.restore();
    c.restore();
  }
}
/* 袈裟：斜披一整幅。布面从右肩压到左腰，只露出左肩那一片近黑的内襦；
   白内领 + 双金滚边 + 腰绳 + 腰下绿金田相挂布（竖砖、偏左、露小腿） */
function drawChestPanel(c,ch){
  const bw=T.chest/2, h=T.torso, leg=T.leg;
  const g=ch.panelColor||'#3f5a2e', l=ch.panelLine||'#b08a3a';
  if(ch.patchworkKesa){
    const top=-h*.42, bottom=leg*.58;
    c.fillStyle='#e3e0db';
    c.beginPath(); c.moveTo(-bw*.44,-h); c.lineTo(bw*.42,-h);
    c.lineTo(-bw*.02,-h*.76); c.closePath(); c.fill();
    c.fillStyle=l;
    c.beginPath(); c.moveTo(bw*.73,-h-.3); c.lineTo(bw*.99,-h+.1);
    c.lineTo(bw*.27,top+.8); c.lineTo(-bw*.05,top+.45);
    c.closePath(); c.fill();
    c.fillStyle=shade(l,.30);
    c.beginPath(); c.moveTo(bw*.73,-h-.3); c.lineTo(bw*.99,-h+.1);
    c.lineTo(bw*.86,-h*.85); c.closePath(); c.fill();
    c.save();
    c.beginPath(); c.moveTo(-bw*.94,top+.5); c.lineTo(bw*.92,top-1);
    c.lineTo(bw*.85,bottom+.6); c.lineTo(-bw*.66,bottom);
    c.closePath(); c.fillStyle=g; c.fill(); c.clip();
    c.fillStyle=shade(g,.25); c.fillRect(bw*.07,top,bw*.36,bottom-top+1);
    c.fillStyle=shade(g,-.29); c.fillRect(-bw*.89,top,bw*.37,bottom-top+1);
    c.fillStyle=l;
    const panelHeight=bottom-top;
    const columnEdges=[-bw,-bw*.26,bw*.28,bw];
    for(let column=0;column<3;column++){
      const left=columnEdges[column], right=columnEdges[column+1];
      const joints=column%2===0?[.44,.81]:[.24,.61];
      for(const joint of joints) c.fillRect(left,top+panelHeight*joint,right-left,1.05);
      if(column<2) c.fillRect(right-.52,top,1.04,panelHeight+1);
    }
    c.fillRect(-bw,bottom-1,bw*2,2.4);
    c.beginPath(); c.moveTo(-bw*.94,top+.5); c.lineTo(-bw*.80,top+.5);
    c.lineTo(-bw*.52,bottom); c.lineTo(-bw*.66,bottom); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(bw*.77,top-1); c.lineTo(bw*.92,top-1);
    c.lineTo(bw*.85,bottom+.6); c.lineTo(bw*.70,bottom+.6); c.closePath(); c.fill();
    c.restore();
    c.fillStyle=shade(l,.18);
    c.fillRect(-bw*.98,top-.7,bw*2,1.55);
    return;
  }
  const robe=ch.cloth||'#252d49', robeDark=ch.clothDark||'#141a2e';
  const inner=robe;                    // 内襦与袈裟同色：整件衣服一个色，只靠斜披的金边分上下
  const x0=-bw, x1=bw, top=-h, ey=-h*0.18;

  // ① 底衫：整块先铺袈裟同色，没被斜披盖住的部分就是露出来的肩胸
  c.fillStyle=inner; c.fillRect(x0,top,x1-x0,h+0.8);
  c.fillStyle=hexA('#8ea3d8',.09); c.fillRect(x0,top,bw*0.58,h+0.8);

  // ② 袈裟主体：一条从右肩顶扫到左腰的斜线，左上是唯一的口子
  const bodyPath=()=>{
    c.beginPath();
    c.moveTo(x0,ey); c.lineTo(x1,top);
    c.lineTo(x1,0.6); c.lineTo(x0,0.6);
    c.closePath();
  };
  bodyPath(); c.fillStyle=robe; c.fill();
  c.save(); bodyPath(); c.clip();
  c.fillStyle=robeDark; c.globalAlpha=.58; c.fillRect(x0,-h*0.12,bw*0.86,h+1);
  c.fillStyle='#ffffff'; c.globalAlpha=.10; c.fillRect(x0,top,bw*2.1,h*0.72);
  c.fillStyle='#000000'; c.globalAlpha=.20; c.fillRect(x0,-2.6,bw*2.1,2.6);
  c.restore();

  // ③ 金滚边：压在斜边上，内侧再贴一道细金线（可调高度与粗细）
  const th=(ch.sashW===undefined?1.9:ch.sashW);
  const dy=(ch.sashY||0);
  const off=th+0.7, th2=th*0.29;
  c.fillStyle=hexA(l,.95);
  c.beginPath();
  c.moveTo(x0,ey+dy); c.lineTo(x1,top+dy);
  c.lineTo(x1,top+dy+th); c.lineTo(x0,ey+dy+th);
  c.closePath(); c.fill();
  c.fillStyle=hexA(l,.52);
  c.beginPath();
  c.moveTo(x0,ey+dy+off); c.lineTo(x1,top+dy+off);
  c.lineTo(x1,top+dy+off+th2); c.lineTo(x0,ey+dy+off+th2);
  c.closePath(); c.fill();

  // ④ 腰前袈裟下摆：从腰线垂下来，宽度就是腰宽；整幅偏到左腿上，和腿对齐
  const w=T.hip*0.5*1.0, cx=-T.hipSpread;
  const ptop=(ch.panelTop===undefined?-5.2:ch.panelTop);                    // 可调：上沿高度
  const bot=ptop+leg*(ch.panelLen===undefined?1.03:ch.panelLen);             // 可调：长度（× 腿长）
  c.fillStyle=g; c.fillRect(cx-w,ptop,w*2,bot-ptop);
  c.fillStyle=hexA('#000000',.14); c.fillRect(cx-w,ptop,w*0.26,bot-ptop);
  c.fillStyle=hexA('#ffffff',.06); c.fillRect(cx+w*0.20,ptop,w*0.46,bot-ptop);
  // 田相：竖着砌 —— 三道通长竖缝，横缝逐列错开；砖是竖长方的大块，三列三层
  const cols=3, cw=(w*2)/cols, bh=(bot-ptop)/3;
  for(let ci=0;ci<cols;ci++){
    const x=cx-w+ci*cw, ofs=(ci%2)?bh*0.5:0;
    for(let r=-1;r<=3;r++){
      const y0=Math.max(ptop,ptop+ofs+r*bh), y1=Math.min(bot,ptop+ofs+(r+1)*bh);
      if(y1-y0<=0.2) continue;
      c.fillStyle=((ci+r)%2===0)?hexA('#ffffff',.055):hexA('#000000',.075);
      c.fillRect(x+0.45,y0,cw-0.9,y1-y0);
    }
  }
  c.fillStyle=hexA(l,.88);
  for(let ci=1;ci<cols;ci++) c.fillRect(cx-w+ci*cw-0.45,ptop,0.9,bot-ptop);
  for(let ci=0;ci<cols;ci++){
    const x=cx-w+ci*cw, ofs=(ci%2)?bh*0.5:0;
    for(let r=-1;r<=3;r++){
      const y=ptop+ofs+r*bh;
      if(y<=ptop+0.9||y>=bot-0.9) continue;
      c.fillRect(x+0.45,y-0.45,cw-0.9,0.9);
    }
  }
  // 外框
  c.fillStyle=hexA(l,.95);
  c.fillRect(cx-w,ptop,w*2,1.1); c.fillRect(cx-w,bot-1.1,w*2,1.1);
  c.fillRect(cx-w,ptop,1.1,bot-ptop); c.fillRect(cx+w-1.1,ptop,1.1,bot-ptop);
  // 腰绳压在布上：这块布是从腰带上挂下来的（高度 / 粗细可调）
  const beltY=(ch.beltY===undefined?-4.4:ch.beltY), beltH=(ch.beltH===undefined?1.5:ch.beltH);
  c.fillStyle=hexA(l,.90); c.fillRect(-bw*0.92,beltY,bw*1.84,beltH);
}

function drawFigure(c,key,rig,pose){
  // 编辑器精细模型与工坊导入模型统一路由（由模型工坊自动维护）
  if(key==='gojoCat'||key==='gojoYouth'){
    if(typeof Path2D!=='undefined')return TODO_EDITOR_RIG.draw(c,key,rig,pose);
    key='gojo';
  }
  if (key === 'naoko') {
    if (typeof Path2D !== 'undefined') return TODO_EDITOR_RIG.draw(c, key, rig, pose);
    key = 'naoya';
  }
  if ((key === 'gojo' || key === 'gojoSwim' || key === 'todo' || key === 'uraume' || key === 'takada' || key === 'todoMaoniang' || key === 'yuki' || key === 'yukiMaoniang' || key === 'choso' || key === 'miwa' || key === 'miwaSwimsuit' || key === 'miwaCatYukata' || key === 'yuta' || key === 'sukuna' || key === 'sukunaTrue' || key === 'ryomen' || key === 'gojoHy' || key === 'yuji' || key === 'toji' || key === 'kashimo' || key === 'higuruma' || key === 'geto' || key === 'getoHy' || key === 'hakari' || key === 'naoya' || key === 'megumi' || key === 'mahito' || key === 'jogo') && typeof Path2D !== 'undefined' && typeof TODO_EDITOR_RIG !== 'undefined') {
    TODO_EDITOR_RIG.draw(c, key, rig, pose);
    return;
  }
  if(pose===undefined) pose=rig;          // 允许 draw(c,key,pose) 两参调用
  // 编辑器扩展：key 也可以直接传一个与 CHARS 条目同构的角色对象
  const ch = (key && typeof key === 'object') ? key : CHARS[key];
  if(!ch) return;
  if(typeof key !== 'string') key = ch.legacyKey || null;
  T=rigOf(ch);
  // 魔虚罗：整套换成用户模型 v7 —— 剧情敌人 / 伏黑惠被动召唤 / 玩家选用 / 立绘，
  // 全部走 RIG.draw，所以在这一处拦一次就够了，下面那套矩形素体不再对魔虚罗生效。
  if(key==='mahoraga'){ drawMahoRig(c,pose); return; }
  const hr=T.headR;
  const hipY=-T.leg;
  const shLocal=-T.torso;
  const headLocal=shLocal-T.neck-hr;
  const lean=pose.lean||0, lunge=pose.lunge||0, bob=pose.bob||0;
  const armA=pose.armA||0, armB=pose.armB||0, legA=pose.legA||0, legB=pose.legB||0;
  // 后一对臂（原身）。没给就退回旧的固定外撇角
  const armC=pose.armC===undefined? armB*0.55-0.40 : pose.armC;
  const armD=pose.armD===undefined? armA*0.62+0.30 : pose.armD;
  const lower=ch.lower||ch.cloth;
  const shX=T.chest*0.50+T.armW*0.30;

  // 落地影（电光残影不画）
  if(!pose.noShadow){
    c.save();
    c.fillStyle='rgba(0,0,0,.34)';
    c.beginPath(); c.ellipse(lunge*0.3,0.6,T.chest*0.42+3,4.2,0,0,Math.PI*2); c.fill();
    c.restore();
  }

  c.save();
  c.translate(lunge,bob);
  if(ch.waistScabbard){
    c.save();
    c.translate(0,hipY);
    const waistCover=Math.max(T.hip,T.waist||0)*.5+1.5;
    c.rotate(lean);
    c.beginPath();
    c.rect(-30,-10,30-waistCover,20);
    c.rect(waistCover,-10,26-waistCover,20);
    c.clip();
    c.rotate(-0.14);
    c.fillStyle='#523a38';c.fillRect(-24,-2,35,2.8);
    c.fillStyle='#a48154';c.fillRect(-24,-2,2,2.8);
    if(!(pose.miwaDrawn != null ? pose.miwaDrawn : pose.ap>0)){
      c.fillStyle='#393744';c.fillRect(10,-3,2,5);
      c.fillStyle=ch.katanaGrip;c.fillRect(12,-2,7,2.7);
    }
    c.restore();
  }

  // 编辑器：尾巴 / 背刃（遍杀）。都长在背后，必须在法轮、躯干、腿之前落，
  // 从身体两侧和下方甩出去，只露出一段弧
  c.save(); c.translate(0,hipY); c.rotate(lean);
  if(ch.blades) drawBlades(c,ch);
  if(ch.tail) drawTail(c,ch);
  c.restore();

  // 法轮：挂在头后。整幅最先画，让躯干和头把它压住，只露上半圈——
  // 画在头前面会变成戴在头顶的王冠
  if(ch.wheel){
    c.save(); c.translate(0,hipY); c.rotate(lean);
    drawWheel(c, headLocal-hr*0.30, hr, pose.wheel||0);
    c.restore();
  }

  // 后臂（原身：两条）
  c.save(); c.translate(0,hipY); c.rotate(lean);
  // 梯形叠片长发：最底层，先于手臂、躯干落笔，免得盖住后面的那只手
  if(ch.trapHair) drawTrapHair(c,ch,headLocal,T.headR*0.96);
  drawArm(c,ch,-shX,shLocal+3,armB,1,0);
  // 后排臂：肩点再外一档、低一档、短一截。张开 58° 是为了让两条臂之间
  // 露出一块背景（三角缝），一眼能数出四只手
  if(ch.arms===4) drawArm(c,ch,-shX*1.08,shLocal+3+T.torso*0.20,armC,1,0,0.80);
  c.restore();

  // 腿
  if(ch.pleatedHakama){
    const tabi=ch.shoeColor||'#42484b';
    drawLeg(c,ch,hipY,-T.hipSpread,legB*.30,shade(tabi,-.24),shade(tabi,-.38));
    drawLeg(c,ch,hipY, T.hipSpread,legA*.30,tabi,shade(tabi,-.22));
    const stride=Math.min(1,Math.abs(Math.sin(legA)-Math.sin(legB))*.8);
    drawPleatedSkirt(c,ch,hipY,stride);
  } else {
    drawLeg(c,ch,hipY,-T.hipSpread,legB,mix(lower,'#000000',0.56),mix(lower,'#000000',0.74));
    drawLeg(c,ch,hipY, T.hipSpread,legA,tone(lower,0.30),mix(lower,'#000000',0.42));
  }

  // 躯干 + 前臂 + 武器 + 头
  c.save();
  c.translate(0,hipY);
  c.rotate(lean);

  // 长发后层必须先于躯干落下：drawHead 是最后画的，跟着头画就会盖在衣服上，
  // 肩背会糊成两片灰。所以长发族在这里先铺一层，drawHead 里不再重复。
  if(ch.hairType==='long'||ch.hairType==='longpony'||ch.hairType==='mane')
    drawHairBack(c,ch,headLocal,T.headR*0.96);

  if(ch.inventoryCurse) drawInventoryCurse(c,true);
  drawTorso(c,ch);
  if(ch.robe) drawRobe(c,ch);
  drawAccents(c,ch,key);
  // 夏油杰：斜披的袈裟压在躯干上，手臂从布面两侧穿出
  if(ch.panel) drawChestPanel(c,ch);
  // 漏瑚：外套压在躯干之上、手臂之下 —— 这样才是「穿在身上」的外套，
  // 胸口能看到开襟的黄绿布面，中间一道缝露出里面的深色内襦
  if(ch.jogo) jogoCape(c,ch);

  if(ch.inventoryCurse) drawInventoryCurse(c,false);

  // 残影在手臂之前落：它是一段拖在后面的弧，不能盖住人
  // 后排的弧画在左肩（负 x），用的是左后臂自己的角度，翻过来会跑到身体中间
  if(ch.arms===4)
    drawTrail(c,ch,-shX*1.08,shLocal+3+T.torso*0.20,
              pose.armFrom2||0, pose.armNow2||0, pose.strike2||0, 0.80);
  drawTrail(c,ch,shX,shLocal+3,pose.armFrom||0,pose.armNow||0,pose.strike||0,1);

  if (!pose.handOverHead) drawArm(c,ch,shX,shLocal+3,armA,0,0);
  if(ch.arms===4) drawArm(c,ch,shX*1.08,shLocal+3+T.torso*0.20,armD,0,0,0.80);
  if(pose.fistFx){
    c.save();c.translate(shX,shLocal+3);c.rotate(-armA);c.translate(0,T.armL);
    pose.fistFx(T.armW,T.armL);c.restore();
  }

  // 武器：七人的刀 / 棒 / 法槌，跟着前臂的角度走
  const cfg=WCFG[ch.weapon];
  if(cfg && (!ch.waistScabbard || (pose.miwaDrawn != null ? pose.miwaDrawn : pose.ap>0))){
    let tilt=0;
    const k1=Math.min(1,(pose.ap||0)/0.34);
    tilt=lerp(cfg.tiltRest,cfg.tiltWind,k1);
    tilt=lerp(tilt,cfg.tiltHit,pose.strike||0);
    drawWeapon(c,ch,shX,shLocal+3,armA,tilt);
  }

  drawBurst(c,ch,shX,shLocal+3,pose,1);
  if(ch.arms===4)
    drawBurst(c,ch,-shX*1.08,shLocal+3+T.torso*0.20,
              {fx:(pose.fx||0)*0.8, armNow:pose.armNow2||0}, 0.80);

  // 漏瑚：白毛领压在最上层（手臂之后、头之前）—— 手臂从领口下面穿出来，
  // 不会被毛领切断；头再压住领子的上沿
  if(ch.jogo) jogoFur(c,ch);
  drawHead(c,ch,headLocal);
  if(!ch.jogo&&pose.farewellTears)pose.farewellTears(c,headLocal,hr);
  if (pose.handOverHead) drawArm(c,ch,shX,shLocal+3,armA,0,0);
  if(ch.inventoryCurse) drawInventoryCurseHead(c);
  // 夏油杰：发髻 + 单侧刘海 —— 都压在脸上，所以只能排在头之后
  if(ch.bun) drawBun(c,ch,headLocal,hr*0.96);
  if(ch.sideBang) drawSideBang(c,ch,headLocal,hr*0.96,ch.sideBang);
  if(ch.jogo){
    jogoEars(c,ch,headLocal,hr*0.96);     // 先画耳朵，让主火山口的阴影压住根部
    jogoFace(c,ch,headLocal,hr*0.96);
    jogoVolcano(c,ch,headLocal,hr*0.96);
    if(pose.farewellTears)pose.farewellTears(c,headLocal,hr);
  }

  c.restore();
  c.restore();
}

/* ============================================================
   编辑器扩展
   ------------------------------------------------------------
   下面全部沿用上面的语言：矩形 / 梯形 / 平涂 + 一层明暗渐变，
   不引入描边、圆角、贴图，保证和游戏里的人物是同一套画风。
   ============================================================ */

/* 衣面图案：裁剪在给定矩形内，线宽/透明度按小尺寸可读性调过 */
function drawPattern(c,ch,x0,y0,w,h){
  const p=ch.pattern;
  if(!p||p==='none') return;
  const col=ch.patternColor||'#f2f4f8';
  c.save();
  c.beginPath(); c.rect(x0,y0,w,h); c.clip();
  if(p==='grid'){
    c.strokeStyle=hexA(col,.34); c.lineWidth=0.5;
    for(let x=x0; x<=x0+w+0.01; x+=2.4){ c.beginPath(); c.moveTo(x,y0); c.lineTo(x,y0+h); c.stroke(); }
    for(let y=y0; y<=y0+h+0.01; y+=2.4){ c.beginPath(); c.moveTo(x0,y); c.lineTo(x0+w,y); c.stroke(); }
  } else if(p==='stripe'){
    c.fillStyle=hexA(col,.30);
    for(let x=x0; x<x0+w; x+=3.2) c.fillRect(x,y0,1.2,h);
  } else if(p==='seam'){
    c.strokeStyle=hexA(col,.40); c.lineWidth=0.7;
    for(let y=y0+3; y<y0+h-2; y+=4.0){
      c.beginPath(); c.moveTo(x0+1.2,y); c.lineTo(x0+w-1.2,y); c.stroke();
      for(let x=x0+2.2; x<x0+w-1; x+=3.4){
        c.beginPath(); c.moveTo(x,y-0.8); c.lineTo(x,y+0.85); c.stroke();
      }
    }
  }
  c.restore();
}

/* 变宽缓带：pts = [[x,y,宽], ...]，两侧用中点二次曲线连，末端自然收尖。
   尾巴 / 背刃这类「一条带子」都走这个，不另造一套形状语言 */
function drawRibbon(c,pts){
  if(!pts||pts.length<2) return;
  const S=[];
  for(let i=0;i<pts.length;i++){
    const p=pts[i], nx=pts[Math.min(pts.length-1,i+1)], pv=pts[Math.max(0,i-1)];
    let dx=nx[0]-pv[0], dy=nx[1]-pv[1];
    const m=Math.hypot(dx,dy)||1; dx/=m; dy/=m;
    const hw=(p[2]||0)/2;
    S.push({ l:[p[0]-dy*hw, p[1]+dx*hw], r:[p[0]+dy*hw, p[1]-dx*hw] });
  }
  c.beginPath();
  c.moveTo(S[0].l[0],S[0].l[1]);
  for(let i=1;i<S.length;i++){
    const a=S[i-1].l, b=S[i].l;
    c.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2);
  }
  const e=S[S.length-1];
  c.lineTo(e.l[0],e.l[1]); c.lineTo(e.r[0],e.r[1]);
  for(let i=S.length-1;i>0;i--){
    const a=S[i].r, b=S[i-1].r;
    c.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2);
  }
  c.lineTo(S[0].r[0],S[0].r[1]);
  c.closePath();
}

/* 尾巴（遍杀即灵体）：从胯后往右下沉，末端再翘起来。
   下半压暗、上半留亮，体积只靠这一条明暗分界，没有描边 */
function drawTail(c,ch){
  const col=ch.tailColor||ch.skin, dark=ch.tailDark||shade(col,-0.32);
  const L=T.leg, W=T.legW;
  const pts=[
    [-T.hip*0.06, 0,              0],
    [ L*0.34,     L*0.30,  W*0.78],
    [ L*0.94,     L*0.78,  W*0.66],
    [ L*1.44,     L*0.94,  W*0.48],
    [ L*1.74,     L*0.54,  W*0.28],
    [ L*1.60,     L*0.14,  W*0.10]
  ];
  drawRibbon(c,pts);
  c.fillStyle=dark; c.fill();
  c.save();
  drawRibbon(c,pts); c.clip();
  const hi=pts.map(p=>[p[0], p[1]-p[2]*0.24, p[2]*0.54]);
  drawRibbon(c,hi);
  c.fillStyle=col; c.fill();
  c.restore();
}

/* 背刃（遍杀即灵体）：两片薄刃从肩后朝上外张，刃口只提一线亮 */
function drawBlades(c,ch){
  const col=ch.bladeColor||'#16171b';
  const edge=ch.bladeEdge||mix(col,'#ffffff',.42);
  const H=T.torso, C=T.chest;
  for(const s of [-1,1]){
    const pts=[
      [s*C*0.40, -H*0.82, 0],
      [s*C*0.64, -H*1.08, 3.8],
      [s*C*1.04, -H*1.42, 2.6],
      [s*C*1.48, -H*1.74, 1.3],
      [s*C*1.76, -H*1.96, 0.3]
    ];
    drawRibbon(c,pts);
    c.fillStyle=col; c.fill();
    c.save();
    drawRibbon(c,pts); c.clip();
    const sh=pts.map(p=>[p[0]+s*1.0, p[1], Math.max(0.4, p[2]*0.32)]);
    drawRibbon(c,sh);
    c.fillStyle=edge; c.fill();
    c.restore();
  }
}

/* 骨冠（遍杀即灵体）：六根锯齿骨刺从头顶偏左往外扇，根部压一道暗弧，
   免得骨刺和头骨同色糊成一块 */
function drawCrest(c,ch,hy,r){
  const col=ch.crestColor||'#e9e6dc', dark=ch.crestDark||shade(col,-0.30);
  // 根部暗弧
  c.beginPath();
  c.arc(0,hy,r*0.88, Math.PI*0.98, Math.PI*1.80);
  c.arc(0,hy,r*1.06, Math.PI*1.80, Math.PI*0.98, true);
  c.closePath(); c.fillStyle=hexA('#000000',.30); c.fill();
  const n=5;
  for(let i=0;i<n;i++){
    const a=Math.PI*(1.02+i*0.135);          // 从左肩线上方扇到头顶
    const bx=Math.cos(a)*r*0.94, by=hy+Math.sin(a)*r*0.94;
    let dx=Math.cos(a)+0.14, dy=Math.sin(a)-0.26;
    const m=Math.hypot(dx,dy)||1; dx/=m; dy/=m;
    const len=r*(0.62+(i%2?0.40:0.12));
    const w=r*0.24, px=-dy*w, py=dx*w;
    c.beginPath();
    c.moveTo(bx+px, by+py);
    c.lineTo(bx+dx*len, by+dy*len);
    c.lineTo(bx-px, by-py);
    c.closePath();
    c.fillStyle = i%2 ? mix(col,'#000000',.16) : col; c.fill();
  }
}

/* 赤裸的肌肉躯干：胸肌 + 三排腹肌，全部是明暗块；
   muscle==='fiber' 时再叠一遍浅灰肌纤维（遍杀即灵体） */
function drawMuscle(c,ch){
  const bw=T.chest/2, h=T.torso;
  const mc=ch.muscleColor||'#9aa0a8';
  const base=ch.cloth;
  const lit=mix(base,'#ffffff',.20), mid=shade(base,-0.20), dk=shade(base,-0.36);
  c.save();
  torsoPath(c); c.clip();
  // 先整块压成「肌肉间的阴影色」，再把每块肌肉用亮面盖上去：
  // 底色和亮面一样浅的话，明暗差全糊掉，躯干就只剩一件白背心
  c.fillStyle=mid;
  c.fillRect(-bw,-h,bw*2,h);
  // 侧腹压暗：躯干是矩形，不给一条暗边就永远是一块板
  c.fillStyle=dk;
  c.fillRect(-bw,-h,bw*0.14,h); c.fillRect(bw*0.86,-h,bw*0.14,h);
  // 胸肌：两块亮面 + 胸沟 + 下缘阴影（沟要够宽，否则整块读成白背心）
  const py=-h*0.86, ph=h*0.34;
  c.fillStyle=lit;
  c.fillRect(-bw*0.93, py, bw*0.80, ph);
  c.fillRect( bw*0.13, py, bw*0.80, ph);
  c.fillStyle=dk;
  c.fillRect(-bw*0.13, py, bw*0.26, ph+1.6);
  c.fillRect(-bw*0.93, py+ph, bw*1.86, 2.6);
  // 腹肌：先铺一层暗底，再把每格往里缩着画亮面 —— 这样才是一格一格，
  // 直接画"亮条"只会读成横条纹毛衣。格子要占满躯干宽度，
  // 只在正中留一道沟；缩得太窄就会变成胸前的控制面板
  const rowH=h*0.13, gap=h*0.035, ay=-h*0.50, ah3=(rowH+gap)*3;
  c.fillStyle=mid; c.fillRect(-bw*0.80, ay-1.0, bw*1.60, ah3+1.0);
  c.fillStyle=dk;  c.fillRect(-bw*0.03, ay-1.0, bw*0.06, ah3+1.0);
  for(let i=0;i<3;i++){
    const y=ay+(rowH+gap)*i;
    for(const s of [-1,1]){
      const x0 = s<0 ? -bw*0.78 : bw*0.06;
      c.fillStyle=lit;
      c.fillRect(x0, y+0.5, bw*0.72, rowH-1.0);
      c.fillStyle=dk;
      c.fillRect(x0, y+rowH-0.9, bw*0.72, 0.9);
    }
  }
  if(ch.muscle==='fiber'){
    // 遍杀：竖向肌纤维。细、长短不一、透明度抖动；
    // 横线一多就会读成格子衬衫，所以这里只留竖纹
    for(let x=-bw*0.88, i=0; x<bw*0.88; x+=1.7, i++){
      const a=0.09+0.20*Math.abs(Math.sin(i*2.31));
      const y0=-h+(i%4)*h*0.05;
      const y1=-h*0.04-(i%3)*h*0.07;
      c.fillStyle=hexA(mc,a);
      c.fillRect(x, y0, 0.75, y1-y0);
    }
    for(let x=-bw*0.90, i=0; x<bw*0.90; x+=4.1, i++){
      c.fillStyle=hexA('#000000',.14);
      c.fillRect(x, -h+(i%2)*h*0.06, 0.5, h*0.86-(i%3)*h*0.05);
    }
  }
  c.restore();
}

/* 通用衣装：躯干已经由 drawTorso 铺了 cloth 底色，这里只加“能读出是什么衣服”的细节 */
function drawOutfit(c,ch){
  const h=T.torso, bw=T.chest/2, o=ch.outfit;
  // 图案先铺，细节后压：领口/腰带不会被格线穿过去
  if(o==='tee'||o==='school'||o==='suit'||o==='hoodie'||o==='tank'){
    drawPattern(c,ch,-bw,-h,bw*2,h);
  }

  if(o==='naoyaKimono'){
    c.fillStyle=ch.inner||'#f0edf0';
    c.beginPath(); c.moveTo(-bw*.52,-h); c.lineTo(bw*.53,-h);
    c.lineTo(bw*.46,-h+3); c.lineTo(-bw*.03,-h*.35);
    c.closePath(); c.fill();
    c.fillStyle=ch.collar||'#e3dbe9';
    c.fillRect(-bw*.40,-h-2.4,bw*.8,4.4);
    c.fillStyle='#96899d';
    for(let y=-h-.7;y<-h*.42;y+=3.0){
      c.beginPath(); c.arc(bw*.06,y,.57,0,Math.PI*2); c.fill();
    }
    c.fillStyle=tone(ch.cloth,.20);
    c.beginPath(); c.moveTo(bw*.54,-h+1);
    c.lineTo(bw*.63,-h+4); c.lineTo(-bw*.29,-h*.22);
    c.lineTo(-bw*.42,-h*.29); c.closePath(); c.fill();
    c.fillStyle='#a4b0b7';
    c.fillRect(-bw*.94,-2.35,bw*1.88,2.7);
    c.fillStyle='#d1d8db';
    c.fillRect(-bw*.90,-1.65,bw*1.80,.7);
    c.fillRect(-1.05,-1.55,2.1,1.9);
  } else if(o==='todoWrap'){
    c.save();torsoPath(c);c.clip();
    c.fillStyle=shade(ch.skin,-.22);c.fillRect(-bw,-h,2*bw,h);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      c.fillStyle=ch.skin;
      c.beginPath();c.moveTo(.7,-h*.92);c.quadraticCurveTo(bw*.76,-h*1.04,bw*.96,-h*.81);
      c.quadraticCurveTo(bw*.72,-h*.48,2.2,-h*.55);
      c.quadraticCurveTo(.7,-h*.61,.7,-h*.92);c.fill();
      for(let row=0;row<3;row++){
        const y=-h*(.52-row*.145), width=bw*(.48-row*.035);
        c.beginPath();c.moveTo(.65,y);c.quadraticCurveTo(width*.72,y-1.1,width,y+.35);
        c.quadraticCurveTo(width+1,y+3.4,.9,y+3.05);
        c.quadraticCurveTo(.25,y+2,.65,y);c.fill();
      }
      c.restore();
    }
    c.restore();
    const waist=T.waist*.56;
    c.fillStyle=ch.sash||'#eeeae3';
    c.beginPath();c.moveTo(-waist,-5.8);c.quadraticCurveTo(0,-2.6,waist,-5.8);
    c.lineTo(waist+.5,.1);c.quadraticCurveTo(0,2.5,-waist-.5,.1);c.closePath();c.fill();
    c.fillStyle=shade(ch.sash||'#eeeae3',-.19);
    c.beginPath();c.moveTo(-waist,-3.8);c.quadraticCurveTo(0,-.3,waist,-3.4);
    c.quadraticCurveTo(0,.8,-waist,-2.7);c.closePath();c.fill();
    c.fillStyle='#343239';
    c.beginPath();c.moveTo(-bw*.34,-h);c.lineTo(0,-h+6.2);
    c.lineTo(bw*.34,-h);c.lineTo(bw*.25,-h);c.lineTo(0,-h+5.2);
    c.lineTo(-bw*.25,-h);c.closePath();c.fill();
    c.fillRect(-.9,-h+5.2,1.8,2.5);
  } else if(o==='offsetJacket'){
    c.fillStyle=ch.collar||ch.cloth;
    c.fillRect(-bw*.48,-h-3.2,bw*.96,6);
    c.fillStyle=ch.clothDark;
    c.fillRect(-bw*.48,-h-3.2,bw*.96,.8);
    c.beginPath(); c.moveTo(bw*.41,-h-2);
    c.lineTo(bw*.55,-h+.6); c.lineTo(bw*.80,-h+4.5);
    c.lineTo(bw*.64,0); c.lineTo(bw*.53,0);
    c.lineTo(bw*.67,-h+4.9); c.lineTo(bw*.43,-h+1);
    c.closePath(); c.fill();
    c.fillRect(-bw*.9,-1.2,bw*1.43,1);
    c.fillStyle=ch.pin||'#be9d4d';
    const buttons=ch.singleButton ? [[bw*.57,-h+5.2]] : [[bw*.31,-h-.9],[bw*.57,-h+5.2]];
    for(const [x,y] of buttons){
      c.beginPath(); c.arc(x,y,.85,0,Math.PI*2); c.fill();
    }
  } else if(o==='highneck'){
    c.fillStyle=ch.collar||ch.cloth;
    c.beginPath();
    c.moveTo(-bw*.63,-h+.6); c.lineTo(-bw*.48,-h-3.2);
    c.lineTo(bw*.53,-h-3.2); c.lineTo(bw*.66,-h+.6);
    c.lineTo(bw*.42,-h+4); c.lineTo(-bw*.43,-h+4);
    c.closePath(); c.fill();
    c.fillStyle=ch.clothDark;
    c.fillRect(-bw*.43,-h+3.1,bw*.87,.85);
  } else if(o==='tee'){
    // 圆领：一块下凹的暗面，别画成 V 形（V 形会读成校服）
    c.fillStyle=ch.clothDark;
    c.beginPath();
    c.moveTo(-bw*0.32,-h);
    c.quadraticCurveTo(0,-h+3.6,bw*0.32,-h);
    c.closePath(); c.fill();
    c.fillStyle=hexA('#ffffff',.07);
    c.fillRect(-bw,-h,bw*2,0.9);
    c.fillStyle=hexA('#000000',.32);
    c.fillRect(-bw,-2.2,bw*2,2.2);
    // 侧缝：让超大号 T 恤的宽身板有个收口
    c.fillStyle=hexA('#000000',.14);
    c.fillRect(-bw,-h,0.8,h); c.fillRect(bw-0.8,-h,0.8,h);
  } else if(o==='school'){
    // 咒术高专制服：立领 + 前襟 + 一颗扣
    c.fillStyle=ch.collar||ch.clothDark;
    c.beginPath();
    c.moveTo(-bw*0.80,-h+0.3); c.lineTo(bw*0.80,-h+0.3);
    c.lineTo(bw*0.64,-h+5.2); c.lineTo(-bw*0.64,-h+5.2);
    c.closePath(); c.fill();
    c.fillStyle=hexA('#000000',.20);
    c.fillRect(-bw*0.64,-h+3.9,bw*1.28,1.4);
    // 领口那一道亮线：有些制服有（虎杖 / 伏黑的红衬），高专五条悟的纯黑高领没有
    if(ch.outfitLine!==false){
      c.fillStyle=hexA(ch.accent||ch.clothDark,.55);
      c.fillRect(-bw*0.36,-h+3.1,bw*0.72,0.9);
    }
    c.fillStyle=hexA('#000000',.22);
    c.fillRect(-0.6,-h+4.4,1.2,h*0.48);
    if(ch.pin){ c.fillStyle=ch.pin; c.fillRect(bw*0.30,-h+9.4,2.0,2.0); }
  } else if(o==='suit'){
    // 西装：白衬衫三角 + 领带 + 两片翻领
    c.fillStyle=ch.shirt||'#eaedf3';
    c.beginPath();
    c.moveTo(-bw*0.42,-h+0.3); c.lineTo(bw*0.42,-h+0.3); c.lineTo(0,-h*0.40);
    c.closePath(); c.fill();
    c.fillStyle=ch.tie||'#24493b';
    c.beginPath();
    c.moveTo(-1.55,-h+2.4); c.lineTo(1.55,-h+2.4); c.lineTo(1.15,-h*0.44); c.lineTo(-1.15,-h*0.44);
    c.closePath(); c.fill();
    c.fillStyle=tone(ch.cloth,.24);
    for(const s of [-1,1]){
      c.beginPath();
      c.moveTo(s*bw*0.94,-h); c.lineTo(s*bw*0.12,-h+0.8);
      c.lineTo(s*bw*0.30,-h*0.58); c.lineTo(s*bw*0.94,-h*0.50);
      c.closePath(); c.fill();
    }
    if(ch.pin){ c.fillStyle=ch.pin; c.fillRect(bw*0.56,-h+7.4,1.8,1.8); }
    if(ch.jacketButtons){
      c.fillStyle=ch.jacketButtons;
      for(const y of [-h*.38,-h*.19]){
        c.beginPath(); c.arc(0,y,.76,0,Math.PI*2); c.fill();
      }
    }
    c.fillStyle=hexA('#000000',.30);
    c.fillRect(-bw,-2.2,bw*2,2.2);
  } else if(o==='hoodie'){
    // 帽子垂在颈后：一块包住肩线的暗色梯形，只在颈侧露出一点内沿
    c.fillStyle=ch.clothDark;
    c.beginPath();
    c.moveTo(-bw*1.02,-h+0.4); c.lineTo(bw*1.02,-h+0.4);
    c.lineTo(bw*0.76,-h+6.4);
    c.quadraticCurveTo(0,-h+1.4,-bw*0.76,-h+6.4);
    c.closePath(); c.fill();
    c.fillStyle=hexA('#ffffff',.07);
    c.fillRect(-bw*0.72,-h+1.4,bw*1.44,0.8);
    // 抽绳
    c.strokeStyle=hexA(ch.drawstring||'#f0efe8',.85);
    c.lineWidth=0.8; c.lineCap='round';
    c.beginPath(); c.moveTo(-2.2,-h+3.4); c.lineTo(-2.2,-h+7.8); c.stroke();
    c.beginPath(); c.moveTo( 2.2,-h+3.4); c.lineTo( 2.2,-h+7.8); c.stroke();
    // 口袋（袋鼠兜）
    c.fillStyle=hexA('#000000',.22);
    c.fillRect(-bw*0.60,-h*0.46,bw*1.20,5.0);
    c.fillStyle=hexA('#ffffff',.05);
    c.fillRect(-bw*0.60,-h*0.46,bw*1.20,0.7);
    c.fillStyle=hexA('#000000',.30);
    c.fillRect(-bw,-2.2,bw*2,2.2);
  } else if(o==='kimono'){
    // 和服交襟：深色袴腰 + 一道白色交领 + 腰带
    c.fillStyle=ch.lower||ch.clothDark;
    c.fillRect(-bw,-h*0.28,bw*2,h*0.28);
    c.fillStyle=hexA('#ffffff',.55);
    c.beginPath();
    c.moveTo(-bw*0.52,-h+2); c.lineTo(bw*0.26,-h*0.54);
    c.lineTo(bw*0.06,-h*0.48); c.lineTo(-bw*0.70,-h+2);
    c.closePath(); c.fill();
    c.fillStyle=ch.sash||'#2e3c58';
    c.fillRect(-bw,-h*0.34,bw*2,3.4);
    c.fillStyle=hexA('#ffffff',.08);
    c.fillRect(-bw,-h*0.34,bw*2,0.8);
  } else if(o==='robe'){
    // 长袍：高领 + 中缝（下摆由 ch.robe 走 drawRobe）
    c.fillStyle=ch.clothDark;
    c.fillRect(-bw*0.44,-h,bw*0.88,3.0);
    c.fillStyle=hexA('#000000',.20);
    c.fillRect(-0.6,-h+3,1.2,h*0.62);
  } else if(o==='cloak'){
    // 斗篷：两片开襟，中间留缝露出里面的衣服
    c.fillStyle=ch.cape||ch.cloth;
    for(const s of [-1,1]){
      c.beginPath();
      c.moveTo(s*bw*0.98,-h); c.lineTo(s*1.5,-h);
      c.lineTo(s*1.7,0); c.lineTo(s*bw*1.06,0);
      c.closePath(); c.fill();
    }
    c.fillStyle=hexA('#000000',.26); c.fillRect(-1.0,-h,2.0,h);
  } else if(o==='tank'){
    // 背心：V 领 + 下摆压暗
    c.fillStyle=shade(ch.skin,-0.08);
    c.beginPath();
    c.moveTo(-bw*0.30,-h); c.lineTo(bw*0.30,-h); c.lineTo(0,-h+4.0);
    c.closePath(); c.fill();
    c.fillStyle=hexA('#000000',.10);
    c.fillRect(-bw,-3.2,bw*2,3.2);
  } else if(o==='opencoat'){
    // 敞开外套：中间一条内衬色带 + 立领 + 一颗扣
    c.fillStyle=ch.inner||tone(ch.cloth,.30);
    c.beginPath();
    c.moveTo(-bw*0.26,-h); c.lineTo(bw*0.26,-h);
    c.lineTo(bw*0.34,0); c.lineTo(-bw*0.34,0);
    c.closePath(); c.fill();
    c.fillStyle=ch.clothDark;
    c.fillRect(-bw*0.56,-h,bw*1.12,2.4);
    if(ch.pin){ c.fillStyle=ch.pin; c.fillRect(bw*0.40,-h+6.2,1.8,1.8); }
  } else if(o==='sash'){
    drawSash(c,ch);
  }
}

/* 脸上的缝合线 / 咒纹：只在 ch.stitches 或 ch.faceMarks 时画，
   全部是横带 + 短竖线（竖着排会变成胡子） */
function drawFaceMarks(c,ch,hy,r){
  // 编辑器：骨盔脸（几魂）。整张脸换成一只拉长的苍白骨盔：
  // 上半是圆鼓的骨壳（只留极淡的骨缝），下半是一道齿列 + 一撮竖向骨须；
  // 眼睛被骨面整块盖掉，不做五官
  if(ch.skull){
    const B=ch.skullColor||'#e9e4dc', D=ch.skullDark||'#b0a79b';
    c.beginPath();
    c.moveTo(-r*0.86, hy-r*0.40);
    c.bezierCurveTo(-r*0.92, hy-r*1.02, -r*0.48, hy-r*1.14, 0, hy-r*1.12);
    c.bezierCurveTo(r*0.48, hy-r*1.14, r*0.92, hy-r*1.02, r*0.86, hy-r*0.40);
    c.quadraticCurveTo(r*0.80, hy+r*0.26, r*0.48, hy+r*0.62);
    c.quadraticCurveTo(r*0.24, hy+r*0.90, 0, hy+r*0.96);
    c.quadraticCurveTo(-r*0.24, hy+r*0.90, -r*0.48, hy+r*0.62);
    c.quadraticCurveTo(-r*0.80, hy+r*0.26, -r*0.86, hy-r*0.40);
    c.closePath();
    const sg=c.createLinearGradient(-r*0.95,0,r*0.95,0);
    sg.addColorStop(0,D); sg.addColorStop(.45,B); sg.addColorStop(1,mix(B,'#ffffff',.34));
    c.fillStyle=sg; c.fill();
    c.save(); c.clip();
    // 骨壳左右两缘压暗 + 顶部一道亮，圆鼓的顶就出来了（没有描边）
    c.fillStyle=hexA(D,.42);
    c.fillRect(-r*0.95, hy-r*0.72, r*0.16, r*1.10);
    c.fillRect( r*0.79, hy-r*0.72, r*0.16, r*1.10);
    c.fillStyle=hexA('#ffffff',.16);
    c.fillRect(-r*0.34, hy-r*1.12, r*0.68, r*0.07);
    // 骨缝：只在上半壳，越往下越淡，不能一路拉到下巴（会读成格栅）
    c.strokeStyle=hexA(D,.30); c.lineWidth=0.7; c.lineCap='round';
    for(let i=0;i<4;i++){
      const x=-r*0.42+i*r*0.28;
      c.beginPath();
      c.moveTo(x*0.92, hy-r*0.98);
      c.quadraticCurveTo(x*1.02, hy-r*0.62, x*1.10, hy-r*0.18);
      c.stroke();
    }
    // 下颌骨须：一排竖向骨棱，越往下越暗；边缘由骨壳裁掉，自然收尖
    for(let i=0;i<7;i++){
      const x=-r*0.56+i*r*0.16;
      c.fillStyle = i%2 ? hexA(D,.46) : mix(B,'#ffffff',.12);
      c.fillRect(x, hy+r*0.40, r*0.12, r*0.62);
    }
    c.fillStyle=hexA(D,.34);
    c.fillRect(-r*0.60, hy+r*0.38, r*1.20, r*0.05);
    // 齿列：一条暗槽 + 八颗方形牙（牙必须全是骨色，深色牙会读成通风口）
    c.fillStyle=hexA('#161114',.90);
    c.fillRect(-r*0.66, hy+r*0.02, r*1.32, r*0.38);
    c.fillStyle=hexA('#ffffff',.10);
    c.fillRect(-r*0.66, hy+r*0.02, r*1.32, r*0.03);
    for(let i=0;i<8;i++){
      const tw=r*0.152, tx=-r*0.64+i*tw;
      c.fillStyle=i%2 ? hexA(mix(B,'#ffffff',.20),.97) : hexA(B,.97);
      c.fillRect(tx+r*0.012, hy+r*0.06, tw-r*0.024, r*0.30);
    }
    c.fillStyle=hexA('#000000',.28);
    c.fillRect(-r*0.66, hy+r*0.38, r*1.32, r*0.03);
    c.restore();
  }
  if(ch.stitches){
    const M=ch.stitchColor||'#3b2f33';
    // 缝线本身要比肤色「亮」：暗线横贯下半张脸就是一张嘴，亮线才是缝合的疤
    c.strokeStyle=hexA('#ffffff',.55); c.lineWidth=0.9; c.lineCap='round';
    // 位置压在眼线下面一点（脸颊/鼻梁），再往下就是嘴的位置，怎么画都像嘴；
    // 线要微微上拱、针脚要斜，直直的横线 + 竖针脚一眼就是「牙」
    c.beginPath();
    c.moveTo(-r*0.38, hy+r*0.28);
    c.quadraticCurveTo(0, hy+r*0.16, r*0.38, hy+r*0.25);
    c.stroke();
    c.strokeStyle=hexA(M,.42); c.lineWidth=0.45;
    for(let i=0;i<3;i++){
      const t=(i+1)/4, px=-r*0.38+r*0.76*t;
      const py=hy+r*((1-t)*(1-t)*0.28+2*(1-t)*t*0.16+t*t*0.25);
      c.beginPath(); c.moveTo(px-0.15,py-0.32); c.lineTo(px+0.15,py+0.32); c.stroke();
    }
  }
  if(ch.faceMarks){
    const M=ch.faceMarks;
    c.fillStyle=hexA(M,.85);
    c.fillRect(-r*0.05,hy+r*0.16,r*0.10,r*0.20);
    for(const s of [-1,1]){
      c.save(); c.scale(s,1);
      c.translate(r*0.30,hy+r*0.46); c.rotate(0.22);
      c.fillRect(0,-0.55,r*0.42,1.1);
      c.restore();
    }
  }
  // 编辑器：獠牙（遍杀）。暗色口腔 + 上排四颗白牙，压在脸的下半
  if(ch.fangs){
    c.fillStyle='#0b0a0d';
    c.beginPath();
    c.moveTo(-r*0.46, hy+r*0.30);
    c.quadraticCurveTo(0, hy+r*0.44, r*0.46, hy+r*0.28);
    c.quadraticCurveTo(0, hy+r*0.66, -r*0.46, hy+r*0.30);
    c.closePath(); c.fill();
    const TF=ch.fangColor||'#eceae2';
    for(let i=0;i<4;i++){
      const tw=r*0.22, tx=-r*0.40+i*tw;
      c.beginPath();
      c.moveTo(tx, hy+r*0.33);
      c.lineTo(tx+tw*0.52, hy+r*0.57);
      c.lineTo(tx+tw, hy+r*0.33);
      c.closePath(); c.fillStyle=TF; c.fill();
    }
  }
}

/* === STUDIO_RIG_SYNC_START === */
/* === STUDIO_ROUTED_KEYS:gojo,gojoSwim,todo,uraume,takada,todoMaoniang,yuki,yukiMaoniang,choso,miwa,miwaSwimsuit,miwaCatYukata,yuta,sukuna,sukunaTrue,ryomen,gojoHy,yuji,toji,kashimo,higuruma,geto,getoHy,hakari,naoya,megumi,mahito,jogo === */
/* === STUDIO_SUKUNA_SOURCE:sukunaTenShadows === */
(function syncStudioChars(){
  if (typeof TODO_EDITOR_RIG === 'undefined') return;
  var list = ["gojo","gojoSwim","todo","uraume","takada","todoMaoniang","yuki","yukiMaoniang","choso","miwa","miwaSwimsuit","miwaCatYukata","yuta","sukuna","sukunaTrue","ryomen","gojoHy","yuji","toji","kashimo","higuruma","geto","getoHy","hakari","naoya","megumi","mahito","jogo"];
  for (var i = 0; i < list.length; i++) {
    var k = list[i];
    if (k === 'sukuna') continue;
    if (TODO_EDITOR_RIG.CHARS && TODO_EDITOR_RIG.CHARS[k]) {
      if (!TODO_EDITOR_RIG.CHARS[k].accent && CHARS[k] && CHARS[k].accent) TODO_EDITOR_RIG.CHARS[k].accent = CHARS[k].accent;
      CHARS[k] = TODO_EDITOR_RIG.CHARS[k];
    }
  }
})();
/* === STUDIO_RIG_SYNC_END === */

return {
  CHARS: CHARS, BASE: BASE, TOTAL: TOTAL,
  R: BASE,
  rigOf: rigOf, heightOf: heightOf,
  draw(c,key,rig,pose) { return GameRender.SkeletonRenderer.draw(c,key,rig,pose,drawFigure); },
  blank: blankPose, blend: blendPose,
  attack: attackPose, idle: idlePose, walk: walkPose,
  // 编辑器会直接传一个角色对象进来；传 key 时仍然走角色专属动作
  walkOf: function(key,ph){
    if(key==='gojoYouth')key='gojo';
    const ch = (typeof key === 'object') ? key : (CHARS[key] || {});
    T = rigOf(ch);
    if (ch.outfit==='gojoCat') return GojoCatModel.walkOf(TODO_EDITOR_RIG,ph);
    if (key === 'mahoraga' && mahoWorkshopOn()) return MAHORAGA_MODEL.walk(ph);
    if((key==='gojo' || key==='gojoHy' || key==='yuji' || key==='gojoSwim' || key==='toji') && typeof TODO_EDITOR_RIG !== 'undefined') return TODO_EDITOR_RIG.walkOf(key,ph);
    if(ch.outfit==='mahitoSheet') return TODO_EDITOR_RIG.walkOf(ch,ph);
    const wk = (typeof key === 'string' && WALK_OF[rigKey(key)]) ? WALK_OF[rigKey(key)] : walkPose;
    return wk(ph, T);
  },
  atkOf: function(key,ap){
    if(key==='gojoYouth')key='gojo';
    const ch = (typeof key === 'object') ? key : (CHARS[key] || {});
    T = rigOf(ch);
    if (ch.outfit==='gojoCat') return GojoCatModel.atkOf(TODO_EDITOR_RIG,ap);
    if (key === 'mahoraga' && mahoWorkshopOn()) return MAHORAGA_MODEL.attack(ap);
    if (key === 'toji' && ch.tojiFeatures && ch.weapon === 'soulBlade') return TODO_EDITOR_RIG.atkOf(key,ap);
    // 工坊模型直接使用编辑器的攻击轨迹，不走旧版 ATK_OF。
    if (ch.outfit === 'mahitoSheet') return TODO_EDITOR_RIG.atkOf(ch,ap);
    if ((ch.outfit === 'kashimoUniform' || ch.outfit === 'higurumaSuit' || (ch.outfit === 'offsetJacket' && ch.hairType === 'part37')) && typeof TODO_EDITOR_RIG !== 'undefined') return TODO_EDITOR_RIG.atkOf(ch,ap);
    const fn = (typeof key === 'string' && ATK_OF[rigKey(key)]) ? ATK_OF[rigKey(key)] : null;
    return fn ? fn(ap) : attackPose(ch.atk, ap);
  },
  idleOf: function(key,t){
    if(key==='gojoYouth')key='gojo';
    const ch = (typeof key === 'object') ? key : (CHARS[key] || {});
    T = rigOf(ch);
    if (ch.outfit==='gojoCat') return GojoCatModel.idleOf(TODO_EDITOR_RIG,t);
    // 传角色对象（编辑器）走通用待机；传 key 时必须走角色专属待机，
    // 否则宿傩原身会丢掉四臂张开、魔虚罗会丢掉法轮压低的姿态
    return (typeof key === 'string') ? idleOf(key,t) : idlePose(t);
  },
  poseIdle: function(key,t){ T=rigOf(CHARS[key]||{}); return portraitIdle(key,t); },
  poseBox: poseBox,
  fitPortrait: fitPortrait,
  WCFG: WCFG, HAIRVOL: HAIRVOL,
  // 编辑器导出补丁用：把扩展函数的源码原样交出去
  _ext: { pattern: drawPattern, outfit: drawOutfit, face: drawFaceMarks,
          ribbon: drawRibbon, tail: drawTail, blades: drawBlades,
          crest: drawCrest, muscle: drawMuscle },
};

})();
