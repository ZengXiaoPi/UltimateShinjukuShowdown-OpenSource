/* ===================== 东堂葵专属精细绘制 ===================== */
// 东堂葵沿用新版角色模型编辑器的绘制逻辑。
const TODO_EDITOR_RIG = (() => {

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
const YUJI68_MODEL = { yuji68:true,
    hair:'#e9b7b2', hairDark:'#a8797c', skin:'#f7cfbb', cloth:'#dad0cf', clothDark:'#9b929e',
    lower:'#34343e', accent:'#a0363a', collar:'#642530', outfit:'yuji68Coat',
    pro:{headR:11,neck:2.1,torso:18,leg:21,chest:19,hip:17},
    shoeX:0, shoeWidth:100, shoeLayer:'back', shoeGap:0, shoeHeight:100,
    weapon:'none', atk:'punch', cargoPants:true, shoe:'boot', shoeColor:'#29292e', soleColor:'#a0363a' };

// 新宿五条与甚尔共用衣服、体型和实机倍率；各自保留独立的编辑参数。
const SHINJUKU_BODY = {
    skin:'#fde3d5', cloth:'#35333b', clothDark:'#242429', lower:'#e1d4db', accent:'#7ecbff',
    sash:'#383a4f', outfit:'gojoShinjuku', hakama:true, darkInnerHakama:true,
    shoe:'sneaker', shoeColor:'#38353e', soleColor:'#d8cbd2',
    armStyle:'short', gameScale:1.18, bodyScale:1, pro:{hipSpread:2.46, neck:0.4, leg:14.7, armL:13.8, armW:6.2, torso:19.3, headR:10.3}
};
const SUKUNA_TRUE_BODY = {
  tag:'四臂 / 两面 / 苍白肉体 / 粉色短发 / 深色袴',
  hair:'#d68e95', hairDark:'#804c54', skin:'#f2c7b2', skinDark:'#bf9688',
  cloth:'#f6f1e9', clothDark:'#cdc3b2', lower:'#37343e',
  accent:'#ff3a3a', marks:'#342e37', eye:'#ff4a4a',
  hairType:'spike', spikeLen:.42, spikeCount:6, armStyle:'bare',
  trueOuterX:11.9, trueOuterY:-15.6, trueOuterAngle:8.4,
  trueInnerX:10.9, trueInnerY:-13.8, trueInnerAngle:25.6,
  bodyScale:1, arms:4, openChest:true, robe:true, sash:'#432730',
  pro:{ headR:11, neck:.216, torso:18.6, leg:32.3, chest:26, hip:27.3, armW:9.6, armL:18.4, legW:11, hipSpread:2.8 },
  atk:'punch', height:71
};
const CHARS = {
  gojo:{ ...SHINJUKU_BODY, pro:{...SHINJUKU_BODY.pro}, name:'五条悟', hair:'#f7eef4', hairDark:'#aba0b5',
    hairType:'gojoShinjuku', weapon:'none', atk:'punch' },

  // 高专五条悟（怀玉·玉折，严格对照官网人设图）：硬朗直肩挺拔高挑体格 + 银白碎刺发 + 靛蓝小圆墨镜 + 立领单金扣偏襟高专制服 + 垂顺直筒西裤皮鞋
  gojoHy:{ name:'五条悟', tag:'高专 / 墨镜与立领制服',
    hair:'#f7eef4', hairDark:'#aba0b5', skin:'#fde3d5',
    cloth:'#2b303e', clothDark:'#181b26', lower:'#252936',
    accent:'#7ecbff', collar:'#232836', pin:'#d4af52', cuff:'#1f2330',
    hairType:'gojoShinjuku', glasses:true,
    outfit:'gojoHyUniform', singleButton:true, pattern:'none', armStyle:'sleeve', outfitLine:false,
    shoe:'boot', shoeColor:'#202128', soleColor:'#111218',
    weapon:'none', atk:'punch',
    pro:{hipSpread:2.46, neck:0.4, leg:14.8, armL:13.8, armW:6.2, torso:19.3, headR:10.3, chest:20.2, hip:18.2},
    gameScale:1.18, bodyScale:1, height:60 },

  // 虎杖悠仁（严格对照官网人设图）：硬朗利落蓬松樱花粉短刺发配清晰黑剃短底发 + 双扣大红围领兜帽 + 深藏蓝偏襟单金扣外套 + 窄红袖边 + 宽松九分阔腿裤 + 黑长袜 + 暗红黑带高帮运动鞋
  yuji:{ name:'虎杖悠仁', tag:'高专制服 / 双扣红连帽 / 九分裤与红运动鞋',
    hair:'#da9997', hairDark:'#b87674', skin:'#fbdcc8',
    cloth:'#2c2d3e', clothDark:'#1c1d2a', lower:'#292b3d', accent:'#bf3a3f',
    collar:'#a5383d', cuff:'#a5383d', pin:'#a99548',
    outfit:'yujiUniform', shoe:'sneaker', shoeColor:'#9e2c32', soleColor:'#25262e',
    hairType:'yujiSpike', armStyle:'sleeve', weapon:'none', atk:'punch',
    gojoHairWidth:101, gojoHairHeight:110, gojoHairY:.9,
    pro:{hipSpread:2.46, neck:0.4, leg:14.6, armL:13.8, armW:6.3, torso:19.2, headR:10.4, chest:20.4, hip:18.6},
    gameScale:1.18, bodyScale:1, height:60 },

  yuji68:{ ...YUJI68_MODEL, name:'68虎 · 摘下兜帽', hoodUp:false },
  yuji68Hood:{ ...YUJI68_MODEL, name:'68虎 · 戴上兜帽', hoodUp:true },

  higuruma:{ ...SHINJUKU_BODY, pro:{...SHINJUKU_BODY.pro}, name:'日车宽见', tag:'后梳短发 / 炭灰西装 · 墨绿领带',
    outfit:'higurumaSuit', hairType:'higurumaSweep', hair:'#433a34', hairDark:'#302922',
    cloth:'#3d3b38', clothDark:'#2d2c29', lower:'#3a3936', accent:'#6fbf9a',
    shirt:'#edeaee', tie:'#2d4034', pin:'#aa8b44',
    shoe:'boot', shoeColor:'#3b3635', soleColor:'#272423',
    armStyle:'sleeve', weapon:'hammer', atk:'hammer' },

  kashimo:{ ...SHINJUKU_BODY, pro:{...SHINJUKU_BODY.pro}, name:'鹿紫云一', tag:'新宿五条素体 / 薄荷绿双髻、叠领与绑带宽裤',
    hair:'#b4eacb', hairDark:'#83bda2',
    cloth:'#eae7f2', clothDark:'#b5b0c8', lower:'#ebe8f3', accent:'#9fe8dc',
    outfit:'kashimoUniform', collar:'#ebe8f4', wraps:'#f3f3f1', wrapShade:'#c9cac9',
    shoe:'boot', shoeColor:'#a7b6c0', soleColor:'#85959f',
    hairType:'kashimoBuns', armStyle:'sleeve', weapon:'none', atk:'staff' },

  toji:{ ...SHINJUKU_BODY, pro:{...SHINJUKU_BODY.pro}, name:'伏黑甚尔', tag:'新宿素体 / 正脸丑宝与噬魂刀',
    hair:'#2b2e36', hairDark:'#181a21',
    gojoHairWidth:108, gojoHairHeight:106,
    inventoryCurse:true, tojiFeatures:true, hairType:'tojiPart', weapon:'soulBlade', atk:'slash' },

  hakari:{ name:'秤 金次', tag:'浅金后梳短发 / 墨绿高领外套 / 棕褐长裤',
    hair:'#e6c694', hairDark:'#b99a6b', skin:'#f9d5c4', skinDark:'#efc7b6',
    cloth:'#2c3531', clothDark:'#1b2420', collar:'#2c3632', pin:'#bea140',
    lower:'#70563d', accent:'#5affc8', outfit:'hakariCoat', hairType:'hakariSweep',
    armStyle:'sleeve', weapon:'none', atk:'punch', shoe:'boot', shoeColor:'#303033', soleColor:'#98854c',
    pro:{...BASE}, gameScale:1.18 },

  // 白色高领外套 + 青色内衬 + 刀
  uraume:{ name:'里梅', tag:'白色短发 / 红色侧发 / 黑白和装',
    hair:'#e8eaea', hairDark:'#b8c1c6', hairType:'uraumeBob', hairPatch:'#94313a',
    skin:'#f1d9cc', skinDark:'#cca99c', cloth:'#303038', clothDark:'#202127', lower:'#5d3c67',
    accent:'#b4d7ea', outfit:'uraumeRobe', robe:true, pleatedHakama:true,
    armStyle:'sleeve', shoe:'sneaker', flipflop:true, shoeColor:'#eae8de', soleColor:'#746342', strapColor:'#60406e',
    weapon:'none', atk:'punch', gameScale:1.13,
    pro:{headR:11.5,neck:.9,chest:15.4,waist:13,hip:15.8,torso:18.5,leg:17,armW:4.8,legW:7.4,hipSpread:1.85,shoeScale:.84}
  },
  miwa:{ name:'三轮霞', tag:'京都高专 / 蓝色长发 / 西装与佩刀',
    hair:'#6AB4E5', hairDark:'#3B6886', hairType:'long', hairLen:2.16, miwaFringe:true,
    skin:'#f9d7c4', skinDark:'#d8ac97',
    cloth:'#313142', clothDark:'#242635', lower:'#303140', accent:'#99d0ed',
    outfit:'suit', shirt:'#f5f4ee', tie:'#101524', cuff:'#eeeee8', jacketButtons:'#c7aa51',
    armStyle:'sleeve', shoe:'sneaker', shoeColor:'#985138', soleColor:'#33251d',
    weapon:'katana', katanaGrip:'#a83442', waistScabbard:true, atk:'slash', gameScale:1.14, bodyScale:1,
    pro:{headR:11.27,neck:.294,chest:15.582,waist:12.5,hip:16.464,torso:17.4,leg:24,armW:5.8,legW:7.6,hipSpread:2,ankleWidth:.84,shoeScale:.86}
  },
  takada:{ name:'小高田', tag:'黑色高双马尾 / 水手服与红领巾',
    hair:'#28252b', hairDark:'#17161c', hairType:'takadaTails', hairLen:1.45,
    skin:'#f3c9b3', skinDark:'#cc9c8b',
    cloth:'#f1f3ef', clothDark:'#c4ccd1', lower:'#343138', accent:'#a13c39',
    outfit:'takadaIdol', armStyle:'sleeve', cuff:'#30283a', wideSleeves:true,
    shoe:'sneaker', shoeColor:'#29282c', soleColor:'#171619', weapon:'none', atk:'punch',
    gameScale:1.18,
    pro:{headR:11.4,neck:1.15,chest:15,waist:11.5,hip:16,torso:19,leg:18,armW:4.4,legW:7.2,hipSpread:2,ankleWidth:.8,shoeScale:.82}
  },
  garuda:{ name:'凰轮 · 蛇形', garuda:'snake', cloth:'#d6c6a7', clothDark:'#66554f', accent:'#a7755b' },
  garudaBall:{ name:'凰轮 · 卷球', garuda:'ball', cloth:'#d6c6a7', clothDark:'#66554f', accent:'#a7755b' },
  yuki:{ name:'九十九由基', tag:'金色长发 / 高领短背心 / 红色工装裤',
    hair:'#f0e3ad', hairDark:'#b6a36f', hairType:'yukiPart', hairLen:2.4,
    skin:'#f0c9af', skinDark:'#ca9d87', cloth:'#27242b', clothDark:'#151419',
    lower:'#b64e53', accent:'#dfb65d', sash:'#892030', outfit:'yukiHighneck', cargoPants:true,
    armStyle:'bare', shoe:'boot', shoeColor:'#493b36', soleColor:'#a18c74',
    weapon:'none', atk:'punch', gameScale:1.16,
    pro:{headR:11.27,neck:.294,chest:15.582,waist:12.5,hip:16.464,torso:16.317,leg:24.5,armW:4.7,legW:7.6,hipSpread:2,ankleWidth:.84,shoeScale:.86}
  },
  choso:{ name:'胀相', tag:'中分散发 / 平直横纹 / 紫色围领与白灯笼裤',
    hair:'#382e29', hairDark:'#2c231f', hairType:'chosoBuns',
    bodyScale:1, chosoHairSize:100, chosoHairX:0, chosoHairY:0,
    skin:'#efd2bd', skinDark:'#e3c5b3', chosoMark:true,
    cloth:'#dedad4', clothDark:'#b4afa7', lower:'#dedad4', accent:'#403040',
    outfit:'chosoFlatRobe', armStyle:'sleeve', wideSleeves:true, chosoTrousers:true, wraps:'#a9a59e', wrapShade:'#918e88',
    shoe:'boot', shoeColor:'#47382e', soleColor:'#252326', weapon:'none', atk:'punch',
    pro:{headR:11.6,neck:1,chest:19,waist:15.3,hip:17.5,torso:20,armW:6.8,armL:14.5,leg:22,legW:8.7,hipSpread:2.5}
  },
  todo:{ name:'东堂葵', tag:'宽肩壮体 / 黑色束发 / 白腰布',
    hair:'#27262c', hairDark:'#141318', hairType:'todoSweep',
    skin:'#dfac83', skinDark:'#ae795f', cloth:'#dfac83', clothDark:'#a06e58',
    lower:'#303746', accent:'#e7e4dc', outfit:'todoWrap', sash:'#eeeae3',
    muscle:true, armStyle:'bare', hakama:true, darkInnerHakama:true, shoe:'sneaker',
    shoeColor:'#252a2d', soleColor:'#deddd8', weapon:'none', atk:'punch', gameScale:1.18,
    pro:{headR:11.4,neck:1.2,chest:23.8,waist:16.5,hip:17.6,torso:21,armW:7.1,armL:15.5,leg:17,legW:9.6,hipSpread:2.1}
  },
  naoya:{ name:'禅院直哉', tag:'人形 / 橄榄金碎发 / 深蓝和服与浅灰长袴',
    hair:'#b1a965', hairDark:'#777555', hairType:'naoyaFringe',
    skin:'#f9d6c3', skinDark:'#edc6b2', cloth:'#3a4350', clothDark:'#29313d', lower:'#bfc2c7',
    outfit:'naoyaHakama', inner:'#f0f0ed', collar:'#b0b5b6', cuff:'#f0f0ed', accent:'#b4ac64',
    wideSleeves:true, pleatedHakama:true,
    armStyle:'sleeve', hakama:true, shoe:'sneaker', flipflop:true,
    shoeColor:'#454746', soleColor:'#a59d60', strapColor:'#a8a164',
    weapon:'none', atk:'punch', gameScale:1.18,
    pro:{chest:18,hip:16,leg:17,legW:8.6}
  },
  yuta:{ name:'乙骨忧太', hair:'#404c53', hairDark:'#293237', skin:'#f2e0cc',
    cloth:'#efeff0', clothDark:'#adb0bb', lower:'#414247', accent:'#a8d8ff',
    outfit:'offsetJacket', collar:'#f8faf9', cuff:'#d4e0e4', shoe:'sneaker', shoeColor:'#f4f3ed', soleColor:'#d0cbc0',
    pin:'#a38a42', pro:{headR:11.4,torso:18,neck:1,leg:19.5,hip:17,chest:17.3},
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
  sukuna:{
    name:'宿傩 · 十影', tag:'伏黑惠之身 / 深色制服 / 黑刺发 / 脸上咒纹',
    hair:'#191b29', hairDark:'#10131d', skin:'#dfb99e',
    cloth:'#0e1320', clothDark:'#151c2c', lower:'#0e1320', vesselWaistAngle:0, lowerLight:'#303b50', pin:'#a99759', shoe:'boot', shoeColor:'#312f34', soleColor:'#413e46',
    accent:'#ff3a3a', marks:'#492b2b', eye:'#ff4a4a',
    hairType:'spike', spikeLen:.52, spikeCount:8, armStyle:'sleeve', cuff:'#0d1524',
    pro:{ headR:11.4, neck:1, torso:21.2, leg:20.2, chest:22.8, hip:20.8, armW:7.1, armL:14, legW:10.2, hipSpread:2.4 },
    bodyScale:1, wheel:false, atk:'slash', height:63, gameScale:1.27,
  },

  sukunaVessel2:{
    name:'受肉宿傩2', tag:'黑色尖发 / 双金扣制服 / 宿傩面纹',
    hair:'#1a1922', hairDark:'#111018', skin:'#eec4ab', marks:'#201f27',
    cloth:'#1b1a23', clothDark:'#14131b', lower:'#1c1b24', accent:'#ff3a3a', eye:'#ff4a4a', pin:'#c2aa70',
    shoe:'boot', shoeColor:'#222126', soleColor:'#17161d',
    hairType:'spike', armStyle:'sleeve', weapon:'none', atk:'punch', gameScale:1.27,
    outfit:'vesselUniform2',vesselWaistAngle:5.5,pro:{hip:14.8,legW:9.3,hipSpread:2.46,neck:.4,leg:14.7,armL:13.8,armW:6.2,torso:19.3,headR:10.3}
  },
  sukunaTenShadows:{
    name:'十影宿傩', tag:'浅色无袖交襟道服 / 黑腰带垂带 / 手臂咒纹',
    hair:'#242328', hairDark:'#1f1e23', skin:'#f7d1bc', marks:'#242225',
    cloth:'#cec3c6', clothDark:'#a2999e', lower:'#cec3c6', accent:'#ff3a3a', eye:'#ff4a4a', sash:'#26252b', tenShadows:true, pin:'#c2aa70',
    shoe:'boot', shoeColor:'#242329', soleColor:'#555152',
    hairType:'spike', armStyle:'bare', weapon:'none', atk:'punch', gameScale:1.41,bodyScale:1.11,
    outfit:'tenShadowsGi',
    gojoHairY:.1,gojoHairHeight:90,gojoHairWidth:100,
    pro:{headR:6.4,neck:.5,torso:10.2,leg:9.4,chest:12.1,hip:10.7,armL:8,armW:5.1,legW:6,hipSpread:2.46,shoeScale:.95,ankleWidth:1.01}
  },
  /* ---- 宿傩 · 原身：四臂两面，苍白肉体 + 敞开和服 ---- */
  sukunaTrue:{
    ...SUKUNA_TRUE_BODY, pro:{...SUKUNA_TRUE_BODY.pro}, name:'宿傩 · 原身', gameScale:1.409,
  },

  /* ---- 两面宿傩（玩家可操作）：同一套原身造型，沿用现行游戏对战倍率 ---- */
  ryomen:{
    ...SUKUNA_TRUE_BODY, pro:{...SUKUNA_TRUE_BODY.pro}, name:'两面宿傩', accent:'#ff5a4a', gameScale:1.06,
  },

  /* ---- 魔虚罗：灰白巨躯 + 头顶八辐法轮 ---- */
  mahoraga:{
    name:'魔虚罗', tag:'方肢巨躯 / 羽翼眼部 / 悬浮八柄法轮',
    // 躯干中调、手臂再压一档、腿再压一档：三层明度把宽肩巨躯拆开
    hair:null, skin:'#e3dcee', skinDark:'#bdb4d0',
    cloth:'#ddd6ea', clothDark:'#b0a7c6', lower:'#c3b9d6',
    accent:'#c8b878', marks:'#463d5e',
    hairType:null, armStyle:'bare', armTone:-0.09,
    wheel:true,
    pro:{ headR:13, neck:1, torso:27, leg:24, chest:30, hip:25, armW:11.0, armL:26, legW:13, hipSpread:3.2 },
    atk:'hammer', height:78, gameScale:1.8456,  // 78 单位 ×1.8456 ≈ 144px（体型再做 1.2 倍）
  },

  // 伏黑惠：独立的双扣偏襟制服、黑刺发与棕色短靴。
  megumi:{
    name:'伏黑惠', tag:'十种影法术 / 双扣偏襟高专制服 / 深蓝黑刺发',
    hair:'#262a3a', hairDark:'#1c202e', skin:'#fbd9c5', skinDark:'#f0c8b3',
    cloth:'#2b2e40', clothDark:'#1e2130', lower:'#2b2e3f',
    accent:'#c8a24a', pin:'#bc9c47', sash:'#70623d', bandColor:'#8e96a4', cuff:'#222737',
    hairType:'megumiSpiky', outfit:'megumiUniform', pattern:'none', armStyle:'sleeve',
    shoe:'boot', shoeColor:'#816632', soleColor:'#41413f',
    weapon:'none', atk:'slash',
    gameScale:1.18, height:60,
  },

  /* ---- 夏油杰：咒灵操术。深蓝袈裟 / 丸子头 + 单侧刘海 / 绿金田相腰布 / 袴 / 草履 ----
     bun / sideBang / panel / hakama / flipflop 都是本模型新增的可选字段 */
  geto:{
    name:'夏油杰', tag:'咒灵操术 / 深蓝袈裟 / 丸子头 / 右侧刘海',
    hair:'#20282d', hairDark:'#182025', hairType:'getoKesa', bun:true,
    skin:'#f8d7c5', skinDark:'#edc7b4', marks:'#3a2b24',
    cloth:'#2c2c44', clothDark:'#202034', lower:'#2a2a40',
    accent:'#b49cff', sash:'#cc9d3d',
    outfit:'getoKesa', pattern:'none', armStyle:'sleeve', drapedSleeves:true,
    panel:true, patchworkKesa:true, panelColor:'#2e4332', panelLine:'#cc9d3d',
    shoe:'sneaker', shoeColor:'#e4e0e8', soleColor:'#99874c',
    flipflop:true, strapColor:'#8f2b25', pleatedHakama:true,
    weapon:'none', atk:'punch',
    pro:{ headR:12, neck:1, torso:19, leg:16, chest:19, hip:17, armW:6.2, armL:14, legW:9.2, hipSpread:2.45 },
    gameScale:1.18,
  },

  // 高专版沿用袈裟版骨架与面部，换短束发、立领制服和宽腿裤。
  getoHy:{ name:'夏油杰', tag:'高专 / 短束发 / 单扣制服与宽腿裤',
    hair:'#20282d', hairDark:'#182025', hairType:'getoShort', bun:true,
    skin:'#f8d7c5', skinDark:'#edc7b4', marks:'#3a2b24',
    cloth:'#313545', clothDark:'#202431', lower:'#303443',
    accent:'#b49cff', collar:'#292e3c', pin:'#c8a24a',
    outfit:'getoHyUniform', pattern:'none', armStyle:'sleeve',
    shoe:'boot', shoeColor:'#303138', soleColor:'#171920',
    weapon:'none', atk:'punch',
  },
};
Object.assign(CHARS.getoHy,{pro:{...CHARS.geto.pro},gameScale:CHARS.geto.gameScale});
CHARS.yukiMaoniang = {
  ...CHARS.yuki, name:'九十九由基 · 猫娘联动', tag:'金色猫耳 / 蝴蝶结与荷叶裙',
  pro:{...CHARS.yuki.pro}, outfit:'yukiMaoniang', cargoPants:false,
  skin:'#f6cfb9', skinDark:'#c79480',
  cloth:'#332735', clothDark:'#211b28', lower:'#544250', sash:'#a33e5a',
  cuff:'#453042', accent:'#deb66b', shoeColor:'#302634'
};
// 普通与猫耳版共用方臂、头脸、身材和动作；联动版只替换服饰。
const TODO_REFERENCE_PRO = {...CHARS.todo.pro};
Object.assign(CHARS.todo,{
  tag:'方臂 / 束发 / 额角伤疤 / 白腰布',
  outfit:'todoReference', hairType:'todoTopknotFlat', hair:'#2b2a30', hairDark:'#232328',
  skin:'#e8bc96', skinDark:'#d8ac89', cloth:'#e8bc96', clothDark:'#ab8063',
  lower:'#353949', sash:'#dedde2', shoeColor:'#242428', soleColor:'#d9d7dc'
});
function todoCatBase(todo){
  return Object.assign({},todo,{
    name:'东堂葵 · 猫娘联动', tag:'猫耳 / 金边短褂 / 金铃和装', outfit:'todoMaoniang',
    pro:Object.assign({},todo.pro), lower:'#392a40', accent:'#d4aa55', sash:'#762b48',
    shoeColor:'#2d2433', soleColor:'#987339', todoEarSize:100, todoEarAngle:0
  });
}
CHARS.todoMaoniang=todoCatBase(CHARS.todo);

/* ============================================================
   躯干 / 腿 / 手臂 / 头发 / 头（与七人素体同一套，改成按 T 取尺寸）
   ============================================================ */
function torsoPath(c, ch){
  c.beginPath();
  if(ch && ch.outfit==='gojoShinjuku'){
    const x=T.chest*.5,h=T.torso;
    c.moveTo(-x,-h);c.lineTo(x,-h);c.lineTo(x,-h*.59);
    c.lineTo(x*.85,-h*.20);c.lineTo(x*.90,0);
    c.lineTo(-x*.90,0);c.lineTo(-x*.85,-h*.20);c.lineTo(-x,-h*.59);
    c.closePath();return;
  }
  if(T.waist){
    const shoulder=T.chest*.5, waist=T.waist*.5, hem=T.hip*.5;
    c.moveTo(-shoulder,-T.torso);
    c.lineTo(shoulder,-T.torso);
    c.quadraticCurveTo(shoulder,-T.torso*.70,waist,-T.torso*.30);
    c.lineTo(hem,0);
    c.lineTo(-hem,0);
    c.lineTo(-waist,-T.torso*.30);
    c.quadraticCurveTo(-shoulder,-T.torso*.70,-shoulder,-T.torso);
    c.closePath();
    return;
  }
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
  torsoPath(c,ch);
  c.fillStyle=ch.cloth; c.fill();
  c.save();
  torsoPath(c,ch); c.clip();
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
function drawGojoTrouserLeg(c,ch,side){
  const lit=side>0, origin=lit?616:371;
  const x=v=>(v-origin)*T.legW/190;
  const y=v=>(v-1154)*T.leg/339;
  const panel=(color,points)=>{
    c.fillStyle=color;c.beginPath();c.moveTo(x(points[0][0]),y(points[0][1]));
    for(const [px,py] of points.slice(1))c.lineTo(x(px),y(py));
    c.closePath();c.fill();
  };
  const cloth=shade(ch.lower,lit?.16:-.14), fold=shade(ch.lower,lit?-.24:-.34);
  panel(cloth,lit?[[493,1154],[686,1153],[740,1346],[713,1396],[696,1409],[669,1417],[548,1417],[520,1411],[495,1399]]:
    [[294,1154],[490,1154],[495,1398],[471,1411],[445,1417],[319,1417],[279,1406],[263,1388],[241,1345]]);
  if(lit){
    panel(fold,[[621,1220],[691,1348],[662,1366],[654,1329]]);
    panel(fold,[[519,1410],[527,1385],[599,1366],[538,1411],[669,1402],[686,1376],[740,1346],[713,1396],[696,1409],[669,1417]]);
  } else {
    panel(fold,[[357,1218],[315,1358],[287,1334]]);
    panel(fold,[[241,1345],[303,1380],[313,1400],[443,1411],[453,1385],[350,1396],[474,1333],[490,1249],[495,1398],[471,1411],[445,1417],[319,1417],[279,1406],[263,1388]]);
  }
  panel(shade(ch.lower,lit?.20:-.17),lit?[[535,1416],[673,1416],[672,1428],[535,1428]]:[[314,1416],[453,1416],[451,1428],[314,1428]]);
  panel(lit?ch.skin:shade(ch.skin,-.16),lit?[[548,1428],[661,1428],[661,1439],[548,1439]]:[[326,1428],[441,1428],[441,1439],[326,1439]]);
  if(!ch.shoe || ch.shoe==='none') return;
  const left=lit?529:284, right=lit?702:458;
  const upper=ch.shoeColor||'#202431',sole=ch.soleColor||'#c4bcc0';
  c.fillStyle=lit?upper:shade(upper,-.10);
  c.beginPath();c.moveTo(x(left),y(1474));
  c.quadraticCurveTo(x(lit?534:292),y(1451),x(lit?548:326),y(1438));
  c.lineTo(x(lit?661:441),y(1438));
  c.quadraticCurveTo(x(lit?692:452),y(1446),x(right),y(1474));c.closePath();c.fill();
  panel(lit?shade(sole,.55):shade(sole,-.14),[[left,1474],[right,1474],[right,1494],[left,1494]]);
}
function drawLeg(c,ch,hipY,side,ang,main,dark,shoeOnly=false){
  c.save();
  c.translate(side*T.hipSpread,hipY);
  c.rotate(-ang);
  const w=T.legW, L=T.leg;
  if(ch.outfit==='gojoShinjuku' && !ch.classicModel){
    drawGojoTrouserLeg(c,ch,side);c.restore();return;
  }
  if(shoeOnly){
    drawYuji68Shoe(c,ch,w,L,side);
    c.restore();
    return;
  }
  c.beginPath();
  if(ch.chosoTrousers){
    c.moveTo(-w*.53,-1); c.lineTo(w*.53,-1);
    c.bezierCurveTo(w*.68,L*.25,w*.93,L*.58,w*.79,L*.71);
    c.quadraticCurveTo(w*.65,L*.88,w*.39,L*.91);
    c.lineTo(-w*.37,L*.91);
    c.quadraticCurveTo(-w*.67,L*.86,-w*.82,L*.71);
    c.bezierCurveTo(-w*.95,L*.57,-w*.63,L*.22,-w*.53,-1); c.closePath();
  } else if(ch.yuji68 && ch.cargoPants){
    c.moveTo(-w*.54,-1); c.lineTo(w*.54,-1);
    c.quadraticCurveTo(w*.63,L*.42,w*.57,L*.67);
    c.lineTo(w*.46,L*.91); c.lineTo(-w*.46,L*.91);
    c.lineTo(-w*.57,L*.67); c.quadraticCurveTo(-w*.63,L*.42,-w*.54,-1);
    c.closePath();
  } else if(ch.cargoPants){
    c.moveTo(-w*.54,-1); c.lineTo(w*.54,-1);
    c.lineTo(w*.69,L*.48); c.lineTo(w*.63,L*.76);
    c.lineTo(w*.72,L*.86); c.lineTo(w*.46,L*.91);
    c.lineTo(-w*.47,L*.91); c.lineTo(-w*.70,L*.81);
    c.lineTo(-w*.62,L*.52); c.closePath();
  } else if(ch.pleatedHakama){
    c.rect(-w*.40,L-6,w*.80,6);
  } else if(ch.hakama){
    // 袴：裤腿比腿宽、膝下收口。只换轮廓，骨架尺寸不动
    c.moveTo(-w*0.52,-1); c.lineTo(w*0.52,-1);
    c.lineTo(w*0.82,L*0.66); c.lineTo(w*0.62,L-3.2);
    c.lineTo(-w*0.62,L-3.2); c.lineTo(-w*0.82,L*0.66);
  } else {
    if(T.ankleWidth){
      const ankle=w*T.ankleWidth*.5;
      c.moveTo(-w*.5,-1); c.lineTo(w*.5,-1);
      c.lineTo(w*.44,L*.57); c.lineTo(ankle,L);
      c.lineTo(-ankle,L); c.lineTo(-w*.44,L*.57);
      c.closePath();
    } else {
      c.rect(-w/2,-1,w,L+1);
    }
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
    c.fillRect(-w/2-1,-2,w*(ch.yuji68 && side>0 ? .48 : .38),L+6);
    c.fillStyle='#ffffff'; c.globalAlpha=.06;
    c.fillRect(w*0.18,-2,w*0.32,L+6);
  }
  if(ch.yuji68 && ch.cargoPants){
    const pocketX=side*w*.30;
    c.fillStyle=shade(main,-.13);
    c.fillRect(pocketX-w*.21,L*.33,w*.42,L*.23);
    c.fillStyle=shade(main,.09);
    c.fillRect(pocketX-w*.21,L*.33,w*.42,L*.055);
  } else if(ch.cargoPants){
    const pocketX = side * w * .37;
    c.fillStyle=shade(ch.lower,-.31);
    c.beginPath(); c.moveTo(-side*w*.43,L*.43); c.lineTo(side*w*.19,L*.67);
    c.lineTo(-side*w*.48,L*.84); c.lineTo(-side*w*.15,L*.64); c.closePath(); c.fill();
    c.fillStyle=shade(ch.lower,-.18);
    c.fillRect(pocketX-w*.29,L*.32,w*.58,L*.29);
    c.fillStyle=shade(ch.lower,.17);
    c.fillRect(pocketX-w*.31,L*.31,w*.62,L*.095);
    c.fillStyle=shade(ch.lower,-.29);
    c.fillRect(pocketX-w*.29,L*.405,w*.58,.45);
  }
  c.restore();
  if(ch.outfit==='yukiMaoniang'){
    const thigh=side<0?shade(ch.skin,-.18):ch.skin;
    todoCatPoly(c,[[-w*.46,L*.22],[w*.46,L*.22],[w*.43,L*.56],[-w*.43,L*.56]],thigh);
    c.fillStyle='#2f242e';c.fillRect(-w*.43,L*.54,w*.86,1.05);
    c.fillStyle=ch.accent;c.fillRect(w*.12,L*.54,1.25,.8);
  }
  // 漏瑚：靴筒 + 暗红鞋底（跟着腿的旋转一起走）
  if(ch.boot){
    c.fillStyle=ch.boot; c.fillRect(-w/2-0.5, L-4.4, w+1, 4.6);
    c.fillStyle=ch.sole; c.fillRect(-w/2-0.5, L-0.8, w+1, 1.0);
    c.fillStyle=hexA('#ffffff',.08); c.fillRect(-w/2-0.5, L-4.4, w+1, 0.8);
  }
  if(ch.chosoTrousers){
    c.fillStyle=ch.wraps; c.fillRect(-w*.34,L*.86,w*.68,L*.14);
    c.fillStyle=ch.wrapShade; c.fillRect(-w*.34,L*.88,w*.68,.48);
    c.fillRect(-w*.34,L*.93,w*.68,.48);
  } else if(ch.wraps){
    c.fillStyle=ch.wraps; c.fillRect(-w*.43,L*.54,w*.86,L*.46);
    c.fillStyle=ch.wrapShade;
    for(let y=L*.57;y<L-3;y+=2.1) c.fillRect(-w*.43,y,w*.86,.55);
  }
  // 编辑器：鞋。仍是同一套矩形语言 —— 腿末一截色块 + 一条鞋底线，不画鞋头曲线
  if(ch.shoe && ch.shoe!=='none' && !ch.yuji68){
    const sc=ch.shoeColor||'#f0f1f4', so=ch.soleColor||'#20222a';
    c.save();
    if(T.shoeScale){
      c.translate(0,L);
      c.scale(T.shoeScale,.93);
      c.translate(0,-L);
    }
    if(ch.shoe==='boot' && ch.cargoPants){
      const shoeHalf=w*.48;
      const detailHalf=shoeHalf*.94;
      c.fillStyle=sc; c.fillRect(-shoeHalf,L-3.5,shoeHalf*2,3.9);
      c.save();
      c.beginPath(); c.rect(-shoeHalf,L-3.5,shoeHalf*2,3.9); c.clip();
      c.fillStyle=shade(sc,.36); c.fillRect(-detailHalf,L-2.9,detailHalf*2,.55);
      c.fillStyle=shade(sc,.60);
      c.fillRect(side*shoeHalf*.59-.45,L-3.05,.9,.95);
      c.fillRect(-w*.17,L-1.95,w*.34,.36);
      c.fillRect(-w*.17,L-1.23,w*.34,.36);
      c.restore();
      const soleHalf = w*.61;
      c.fillStyle=so; c.fillRect(-soleHalf,L-.52,soleHalf*2,1.2);
    } else if(ch.shoe==='boot'){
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
    c.restore();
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

  if(ch.outfit==='uraumeRobe'){
    const sleeve=dark ? '#e1e4eb' : ch.cloth;
    c.fillStyle=sleeve;
    c.beginPath();
    c.moveTo(-w*.52,-w*.36); c.lineTo(w*.50,-w*.32);
    c.quadraticCurveTo(w*.64,L*.45,w*.91,L*.84);
    c.lineTo(-w*.79,L*1.03);
    c.quadraticCurveTo(-w*.65,L*.47,-w*.52,-w*.36);
    c.fill();
    c.fillStyle=dark?'#adb5c2':ch.clothDark;
    c.beginPath(); c.moveTo(-w*.54,L*.25);
    c.quadraticCurveTo(-w*.58,L*.62,-w*.76,L*.93);
    c.lineTo(-w*.48,L*.87); c.quadraticCurveTo(-w*.31,L*.51,-w*.54,L*.25);
    c.fill();
  } else if(ch.drapedSleeves){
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
    c.fillStyle=dark ? shade(ch.cuff||'#eeeee7',-.24) : ch.cuff||'#eeeee7';
    c.fillRect(-w*.45,L*.69,w*.90,L*.32);
    if(ch.outfit==='takadaIdol'){
      c.fillStyle=dark ? shade(ch.accent,-.35) : shade(ch.accent,-.13);
      c.fillRect(-w*.45,L*.76,w*.90,.5);
      c.fillRect(-w*.45,L*.85,w*.90,.5);
    }
  } else if(st==='bare'){
    // 背心：整条手臂裸露。肩头压暗一档，再按角色的 armTone 整体沉一档，
    // 否则浅色皮肤 + 浅色躯干会连成一块板
    const skinTone = ch.armTone ? shade(ch.skin, ch.armTone) : ch.skin;
    c.beginPath(); c.rect(-w/2,-w*0.44,w,L+w*0.44);
    c.fillStyle = dark? shade(skinTone,ch.outfit==='yukiMaoniang' ? -.075 : -.20) : skinTone; c.fill();
    c.fillStyle = hexA('#000000', dark ? (ch.outfit==='yukiMaoniang' ? .10 : .20) : .11);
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
  if(ch.outfit==='yukiMaoniang'){
    for(const band of [L*.23,L*.87]){
      c.fillStyle='#eaddE9';
      for(let i=0;i<5;i++){
        c.beginPath();c.arc(-w*.45+i*w*.225,band-.5,.63,0,Math.PI*2);c.fill();
      }
      c.fillStyle=ch.cuff;c.fillRect(-w*.55,band,w*1.1,1.7);
      c.fillStyle=ch.sash;c.fillRect(-w*.55,band+.5,w*1.1,.55);
    }
  }
  const hs=w*0.84;
  if(ch.claw){
    // 编辑器：爪（遍杀）。掌仍是一个小方块，三根爪是三个尖三角
    const cc=ch.clawColor||'#e8e6de';
    c.beginPath(); c.rect(-hs*0.46,L-hs*0.30,hs*0.92,hs*0.56);
    c.fillStyle = dark? shade(ch.skin,ch.outfit==='yukiMaoniang' ? -.13 : -.30) : shade(ch.skin,-0.14); c.fill();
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
    c.fillStyle = dark? shade(ch.skin,ch.outfit==='yukiMaoniang' ? -.13 : -.30) : shade(ch.skin,-0.14); c.fill();
  }
  if(ch.outfit==='todoMaoniang'){
    c.fillStyle=dark?'#302535':'#492d41';c.fillRect(-w*.54,L*.61,w*1.08,L*.36);
    c.fillStyle='#d2af72';c.fillRect(-w*.54,L*.90,w*1.08,.7);
    c.fillStyle='#eadde7';
    for(let i=0;i<5;i++){c.beginPath();c.ellipse(-w*.44+i*w*.22,L*.60,.85,.7,0,0,Math.PI*2);c.fill();}
    c.fillStyle='#762b48';c.fillRect(-w*.51,L*.15,w*1.02,1.5);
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
  if(ch.hairType==='takadaTails'){
    const length=ch.hairLen||1.45;
    c.save(); c.translate(0,hy); c.scale(r,r);
    for(const side of [-1,1]){
      c.save(); c.scale(side,1);
      const tip=length*(side<0?.93:1.05);
      c.fillStyle=ch.hairDark;
      c.beginPath(); c.moveTo(.79,-.83);
      c.quadraticCurveTo(.97,-1.10,1.18,-1.23);
      c.quadraticCurveTo(1.32,-1.28,1.42,-1.03);
      c.bezierCurveTo(1.57,-.61,1.30,.48,1.46,tip);
      c.quadraticCurveTo(1.23,tip-.19,1.16,tip-.38);
      c.lineTo(1.21,tip-.11);
      c.bezierCurveTo(.95,.92,1.04,.13,.85,-.22);
      c.closePath(); c.fill();
      c.fillStyle=ch.hair;
      c.beginPath(); c.moveTo(.94,-.88);
      c.bezierCurveTo(1.11,-1.21,1.33,-1.08,1.35,-.69);
      c.bezierCurveTo(1.41,-.26,1.19,.46,1.31,tip-.23);
      c.bezierCurveTo(1.10,.66,1.17,-.07,.94,-.88);
      c.fill();
      c.fillStyle=shade(ch.hair,.18);
      c.beginPath(); c.moveTo(1.06,-.98);
      c.bezierCurveTo(1.27,-1.13,1.34,-.66,1.28,-.26);
      c.quadraticCurveTo(1.26,-.74,1.06,-.98); c.fill();
      c.restore();
    }
    c.restore(); return;
  }
  if(ch.hairType==='chosoBuns') return; // 扎发与鬓角由专用发型绘制。
  if(ch.hairType==='yukiPart'){
    const length=ch.hairLen||2.4;
    c.save();c.translate(0,hy);c.scale(r,r);
    c.fillStyle=ch.hairDark;
    c.beginPath();c.ellipse(0,-.49,1.05,.77,0,0,Math.PI*2);c.fill();
    c.beginPath();c.moveTo(-.95,-.54);c.quadraticCurveTo(-.93,1.49,-1.32,length);
    c.quadraticCurveTo(-.51,length-.24,.62,length-.13);
    c.quadraticCurveTo(1.08,1.41,.94,-.55);c.closePath();c.fill();
    c.fillStyle=ch.hair;
    for(const side of [-1,1]){
      c.save();c.scale(side,1);c.beginPath();c.moveTo(.57,-.74);
      c.quadraticCurveTo(1.1,-.3,1.04,1);
      c.quadraticCurveTo(1.09,2.38,1.24,length);
      c.lineTo(.99,length-.25);c.lineTo(.84,length-.04);
      c.quadraticCurveTo(.94,1.25,.57,-.74);c.fill();c.restore();
    }
    c.restore();return;
  }
  if(ch.hairType==='getoStudent'){
    if(ch.bun){
      c.fillStyle=ch.hairDark;
      c.beginPath(); c.ellipse(r*.19,hy-r*1.25,r*.32,r*.24,.12,0,Math.PI*2); c.fill();
      c.fillStyle=ch.hair;
      c.beginPath(); c.ellipse(r*.17,hy-r*1.32,r*.24,r*.15,.12,0,Math.PI*2); c.fill();
    }
    return;
  }
  if(ch.hairType==='gojoStudent'){
    c.save();
    c.translate(0,hy); c.scale(r,r);
    c.fillStyle=ch.hairDark;
    c.beginPath();
    c.moveTo(-.93,-.35);
    c.bezierCurveTo(-1.20,-1.02,-.60,-1.32,.02,-1.32);
    c.bezierCurveTo(.70,-1.31,1.17,-.92,.97,-.32);
    c.quadraticCurveTo(1.02,.00,.98,.29);
    c.lineTo(.87,.19); c.quadraticCurveTo(.85,.43,.69,.54);
    c.lineTo(.70,.30);
    c.quadraticCurveTo(0,.54,-.70,.28);
    c.lineTo(-.72,.46); c.quadraticCurveTo(-.93,.31,-.89,.17);
    c.lineTo(-1.00,.26); c.quadraticCurveTo(-1.05,-.04,-.93,-.35);
    c.closePath(); c.fill();
    c.restore();
    return;
  }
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
  if(ch.hairType==='gojoShinjuku'){
    c.save();c.translate(ch.gojoHairX||0,hy+(ch.gojoHairY||0));
    c.scale(r*(ch.gojoHairWidth==null?100:ch.gojoHairWidth)/100,r*(ch.gojoHairHeight==null?100:ch.gojoHairHeight)/100);
    const fringe=(ch.gojoHairFringe==null?100:ch.gojoHairFringe)/100;
    // 参考图坐标映射到头部局部坐标，刘海滑杆只拉伸发际线以下的部分。
    const px=x=>(x-495)/220;
    const py=y=>{
      const local=(y-534)/220;
      return local>-.5?-.5+(local+.5)*fringe:local;
    };
    const lock=(color,x,y,curves)=>{
      c.fillStyle=color;c.beginPath();c.moveTo(px(x),py(y));
      for(const [cx,cy,ex,ey] of curves)c.quadraticCurveTo(px(cx),py(cy),px(ex),py(ey));
      c.closePath();c.fill();
    };
    lock(ch.hair,220,584,[
      [233,558,245,526],[213,537,182,534],[225,502,241,458],
      [197,462,161,430],[216,417,251,375],[208,360,189,321],
      [232,338,299,302],[265,280,262,236],[308,275,365,259],
      [339,230,356,171],[369,218,423,234],[446,176,505,147],
      [477,187,502,225],[573,193,599,169],[599,213,581,247],
      [652,238,714,208],[690,268,658,295],[732,308,789,278],
      [766,327,730,356],[778,358,816,335],[792,390,751,413],
      [781,429,824,431],[791,465,740,475],[756,509,792,527],
      [764,536,730,529],[737,557,751,584],[717,571,700,532],
      [685,575,668,605],[665,552,638,489],[636,532,615,568],
      [606,516,578,451],[564,526,547,565],[546,519,539,481],
      [528,531,488,567],[515,514,498,447],[486,512,464,556],
      [462,502,450,453],[432,506,435,555],[403,518,398,466],
      [371,513,357,566],[345,534,349,501],[326,555,317,604],
      [304,589,291,533],[264,568,220,584]
    ]);
    const shadow=ch.hairDark;
    lock(shadow,182,534,[[225,502,241,458],[197,462,161,430],[216,417,251,375],
      [208,360,189,321],[232,338,299,302],[273,284,262,236],
      [291,279,347,300],[385,296,429,286],[350,345,299,431],
      [374,374,503,274],[449,351,401,443],[401,413,403,395],
      [367,425,352,460],[345,532,318,570],[307,538,310,490],
      [299,501,295,511],[297,486,298,465],[264,489,245,526],[215,537,182,534]]);
    lock(shadow,365,259,[[339,230,356,171],[361,239,403,257],[387,262,365,259]]);
    lock(shade(shadow,-.10),524,453,[[537,385,537,325],[536,301,535,282],[589,356,524,453]]);
    lock(shadow,671,422,[[634,342,570,283],[641,305,671,422]]);
    lock(shadow,668,605,[[662,559,640,511],[640,491,640,483],[668,541,668,605]]);
    lock(shadow,751,584,[[732,574,700,532],[737,562,751,584]]);
    lock(shade(shadow,-.12),262,620,[[263,591,262,568],[274,558,278,550],[281,583,262,620]]);
    lock(shadow,791,527,[[760,531,731,529],[727,513,723,500],[760,523,791,527]]);
    c.restore();return;
  }
  if(ch.hairType==='takadaTails'){
    c.save(); c.translate(0,hy); c.scale(r,r);
    c.fillStyle=ch.hair;
    c.beginPath(); c.moveTo(-.99,.39);
    c.bezierCurveTo(-1.17,-.17,-1.09,-.86,-.65,-1.13);
    c.bezierCurveTo(-.30,-1.37,.23,-1.39,.62,-1.17);
    c.bezierCurveTo(1.02,-.96,1.15,-.50,1.04,-.02);
    c.quadraticCurveTo(1.00,.22,.85,.38);
    c.quadraticCurveTo(.90,.02,.69,-.33);
    c.quadraticCurveTo(.72,-.08,.56,.12);
    c.quadraticCurveTo(.56,-.15,.42,-.43);
    c.quadraticCurveTo(.47,-.07,.31,.18);
    c.quadraticCurveTo(.29,-.14,.17,-.46);
    c.quadraticCurveTo(.21,-.03,.04,.23);
    c.quadraticCurveTo(.04,-.11,-.06,-.43);
    c.quadraticCurveTo(-.08,-.02,-.23,.16);
    c.quadraticCurveTo(-.20,-.11,-.27,-.37);
    c.quadraticCurveTo(-.34,-.01,-.51,.16);
    c.quadraticCurveTo(-.47,-.10,-.48,-.30);
    c.quadraticCurveTo(-.62,-.04,-.73,.13);
    c.quadraticCurveTo(-.76,.01,-.73,-.17);
    c.quadraticCurveTo(-.93,.17,-.99,.39);
    c.closePath(); c.fill();
    // 上方两片窄色块顺着分发方向收束，留出刘海之间的空隙。
    c.fillStyle=shade(ch.hair,.11);
    c.beginPath(); c.moveTo(.18,-1.22);
    c.quadraticCurveTo(-.50,-1.26,-.88,-.67);
    c.quadraticCurveTo(-.45,-1.08,.18,-1.22); c.fill();
    c.beginPath(); c.moveTo(.30,-1.20);
    c.quadraticCurveTo(.77,-1.09,.94,-.65);
    c.quadraticCurveTo(.62,-1.04,.30,-1.20); c.fill();
    c.restore(); return;
  }
  if(ch.hairType==='chosoBuns'){
    const size=(ch.chosoHairSize==null?100:ch.chosoHairSize)/100;
    c.save(); c.translate(ch.chosoHairX==null?0:ch.chosoHairX,hy+(ch.chosoHairY==null?1.6:ch.chosoHairY));
    c.scale(r*1.08*size,r*1.06*size);
    for(const side of [-1,1]){
      c.save(); c.scale(side,1);
      c.translate(.40,-1.02);
      c.rotate(side > 0 ? -.05 : .08);
      c.fillStyle=ch.hair;
      c.beginPath(); c.moveTo(-.14,.07);
      c.quadraticCurveTo(-.24,-.34,-.44,-.61);
      c.quadraticCurveTo(-.24,-.51,-.08,-.28);
      c.quadraticCurveTo(-.08,-.52,.04,-.78);
      c.quadraticCurveTo(.03,-.52,.18,-.32);
      c.quadraticCurveTo(.28,-.59,.25,-.85);
      c.quadraticCurveTo(.44,-.58,.36,-.30);
      c.quadraticCurveTo(.68,-.45,.96,-.73);
      c.quadraticCurveTo(.84,-.35,.55,-.20);
      c.quadraticCurveTo(.89,-.23,1.05,-.37);
      c.quadraticCurveTo(.89,-.07,.62,-.08);
      c.quadraticCurveTo(.88,.03,1.01,.02);
      c.quadraticCurveTo(.79,.15,.56,.05);
      c.quadraticCurveTo(.68,.24,.86,.28);
      c.quadraticCurveTo(.60,.33,.30,.15);
      c.lineTo(.02,.24); c.closePath(); c.fill();
      c.fillStyle=shade(ch.hair,.27);
      c.beginPath(); c.moveTo(.03,.05); c.quadraticCurveTo(.41,-.13,.85,-.59);
      c.quadraticCurveTo(.53,-.14,.20,.06); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(.19,-.02); c.quadraticCurveTo(.49,-.07,.85,-.17);
      c.quadraticCurveTo(.61,.02,.32,.04); c.closePath(); c.fill();
      c.fillStyle=ch.hairDark;
      c.beginPath(); c.ellipse(.04,.07,.17,.085,-.28,0,Math.PI*2); c.fill();
      c.restore();
    }
    c.fillStyle=ch.hair;
    c.beginPath(); c.moveTo(-.88,-.16);
    c.quadraticCurveTo(-.86,-.87,-.48,-1.04);
    c.quadraticCurveTo(-.24,-1.19,0,-1.10);
    c.quadraticCurveTo(.25,-1.19,.49,-1.04);
    c.quadraticCurveTo(.86,-.86,.88,-.16);
    c.quadraticCurveTo(.62,-.56,.10,-.57);
    c.quadraticCurveTo(-.48,-.64,-.88,-.16); c.closePath(); c.fill();
    c.fillStyle=shade(ch.hair,.19);
    c.beginPath(); c.moveTo(-.64,-.91);
    c.quadraticCurveTo(-.37,-1.10,-.06,-1.04);
    c.quadraticCurveTo(-.39,-1.01,-.64,-.91); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(.62,-.93);
    c.quadraticCurveTo(.37,-1.11,.10,-1.04);
    c.quadraticCurveTo(.39,-1.02,.62,-.93); c.closePath(); c.fill();
    c.translate(0,.16);
    for(const side of [-1,1]){
      c.save(); c.scale(side,1);
      c.fillStyle=ch.hair;
      c.beginPath(); c.moveTo(.74,-.57);
      c.quadraticCurveTo(.91,-.47,1.12,-.50);
      c.quadraticCurveTo(1.04,-.37,.92,-.38);
      c.quadraticCurveTo(1.01,-.27,1.11,-.25);
      c.quadraticCurveTo(.97,-.21,.87,-.31); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(.025,-.84);
      c.quadraticCurveTo(.16,-1.12,.42,-1.02);
      c.quadraticCurveTo(.74,-.94,.88,-.43);
      c.quadraticCurveTo(.84,-.28,.77,-.22);
      c.quadraticCurveTo(.79,-.46,.60,-.64);
      c.quadraticCurveTo(.65,-.40,.54,-.24);
      c.quadraticCurveTo(.56,-.51,.37,-.72);
      c.quadraticCurveTo(.17,-.89,.025,-.84); c.closePath(); c.fill();

      c.fillStyle=shade(ch.hair,.29);
      c.beginPath(); c.moveTo(.12,-.96);
      c.quadraticCurveTo(.55,-1.10,.82,-.49);
      c.quadraticCurveTo(.60,-.93,.18,-.92); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(.28,-.88);
      c.quadraticCurveTo(.49,-.90,.60,-.63);
      c.quadraticCurveTo(.47,-.80,.30,-.83); c.closePath(); c.fill();
      c.restore();
    }
    c.fillStyle=ch.hairDark;
    c.beginPath(); c.moveTo(-.24,-.88);
    c.quadraticCurveTo(-.32,-.65,-.23,-.34);
    c.quadraticCurveTo(-.22,-.64,-.09,-.83); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-.12,-.87);
    c.quadraticCurveTo(.00,-.66,.015,-.32);
    c.quadraticCurveTo(.11,-.58,.04,-.86); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(.13,-.87);
    c.quadraticCurveTo(.23,-.67,.22,-.39);
    c.quadraticCurveTo(.36,-.64,.26,-.88); c.closePath(); c.fill();
    c.restore(); return;
  }
  if(ch.hairType==='yukiPart'){
    c.save();c.translate(0,hy);c.scale(r,r);
    // 中分的发顶、额角的发根，以及沿眉眼垂下的细束。
    c.fillStyle=ch.hair;
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      c.beginPath();c.moveTo(0,-1.47);
      c.bezierCurveTo(.54,-1.61,1.02,-1.25,1.08,-.62);
      c.quadraticCurveTo(1.15,-.09,1.01,.34);
      c.quadraticCurveTo(.92,.59,.72,.73);
      c.quadraticCurveTo(.84,.44,.85,.17);
      c.quadraticCurveTo(.76,.46,.66,.49);
      c.quadraticCurveTo(.75,.24,.73,-.13);
      c.quadraticCurveTo(.67,.10,.57,.16);
      c.quadraticCurveTo(.62,-.12,.55,-.52);
      c.quadraticCurveTo(.49,-.27,.42,-.29);
      c.quadraticCurveTo(.45,-.43,.32,-.54);
      c.quadraticCurveTo(.22,-.60,0,-.33);
      c.lineTo(0,-1.47);c.fill();

      c.strokeStyle=ch.hairDark;c.lineWidth=.025;c.lineCap='round';
      c.beginPath();c.moveTo(.38,-.58);c.quadraticCurveTo(.45,-.48,.44,-.42);
      c.moveTo(.55,-.81);c.quadraticCurveTo(.68,-.52,.61,-.20);
      c.moveTo(.74,-.91);c.bezierCurveTo(.88,-.68,.88,-.23,.77,.20);
      c.moveTo(.88,-.73);c.quadraticCurveTo(1.02,-.20,.91,.36);c.stroke();
      c.restore();
    }
    c.restore();return;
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
  if(ch.hairType==='uraumeBob'){
    c.save(); c.translate(0,hy); c.scale(r,r);
    c.fillStyle=ch.hairDark;
    c.beginPath();
    c.moveTo(-1.08,.72); c.quadraticCurveTo(-1.25,-.37,-.96,-.93);
    c.bezierCurveTo(-.52,-1.52,.53,-1.51,.95,-.96);
    c.quadraticCurveTo(1.22,-.60,1.09,.73);
    c.lineTo(.84,.86); c.lineTo(.77,-.23); c.lineTo(-.77,-.23);
    c.lineTo(-.81,.85); c.closePath(); c.fill();
    c.fillStyle=ch.hair;
    c.beginPath();
    c.moveTo(-1.03,.66); c.quadraticCurveTo(-1.11,-.31,-1.00,-.68);
    c.bezierCurveTo(-.75,-1.55,.70,-1.55,1.00,-.68);
    c.quadraticCurveTo(1.11,-.28,1.02,.69);
    c.lineTo(.88,.79); c.lineTo(.82,-.45);
    c.lineTo(.73,-.06); c.lineTo(.56,-.04); c.lineTo(.53,-.46);
    c.lineTo(.45,-.05); c.lineTo(.25,-.05); c.lineTo(.19,-.46);
    c.lineTo(.11,-.08); c.lineTo(-.10,-.07); c.lineTo(-.17,-.52);
    c.lineTo(-.23,-.05); c.lineTo(-.43,-.04); c.lineTo(-.48,-.45);
    c.lineTo(-.54,-.06); c.lineTo(-.73,-.06); c.lineTo(-.80,-.43);
    c.lineTo(-.87,.79); c.closePath(); c.fill();
    c.fillStyle=ch.hairPatch||'#94313a';
    for(const side of [-1,1]){
      c.save(); c.scale(side,1);
      c.beginPath(); c.moveTo(.995,-.67);
      c.quadraticCurveTo(1.10,-.53,1.085,-.22);
      c.quadraticCurveTo(.93,-.37,.94,-.46); c.closePath(); c.fill();
      c.restore();
    }
    c.restore();
    return;
  }
  if(ch.hairType==='getoStudent'){
    c.save(); c.translate(0,hy); c.scale(r,r);
    c.fillStyle=ch.hairDark;
    c.beginPath();
    c.moveTo(-1.01,-.31);
    c.bezierCurveTo(-1.01,-.92,-.47,-1.16,.19,-1.14);
    c.bezierCurveTo(.79,-1.13,1.09,-.79,1.02,-.34);
    c.quadraticCurveTo(1.02,.02,.85,.29);
    c.lineTo(.76,-.19); c.quadraticCurveTo(.21,-.49,-.65,-.46);
    c.quadraticCurveTo(-.87,-.44,-1.01,-.31);
    c.fill();
    c.fillStyle=ch.hair;
    c.beginPath();
    c.moveTo(-.99,-.36);
    c.bezierCurveTo(-.95,-.91,-.43,-1.13,.16,-1.10);
    c.quadraticCurveTo(.65,-1.12,.91,-.80);
    c.quadraticCurveTo(.63,-.68,.48,-.50);
    c.quadraticCurveTo(.02,-.53,-.56,-.47);
    c.lineTo(-.67,-.41); c.lineTo(-.71,-.49);
    c.quadraticCurveTo(-.89,-.46,-.99,-.36);
    c.fill();
    c.fillStyle=ch.hairDark;
    c.beginPath();
    c.moveTo(.42,-.83);
    c.quadraticCurveTo(.58,-.96,.65,-.70);
    c.bezierCurveTo(.73,-.32,.77,.33,.51,.94);
    c.quadraticCurveTo(.58,.57,.54,.34);
    c.quadraticCurveTo(.51,.66,.43,.76);
    c.bezierCurveTo(.52,.27,.55,-.36,.42,-.83);
    c.fill();
    c.fillStyle=shade(ch.hair,.17);
    c.beginPath();
    c.moveTo(-.82,-.67);
    c.quadraticCurveTo(-.44,-1.06,.27,-1.03);
    c.quadraticCurveTo(-.34,-.92,-.72,-.67);
    c.closePath(); c.fill();
    c.fillStyle=ch.hair;
    c.beginPath();
    c.moveTo(.51,-.79);
    c.quadraticCurveTo(.66,-.57,.62,.40);
    c.quadraticCurveTo(.59,-.36,.51,-.79);
    c.closePath(); c.fill();
    c.restore();
    return;
  }
  if(ch.hairType==='gojoStudent'){
    c.save(); c.translate(0,hy); c.scale(r*1.14,r*1.04);
    c.beginPath();
    c.moveTo(-.99,.26);
    c.quadraticCurveTo(-1.02,-.02,-.96,-.30);
    c.quadraticCurveTo(-1.07,-.16,-1.22,-.21);
    c.quadraticCurveTo(-1.05,-.36,-.99,-.57);
    c.quadraticCurveTo(-1.17,-.58,-1.31,-.72);
    c.quadraticCurveTo(-1.08,-.79,-.89,-1.06);
    c.quadraticCurveTo(-1.01,-1.06,-1.13,-1.29);
    c.quadraticCurveTo(-.77,-1.23,-.56,-1.34);
    c.quadraticCurveTo(-.56,-1.48,-.48,-1.65);
    c.quadraticCurveTo(-.23,-1.53,.01,-1.49);
    c.quadraticCurveTo(.12,-1.52,.26,-1.69);
    c.quadraticCurveTo(.28,-1.53,.24,-1.40);
    c.quadraticCurveTo(.60,-1.48,.94,-1.54);
    c.quadraticCurveTo(.92,-1.37,.73,-1.23);
    c.quadraticCurveTo(1.03,-1.18,1.24,-1.27);
    c.quadraticCurveTo(1.20,-1.04,1.00,-.95);
    c.quadraticCurveTo(1.12,-.80,1.28,-.80);
    c.quadraticCurveTo(1.21,-.64,1.02,-.62);
    c.quadraticCurveTo(1.09,-.43,1.25,-.37);
    c.quadraticCurveTo(1.15,-.30,1.01,-.36);
    c.quadraticCurveTo(1.00,-.07,1.07,.11);
    c.quadraticCurveTo(.91,.10,.73,-.17);
    c.quadraticCurveTo(.76,.12,.68,.29);
    c.quadraticCurveTo(.52,.07,.44,-.17);
    c.quadraticCurveTo(.32,.18,.12,.34);
    c.quadraticCurveTo(.16,.15,.09,-.12);
    c.quadraticCurveTo(-.07,.15,-.30,.24);
    c.quadraticCurveTo(-.14,.01,-.20,-.20);
    c.quadraticCurveTo(-.39,.08,-.59,.18);
    c.quadraticCurveTo(-.53,-.01,-.54,-.21);
    c.quadraticCurveTo(-.72,.11,-.99,.26);
    c.closePath(); c.fillStyle=ch.hair; c.fill();
    c.fillStyle=mix(ch.hair,ch.hairDark,.55);
    for(const [x,y,dx,dy] of [[-.57,-1.03,-.40,1.12],[-.07,-1.20,-.50,1.28],[.31,-1.20,-.25,1.29],[.52,-1.05,.12,1.09],[.79,-.80,.23,.75]]){
      c.beginPath();
      c.moveTo(x,y); c.quadraticCurveTo(x+dx*.67,y+dy*.45,x+dx,y+dy);
      c.lineTo(x+dx+.10,y+dy-.21); c.quadraticCurveTo(x+dx*.45,y+dy*.32,x,y);
      c.fill();
    }
    c.restore();
    return;
  }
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
  if(ch.hairType && ch.hairType!=='long' && ch.hairType!=='longpony' && ch.hairType!=='mane' && ch.hairType!=='yukiPart' && ch.hairType!=='gojoShinjuku')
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
  if(ch.hairType==='todoSweep') drawFaceMarks(c,ch,hy,r);
  if(ch.hairType) drawHair(c,ch,hy,r);
  drawFace(c,ch,hy,r);
  if(ch.hairType!=='todoSweep') drawFaceMarks(c,ch,hy,r);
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
  const bw=T.chest/2, hem=T.leg*(ch.outfit==='uraumeRobe'?.64:ch.patchworkKesa?.82:.54);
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
  if(ch.patchworkKesa){
    c.globalAlpha=1;
    for(const [x,color] of [[-.75,ch.clothDark],[-.39,shade(ch.cloth,.22)],[.04,ch.clothDark],[.44,shade(ch.cloth,.24)],[.76,ch.clothDark]]){
      c.fillStyle=color;
      c.beginPath(); c.moveTo(wTop*x,-1); c.lineTo(wTop*(x+.07),-1);
      c.lineTo(wBot*(x+.11),hem); c.lineTo(wBot*x,hem);
      c.closePath(); c.fill();
    }
  }
  c.fillStyle=hexA('#000000',.34);                     // 下摆压暗，和深色袴咬合
  c.fillRect(-wBot-2, hem-2.4, wBot*2+4, 3.2);
  c.restore();
  c.restore();
}

/* ============================================================
   身上的细节
   ============================================================ */
function drawAccents(c,ch,key,pose){
  key = rigKey(key);                     // 玩家版宿傩 → 走原身的敞开和服
  const h=T.torso, bw=T.chest/2;
  // 编辑器：spec 自带 outfit 时走通用衣装分支；预设角色不填 outfit，保持原作画法
  if(ch.outfit){ drawOutfit(c,ch,pose); return; }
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
  soulBlade:{tiltRest:-2.48,tiltWind:-3.46,tiltHit:-.72},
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
  if(ch.weapon==='soulBlade') c.translate(ch.soulBladeOffsetX||0,ch.soulBladeOffsetY||0);
  c.rotate(-ang+tilt);
  c.lineCap='butt';
  if(ch.weapon==='soulBlade'){
    const size=(ch.soulBladeSize==null?100:ch.soulBladeSize)/100;
    c.scale(size,size);
  }
  if(ch.weapon==='soulBlade' && typeof Path2D!=='undefined'){
    const paint=(col,d)=>drawYuji68Shape(c,col,d);
    // 握点在原点，刀尖沿 +Y；浅色刃口仍在外侧。
    const grip=(ch.soulBladeGripLength==null?100:ch.soulBladeGripLength)/100;
    const edge=(ch.soulBladeEdgeLength==null?100:ch.soulBladeEdgeLength)/100;
    paint('#2c2d36',`M-2.3 ${-9.8*grip}L.8 ${-10.3*grip}L2 ${-9*grip}L1.5 ${-5*grip}L1.9 6H-1.6L-1.8 ${-5*grip}Z`);
    c.save();c.translate(0,5.7);c.scale(1,edge);c.translate(0,-5.7);
    paint('#e3e4eb','M-3.2 5.7H3.3L3.8 35H.4L-3.4 31.9Z');
    paint('#9da0ae','M.7 6H3.3L3.8 35Q1.1 31.8 1.6 28Q2 25.8.8 23Q-.5 20.5.7 18Q1.7 15.9.2 13Q-1 10.4.7 6Z');
    c.restore();
    paint('#9da0ae','M-6.8 4.4L-4 4.1L-5.1 1.4L-2 2.8L-1.3 .4L.6 3.1L3.8 .2L3.3 2.7L7.1 1.4L5.7 3.9L7.5 4.6L4.3 6L5.5 7.8L2.1 7.2L.3 9L-1.1 7.6L-3.5 8.7L-3.3 6.9L-6.2 6.8L-5.3 5.6Z');
    paint('#e3e4eb','M-5.9 4.5L-2.1 4.8L-3.9 2.5L-.9 4.1L.4 4.2L3.5 1.3L2.5 4L6.1 2.4L4.3 4.8L6 4.9L2.2 6.2L3.7 7.1L.9 6.7L.3 8.1L-.8 6.5L-3 7.8L-2.6 6.2L-5.4 6.3L-3.8 5.4Z');
  } else if(ch.weapon==='soulBlade'){
    c.fillStyle='#d7d4dd';c.fillRect(-2,5,4,27*(ch.soulBladeEdgeLength==null?100:ch.soulBladeEdgeLength)/100);
  } else if(ch.weapon==='hammer'){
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
/* ============================================================
   姿势
   ============================================================ */
const POSE_KEYS=[
  'legA','legB','armA','armB','armC','armD',
  'bob','lean','lunge','strike','fx','ap','armFrom','armNow',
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
  if(mahoReferenceReady()){
    const p=ph*Math.PI*2, stride=Math.cos(p), step=Math.sin(p);
    return {mahoCut:true, legA:-stride*.17, legB:stride*.17,
      legLiftA:Math.max(0,step)**1.7*2.7, legLiftB:Math.max(0,-step)**1.7*2.7,
      armA:stride*.085,armB:-stride*.1,bob:.30+2.65*stride*stride,lean:0,headTilt:0,mahoGround:true,
      skirtFlap:-step*.35,lunge:0};
  }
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
  if(mahoReferenceReady()){
    // 双脚撑住，举刃蓄力，短促落刀。重量由沉肩和低位停顿表现，不靠大跨步。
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
  if(key==='sukunaVessel2'||key==='sukunaTenShadows') return blankPose();
  if(key==='sukuna') return blankPose();
  if(key==='gojo' && CHARS.gojo.outfit==='gojoShinjuku' && CHARS.gojo.hairType==='gojoShinjuku') return blankPose();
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

/* 摘帽版：按参考图的正面分光绘制。发型、外套、左右裤腿和靴子分层，
   保留编辑器的发型和鞋子位置、缩放、层级调节。 */
const YUJI68_LINES = new Map();
// Separate bounded cache for reference models with some parameterized outlines.
const referencePaths = new Map();
function referencePath(outline) {
  let path = referencePaths.get(outline);
  if (!path) {
    path = GameRender.path(outline);
    if (referencePaths.size >= 512) referencePaths.delete(referencePaths.keys().next().value);
    referencePaths.set(outline, path);
  }
  return path;
}
function drawYuji68Shape(c, color, outline) {
  let shape = YUJI68_LINES.get(outline);
  if (!shape) {
    shape = GameRender.path(outline);
    YUJI68_LINES.set(outline, shape);
  }
  c.fillStyle = color;
  c.fill(shape);
}
function drawYukiReference(c,ch,hipY,headY,lean,legA,legB,pose){
  const fill=(color,path)=>drawYuji68Shape(c,color,path);
  const gold=ch.hair, dark=ch.hairDark, red=ch.lower;
  const cat=ch.outfit==='yukiMaoniang';
  const stride=cat && !(pose.ap>0) ? Math.abs(Math.sin(legA)-Math.sin(legB)) : 0;
  const legSwing=stride>0 ? .62 : 1;
  const skin=ch.skin, light=shade(skin,.12), cloth=ch.cloth;
  const split=(color,path,x,y,w,h)=>{
    fill(color,path);
    c.save();c.clip(YUJI68_LINES.get(path));
    c.fillStyle='rgba(255,244,225,.11)';c.fillRect(x,y,w,h);
    c.restore();
  };
  if(cat){
    c.save();
    c.translate(0,hipY);c.rotate(lean);
    c.scale(T.chest/318,T.torso/333);c.translate(-495,-1012);
    c.lineCap='round';
    c.strokeStyle=dark;c.lineWidth=58;c.beginPath();c.moveTo(650,1113);c.bezierCurveTo(860,1228,633,1305,678,1377);c.stroke();
    c.strokeStyle=gold;c.lineWidth=48;c.beginPath();c.moveTo(650,1106);c.bezierCurveTo(854,1221,627,1298,673,1370);c.stroke();
    c.restore();
  }
  const arm=(side,angle)=>{
    c.save();const x=side<0?337:653;
    c.translate(0,hipY);c.rotate(lean);
    c.scale(T.chest/318,T.torso/333);c.translate(-495,-1012);
    c.translate(x,752);c.rotate(-angle);c.translate(-x,-752);
    if(side<0){c.translate(990,0);c.scale(-1,1);}
    fill(side<0?skin:light,'M612 740H686Q691 740 691 746V1087Q691 1098 682 1099H625Q617 1098 617 1088L613 923Z');
    if(cat){
      fill('#f0dedc','M604 797L617 801L628 791L641 801L652 792L669 801L682 795L701 804L690 830H609Z');
      fill(cloth,'M606 819H699V853L689 863L681 857L669 864L654 856L639 863L626 858L609 862Z');
      fill(ch.sash,'M606 826H700V837H606ZM676 830Q661 820 648 827L646 843L650 852Q664 846 676 838ZM684 830Q699 819 709 827L714 846L708 852Q695 847 684 838ZM675 837L684 838L677 889L659 895L665 866ZM681 838H687L703 886L689 894L683 866Z');
      fill(shade(ch.sash,-.32),'M653 834Q664 830 676 833L666 838ZM685 833Q697 828 706 836L695 837Z');
      fill(shade(ch.sash,.14),'M675 828Q681 826 686 829V840Q680 843 675 839Z');
    }
    c.restore();
  };

  c.save();c.translate(0,hipY);c.rotate(lean);c.translate(0,headY);
  c.scale(T.headR/230,T.headR/230);c.translate(-495,-443);
  const back='M495 178C351 159 264 277 255 418C247 530 288 549 250 649C221 730 136 864 184 950Q165 884 226 779Q174 915 219 1026L244 1065Q217 986 234 935Q244 1074 310 1099H682Q751 1057 754 942Q784 1000 757 1079Q829 1004 781 831Q826 910 808 951Q851 902 791 760Q727 627 723 529C730 312 664 181 495 178Z';
  split(gold,back,495,176,340,925);
  fill(dark,'M318 461Q323 665 249 787Q217 906 276 1040Q235 936 300 778Q343 678 357 551ZM394 504H603Q603 665 668 794Q700 929 692 1099H304Q271 1064 304 920Q316 795 345 724Z M684 525Q685 635 713 727Q768 912 696 1046Q723 951 695 835Q660 730 654 580Z');
  fill(shade(dark,-.18),'M340 506L391 540Q365 701 331 782L312 936Q293 873 305 802ZM600 503L641 504Q648 650 681 743L684 842Q634 736 612 667Z');
  c.restore();
  arm(-1,pose.armB||0);
  if(!cat){
    // 腰下的裤身保持连贯，裤腿从更低的位置摆动。
    c.save();c.translate(0,hipY);c.scale(T.hip/336,T.leg/500);c.translate(-495,-1012);
    fill(red,'M375 1005H615L647 1113L652 1157Q573 1173 495 1152Q421 1173 338 1157L343 1113Z');
    fill(shade(red,-.25),'M470 1022H521L505 1139L495 1154L482 1136Z');
    c.restore();
  }
  for(const side of [-1,1]){
    const scale=T.hip/336;
    const pivot=cat?1012:1102;
    c.save();c.translate(side*T.hipSpread,hipY+(pivot-1012)*T.leg/500);
    c.rotate(-(side<0?legB:legA)*legSwing*(cat?1:.82));
    c.scale(side*scale,T.leg/500);c.translate(-495-T.hipSpread/scale,-pivot);
    if(cat){
      fill(light,'M509 1125H657L646 1290H511Z');
      fill('#60474e','M512 1276H646L623 1412H534Z');
      fill(cloth,'M506 1219H651V1242H507ZM512 1269H644V1292H512ZM572 1234H585V1278H572Z');
      c.strokeStyle=ch.accent;c.lineWidth=3;
      c.strokeRect(568,1218,22,24);c.strokeRect(568,1268,22,24);
      if(ch.shoe!=='none'){
        fill(ch.shoeColor,'M530 1390H636L633 1453L654 1480V1522H518V1480L536 1453Z');
        fill(shade(ch.shoeColor,.14),'M535 1392H632V1418H535ZM535 1464H633L648 1498H522Z');
        fill(shade(ch.shoeColor,-.26),'M518 1502H654V1522H518Z');
        for(let n=0;n<4;n++){
          const y=1404+n*16;
          c.strokeStyle=ch.accent;c.lineWidth=3;
          for(const x of [565,599]){c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.stroke();}
          c.strokeStyle='#83706a';c.lineWidth=2;c.beginPath();c.moveTo(565,y);c.lineTo(599,y+4);c.stroke();
        }
      }
      c.restore();
      continue;
    }
    if(ch.shoe!=='none'){
      fill(ch.shoeColor,'M542 1388H633V1450L653 1477V1512H523V1477L542 1451Z');
      fill(shade(ch.shoeColor,.21),'M559 1416H611V1459H559ZM550 1465H622Q642 1479 644 1495H534Q537 1479 550 1465Z');
      fill(ch.soleColor,'M523 1496H655V1512H523Z');
    }
    fill(side<0?shade(red,-.10):red,'M495 1005L616 1000L647 1094L657 1109L660 1144L680 1194L668 1212L689 1292L662 1318L667 1365L635 1405H531L495 1362Z');
    fill(shade(red,-.37),'M495 1021H571L559 1090L522 1134L525 1247L498 1357ZM657 1100Q604 1095 573 1044Q601 1096 657 1106ZM595 1145L659 1137L661 1147ZM593 1153L615 1298L669 1318L665 1359L599 1322ZM584 1282L550 1375L527 1398L495 1362ZM539 1405L634 1374L659 1388L635 1405Z');
    fill(shade(red,.03),'M600 1146H660L685 1197L670 1204L685 1292L649 1312L606 1305L596 1180Z');
    fill(shade(red,-.31),'M597 1168L612 1203L666 1200L676 1207L616 1213L608 1209ZM655 1213L666 1275L652 1301L641 1214Z');
    c.restore();
  }
  c.save();c.translate(0,hipY);c.rotate(lean);
  c.scale(T.chest/318,T.torso/333);c.translate(-495,-1012);
  if(cat){
    split(skin,'M441 650H549V709L591 735L609 861L588 989L495 1037L390 992L378 850L396 734L441 709Z',495,650,130,390);
    fill(cloth,'M432 671Q496 695 545 671L537 719H444Z M410 704L432 727Q423 746 424 788L407 806L494 837L566 807Q548 770 554 724L569 705Q587 704 596 746L621 833Q616 865 590 910L588 943H384V918Q365 874 357 848L383 748Q392 713 410 704Z');
    fill(shade(cloth,-.21),'M361 856Q411 893 495 878Q568 893 612 852L599 886Q557 915 506 896L495 914L482 897Q411 916 370 880ZM386 926Q438 935 479 923L496 934L515 923Q557 935 586 924L590 944H383Z');
    fill(shade(cloth,.14),'M384 804L494 837L605 804Q622 847 591 867Q553 893 494 874Q408 892 375 868Q351 849 384 804Z');
    c.strokeStyle=ch.sash;c.lineWidth=3;
    for(let y=895;y<927;y+=8){c.beginPath();c.moveTo(480,y);c.lineTo(497,y+8);c.moveTo(497,y);c.lineTo(480,y+8);c.stroke();}
    c.save();
    // 裙口和腰带维持原位，褶边随步幅向外撑开。
    const hemStretch=1+stride*.22;
    c.translate(495,1026);
    c.scale(hemStretch,1);
    c.translate(-495,-1026);
    fill('#efe0df','M353 1077H629L689 1141L663 1154L676 1175L637 1191L606 1184L574 1195L544 1186L510 1194L482 1186L447 1195L416 1185L386 1193L354 1185L318 1191L296 1174L311 1153L283 1142Z');
    fill('#cab8bf','M314 1125L342 1133L327 1169L349 1187L316 1184L303 1174ZM374 1134L394 1143L384 1189L366 1186ZM443 1139L463 1148L474 1188L446 1183ZM526 1140L545 1139L524 1188L506 1189ZM587 1136L602 1131L614 1187L594 1187ZM635 1127L653 1124L676 1147L653 1162L655 1179L634 1188L647 1157Z');
    fill(cloth,'M385 980Q495 1021 590 980L620 1055L676 1101L646 1122L622 1117L596 1134L569 1128L546 1139L520 1134L490 1144L460 1135L435 1140L413 1132L385 1135L359 1118L337 1121L301 1100L356 1055Z');
    fill(shade(cloth,.20),'M381 1036L426 1060L397 1114L359 1110ZM444 1059Q495 1087 535 1054L519 1131L488 1140L459 1128ZM550 1057L601 1035L631 1106L602 1120L572 1118Z');
    c.restore();
    fill(ch.sash,'M376 1005Q495 1026 601 1006L607 1029Q495 1048 370 1028Z M418 1018Q393 990 363 984Q351 1007 360 1023Q343 1043 351 1056Q388 1051 413 1035Q369 1080 354 1173L391 1195Q390 1113 422 1045ZM553 1018Q583 989 606 984Q620 1008 613 1023Q628 1044 619 1056Q587 1051 559 1035Q605 1093 620 1173L581 1196Q582 1113 550 1045Z');
    fill(shade(ch.sash,-.30),'M366 1020Q377 1010 403 1022L418 1027L393 1034ZM606 1019Q597 1010 567 1022L553 1028L577 1033ZM407 1040L390 1065L405 1029ZM563 1030L581 1064L563 1046Z');
    fill(shade(ch.sash,.16),'M411 1015Q421 1010 431 1016L428 1033Q419 1040 410 1035ZM544 1016Q553 1011 563 1016L563 1035Q553 1041 545 1035Z');
    fill(ch.accent,'M473 1012Q478 1009 482 1016H490Q495 1009 501 1012Q508 1015 506 1023L508 1029L501 1041H475L468 1031L470 1024Q466 1018 473 1012Z');
    fill(ch.sash,'M474 1017Q477 1014 481 1020H492Q497 1014 501 1017L501 1025L504 1030L498 1037H478L473 1030L475 1025Z');
    // 领口和腰带之间的细小皮肤阴影。
    fill(ch.skinDark,'M479 799Q486 811 488 820Q490 809 498 801Q490 818 489 833L486 831Q485 817 479 799Z');
    fill(shade(skin,.16),'M489 821Q493 809 499 806Q494 817 492 829Z');
    fill(ch.skinDark,'M495 965Q492 976 495 983Q500 977 495 965Z');
    fill(shade(skin,.16),'M495 982Q498 983 500 978Q499 986 495 986Z');
    fill(ch.sash,'M469 723Q446 695 418 696Q410 711 417 732Q407 749 418 767Q447 760 466 748L420 782L457 808L479 762H492L512 807L549 783L505 750Q530 763 551 766Q562 749 551 732Q560 709 552 697Q523 696 501 723Z');
    fill(shade(ch.accent,-.26),'M477 714Q479 707 486 707Q493 707 496 714L493 721H479Z');
    const bell=c.createRadialGradient(476,724,2,488,740,31);
    bell.addColorStop(0,'#fff2bf');bell.addColorStop(.55,'#e7bb67');bell.addColorStop(1,'#966233');
    fill(bell,'M486 711C503 711 515 726 515 741C515 756 503 768 486 768C470 768 457 755 457 741C457 726 470 711 486 711Z');
    fill('#a67842','M458 740Q486 726 514 740L514 745Q486 734 458 745Z');
    fill('#fff0b3','M458 736Q485 722 514 736L515 741Q486 729 457 741Z');
    fill('#3d2b25','M486 742A6 6 0 0 1 489 753L488 766H483L483 753A6 6 0 0 1 486 742Z');
  } else {
  split(skin,'M443 651H546V724L592 895L603 1005H387L400 895L444 721Z',495,651,147,355);
  const top='M435 683Q493 674 554 683L557 714L615 735Q631 841 619 872Q595 912 591 949H398Q394 912 373 880Q357 846 375 735L432 716Z';
  split(cloth,top,495,678,140,274);
  c.save();c.clip(YUJI68_LINES.get(top));
  fill(shade(cloth,.18),'M375 823Q391 791 419 766Q423 761 430 763L495 777L562 763Q568 761 575 768Q602 791 614 821Q619 835 597 840Q564 845 495 844Q425 845 396 840Q372 836 375 823Z');
  fill(shade(cloth,-.22),'M366 839Q397 853 495 843V855L452 870Q481 868 495 870Q521 871 553 881Q595 893 617 869L612 894L601 921Q551 904 495 899L432 917H495V949H395Q394 916 375 884Z');
  fill(shade(cloth,.08),'M495 899Q545 903 600 921L591 949H495V917L431 917ZM495 686H554L557 719Q537 733 495 733Z');
  fill(shade(cloth,-.24),'M434 722Q459 734 495 733Q528 732 553 721Q520 743 495 746Q461 743 434 722Z');
  c.restore();
  fill(red,'M370 994Q378 982 401 990L432 982L443 991H546L556 982L584 987L619 993L615 1028H374Z');
  fill(shade(red,-.35),'M371 995L405 1019L398 992L423 1028H374ZM428 997L454 1014L478 1002L481 1028H437ZM529 1003L563 1016L584 991L572 1028H530ZM593 994L585 1027H615Z');
  fill('#57403a','M512 1009A10 10 0 1 1 492 1009A10 10 0 1 1 512 1009Z');
  c.strokeStyle=ch.accent;c.lineWidth=4;c.beginPath();c.moveTo(430,714);c.quadraticCurveTo(462,755,495,773);c.quadraticCurveTo(533,748,560,714);c.stroke();
  fill(ch.accent,'M496 775A19 19 0 1 1 495 775Z');
  c.strokeStyle=shade(ch.accent,.37);c.lineWidth=2;c.beginPath();c.arc(495,794,13,0,Math.PI*2);c.stroke();

  }
  c.restore();
  c.save();c.translate(0,hipY);c.rotate(lean);c.translate(0,headY);
  c.scale(T.headR/230,T.headR/230);c.translate(-495,-443);
  if(cat){
    for(const side of [-1,1]){
      c.save();if(side>0){c.translate(990,0);c.scale(-1,1);}
      fill(gold,'M280 333Q244 263 247 153Q248 138 264 143Q357 168 409 207L348 304Z');
      fill('#d1988c','M267 307Q244 239 253 152Q306 178 362 226L326 291Z');
      fill('#efb4a6','M253 158Q268 174 282 211L258 247Q252 213 253 158Z');
      fill('#f5e6e4','M264 319L261 289L252 297L256 269L247 275L264 244L249 246L276 221L263 213L299 206L287 193Q320 187 350 226Q319 269 285 330L282 309Z');
      c.restore();
    }
  }
  split(skin,'M495 307C569 276 618 315 638 371C658 429 650 545 628 609C595 648 550 671 495 674C444 672 402 652 365 614C347 582 337 515 338 458C337 372 361 291 412 299C444 301 471 335 495 356Z',495,260,220,420);
  const fringe='M495 177C375 174 283 251 255 376Q233 463 255 537Q255 488 273 445Q249 544 302 591Q272 543 310 450Q279 569 384 623Q334 587 334 472Q336 540 385 569Q343 524 361 378Q345 478 405 519Q367 482 389 367L412 299Q456 304 495 356Q532 307 579 298L600 359Q628 482 586 535Q646 491 626 362Q661 503 601 597Q644 573 673 484Q679 580 613 628Q697 607 709 503Q730 410 702 326C673 237 590 179 495 177Z';
  split(gold,fringe,495,176,228,454);
  fill(dark,'M254 465Q247 283 412 226Q294 282 286 449Q277 542 303 590Q261 558 273 448ZM311 447Q306 549 384 623Q308 595 310 532ZM412 299Q456 304 495 356Q454 338 428 345L442 356Q411 351 388 366L393 341L404 322ZM495 356Q532 307 579 298L591 325L601 364Q580 354 549 356L563 344Q537 342 495 356ZM461 232Q481 240 495 252Q525 230 550 226Q516 241 495 276Q483 252 461 232ZM432 271Q474 274 495 307Q526 281 561 271Q523 285 495 332Q478 292 432 271Z');
  fill(shade(gold,.29),'M332 408Q327 340 384 290Q346 337 332 408ZM594 264Q645 281 655 348Q634 302 594 264Z');
  c.restore();
  arm(1,pose.armA||0);
}

function drawChosoReference(c, ch, hipY, headY, lean, legA, legB, pose) {
  const fill = (color, outline) => drawYuji68Shape(c, color, outline);
  const purple = ch.accent, purpleDark = shade(purple,-.34);
  for(const side of [-1,1]){
    c.save();
    const widthScale=T.hip/330;
    c.translate(side*T.hipSpread,hipY);
    c.rotate(-(side<0?legB:legA));
    c.scale(side*widthScale,T.leg/406);
    c.translate(-495-T.hipSpread/widthScale,-1130);
    if(ch.shoe && ch.shoe!=='none'){
      fill(ch.shoeColor,'M555 1432L645 1428L658 1433V1461L681 1492V1521H532V1492L553 1462Z');
      fill(shade(ch.shoeColor,.17),'M535 1488H678L681 1492V1514H532V1493Z');
      fill(shade(ch.shoeColor,.49),'M582 1430L633 1452L630 1458L579 1436ZM631 1430L634 1436L582 1458L579 1452ZM582 1459L633 1482L630 1488L579 1465ZM631 1459L634 1465L582 1488L579 1482Z');
      fill(ch.soleColor,'M529 1513H684V1536H529Z');
    }
    fill(ch.wraps,'M551 1385H661L650 1429H560Z');
    fill(ch.wrapShade,'M565 1402L650 1414L651 1421L562 1415Z');
    fill(side<0?shade(ch.lower,-.08):ch.lower,'M494 1085L646 1089Q710 1181 742 1331Q716 1381 679 1399Q646 1412 557 1405Q527 1398 495 1360Z');
    fill(shade(ch.lower,-.23),'M742 1331Q716 1381 679 1399Q646 1412 557 1405L636 1377ZM495 1246L494 1220L595 1370Q541 1360 495 1305ZM668 1231L702 1323L676 1339Z');
    fill(shade(ch.lower,-.18),'M630 1106L658 1100Q638 1200 613 1266Z');
    c.restore();
  }
  c.save();
  c.translate(0,hipY);c.rotate(lean);
  c.scale(T.chest/358,T.torso/370);
  c.translate(-495,-1130);
  // 两只手臂以各自肩点为轴，角度沿用通用动作骨架。
  const drawSleeve = (side, angle, layer) => {
    const x = side < 0 ? 305 : 685, y = 789;
    c.save();
    c.translate(x,y);
    c.rotate(-angle);
    c.translate(-x,-y);
    if(side<0){c.translate(990,0);c.scale(-1,1);}
    if(layer){
      // 裁切线跟着袖子转，肩根在衣襟下，其余袖子与手腕在衣襟前。
      const shoulderEnd=886;
      c.beginPath();
      c.rect(600,layer==='root'?740:shoulderEnd,220,layer==='root'?shoulderEnd-740:320);
      c.clip();
    }
    fill(side<0?shade(ch.skin,-.07):ch.skin,'M648 1035H758V1136Q756 1146 747 1146H653Z');
    fill(ch.skinDark,'M649 1046H758V1071H689L673 1095H648Z');
    fill(ch.cloth,'M637 767L712 802Q756 911 794 1047L758 1090V1047H693L658 1095L631 1037Z');
    fill(ch.clothDark,'M667 819L693 791V1047L658 1095L631 1037ZM758 1047H794L758 1090Z');
    c.restore();
  };
  drawSleeve(-1,pose.armB||0);
  drawSleeve(1,pose.armA||0,'root');
  fill(ch.cloth,'M422 786H575L499 926Z');
  fill(ch.clothDark,'M421 795H574L552 833Q495 847 441 833Z');
  const robe='M272 781Q299 759 346 757L435 788L498 916L560 785L648 757Q697 765 716 782Q724 788 717 807Q687 883 642 956V1002Q657 1018 642 1047V1065L660 1094Q627 1153 588 1204Q573 1219 553 1219H437Q416 1219 401 1204Q360 1157 329 1094L346 1064V1044Q333 1018 347 1002V956Q307 886 268 802Q264 789 272 781Z';
  fill(purple,robe);
  c.save();c.clip(YUJI68_LINES.get(robe));
  c.fillStyle='rgba(20,12,23,.16)';c.fillRect(250,745,247,475);
  c.restore();
  fill(purpleDark,'M344 938Q396 950 458 955L498 916L471 956L544 957L347 964ZM642 957V980L522 975ZM348 985Q411 1004 548 1001Q440 1021 347 1005ZM361 1045Q487 1058 609 1045Q508 1082 361 1045ZM376 1068Q451 1122 495 1118Q552 1102 614 1076Q537 1147 479 1147Q425 1146 376 1068Z');
  for(const side of [-1,1]){
    c.save();
    if(side<0){c.translate(994,0);c.scale(-1,1);}
    for(let i=0;i<4;i++){
      const x=605+i*31, y=762+[9,0,1,12][i], endX=x-40, endY=841+i*11;
      c.lineCap='round';c.lineWidth=19;
      c.strokeStyle=shade(purple,.22);
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x-15,y+42,endX,endY);c.stroke();
      c.lineWidth=12;c.strokeStyle=shade(purple,.09);
      c.beginPath();c.moveTo(endX+4,endY-9);c.lineTo(endX-8,endY+16);c.stroke();
    }
    c.restore();
  }
  fill(purple,'M349 675Q357 655 495 654Q635 655 646 682Q647 696 636 720Q651 729 649 743Q647 759 628 776Q584 808 555 811Q496 823 443 811Q390 798 348 763Q337 748 351 722Q342 695 349 675Z');
  fill(purpleDark,'M365 677Q365 661 496 661Q618 659 629 675Q622 688 574 704Q492 725 423 702Q378 692 365 677ZM352 724Q414 766 470 758Q523 749 619 728Q571 753 495 775Q446 788 405 770Q374 758 348 742Z');
  drawSleeve(1,pose.armA||0,'front');
  c.restore();

  c.save();
  c.translate(0,hipY);c.rotate(lean);
  const shoulderX=190*T.chest/358, shoulderY=(789-1130)*T.torso/370;
  drawTrail(c,ch,shoulderX,shoulderY,pose.armFrom||0,pose.armNow||0,pose.strike||0,1);
  drawBurst(c,ch,shoulderX,shoulderY,pose,1);
  c.restore();
  c.save();
  c.translate(0,hipY);c.rotate(lean);c.translate(0,headY);
  c.scale(T.headR/203,T.headR/203);c.translate(-497,-492);
  fill(ch.skinDark,'M443 660H551V708Q498 718 444 710Z');
  const face='M497 296C614 296 699 384 700 491C702 606 614 696 497 697C382 697 293 608 295 492C296 383 380 296 497 296Z';
  fill(ch.skin,face);
  fill(shade(ch.skin,.10),'M497 296C614 296 699 384 700 491C702 606 614 696 497 697Z');
  if(ch.chosoMark) fill('#77495e','M396 567Q432 569 479 559Q496 555 515 559Q567 569 603 567V583Q570 585 516 575Q496 572 479 576Q424 585 396 583Z');
  if(ch.hairType==='chosoBuns'){
    c.save();
    c.translate(497+(ch.chosoHairX||0)*203/T.headR,492+(ch.chosoHairY||0)*203/T.headR);
    const size=(ch.chosoHairSize==null?100:ch.chosoHairSize)/100;
    c.scale(size,size);c.translate(-497,-492);
    fill(ch.hairDark,'M286 437Q223 461 183 460Q199 392 263 356Q198 367 154 322Q239 336 304 302Q244 267 220 182Q267 230 328 238Q284 198 277 144Q313 192 363 213L344 108Q387 152 410 200Q422 139 470 108Q436 156 448 211Q487 179 498 120Q514 177 491 222L509 222L513 193Q523 217 541 227Q513 158 565 107Q544 164 575 213Q596 143 654 107Q618 161 626 218Q704 189 752 129Q747 206 688 278Q760 276 810 234Q796 280 726 329Q775 367 833 358Q799 402 743 401Q785 433 817 434Q773 459 724 444L787 499Q750 505 717 489Q748 524 788 535Q749 548 710 523Q712 550 738 581Q716 572 707 561Q706 579 692 594L692 539Q689 503 677 484Q659 420 602 391Q543 371 497 386Q452 372 402 390Q340 412 313 476Q299 511 301 548L293 591L281 558Q264 574 236 582Q261 554 274 527Q246 552 211 545Q246 528 262 498Q234 507 198 497Q247 471 286 437Z');
    fill(ch.hair,'M154 322Q238 340 332 294Q264 273 220 182Q273 238 374 252Q363 207 344 108Q392 154 428 235Q469 239 494 229Q525 216 570 236Q535 196 565 107Q544 170 579 226Q607 143 654 107Q618 159 607 235Q696 172 752 129Q718 223 626 273Q731 296 810 234Q772 300 704 315Q768 366 833 358Q773 383 713 350Q741 402 817 434Q755 442 710 411Q719 461 787 499Q731 484 686 439Q702 484 740 527Q687 499 666 455Q665 516 641 546Q657 494 644 457Q622 407 587 394Q590 472 573 518Q583 432 566 387L548 385Q558 449 529 510Q543 444 529 387Q511 384 497 392Q479 385 467 386Q453 446 469 509Q439 457 446 388L427 390Q409 444 427 517Q395 475 405 399L387 409Q370 452 377 517Q350 472 365 433Q322 495 345 572Q310 538 316 488Q302 515 297 544Q282 521 287 494Q264 528 211 545Q276 502 310 437Q264 480 198 497Q254 473 277 428Q244 437 217 464Q245 418 288 388Q237 402 183 460Q203 393 273 358Q209 370 154 322Z');
    fill(shade(ch.hair,-.21),'M269 431Q294 328 373 268Q440 215 498 226Q568 222 642 286Q567 237 511 263L498 272Q445 232 379 277Q310 322 280 423ZM329 373Q387 280 454 279Q477 279 498 297Q521 278 550 279Q617 287 665 372Q603 295 548 295Q521 295 498 314Q474 296 452 295Q394 293 329 373Z');
    fill(ch.hairDark,'M344 476Q347 423 407 383Q451 350 471 346Q486 349 497 361Q512 346 527 345Q570 349 606 385Q633 412 644 457Q618 407 585 397Q557 385 529 387Q510 388 497 392Q484 387 467 386Q453 386 426 391Q381 406 365 433Z');
    c.restore();
  }
  c.restore();
}

function drawYuji68Reference(c, ch, hipY, headY, lean, legA, legB) {
  const fill = (color, path) => drawYuji68Shape(c,color,path);
  const fabric = ch.cloth, folds = ch.clothDark, pants = ch.lower;
  for (const side of [-1,1]) {
    c.save();
    c.translate(0,hipY);
    c.rotate((side < 0 ? legB : legA)*.46);
    c.scale(side*T.hip/344,T.leg/400);
    c.translate(-495,-1117);
    const boot = () => {
      if (!ch.shoe || ch.shoe==='none') return;
      c.save();
      c.translate(596+(ch.shoeGap||0)*10+side*(ch.shoeX||0)*20,1384+(ch.shoeY||0)*20);
      c.scale((ch.shoeWidth==null?100:ch.shoeWidth)/100,(ch.shoeHeight==null?100:ch.shoeHeight)/100);
      c.translate(-596,-1384);
      fill(ch.shoeColor,'M545 1378H645L647 1449L662 1473V1504H528V1473L545 1448Z');
      fill(shade(ch.shoeColor,.19),'M560 1385H631L631 1458H559Z');
      fill(shade(ch.shoeColor,-.19),'M552 1403L568 1393L565 1456H555ZM634 1393L643 1404L639 1455H629Z');
      const lace=shade(ch.shoeColor,.63);
      fill(lace,'M573 1398L620 1416L617 1422L571 1404ZM617 1398L620 1404L573 1422L570 1416ZM573 1426L620 1444L617 1450L571 1432ZM617 1426L620 1432L573 1450L570 1444ZM567 1455H623L627 1460H565Z');
      fill(ch.soleColor,'M528 1498H550L556 1485H633L640 1498H662V1517H528Z');
      c.restore();
    };
    if(ch.shoeLayer==='back') boot();
    fill(side<0?shade(pants,-.12):pants,'M495 1110L671 1113L683 1190L688 1292L692 1334L662 1371V1387H525L522 1370L495 1338L498 1309Z');
    fill(shade(pants,-.36),'M495 1127L572 1128L545 1241L519 1333L604 1303L550 1371L663 1339L692 1334L662 1371V1387H525L522 1370L495 1338L498 1309Z');
    fill(shade(pants,-.52),'M623 1151L682 1154L704 1281L685 1299L690 1322L633 1299Z');
    fill(side<0?shade(pants,-.11):shade(pants,.10),'M631 1151H688L703 1197L694 1206L700 1281H650L643 1202ZM603 1306L692 1334L550 1371Z');
    fill(shade(pants,-.35),'M641 1198H703L693 1207H649Z');
    if(ch.shoeLayer!=='back') boot();
    c.restore();
  }
  c.save();
  c.translate(0,hipY);
  c.rotate(lean);
  c.scale(T.chest/365,T.torso/345);
  c.translate(-495,-1117);
  fill(shade(pants,-.45),'M319 1101H673V1118Q497 1150 318 1118Z');
  fill(fabric,'M325 700Q326 676 397 671H592Q663 675 664 701L670 731L678 754L665 772H730L733 845L768 951L753 983L759 1018L718 1067L688 1040L672 1116H319L301 1040L270 1067L230 1018L236 982L220 951L256 845L260 773H322L311 753L323 730Z');
  fill(ch.collar,'M348 698Q365 674 495 675Q621 675 641 698Q585 719 544 733H442Q380 715 348 698Z');
  fill(shade(fabric,-.12),'M325 700Q329 680 397 671L401 683Q356 686 348 698L443 733L493 739V1115H319L301 1040L270 1067L230 1018L236 982L220 951L256 845L260 773H322L311 753L323 730Z');
  fill(folds,'M312 756L362 757L464 802L469 832L363 773H322ZM677 756L627 757L534 801L531 832L627 771H665ZM331 791L343 920L369 978L353 1003L333 964L339 947L296 920L247 941L282 892L289 890L332 921L318 880ZM658 791L647 920L621 978L637 1003L657 964L651 947L694 920L743 941L708 892L701 890L658 921L671 880ZM230 1018L332 966L290 1021L288 1048L270 1067ZM759 1018L657 966L700 1021L702 1048L718 1067ZM312 1089L334 1038L474 1080V1089ZM678 1089L654 1038L519 1080V1089ZM426 994L471 1008L472 1046ZM584 1029L536 1069L534 1046Z');
  fill(ch.skin,'M287 1048L349 997L366 1028L310 1087ZM703 1048L639 997L622 1028L679 1087Z');
  fill(folds,'M379 950L413 962L370 1055L335 1039ZM610 950L576 962L620 1055L656 1039Z');
  fill(shade(fabric,.08),'M380 952L409 964L369 1052L338 1039ZM609 952L580 964L621 1052L653 1039Z');
  fill(folds,'M335 843H653L654 846H335Z');
  fill(shade(fabric,.09),'M460 742H530L535 1117H471Z');
  fill(shade(folds,-.04),'M477 758H521L497 800H477ZM467 813H520L480 860ZM530 816L537 1115H535Z');
  fill('#2c2a34','M416 751A11 11 0 1 1 433 759V898Q439 905 432 913V920Q433 927 426 927Q419 927 420 920V913Q413 905 420 898V759ZM551 751A11 11 0 1 1 570 759V898Q576 905 569 913V920Q570 927 563 927Q556 927 557 920V913Q550 905 557 898V759Z');
  c.restore();

  c.save();
  c.translate(0,hipY); c.rotate(lean); c.translate(0,headY);
  const drawHair = () => {
    c.save();
    c.translate(ch.hairX||0,ch.hairY||0);
    c.scale(T.headR/210*(ch.hairWidth==null?100:ch.hairWidth)/100,T.headR/210*(ch.hairHeight==null?100:ch.hairHeight)/100);
    c.translate(-495,-494);
    fill('#51484a','M282 445L339 402L361 398L363 446L339 439Q317 486 322 553L301 524L286 548Z M668 401L705 427V515L689 543L670 476Z');
    const main='M495 402Q455 384 397 398L407 391Q373 389 337 407L348 431Q304 429 260 519Q251 496 262 462Q236 474 218 494Q225 458 249 437Q207 436 192 411Q231 414 253 390Q216 363 216 315Q237 340 275 338Q244 312 245 256Q268 284 311 295Q260 240 326 184Q325 244 356 266Q352 181 435 135Q404 173 408 228Q462 145 553 128Q519 159 502 199Q550 169 604 167L604 142Q620 153 625 169Q656 177 676 196Q644 185 627 192Q633 209 624 221Q676 219 705 252Q725 244 737 233Q730 270 687 289Q741 291 768 262Q765 310 714 332Q751 357 797 346Q782 384 752 400Q767 410 782 402Q763 427 729 427Q766 445 770 478Q757 466 723 449Q736 475 730 505Q702 446 676 432Q718 513 650 581Q668 529 650 478Q642 520 615 562Q643 497 613 426Q584 364 556 346Q519 351 495 402Z';
    fill(ch.hair,main);
    const dark=ch.hairDark;
    fill(dark,'M193 411Q223 437 265 423Q237 453 218 494Q237 475 262 462Q250 496 260 519Q281 467 318 443Q291 442 270 437Q314 390 392 369L371 341Q420 375 456 380L495 402Q445 386 397 398L409 389Q337 386 272 432Q287 398 313 368Q246 373 219 320Q216 358 253 390Q230 410 193 411Z');
    fill(dark,'M287 235Q287 267 312 295Q273 282 245 256Q248 314 275 338Q299 339 323 330Q264 314 256 270Q284 306 316 307ZM326 184Q294 242 357 297Q334 247 326 184ZM435 135Q401 158 406 228Q415 209 426 198Q412 176 435 135ZM553 128Q521 151 502 199Q523 183 548 176L526 174Z');
    fill(dark,'M495 402Q443 364 426 315Q422 268 449 221Q404 254 395 306Q402 359 454 391ZM495 402Q457 355 483 299Q506 256 574 224Q502 228 468 271Q439 340 495 402ZM550 276Q596 229 669 258Q603 257 550 276ZM518 325Q551 285 586 290Q641 296 715 369Q682 359 647 330Q580 286 518 325Z');
    fill(dark,'M556 346Q587 371 613 426Q643 497 615 562Q656 521 632 451Q609 374 556 346ZM661 380Q708 406 729 462Q710 450 697 449Q720 512 650 581Q677 529 647 407Q665 439 677 484Q687 421 661 380ZM704 387Q759 402 795 353Q779 395 746 402Q764 413 782 402Q746 428 704 387Z');
    fill(shade(dark,-.16),'M495 402Q507 354 556 346L571 358Q534 355 495 402ZM526 397Q550 371 584 369L597 386Q564 383 526 397Z');
    c.save();
    c.clip(YUJI68_LINES.get(main));
    c.fillStyle='rgba(255,240,228,.10)'; c.fillRect(495,115,310,480);
    c.restore();
    c.restore();
  };
  const hoodTransform = () => {
    c.translate(ch.hairX||0,ch.hairY||0);
    c.scale(T.headR/210*(ch.hairWidth==null?100:ch.hairWidth)/100,T.headR/210*(ch.hairHeight==null?100:ch.hairHeight)/100);
    c.translate(-495,-494);
  };
  const face = 'M495 284C613 284 708 377 708 489C708 608 615 704 495 705C378 705 283 608 283 489C283 374 378 284 495 284Z';
  if(ch.hoodUp){
    c.save();
    hoodTransform();
    fill(ch.collar,'M224 598Q244 559 302 512Q400 439 495 401Q597 441 683 512Q738 562 757 598Q733 653 664 696Q595 727 542 738H447Q377 719 324 695Q253 651 224 598Z');
    fill(shade(ch.collar,-.38),'M264 593Q281 550 305 516Q385 462 495 423Q608 466 683 515Q704 547 718 595Q679 658 598 710L540 738H444Q331 695 264 593Z');
    c.restore();
  } else if(ch.hairLayer==='back') drawHair();
  c.save();
  c.scale(T.headR/210,T.headR/210);
  c.translate(-495,-494);
  fill(shade(ch.skin,-.18),'M443 681H546V740L525 752H443Z');
  fill(ch.skin,face);
  fill(shade(ch.skin,.09),'M495 284C613 284 708 377 708 489C708 608 615 704 495 705Z');
  if(ch.hoodUp){
    c.save();
    c.clip(YUJI68_LINES.get(face));
    const shadeFalloff=c.createLinearGradient(0,402,0,608);
    shadeFalloff.addColorStop(0,'#201d29');
    shadeFalloff.addColorStop(.6,'rgba(32,28,40,.90)');
    shadeFalloff.addColorStop(.88,'rgba(41,30,41,.54)');
    shadeFalloff.addColorStop(1,'rgba(55,32,38,0)');
    fill(shadeFalloff,'M278 393H712V608H278Z');
    c.restore();
  }
  c.restore();
  if(ch.hoodUp){
    c.save();
    hoodTransform();
    fill(fabric,'M205 594Q224 470 259 381Q300 286 339 258Q429 188 495 177Q548 182 653 259Q692 306 718 374Q751 463 775 595Q767 624 717 674Q683 707 653 721L620 730L663 697Q729 658 757 598Q745 570 683 512Q601 449 495 401Q397 439 302 512Q243 563 224 598Q255 655 324 695L369 726L328 718Q244 665 205 603Z');
    fill(shade(fabric,-.10),'M205 594Q224 470 259 381Q300 286 339 258Q429 188 495 177V401Q397 439 302 512Q243 563 224 598Q255 655 324 695L369 726L328 718Q244 665 205 603Z');
    fill(folds,'M216 531Q233 447 259 381Q301 282 339 258L410 239Q366 294 318 439Q258 483 216 531ZM318 439L363 408L338 487L302 512Q243 563 224 598L205 594Q210 560 216 531Q269 479 318 439Z');
    fill(shade(folds,.17),'M509 346L634 377L677 440Q578 371 509 346Z');
    fill(folds,'M216 531Q324 413 486 345Q327 420 216 535ZM509 346Q651 394 763 526L765 533Q657 408 509 346Z');
    c.restore();
  } else if(ch.hairLayer!=='back') drawHair();
  c.restore();
}

function drawYuji68Scar(c,hy){
  const r=T.headR*.96;
  c.fillStyle='#975b55';
  c.beginPath(); c.moveTo(r*.32,hy+r*.54); c.lineTo(r*.48,hy+r*.41);
  c.lineTo(r*.54,hy+r*.30); c.lineTo(r*.52,hy+r*.49); c.fill();
}

function drawGaruda(c,ch,pose){
  const coiled=ch.garuda==='ball';
  const time=pose.garudaTime||0;
  const spine=t=>{
    if(coiled){
      const angle=1.15-t*Math.PI*3.2, radius=13-12*t;
      return [Math.cos(angle)*radius,-25+Math.sin(angle)*radius];
    }
    return [10-23*t+Math.sin(t*7.5-time*2.9)*10,-29-44*t+Math.cos(t*5-time*2.5)*4];
  };
  const plate=(points,color)=>{
    c.fillStyle=color; c.beginPath();
    c.moveTo(...points[0]);
    for(const point of points.slice(1)) c.lineTo(...point);
    c.closePath(); c.fill();
  };
  c.save();
  c.translate((pose.lunge||0)+(coiled?0:Math.sin(time*1.6)*12),(pose.bob||0)+(coiled?0:Math.sin(time*2.1)*5));
  const count=12;
  const [tailX,tailY]=spine(1), [beforeX,beforeY]=spine(.96);
  c.save(); c.translate(tailX,tailY); c.rotate(Math.atan2(tailY-beforeY,tailX-beforeX));
  for(const side of [-1,1]){
    const tip=12;
    plate([[0,0],[tip*.42,side*2.7],[tip,side*4],[tip*.70,side*.6],[tip*.28,0]],ch.clothDark);
    plate([[1,0],[tip*.43,side*2],[tip*.88,side*3.2],[tip*.61,side*.5]],ch.cloth);
  }
  c.restore();
  for(let i=count;i>=0;i--){
    const t=i/count, [x,y]=spine(t), [nx,ny]=spine(t+.004);
    const width=(1-t*.66)*3.7;
    const span=(1-t*.35)*(i===0?8:6.8);
    c.save(); c.translate(x,y);
    c.rotate(coiled && i===0 ? Math.atan2(-25-y,-x) : Math.atan2(y-ny,x-nx));
    if(coiled && i>0) c.scale(1.18,1);
    if(i===0){
      const tip=20;
      plate([[-6,-4],[-3,-6],[4,-5],[8,-2.7],[tip,-2.7],[tip+1,2.4],[8,2.4],[4,5],[-4,5]],ch.clothDark);
      plate([[-5,-3.4],[-2,-4.8],[4,-4],[7,-1.7],[tip,-1.7],[tip,.8],[7,.8],[3,3.8],[-4,3.5]],ch.cloth);
      plate([[7,.7],[tip,.7],[tip,1.9],[7,1.9]],ch.accent);
      plate([[-2,-3],[1,-3.4],[4,-1.8],[1,-.7],[-2,-1.6]],'#352733');
    } else {
      plate([[-width-3,-2.1],[width+2,-1.8],[width+2,2],[-width-3,2.1]],'#443a40');
      if(!coiled){
        c.fillStyle='#776366';
        c.fillRect(-width-2,-1.2,width+3,.5);
        c.fillRect(-width-2,.7,width+3,.5);
      }
      plate([[-width,-span*.38],[-width*.34,-span],[width*.28,-span*.66],[width,-span*.31],[width,span*.35],[0,span*.82],[-width,span*.44]],ch.clothDark);
      plate([[-width*.78,-span*.32],[-width*.34,-span*.77],[width*.72,-span*.24],[width*.62,span*.30],[-width*.56,span*.42]],ch.cloth);
      plate([[-width*.77,-.8],[width*.70,-1.35],[width*.64,.3],[-width*.77,1]],ch.accent);
    }
    c.restore();
  }
  c.restore();
}

// Reference-space pivots keep the standing silhouette and animated pieces on the same scale.
// Map adjustable rig dimensions onto the coordinates of the hand-drawn model.
function referenceBody(c,ch,base,cx,hip,foot,head,unit=.049){
  const p=rigOf(ch);
  const leg=p.leg/base.leg, torso=p.torso/base.torso;
  const chest=p.chest/base.chest, headScale=p.headR/base.headR;
  const hipRatio=(p.hip/base.hip)*(p.hipSpread/(base.hipSpread||2.3));
  const waistBase=base.waist||base.chest;
  const waistVal=p.waist==null?p.chest:p.waist;
  const waistInset=Math.max(-34,Math.min(52,(1-waistVal/Math.max(8,p.chest))*165));
  return {
    waistInset,
    waistRatio:waistVal/waistBase,
    upper(){
      c.translate(cx,foot+(hip-foot)*leg);c.scale(chest,torso);c.translate(-cx,-hip);
    },
    leg(side,pivot){
      c.translate(cx,foot);c.scale(1,leg);c.translate(-cx,-foot);
      c.translate((pivot-cx)*(hipRatio-1),0);
      c.translate(pivot,0);c.scale(p.legW/base.legW,1);c.translate(-pivot,0);
    },
    arm(){
      c.scale(p.armW/base.armW/chest,p.armL/base.armL/torso);
    },
    head(){
      c.translate(cx,head-(p.neck-base.neck)/unit/torso);
      c.scale(headScale/chest,headScale/torso);c.translate(-cx,-head);
    }
  };
}
const SHINJUKU_FACE='M253 424Q265 340 351 310Q467 269 582 315Q673 350 684 450Q694 555 647 627Q578 715 470 719Q363 719 293 643Q235 570 253 424Z';
function drawGojoEars(c,fill,skin,shadow,flat=false){
  for(const side of [-1,1]){
    c.save();c.translate(470,0);c.scale(side,1);
    const tone=flat?mix(shadow,skin,.72):side<0?shadow:skin;
    fill(tone,'M188 531 Q251 496 249 549 Q246 602 192 604 Z');
    fill(mix(tone,'#bd7967',.105),'M208 549 Q238 525 235 557 L214 579 Z');
    c.restore();
  }
}
function drawGojoReference(c,ch,pose,armA,armB,legA,legB){
  const youth=ch.youthUniform;
  const paint=(color,path)=>{c.fillStyle=color;c.fill(referencePath(path));};
  const skin=ch.skin, shirt=ch.cloth, trousers=ch.lower, sash=ch.sash;
  const swim=ch.outfit==='gojoSwim';
  const toji=ch.tojiFeatures===true;
  const chestLeft='M309 771L380 760Q416 789 470 789V889L357 885 321 855Z';
  const chestRight='M470 789Q536 785 549 761L555 851 526 883 470 889Z';
  const abdominalPlane='M356 910L450 887 470 906 488 887 585 909 574 950 550 977 563 993 548 1020 525 1032H412L391 1020 380 991 392 976 368 950Z';
  const abdominalShadow='M406 977L470 963 535 977 471 983Z';
  const skinShadow=mix(skin,'#bd7967',.18);
  const farArmSkin=mix(skin,'#ae7e6e',.31);
  const body=referenceBody(c,ch,BASE,470,1119,1626,719);
  const attacking=pose.ap!==undefined;
  const leanUpper=()=>{
    if(!attacking && !toji && pose.gojoBreath)c.translate(0,-7*pose.gojoBreath);
    if(!attacking) return;
    c.translate(470,1048);
    c.rotate((pose.lean||0)*.55);
    c.translate(-470,-1048);
  };
  c.save();c.rotate(attacking?0:(pose.lean||0));c.scale(.049,.049);c.translate(-470,-1626);
  c.save();body.upper();leanUpper();
  arm(-1,armB);
  if(toji && ch.inventoryCurse) drawTojiCurseOverlay(c,paint,'back');
  c.save();body.head();hair(true);c.restore();
  c.restore();
  drawUniformLegs(c,ch,pose,body,legA,legB,attacking);
  c.save();body.upper();leanUpper();
  if(youth){
    // 高专制服：肩部接原版上臂，斜襟与下摆随上身转动。
    paint('#111629','M306 755L401 718H544L634 755 624 924 611 1014 631 1134 489 1147 475 1116 464 1146 309 1134 328 1020 312 919Z');
    paint(shirt,'M312 757L414 725 487 787 477 1105 459 1129 323 1119 344 1010 320 891Z');
    paint('#2d3658','M488 774L544 728 629 756 617 894 594 1011 615 1121 495 1130 484 1104Z');
    paint('#1a203b','M318 787L365 877 350 938 410 979 343 964 322 900ZM483 905L608 861 576 942 610 928 596 1016 503 1043 575 1006 512 1002Z');
    paint('#414d73','M319 757L400 731 412 755 346 770 318 798ZM527 762L550 732 629 758 606 791 579 768ZM505 1066L586 1028 595 1038Z');
    paint('#141930','M378 686L545 675 566 762 488 810 484 1107 470 1100 469 810 382 766Z');
    paint('#343f63','M392 701L543 688 555 753 483 795 396 754Z');
    paint('#222a49','M392 702L480 726 482 796 391 755Z');
    paint('#546285','M482 795L555 749 555 760 484 808Z');
    c.fillStyle='#98632d';c.beginPath();c.arc(534,807,22,0,2*Math.PI);c.fill();
    paint('#ffce66','M514 806L521 790 539 785 553 797 549 815 532 824 518 818Z');
    paint('#fff6bb','M517 803L524 790 540 788 545 795 526 804Z');
  }else if(swim){
    const wi=Math.round(body.waistInset*.55);
    paint(skin,`M339 756H601L${588-wi} 1054H${352+wi}Z`);
    paint(skinShadow,`M339 756H470V1054H${352+wi}Z`);
    paint(mix(skin,'#ba8b79',.38),chestLeft);
    paint(mix(skin,'#fff1e4',.24),chestRight);
    paint(mix(skin,'#bd8b76',.37),abdominalPlane);
    c.save();
    c.clip(referencePath(abdominalPlane));
    c.fillStyle=mix(skin,'#e2b39c',.22);
    c.fillRect(470,880,130,160);
    c.fillStyle='#8d53431d';
    c.fillRect(350,977,250,63);
    c.restore();
    paint(mix(skin,'#aa7463',.36),abdominalShadow);
    paint(shirt,'M309 759L384 734 410 708 398 802 385 938 356 1073 316 1100 327 1000ZM631 759L556 734 530 708 542 802 555 938 584 1073 624 1100 613 1000Z');
    paint(ch.clothDark,'M384 734L410 708 398 802 385 938 356 1073 342 1084Q379 907 381 799ZM556 734L530 708 542 802 555 938 584 1073 598 1084Q561 907 559 799Z');
    paint(shade(shirt,-.16),'M316 816L348 823 335 995 318 1089 361 1058 369 1009 361 913 372 793ZM607 839L619 819 613 1000 624 1100 588 1062 601 1004Z');
    paint(shade(shirt,.13),'M317 774L382 742 378 794 321 816ZM623 774L558 742 562 794 619 816Z');
  }else{
  const wi=Math.round(body.waistInset*.62);
  paint(ch.clothDark,`M310 756L399 741H542L630 756V898L${610-wi} 1003 ${616-Math.round(wi*.55)} 1049H${325+Math.round(wi*.55)}L${330+wi} 1003 310 898Z`);
  paint(shade(shirt,.05),chestLeft);
  paint(shade(shirt,.12),'M470 789Q536 785 562 761L630 771 620 855 583 885 470 889Z');
  paint(shirt,abdominalPlane);
  paint(ch.clothDark,abdominalShadow);
  }
  c.restore();
  body.upper();
  if(youth){
    // 制服盖住腰带，不绘制新宿束带。
  }else if(swim){
    paint(trousers,'M353 1045H587L608 1109H332Z');
    paint(ch.sash,'M350 1046H590L595 1071Q470 1087 345 1071Z');
    c.strokeStyle=ch.sash;c.lineWidth=6;
    c.beginPath();c.moveTo(470,1077);c.bezierCurveTo(426,1048,418,1123,470,1077);
    c.bezierCurveTo(514,1048,522,1123,470,1077);
    c.moveTo(470,1077);c.lineTo(453,1152);c.moveTo(470,1077);c.lineTo(488,1145);c.stroke();
  }else{
  paint(shade(trousers,-.12),'M317 1048H623L619 1077 615 1103 625 1127H313L319 1101Z');
  paint(shade(trousers,.04),'M317 1048H623V1068Q475 1092 317 1048ZM317 1100H622L625 1124Q470 1136 313 1125Z');
  paint(shade(sash,-.07),'M324 1076H617V1101H324Z');
  const sashSwing=attacking ? 0 : (armB-armA)*.16;
  const sashFlutter=attacking ? 0 : ((pose.gojoLiftA||0)-(pose.gojoLiftB||0))*.0007;
  const sashTails=[
    ['M439 1072L473 1107 460 1340 403 1319 416 1225 377 1212Z',
     'M448 1093L428 1236 398 1220 432 1230 458 1120Z',sashSwing+sashFlutter],
    ['M500 1072L469 1107 479 1340 537 1319 530 1225 564 1212Z',
     'M492 1093L512 1236 542 1220 509 1246 481 1120Z',sashSwing*.72+sashFlutter]
  ];
  for(const [tail,fold,angle] of sashTails){
    c.save();c.translate(470,1102);c.rotate(angle);c.translate(-470,-1102);
    paint(sash,tail);paint(shade(sash,-.25),fold);c.restore();
  }
  paint(shade(sash,.11),'M437 1068H504L515 1088 493 1125H448L427 1090Z');
  }
  leanUpper();
  if(!youth){
  paint(mix(skin,'#ac7664',.24),'M407 692H532V751Q474 785 407 752Z');
  paint(mix(skin,'#9e6556',.40),'M407 703H532V718L470 741V768Q435 768 407 752Z');
  }
  if(toji && ch.inventoryCurse) drawTojiCurseOverlay(c,paint,'body');
  function arm(side,angle){
    const x=side<0?310:630;
    c.save();c.translate(x,755);c.rotate(-angle);c.scale(side,1);body.arm();
    if(youth){
      c.fillStyle=side<0?'#191f38':'#2e395c';c.beginPath();c.arc(18,18,42,0,Math.PI*2);c.fill();
      paint(side<0?farArmSkin:skin,'M12 328H91V396L79 410H20L9 395Z');
      paint('#d99f8e','M12 341H90V364H27V402L9 392Z');
      paint(side<0?'#191f38':'#2e395c','M-9 0L69 -3Q101 0 105 39L103 158 111 211 98 285 101 346H-3L-7 290 1 230 -8 188Z');
      paint('#171d34','M-8 25L24 49 21 177 84 156 22 198 34 253 9 286 96 266 99 282 29 302 30 344H-3L-7 290 1 230 -8 188Z');
      paint(side<0?'#303954':'#48577e','M14 0H74Q105 9 104 60L99 128 82 66 72 27ZM51 217L110 204 92 235 87 314 74 235Z');
      paint('#10162c','M-4 316L101 311 101 350H-3Z');paint('#3a4467','M5 320L99 315 99 325 6 330Z');
      c.restore();return;
    }
    if(swim){
      paint(side<0?farArmSkin:skin,'M0 192H100V410H0Z');
      paint(side<0?shade(shirt,-.17):shirt,'M0 0H100V229H0Z');
      paint(shade(shirt,-.17),'M0 0H27V200H0Z');
      paint(shade(shirt,.12),'M73 0H100V200H84Z');
      const armSkin=side<0?farArmSkin:skin;
      paint(mix(armSkin,'#a36b58',.44),'M0 229H29V410H0ZM29 229H100V244H29Z');
      paint(mix(armSkin,'#fff0df',.40),'M72 249H100V394H72Z');
      paint(mix(armSkin,'#ad7764',.30),'M29 394H100V410H29Z');
      paint(ch.clothDark,'M0 200H100V229H0Z');
      paint(shade(shirt,.12),'M0 200H100V211H0Z');
      c.restore();return;
    }
    paint(side<0?shade(shirt,-.09):shade(shirt,.05),'M0 0H100V154H0Z');
    paint(side<0?farArmSkin:skin,'M0 154H100V410H0Z');
    paint(mix(skin,side<0?'#a66e61':'#b77d6a',side<0?.33:.22),'M0 154H21V410H0Z');
    paint(ch.clothDark,'M0 25L48 154H0Z');
    if(toji && side>0 && WCFG[ch.weapon]){
      const cfg=WCFG[ch.weapon];
      const wind=Math.min(1,(pose.ap||0)/.34);
      const tilt=lerp(lerp(cfg.tiltRest,cfg.tiltWind,wind),cfg.tiltHit,pose.strike||0);
      c.save();c.translate(50,391);
      if(ch.weapon==='soulBlade'){
        c.scale(1/.049,1/.049);
        drawWeapon(c,ch,0,-T.armL,0,(pose.tojiBladeAngle==null?cfg.tiltRest:pose.tojiBladeAngle)+angle);
      } else {
        c.scale(-1/.049,1/.049);
        drawWeapon(c,ch,0,-T.armL,0,tilt);
      }
      c.restore();
      paint(skin,'M30 369H64L71 384L63 399H32Z');
      paint(mix(skin,'#a66e61',.24),'M32 392H63L60 399H32Z');
    }
    c.restore();
  }
  function hair(back,shadowOnly=false){
    c.save();
    if(shadowOnly) c.clip(GameRender.path(face));
    c.translate(470+(ch.gojoHairX||0)/.049,485+(ch.gojoHairY||0)/.049);
    c.scale((ch.gojoHairWidth==null?100:ch.gojoHairWidth)/100,(ch.gojoHairHeight==null?100:ch.gojoHairHeight)/100);
    c.translate(-470,-485);
    if(toji && ch.hairType!=='gojoShinjuku'){
      if(ch.hairType==='tojiPart') drawTojiShinjukuHair(c,ch,paint,back,shadowOnly);
      else if(!back && !shadowOnly){
        c.translate(470,485);c.scale(1/.049,1/.049);
        drawHair(c,ch,0,T.headR);
      }
      c.restore();return;
    }
    const silver=ch.hair, lavender=ch.hairDark;
    const shadow=mix(lavender,'#766887',.29);
    const soft=mix(lavender,silver,.47);
    if(back){
      paint(shadow,'M273 637Q254 608 248 575L222 610 216 535Q196 548 173 562L198 501Q168 511 133 503Q165 483 189 436L124 477Q135 444 154 418Q122 403 93 377Q117 387 144 387L191 340 118 338Q154 312 192 297Q157 277 133 234Q163 251 190 245L260 216 309 185Q308 149 352 90L345 143Q350 167 366 183L389 214 314 329 277 428 269 519Z');
      paint(lavender,'M118 338Q162 309 192 297Q154 273 134 234Q162 251 192 245Q231 223 261 216L309 213Q272 251 247 274L221 281 271 282 228 359Q180 334 118 338ZM93 377Q119 385 144 387L190 341 248 325 229 384Q205 419 154 419Q120 404 93 377ZM133 503Q165 483 189 436L237 417 233 483Q193 515 133 503Z');
      paint(mix(lavender,silver,.13),'M352 90Q340 143 366 183Q333 172 309 176Q312 142 352 90ZM391 112L461 47Q438 96 433 135Q469 111 513 105Q451 151 417 190L414 118 388 172 389 200Q376 189 366 183Z');
      paint(shadow,'M658 628Q673 573 670 510L689 429 731 428 750 474 799 501Q751 507 722 492Q729 524 759 556L712 536 710 610 684 575Q674 611 653 637Z');
      paint(mix(lavender,silver,.18),'M690 339L836 301Q806 335 765 353L748 357Q790 389 847 402Q815 427 776 432L727 414Q754 469 801 501Q746 500 711 453L697 412Z');
    }else{
      const fringe=(ch.gojoHairFringe==null?100:ch.gojoHairFringe)/100;
      if(fringe!==1){c.translate(0,320);c.scale(1,fringe);c.translate(0,-320);}
      const front='M212 409Q231 330 271 281H221Q271 238 337 214Q248 191 220 145Q260 176 302 175Q351 169 389 201V172L414 119 415 193Q450 139 498 114Q556 90 581 49Q576 111 532 170Q574 140 613 141Q668 142 701 108Q685 169 629 209Q653 199 682 209Q736 243 792 216Q773 257 701 281Q730 277 769 298Q795 314 837 300Q802 335 752 330L699 319Q721 372 766 392Q813 412 848 402Q803 434 752 417Q762 465 801 502Q753 487 711 433Q714 521 664 576Q690 505 649 383Q644 451 627 493Q618 397 576 310Q553 418 473 498Q511 417 518 316Q469 411 420 474Q411 407 440 328Q376 413 340 487Q332 427 352 365Q306 418 283 485Q275 415 297 336Z';
      if(shadowOnly){
        c.translate(3,10);
        paint('rgba(156,100,86,.25)',front);
        c.restore();
        return;
      }
      paint(soft,GOJO_FRINGE_BASE);
      paint(silver,front);
      c.save();c.clip(GameRender.path(front));
      c.fillStyle=mix(silver,lavender,.124);c.fillRect(90,40,380,570);
      c.restore();
      paint(mix(lavender,silver,.15),'M277 321Q316 261 383 235Q322 279 277 321ZM385 316L420 247 486 206Q426 262 385 316Z');
      paint(mix(lavender,silver,.42),'M520 199L562 175 614 173Q566 184 520 199ZM554 219L609 246 651 308Z');
    }
    c.restore();
  }
  c.save();body.head();
  const face=SHINJUKU_FACE;
  if(!toji)drawGojoEars(c,paint,skin,skinShadow);
  paint(skin,face);
  if(!youth){c.save();c.clip(GameRender.path(face));c.fillStyle=skinShadow;c.fillRect(220,275,250,453);c.restore();}
  hair(false,true);
  if(youth){
    paint('#23243b','M250 486L335 508 334 528 251 501ZM607 510L688 483 687 499 605 529ZM433 522Q470 504 507 522V539Q470 521 433 539Z');
    for(const x of [367,573]){
      c.save();c.translate(x,533);
      for(const [r,col] of [[83,'#13152b'],[75,'#65718c'],[70,'#151830']]){c.fillStyle=col;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill()}
      paint('#293757','M-69 -8A70 70 0 0 1 68 -15Q11 -31 -69 16Z');
      paint('#8299b8','M-58 -30Q-41 -63 -7 -64L-39 -26 -63 -10Z');
      paint('#d6faff','M-42 -45L-26 -55 -48 -30Z');c.restore();
    }
  }
  hair(false);
  c.restore();
  if(toji && ch.inventoryCurse) drawTojiCurseOverlay(c,paint,'face');
  arm(1,armA);
  c.restore();
}
// 五条悟的头身与脸型不变；发髻、刘海与外侧发束按参考图轮廓描绘。
function drawKashimoReference(c,ch,p){
  const fill=(color,d)=>drawYuji68Shape(c,color,d);
  const body=referenceBody(c,ch,BASE,470,1119,1626,719);
  const skin=ch.skin, cloth=ch.cloth, dark=ch.clothDark, mint=ch.hair, deep=ch.hairDark;
  const frontHair='M397 225Q432 245 483 212L506 199Q549 158 627 151Q705 159 750 198L770 211Q824 244 857 225Q834 251 803 255L839 292Q855 306 877 310Q835 325 811 316L837 341 871 366Q826 357 797 338Q809 385 854 410Q807 410 779 373Q765 404 748 418L754 377 727 391L712 338 695 298 678 368 658 302Q652 331 626 368L627 331 598 382 595 302 575 366 563 311 542 390 521 346 514 418Q495 400 484 374Q457 412 399 410Q435 389 454 346L382 367Q413 346 440 316Q413 326 377 310Q398 313 424 287L451 255Q420 250 397 225Z';
  function hair(back){
    c.save();c.translate(470+(ch.gojoHairX||0)/.049,485+(ch.gojoHairY||0)/.049);
    c.scale((ch.gojoHairWidth==null?100:ch.gojoHairWidth)/100,(ch.gojoHairHeight==null?100:ch.gojoHairHeight)/100);c.translate(-470,-485);
    if(ch.hairType!=='kashimoBuns'){
      if(!back){c.translate(470,493);c.scale(1/.049,1/.049);drawHair(c,ch,0,BASE.headR);}
      c.restore();return;
    }
    c.translate(470,719);c.scale(1.43,1.43);c.translate(-627,-534);
    if(back){
      fill(deep,'M479 282Q627 143 776 283L807 382Q808 425 833 445Q805 442 786 419Q786 452 795 476Q781 465 772 447Q770 478 755 498Q756 479 746 463H506Q497 479 497 498Q484 479 482 446Q473 464 459 477Q467 451 468 419Q449 440 421 445Q447 425 450 382Z');
      const bun='M508 201L446 122Q449 100 466 88Q478 82 486 89L548 170Z';
      const band='M453 135Q465 110 495 102L501 110Q477 117 460 142ZM477 163Q489 139 515 131L522 139Q498 146 485 172ZM499 188Q512 168 538 160L545 169Q524 177 508 198Z';
      const twig='M497 190Q471 195 442 195Q474 208 503 207ZM546 172Q539 136 520 120Q547 128 561 155Q574 132 558 104Q591 124 574 163Z';
      for(const mirror of [false,true]){
        c.save();if(mirror){c.translate(1254,0);c.scale(-1,1);}
        fill(mint,bun);c.save();c.clip(GameRender.path(bun));fill('#508e6e',band);c.restore();fill(mint,twig);c.restore();
      }
    }else{
      const fringe=(ch.gojoHairFringe==null?100:ch.gojoHairFringe)/100;
      c.translate(0,245);c.scale(1,fringe);c.translate(0,-245);
      fill(mint,frontHair);
      c.save();c.clip(GameRender.path(frontHair));
      fill(deep,'M438 232Q472 219 511 193L500 219ZM516 260L543 210 597 189ZM659 189L714 209 742 260ZM377 309Q419 312 465 277L439 319ZM789 277Q836 311 877 309L816 321ZM382 367Q446 344 487 305L467 351ZM767 305Q814 345 871 366L787 350ZM486 350L492 386 513 418H487ZM743 295L759 365 748 418 741 382Z');
      c.restore();
    }
    c.restore();
  }
  function leg(side,angle){
    const pivot=470+side*78;
    c.save();body.leg(side,pivot);c.translate(pivot,1104-(p[side>0?'gojoLiftA':'gojoLiftB']||0));c.rotate(-angle*.68);c.scale(side,1);
    fill(ch.lower,'M-80-12H62L141 279 104 347 99 359-48 369-80 313Z');
    fill(dark,'M-80 103L-45 164-80 294ZM-80 302L-40 326 83 232 7 340 83 304 129 302 104 347 99 359-48 369-80 313Z');
    fill(ch.wraps,'M-45 361L67 353 55 439H-34Z');
    fill(ch.wrapShade,'M-41 380L64 369 63 376-40 387ZM-38 407L60 397 59 404-37 414Z');
    const shoe=rigOf(ch).shoeScale||1;
    c.translate(0,522);c.scale(shoe,shoe);c.translate(0,-522);
    if(ch.shoe!=='none'){
      fill(ch.soleColor,'M-44 432H59V461L82 482Q87 487 87 494V514Q87 522 79 522H-60Q-70 522-70 514V494Q-70 486-63 480L-44 463Z');
      fill(ch.shoeColor,'M-44 432H59V462L82 482Q87 488 87 497V501H-70V495Q-70 485-63 480L-44 463Z');
      fill('#778b96','M-38 449a10 10 0 1 0 20 0a10 10 0 1 0-20 0ZM30 449a10 10 0 1 0 20 0a10 10 0 1 0-20 0Z');
    }
    c.restore();
  }
  function arm(side,angle){
    c.save();c.translate(side<0?310:630,755);c.rotate(-angle);c.scale(side,1);body.arm();
    fill(cloth,'M-24-12L66-5 132 166 111 202 54 199 12 210-11 198-15 108Z');
    fill(dark,'M-18 39L25 102 15 180 81 120 112 120 53 179 116 166 126 182 111 202 54 199 12 210-11 198-15 108Z');
    fill(ch.wraps,'M15 201H111L115 327H12Z');
    fill(ch.wrapShade,'M15 225H111V230L15 235ZM15 257H112V263L14 266ZM14 288H113V294L13 298Z');
    if(side>0 && ch.weapon==='staff'){
      const staffLength=(ch.kashimoStaffLength==null?100:ch.kashimoStaffLength)/100;
      c.save();c.translate(54+(ch.kashimoStaffOffsetX||0)/.049,354+(ch.kashimoStaffOffsetY||0)/.049);
      c.rotate((p.kashimoStaffAngle||0)+angle*.65+(ch.kashimoStaffTilt||0)*Math.PI/180);c.scale(.83,.91*staffLength);
      fill('#b63c20','M-25-530H25V509H-25Z');
      fill('#493d34','M-28-526H28V-451H-28ZM-28 433H28V508H-28Z');
      fill('#d1af58','M0-556Q29-555 29-530L19-516H-19L-29-530Q-29-555 0-556ZM-28-459H28V-445H-28ZM-28 430H28V443H-28ZM-21 497H21L28 511Q26 535 0 538Q-27 534-28 511Z');
      c.restore();
    }else if(side>0 && WCFG[ch.weapon]){
      c.save();c.translate(54,354);c.scale(1/.049,1/.049);drawWeapon(c,ch,0,-T.armL,0,WCFG[ch.weapon].tiltRest);c.restore();
    }
    fill(skin,'M12 325H115V405H12Z');
    fill(mix(skin,'#bd7967',.24),'M12 325H34V405H12Z');
    c.restore();
  }
  c.save();c.rotate(p.lean||0);c.scale(.049,.049);c.translate(-470,-1626);
  c.save();body.upper();arm(-1,p.armB||0);c.save();body.head();hair(true);c.restore();c.restore();
  leg(-1,p.legB||0);leg(1,p.legA||0);
  c.save();body.upper();
  const w=body.waistInset;
  fill(cloth,`M378 748H562L630 790 618 948 ${610-w} 1023 629 1092 595 1161 470 1218 345 1161 311 1092 ${330+w} 1023 322 948 310 790Z`);
  fill(dark,'M319 861L375 784 380 790 327 870ZM560 784L620 861 612 870 554 790ZM380 947L468 941 564 926 470 963ZM325 964L437 991H320ZM616 962L507 1000 623 995ZM320 1011L538 1042 378 1054 324 1040ZM379 1066L470 1082 563 1063 504 1094 471 1103 440 1095ZM604 1086L532 1152 471 1166 411 1148 468 1148 532 1131 619 1068ZM343 1100L392 1137 451 1148 386 1123ZM337 1127L391 1174 468 1198 470 1218 399 1194Z M598 1129L550 1196 471 1218 471 1198 535 1176Z');
  c.save();body.head();
  const face=SHINJUKU_FACE;
  fill(skin,face);c.save();c.clip(GameRender.path(face));c.fillStyle=mix(skin,'#bd7967',.18);c.fillRect(220,275,250,453);c.restore();
  hair(false);
  c.restore();
  fill(dark,'M330 704Q469 689 610 704L620 763Q593 800 470 833Q351 806 320 763Z');
  fill(ch.collar,'M330 704Q391 735 470 740Q568 730 610 704L614 728Q553 760 470 771Q381 766 326 728Z M327 736Q371 769 442 790L470 788Q551 774 612 737L620 759Q571 800 470 812Q369 804 320 761Z');
  arm(1,p.armA||0);c.restore();c.restore();
}
// Source paths are drawn in the reference image's coordinates, split at the rig pivots.
function drawHigurumaReference(c,ch,p){
  const fill=(color,d)=>drawYuji68Shape(c,color,d);
  const body=referenceBody(c,ch,BASE,627,860,1168,533);
  const skin=ch.skin, dark=ch.clothDark, cloth=ch.cloth;
  const hair='M467 421L445 357 437 365 445 330 420 333 453 276Q423 277 405 260Q429 258 465 212Q441 198 430 178Q471 188 509 163L487 128Q508 143 530 141L565 137 544 97Q585 119 625 124Q652 126 673 138Q675 121 648 99Q686 112 701 151Q708 120 699 94Q727 117 722 157L761 133 740 159Q770 156 795 169L756 181Q773 187 786 204Q807 225 833 215Q824 243 794 254L837 281 805 288Q819 303 828 326L801 317 814 358 805 355 785 425 779 395Q770 417 759 448L764 377 751 354 767 359 748 332 760 334 741 312 756 304 717 298 731 287 680 294 691 277Q668 283 637 299L614 276 624 297 585 283 588 295 575 291Q562 329 580 363Q565 351 561 319Q554 346 561 373Q546 354 551 290Q520 341 537 389Q509 372 516 306L495 335 507 331 487 363 501 356 487 378 495 451Q481 430 474 396Z';
  function leg(side,ang){
    const pivot=627+side*61;
    c.save();body.leg(side,pivot);c.translate(pivot,856-(p[side>0?'gojoLiftA':'gojoLiftB']||0)/1.43);c.rotate(-ang*.67);c.scale(side,1);
    fill(ch.lower,'M-61-3H59L58 254H-43Z');
    fill(dark,'M-61-3H59L-18 38-10 188 25 140 14 254H-43Z');
    c.translate(0,312);const shoe=rigOf(ch).shoeScale||1;c.scale(shoe,shoe);c.translate(0,-312);
    if(ch.shoe!=='none'){
      fill(ch.soleColor,'M-70 289H44L56 300V307Q56 312 51 312H-53Q-57 312-57 307V289Z');
      fill(ch.shoeColor,'M-39 254H49V264Q64 271 64 286V295H-48V285Q-48 270-39 265Z');
      fill(ch.soleColor,'M-8 267H22V272H-8ZM-48 294H64V307Q64 312 59 312H-43Q-48 312-48 307Z');
    }
    c.restore();
  }
  function arm(side,ang){
    c.save();c.translate(627+side*123,560);c.rotate(-ang);c.scale(side,1);body.arm();
    fill(cloth,'M-9 0H78V247H0Z');
    fill(dark,'M0 16L39 117 19 128V247H0L-13 159Z');
    fill(ch.shirt,'M0 246H78V262H0Z');
    fill(skin,'M0 261H78V290H0Z');
    fill(mix(skin,'#bd7967',.22),'M0 261H17V290H0Z');
    if(side>0&&ch.weapon==='hammer'&&!p.hideGavel){
      const size=(ch.higurumaHammerSize==null?100:ch.higurumaHammerSize)/100;
      c.save();c.translate(39+(ch.higurumaHammerOffsetX||0)/.07007,276+(ch.higurumaHammerOffsetY||0)/.07007);
      c.rotate(-.94+angleForHammer(p)+(ch.higurumaHammerTilt||0)*Math.PI/180);c.scale(size,size);
      fill('#51392e','M-10-243H10L8 17 3 34H-4L-9 17Z');
      fill('#80583e','M-7-243H1L1 31-4 34-7 17Z');
      fill('#65412f','M-90-252L-80-267H79L90-252V-209L79-195H-79L-90-209Z');
      fill('#976948','M-80-267H79L90-252H-90Z');
      fill('#473027','M-90-220L-79-211H79L90-220V-209L79-195H-79L-90-209Z');
      fill('#b89553','M-69-267H-57V-195H-69ZM57-267H69V-195H57Z');
      fill('#745831','M-69-210H-57V-195H-69ZM57-210H69V-195H57Z');
      c.restore();
      // 把握住槌柄的手指画回前景；默认握点以外仍允许手动微调。
      fill(skin,'M31 263H47V288H31Z');
    }else if(side>0&&p.filmBlade){
      c.save();c.translate(39,276);c.rotate(ang-1.21);drawExecSword(0,0,1,8.4*p.filmBlade,false);c.restore();
    }else if(side>0&&WCFG[ch.weapon]&&!p.hideGavel){
      const w=WCFG[ch.weapon];
      c.save();c.translate(39,276);c.scale(1/.07007,1/.07007);
      drawWeapon(c,ch,0,-T.armL,0,p.ap==null?w.tiltRest:lerp(w.tiltWind,w.tiltHit,p.strike||0));c.restore();
    }
    c.restore();
  }
  function angleForHammer(p){
    const t=p.ap;
    return t==null?0:t<.34?-.32*smooth(t/.34):t<.55?lerp(-.32,.8,smooth((t-.34)/.21)):.8*(1-smooth((t-.55)/.45));
  }
  c.save();c.rotate(p.lean||0);c.scale(.07007,.07007);c.translate(-627,-1168);
  leg(-1,p.legB||0);leg(1,p.legA||0);
  c.save();body.upper();arm(-1,p.armB||0);
  const w=body.waistInset*.70;
  fill(dark,`M577 546H676L750 560 751 681 ${742-w} 753 753 863 627 874 500 863 ${511+w} 753 502 681 503 560Z`);
  fill(cloth,`M504 560L574 545 625 720 616 759 603 843 595 860H513L${542+w} 733 508 625Z M679 546L748 560 746 632 ${711-w} 733 743 860H655L639 832 621 748 628 717Z`);
  fill(skin,'M577 516H676V555L627 573 577 551Z');
  fill(mix(skin,'#bd7967',.30),'M577 516H676V533L627 552 625 572 577 551Z');
  fill(ch.shirt,'M576 547L627 571 678 548 668 604 627 718 587 611Z');
  fill(mix(ch.shirt,'#918c96',.26),'M576 547L613 581 586 609 620 592 610 658 627 718 634 657 634 592 669 610 643 581 678 548 627 571Z');
  fill(ch.tie,'M627 572L645 585 637 607 647 667 627 716 607 667 617 607 610 586Z');
  fill(shade(ch.tie,-.19),'M627 572L645 585 637 607H617L610 586ZM609 680H644L627 716Z');
  fill(dark,'M562 550L527 585 550 598 525 608 626 725 537 609 564 597 538 583ZM689 550L727 585 705 599 729 608 628 735 717 610 692 597 715 582Z M684 661L726 652 721 675 668 681ZM523 768H581L575 803 505 809ZM673 768H731L745 807 680 803Z');
  fill(cloth,'M530 773H575L571 795H521ZM679 773H726L733 796H683Z');
  fill(dark,'M622 750a10 10 0 1 0 20 0a10 10 0 1 0-20 0Z');
  fill(ch.pin,'M683 608a8 8 0 1 0 16 0a8 8 0 1 0-16 0Z');
  c.save();body.head();
  fill(skin,'M485 330Q505 280 562 253Q627 224 696 252Q750 271 769 330L783 382Q796 431 756 462Q722 520 627 533Q530 530 496 465Q459 445 468 394Z');
  c.save();c.clip(GameRender.path('M485 330Q505 280 562 253Q627 224 696 252Q750 271 769 330L783 382Q796 431 756 462Q722 520 627 533Q530 530 496 465Q459 445 468 394Z'));
  c.fillStyle=mix(skin,'#bd7967',.18);c.fillRect(450,223,177,312);c.restore();
  c.translate(627+(ch.gojoHairX||0)/.07007,310+(ch.gojoHairY||0)/.07007);
  c.scale((ch.gojoHairWidth==null?100:ch.gojoHairWidth)/100,(ch.gojoHairHeight==null?100:ch.gojoHairHeight)/100);
  if(ch.hairType==='higurumaSweep'){
    c.translate(0,-155);c.scale(1,(ch.gojoHairFringe==null?100:ch.gojoHairFringe)/100);c.translate(-627,-155);
    fill(ch.hair,hair);c.save();c.clip(GameRender.path(hair));
    fill(ch.hairDark,'M407 267L470 262Q536 225 589 261L509 286 464 334 502 309 480 451 436 436ZM560 265Q605 251 645 275L679 209 672 252 730 207 706 244 755 255 709 282 814 295 824 440 746 456 751 360 706 319 635 327 568 405 504 399Z');
    fill(mix(ch.hair,'#877468',.30),'M487 217L554 209 590 247 536 234ZM552 181H597L619 208 637 257 603 219ZM613 149L664 171 681 209 646 269 651 223 642 193ZM674 249L711 191Q737 188 769 209L728 212 704 224Z');
    c.restore();
  }else{c.scale(1/.07007,1/.07007);drawHair(c,ch,0,BASE.headR);}
  c.restore();arm(1,p.armA||0);c.restore();c.restore();
}
function drawTojiShinjukuHair(c,ch,paint,back,shadowOnly){
  if(back){
    paint(ch.hairDark,'M281 306L323 231L447 170L601 166L674 257L692 368L682 494L666 527L648 493L633 526L600 494H337L311 524L296 488L275 520L270 454L259 466Z');
    return;
  }
  const fringe=(ch.gojoHairFringe==null?100:ch.gojoHairFringe)/100;
  if(fringe!==1){c.translate(0,320);c.scale(1,fringe);c.translate(0,-320);}
  // 参考图的斜顶、右偏发旋、外翻鬓发和中间长束；不改变五条共用的脸型。
  const front='M221 356Q267 272 321 213L277 229Q314 185 380 150Q429 125 464 114Q509 118 548 139L522 103Q578 117 598 163Q628 163 657 180Q694 221 736 311L699 284Q720 340 733 403L709 374L715 463L694 435L673 501L662 472L640 549L632 458L612 514Q598 462 582 397Q582 454 558 497L548 400Q528 483 508 516L507 432Q490 501 464 543L455 487L446 525L431 444L417 503Q410 452 414 400Q386 473 374 502L367 450L350 523L335 478L331 535L304 485L292 517L286 451L259 487L270 386L238 433L258 322Z';
  if(shadowOnly){c.translate(3,10);paint('rgba(130,84,70,.24)',front);return;}
  paint(ch.hair,front);
  c.save();c.clip(GameRender.path(front));
  paint(mix(ch.hair,ch.hairDark,.52),'M216 344L274 305L262 385L309 337L293 440L337 350L324 496L285 550L213 525ZM645 286L700 344L756 317L759 555H622Q665 436 645 286Z');
  paint(ch.hairDark,'M505 181Q553 162 578 168L591 186L616 191L588 198L567 234L575 195Q544 181 505 181ZM384 261L343 325L326 470L332 327Z');
  paint(mix(ch.hair,'#808097',.28),'M322 275L367 204L427 176L402 216L435 209L392 247L396 223ZM384 322L475 228L459 281L426 326L431 289ZM493 298L520 266L504 312L492 331ZM603 245L631 286L634 267L652 328L624 299L621 312ZM649 214L679 232L696 257L667 247Z');
  c.restore();
}
function drawTojiCurseOverlay(c,paint,layer){
  if(layer==='back'){
    paint('#4d3746','M279 1031Q257 994 280 958Q268 935 295 903L350 905L377 1000Q362 1039 322 1051Q298 1056 279 1031ZM223 783Q191 749 215 703Q212 675 243 649Q271 606 320 608Q371 576 423 600L550 587Q581 557 631 565L721 632L710 743Q685 782 631 767L333 779Q276 821 223 783Z');
    paint('#705562','M276 997Q289 979 314 981L354 998Q342 1044 304 1040ZM220 735Q223 684 269 659Q295 657 313 679Q272 700 281 754L245 779Q216 774 220 735ZM283 649Q319 611 363 626L403 649L355 696L309 672Z');
    return;
  }
  if(layer==='face'){
    c.save();c.translate(709,639);c.rotate(.08);
    paint('#43313e','M-106-54L-83-98L-45-119L18-121L52-110L88-85L103-45L106-3L96 39L75 66L67 98Q56 113 30 110L12 84L-34 74Q-46 93-70 88L-86 72L-84 51L-104 24Z');
    paint('#735363','M-94-54L-77-93L-43-111L17-114L49-104L81-81L96-43L99-4L89 35L70 59L59 97L35 100L20 75L-37 64L-62 80L-77 70L-76 43L-96 20Z');
    paint('#583e4e','M-95-2L-76-26L-62 24L-42 48L-7 58L42 58L81 39L71 60L53 73Q8 86-36 64L-62 80L-78 71L-77 46L-94 21Z');
    paint('#49313f','M-67-35Q-39-60-14-29L-22-25Q-39-46-67-31ZM19-28Q41-48 73-32L77-25Q42-39 22-22ZM-66-21Q-43-27-17-16L-25-7Q-45 1-66-14ZM20-15Q48-22 74-15L68-5Q48 5 22-7Z');
    paint('#523747','M-22-57L-10-38L-1-33L-7-47ZM16-39L28-52L24-38L16-31ZM-9-13L-16 5L-7 10L3 7L13 10L16 2L8 4L1-2L-8 3Z');
    paint('#3b2935','M-12 17L-3 13L11 15L18 25L12 34L-4 37L-16 28Z');
    paint('#92707d','M-9 26L0 23L10 25L6 30L-4 31Z');
    c.restore();return;
  }
  paint('#4e3746','M246 717Q279 679 325 711Q371 740 388 772Q445 790 478 834Q526 854 559 891Q617 911 660 949Q688 990 646 1019Q604 1041 564 1003L452 926L344 855L264 813Z');
  for(const [x,y,s,a] of [[615,958,1.05,-.54],[544,917,1.25,-.58],[459,860,1.43,-.53],[374,798,1.49,-.63],[297,735,1.43,-.99]]){
    c.save();c.translate(x,y);c.rotate(a);c.scale(s,s);
    paint('#4d3646','M-65-12Q-57-41-29-50Q1-55 29-45Q54-39 67-14L67 13L52 35L25 50L-5 49L-36 40L-56 20Z');
    paint('#765565','M-53-17L-30-43L0-47Q29-46 49-29L57-14L48 16L24 32L-4 37L-32 25L-53 7Z');
    c.restore();
  }
}
// 高专五条悟（怀玉·玉折，严格对照官网设定图）：硬朗直角肩无缝直裁 + 银白碎刺发 + 深靛蓝小圆墨镜 + 立领单金扣偏襟高专制服 + 笔直高专西裤皮鞋
const GOJO_FRINGE_BASE='M247 386Q245 456 274 564Q261 514 270 487L293 541Q306 477 329 452L340 501Q363 455 406 422L414 497Q453 445 489 382L471 502Q531 453 571 365Q610 421 620 502Q640 481 647 449Q675 501 664 575Q702 544 711 433L691 327 546 250 327 292Z';
function drawGojoHyReference(c,ch,pose,armA,armB,legA,legB){
  const fill=(color,path)=>drawYuji68Shape(c,color,path);
  const skin=ch.skin, cloth=ch.cloth, dark=ch.clothDark, trousers=ch.lower;
  const skinShadow=mix(skin,'#bd7967',.18);
  const farArmSkin=mix(skin,'#ae7e6e',.28);
  const body=referenceBody(c,ch,BASE,470,1119,1626,719);
  const attacking=pose.ap!==undefined;
  const leanUpper=()=>{
    if(!attacking && pose.gojoBreath)c.translate(0,-7*pose.gojoBreath);
    if(!attacking) return;
    c.translate(470,1048);
    c.rotate((pose.lean||0)*.55);
    c.translate(-470,-1048);
  };
  const clothLight=mix(cloth,'#737e9e',.12);
  const clothFold=shade(cloth,-.26);
  const face='M253 424Q265 340 351 310Q467 269 582 315Q673 350 684 450Q694 555 647 627Q578 715 470 719Q363 719 293 643Q235 570 253 424Z';

  function arm(side,angle){
    // 严格对齐标杆 drawGojoReference（x=310/630, y=755, 宽 100），肩袖无缝严丝合缝！
    const x=side<0?310:630;
    c.save();c.translate(x,755);c.rotate(-angle);c.scale(side,1);body.arm();
    const sleeve=side<0?shade(cloth,-.035):cloth;
    if(!ch.noShoulderPatch && Math.abs(angle)>.08){
      c.fillStyle=sleeve;c.beginPath();c.arc(12,12,Math.min(45,Math.abs(angle)*64),0,Math.PI*2);c.fill();
    }
    fill(sleeve,'M-6 0H96V369H-6Z');
    fill(dark,'M-6 13L55 92 10 210 64 179 0 368 -6 360Z');
    fill(side<0?mix(farArmSkin,skin,.65):skin,'M-2 369H95V410H-2Z');
    c.restore();
  }
  function legs(){
    const fold=shade(trousers,-.29);
    fill(fold,'M319 1093H621V1191L482 1201H458L319 1191Z');
    for(const [side,angle] of [[-1,attacking?0:legB],[1,attacking?0:legA]]){
      const lift=attacking?0:(side<0?pose.gojoLiftB:pose.gojoLiftA);
      const pivot=470+side*72;
      c.save();body.leg(side,pivot);c.translate(pivot,1119-(lift||0));c.rotate(-angle);c.translate(-pivot,-1119);
      c.save();
      c.translate(side<0?381:559,0);
      fill('#161820','M-48 1518H48V1560H-48Z');
      const legHi=mix(trousers,'#79739e',.27);
      if(side>0)c.scale(-1,1);
      fill(trousers,'M-67 1102H103L78 1440 59 1481 54 1529H-55L-59 1481 -99 1386Z');
      fill(fold,'M-67 1102H103L99 1159 17 1162 -13 1258 -9 1159 -63 1153ZM-50 1482L12 1441 69 1473 58 1484Z');
      if(side<0){fill(legHi,'M-99 1386L-19 1295 -65 1462Z');fill(fold,'M86 1264L57 1372 77 1436Z')}
      else{fill(legHi,'M-99 1386L-49 1349 -17 1233 -90 1328Z');fill(fold,'M82 1394L10 1310 64 1468Z')}
      fill(ch.cuff||dark,'M-57 1483H58L54 1529H-55Z');
      c.restore();
      // 利落低帮黑皮鞋（中心对齐 381/559，支持 shoeScale 缩放）
      if(ch.shoe!=='none'){
        const ss=rigOf(ch).shoeScale||1;
        c.translate(side<0?0:178,0);
        if(ss!==1){c.translate(381,1624);c.scale(ss,ss);c.translate(-381,-1624);}
        fill(side<0?shade(ch.shoeColor,-.08):ch.shoeColor,'M310 1607V1584Q310 1564 334 1556H428Q452 1564 452 1584V1607Z');
        fill(shade(ch.shoeColor,-.36),'M310 1607V1584Q310 1564 334 1556H358Q332 1572 334 1607ZM398 1607L452 1584V1607Z');
        fill(mix(ch.shoeColor,'#9aa2bb',side<0?.14:.24),'M342 1574L368 1562H420L432 1569L374 1570Z');
        fill(ch.soleColor,'M308 1605H454V1624H308Z');
        fill(mix(ch.soleColor,'#7b8196',.20),'M318 1607H444V1611H318Z');
      }
      c.restore();
    }
  }
  function hair(back,shadowOnly){
    c.save();
    if(shadowOnly) c.clip(YUJI68_LINES.get(face));
    const gx=ch.gojoHairX||0, gy=ch.gojoHairY||0;
    const gw=(ch.gojoHairWidth==null?102:ch.gojoHairWidth)/100;
    const gh=(ch.gojoHairHeight==null?103:ch.gojoHairHeight)/100;
    c.translate(470+gx/.049,485+gy/.049);
    c.scale(gw,gh);
    c.translate(-470,-485);
    const silver=ch.hair, lavender=ch.hairDark;
    const shadow=mix(lavender,'#766887',.29);
    const soft=mix(lavender,silver,.47);
    if(back){
      fill(shadow,'M273 637Q254 608 248 575L222 610 216 535Q196 548 173 562L198 501Q168 511 133 503Q165 483 189 436L124 477Q135 444 154 418Q122 403 93 377Q117 387 144 387L191 340 118 338Q154 312 192 297Q157 277 133 234Q163 251 190 245L260 216 309 185Q308 149 352 90L345 143Q350 167 366 183L389 214 314 329 277 428 269 519Z');
      fill(lavender,'M118 338Q162 309 192 297Q154 273 134 234Q162 251 192 245Q231 223 261 216L309 213Q272 251 247 274L221 281 271 282 228 359Q180 334 118 338ZM93 377Q119 385 144 387L190 341 248 325 229 384Q205 419 154 419Q120 404 93 377ZM133 503Q165 483 189 436L237 417 233 483Q193 515 133 503Z');
      fill(mix(lavender,silver,.13),'M352 90Q340 143 366 183Q333 172 309 176Q312 142 352 90ZM391 112L461 47Q438 96 433 135Q469 111 513 105Q451 151 417 190L414 118 388 172 389 200Q376 189 366 183Z');
      fill(shadow,'M658 628Q673 573 670 510L689 429 731 428 750 474 799 501Q751 507 722 492Q729 524 759 556L712 536 710 610 684 575Q674 611 653 637Z');
      fill(mix(lavender,silver,.18),'M690 339L836 301Q806 335 765 353L748 357Q790 389 847 402Q815 427 776 432L727 414Q754 469 801 501Q746 500 711 453L697 412Z');
    }else{
      const fringe=(ch.gojoHairFringe==null?104:ch.gojoHairFringe)/100;
      if(fringe!==1){c.translate(0,320);c.scale(1,fringe);c.translate(0,-320);}
      const front='M212 409Q231 330 271 281H221Q271 238 337 214Q248 191 220 145Q260 176 302 175Q351 169 389 201V172L414 119 415 193Q450 139 498 114Q556 90 581 49Q576 111 532 170Q574 140 613 141Q668 142 701 108Q685 169 629 209Q653 199 682 209Q736 243 792 216Q773 257 701 281Q730 277 769 298Q795 314 837 300Q802 335 752 330L699 319Q721 372 766 392Q813 412 848 402Q803 434 752 417Q762 465 801 502Q753 487 711 433Q714 521 664 576Q690 505 649 383Q644 451 627 493Q618 397 576 310Q553 418 473 498Q511 417 518 316Q469 411 420 474Q411 407 440 328Q376 413 340 487Q332 427 352 365Q306 418 283 485Q275 415 297 336Z';
      if(shadowOnly){
        c.translate(3,10);
        fill('rgba(156,100,86,.24)',front);
        c.restore();
        return;
      }
      fill(soft,GOJO_FRINGE_BASE);
      fill(silver,front);
      c.save();c.clip(YUJI68_LINES.get(front));
      c.fillStyle=mix(silver,lavender,.13);c.fillRect(90,40,380,570);
      c.restore();
      fill(mix(lavender,silver,.15),'M277 321Q316 261 383 235Q322 279 277 321ZM385 316L420 247 486 206Q426 262 385 316Z');
      fill(mix(lavender,silver,.42),'M520 199L562 175 614 173Q566 184 520 199ZM554 219L609 246 651 308Z');
    }
    c.restore();
  }

  c.save();c.rotate(attacking?0:(pose.lean||0));c.scale(.049,.049);c.translate(-470,-1626);
  // 1) 后臂 + 后发
  c.save();body.upper();leanUpper();
  arm(-1,armB);
  c.save();body.head();hair(true,false);c.restore();
  c.restore();
  // 2) 宽松束脚裤与黑皮鞋
  legs();
  // 3) 官网怀玉五条悟：硬朗直角肩挺括立领单金扣外套（严格匹配 310..630 躯干宽，肩袖无缝衔接）
  c.save();body.upper();leanUpper();
  fill(mix(skin,'#9e6556',.23),'M409 671H531V771H409Z');
  const wi=Math.round(body.waistInset*.65);
  const wHem=Math.round(wi*.32);
  const jacket=`M310 755L390 744 470 766 550 744 630 755V875L${620-wi} 1010 ${639-wHem} 1170Q470 1192 ${301+wHem} 1170L${320+wi} 1010 310 875Z`;
  fill(cloth,jacket);
  c.save();c.clip(YUJI68_LINES.get(jacket));
  fill(clothLight,'M310 753L390 743 609 798 607 814 399 762 310 780Z');
  fill(clothFold,'M392 747L607 793Q618 795 614 811L600 899 642 856V1180L554 1188 566 1035 604 806Z');
  fill(dark,'M383 756L615 794 609 821 565 1060 564 1183H554L561 1054 605 803ZM584 817L414 865 574 848ZM306 862L371 948 374 969 499 929 316 1050ZM343 1050L450 1036 568 962 559 1058 480 1087Z');
  fill(mix(cloth,'#777398',.29),'M416 1145L559 1057 562 1086Z');
  c.restore();
  fill(ch.collar||dark,'M385 715L462 726V765L385 748ZM478 726L555 715V748L478 765Z');
  // 右胸单颗金色漩涡扣
  const bx=570, by=829;
  c.fillStyle=shade(ch.pin,-.34);c.beginPath();c.arc(bx,by,20,0,Math.PI*2);c.fill();
  c.fillStyle=ch.pin;c.beginPath();c.arc(bx-1,by-2,17,0,Math.PI*2);c.fill();
  c.fillStyle=shade(ch.pin,.42);c.beginPath();c.arc(bx-4,by-6,4,0,Math.PI*2);c.fill();
  c.restore();
  // 4) 头部 + 官网怀玉靛蓝小圆墨镜 + 银白碎刘海
  c.save();body.upper();leanUpper();body.head();
  drawGojoEars(c,fill,skin,skinShadow,true);
  fill(skin,face);
  c.save();c.clip(YUJI68_LINES.get(face));c.fillStyle=mix(skinShadow,skin,.72);c.fillRect(220,275,470,453);c.restore();
  hair(false,true);
  if(ch.glasses!==false){
    c.save();
    c.translate(470,542);c.scale(1.12,1.12);c.translate(-470,-542);
    c.strokeStyle='#302e43';c.lineWidth=9;c.lineCap='round';
    c.beginPath();c.moveTo(439,541);c.quadraticCurveTo(470,525,501,541);c.stroke();
    for(const cx of [387,553]){
      c.save();
      c.translate(cx,542);c.beginPath();c.arc(0,0,55,0,Math.PI*2);c.fillStyle='#27263b';c.fill();c.clip();
      fill('#595871','M-64 38L38 -64 62 -44 -43 61Z');
      c.restore();
    }
    c.restore();
  }
  hair(false,false);
  c.restore();
  // 5) 前臂
  c.save();body.upper();leanUpper();
  arm(1,armA);
  c.restore();
  c.restore();
}
// 虎杖悠仁（严格对照官网 chara_detail1.png 全身人设图）：硬朗直肩无缝直裁 + 自然错落短刺樱花粉发配清晰黑剃短底发 + 双扣厚大红围领兜帽 + 斜襟单金扣深蓝外套 + 窄红袖边 + 宽松九分阔腿裤 + 黑长袜 + 暗红黑带深黑底高帮运动靴
// 参考图直接使用 1254px 原图坐标描线，各部件仍挂在原有动作骨架上。
function drawYujiReference(c,ch,pose,armA,armB,legA,legB){
  const fill=(color,path)=>drawYuji68Shape(c,color,path);
  const skin=ch.skin, cloth=ch.cloth, dark=ch.clothDark, trousers=ch.lower;
  const hood=ch.collar||'#a53a3d', hoodDark=shade(hood,-.28);
  const cuffCol=ch.cuff||hood;
  const skinShadow=mix(skin,'#bd7967',.19);
  const clothLight=mix(cloth,'#6f7897',.26);
  const unit=.062, cx=625.5, hip=831, foot=1185;
  const ref={leg:14.7,torso:19.3,chest:19,headR:10.3,neck:.4,hip:17,hipSpread:2.46,legW:BASE.legW,armW:6.2,armL:13.8,waist:19};
  const body=referenceBody(c,ch,ref,cx,hip,foot,518,unit);
  const attacking=pose.ap!==undefined;
  const leanUpper=()=>{
    if(!attacking) return;
    c.translate(cx,780);
    c.rotate((pose.lean||0)*.55);
    c.translate(-cx,-780);
  };
  const face='M488 342Q502 305 546 273Q585 244 625 246Q688 244 746 304Q761 331 760 395Q759 451 717 486Q678 517 625 518Q575 518 535 488Q490 454 488 402Z';

  function arm(side,angle){
    const x=side<0?483:768;
    c.save();c.translate(x,580);c.rotate(-angle);c.scale(side,1);body.arm();
    fill(side<0?shade(cloth,-.04):cloth,'M-24 0H51Q54 0 54 3V214H-24Z');
    fill(dark,'M-24 0H0V195H-24Z');
    fill(cuffCol,'M-24 194H54V214H-24Z');
    fill(side<0?skinShadow:skin,'M-24 214H54V254Q54 259 50 259H-20Q-24 259 -24 254Z');
    fill(mix(skinShadow,'#b87964',.12),'M-24 214H-9V259H-20Q-24 259 -24 254Z');
    c.restore();
  }
  function legs(){
    c.save();body.leg(0,cx);
    fill(trousers,'M501 815H752L759 857L632 873H616L493 857Z');
    c.restore();
    const fold=shade(trousers,-.26);
    const shoe=ch.shoeColor||'#9e2c32';
    const sole=ch.soleColor||'#25262e';
    for(const [side,angle] of [[-1,attacking?0:legB],[1,attacking?0:legA]]){
      const lift=attacking?0:(side<0?pose.gojoLiftB:pose.gojoLiftA);
      const pivot=side<0?553:698;
      c.save();body.leg(side,pivot);c.translate(pivot,hip-(lift||0)*.79);c.rotate(-angle);c.translate(-pivot,-hip);
      if(side<0){
        fill('#252429','M518 1057H590V1112H518Z');
        fill(trousers,'M498 825H626L618 1068H500L464 1053Z');
        fill(fold,'M498 825H540L519 987L558 961L508 1068H500L464 1053ZM626 831L618 1068H587Z');
      }else{
        fill('#252429','M660 1057H731V1112H660Z');
        fill(trousers,'M625 825H752L784 1053L747 1068H632L625 954Z');
        fill(fold,'M625 831Q634 946 662 1048L752 985L715 1068H632L625 954Z');
        fill(mix(trousers,'#6f7897',.23),'M707 825H752L768 940L717 916Z');
      }
      if(ch.shoe!=='none'){
        const ss=(rigOf(ch).shoeScale||1)/1.07;
        c.translate(side<0?550:702,foot);c.scale(side<0?ss:-ss,ss);
        fill(shoe,'M-39 -87H51V-47Q61 -34 61 -20V-7H-63V-31Q-63 -38 -56 -42L-42 -53Z');
        fill(shade(shoe,-.24),'M19 -87H51V-47Q61 -34 61 -20H18L20 -42Z');
        fill('#232027','M-32 -70H8V-60H-32ZM-50 -48L-32 -57Q-20 -58 7 -47L4 -39Q-30 -53 -50 -44Z');
        fill(sole,'M-63 -20H61V-9Q61 0 54 0H-56Q-63 0 -63 -8Z');
      }
      c.restore();
    }
  }
  function hair(){
    c.save();
    const gx=ch.gojoHairX||0, gy=ch.gojoHairY==null?0:ch.gojoHairY-.9;
    const gw=(ch.gojoHairWidth==null?101:ch.gojoHairWidth)/101;
    const gh=(ch.gojoHairHeight==null?110:ch.gojoHairHeight)/110;
    c.translate(cx+gx/unit,332+gy/unit);c.scale(gw,gh);c.translate(-cx,-332);
    const pink=ch.hair, pinkDark=ch.hairDark;
    fill('#3f3434','M446 354L489 322V414L467 394ZM805 354L759 322V414L784 390Z');
    const crown='M434 374Q442 357 441 349Q423 352 405 342Q429 332 438 312Q415 307 399 281Q425 282 443 268Q424 259 413 243L446 242Q430 229 421 213Q449 212 466 215L441 183Q467 189 482 185Q472 168 467 154Q491 169 520 167Q522 137 531 119Q550 144 574 153Q570 125 577 105Q595 128 615 139Q623 118 640 98Q642 128 659 143Q686 123 714 113Q703 136 700 154Q733 154 759 138Q756 166 742 180Q774 184 798 168Q793 195 775 208L822 211Q812 226 800 234Q817 254 842 260Q827 275 806 280Q824 292 841 297Q826 315 805 320Q813 334 824 347L796 346L810 371L785 350L775 369L762 337Q754 352 744 362Q746 336 733 316Q725 340 715 352Q716 322 699 302Q695 320 686 333Q682 307 667 286Q661 312 653 327Q652 302 641 282Q626 302 621 332Q610 310 612 290Q588 307 577 332Q573 310 578 286Q560 307 556 339Q546 325 545 304Q524 325 522 354Q513 342 509 324Q498 340 495 367L479 342L480 367L466 348Q456 365 434 374Z';
    fill(mix(pink,pinkDark,.30),crown);
    c.save();c.clip(YUJI68_LINES.get(crown));
    fill(pink,'M391 90H849V294Q816 330 775 305L777 330Q752 316 734 286L745 331Q721 313 702 279L690 315Q682 273 664 249Q667 276 655 303L641 246Q626 274 620 306Q608 292 615 265Q588 284 573 308Q572 279 591 254Q557 275 546 307Q539 286 544 275Q520 304 517 330L511 290Q495 310 476 352L481 310Q460 333 429 348Q455 326 461 294Q431 310 395 280Z');
    fill(pinkDark,'M471 164Q491 183 509 193Q488 195 477 190ZM436 224Q462 236 482 241Q455 250 436 237ZM500 221Q540 226 585 211Q549 237 509 273L534 235Q515 233 500 221ZM542 165Q563 182 595 188Q562 205 530 209L560 191ZM509 271Q499 299 476 321L473 298ZM622 226Q594 250 576 304L555 321Q567 269 589 249ZM660 180Q692 182 707 192L719 226Q695 198 660 180ZM686 228Q709 238 719 250L723 289Q709 257 686 228ZM740 228Q765 241 792 246Q778 252 760 254Z');
    c.restore();
    c.restore();
  }

  c.save();c.rotate(attacking?0:(pose.lean||0));c.scale(unit,unit);c.translate(-cx,-foot);
  // 1) 后臂
  c.save();body.upper();leanUpper();
  arm(-1,armB);
  c.restore();
  // 2) 宽松九分阔腿校裤 + 黑高筒袜 + 暗红黑带高帮运动靴
  legs();
  // 3) 官网虎杖悠仁躯干：硬朗直肩深藏蓝偏襟外套（310..630 无缝贴袖）+ 单金扣 + 双扣厚大红围领兜帽
  c.save();body.upper();leanUpper();
  const wi=Math.round(body.waistInset*.49);
  const jacket=`M481 579L526 563H726L770 579V694L${761-wi} 773L756 831H495L${490+wi} 773L481 694Z`;
  fill(cloth,jacket);
  c.save();c.clip(YUJI68_LINES.get(jacket));
  fill(dark,'M470 575L482 579L519 661V693L638 746L519 727L504 816H715L704 756L721 733L723 621L741 606L732 668L769 578H790V853H474Z');
  fill(clothLight,'M524 661L731 602L721 640Z');
  c.restore();
  fill(hood,'M471 563L486 535L498 528L489 512L499 490L529 481H721L749 490L759 513L751 528L766 537L781 562L771 574L726 579L660 599H584L524 578L482 574Z');
  fill(hoodDark,'M520 497L547 486H702L731 496L734 505L676 524H576L518 507ZM508 530Q555 554 588 552L596 582Q547 577 508 530ZM688 543L753 516L755 534ZM629 559L718 555Q678 573 625 584Z');
  fill(skinShadow,'M585 502H666V525H585Z');
  fill(hood,'M592 526Q618 523 643 527L640 558L625 586L638 599H594L586 593V537Z');
  for(const [bx,by] of [[717,614],[617,545],[616,576]]){
    c.fillStyle=shade(ch.pin,-.30);c.beginPath();c.arc(bx,by,12,0,Math.PI*2);c.fill();
    c.fillStyle=ch.pin;c.beginPath();c.arc(bx,by-1,9.5,0,Math.PI*2);c.fill();
  }
  c.restore();
  // 4) 小耳朵先画在双色圆脸后方，只露出窄边，不画耳廓线。
  c.save();body.upper();leanUpper();body.head();
  fill(skinShadow,'M486 390Q464 391 462 413Q461 437 484 441L501 439Z');
  fill(skinShadow,'M760 391Q781 393 785 414Q788 439 764 442L750 439Z');
  fill(skin,face);
  c.save();c.clip(YUJI68_LINES.get(face));c.fillStyle=skinShadow;c.fillRect(480,245,145.5,278);c.restore();
  hair();
  c.restore();
  // 5) 前臂
  c.save();body.upper();leanUpper();
  arm(1,armA);
  c.restore();
  c.restore();
}
// 伏黑甚尔（严格对照 img12/img13 设定图）：顺直偏分黑短碎发+右嘴角短斜疤 + 紧身黑短袖立体倒三角胸腹肌 + 浅灰白宽大灯笼裤配深藏青宽平结双垂带 + 裸脚踝与黑中式布便鞋白底边 + 多节盘绕丑宝咒灵与天逆鉾
function drawTojiReference(c,ch,pose,armA,armB,legA,legB){
  const fill=(color,path)=>drawYuji68Shape(c,color,path);
  const skin=ch.skin||'#f0d4bb';
  const skinShadow=mix(skin,'#b57e68',.24);
  const skinDeep=mix(skin,'#8d5b49',.38);
  const skinHi=mix(skin,'#fff4e6',.30);
  const farSkin=mix(skin,'#a87b69',.27);
  const shirt=ch.cloth||'#23252a';
  const shirtDark=ch.clothDark||'#14161a';
  const shirtDeep=shade(shirtDark,-.32);
  const shirtLight=mix(shirt,'#676d7c',.20);
  const shirtMid=mix(shirt,'#4e5360',.11);
  const trousers=ch.lower||'#d0d1d5';
  const trMid=ch.lowerLight||mix(trousers,'#9a9da8',.46);
  const trDark=mix(trousers,'#787c8a',.62);
  const trDeep=shade(trDark,-.26);
  const trHi=mix(trousers,'#ffffff',.34);
  const sash=ch.sash||'#2e384e';
  const sashDark=shade(sash,-.30);
  const sashLight=mix(sash,'#7686a8',.22);
  const shoe=ch.shoeColor||'#2f3035';
  const sole=ch.soleColor||'#e3e5e8';
  const scar=ch.marks||'#8b5a4d';
  const armStyle=ch.armStyle||'short';

  const tojiBase={headR:10.0,neck:0.5,torso:19.0,leg:15.2,chest:21.6,waist:16.2,hip:18.6,armL:14.0,armW:6.6,legW:10.0,hipSpread:2.46};
  const body=referenceBody(c,ch,tojiBase,470,1119,1626,719);
  const p=rigOf(ch);
  const attacking=pose.ap!==undefined;
  const leanUpper=()=>{
    if(!attacking) return;
    c.translate(470,1048);
    c.rotate((pose.lean||0)*.55);
    c.translate(-470,-1048);
  };
  // 刚毅男性下颌线轮廓
  const face='M262 428Q270 338 354 308Q470 268 586 312Q670 344 678 446Q684 548 640 622Q578 708 470 720Q362 708 300 624Q252 552 262 428Z';

  function drawInvertedSpear(tilt){
    c.save();
    c.rotate(tilt);
    c.scale(1.18,1.12);
    // 1) 暗金圆尾环（pommel ring，参照 img12 握柄尾端铜绿金圆环）
    c.strokeStyle='#8e8c54';
    c.lineWidth=10;
    c.beginPath();c.arc(0,-106,22,0,Math.PI*2);c.stroke();
    c.strokeStyle='#beb978';
    c.lineWidth=4;
    c.beginPath();c.arc(-3,-108,22,-.8,1.5);c.stroke();
    fill('#6e6c3f','M-13 -88H13V-72H-13Z');
    // 2) 红褐缠绳长刀柄（y=-72..44）
    fill('#593832','M-14 -72H14V44H-14Z');
    fill('#3a221e','M-14 -72H-4V44H-14Z');
    fill('#7a4f46','M5 -72H14V44H5Z');
    fill('#2b1815','M-14 -56H14V-50H-14ZM-14 -38H14V-32H-14ZM-14 -20H14V-14H-14ZM-14 -2H14V4H-14ZM-14 16H14V22H-14ZM-14 32H14V38H-14Z');
    // 3) 暗金箍口与深灰绿双翼护手（参照 img12 特色山形宽护手）
    fill('#8e8952','M-16 38H16V50H-16Z');
    fill('#494e46','M-52 48L-18 44H18L52 48L44 65L18 61H-18L-44 65Z');
    fill('#6b7267','M-48 49L-18 46H18L48 49L42 54H-42Z');
    fill('#2b2f29','M-44 60L-18 57H18L44 60L44 65L18 61H-18L-44 65Z');
    // 4) 天逆鉾标志性不对称双叉十手异形银钢刃（主长刃 + 侧副短叉 + 根部方缺口与双血槽刻纹）
    const bladeMain='M-23 61H22V103L40 120V197L23 218L17 142Q15 132 4 132V255L-3 275V318L-21 349L-32 321V113L-23 93Z';
    fill('#667272',bladeMain);
    fill('#b4bfbd','M-19 64H18V106L36 122V195L26 209L21 141Q18 126 0 128V254L-7 274V316L-20 340L-28 320V114L-19 94Z');
    fill('#e3e9e5','M-28 114L-21 110V315L-20 340L-28 320ZM29 116L36 122V195L26 209L30 191Z');
    fill('#82908e','M-11 66H4V121L-7 131V257L-13 277Z');
    // 刃根铭文刻槽细节（参照 img12 刃身中部几何刻纹）
    fill('#596160','M-10 92H12V98H-10ZM-10 104H12V110H-10ZM-2 84H3V118H-2Z');
    c.restore();
  }

  function arm(side,angle){
    const x=side<0?298:642;
    c.save();c.translate(x,754);c.rotate(-angle);c.scale(side,1);body.arm();
    const aSkin=side<0?farSkin:skin;
    const aShade=mix(aSkin,'#a66f5b',side<0?.36:.28);
    const aHi=mix(aSkin,'#fff3e4',side<0?.14:.28);
    const sl=side<0?shade(shirt,-.10):shirt;
    const slHi=side<0?mix(shirt,'#565c6b',.08):shirtLight;

    // 强壮饱满的肌肉裸臂（三角肌→肱二头肌鼓起→前臂外侧肱桡肌→结实手腕与握拳/张掌）
    const bareArm='M2 8L78 4Q110 34 108 98Q112 162 100 214Q112 268 98 334L92 362L98 398L82 414H14L2 396L8 358Q-4 282 4 214Q-4 144 2 8Z';
    fill(aSkin,bareArm);
    c.save();
    c.clip(YUJI68_LINES.get(bareArm));
    // 内侧背光肌肉体积暗面 + 肱二头肌下缘折线 + 前臂肌群分界线
    fill(aShade,'M-6 0H30V420H-6ZM24 196Q58 214 96 198L90 212Q54 226 24 210ZM26 246L44 338L34 342L18 250ZM4 354H96V368H4Z');
    // 外侧三角肌与前臂受光亮面
    fill(aHi,'M76 24Q104 66 100 184L82 180Q86 78 68 30ZM76 226Q102 264 90 346L74 344Q84 268 66 232Z');
    // 手部指节暗影
    fill(aShade,'M14 388H86V400H14ZM28 372H78V380H28Z');
    c.restore();

    // 袖型切换：默认紧身黑短袖（紧紧箍住发达三角肌与上臂中段）
    if(armStyle==='short'){
      const shortSl='M-2 -4L82 -6Q114 26 112 96L107 166Q54 176 -3 164L-5 84Z';
      fill(sl,shortSl);
      fill(shirtDark,'M-5 -4H28V166H-5ZM-3 150Q54 162 108 150L107 166Q54 176 -3 164Z');
      fill(slHi,'M74 10Q106 46 104 146L86 146Q88 54 64 16Z');
      fill(shirtDeep,'M18 118L84 108L78 120L18 128Z');
    }else if(armStyle==='sleeve'){
      const longSl='M-2 -4L82 -6Q114 26 112 98L104 352H0L-5 94Z';
      fill(sl,longSl);
      fill(shirtDark,'M-5 -4H28V352H-5ZM0 336H104V352H0Z');
      fill(slHi,'M76 12H106L98 334H80Z');
    }

    // 右手武器（blade 为甚尔专属高精度天逆鉾；其他武器走通用 WCFG）
    if(side>0 && ch.weapon && ch.weapon!=='none'){
      const cfg=WCFG[ch.weapon];
      if(cfg && !(ch.backScabbard && ch.weapon==='katana' && !(pose.ap>0))){
        let tilt=0;
        const k1=Math.min(1,(pose.ap||0)/0.34);
        tilt=lerp(cfg.tiltRest,cfg.tiltWind,k1);
        tilt=lerp(tilt,cfg.tiltHit,pose.strike||0);
        if(ch.weapon==='blade'){
          c.save();
          c.translate(52,390);
          c.scale(-1,1);
          const load=Math.min(1,(pose.ap||0)/.28);
          const spearTilt=lerp(-2.08, -angle+Math.PI/2+(pose.lean||0)*.55,load);
          drawInvertedSpear(lerp(spearTilt,cfg.tiltHit,pose.strike||0));
          c.restore();
          fill(aSkin,'M27 374Q47 367 69 375L72 389Q64 399 48 398L29 393Z');
          fill(aShade,'M30 389L49 390L66 385L64 391L48 396Z');
        }else{
          c.save();
          c.translate(52,386);
          c.scale(-1/.049,1/.049);
          drawWeapon(c,ch,0,-T.armL,0,tilt);
          c.restore();
        }
      }
    }
    c.restore();
  }

  function legs(){
    // 髋部宽大裤裆衔接底块（迈步或大跨步时绝不露白缝）
    fill(trousers,'M314 1054H626L642 1178L502 1202L470 1168L438 1202L298 1178Z');
    fill(trMid,'M314 1054H470V1168L438 1202L298 1178Z');
    fill(trDark,'M444 1126L470 1172L496 1126L470 1192Z');

    for(const [side,angle] of [[-1,attacking?0:legB],[1,attacking?0:legA]]){
      const lift=attacking?0:(side<0?pose.gojoLiftB:pose.gojoLiftA);
      c.save();
      body.leg(side,470+side*74);
      c.translate(470+side*74,1119-(lift||0));
      c.rotate(-angle);
      c.translate(-470-side*74,-1119);

      const cxL=side<0?382:558;
      const ankSkin=side<0?farSkin:skin;
      const ankShade=mix(ankSkin,'#a66f5b',.30);

      // 1) 裤脚下方露出的结实裸脚踝与脚背（参照 img13 y=1458..1568）
      fill(ankSkin,`M${cxL-35} 1446H${cxL+35}L${cxL+38} 1572H${cxL-38}Z`);
      fill(ankShade,`M${cxL-35} 1446H${cxL+35}V1478H${cxL-35}ZM${cxL-35} 1446H${cxL-12}L${cxL-14} 1572H${cxL-38}Z`);
      // 内外踝骨与跟腱微高光
      fill(mix(ankSkin,'#fff3e4',.26),`M${cxL+8} 1476H${cxL+28}L${cxL+30} 1554H${cxL+10}Z`);

      // 2) 黑色中式功夫布便鞋（浅口弧形露脚背 + 薄白鞋底边，参照 img13）
      if(ch.shoe!=='none'){
        c.save();
        const ss=p.shoeScale||1;
        if(ss!==1){c.translate(cxL,1624);c.scale(ss,ss);c.translate(-cxL,-1624);}
        const sCol=side<0?shade(shoe,-.10):shoe;
        const sDark=shade(sCol,-.34);
        const sHi=mix(sCol,'#8d92a3',side<0?.14:.24);
        const outDir=side<0?-1:1;
        // 浅口布鞋包帮 + V/U 形浅口露出一小块脚背肌肤
        if(side<0){
          fill(sCol,'M302 1612V1584Q304 1558 340 1546L348 1564Q380 1576 414 1562L420 1546Q438 1558 438 1588V1612Z');
          fill(sDark,'M302 1612V1584Q304 1558 340 1546L348 1564Q330 1576 328 1612ZM394 1612L438 1592V1612Z');
          fill(sHi,'M324 1584Q356 1568 408 1572Q376 1578 336 1590Z');
          fill(side<0?shade(sole,-.08):sole,'M300 1610H440V1621Q440 1626 432 1626H308Q300 1626 300 1621Z');
          fill('#141519','M302 1622H438V1626H302Z');
        }else{
          fill(sCol,'M502 1612V1588Q502 1558 520 1546L526 1562Q560 1576 592 1564L600 1546Q636 1558 638 1584V1612Z');
          fill(sDark,'M502 1612V1588Q502 1558 520 1546L526 1562Q518 1578 522 1612ZM598 1612L638 1594V1612Z');
          fill(sHi,'M532 1572Q584 1568 618 1584Q582 1578 544 1588Z');
          fill(sole,'M500 1610H640V1621Q640 1626 632 1626H508Q500 1626 500 1621Z');
          fill('#141519','M502 1622H638V1626H502Z');
        }
        void outDir;
        c.restore();
      }

      // 3) 极具体积感的浅灰白蓬松灯笼宽裤（大腿外扩→膝下宽折垂坠→小腿肚下方骤然束口，硬朗几何折面）
      const pBase=side<0?shade(trousers,-.04):trousers;
      const pMid=side<0?shade(trMid,-.05):trMid;
      const pDark=side<0?shade(trDark,-.05):trDark;
      const pDeep=side<0?shade(trDeep,-.05):trDeep;
      if(side<0){
        const leftPant='M309 1090L482 1098Q478 1194 463 1260L477 1355L463 1419Q445 1464 420 1480L346 1479L330 1468Q269 1451 236 1401L241 1365Q246 1282 266 1218L284 1148Z';
        fill(pBase,leftPant);
        c.save();
        c.clip(YUJI68_LINES.get(leftPant));
        // 大腿至小腿外鼓亮面
        fill(trHi,'M299 1145Q327 1166 351 1177L285 1309Q279 1247 299 1145Z');
        // 裆部内侧与膝下大三角折面阴影（参照 img13 标志性硬折面）
        fill(pMid,'M422 1102H472L468 1344L438 1388L416 1256ZM286 1168L318 1178L292 1296L258 1308Z');
        fill(pDark,'M303 1138Q348 1160 388 1227L426 1300Q393 1268 368 1232ZM261 1360Q288 1398 352 1421L398 1401L372 1430Q312 1444 261 1360ZM458 1413Q423 1457 371 1461L329 1456L348 1480H420Z');
        // 裤脚束口褶皱环带
        fill(pDeep,'M306 1094H472V1108Q388 1124 306 1107ZM338 1467Q379 1480 424 1463L418 1480H346Z');
        c.restore();
      }else{
        const rightPant='M461 1098L631 1090L655 1150Q686 1249 693 1321L707 1387Q691 1431 622 1464L599 1478L521 1480Q494 1465 475 1427L454 1369Q471 1316 461 1283L445 1226Z';
        fill(pBase,rightPant);
        c.save();
        c.clip(YUJI68_LINES.get(rightPant));
        // 右腿正面大受光面
        fill(trHi,'M549 1182Q590 1183 623 1151Q654 1226 654 1284Q611 1274 549 1182Z');
        // 右腿内侧折面与小腿肚下方蓬松收束暗面
        fill(pMid,'M468 1102H516L528 1268L494 1376L472 1344ZM604 1172L648 1168L676 1302L638 1288Z');
        fill(pDark,'M501 1248Q566 1314 650 1315Q586 1329 544 1297ZM481 1364Q532 1405 572 1408Q635 1403 693 1367Q666 1425 600 1460L521 1478Z');
        fill(pDeep,'M468 1094H634V1108Q552 1124 468 1109ZM516 1464Q552 1476 610 1460L599 1479H521Z');
        c.restore();
      }
      c.restore();
    }
  }

  // 甚尔专属高精细紫色多节丑宝咒灵（Inventory Curse：右后腰探出 → 斜跨胸前盘上左肩 → 左肩上方探出丑萌圆嘴多孔头部）
  function drawTojiWormBack(){
    // 1) 右侧腰肋后方绕出的尾段体节（参照 img12 左下肋侧露出的紫色盘绕尾节）
    const backSegs=[
      [316,964,46,38,-.32,'#5d3e58','#7c5576'],
      [334,1012,42,34,.18,'#553850','#734e6d'],
      [626,742,50,42,.36,'#52364d','#714c6b'],
      [584,716,52,40,.14,'#4a3046','#684562']
    ];
    for(const [cxW,cyW,rx,ry,ang,darkC,midC] of backSegs){
      c.save();c.translate(cxW,cyW);c.rotate(ang);
      c.fillStyle='#362134';c.beginPath();c.ellipse(0,0,rx+4,ry+4,0,0,Math.PI*2);c.fill();
      c.fillStyle=darkC;c.beginPath();c.ellipse(0,0,rx,ry,0,0,Math.PI*2);c.fill();
      c.fillStyle=midC;c.beginPath();c.ellipse(-rx*.14,-ry*.16,rx*.72,ry*.68,0,0,Math.PI*2);c.fill();
      c.restore();
    }
  }
  function drawTojiWormFront(){
    // 2) 从左肩下方紧贴胸大肌斜跨至右肋腰侧的饱满多节虫躯（参照 img12 的 6 节圆润紫色肉节与体节褶皱深沟）
    const frontSegs=[
      [622,972,44,40,.36,'#583b54','#795371','#886283'],
      [576,935,60,50,-.36,'#5e4059','#845c7e','#946d8e'],
      [516,880,64,54,-.49,'#61425c','#886082','#987193'],
      [454,823,66,58,-.54,'#63445e','#8b6385','#9c7596'],
      [399,764,61,58,-.38,'#60415b','#875f81','#977092'],
      [356,714,56,52,-.21,'#50364b','#6f4a68','#805977']
    ];
    for(const [cxW,cyW,rx,ry,ang,baseC,midC,hiC] of frontSegs){
      // 投在黑短袖上的贴身压暗阴影
      c.save();c.translate(cxW+4,cyW+12);c.rotate(ang);
      c.fillStyle='rgba(10,11,16,.42)';
      c.beginPath();c.ellipse(0,0,rx+4,ry+3,0,0,Math.PI*2);c.fill();
      c.restore();
      // 每一体节立体椭圆 + 节间暗缝 + 柔紫受光高光 + 肉褶细孔
      c.save();c.translate(cxW,cyW);c.rotate(ang);
      c.fillStyle='#352033';c.beginPath();c.ellipse(0,0,rx+3,ry+3,0,0,Math.PI*2);c.fill();
      c.fillStyle=baseC;c.beginPath();c.ellipse(0,0,rx,ry,0,0,Math.PI*2);c.fill();
      c.scale(rx/60,ry/56);
      fill(midC,'M-52 2Q-57-26-29-43Q-5-59 26-42Q52-30 52 1Q48 13 48 25Q32 43 8 43Q-26 50-47 24Z');
      fill(hiC,'M-43-11Q-36-34-14-42Q12-48 30-31Q18-34 8-26Q-19-27-33-5L-43 4Z');
      fill('#432a40','M-43 26Q-26 41-6 39L-14 44Q-34 41-43 26ZM26 30Q40 27 47 14L43 25Q37 31 26 33Z');
      c.fillStyle='#50334b';
      c.beginPath();c.ellipse(17,19,4,2.5,.4,0,Math.PI*2);c.ellipse(32,10,2.7,3,0,0,Math.PI*2);c.fill();
      c.restore();
    }
  }
  function drawTojiWormHead(){
    // 3) 从肩后向上探出，给圆口与身体侧孔留出独立轮廓。
    c.save();
    c.translate(691,740);c.scale(1.16,1.93);c.translate(-644,-740);
    fill('#341f32','M548 730Q540 656 566 588Q586 532 628 518Q674 514 696 558Q712 606 692 668Q674 722 622 742Z');
    fill('#63435e','M554 724Q546 656 572 590Q590 538 628 524Q670 520 690 560Q704 606 686 664Q668 716 620 736Z');
    fill('#865f80','M564 704Q560 644 582 588Q598 544 630 532Q664 530 678 566Q688 608 670 658Q654 700 612 716Z');
    fill('#a47b9d','M582 628Q594 562 628 542Q652 542 658 574Q652 620 616 654Z');
    fill('#75516e','M638 544Q676 553 677 588Q661 619 630 630Q651 587 638 544ZM618 670Q666 648 686 620Q684 680 637 706L611 712Z');
    // 虫头两侧凸起的小肉疣（参照 img12 虫颈侧突起）
    fill('#6d4b67','M676 622Q706 626 704 646Q698 660 672 654ZM664 674Q692 682 688 700Q680 712 656 704Z');
    // 虫头顶端收缩圆嘴口与淡灰唾液光泽（参照 img12）
    fill('#472c44','M608 532Q630 516 654 530Q648 548 628 550Q608 548 608 532Z');
    fill('#241322','M618 533Q631 524 644 533Q640 543 630 544Q620 543 618 533Z');
    fill('#c6bfc8','M624 534Q631 530 638 534Q635 540 628 540ZM620 544Q615 568 618 588Q612 574 614 544Z');
    // 体节上的深黑小眼孔/气孔与横向褶缝
    fill('#261424','M584 636A11 13 0 1 0 606 636A11 13 0 1 0 584 636ZM566 690A10 11 0 1 0 586 690A10 11 0 1 0 566 690ZM644 654A8 10 0 1 0 660 654A8 10 0 1 0 644 654Z');
    fill('#452b42','M592 586Q624 596 654 584L652 593Q622 604 590 594ZM580 662Q616 674 648 664L646 672Q614 682 578 670Z');
    c.restore();
  }

  function hair(back,shadowOnly){
    c.save();
    if(shadowOnly) c.clip(YUJI68_LINES.get(face));
    const gx=ch.gojoHairX||0, gy=ch.gojoHairY||0;
    const gw=(ch.gojoHairWidth==null?100:ch.gojoHairWidth)/100;
    const gh=(ch.gojoHairHeight==null?100:ch.gojoHairHeight)/100;
    c.translate(470+gx/.049,478+gy/.049);
    c.scale(gw,gh);
    c.translate(-470,-478);
    const hMain=ch.hair||'#242630';
    const hDark=ch.hairDark||'#13151d';
    const hDeep=shade(hDark,-.28);
    const hHi=mix(hMain,'#69728c',.26);
    const hSoft=mix(hMain,hDark,.48);
    if(back){
      if((ch.hairType||'tojiPart')==='tojiPart') fill(hDeep,'M239 466Q220 365 266 291Q315 218 402 205Q494 162 569 206Q656 230 686 330Q704 402 690 483L672 552L658 510L645 558L626 529H309L289 557L281 513L261 540Z');
    }else if((ch.hairType||'tojiPart')==='tojiPart'){
      const fringe=(ch.gojoHairFringe==null?100:ch.gojoHairFringe)/100;
      if(fringe!==1){c.translate(0,320);c.scale(1,fringe);c.translate(0,-320);}
      // 甚尔标志性顺直偏分短碎发：圆润自然发冠（无呆毛尖刺）+ 右额偏分缝 + 垂至眉眼上方的细长顺直碎刘海束 + 两鬓贴脸细发束
      const front='M241 487Q226 405 252 334Q280 247 360 223Q409 196 455 193Q486 179 520 190Q590 186 641 240Q693 295 692 411L681 520L672 477L663 548Q650 494 647 438L630 497Q625 444 610 402L606 461L586 431L569 514Q558 435 543 385L539 471L524 453L518 530Q500 473 488 385Q479 441 464 481L451 420Q440 479 419 508Q423 441 424 399Q406 465 385 488L393 420Q369 468 346 490L357 418Q322 450 306 511L301 456L278 526L272 473L257 518Z';
      if(shadowOnly){
        c.translate(3,11);
        fill('rgba(130,84,70,.25)',front);
        c.restore();
        return;
      }
      // 刘海底层暗色衬发（补足细碎刘海束之间的柔和层次感）
      fill(hSoft,'M254 384Q246 454 264 520L280 470L291 507L313 445L340 434L318 495L372 437L365 471L423 431L403 481L450 434L452 477L486 428L497 504L524 432L550 471L551 444L585 486L590 444L624 479L635 432L657 514L679 457L680 382L645 295H300Z');
      fill(hMain,front);
      c.save();
      c.clip(YUJI68_LINES.get(front));
      // 左半头冷黑背光面 + 头顶偏右分缝暗线 + 顺直发丝弧形光泽带（参照 img12/img13）
      fill(hDark,'M227 179H474Q419 222 393 292Q327 376 293 543H237ZM479 194Q469 225 448 253Q470 242 494 196Z');
      fill(hDark,'M336 236Q304 294 292 384Q312 310 352 252ZM418 206Q384 274 374 368Q398 288 434 222ZM546 218Q578 278 588 368Q566 294 532 232ZM612 240Q646 298 656 386Q634 314 598 256Z');
      // 头顶弧形受光冷灰蓝亮带（贴合顺直短发质感）
      fill(hHi,'M342 291Q367 253 420 230Q379 264 353 297ZM395 310Q415 267 459 233Q426 270 406 317ZM507 237Q533 257 551 301L543 305Q526 269 507 237ZM561 238Q600 261 629 310L620 310Q591 273 561 238ZM603 287Q628 312 641 351L635 350Q622 319 603 287Z');
      c.restore();
    }else{
      // 兼容编辑器切换其他通用发型
      c.restore();
      c.save();
      c.translate(470,485);
      const gScale=205/tojiBase.headR;
      c.scale(gScale,gScale);
      const savedT=T;
      T=Object.assign({},T,{headR:tojiBase.headR,neck:0});
      drawHair(c,ch,0,tojiBase.headR*.96);
      T=savedT;
      c.restore();
      return;
    }
    c.restore();
  }

  c.save();
  c.rotate(attacking?0:(pose.lean||0));
  c.scale(.049,.049);
  c.translate(-470,-1626);

  // 0) 编辑器扩展背部配饰（八握剑法轮 / 背刃 / 尾巴）
  if(ch.wheel||ch.blades||ch.tail){
    c.save();body.upper();leanUpper();
    if(ch.wheel){
      c.save();c.translate(470,450);c.scale(1/.049,1/.049);
      MAHO.drawWheel(c,0,p.headR*.96,pose.wheel||0);c.restore();
    }
    if(ch.blades||ch.tail){
      c.save();c.translate(470,1119);c.scale(1/.049,1/.049);
      if(ch.blades) drawBlades(c,ch);
      if(ch.tail) drawTail(c,ch);
      c.restore();
    }
    c.restore();
  }

  // 1) 后臂 + 后层短发 + 背负刀鞘
  c.save();body.upper();leanUpper();
  arm(-1,armB);
  c.save();body.head();hair(true,false);c.restore();
  if(ch.backScabbard && ch.weapon==='katana'){
    c.save();c.translate(470,1119);c.scale(1/.049,1/.049);
    c.translate(-T.chest*.68,-T.torso*.93);c.rotate(-.83);
    c.fillStyle='#503a35';c.fillRect(-1.5,0,3,34);
    c.fillStyle='#a48154';c.fillRect(-1.5,32.2,3,1.8);
    if(!(pose.ap>0)){
      c.fillStyle='#393744';c.fillRect(-2.6,-1,5.2,1.5);
      c.fillStyle=ch.katanaGrip||'#a83442';c.fillRect(-1.2,-8,2.4,7.6);
    }
    c.restore();
  }
  c.restore();

  // 2) 浅灰白蓬松宽大灯笼裤 + 裸脚踝 + 黑色功夫布便鞋
  legs();

  // 3) 倒三角健美黑紧身短袖躯干 + 胸肌/六块腹肌/前锯肌立体阴影 + 粗壮脖颈锁骨 + 丑宝咒灵后层
  c.save();body.upper();leanUpper();
  if(ch.inventoryCurse) drawTojiWormBack();

  // 粗壮斜方肌与脖颈锁骨窝（参照 img12/img13 发达颈胸肌群）
  fill(skin,'M382 686H558L586 742Q470 778 354 742Z');
  fill(skinShadow,'M382 686H470V764Q408 762 354 742ZM406 694H534V712L470 732Z');
  // 锁骨与胸锁乳突肌刻线
  fill(skinDeep,'M418 702L458 748L448 752L410 706ZM522 702L482 748L492 752L530 706ZM394 740Q432 756 462 754L460 761Q426 763 390 746ZM546 740Q508 756 478 754L480 761Q514 763 550 746Z');
  fill(skinHi,'M486 704L542 704L564 736Q522 750 484 746Z');

  // 紧身黑短袖倒三角主轮廓（宽阔饱满肩胸 296..644 → 强劲背阔肌 → 紧致窄腰 354..586）
  const wi=Math.round(body.waistInset*.52);
  const teePath=`M296 752Q332 728 368 734Q470 772 572 734Q608 728 644 752L636 864L${602-wi} 968L${590-Math.round(wi*.7)} 1060H${350+Math.round(wi*.7)}L${338+wi} 968L304 864Z`;
  fill(shirt,teePath);
  c.save();
  c.clip(YUJI68_LINES.get(teePath));
  // 贴合圆领窄黑滚边
  fill(shirtDark,'M356 730Q470 774 584 730L592 744Q470 790 348 744Z');
  // 左半胸腹大体积背光压暗
  fill(shirtDark,'M290 726H470V1066H290Z');
  // 饱满左右胸大肌受光块面（参照 img13 标志性炭灰高光胸肌与胸沟下沿深折影）
  fill(shirtMid,'M318 762L404 754Q446 776 466 782V876L354 872L318 842Z');
  fill(shirtLight,'M474 782Q506 776 548 752L626 762L622 842L584 872L474 876Z');
  // 胸大肌下缘深黑立体折沟与中胸沟（精准复刻 img12/img13 紧身衣包裹巨大胸肌的张力感）
  fill(shirtDeep,'M316 844L356 870L464 874V788L476 788V874L584 870L624 844L618 858L582 884L476 886V902L464 902V886L358 884L322 858Z');
  // 六块腹肌高光浮雕块 + 腹白线纵沟 + 横向腱划 + 两侧前锯肌/鲨鱼线斜褶（参照 img12/img13）
  fill(shirtMid,'M398 929Q411 898 462 898L461 930Q438 941 398 929ZM406 976Q405 945 460 944L463 976Q438 986 406 976ZM416 1029Q410 996 463 993L464 1034Q442 1041 416 1029Z');
  fill(shirtLight,'M478 900Q524 897 541 925Q519 940 477 932ZM477 945Q521 941 536 973Q516 985 479 978ZM479 993Q517 986 528 1028Q504 1042 479 1034Z');
  // 深沟保持在肌理交界，不画成等宽的格线。
  fill(shirtDeep,'M466 887Q473 913 468 933L474 960L469 984L473 1015L469 1045L463 1016L464 984L461 962L464 935Z');
  fill(shirtDeep,'M326 888L392 914L386 924L324 900ZM336 926L396 952L390 962L334 938ZM346 966L398 990L392 1000L344 978ZM614 888L548 914L554 924L616 900ZM604 926L544 952L550 962L606 938ZM594 966L542 990L548 1000L596 978Z');
  // 紧身衣下摆束入白裤腰的深色压影
  fill(shirtDeep,'M340 1046H600V1062H340Z');
  c.restore();

  // 4) 浅灰白高腰折边裤头 + 深藏青宽平结双垂带（参照 img12/img13：白裤高腰包边，正前偏右深藏青蝴蝶平结与两条宽斜切垂带！）
  fill(trMid,'M336 1048H604L618 1106H322Z');
  fill(trousers,'M340 1046H600L612 1084Q470 1100 328 1084Z');
  fill(trHi,'M466 1048H598L606 1072Q536 1082 466 1078Z');
  fill(trDark,'M334 1078Q470 1096 606 1078L614 1092Q470 1110 326 1092ZM376 1054L412 1074L368 1072ZM566 1054L526 1074L572 1072Z');
  // 穿在白裤腰褶里的深藏青腰带暗影与露出的横穿窄段
  fill(sashDark,'M418 1068H548L544 1094H422Z');

  // 腰前深藏青平结双垂带（带轻盈动态摆动，长度达大腿中上段 y≈1268，与 img13 比例一致）
  const sashSwing=attacking ? 0 : (armB-armA)*.14 + ((pose.gojoLiftA||0)-(pose.gojoLiftB||0))*.0006;
  c.save();
  c.translate(486,1084);
  c.rotate(sashSwing);
  c.translate(-486,-1084);
  // 投在白裤上的腰带微阴影
  fill('rgba(36,42,58,.24)','M442 1096L534 1096L554 1266L502 1280L486 1252L464 1278L428 1254Z');
  // 左垂带 + 右垂带（宽厚利落燕尾/斜切底边）
  fill(sash,'M466 1084H490L478 1270L452 1256L432 1244Z');
  fill(sashDark,'M466 1084H476L460 1258L452 1256ZM480 1102L488 1102L478 1270L470 1264Z');
  fill(sashLight,'M458 1096L474 1096L454 1246L438 1238Z');

  fill(sash,'M486 1084H512L548 1252L520 1272L498 1256Z');
  fill(sashDark,'M486 1084H497L506 1258L498 1256ZM510 1114L520 1268L512 1264Z');
  fill(sashLight,'M498 1094L510 1094L542 1248L524 1260Z');
  c.restore();

  // 平结左右双耳翼与中心方结（参照 img12/img13 的硬挺横结耳）
  fill(sashDark,'M418 1068L474 1074L472 1102L414 1098ZM498 1074L552 1068L556 1098L500 1102Z');
  fill(sash,'M420 1066L474 1072L470 1096L416 1092ZM500 1072L550 1066L554 1092L502 1096Z');
  fill(sashLight,'M422 1068L468 1073L466 1080L420 1076ZM504 1073L548 1068L550 1076L504 1080Z');
  fill(sashDark,'M468 1066H504L508 1102H464Z');
  fill(sash,'M471 1068H501L504 1098H468Z');
  fill(sashLight,'M474 1070H498V1079H474Z');

  // 丑宝咒灵斜跨胸前的前景虫躯
  if(ch.inventoryCurse) drawTojiWormFront();
  c.restore();

  // 5) 头部 + 顺直偏分黑短碎发 + 右嘴角标志性斜疤 + 丑宝咒灵肩侧头部
  c.save();body.upper();leanUpper();
  if(ch.inventoryCurse) drawTojiWormHead();
  body.head();
  fill(skin,face);
  c.save();
  c.clip(YUJI68_LINES.get(face));
  c.fillStyle=skinShadow;c.fillRect(220,275,250,455);
  // 甚尔标志性右嘴角短斜疤（玩家视角左侧嘴角位置，克制干练的一道暗褐疤痕，遵循无五官素体美学）
  fill(scar,'M380 595Q387 612 395 629L393 637Q385 630 376 602Z');
  fill(mix(skin,'#fff2e2',.32),'M383 598Q393 617 397 630L395 633Z');
  c.restore();
  hair(false,true);
  hair(false,false);
  if(ch.glasses||ch.bun||ch.crest){
    c.save();c.translate(470,485);c.scale(205/tojiBase.headR,205/tojiBase.headR);
    const hr=tojiBase.headR*.96;
    if(ch.glasses){
      c.fillStyle='#1b2233';
      c.beginPath();c.arc(-hr*.36,hr*.02,hr*.24,0,Math.PI*2);c.arc(hr*.36,hr*.02,hr*.24,0,Math.PI*2);c.fill();
      c.strokeStyle='#aeb6c8';c.lineWidth=.55;
      c.beginPath();c.moveTo(-hr*.12,hr*.02);c.lineTo(hr*.12,hr*.02);c.stroke();
    }
    if(ch.bun) drawBun(c,ch,0,hr);
    if(ch.crest) drawCrest(c,ch,0,hr);
    c.restore();
  }
  c.restore();

  // 6) 前臂（右手持天逆鉾）
  c.save();body.upper();leanUpper();
  arm(1,armA);
  c.restore();

  c.restore();
}
function drawSukunaTrueReference(c,ch,hipY,headY,lean,legA,legB,armA,armB,armC,armD,fistFx,tear){
  const fill=(color,path)=>drawYuji68Shape(c,color,path);
  const skin=ch.skin, shadow=ch.skinDark, mark=ch.marks, cloth=ch.lower;
  const arm=(side,upper,angle)=>{
    c.save();c.translate(0,hipY);c.rotate(lean);
    const x=upper?ch.trueOuterX:ch.trueInnerX;
    const y=upper?ch.trueOuterY:ch.trueInnerY;
    const offset=upper?ch.trueOuterAngle:ch.trueInnerAngle;
    c.translate(side*x*T.chest/26,y*T.torso/18.6);
    c.rotate(-side*offset*Math.PI/180);
    c.rotate(-angle);
    c.scale(side*T.armW/112*.77,T.armL/290*1.22);
    const base=side<0?shade(skin,-.08):skin;
    fill(base,'M-52 -16Q-2 -40 53 -13L58 245L49 280L-39 288L-57 266Z');
    fill(shadow,'M-52 -16L-27 -21L-18 257L-39 288L-57 266Z');
    fill(shade(base,-.14),'M-18 257L58 245L49 280L-39 288Z');
    fill(mark,upper?'M-53 -15Q-4 -41 53 -13L54 29Q3 44 -53 25ZM-55 117H56V152H-55Z':'M-54 48H54V81H-54ZM-56 210H57V236H-56Z');
    if(fistFx && side===1 && upper){
      c.translate(0,263);
      c.scale(112/(T.armW*.77),290/(T.armL*1.22));
      fistFx(T.armW*.77,T.armL*1.22*263/290);
    }
    c.restore();
  };
  arm(-1,false,armB);arm(1,false,armA);
  // 裤裆上半部固定在腰间，两侧裤腿从下方接出。
  c.save();c.translate(0,hipY);c.scale(T.hip/440,T.leg/640);c.translate(-543,-774);
  fill(cloth,'M418 805H665L733 1062Q635 1107 543 1063Q456 1107 353 1062Z');
  fill(shade(cloth,-.23),'M543 857L604 914L543 1066L481 936Z');
  c.restore();
  for(const side of [-1,1]){
    c.save();c.translate(side*T.hipSpread,hipY+T.leg*172/640);c.rotate(-(side<0?legB:legA)*.77);
    c.scale(side*T.hip/440,T.leg/640);c.translate(-543-T.hipSpread*440/T.hip,-946);
    fill(side<0?shade(skin,-.12):skin,'M583 1270H711V1353L727 1373V1414H584Z');
    fill(mark,'M583 1329H711V1356H583Z');
    fill(shade(skin,-.18),'M585 1396H727V1414H585Z');
    fill(side<0?shade(cloth,-.16):cloth,'M542 798L661 829L789 1204L754 1277L710 1304H585L542 1272Z');
    fill(shade(cloth,-.28),'M543 851L585 895L675 1246L754 1277L710 1304H585L542 1272ZM621 876L753 1096L689 866Z');
    fill(side<0?'#713c42':'#8c4d54','M572 1239L578 1180L606 1225L636 1145L664 1189L663 1072L728 1155L743 1103L789 1204L773 1239L748 1210L744 1246L699 1189L674 1258L641 1228L601 1273Z');
    c.restore();
  }
  c.save();c.translate(0,hipY);c.rotate(lean);c.scale(T.chest/400,T.torso/282);c.translate(-543,-774);
  const torso='M393 502L466 490V464H619V491L693 502L722 598Q714 660 683 702L666 773H419L402 707Q365 656 366 605Z';
  fill(skin,torso);
  c.save();c.clip(YUJI68_LINES.get(torso));c.fillStyle='rgba(78,39,34,.16)';c.fillRect(360,456,183,335);c.restore();
  fill(shadow,'M386 516L465 492L467 473H618V490L685 517L615 511L543 535L468 518ZM365 607L446 647H530L442 664L405 641L431 690L481 711L529 701L543 692L558 701L607 710L651 690L682 647L558 647L642 644L721 606L687 669L669 703L649 683L608 722L555 713L543 709L531 716L477 723L435 707L439 737L419 773L409 714Z M474 729L505 750L543 744L580 750L610 730L589 760L543 754L498 760Z');
  fill(mark,'M435 493L469 487L463 510L427 508ZM421 517H457L450 542H414ZM414 550H447L438 575L458 593L494 570L529 633L492 596L459 620L401 585Z M617 487L655 494L661 508L625 511ZM629 517H665L673 542H637ZM639 550H673L686 585L628 620L594 596L556 633L591 570L628 593L649 575Z');
  fill(cloth,'M398 784L419 772H665L689 785V834L707 844V880L681 899L595 883L542 869L482 884L398 899L377 880L379 842L396 829Z');
  fill(shade(cloth,-.27),'M397 798L539 833L688 799V817L576 851L688 877L678 891L542 870L398 899L379 883L500 849L396 822Z');
  c.restore();
  arm(-1,true,armC);arm(1,true,armD);
  c.save();c.translate(0,hipY);c.rotate(lean);c.translate(0,headY);
  c.scale(T.headR/168,T.headR/168);c.translate(-543,-320);
  fill(ch.hairDark,'M392 407Q360 390 356 363L322 392L339 352L315 370L327 342Q296 337 275 316Q302 311 322 285Q292 275 274 241Q308 243 337 214Q310 196 297 170Q321 178 357 155L336 121Q367 138 405 127Q380 100 393 62Q420 84 456 87L470 46L492 92L512 33L554 69L586 35L596 81Q622 60 624 35L640 89Q677 81 701 60L691 111L723 108L701 133L750 122L725 164Q754 180 789 170Q775 199 752 215Q778 245 811 242Q788 274 764 284Q780 305 811 318Q789 335 758 342L769 370L745 355L752 394L723 374Q716 398 697 417L673 383Z');
  fill(ch.hair,'M543 203L511 182L477 148L515 162L482 119Q451 102 427 111Q401 93 393 62Q420 84 456 87L470 46L492 92L512 33L554 69L586 35L596 81Q622 60 624 35L640 89Q677 81 701 60L691 111L723 108L701 133L750 122L725 164Q754 180 789 170Q775 199 752 215Q778 245 811 242Q782 262 746 249L769 279L718 266L757 309Q714 301 687 270L653 246L678 249L624 221L647 212L587 203L603 190L552 198Z');
  fill(shade(ch.hair,-.26),'M543 203Q530 160 552 125L551 184Q569 145 608 117L582 168Q619 145 660 133L627 161L682 157L633 179L678 179L589 203ZM512 33Q500 85 538 125L518 79L515 138L479 83L498 131L456 87L429 71L461 107L420 93L470 145L502 166Z');
  fill(shade(ch.hair,-.12),'M394 64Q419 86 456 87L478 123Q427 96 408 100ZM470 47L490 92L501 122L470 97L458 85ZM553 69L586 35L571 96ZM624 36L640 90L633 117L612 105ZM697 71L690 111L665 112ZM723 142L749 123L725 165L681 171ZM751 216Q782 244 811 242Q779 260 748 247L715 222Z M605 187L676 181L641 197L713 210Q676 209 650 218L722 246L681 247L641 229L605 218L582 205Z');
  fill(shade(ch.hairDark,-.19),'M337 122Q372 141 405 127L453 151Q405 139 378 147ZM298 171Q322 180 358 155L397 178Q368 172 345 181L381 193Q344 193 331 201ZM274 241Q306 247 337 214L371 218L347 230L374 241Q338 238 320 259ZM278 316Q305 310 322 285L362 275L338 303L371 302L348 325L367 340L326 342ZM362 366L382 334L395 374L386 419Q376 400 362 366ZM701 279L735 297L758 345L731 327L740 358L716 341ZM725 369L742 382L722 376L698 416L711 365Z');
  fill(shade(ch.hair,.13),'M515 38L555 70L569 95L546 85ZM605 78Q619 61 624 40L633 85L628 99ZM645 91Q678 82 699 64L684 96L656 108ZM703 131L720 111L691 118ZM753 177Q774 180 788 171L767 192L737 196Z');
  const face='M382 302Q399 224 463 207Q515 190 543 203Q587 187 651 214Q691 250 710 321Q714 408 648 456Q602 487 543 489Q474 486 432 451Q388 410 382 302Z';
  fill(skin,face);
  c.save();c.clip(YUJI68_LINES.get(face));c.fillStyle='rgba(91,48,40,.15)';c.fillRect(380,190,163,305);c.restore();
  fill(mark,'M523 218L504 255L515 270L532 295L527 275L514 260Z M565 220L584 262L561 280L554 296L559 275L572 260Z M543 230L550 254L543 270L537 254Z M625 351L658 336L683 320L660 345Z M633 373L663 356L692 341L670 365Z M638 392L666 379L693 363L668 387Z M410 400L453 444L496 461L517 478L503 446L491 452L457 433L431 399Z M669 399L644 435L599 457L588 448L568 478L588 463L646 442L656 427Z M519 452L532 454L537 489H532Z M554 454L568 452L554 489H549Z');
  fill('#b7a496','M337 201Q373 246 402 253Q387 197 411 139Q432 206 464 233Q493 257 516 299Q540 348 514 428Q449 426 401 361Q355 296 337 201Z');
  fill('#dfcec0','M411 139Q432 206 464 233Q493 257 516 299Q536 334 522 377Q506 308 465 284Q420 260 412 214Q404 183 411 139Z M349 218Q376 256 419 271Q409 270 409 252Q423 286 467 306Q501 324 513 371Q490 340 450 337Q408 324 378 289Z');
  fill('#8e7b70','M362 274Q394 311 433 318Q491 331 514 383Q492 359 451 352Q414 344 387 317Z M392 339Q433 367 471 369Q494 380 514 428Q489 407 459 400Q422 385 392 339Z');
  fill('#d3c0b2','M380 297Q412 327 454 337Q487 345 505 376Q475 354 444 355Q407 345 380 297Z M417 368Q455 384 480 387L502 413Q450 405 417 368Z');
  if(tear){c.translate(543,320);c.scale(14,14);tear(c,0,12);}
  c.restore();
}
function drawUniformLegs(c,ch,pose,body,legA,legB,attacking){
  const paint=(color,path)=>{c.fillStyle=color;c.fill(GameRender.path(path));};
  const skinShadow=mix(ch.skin,'#bd7967',.18);
  const swim=ch.outfit==='gojoSwim',trousers=ch.lower;
  const skin=ch.outfit==='vesselUniform2'?ch.shoeColor:ch.skin;
  const farArmSkin=ch.outfit==='vesselUniform2'?skin:mix(skin,'#ae7e6e',.31);
  for(const [side,angle] of [[-1,attacking?0:legB],[1,attacking?0:legA]]){
    const lift=attacking?0:(side<0?pose.gojoLiftB:pose.gojoLiftA);
    c.save();body.leg(side,470+side*72);c.translate(470+side*72,1119-(lift||0));c.rotate(-angle);c.translate(-470-side*72,-1119);
    if(ch.youthUniform){
      c.save();if(side>0){c.translate(940,0);c.scale(-1,1)}
      paint('#101429','M326 1460H442V1571H326Z');
      paint(side<0?'#1d243f':'#283251','M310 1095H473L458 1320 468 1432 447 1519 325 1527 301 1485 312 1444 293 1380Z');
      paint('#12172c','M468 1130L445 1395 459 1423 418 1467 448 1457 446 1517 326 1526 320 1512 410 1501 329 1485 396 1483 413 1382Z');
      paint(side<0?'#303952':'#404d70','M316 1157L336 1180 313 1365 353 1435 313 1407 300 1380ZM312 1471L375 1449 336 1474Z');
      c.restore();
    }else if(swim){
      c.save();
      if(side>0){c.translate(940,0);c.scale(-1,1);}
      const legSkin=side<0?farArmSkin:skin;
      const shorts=side<0?shade(trousers,-.14):trousers;
      paint(legSkin,'M326 1300H438V1571H452V1626H310V1571H326Z');
      paint(mix(legSkin,skinShadow,.48),'M326 1300H438V1354H326ZM326 1354H351V1571H326ZM310 1608H452V1626H310Z');
      paint(mix(legSkin,'#a97460',.44),'M326 1345H352V1571H326ZM310 1571H352V1626H310ZM352 1612H452V1626H352Z');
      paint(mix(legSkin,'#fff0df',.36),'M402 1354H438V1571H402ZM402 1571H452V1609H402Z');
      paint(shorts,'M310 1091H473V1345H310Z');
      paint(shade(shorts,.12),'M310 1108H343V1328H310Z');
      paint(shade(shorts,-.22),'M442 1111H473V1345H428L449 1298Z');
      paint(shade(shorts,-.17),'M338 1114L351 1119 326 1200ZM447 1164L457 1181 429 1292Z');
      paint(ch.sash,'M310 1324H473V1345H310Z');
      c.restore();
    }else if(ch.outfit==='vesselUniform2'&&!ch.tenShadows){
      c.save();
      c.translate(side<0?381:559,0);
      paint(ch.shoeColor,'M-49 1518H49V1561H-49Z');
      paint(shade(ch.shoeColor,-.38),'M-49 1528H49V1536L-24 1541V1561H-49Z');
      paint(mix(ch.shoeColor,'#888497',side<0?.14:.23),'M-12 1556L39 1538V1556Z');
      paint(side<0?shade(trousers,-.16):shade(trousers,.06),'M-75 1107H75V1528H-75Z');
      const fold=shade(trousers,-.36);
      const light=mix(trousers,'#77728e',side<0?.19:.31);
      if(side<0){
        paint(fold,'M-75 1107H75V1154L-75 1130ZM75 1154L34 1355L75 1424V1528H-75V1509L43 1490L9 1380Z');
        paint(light,'M20 1157L-16 1367L26 1442L-52 1421L-19 1410L-53 1355ZM-75 1479L-19 1457L-75 1499Z');
      }else{
        paint(fold,'M-75 1107H75V1130L-75 1154ZM-75 1154L-35 1375L-75 1429ZM75 1389L-12 1442L38 1434L75 1475ZM-75 1508L75 1494V1528H-75Z');
        paint(light,'M-8 1156L38 1328L64 1362L-36 1429L10 1371ZM13 1442L75 1468V1491Z');
      }
      c.restore();
    }else if(side<0){
      paint(shade(trousers,-.07),'M317 1108H474L471 1464 445 1499H318L291 1482 251 1405Z');
      paint(shade(trousers,-.28),'M319 1124L359 1124 281 1284ZM258 1376L294 1415 365 1249 332 1459 437 1405 370 1480 413 1493 471 1464 445 1499H318L291 1482 251 1405Z');
      paint(shade(trousers,-.18),'M326 1498H438V1528H326Z');
      paint(farArmSkin,'M333 1527H432V1561H333Z');
    }else{
      paint(trousers,'M469 1107H622L689 1405 649 1483 622 1499H498L470 1465Z');
      paint(shade(trousers,-.24),'M570 1126H595L630 1269ZM473 1237L523 1459 655 1351 602 1432 555 1480 590 1481 635 1460 662 1440 689 1405 649 1483 622 1499H498L470 1465Z');
      paint(shade(trousers,-.15),'M503 1498H615V1528H503Z');
      paint(skin,'M509 1527H608V1561H509Z');
    }
    if(!swim && ch.shoe!=='none'){
      c.translate(side<0?0:178,0);
      paint(side<0?shade(ch.shoeColor,-.06):ch.shoeColor,'M310 1607V1584Q310 1566 332 1557H429Q452 1564 452 1584V1607Z');
      paint(ch.soleColor,'M310 1606H452V1618Q452 1626 444 1626H318Q310 1626 310 1618Z');
      if(ch.outfit==='vesselUniform2'){
        paint(shade(ch.shoeColor,-.35),'M310 1606V1584Q310 1566 332 1557H358Q328 1577 330 1606ZM391 1606L450 1589V1606Z');
        paint(mix(ch.shoeColor,'#918ca4',side<0?.21:.32),'M335 1584L363 1564H417L432 1572L382 1571Z');
        paint(mix(ch.soleColor,'#777187',.24),'M320 1607H445L415 1612H320Z');
        paint(shade(ch.soleColor,-.4),'M311 1618H451Q451 1626 444 1626H318Q311 1626 311 1618Z');
      }
    }
    c.restore();
  }
}
function drawTenShadowsSukuna(c,ch,pose){
  const fill=(color,path)=>drawYuji68Shape(c,color,path);
  const tsBase={headR:6.4,neck:.5,torso:10.2,leg:9.4,chest:12.1,hip:10.7,armL:8,armW:5.1,legW:6};
  const p=rigOf(ch);
  const legS=p.leg/tsBase.leg, torsoS=p.torso/tsBase.torso;
  const chestS=p.chest/tsBase.chest, headS=p.headR/tsBase.headR;
  const cx=627, hip=804, foot=1176, head=528, uScale=.039;
  const attacking=pose.ap!==undefined;
  const legA=pose.legA||0, legB=pose.legB||0;
  const armStyle=ch.armStyle||'bare';
  const upper=()=>{
    c.translate(cx,foot+(hip-foot)*legS);
    c.scale(chestS,torsoS);
    c.translate(-cx,-hip);
    c.translate(cx,hip);
    c.rotate((pose.lean||0)*.55);
    c.translate(-cx,-hip);
  };
  const cloth=ch.cloth||'#d6c8c6';
  const clothDark=ch.clothDark||'#998d94';
  const trousers=ch.lower||'#d6c7c7';
  const belt=ch.sash||'#1e1c26';
  const beltDark=shade(belt,-.28);
  const beltLight=mix(belt,'#5c5668',.28);
  const mark=ch.marks||'#201d25';
  const boot=ch.shoeColor||'#1d1c24';
  const sole=ch.soleColor||'#16151d';

  function drawArm(side,angle){
    const pivX=cx+side*125, pivY=553;
    const armSkin=side<0?shade(ch.skin,-.04):ch.skin;
    const armShade=shade(armSkin,-.11);
    const slCol=side<0?shade(cloth,-.06):cloth;
    const slDark=side<0?shade(clothDark,-.08):clothDark;
    c.save();
    upper();
    c.translate(pivX,pivY);
    c.rotate(-angle);
    c.scale(p.armW/tsBase.armW/chestS,p.armL/tsBase.armL/torsoS);
    if(side>0) c.scale(-1,1);
    c.translate(-502,-553);
    const armPath=GameRender.path('M432 553H504L510 632V854H432Z');
    c.save();
    c.clip(armPath);
    c.fillStyle=armSkin;
    c.fill(armPath);
    fill(armShade,'M499 553L510 553V854H493V639Z');
    fill(mark,'M455 553H468Q460 582 432 597V584Q450 571 455 553ZM476 553H488Q486 601 432 619V607Q471 595 476 553Z');
    fill(mark,'M432 632H510V649H432ZM432 662H510V680H432ZM432 781H510V797H432ZM432 807H510V823H432Z');
    if(armStyle==='short'){
      fill(slCol,'M432 553H510V649H432Z');
      fill(slDark,'M493 553H510V649H493ZM432 639H510V649H432Z');
    }else if(armStyle==='sleeve'){
      fill(slCol,'M432 553H510V823H432Z');
      fill(slDark,'M493 553H510V823H493ZM432 811H510V823H432Z');
    }
    c.restore();
    if(side>0){
      const cfg=WCFG[ch.weapon];
      if(cfg && !(ch.backScabbard && ch.weapon==='katana' && !(pose.ap>0))){
        let tilt=0;
        const k1=Math.min(1,(pose.ap||0)/0.34);
        tilt=lerp(cfg.tiltRest,cfg.tiltWind,k1);
        tilt=lerp(tilt,cfg.tiltHit,pose.strike||0);
        c.save();
        c.translate(469,832);
        c.scale(-1/uScale,1/uScale);
        drawWeapon(c,ch,0,-T.armL,0,tilt);
        c.restore();
      }
    }
    c.restore();
  }

  function drawLeg(side,angle){
    const pivX=cx+side*69;
    const lift=attacking?0:(side<0?pose.gojoLiftB:pose.gojoLiftA)||0;
    c.save();
    c.translate(cx,foot);c.scale(1,legS);c.translate(-cx,-foot);
    c.translate((pivX-cx)*(p.hip/tsBase.hip*p.hipSpread/2.46-1),0);
    c.translate(pivX,0);c.scale(p.legW/tsBase.legW,1);c.translate(-pivX,0);
    c.translate(pivX,hip-lift*.36);
    c.rotate(-angle);
    c.translate(-pivX,-hip);
    const left=side<0, ankle=left?556:698;
    c.save();c.translate(ankle,foot);
    const ss=(p.shoeScale||1)/.95;
    c.scale((left?1:-1)*ss,ss);
    fill(ch.shoe==='none'?ch.skin:boot,'M-36 -85H35V-57L50 -47Q56 -43 56 -35V-7Q56 0 49 0H-49Q-56 0 -56 -7V-35Q-56 -44 -49 -48L-36 -57Z');
    if(ch.shoe!=='none') fill(sole,'M-56 -18H56V-7Q56 0 49 0H-49Q-56 0 -56 -7Z');
    c.restore();
    if(left){
      fill(trousers,'M514 813H627V1055Q620 1074 601 1083H512Q481 1072 456 1017Z');
      fill(clothDark,'M464 996L490 1023L536 935L520 1053L597 1017L547 1070L582 1075L625 1052Q618 1076 601 1084H512Q481 1072 456 1017Z');
    }else{
      fill(trousers,'M627 813H740L798 1017Q775 1067 742 1083H655Q631 1076 627 1054Z');
      fill(clothDark,'M627 906L653 1000L674 1050L764 981L702 1067L729 1063L798 1017Q775 1067 742 1084H655Q631 1076 627 1054Z');
    }
    c.save();c.translate(ankle,0);c.scale((p.ankleWidth||1)/1.01,1);
    fill(clothDark,'M-44 1081H44V1100H-44Z');c.restore();
    c.restore();
  }

  c.save();
  c.scale(uScale,uScale);
  c.translate(-cx,-foot);

  if(ch.wheel){
    c.save();
    upper();
    c.translate(cx,345);
    c.scale(1/uScale,1/uScale);
    MAHO.drawWheel(c,0,p.headR*.96,pose.wheel||0);
    c.restore();
  }
  if(ch.blades||ch.tail){
    c.save();
    upper();
    c.translate(cx,hip);
    c.scale(1/uScale,1/uScale);
    if(ch.blades) drawBlades(c,ch);
    if(ch.tail) drawTail(c,ch);
    c.restore();
  }

  drawArm(-1,pose.armB||0);
  c.save();
  c.translate(cx,foot);c.scale(1,legS);c.translate(-cx,-foot);
  c.translate(cx,0);c.scale(p.hip/tsBase.hip,1);c.translate(-cx,0);
  fill(trousers,'M519 787H735L750 865H504Z');
  c.restore();
  drawLeg(-1,attacking?0:legB);
  drawLeg(1,attacking?0:legA);

  c.save();
  upper();
  if(ch.backScabbard && ch.weapon==='katana'){
    c.save();
    c.translate(cx,hip);
    c.scale(1/uScale,1/uScale);
    c.translate(-T.chest*.68,-T.torso*.93);c.rotate(-.83);
    c.fillStyle='#503a35';c.fillRect(-1.5,0,3,34);
    c.fillStyle='#a48154';c.fillRect(-1.5,32.2,3,1.8);
    c.fillStyle='#785648';c.fillRect(-1.25,2,.65,29);
    if(!(pose.ap>0)){
      c.fillStyle='#393744';c.fillRect(-2.6,-1,5.2,1.5);
      c.fillStyle=ch.katanaGrip||'#a83442';c.fillRect(-1.2,-8,2.4,7.6);
    }
    c.restore();
  }
  if(ch.inventoryCurse){
    c.save();c.translate(cx,hip);c.scale(1/uScale,1/uScale);drawInventoryCurse(c,true);c.restore();
  }
  fill(shade(ch.skin,-.12),'M574 509H680V549H574Z');
  fill('#242329','M561 532Q627 561 693 532L701 551L628 646L553 547Z');

  const tsWi=Math.max(-22,Math.min(34,Math.round((1-(p.waist==null?p.chest:p.waist)/Math.max(8,p.chest))*105)));
  const giPath=GameRender.path(`M501 553L561 532L628 645L693 532L753 553L${735-tsWi} 723L741 762L736 803L774 899L734 917H520L480 899L519 802L512 762L${520+tsWi} 723Z`);
  c.save();
  c.clip(giPath);
  c.fillStyle=cloth;
  c.fill(giPath);
  fill(clothDark,'M520 546L534 541L567 639L608 686L589 693L570 655ZM502 553L542 693L519 735L511 718ZM751 561L713 692L738 736L751 711ZM511 747L544 728L578 742L558 765H510ZM562 712L621 681L602 720L581 737ZM719 540L731 544L696 608ZM694 611L667 690L620 732ZM599 761L701 709L720 726L631 762Z');
  fill(mix(cloth,'#f3e7e6',.28),'M693 531L720 540L696 608L620 732L600 761H562L605 688Z');
  fill(clothDark,'M544 838L583 800L531 892ZM690 822L710 807L728 894ZM480 899L627 909L775 899L771 914L627 925L480 913Z');
  c.restore();

  fill(belt,`M${519+tsWi} 761H${736-tsWi}V802H${519+tsWi}Z`);
  fill(beltDark,'M606 772L632 784L625 1012L584 995ZM628 783L650 776L665 964L635 975Z');
  fill(beltLight,'M602 773L620 790L598 953L557 944ZM637 784L654 772L680 908L652 917Z');
  fill(beltLight,'M605 759H651L655 777L641 796H620L600 774Z');
  if(ch.inventoryCurse){
    c.save();c.translate(cx,hip);c.scale(1/uScale,1/uScale);drawInventoryCurse(c,false);c.restore();
  }
  c.restore();

  drawArm(1,pose.armA||0);

  c.save();
  upper();
  c.translate(cx,head-(p.neck-tsBase.neck)/uScale/torsoS);
  c.scale(headS/chestS,headS/torsoS);
  c.translate(-cx,-head);
  if((ch.hairType||'spike')==='spike'){
    fill(shade(ch.skin,-.08),'M475 385Q458 392 464 415Q466 429 486 434L494 417ZM779 385Q796 393 790 415Q787 429 768 434L761 417Z');
    const face='M480 354Q499 311 533 283L578 260L627 259L676 260L721 283Q756 312 774 354Q788 417 749 466Q702 526 627 528Q551 526 505 467Q468 421 480 354Z';
    fill(ch.skin,face);
    c.save();c.clip(YUJI68_LINES.get(face));c.fillStyle=mix(ch.skin,'#b17160',.18);c.fillRect(460,255,167,280);c.restore();
    // 以发际线为锚点，只变换发片，不带动脸和咒纹。
    c.save();
    c.translate(cx+(ch.gojoHairX||0)/uScale,277+(ch.gojoHairY==null?0:ch.gojoHairY-.1)/uScale);
    c.scale((ch.gojoHairWidth==null?100:ch.gojoHairWidth)/100,(ch.gojoHairHeight==null?90:ch.gojoHairHeight)/90);
    c.translate(-cx,-277);
    const crown='M477 434L462 399L446 407L457 371Q442 374 427 380Q435 356 446 344Q416 347 395 329Q417 325 428 317Q398 304 387 284Q412 289 437 277Q404 247 399 202Q419 222 451 227Q434 190 471 143Q469 175 486 191Q498 138 542 82Q534 112 549 141L560 105Q584 77 623 55Q609 84 607 106L665 80Q650 99 644 114Q700 92 715 66Q723 89 714 118L758 98Q747 127 732 141L770 146L749 166Q789 157 803 131Q815 164 793 206Q822 208 845 193Q836 219 816 242Q843 249 864 231Q855 270 814 297Q833 311 861 306Q846 330 816 341L834 369L800 364L808 403L790 390L777 433L774 412L777 359Q767 337 754 326H768L731 305L745 295L706 284L723 275L689 277L701 264L653 273L664 255L627 277L589 255L600 273L553 264L565 277L531 275L548 284L509 295L523 305L486 326H498Q488 335 479 357L477 397Z';
    fill(ch.hair,crown);
    c.save();c.clip(YUJI68_LINES.get(crown));
    fill(ch.hairDark,'M398 280L443 307L479 300L493 322L523 305L509 295L548 284L531 275L565 277L553 264L600 273L627 277L653 273L689 277L723 275L706 284L745 295L731 305L768 326H754L802 322L850 324L855 446H395Z');
    fill(mix(ch.hair,'#6c6879',.28),'M399 202Q423 227 464 230L510 227L538 258Q509 247 480 255Q420 252 399 202ZM468 148Q468 177 489 197L515 232Q485 218 471 193Q459 178 468 148ZM489 180Q511 122 542 82Q510 148 547 204Q518 196 489 180ZM560 105Q592 76 622 55Q600 94 612 136L583 156ZM577 184L626 133Q600 198 609 246L585 198L573 221ZM662 142Q718 120 758 98Q730 143 689 163L630 201ZM655 231Q685 180 724 174Q781 164 803 131Q798 177 754 199Q688 195 655 231ZM718 257Q741 230 773 223Q827 256 864 231Q840 268 811 274Q762 245 718 257ZM761 302L781 283Q834 311 861 306Q842 328 811 318L780 303ZM388 285Q424 294 461 258L492 301Q470 292 443 299Q417 309 388 285ZM535 223Q572 228 590 261L561 248ZM654 259Q671 232 713 219L698 242Z');
    c.restore();
    c.restore();
    fill(mark,'M610 289L594 327L611 334L619 355L617 325L606 320ZM644 289L661 327L644 334L636 355L638 325L649 320ZM627 298L634 313L627 328L621 313ZM500 365L515 389L530 397L535 409L508 399ZM754 365L739 389L724 397L719 409L746 399ZM584 401L627 396L670 401L657 413L627 407L597 413ZM483 382L498 405L515 411L523 461L586 492L594 520L578 501L515 465L505 419L491 413ZM771 382L756 405L739 411L731 461L668 492L660 520L676 501L739 465L749 419L763 413ZM605 490L618 491L617 518ZM649 490L636 491L637 518Z');
    if(ch.bun || ch.crest || ch.inventoryCurse){
      c.save();c.translate(cx,365);c.scale(1/uScale,1/uScale);
      const hr=tsBase.headR*.96;
      if(ch.bun) drawBun(c,ch,0,hr);
      if(ch.crest) drawCrest(c,ch,0,hr);
      c.restore();
    }
  }else{
    c.save();
    c.translate(cx,365);
    const gScale=135/tsBase.headR;
    c.scale(gScale,gScale);
    const savedT=T;
    T=Object.assign({},T,{headR:tsBase.headR,neck:0});
    if(ch.hairType==='long'||ch.hairType==='longpony'||ch.hairType==='mane'||ch.hairType==='yukiPart'||ch.hairType==='takadaTails')
      drawHairBack(c,ch,0,tsBase.headR*.96);
    drawHead(c,ch,0);
    if(ch.bun && ch.hairType!=='getoStudent') drawBun(c,ch,0,tsBase.headR*.96*.96);
    T=savedT;
    c.restore();
  }
  if(ch.inventoryCurse){
    c.save();c.translate(cx,hip);c.scale(1/uScale,1/uScale);drawInventoryCurseHead(c);c.restore();
  }
  c.restore();

  c.restore();
}
function drawSukunaVessel2(c,ch,pose){
  if(ch.outfit==='tenShadowsGi'||(ch.tenShadows && ch.outfit==='vesselUniform2')){drawTenShadowsSukuna(c,ch,pose);return;}
  const fill=(color,path)=>drawYuji68Shape(c,color,path);
  const body=referenceBody(c,ch,BASE,470,1119,1626,719);
  const upper=()=>{body.upper();c.translate(470,1119);c.rotate((pose.lean||0)*.55);c.translate(-470,-1119);};
  function arm(side,angle){
    c.save();upper();c.translate(470+side*210,805);c.rotate(-angle);body.arm();c.translate(-50,-50);
    fill(side<0?ch.clothDark:ch.cloth,'M0 0H100V348H0Z');
    fill(side<0?'#201f29':'#353341','M0 0H100V12H0ZM76 118L100 69V330H76Z');
    fill(side<0?shade(ch.skin,-.14):ch.skin,'M0 348H100V410H0Z');
    c.restore();
  }
  c.save();c.scale(.049,.049);c.translate(-470,-1626);
  arm(-1,pose.armB||0);
  drawUniformLegs(c,ch,pose,body,pose.legA||0,pose.legB||0,pose.ap!==undefined);
  c.save();upper();c.translate(470,1119);c.scale(1.07,1.24);c.translate(-627,-818);
  const inset=Math.max(-24,114*Math.tan((ch.vesselWaistAngle==null?5.5:ch.vesselWaistAngle)*Math.PI/180)+(body.waistInset||0)*.52);
  const jacket=GameRender.path(`M526 484Q627 470 728 484L712 524H789V566L${776-inset} 704L776 818H478L${478+inset} 704L465 566V524H542Z`);
  c.clip(jacket);
  c.fillStyle=ch.cloth;c.fill(jacket);
  fill(ch.clothDark,'M526 484L627 499V818H478L501 704L477 524H542ZM704 496L696 538L731 558L712 818H703L721 562L686 543L693 496Z');
  fill('#32303f','M465 524H542L565 544L488 599ZM627 499L706 488L694 533L627 542ZM502 645L700 590L530 655ZM512 754L715 682L709 711ZM576 803L706 761V791Z');
  for(const [x,y] of [[675,514],[699,587]]){
    c.fillStyle=shade(ch.pin,-.27);c.beginPath();c.arc(x,y,14,0,Math.PI*2);c.fill();
    c.fillStyle=ch.pin;c.beginPath();c.arc(x,y-1,11,0,Math.PI*2);c.fill();
    c.fillStyle=shade(ch.pin,.36);c.beginPath();c.arc(x-3,y-5,3,0,Math.PI*2);c.fill();
  }
  c.restore();
  arm(1,pose.armA||0);
  c.save();upper();body.head();c.translate(470,720);c.scale(1.41,1.50);c.translate(-627,-491);
  fill(ch.skin,'M479 343Q465 379 483 425Q521 492 627 492Q732 491 770 422Q786 375 768 343L729 269H523Z');
  fill(shade(ch.skin,-.16),'M478 386Q499 403 510 438Q490 444 478 425ZM776 386Q755 406 744 439Q766 444 778 422Z');
  fill(ch.hair,'M452 446L458 401L423 414L437 379L394 376Q419 359 429 334L382 310L423 287Q399 269 390 222L450 232Q428 211 420 172L482 187Q460 156 468 118Q491 144 529 151Q523 98 550 67L579 123Q602 70 663 52Q648 82 653 125Q703 89 755 72L721 142Q756 139 792 112Q799 145 778 176L850 165Q855 196 820 225L876 236L831 283L876 305L820 333L856 376L814 379L827 414L802 401L804 446L776 426L779 379L748 419L756 357L729 323L744 325L707 298L721 292L673 289L683 278L649 286L656 276L629 290L603 275L611 286L576 278L587 290L541 292L554 298L515 325L529 323L500 359L508 422L479 384L478 427Z');
  fill(ch.hairDark,'M427 335L477 297L455 352L498 314L521 294L581 275L603 280L590 235L624 269L640 184L642 242L671 213L649 271L717 242L673 279L731 286L784 326L797 366L766 337L755 357L729 323L707 298L673 289L649 286L629 290L603 275L576 278L587 290L541 292L515 325L500 359L508 422L479 384L455 418Z');
  fill(shade(ch.hair,.36),'M424 175Q471 198 517 206L458 208ZM472 121Q502 150 566 185L500 177ZM550 70Q540 111 563 151Q527 120 535 102ZM590 109Q614 73 659 55Q607 92 613 159ZM664 115L749 75Q717 127 649 153ZM737 146L789 114Q775 146 755 165L699 173ZM773 176L846 168Q814 200 786 206L751 199ZM822 232L872 237L814 255L786 250ZM480 269Q514 217 555 239Q522 242 480 269ZM576 163Q623 201 609 241ZM645 231Q654 201 688 184L665 214ZM709 239Q742 227 786 230L751 241L771 257Z');
  fill(ch.marks,'M617 296L599 333L621 361L610 330ZM642 296L660 333L638 361L649 330ZM629 309L635 328L629 342L624 328ZM521 374L574 398L546 395ZM516 391L569 417L540 411ZM516 409L562 431L537 427ZM738 374L684 398L713 395ZM743 391L691 417L722 411ZM742 409L698 431L723 427ZM535 435L555 459L595 466L605 482L584 472L548 463ZM723 435L705 463L669 473L654 482L664 466L702 459ZM607 466L619 466L621 490ZM640 466H652L637 490Z');
  c.restore();c.restore();
}
function drawSukunaVesselReference(c,ch,pose){
  const body=referenceBody(c,ch,{headR:11.4,neck:1,torso:21.2,leg:20.2,chest:22.8,hip:20.8,armW:7.1,armL:14,legW:10.2},470,1200,1632,699);
  const paint=(color,path)=>{c.fillStyle=color;c.fill(GameRender.path(path));};
  const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const light=ch.lowerLight||ch.lower;
  const upper=()=>{
    body.upper();
    c.translate(470,1200);c.rotate(pose.lean||0);c.translate(-470,-1200);
  };
  const arm=(side,angle)=>{
    c.save();c.translate(side<0?263:663,758);c.rotate(-angle);body.arm();c.scale(side,1);
    rect(side<0?shade(ch.cloth,-.18):shade(light,.39),-15,-16,150,280);
    rect(ch.cloth,-1,218,136,23);
    rect(ch.skin,0,241,side<0?109:124,118);
    rect(shade(ch.skin,-.23),0,359,side<0?109:124,108);
    c.restore();
  };
  c.save();c.scale(.039,.039);c.translate(-470,-1632);
  c.save();upper();arm(-1,pose.armB||0);c.restore();
  for(const side of [-1,1]){
    const x=side<0?246:479,pivot=x+108;
    c.save();body.leg(side,pivot);c.translate(pivot,1200);
    c.rotate(-(side<0?pose.legB||0:pose.legA||0));c.translate(-pivot,-1200);
    rect(side<0?shade(ch.lower,-.16):light,x,1180,215,452);
    rect(side<0?shade(ch.lower,.22):shade(light,-.48),side<0?389:479,1195,side<0?72:70,437);
    if(side>0) rect(shade(light,.44),626,1195,68,437);
    c.restore();
  }
  upper();
  const waist=Math.round(Math.tan((ch.vesselWaistAngle||0)*Math.PI/180)*90+(body.waistInset||0)*.62);
  paint(ch.cloth,'M263 742H677V1015L'+(663-waist)+' 1082L677 1200H250L'+(263+waist)+' 1082L263 1015Z');
  rect(light,529,742,134,458);
  rect(mix(ch.cloth,light,.46),426,851,103,349);
  rect(shade(ch.cloth,-.19),263,742,295,110);
  c.fillStyle=shade(light,.25);c.beginPath();c.arc(470,940,24,0,Math.PI*2);c.fill();
  rect(shade(ch.cloth,.13),263,1015,400,20);
  rect(shade(ch.cloth,-.33),263,1035,400,43);
  rect('rgba(3,7,15,.38)',263,1127,400,73);
  rect(ch.clothDark,340,698,259,92);
  for(const y of [725,767]){
    c.fillStyle=ch.pin;c.beginPath();c.arc(549,y,14,0,Math.PI*2);c.fill();
  }
  c.save();body.head();
  paint(ch.hairDark,'M177 532L197 456 98 335 208 328 178 222 362 246 471 46 579 246 759 222 730 328 840 335 744 456 764 532 713 542 677 574 263 574 225 542Z');
  paint(ch.skin,'M253 389H687V533C687 622 596 695 540 698L400 698C332 685 253 617 253 533Z');
  paint(ch.marks,'M470 388L479 404V430L471 455 463 430V403ZM444 394L425 435 455 470V445L439 429ZM498 394L518 435 487 470V445L503 429ZM458 508H483V556H458ZM277 552H353V567H277ZM588 552H664V567H588ZM361 646L430 664 436 689H423L416 675 370 663ZM580 646L512 664 506 689H519L526 675 572 663ZM460 664H482V687H460Z');
  paint(ch.hair,'M106 438L200 378 122 261 247 264 228 101 342 165 380 14 470 141 560 14 599 165 712 101 692 264 817 261 739 378 834 438 751 508 687 457 663 438 644 403H586L604 370 532 391 546 360 470 377 395 360 409 391 337 370 355 403H298L278 438 253 457 189 508Z');
  c.restore();
  arm(1,pose.armA||0);
  c.restore();
}
function yutaSwordPose(progress) {
  return {
    armA: track(progress, [[0,0],[.20,1.18],[.51,.39],[.69,.22],[1,0]]),
    armB: track(progress, [[0,0],[.20,-.16],[.51,-.31],[1,0]]),
    yutaWrist: track(progress, [[0,0],[.20,.48],[.51,1.15],[.69,.83],[1,0]]),
    lean: track(progress, [[0,0],[.20,-.05],[.51,.10],[1,0]]),
    lunge: track(progress, [[0,0],[.20,-.6],[.51,2.3],[1,0]])
  };
}
// 握点固定；刀柄只往柄尾伸长，刀身从刀镡前端伸长。
function drawYutaKatana(c,ch,fill){
  const grip=(ch.yutaKatanaGripLength==null?100:ch.yutaKatanaGripLength)/100;
  const blade=(ch.yutaKatanaBladeLength==null?100:ch.yutaKatanaBladeLength)/100;
  // 只沿刀身纵轴翻面，让亮刃朝外；不改变握点、刀尖方向或挥砍轨迹。
  c.save();c.translate(0,4.4);c.scale(-1,blade);
  fill('#adb9c9','M-1.7 0H1.58Q1.47 18 .03 31L-2.35 35.7Q-1.7 18-1.7 0Z');
  fill('#f5f7fb','M-1.7 0H-.64Q-.56 18-1.56 31L-2.35 35.7Q-1.7 18-1.7 0Z');
  fill('#78879e','M.53 0H1.58Q1.47 18 .03 31L-2.35 35.7-.99 30.7Q.59 14 .53 0Z');
  c.restore();
  c.save();c.translate(0,3);c.scale(1,grip);c.translate(0,-3);
  fill('#252b38','M-1.45-9.2L-1-9.85H1.02L1.45-9.2V3.25H-1.45Z');
  fill('#c1bcb6','M0-8.6L.92-7.25 0-5.9-.92-7.25ZM0-5.3L.92-3.95 0-2.6-.92-3.95ZM0-2L.92-.65 0 .7-.92-.65Z');
  fill('#68707b','M-1.45-9.2L-1-9.85H1.02L1.45-9.2V-8.7H-1.45Z');
  c.restore();
  fill('#a88c54','M-1.65 4H1.63L1.55 6.5H-1.65Z');
  fill('#353a45','M-3.55 3.1L-2.85 2.6H2.85L3.55 3.1V4L2.82 4.43H-2.82L-3.55 4Z');
  fill('#ad9364','M-3.55 3.1L-2.85 2.6H2.85L3.55 3.1V3.43H-3.55Z');
}
function drawYutaReference(c,ch,hipY,headY,lean,legA,legB,pose){
  const fill=(color,path)=>drawYuji68Shape(c,color,path);
  const cloth=ch.cloth, dark=ch.clothDark, skin=ch.skin;
  const swing = pose.tojiBladeAngle == null && pose.yutaWrist === undefined && pose.ap > 0 ? yutaSwordPose(pose.ap) : pose;
  const swordArm = swing.armA || 0;
  const swordWrist = swing.tojiBladeAngle == null ? -2.48 + (swing.yutaWrist || 0) : swing.tojiBladeAngle+swordArm;
  const sx=T.chest/360, sy=T.torso/375;
  const arm=(side,angle)=>{
    c.save();const x=side<0?278:712;
    c.translate(0,hipY);c.rotate(lean);c.scale(sx,sy);c.translate(-495,-1093);
    c.translate(x,753);c.rotate(-angle);c.translate(-x,-753);
    if(side<0){c.translate(990,0);c.scale(-1,1);}
    const sleeve=side<0?shade(cloth,-.17):cloth;
    fill(side<0?shade(skin,-.06):skin,'M663 1066H766V1183H663Z');
    fill(shade(skin,-.18),'M663 1083H766V1109H663Z');
    fill(sleeve,'M659 735H752L790 956L804 997L770 1054H658L646 994L656 938L641 880Z');
    fill(dark,'M674 775L668 927L710 862Q692 935 658 976L663 1012L707 997L776 1014L800 1008L770 1054H658L646 993L656 938L640 883Z');
    fill(shade(sleeve,-.05),'M659 1052H770V1093H659Z');
    if(side>0 && ch.weapon==='katana'){
      const size=(ch.yutaKatanaSize==null?100:ch.yutaKatanaSize)/100;
      c.save();c.translate(714,1157);c.scale(1/sx,1/sy);
      c.translate(ch.yutaKatanaOffsetX||0,ch.yutaKatanaOffsetY||0);
      c.rotate(swordWrist+(ch.yutaKatanaTilt||0)*Math.PI/180);c.scale(size,size);
      drawYutaKatana(c,ch,fill);
      c.restore();
      fill(skin,'M705 1134H723V1175H705Z');
    }
    c.restore();
  };
  arm(-1,pose.armB||0);
  c.save();c.translate(0,hipY);c.scale(T.hip/350,T.leg/407);c.translate(-495,-1093);
  fill(ch.lower,'M334 1089H656V1188L512 1193L495 1170L478 1193L334 1188Z');
  fill(shade(ch.lower,-.21),'M334 1089H495V1170L478 1193L334 1188Z');
  c.restore();
  for(const side of [-1,1]){
    const sx=T.hip/350;
    c.save();
    const legPivotY=hipY+T.leg*62/407;
    c.beginPath();c.rect(-120,legPivotY,240,160);c.clip();
    const lift=(pose[side<0?'gojoLiftB':'gojoLiftA']||0)*.049;
    c.translate(side*T.hipSpread,legPivotY-lift);const legAngle=side<0?legB:legA;
    c.rotate(Math.abs(legAngle)>.025?-legAngle*.84:0);
    c.scale(side*sx,T.leg/407);c.translate(-495-T.hipSpread/sx,-1155);
    fill(side<0?shade(ch.lower,-.13):ch.lower,'M503 1087H657V1272L654 1295L657 1327V1430L615 1445L515 1438Z');
    fill(shade(ch.lower,-.23),'M507 1095H532L536 1273L553 1308L532 1311L544 1345L546 1404L565 1439L515 1438Z M547 1291Q597 1299 654 1273L655 1298L632 1315L637 1325L583 1321L610 1312Z');
    if(ch.shoe!=='none'){
      fill(ch.shoeColor,'M522 1480Q522 1454 552 1440L561 1427Q579 1412 607.5 1412Q636 1412 654 1427L663 1440Q693 1454 693 1480V1499H522Z');
      fill(dark,'M543 1452Q562 1427 607.5 1427Q653 1427 672 1452L662 1459Q639 1441 607.5 1441Q576 1441 553 1459Z');
      fill(ch.soleColor,'M522 1483H693V1500H522Z');
      fill('#834647','M522 1484H693V1489H522Z');
    }
    c.restore();
  }
  c.save();c.translate(0,hipY);c.rotate(lean);

  c.scale(sx,sy);c.translate(-495,-1093);

  fill(shade(skin,-.16),'M434 650H557V695H434Z');
  const jacket='M390 668Q413 654 495 654Q570 654 601 668L598 717L673 736L654 940L660 1093H330L314 962L319 850L308 745L391 718Z';
  fill(cloth,jacket);
  c.save();c.clip(YUJI68_LINES.get(jacket));c.fillStyle='rgba(81,85,103,.09)';c.fillRect(302,655,193,441);c.restore();
  fill(dark,'M390 668Q435 655 492 656L494 685Q443 684 390 676ZM557 658Q584 661 601 668L557 687ZM391 675Q420 683 439 686Q406 690 411 705Q440 729 495 736Q535 737 557 727L560 683L566 684L564 725Q580 719 600 699L598 718L567 739L633 769L642 773L620 990L625 1045L660 1052L626 1057L616 1050L612 992L634 774L561 733Q530 742 495 742Q449 740 407 730L317 752L308 744L391 717Z');
  fill(dark,'M319 780Q362 837 397 902Q380 958 346 995L391 1035Q497 1054 627 1052Q523 1060 410 1076L427 1092H331L313 965L320 910ZM395 1003Q464 1000 612 940L575 980Q539 995 496 1011Q450 1016 395 1003Z');
  for(const [x,y] of [[542,711],[615,787]]){
    c.fillStyle=shade(ch.pin,-.31);c.beginPath();c.arc(x,y,13,0,Math.PI*2);c.fill();
    c.fillStyle=ch.pin;c.beginPath();c.arc(x+1,y-2,9,0,Math.PI*2);c.fill();
    c.fillStyle=shade(ch.pin,.44);c.beginPath();c.arc(x+4,y-6,3,0,Math.PI*2);c.fill();
  }
  c.save();c.translate(495,1093);
  const tieSwing=pose.ap>0?0:Math.max(-.09,Math.min(.09,(legA-legB)*.07));
  c.rotate(tieSwing);c.translate(-495,-1093);
  fill('#d9dce3','M482 1092H513L531 1155L520 1164L510 1149L522 1188L508 1194H480L470 1187L478 1150L473 1164L460 1154Z');
  fill('#f7f7f8','M488 1099L480 1154L471 1157ZM501 1099L513 1150L525 1155ZM491 1130L486 1189L501 1193V1130Z');
  c.restore();
  c.restore();
  arm(1,swordArm);
  c.save();c.translate(0,hipY);c.rotate(lean);c.translate(0,headY);
  c.scale(T.headR/235,T.headR/235);c.translate(-495,-460);
  fill(ch.hairDark,'M208 463Q230 415 234 336Q239 233 346 164Q369 148 407 155Q446 88 535 111Q682 127 736 248Q775 319 768 458L752 415Q752 477 722 530L716 491Q708 536 674 572L639 581H330Q282 559 260 495L258 532Q237 498 237 432Q223 456 208 463Z');
  const face='M495 251C610 251 697 348 700 465C703 579 615 669 495 669C373 668 290 578 292 466C294 347 371 252 495 251Z';
  fill(skin,face);
  c.save();c.clip(YUJI68_LINES.get(face));c.fillStyle='rgba(111,74,66,.12)';c.fillRect(285,247,210,427);c.restore();
  fill(ch.hair,'M212 457Q230 411 234 333Q243 235 346 165Q373 147 407 155Q442 93 495 107Q600 111 673 172Q739 230 759 326Q770 392 767 457Q758 421 742 386Q744 476 722 530Q727 502 716 464Q717 522 675 573Q685 533 683 498Q675 537 648 565Q670 494 638 409Q649 476 625 534Q635 444 569 317Q529 299 502 306L515 298L479 304L487 295L450 309L453 298Q428 305 426 313Q380 314 352 343Q309 443 339 552Q296 514 299 429Q278 480 301 539Q268 521 258 489L257 525Q235 488 239 431Q224 450 212 457Z');
  fill(ch.hairDark,'M400 162Q419 123 468 109Q427 143 417 177Q438 154 463 149Q418 177 415 230Q428 207 461 197Q421 225 421 287Q436 251 496 240Q565 276 598 351Q545 292 503 301L450 309L426 313Q377 320 352 342L375 315Q399 296 418 296Q388 260 395 226Q368 208 331 235Q369 201 402 215Q397 194 359 179Q390 178 401 190Z M572 201Q714 281 741 424L722 530Q730 436 685 342Q648 268 572 201ZM603 315Q680 421 678 545L648 565Q675 505 637 413Z M345 274Q305 327 297 430Q289 484 307 541Q263 501 270 420Q265 454 246 476Q245 392 274 339Q300 300 345 274Z');
  fill(shade(ch.hair,.27),'M535 232L584 250L574 219L635 290L599 261L606 276L582 262L607 307ZM649 220L689 246L674 211L718 263L699 252L708 284ZM666 193L697 218L721 261L690 228Z');
  c.restore();
}
function tojiOverheadPose(ap){
  const k=points=>track(ap,points);
  return {
    ap,
    armA:k([[0,0],[.30,3.22,easeOut],[.42,3.16],[.55,1.08,easeIn],[.65,.57,easeOut],[.76,.52],[1,0]]),
    tojiBladeAngle:k([[0,-2.48],[.30,-3.51,easeOut],[.42,-3.46],[.55,-1.54,easeIn],[.65,-.72,easeOut],[.76,-.72],[1,-2.48]]),
    armB:k([[0,0],[.42,-.31],[.60,-.51],[1,0]]),
    lean:k([[0,0],[.42,-.11],[.60,.19],[.75,.16],[1,0]]),
    lunge:k([[0,0],[.42,-.8],[.58,3.2,easeIn],[.75,3.2],[1,0]]),
    bob:k([[0,0],[.42,-.4],[.61,.9],[1,0]]),
    legA:k([[0,0],[.42,-.08],[.60,.23],[1,0]]),
    legB:k([[0,0],[.42,.11],[.60,-.18],[1,0]])
  };
}
function miwaSwordPose(ap){
  const armA=track(ap,[[0,1.05],[.31,3.48,easeOut],[.43,3.39],[.56,.96,easeIn],[.62,.62,easeOut],[.72,.60],[1,1.05]]);
  const bladeAngle=track(ap,[[0,3.13],[.31,1.92],[.43,1.87],[.56,3.58,easeIn],[.62,3.98,easeOut],[.72,3.98],[1,3.13]]);
  return {
    ap, armA, miwaDrawn:true, miwaBladeAngle:bladeAngle+armA*.72,
    armB:track(ap,[[0,-.08],[.43,-.28],[.60,.34],[1,-.08]]),
    lean:track(ap,[[0,0],[.43,-.09],[.58,.22,easeIn],[.69,.16],[1,0]]),
    lunge:track(ap,[[0,0],[.43,-1],[.58,4.5,easeIn],[.71,4.5],[1,0]]),
    bob:track(ap,[[0,0],[.43,-.6],[.58,1.6],[.69,1.6],[1,0]]),
    legA:track(ap,[[0,.05],[.43,.08],[.59,.32],[1,.05]]),
    legB:track(ap,[[0,-.05],[.43,-.12],[.59,-.23],[1,-.05]])
  };
}
function drawMiwaReference(c,ch,hipY,headY,lean,legA,legB,pose){
  const fill=(color,path)=>drawYuji68Shape(c,color,path);
  const skin=ch.skin, hair=ch.hair, dark=ch.hairDark, suit=ch.cloth, pants=ch.lower||suit;
  const yukata=ch.outfit==='miwaCatYukata';
  const swim=ch.outfit==='miwaSwimsuit';
  const fabric=(reference,delta)=>suit==='#313142'?reference:shade(suit,delta);
  const trouserTone=(reference,delta)=>pants==='#303140'?reference:shade(pants,delta);
  const drawn=pose.miwaDrawn!=null ? pose.miwaDrawn : (pose.ap>0);
  const raisedGuard=drawn && ch.weapon==='katana' && pose.miwaBladeAngle==null;
  const swordArm=raisedGuard ? .42+(pose.armA||0)*.25 : (pose.armA||0);
  const floral=(outline,clusters)=>{
    c.save();c.clip(YUJI68_LINES.get(outline));
    for(const [x,y,size] of clusters){
      c.save();c.translate(x,y);c.scale(size,size);
      fill('#748888','M-14 10Q-40 23-43 50Q-14 42-9 22ZM17 4Q40-17 51-7Q42 15 23 18ZM5 20Q29 33 24 54Q3 41 1 23Z');
      for(const [dx,dy,color] of [[-17,3,'#b8a4c7'],[12,-11,'#cbb6d5'],[21,14,'#c0aed0'],[-8,20,'#dfcbdc'],[-2,-5,'#efdbe5']]){
        c.save();c.translate(dx,dy);
        fill(color,'M0-4Q-14-16-16-4Q-18 2-8 5Q-17 15-7 18Q-2 21 3 12Q12 21 17 12Q20 5 11 1Q16-11 8-13Q2-15 0-4Z');
        fill('#f3e3ab','M-2 1H3V6H-2Z');c.restore();
      }
      c.restore();
    }
    c.restore();
  };
  const upper=()=>{
    c.translate(0,hipY);c.rotate(lean);c.scale(T.chest/326,T.torso/382);c.translate(-494,-1073);
  };
  const head=()=>{
    c.translate(0,hipY);c.rotate(lean);c.translate(0,headY);
    c.scale(T.headR/218,T.headR/218);c.translate(-494,-460);
  };
  const hilt=()=>{
    fill('#61322e','M714 1117H837Q847 1117 847 1128V1144Q847 1153 837 1153H714Z');
    fill('#403c3b','M696 1107Q697 1100 705 1100H716Q725 1101 725 1111V1161Q725 1170 717 1170H704Q697 1170 696 1161Z');
    for(let x=735;x<836;x+=15) fill('#d6c8bc','M'+x+' 1124l6 9-6 9-6-9Z');
  };
  c.save();head();
  fill(dark,'M254 467C254 304 358 177 494 173C631 174 727 302 726 462C725 608 745 751 754 886Q760 981 722 1052Q735 1015 735 957Q721 1043 687 1083Q676 1078 652 1065L335 1065Q315 1080 305 1081Q256 1040 252 956Q245 1008 263 1058Q213 995 232 865Q252 706 254 467Z');
  fill(shade(dark,-.26),'M305 467H678L690 965L641 1052H331Q300 993 301 912Z');
  fill(hair,'M655 560Q686 694 693 837Q698 925 682 994L664 962ZM719 526Q720 680 745 862Q754 935 726 979Q739 912 714 809Z');
  c.restore();
  c.save();upper();
  if(ch.weapon==='katana'){
    fill('#49352e','M151 1116H694V1155H151Q142 1154 142 1145V1127Q142 1117 151 1116Z');
    fill('#665044','M164 1120H686V1126H164Z');
    fill('#aa965e','M153 1116H165V1155H153Q142 1155 142 1144V1127Q142 1116 153 1116Z');
    fill('#674666','M681 1111H699V1156H681Z');
    if(!drawn) hilt();
  }
  c.restore();
  const arm=(side,angle,weaponOnly=false)=>{
    c.save();upper();const x=side<0?365:624;
    c.translate(x,744);c.rotate(-angle*.72);c.translate(-x,-744);
    if(side<0){c.translate(989,0);c.scale(-1,1);}
    const width=T.armW/4.7;
    const length=T.armL/BASE.armL;
    c.translate(623,744);c.scale(width,length);c.translate(-623,-744);
    if (!weaponOnly && yukata) {
      fill(skin,'M652 1024H690V1118Q682 1131 665 1125L657 1110Z');
      const sleeve='M623 733L673 736Q700 765 709 849L744 1063Q722 1098 681 1094L634 1045L612 868Z';
      fill(shade(suit,side<0?-.14:-.035),sleeve);
      fill(shade(suit,-.28),'M615 832L647 1027Q690 1071 739 1059L744 1063Q722 1098 681 1094L634 1045Z');
      floral(sleeve,[[666,762,1],[707,911,.87],[678,1021,1.10],[738,1057,.64]]);
    } else if (!weaponOnly && swim) {
      fill(side<0?shade(skin,-.08):skin,'M622 742Q622 737 628 737H687Q693 737 693 742V1105H682V1139H629V1105H622Z');
      fill(shade(skin,side<0?-.16:-.07),'M622 748H635V1104H622Z');
      fill(shade(skin,side<0?-.11:-.055),'M629 1105H682V1114H629Z');
      fill(shade(skin,side<0?.01:.12),'M625 738H689V747H625Z');
    } else if (!weaponOnly) {
      fill(side<0?fabric('#2c2c3b',-.10):fabric('#313040',0),'M622 739Q622 736 626 736H688Q693 736 693 741V1100H622Z');
      fill(shade(suit,-.20),'M622 748H630V1100H622Z');
      fill(shade(suit,.08),'M624 737H691V747H624Z');
      fill(skin,'M629 1099H682V1135Q682 1139 678 1139H633Q629 1139 629 1135Z');
      fill(shade(skin,-.09),'M629 1099H682V1105H629Z');
    }
    if(weaponOnly && side>0 && drawn && ch.weapon==='katana'){
      c.translate(655,1123);c.scale(1/width,1/length);
      // 持刀待机刀尖朝外上方；挥刀的显式刀角不变。
      c.rotate(raisedGuard ? 2.31+angle*.72 : pose.miwaBladeAngle);c.translate(-778,-1135);
      c.save();c.translate(0,2270);c.scale(1,-1);
      fill('#a1adb9','M696 1116Q379 1124 146 1107Q176 1144 247 1147L696 1140Z');
      fill('#e1e8ee','M146 1107Q379 1124 696 1116V1125L250 1128Q187 1125 146 1107Z');
      c.restore();
      hilt();
    }
    c.restore();
  };
  if (drawn && ch.weapon==='katana') arm(1,swordArm,true);
  arm(-1,pose.armB||0);
  const sx=T.hip/333, sy=T.leg/439;
  c.save();c.translate(0,hipY);c.scale(sx,sy);c.translate(-494,-1073);
  fill(swim?skin:shade(pants,-.28),'M365 1060H624V1160L500 1171L493 1165L487 1171L366 1160Z');c.restore();
  for(const side of [-1,1]){
    c.save();c.translate(side*T.hipSpread,hipY+60*sy);c.rotate(-(side<0?legB:legA)*(yukata?.13:.32));
    c.scale(side*sx,sy);c.translate(-494-T.hipSpread/sx,-1133);
    const legWidth=T.legW/7.6;
    c.save();c.translate(497,0);c.scale(legWidth,1);c.translate(-497,0);
    if(yukata){
      c.restore();
      fill(skin,'M516 1325H618V1483H516Z');
      fill('#262634','M507 1481Q507 1470 520 1470H623Q636 1470 636 1482V1512H507Z');
      fill(skin,'M518 1474H625V1488H518Z');
      fill('#56648f','M517 1485L535 1473L568 1483L602 1473L626 1484L622 1490L568 1487L520 1490Z');
    } else if(swim){
      fill(side<0?shade(skin,-.085):skin,'M497 1081L624 1085V1467H505Z');
      fill(shade(skin,side<0?-.14:-.085),'M499 1094L515 1106L521 1459H505Z');
      fill(shade(skin,side<0?-.025:.075),'M556 1117L616 1102V1459H561Z');
      if(side>0){
        fill(shade(suit,-.17),'M500 1186Q559 1197 624 1186V1210Q560 1222 500 1210Z');
        fill(shade(suit,.22),'M501 1187Q560 1197 623 1187V1192Q560 1203 501 1193Z');
        fill('#acbdcf','M589 1197Q592 1199 589 1202Q586 1201 586 1199Z');
      }
      c.restore();c.translate(71*(legWidth-1),0);
      fill(side<0?shade(skin,-.02):shade(skin,.10),'M507 1460H630Q639 1460 639 1468V1505Q639 1513 632 1513H508Q502 1513 502 1507V1467Q502 1460 507 1460Z');
    } else {
    fill(side<0?trouserTone('#2f2f3f',-.02):trouserTone('#383a4f',.13),'M497 1081L625 1084L628 1429Q625 1434 617 1434H505Z');
    if(side<0){
      // The left leg is mirrored, so the larger coordinates are on its outer side.
      fill(trouserTone('#292835',-.15),'M558 1082L625 1084L628 1429Q625 1434 617 1434H566Z');
    } else {
      fill(trouserTone('#2c2c3c',-.09),'M497 1081L561 1083V1434H505Z');
    }
    c.restore();c.translate(71*(legWidth-1),0);
    if(ch.shoe!=='none'){
      fill(shade(ch.shoeColor,-.23),'M514 1431H623V1455L644 1479V1509Q644 1512 640 1512H510Q506 1512 506 1509V1480L526 1455Z');
      fill(ch.soleColor,'M507 1497H643V1511H507Z');
      fill(ch.shoeColor,'M546 1436H602Q608 1436 608 1443V1457L544 1458V1443Q544 1438 546 1436ZM530 1469Q567 1450 613 1465L633 1483L634 1497H517V1484Z');
      fill(shade(ch.shoeColor,.23),'M537 1465Q575 1456 612 1465L605 1468Q574 1463 542 1469Z');
    }
    }
    c.restore();
  }
  c.save();upper();
  fill(shade(skin,-.13),'M446 658H542V702L494 724L446 698Z');
  if(yukata){
    c.restore();
    c.save();c.translate(0,hipY);c.rotate(lean*.55);
    c.scale(T.hip/333,T.leg/439);c.translate(-494,-1073);
    const opening=Math.min(70,Math.round(Math.abs(Math.sin(legA)-Math.sin(legB))*48));
    const robe='M370 998H616L'+(644+opening)+' 1430Q568 1450 '+(494+opening)+' 1445L494 '+(1445-opening*.85)+'L'+(494-opening)+' 1445Q422 1453 '+(345-opening)+' 1430Z';
    fill(suit,robe);
    c.save();c.clip(YUJI68_LINES.get(robe));
    fill(shade(suit,-.19),'M370 998H495L480 1455H300Z');
    fill(shade(suit,-.13),'M505 1054L527 1073L552 1444L535 1446Z');
    c.restore();
    floral(robe,[[370,1090,.85],[551,1141,1.05],[418,1226,1.08],[590,1322,1.07],[385,1393,.94],[538,1425,.76]]);
    c.restore();
    c.save();upper();
    const bodice='M361 736Q395 716 430 705L447 692L494 754L542 692L561 705Q596 716 628 736Q613 815 598 865Q590 923 611 1018Q495 1049 377 1018Q396 928 389 868Q374 817 361 736Z';
    fill(suit,bodice);
    c.save();c.clip(YUJI68_LINES.get(bodice));
    fill(shade(suit,-.18),'M354 730L431 705L530 818L453 931L377 1025L360 935Z');
    fill(shade(suit,.08),'M494 781Q559 791 599 750L593 811Q563 836 523 834Z');
    c.restore();
    floral(bodice,[[394,747,.86],[585,759,1.07],[554,858,.84],[414,970,.86],[602,1009,.7]]);
    fill('#eee4d5','M438 706L493 778L542 698L551 705L460 856L447 854L487 788L429 713Z');
    c.save();c.translate(0,42);
    fill('#a78348','M388 845Q496 830 602 845L606 956Q494 967 383 956Z');
    fill(ch.accent,'M390 852Q496 836 600 852L602 949Q494 959 387 949Z');
    c.strokeStyle=shade(ch.accent,.28);c.lineWidth=2;
    for(let x=411;x<598;x+=27){c.beginPath();c.moveTo(x,861);c.lineTo(x+10,875);c.lineTo(x,889);c.lineTo(x-10,875);c.closePath();c.stroke();}
    fill('#54577a','M387 905Q495 896 603 905V912Q495 902 386 912Z');
    c.strokeStyle='#54577a';c.lineWidth=4;c.beginPath();
    c.ellipse(482,906,12,7,-.25,0,Math.PI*2);c.ellipse(507,906,12,7,.25,0,Math.PI*2);
    c.moveTo(494,907);c.quadraticCurveTo(486,923,492,942);c.moveTo(495,908);c.quadraticCurveTo(505,927,501,942);c.stroke();c.restore();
  } else if(swim){
    fill(skin,'M446 661H542V708L623 737L614 844H375L365 737L446 708Z');
    fill(shade(skin,-.09),'M446 661H494V768L382 827L367 736L446 708Z');
    fill(shade(skin,-.18),'M446 661H542V688Q494 707 446 688Z');
    const swimsuit='M411 719L434 711Q441 754 494 759Q544 755 555 711L577 719Q565 752 593 789Q622 830 604 878Q579 938 584 962L614 1047Q554 1088 502 1150H487Q432 1088 374 1047L401 962Q407 939 383 878Q364 832 391 790Q414 758 411 719Z';
    fill(suit,swimsuit);
    c.save();c.clip(YUJI68_LINES.get(swimsuit));
    c.fillStyle='rgba(9,14,34,.16)';c.fillRect(365,705,129,454);
    fill(shade(suit,-.22),'M374 821Q421 848 494 837Q577 848 613 820L610 864Q586 886 551 878Q493 857 440 875Q406 884 377 863Z');
    fill('#e5e7ed','M440 744Q388 788 385 828Q382 850 401 885Q431 940 419 978Q400 1035 401 1068L415 1078Q413 1043 430 983Q445 938 412 879Q396 849 399 828Q404 792 447 751ZM548 744Q601 788 604 828Q607 850 588 885Q558 940 570 978Q589 1035 588 1068L574 1078Q576 1043 559 983Q544 938 577 879Q593 849 590 828Q585 792 541 751Z');
    c.restore();
  } else {
  const jacket='M364 729L432 706L445 689L494 713L544 688L558 706L625 729L609 858L597 935L624 1091L523 1103L494 1030L464 1103L365 1091L393 934L380 864Z';
  fill(suit,jacket);
  c.save();c.clip(YUJI68_LINES.get(jacket));
  fill(fabric('#292837',-.12),'M355 690H494V1110H355Z');
  fill(fabric('#36394c',.10),'M365 729L435 701L494 820V844H411Q387 844 381 835L393 811L374 832Z');
  fill(fabric('#434862',.24),'M554 701L625 729L615 832L591 787L606 830Q610 844 580 844H494V820Z');
  fill(fabric('#292736',-.13),'M376 831Q385 844 411 844H494V899L416 906L394 943L390 908Z');
  fill(fabric('#1d1c26',-.28),'M375 831L416 905L393 944L387 906Z');
  fill(fabric('#292736',-.13),'M494 902L514 870L579 886Q591 886 599 872L617 834L596 943L494 919Z');
  fill(fabric('#1e1d2a',-.27),'M364 1090L464 1102L494 1030L523 1102L625 1089V1111H361Z');
  c.restore();
  fill(ch.shirt,'M446 685Q464 700 494 713Q524 701 543 685L554 704L528 765L494 806L460 765L436 704Z');
  fill('#a4a1aa','M470 731L475 736L457 753L454 748ZM515 731L534 748L530 753L511 737Z');
  fill(ch.tie,'M494 712L515 729L506 750L515 790L494 819L472 790L482 750L473 729Z');
  fill(fabric('#252633',-.24),'M437 697L387 748L421 752L406 765L494 820L462 777Z');
  fill(fabric('#2c2b3a',-.11),'M550 697L602 748L568 752L583 765L494 820L526 777Z');
  fill(fabric('#1e1e2a',-.30),'M484 910L491 897V1014L487 1009ZM396 996H454V1012H396ZM535 996H594V1012H535Z');
  fill(fabric('#303042',.03),'M399 999H451V1008H399ZM538 999H590V1008H538Z');
  for(const y of [925,986]){
    c.fillStyle=shade(ch.jacketButtons,-.34);c.beginPath();c.arc(505,y+1,11,0,Math.PI*2);c.fill();
    c.fillStyle=ch.jacketButtons;c.beginPath();c.arc(505,y,9,0,Math.PI*2);c.fill();
  }
  }
  c.restore();
  c.save();head();
  if(yukata){
    for(const side of [-1,1]){
      c.save();c.translate(494,0);c.scale(side,1);
      const size = (ch.miwaEarSize==null ? 100 : ch.miwaEarSize) / 100;
      c.translate(126+(ch.miwaEarX || 0),263+(ch.miwaEarY || 0));
      c.rotate(-.23+(ch.miwaEarAngle || 0)*Math.PI/180);
      c.scale(1.16*size,1.25*size);c.translate(-147,-257);
      fill(hair,'M120 244Q145 197 204 156Q215 156 215 168L207 282Q169 302 120 244Z');
      fill('#c891a0','M154 241L201 177L195 267Z');
      fill('#f3dce4','M147 251L162 233L169 243L176 225L184 232L194 222L193 269Z');
      c.restore();
    }
  }
  const face='M494 264C596 264 668 363 667 474C664 590 602 674 494 678C395 676 323 611 321 498C318 373 389 264 494 264Z';
  fill(skin,face);
  c.save();c.clip(YUJI68_LINES.get(face));c.fillStyle='rgba(154,89,65,.095)';c.fillRect(317,264,177,418);c.restore();
  const front='M254 467C254 315 357 176 494 173C624 173 719 293 726 446Q731 563 680 613L619 639Q653 604 645 487Q638 510 625 533Q638 408 590 346L589 383L469 433V346L458 438L436 444V389L416 452L365 477L362 448L352 482L343 485Q347 575 362 615Q332 588 319 521Q324 661 345 775L374 915L351 829L362 928Q332 833 313 730L306 590L313 753Q275 669 265 565Z';
  fill(hair,front);
  c.save();c.clip(YUJI68_LINES.get(front));c.fillStyle='rgba(59,95,112,.12)';c.fillRect(250,171,244,770);c.restore();
  fill(dark,'M254 472C253 324 358 177 494 173Q393 205 333 303Q282 387 282 499Q283 603 313 754Q269 639 254 472ZM312 427Q312 397 323 365Q308 487 335 555L362 615Q324 581 313 524Q303 475 312 427ZM343 485Q337 382 369 307Q346 383 356 473ZM387 465Q386 400 403 348L398 460ZM416 452Q423 331 449 264L436 389ZM458 438Q458 381 473 316L469 433ZM536 403Q550 330 544 272Q559 321 552 397ZM574 390L582 333V388ZM590 279Q632 358 639 446Q632 408 590 346ZM636 339Q681 462 639 575Q650 513 642 477Q653 419 636 339ZM686 392Q732 551 655 616L619 639Q669 580 680 527Q695 452 686 392Z');
  fill(shade(hair,.33),'M531 223L544 226Q561 254 552 290Q548 256 531 223ZM561 219Q673 246 694 380Q664 325 636 291L639 335Q607 256 561 219Z');
  c.restore();
  arm(1,swordArm);
}
// 只有深蓝袍摆随腿角张开；正面的金边袈裟保留垂挂轮廓。
function drawGetoReference(c,ch,pose){
  const fill=(color,path)=>drawYuji68Shape(c,color,path);
  const clothPath=(color,path)=>{c.fillStyle=color;c.fill(GameRender.path(path));};
  const school=ch.outfit==='getoHyUniform';
  const cx=627, hip=805, foot=1202, unit=.061;
  const p=rigOf(ch), torso=p.torso/19, leg=p.leg/16, chest=p.chest/19;
  const headScale=p.headR/12, legW=p.legW/9.2;
  const waist=(p.waist==null?p.chest:p.waist)/19;
  const stance=p.hip/17*p.hipSpread/2.45;
  const skin=ch.skin, shadow=ch.skinDark||mix(skin,'#ad7963',.24);
  const navy=ch.cloth, dark=ch.clothDark, trim=mix(navy,'#777398',.42);
  const gold=ch.panelLine||ch.sash||'#cc9d3d', green=ch.panelColor||'#2e4332';
  const hair=ch.hair||'#20282d', hairShade=ch.hairDark||'#182025';
  const glint=mix(hair,'#8495a4',.50);
  const lean=pose.lean||0;
  const left={x:cx-78*stance, a:-(pose.legB||0)*.68, lift:(pose.gojoLiftB||0)*.64};
  const right={x:cx+78*stance, a:-(pose.legA||0)*.68, lift:(pose.gojoLiftA||0)*.64};
  const maxLeft=cx-Math.min(left.x-81*legW,right.x-81*legW, left.x-Math.sin(left.a)*245-81*legW,right.x-Math.sin(right.a)*245-81*legW);
  const maxRight=Math.max(left.x+81*legW,right.x+81*legW,left.x-Math.sin(left.a)*245+81*legW,right.x-Math.sin(right.a)*245+81*legW)-cx;
  const edgeL=Math.max(181*chest,maxLeft+16), edgeR=Math.max(181*chest,maxRight+16);
  const hem=1055, knee=975;

  c.save();c.rotate(lean*.48);c.scale(unit,unit);c.translate(-cx,-foot);
  // 下身所有图层共用脚底缩放；袍摆上方的裤腿由同一外轮廓二次遮罩。
  c.save();c.translate(cx,foot);c.scale(1,leg);c.translate(-cx,-foot);
  const outer=`M${cx-129*waist} ${hip-28}H${cx+129*waist}L${cx+edgeR*.97} ${knee}L${cx+edgeR} ${hem-22}Q${cx+edgeR*.76} ${hem} ${cx} ${hem}Q${cx-edgeL*.76} ${hem} ${cx-edgeL} ${hem-22}L${cx-edgeL*.97} ${knee}Z`;
  c.save();
  // 上半段只允许裤腿出现在袍摆内；从弧形下缘起，足袋和裤脚仍可正常露出。
  if(!school) c.clip(GameRender.path(`M${cx-129*waist} ${hip-28}H${cx+129*waist}L${cx+edgeR*.97} ${knee}L${cx+edgeR} ${hem-22}H${cx+900}V2200H${cx-900}V${hem-22}H${cx-edgeL}L${cx-edgeL*.97} ${knee}Z`));
  for(const [side,limb] of [[-1,left],[1,right]]){
    c.save();c.translate(limb.x,hip-limb.lift);c.rotate(limb.a);c.scale(legW,1);c.translate(-cx,-hip);
    if(school){
      c.scale(side,1);c.translate(side>0?0:-cx*2,0);
      fill(side<0?shade(ch.lower,-.06):ch.lower,'M551 795H689L700 907L722 1024L725 1074L699 1107L656 1125L602 1125L572 1103L550 1060Z');
      fill(dark,'M552 848L564 893L568 1021L550 1070ZM574 1080L615 1094L664 1092L720 1071L699 1107L656 1125H602L572 1103L550 1060Z');
      fill(mix(ch.lower,'#8190ab',.25),'M695 926L721 1023L723 1066L713 1076L710 1020Z');
    }else{
      fill(side<0?shade(ch.lower,-.08):ch.lower,'M554 795H700V1072L661 1107H593L554 1072Z');
      fill(dark,'M554 1012L700 1003V1060L651 1073H554ZM593 1104H661V1125H593Z');
    }
    c.save();c.translate(cx,foot);c.scale(p.shoeScale||1,p.shoeScale||1);c.translate(-cx,-foot);
    if(ch.shoe==='none'){
      fill(skin,'M592 1104H662L676 1164Q685 1185 669 1194H584Q571 1191 578 1164Z');
    }else if(school){
      fill(ch.soleColor||'#171920','M579 1172H676L685 1190Q688 1202 671 1202H583Q566 1202 570 1188Z');
      fill(ch.shoeColor||'#303138','M593 1112H661L664 1142L681 1177Q689 1193 665 1195H583Q566 1195 571 1180L589 1146Z');
      fill(mix(ch.shoeColor||'#303138','#858691',.24),'M596 1147L624 1138L655 1146L675 1175Q672 1184 661 1186H589Z');
    }else{
      fill(ch.soleColor||'#99874c','M577 1164H677L686 1181Q686 1202 675 1202H578Q567 1202 568 1181Z');
      fill(ch.shoeColor||'#e4e0e8','M590 1115H661L667 1136L680 1156Q688 1176 674 1181H580Q565 1179 573 1160L588 1136Z');
      fill(ch.strapColor||'#8f2b25','M579 1142Q606 1145 627 1162Q649 1145 676 1142L681 1153Q655 1151 631 1172V1181H622V1172Q597 1152 574 1153Z');
    }
    c.restore();c.restore();
  }
  c.restore();
  if(!school){
  clothPath(navy,outer);
  c.save();c.clip(GameRender.path(outer));
  const rx=(x,y)=>{
    const t=Math.max(0,Math.min(1,(y-hip)/(hem-hip)));
    const a=x<0?edgeL:edgeR;
    return +(cx+x*(waist+(a/181-waist)*t)).toFixed(2);
  };
  const strip=(color,x1,x2,y1,y2)=>clothPath(color,`M${rx(x1,y1)} ${y1}H${rx(x2,y1)}L${rx(x2,y2)} ${y2}H${rx(x1,y2)}Z`);
  for(const [a,b,i] of [[-182,-155,0],[-132,-112,1],[-70,-49,0],[34,57,1],[110,130,0],[159,181,1]]){
    strip(i?dark:trim,a,b,hip-4,hem+5);
  }
  strip(shade(navy,-.10),-200,200,hip-20,980);
  c.restore();
  }
  c.restore();

  const upper=()=>{c.translate(cx,foot+(hip-foot)*leg);c.scale(chest,torso);c.translate(-cx,-hip);};
  const head=()=>{
    c.translate(cx,522-(p.neck-1)/unit/torso);
    c.scale(headScale/chest,headScale/torso);c.translate(-cx,-522);
  };
  const hairFit=()=>{
    c.translate(cx+(ch.gojoHairX||0)/unit,268+(ch.gojoHairY||0)/unit);
    c.scale((ch.gojoHairWidth==null?100:ch.gojoHairWidth)/100,(ch.gojoHairHeight==null?100:ch.gojoHairHeight)/100);
    c.translate(-cx,-268);
  };
  function arm(side,angle){
    c.save();upper();c.translate(cx+side*134,547);c.rotate(-angle);c.scale(side*p.armW/6.2/chest,p.armL/14/torso);
    // 长袖的手掌从袖筒内开始，避免旧斜边从内侧露出一块肤色尖角。
    const longSleeve=ch.armStyle!=='bare' && ch.armStyle!=='short';
    fill(side<0?shadow:skin,longSleeve?'M-3 288H62V337Q62 342 57 342H3Q-3 342 -3 335Z':'M-33 275H62V337Q62 342 57 342H3Q-3 342 -3 335V302Z');
    const sleeve=side<0?shade(navy,-.04):navy;
    if(ch.armStyle==='bare') fill(skin,'M-16 0H62V289H-16Z');
    else if(ch.armStyle==='short'){
      fill(skin,'M-16 90H62V289H-16Z');fill(sleeve,'M-30 0H58L72 112H-9Z');
    }else if(school){
      fill(sleeve,'M-29 0H49L63 12L75 146L66 295L-8 300L-18 148Z');
      fill(trim,'M-25 0H49L63 12L75 146L63 212L59 107L48 21L-7 23Z');
      fill(dark,'M-9 45L4 128L-1 196L15 174L3 291L-8 300L-18 148Z');
    }else{
      fill(sleeve,'M-28 0H54L65 5L108 282L64 306L-7 291L-27 125Z');
      fill(trim,'M-28 0H54L65 5L26 176L-1 29H-27Z');
      fill(dark,'M-1 29H25L-6 291H-17L-24 118Z');
      fill(shade(navy,-.17),'M-7 291H70L108 282L64 306Z');
    }
    c.restore();
  }

  c.save();upper();head();hairFit();
  if(ch.hairType==='getoKesa'){
    fill(hair,'M463 364H790L781 424Q800 474 855 490Q827 506 791 488Q827 547 880 541Q848 569 807 566L627 566L445 566Q403 566 373 541Q423 546 460 487Q423 505 395 490Q450 473 471 422Z');
    fill(hairShade,'M481 413L517 432L482 545L491 508L466 529L478 492L453 502ZM771 414L734 435L768 545L762 509L785 530L773 491L797 502Z');
  }else if(ch.hairType && ch.hairType!=='getoShort'){
    c.translate(cx,375);c.scale(150/(p.headR*.96),150/(p.headR*.96));
    drawHairBack(c,ch,0,p.headR*.96);
  }
  c.restore();
  arm(-1,pose.armB||0);
  c.save();upper();
  fill(shadow,'M584 494H669V559H584Z');
  if(school){
    fill(navy,`M438 548L568 522L583 505H673L690 522L815 548L770 651L${cx+130*waist} 808Q${cx+58*waist} 829 ${cx} 827Q${cx-74*waist} 827 ${cx-131*waist} 809L483 651Z`);
    fill(trim,'M438 548L578 511L588 525L492 566L478 611ZM677 511L815 548L779 582L752 559L686 534Z');
    fill(ch.collar||dark,'M574 510V485L588 490L626 508L668 487L682 481L689 524L643 542L622 542L575 523Z');
    fill(trim,'M579 489L590 493L626 509L665 495L677 485L677 500L628 521L614 511L579 501Z');
    fill(dark,'M610 511L626 520L651 544L743 570L726 629L724 758L735 817L721 820L712 762L715 620L731 574L643 550L617 526Z');
    fill(dark,'M491 617L518 709L504 687L486 653ZM545 763L647 745L619 763L553 771Z');
    fill(ch.pin||'#c8a24a','M720 586A8 8 0 1 1 704 586A8 8 0 1 1 720 586Z');
    fill('#f1d98d','M708 582Q712 578 716 582L714 585H708Z');
  }else{
  fill(navy,`M439 546H536L578 518L626 554L673 517L718 546H815L773 688L${cx+129*waist} 830H${cx-129*waist}L480 688Z`);
  fill(dark,'M492 573H530L540 647L501 727L487 684ZM723 571H760L770 681L742 725L715 646Z');
  fill(ch.collar||'#eeeaf1','M574 524L584 516L627 556L670 516L680 523L626 580Z');
  fill(mix(navy,trim,.68),'M546 541L575 521L628 573L614 619Z');
  fill(trim,'M678 521L710 539L572 697H485Z');
  if(ch.panel!==false){
    fill(gold,'M700 532L733 545L693 674L655 685Z');
    fill(shade(gold,-.10),'M636 644L685 636L702 674L656 689Z');
  }
  }
  c.restore();

  if(!school && ch.panel!==false){
    // 套用静止站姿的宽度，跟随身体移动，但不受腿角和袍摆张幅影响。
    const seam=foot+(hip-foot)*leg;
    const top=seam+(673-hip)*torso;
    const bottom=foot+(985-foot)*leg;
    const panelRestWidth=Math.max(181*chest,78*stance+81*legW+16);
    const panelX=(x,y)=>{
      const t=(y-673)/312;
      return +(cx+x*(chest+(panelRestWidth/181-chest)*t)).toFixed(2);
    };
    const faceY=y=>+(top+(bottom-top)*(y-673)/312).toFixed(2);
    const patch=(col,x1,x2,y1,y2)=>clothPath(col,`M${panelX(x1,y1)} ${faceY(y1)}H${panelX(x2,y1)}L${panelX(x2,y2)} ${faceY(y2)}H${panelX(x1,y2)}Z`);
    patch(gold,-119,122,673,689);
    patch(gold,-120,122,680,985);
    patch(green,-99,-59,699,958);patch(green,-42,18,699,958);patch(green,39,103,699,958);
    patch(shade(gold,.08),-119,122,673,699);
    patch(gold,-99,-59,767,785);patch(gold,-99,-59,876,894);
    patch(gold,-42,18,845,863);patch(gold,39,103,790,808);patch(gold,39,103,901,918);
    patch(mix(green,'#5f8065',.24),40,101,702,788);
    c.save();c.translate(panelX(119,674),top);c.scale(chest,torso);
    fill(gold,'M0 5L66 -10L68 19L18 16L63 47L40 72L3 20Z');c.restore();
  }
  arm(1,pose.armA||0);
  c.save();upper();head();
  const face='M479 285Q505 234 627 236Q744 232 773 287L772 374Q769 442 720 488Q677 519 627 523Q578 520 533 487Q482 443 480 375Z';
  fill(shadow,'M475 371Q459 362 452 382Q446 412 463 428Q478 439 492 420Z');
  fill(skin,'M779 371Q795 362 801 382Q807 412 789 428Q775 439 762 420Z');
  fill(skin,face);c.save();c.clip(YUJI68_LINES.get(face));c.fillStyle=shadow;c.fillRect(460,230,167,300);c.restore();
  fill('#303047','M482 417A7.5 7.5 0 1 1 467 417A7.5 7.5 0 1 1 482 417ZM785 417A7.5 7.5 0 1 1 770 417A7.5 7.5 0 1 1 785 417Z');
  c.save();hairFit();
  if(ch.hairType==='getoKesa' || ch.hairType==='getoShort'){
    const short=ch.hairType==='getoShort';
    if(ch.bun!==false){
      if(short){
        fill(hair,'M618 147Q632 91 675 88Q710 85 723 119L746 126L736 137L763 153L742 151L764 175L733 162L743 183L701 162L668 161Z');
        fill(glint,'M625 140Q638 96 674 90Q695 88 712 104L697 102L688 116L681 104Q654 104 644 137Z');
      }else{
      fill(glint,'M572 145Q569 107 596 89Q622 71 650 87Q684 105 681 146Z');
      fill(hair,'M580 145Q577 112 612 95Q611 113 616 123Q618 105 630 92Q677 97 680 146Z');
      }
    }
    const crown='M482 401L471 373Q458 363 452 387L437 357L443 332L439 298Q447 260 464 230Q484 193 518 171Q571 133 624 133Q679 132 728 166Q760 190 782 224Q797 253 807 297L804 332L810 357L798 384Q790 362 779 373L768 400V338L753 324L757 316L742 313Q727 296 711 260L678 268L683 258L652 267L656 253L628 270L609 256L610 267L578 254L581 267L548 259L554 269L517 268Q510 287 510 313L497 315L502 324L483 337Z';
    fill(hair,crown);c.save();c.clip(YUJI68_LINES.get(crown));
    fill(glint,'M438 296Q454 229 493 194Q554 134 624 132Q688 131 747 179Q793 218 807 298Q798 307 773 310Q790 298 801 276L795 258Q781 271 760 280Q774 265 782 247L774 233Q763 246 748 252Q760 235 762 214Q741 191 719 182Q693 187 672 208Q686 181 704 173L672 156Q664 181 647 207Q658 171 655 152Q639 149 609 152Q604 193 613 234Q593 201 593 157Q576 161 559 170Q551 189 555 225Q543 198 540 181Q514 193 495 213Q501 235 522 251Q499 242 485 226Q467 251 456 280Q464 298 489 310Q453 309 438 296Z');
    c.restore();
    const fringe=(ch.gojoHairFringe==null?100:ch.gojoHairFringe)/100*(short ? .68 : 1);
    c.translate(711,235);c.scale(1,fringe);c.translate(-711,-235);
    fill(hair,'M684 237Q705 207 721 216Q742 232 751 285Q773 388 743 477Q733 498 719 515Q743 461 743 410Q734 443 715 457Q749 391 712 262Q704 230 684 237Z');
    fill(glint,'M684 237Q705 212 718 217Q742 233 751 285Q772 382 746 472L719 515Q747 452 752 380Q753 307 727 243Q718 218 706 229Z');
  }else if(ch.hairType){
    c.translate(cx,375);c.scale(150/(p.headR*.96),150/(p.headR*.96));
    drawHair(c,ch,0,p.headR*.96);
  }
  c.restore();c.restore();c.restore();
}

function drawHakariReference(c,ch,pose){
  const paint=(color,path)=>drawYuji68Shape(c,color,path);
  const cx=625,hip=891,foot=1166,unit=.064;
  const p=rigOf(ch),body=referenceBody(c,ch,BASE,cx,hip,foot,523,unit);
  const coat=ch.cloth,dark=ch.clothDark, collar=ch.collar||coat;
  const skin=ch.skin,skinDark=ch.skinDark||mix(skin,'#ba856e',.24);
  const hair=ch.hair,hairDark=ch.hairDark, hairDeep=mix(hairDark,'#584431',.35);
  const pants=ch.lower,fold=mix(pants,'#281d12',.43);
  const seam=body.waistInset;
  c.save();c.rotate((pose.lean||0)*.62);c.scale(unit,unit);c.translate(-cx,-foot);
  for(const side of [-1,1]){
    const pivot=cx+side*69, angle=side===1?pose.legA:pose.legB;
    const lift=side===1?pose.gojoLiftA:pose.gojoLiftB;
    const tonePants=side===1?pants:shade(pants,-.035);
    c.save();body.leg(side,pivot);c.translate(pivot,hip-(lift||0)*.58);c.rotate(-(angle||0)*.7);c.scale(side,1);c.translate(-(cx+69),-hip);
    const bootX=cx+72;
    c.save();c.translate(bootX,foot);c.scale(p.shoeScale||1,p.shoeScale||1);c.translate(-bootX,-foot);
    if(ch.shoe==='none'){
      paint(skin,'M651 1071H734V1111L749 1141Q755 1158 737 1161H653Q638 1161 641 1144L651 1116Z');
    }else{
      const shoe=ch.shoeColor||'#303033';
      paint(shade(shoe,-.14),'M650 1076H734V1128H650Z');
      paint(shoe,'M650 1111Q679 1108 732 1111L743 1119Q752 1125 752 1138V1152H640V1137Q640 1121 650 1111Z');
      paint(ch.soleColor||'#98854c','M640 1148H752V1157Q752 1166 742 1166H650Q640 1166 640 1157Z');
    }
    c.restore();
    const pantsEdge='M619 881L763 882L767 992L752 1026L756 1052L734 1085H650L632 1053L640 1030L627 975Z';
    paint(tonePants,pantsEdge);c.save();c.clip(YUJI68_LINES.get(pantsEdge));
    paint(fold,side===1?'M619 906H690L669 983L638 1031L627 976ZM750 982L699 1032L659 1048L691 1007ZM633 1054L679 1063L744 1055L734 1085H650Z':'M651 898L713 910L788 986L724 951L759 1029L716 1051L733 1028L703 965ZM767 994L708 1030L742 1030L757 1049L752 1026ZM633 1057L690 1069L750 1057L734 1085H650Z');
    c.restore();c.restore();
  }
  function sleeve(side,angle){
    c.save();body.upper();c.translate(cx+side*144,563);c.rotate(-(angle||0));c.scale(side,1);body.arm();
    const sleeveColor=side===1?coat:shade(coat,-.035);
    paint(side===1?skin:skinDark,'M-5 238H45V294Q45 300 40 300H-1Q-6 300 -6 295Z');
    if(ch.armStyle==='bare') paint(skin,'M-12 8H45V264H-12Z');
    else if(ch.armStyle==='short'){
      paint(skin,'M-10 87H45V265H-10Z');paint(sleeveColor,'M-31 0H22L36 107H-18Z');
    }else{
      paint(sleeveColor,'M-32 0H19L34 13L50 118L55 217L48 261H-8L-16 176L-23 99Z');
      paint(dark,'M-22 76L-8 131L52 101L47 128L-12 172ZM-10 237H52L48 261H-8Z');
    }
    c.restore();
  }
  sleeve(-1,pose.armB);
  c.save();body.upper();
  paint(dark,'M465 414Q622 381 784 414L813 470L802 527L815 553L794 584H455L438 541L449 512L436 472Z');
  paint(collar,'M465 421L475 438L461 467L535 521L613 530L589 547L480 534L439 480ZM785 421L777 438L790 468L716 522L641 530L666 547L761 534L811 480Z');
  paint(dark,`M466 555H783L${783-seam} 713L780 901L767 917H484L469 904L${468+seam} 713Z`);
  const staticCoat=(col,d)=>{c.fillStyle=col;c.fill(referencePath(d));};
  staticCoat(coat,`M458 562L595 603V861H491L${486+seam} 717L487 618ZM795 564L653 604V861H759L${764-seam} 717L765 618Z`);
  paint(dark,'M490 592L515 651L598 688L520 678L480 789ZM757 592L732 651L652 688L729 676L769 787Z');
  paint(dark,'M535 736L553 745L512 827L495 819ZM716 736L699 744L738 826L755 818Z');
  paint(coat,'M472 862L599 878V900H472ZM778 861L652 878V900H778Z');
  paint(shade(coat,.035),'M605 596H647V805H605ZM605 820H647V908H605Z');
  paint(skinDark,'M579 493H673V527H579Z');
  paint(collar,'M598 530H650L658 537V575L652 582H598L592 575V539Z');
  paint(dark,'M603 536H648L651 540V570L646 575H603L598 570V542Z');
  paint(shade(ch.pin||'#bea140',-.22),'M644 555A13 13 0 1 1 618 555A13 13 0 1 1 644 555Z');
  paint(ch.pin||'#bea140','M642 551A11 11 0 1 1 620 551A11 11 0 1 1 642 551Z');
  c.restore();
  sleeve(1,pose.armA);
  c.save();body.upper();body.head();
  paint(skinDark,'M480 395Q464 394 465 416Q466 442 501 455L506 423ZM767 394Q784 394 783 417Q782 442 746 455L743 423Z');
  const face='M481 316Q494 277 625 278Q755 277 769 316L755 425Q740 512 625 523Q510 514 494 445Z';
  paint(skin,face);c.save();c.clip(YUJI68_LINES.get(face));c.fillStyle=skinDark;c.fillRect(475,275,150,250);c.restore();
  if(ch.hairType==='hakariSweep'){
    c.translate(cx+(ch.gojoHairX||0)/unit,302+(ch.gojoHairY||0)/unit);
    c.scale((ch.gojoHairWidth==null?100:ch.gojoHairWidth)/100,(ch.gojoHairHeight==null?100:ch.gojoHairHeight)/100);
    c.translate(-cx,-302);
    const cap='M493 434L475 400L463 411L454 384L439 367L440 349L425 335L426 321Q405 293 428 272Q411 250 430 235L448 229Q451 177 487 181L507 165Q516 116 567 129Q600 107 627 97Q651 88 676 118Q712 96 737 135Q773 145 785 183Q817 207 801 248Q836 257 833 283L818 317L819 332L809 368L794 384L783 412Q777 398 767 398L754 432L753 355L733 339L729 304L689 291L625 301L575 292L564 300L524 299L516 339L495 354Z';
    paint(hairDark,cap);
    paint(hair,'M432 234L445 232Q461 266 504 279Q466 256 452 222Q454 188 483 180Q493 216 517 238Q502 196 506 166Q514 122 546 124L565 128Q558 161 575 195Q573 141 604 108L628 97Q651 88 675 118Q711 96 735 133Q740 170 714 205L743 181Q764 166 783 185Q806 199 806 220Q751 244 722 271Q750 247 775 256Q800 262 820 280Q800 285 788 300Q770 319 733 324L738 293L684 299Q683 266 728 216Q680 244 644 297L612 302Q615 246 661 158Q619 188 586 216L606 299Q557 273 545 222Q538 242 540 262L558 300L513 294L512 305L503 316L518 332Q481 326 463 309L471 299L428 273Q413 249 432 234Z');
    paint(hairDeep,'M427 332L440 323L462 341L454 361L465 379L493 365L492 432L476 398Q470 398 464 409L454 384L439 367L440 349ZM808 316L819 331L809 367L794 383L783 411Q775 397 767 398L754 432L754 366L778 359L791 381L796 353L784 328L802 312Z');
  }else if(ch.hairType){
    c.translate(cx,382);c.scale(140/(p.headR*.96),140/(p.headR*.96));drawHair(c,ch,0,p.headR*.96);
  }
  c.restore();c.restore();
}

function drawNaoyaReference(c,ch,pose){
  const fill=(color,path)=>drawYuji68Shape(c,color,path);
  const movingFill=(color,path)=>{c.fillStyle=color;c.fill(GameRender.path(path));};
  const base={...BASE,chest:18,hip:16,leg:17,legW:8.6};
  const cx=626,hip=782,foot=1170,unit=.064;
  const p=rigOf(ch),body=referenceBody(c,ch,base,cx,hip,foot,521,unit);
  const chest=p.chest/base.chest,waist=body.waistRatio,legW=p.legW/base.legW;
  const stance=p.hip/base.hip*p.hipSpread/base.hipSpread;
  const skin=ch.skin, skinDark=ch.skinDark||mix(skin,'#ad7963',.23);
  const coat=ch.cloth, dark=ch.clothDark, gray=ch.lower;
  const deep=shade(gray,-.21), light=shade(gray,.06);
  const inner=ch.inner||'#f0f0ed', collar=ch.collar||'#b0b5b6';
  const legs=[{side:-1,x:cx-68*stance,angle:-(pose.legB||0)*.56,lift:(pose.gojoLiftB||0)*.62},
    {side:1,x:cx+68*stance,angle:-(pose.legA||0)*.56,lift:(pose.gojoLiftA||0)*.62}];
  // 用两条腿实际旋转后的边界撑开袴摆；脚不参与撑幅。
  const hemY=1104, restHalf=168*Math.max(chest,stance*.6+legW*.4);
  let edgeL=cx-restHalf,edgeR=cx+restHalf;
  for(const leg of legs) for(const y of [hip,hemY]) for(const x of [-40,40]){
    const worldX=leg.x+x*legW*Math.cos(leg.angle)-(y-hip)*Math.sin(leg.angle);
    edgeL=Math.min(edgeL,worldX-14);edgeR=Math.max(edgeR,worldX+14);
  }
  const topSpan=96*waist*chest;
  const folds=[[-1,-1,1070],[-.83,-.73,1107],[-.59,-.56,1096],[-.30,-.28,1113],[-.15,-.14,1104],[.15,.17,1104],[.27,.33,1113],[.58,.59,1097],[.82,.75,1108],[1,1,1070]];
  const topX=u=>cx+topSpan*u;
  const hemX=u=>cx+u*(u<0?cx-edgeL:edgeR-cx);
  const hemPoints=folds.map(([,u,y])=>[hemX(u),y]);
  const outline=`M${topX(-1)} ${hip-8}H${topX(1)}L${hemPoints.slice().reverse().map(([x,y])=>`${x} ${y}`).join('L')}Z`;
  c.save();c.rotate(pose.ap==null?(pose.lean||0)*.48:0);c.scale(unit,unit);c.translate(-cx,-foot);
  c.save();c.translate(cx,foot);c.scale(1,p.leg/base.leg);c.translate(-cx,-foot);
  c.save();
  // 袴内的腿只有低于可见下摆时才可露出，避免从两侧穿帮。
  c.clip(GameRender.path(`M${topX(-1)} ${hip-8}H${topX(1)}L${edgeR} 1070H${cx+1600}V2400H${cx-1600}V1070H${edgeL}Z`));
  for(const l of legs){
    c.save();c.translate(l.x,hip-l.lift);c.rotate(l.angle);c.scale(legW,1);c.translate(-cx,-hip);
    fill(ch.shoeColor||'#454746','M586 770H665L663 1093L660 1140H591L588 1095Z');
    c.save();c.translate(cx,foot);c.scale(p.shoeScale||1,p.shoeScale||1);c.translate(-cx,-foot);
    if(ch.shoe==='none'){
      fill(skin,'M588 1096H662L664 1125Q678 1138 679 1152Q678 1170 665 1170H582Q571 1168 571 1153Q572 1137 586 1125Z');
    }else{
      const shoe=ch.shoeColor||'#454746';
      fill(shade(shoe,-.12),'M588 1094H661L664 1134H586Z');
      fill(shoe,'M587 1122L609 1124L625 1127L644 1123H664Q678 1129 679 1145V1159H572V1145Q572 1131 587 1122Z');
      fill(ch.strapColor||'#a8a164','M574 1137Q594 1117 626 1141Q657 1117 677 1137L678 1143Q657 1126 626 1148Q596 1126 573 1143Z');
      fill(ch.soleColor||'#a59d60','M572 1155H679V1161Q679 1170 670 1170H581Q572 1170 572 1161Z');
    }
    c.restore();c.restore();
  }
  c.restore();
  movingFill(gray,outline);
  c.save();c.clip(GameRender.path(outline));
  const pleatColors=[light,deep,gray,deep,gray,deep,light,deep,gray];
  for(let i=0;i<folds.length-1;i++){
    const [x1,y1]=hemPoints[i], [x2,y2]=hemPoints[i+1];
    movingFill(pleatColors[i],`M${topX(folds[i][0])} ${hip-9}H${topX(folds[i+1][0])}L${x2} ${y2}L${x1} ${y1}Z`);
  }
  movingFill(deep,`M${topX(-1)} ${hip-7}H${topX(1)}L${topX(1)*.90+edgeR*.10} 818L${topX(.67)} 790H${topX(-.67)}L${topX(-1)*.90+edgeL*.10} 818Z`);
  c.restore();c.restore();

  function sleeve(side,ang){
    c.save();body.upper();c.translate(cx+side*114,566);c.rotate(-(ang||0));c.scale(side,1);body.arm();
    const fabric=side<0?shade(coat,-.04):coat;
    fill(side<0?skinDark:skin,'M9 236H58V298Q58 303 53 303H14Q9 303 9 298Z');
    if(ch.armStyle==='bare') fill(skin,'M4 0H58V266H4Z');
    else if(ch.armStyle==='short'){
      fill(skin,'M5 99H58V266H5Z');fill(fabric,'M-28 0H20L60 108H-3Z');
    }else{
      const cuff=ch.cuff||inner;
      fill(dark,'M-28 0H20L100 197L61 242L13 231L-4 198Z');
      fill(cuff,'M8 194H58L58 261H10Z');
      fill(collar,'M9 193H58V212L9 226ZM48 245A7 7 0 1 1 34 245A7 7 0 1 1 48 245Z');
      fill(fabric,'M-28 0H20L100 197Q85 187 62 196L13 219L-5 225L-15 128Z');
      fill(dark,'M0 29L13 87L18 66L14 137L29 197L13 219L-5 225L-11 111Z');
    }
    c.restore();
  }
  sleeve(-1,pose.armB);
  c.save();body.upper();
  fill(skinDark,'M576 488H677V545H576Z');
  movingFill(coat,`M492 571L574 523H679L760 571L730 710L${cx+94*waist} 783H${cx-94*waist}L522 710Z`);
  fill(inner,'M574 526H678L626 630Z');
  fill(collar,'M575 519Q626 536 678 519L668 554Q626 575 586 553ZM620 561H625V616L620 608Z');
  fill(shade(collar,-.12),'M635 543A8 8 0 1 1 619 543A8 8 0 1 1 635 543ZM635 572A8 8 0 1 1 619 572A8 8 0 1 1 635 572ZM635 602A8 8 0 1 1 619 602A8 8 0 1 1 635 602Z');
  fill(dark,'M543 548L606 669L597 688L565 621ZM713 549L650 717L628 740L572 740L623 662ZM510 704L554 704L587 719L567 742L531 735ZM645 726L700 706L732 719L719 747H643Z');
  fill(shade(coat,.035),'M683 524L709 542L672 632L609 742H559L625 634Z');
  c.save();c.translate(cx,755);c.scale(waist,1);c.translate(-cx,-755);
  fill(deep,'M532 730H720L717 762L724 788H529L536 761Z');
  fill(light,'M533 732H719L717 747H535ZM536 750L596 761L595 767H536ZM715 749L655 760L656 767H717Z');
  fill(gray,'M533 769H718L724 784L654 781L625 775L597 781L529 787Z');
  fill(deep,'M608 768H644L674 850L639 866L627 793L622 864L587 850Z');
  fill(gray,'M612 775L626 779L617 857L592 847ZM630 779L643 774L669 847L643 857Z');
  fill(deep,'M609 753H641Q651 756 652 766Q651 782 628 781Q603 781 596 772Q592 757 609 753Z');
  fill(gray,'M608 756H622V777Q600 777 599 766Q600 758 608 756ZM626 756H639Q647 757 648 766Q647 777 626 777Z');
  c.restore();c.restore();
  if(!pose.handOverHead) sleeve(1,pose.armA);

  c.save();body.upper();body.head();
  fill(skinDark,'M484 375Q467 369 469 402Q471 429 499 438L505 402ZM768 375Q784 370 783 402Q781 429 752 438L746 402Z');
  const face='M486 340Q502 281 626 280Q749 279 765 339L755 432Q745 507 626 522Q514 510 496 441Z';
  fill(skin,face);c.save();c.clip(YUJI68_LINES.get(face));c.fillStyle=skinDark;c.fillRect(480,277,146,247);c.restore();
  if(ch.hairType==='naoyaFringe'){
    c.translate(cx+(ch.gojoHairX||0)/unit,294+(ch.gojoHairY||0)/unit);
    c.scale((ch.gojoHairWidth==null?100:ch.gojoHairWidth)/100,(ch.gojoHairHeight==null?100:ch.gojoHairHeight)/100);
    c.translate(-cx,-294);
    const hair=ch.hair, tone=ch.hairDark;
    fill(shade(tone,-.22),'M445 298L472 223L506 163Q578 115 620 114Q673 111 698 149Q721 143 748 167L784 202L806 268L826 294L806 286L814 362L802 353L796 383L787 376L784 410L774 403L766 436L758 452L747 477L732 475L753 429Q758 396 744 354L715 286L681 261L637 308L583 294L538 295L494 361L497 429L509 467L495 461L479 434L466 414L459 419L455 389L445 394L448 366L435 374Z');
    fill(tone,'M441 296L462 208L496 170L589 125Q654 98 688 137L702 151Q735 145 784 204L804 270L822 292L803 286L810 359L797 343L787 374L782 356L770 400L749 430L755 373L733 402Q744 365 735 341L719 306L722 366L681 291Q666 343 637 390L652 329L604 408L614 352L579 404Q590 351 573 310L564 371L558 291Q533 321 514 377L516 348L506 413L492 391L496 430L474 390L466 416L457 362L445 391L453 337L435 369Z');
    fill(hair,'M420 304Q441 270 437 259L429 271Q439 220 474 197Q487 173 507 159Q549 132 601 116Q634 107 667 120Q686 128 697 149Q722 142 746 166L782 201Q799 243 804 269L825 294L804 285L790 272L799 338L781 299Q779 327 765 358Q765 327 749 294L752 345Q740 300 719 267L713 311Q694 273 684 231Q675 276 656 310Q656 279 650 251Q643 296 625 345L625 304Q612 336 594 365Q595 336 581 281L569 319L562 274Q547 291 532 318L536 257L515 282L548 220L549 251Q540 273 536 286Q554 267 561 247L565 274Q569 222 598 166Q570 190 566 226L561 275L540 292Q506 329 497 374Q489 355 489 323L479 351L477 296L462 349L459 305L448 326L461 249Z');
    fill(tone,'M485 272Q492 220 517 196Q503 223 485 272ZM586 276Q589 244 602 215Q600 245 612 277L599 257ZM616 239Q631 203 644 155Q646 185 642 205ZM707 180Q724 190 725 211L723 232Q721 204 707 180ZM733 186Q759 201 765 220Q776 242 774 273Q764 218 733 186ZM494 319L492 296L503 280L500 310Z');
  }else if(ch.hairType){
    c.translate(cx,371);c.scale(141/(p.headR*.96),141/(p.headR*.96));drawHair(c,ch,0,p.headR*.96);
  }
  c.restore();
  // 二十四连打的扶头手必须盖在脸和发片上；连打的另一只手不换层。
  if(pose.handOverHead) sleeve(1,pose.armA);
  c.restore();
}

function drawMegumiReference(c,ch,pose){
  const fill=(color,path)=>drawYuji68Shape(c,color,path);
  // 1254 px 参考图坐标；仅在关节处换到局部坐标。
  const p=rigOf(ch),cx=626,hip=858,foot=1206,unit=.059;
  const body=referenceBody(c,ch,BASE,cx,hip,foot,523,unit);
  const {skin,cloth,lower}=ch,skinDark=ch.skinDark||mix(skin,'#b7816d',.24);
  const dark=ch.clothDark, edge=mix(cloth,'#757f9e',.24);
  const attack=pose.ap!=null;
  c.save();c.rotate(attack?0:(pose.lean||0)*.58);c.scale(unit,unit);c.translate(-cx,-foot);
  if(pose.splitSpirit){
    // 分离残影沿用原模型的平涂硬边，远侧肢体压暗一档。
    const mid=mix(skin,'#a4665c',.31),low=mix(skin,'#814b4a',.48);
    c.save();body.upper();
    fill(skin,'M580 494H672V552H580Z M495 547H757V858H495Z');
    fill(mid,'M580 494H672V540L618 579V813H495V547H580Z');
    fill(low,'M580 499H672V536L595 554H580Z M495 547H525V789H495Z');
    fill(low,'M507 609L562 656L616 650L603 663L540 669Z M630 663L702 664L737 609L700 650L645 651Z M614 578L632 594L623 639Z');
    fill(mid,'M649 683L697 668L688 710L657 714L682 703L688 684Z M651 729L686 717L677 759L645 763L671 749L677 730Z');
    fill(low,'M553 674L601 689L566 685L573 705L602 716L564 710Z M563 718L600 733L574 730L581 752L604 761L572 757Z');
    c.restore();
    for(const side of [-1,1]){
      const pivot=cx+side*76;
      const lit=side<0?mid:skin,shadow=side<0?low:mid;
      c.save();body.leg(side,pivot);c.translate(pivot,hip);c.rotate(-.74*(side<0?pose.legB:pose.legA));c.scale(side,1);
      fill(lit,'M-59 -42H59V348H-59Z');
      fill(shadow,'M-59 -42H-28V326H59V348H-59Z');
      fill(side<0?'#dce3ef':'#fff','M-76 -47H69V125H-76Z');
      fill('#aebbd0','M-76 -47H-49V110H69V125H-76Z');
      fill('#4876a5','M-39 42L-14 18L11 42L-14 65Z M11 84L30 65L49 84L30 102Z');c.restore();
      c.save();body.upper();c.translate(cx+side*146,584);c.rotate(-(side<0?pose.armB:pose.armA));body.arm();
      fill(lit,'M-45 -36H45V286H-45Z');
      fill(shadow,'M-45 -36H-19V258H45V286H-45Z M-19 122L27 108L-19 139Z');c.restore();
    }
    fill('#f8fbff','M490 772H762V881H490Z');
    fill('#bac9db','M490 772H762V795H490Z M490 795H524V881H490Z');
    fill('#4876a5','M553 825L573 805L593 825L573 845Z M653 835L676 812L699 835L676 858Z');
  }else{
  c.save();c.translate(cx,foot);c.scale(p.hip/BASE.hip,p.leg/BASE.leg);c.translate(-cx,-foot);
  fill(dark,'M530 849H722L703 881L637 921H615L549 881Z');
  c.restore();
  for(const side of [-1,1]){
    const pivot=cx+side*76,legA=side<0?pose.legB:pose.legA;
    const lift=side<0?pose.gojoLiftB:pose.gojoLiftA;
    const tone=lower;
    c.save();body.leg(side,pivot);c.translate(pivot,hip-(lift||0)*.7);c.rotate(-(legA||0)*.74);c.scale(side,1);
    const ankle=p.ankleWidth==null?1:p.ankleWidth;
    const ss=p.shoeScale||1;
    c.save();c.scale(ankle,1);
    fill(ch.shoe==='none'?skin:'#222323','M-40 231H31V276H-39Z');
    c.restore();
    if(ch.shoe!=='none'){
      const shoe=ch.shoeColor||'#816632';
      c.save();c.translate(0,foot-hip);c.scale(ss,ss);c.translate(0,hip-foot);
      fill(shoe,'M-46 301V272Q-46 267-41 267H34Q39 267 39 272V301Q57 313 57 327V337H-58V326Q-58 313-46 301Z');
      fill(shade(shoe,-.27),'M-28 267H-15L-14 302L-27 291ZM-46 269H-30L-46 299Z');
      fill(ch.soleColor||'#41413f','M-58 331H57V343Q57 348 52 348H-53Q-58 348-58 343Z');
      c.restore();
    }
    const trouser=`M-75 -14H52L53 140L${53*ankle} 235H${-59*ankle}L-70 95Z`;
    const legPath=GameRender.path(trouser);c.fillStyle=tone;c.fill(legPath);
    c.save();c.clip(legPath);
    fill(dark,'M-78 -14H56V13L-65 24L-75 64H-80Z');
    fill(shade(tone,-.22),side<0?'M-76 108L15 225L-58 238Z':'M-70 91L-20 226L-59 235ZM53 140L-3 226L53 235Z');
    c.restore();c.restore();
  }
  function sleeve(side,angle){
    c.save();body.upper();c.translate(cx+side*146,584);c.rotate(-(angle||0));c.scale(side,1);body.arm();
    const tone=cloth;
    const hand=side<0?skinDark:skin;
    fill(hand,'M-17 246H45V286H-17Z');
    const end=ch.armStyle==='short'?94:250;
    if(ch.armStyle==='bare'||ch.armStyle==='short') fill(hand,'M-17 0H45V263H-17Z');
    if(ch.armStyle!=='bare'){
      const shape=`M-18 0H40L60 ${end}H-23L-19 112Z`;
      fill(tone,shape);c.save();c.clip(YUJI68_LINES.get(shape));
      fill(dark,'M0 40V250H-20L-30 106ZM-25 246H62V251H-25Z');
      fill(edge,'M-18 0H40L10 21L-18 15Z');
      c.restore();
      if(end===250) fill(ch.cuff||dark,'M-18 250H47V260H-18Z');
    }
    c.restore();
  }
  if(!pose.summonFacing)sleeve(-1,pose.armB);
  c.save();body.upper();
  fill(dark,'M523 516Q567 499 626 509Q686 500 730 516L721 567H533Z');
  fill(skinDark,'M580 501H671V538H580Z');
  const wi=body.waistInset;
  const jacket=`M438 584L530 563L523 516Q626 536 730 516L722 564L812 584L777 626L${742-wi} 732L759 862H492L${507+wi} 734L476 627Z`;
  const jacketPath=GameRender.path(jacket);c.fillStyle=cloth;c.fill(jacketPath);
  c.save();c.clip(jacketPath);
  fill(edge,'M438 584L531 562L557 575L467 605ZM722 563L812 584L783 605L701 580ZM523 516Q626 536 730 516L727 524Q624 543 551 531L557 576L530 568ZM507 741L526 823L492 861ZM596 646L726 608L729 632Z');
  fill(dark,'M531 571Q626 594 698 576L706 529L711 527L703 576L751 603L715 734L730 862H718L713 732L742 604L697 580L626 599L553 582ZM561 783L700 751L666 782Z');
  c.restore();
  const pin=ch.pin||ch.accent||'#bc9c47';
  for(const [x,y] of [[684,546],[718,616]]){
    c.fillStyle=shade(pin,-.39);c.beginPath();c.arc(x,y+2,12.5,0,Math.PI*2);c.fill();
    c.fillStyle=pin;c.beginPath();c.arc(x,y,11.5,0,Math.PI*2);c.fill();
    c.fillStyle=shade(pin,.16);c.beginPath();c.arc(x,y,11.4,Math.PI*1.06,Math.PI*1.84);c.fill();
  }
  c.restore();
  }
  c.save();body.upper();body.head();
  const face='M483 365Q488 292 571 274Q625 251 689 272Q761 294 769 375Q771 451 723 490Q682 523 626 523Q571 522 531 490Q483 454 483 365Z';
  fill(skin,face);c.save();c.clip(YUJI68_LINES.get(face));c.fillStyle=skinDark;c.fillRect(480,260,146,266);c.restore();
  if(ch.hairType==='megumiSpiky'){
    const x=ch.gojoHairX||0,y=ch.gojoHairY||0;
    const w=(ch.gojoHairWidth==null?100:ch.gojoHairWidth)/100,h=(ch.gojoHairHeight==null?100:ch.gojoHairHeight)/100;
    c.translate(cx+x/unit,306+y/unit);c.scale(w,h);c.translate(-cx,-306);
    const hair=ch.hair, low=ch.hairDark, sheen=mix(hair,'#747c9a',.33);
    const crown='M370 283Q415 277 449 250Q406 233 379 200Q425 221 489 202Q448 179 430 143Q477 178 534 171Q507 150 498 118Q528 149 579 156Q556 110 563 69Q581 115 630 149Q635 91 684 52Q657 108 674 149Q706 116 757 104Q717 129 702 159Q779 163 811 148Q790 178 752 198Q805 218 848 201Q823 230 789 242Q834 284 884 274Q853 297 808 302L775 294Q786 321 814 350Q790 348 773 340Q775 391 748 430Q753 403 754 379L741 413Q744 358 726 315Q727 356 717 398Q709 332 678 279Q680 333 661 389Q665 337 663 291Q648 349 603 413Q611 378 616 339L580 401Q590 347 596 291L544 386Q548 334 554 308Q533 351 520 399L519 335Q503 381 504 425Q495 410 488 382Q477 357 494 310Q466 323 437 329L466 286Q432 304 370 283Z';
    // 底发只保留两侧鬓发，不能跨过额头把前发之间的露肤缝填掉。
    fill(low,'M443 293L466 286L500 299Q477 356 488 382Q479 407 499 449L499 472L483 437L474 455L463 408L440 428L453 384Q428 397 404 401L435 351Q409 350 378 341Q417 323 443 293ZM773 294L809 302Q831 337 867 347Q840 362 801 366Q816 388 834 401Q812 400 794 391L795 428L778 409L772 449L762 437L750 470L747 450Q759 425 764 403L748 430Q774 381 769 330Z');
    fill(hair,crown);
    // 中央长发束内侧的窄暗面，不改变刘海外沿。
    c.save();c.clip(YUJI68_LINES.get(crown));
    fill(low,'M645 278Q642 345 603 413Q621 363 628 329Z');
    c.restore();
    fill(sheen,'M466 247Q522 199 585 184L570 206L608 193Q569 234 536 286L559 218ZM655 270L663 206Q705 244 703 290Q689 255 673 238ZM696 205Q737 219 770 250L742 240L743 295Q727 243 696 205Z');
  }else if(ch.hairType){
    c.translate(cx,368);c.scale(141/(p.headR*.96),141/(p.headR*.96));drawHair(c,ch,0,p.headR*.96);
  }
  c.restore();
  if(!pose.splitSpirit){
    // 召唤时两臂都在躯干外层；镜像后仍按屏幕右手、左手依次画。
    if(pose.summonFacing<0)sleeve(-1,pose.armB);
    sleeve(1,pose.armA);
    if(pose.summonFacing>0)sleeve(-1,pose.armB);
  }
  c.restore();
}

function drawTodoReference(c,ch,pose){
  const fill=(color,path)=>drawYuji68Shape(c,color,path);
  const p=rigOf(ch),cx=626,hip=826,foot=1204,unit=.063;
  const body=referenceBody(c,ch,TODO_REFERENCE_PRO,cx,hip,foot,496,unit);
  const skin=ch.skin, skinDark=ch.skinDark, cloth=ch.cloth||skin;
  const shadeSkin=ch.clothDark, soft=mix(cloth,shadeSkin,.59);
  const deep=mix(shadeSkin,'#644737',.28), lit=mix(cloth,'#ffe0be',.30);
  const pants=ch.lower, folds=shade(pants,-.21), sash=ch.sash;
  const cat=ch.outfit==='todoMaoniang', gold=ch.accent, vest='#302531', pale='#ddcbdb', lilac='#a390a7';
  const ruffle=(x,y,w,n)=>{
    c.save();c.translate(x,y);c.scale(w/100,1);
    for(let i=0;i<n;i++){
      c.save();c.translate(i*100/n,0);c.scale(100/n/25,1);
      fill(i%2?pale:'#cab6c9','M0 19Q-2 9 3 2Q11 -8 19 1Q26 5 25 19Z');
      fill(lilac,'M0 19Q0 5 7 2Q5 11 11 19Z');c.restore();
    }
    c.restore();
  };
  c.save();c.rotate((pose.lean||0)*.53);c.scale(unit,unit);c.translate(-cx,-foot);
  // 裤裆固定在腰布下，阔腿、裤口与鞋子各随对应的腿摆动。
  c.save();body.upper();fill(folds,'M520 808H732L713 895L645 948H607L539 895Z');c.restore();
  for(const side of [-1,1]){
    const pivot=cx+side*92,angle=side<0?pose.legB:pose.legA,lift=side<0?pose.gojoLiftB:pose.gojoLiftA;
    c.save();body.leg(side,pivot);c.translate(pivot,hip-(lift||0)*.72);c.rotate(-(angle||0)*.76);c.scale(side,1);
    const ankle=p.ankleWidth==null?1:p.ankleWidth;
    c.save();c.scale(ankle,1);
    fill(shade(pants,-.13),'M-46 263H43L40 300H-43Z');
    if(cat){
      fill(vest,'M-44 269H42L40 333H-40Z');
      fill(sash,'M-42 282L42 319V327L-42 291ZM42 282L-41 319V327L42 291Z');
      fill(gold,'M-42 270H42V280H-42ZM-40 324H40V332H-40Z');
    }else fill(side<0?skinDark:skin,'M-40 298H38L40 332H-40Z');
    c.restore();
    if(ch.shoe!=='none'){
      const s=p.shoeScale||1;c.save();c.translate(0,378);c.scale(s,s);c.translate(0,-378);
      fill(ch.shoeColor,'M-40 327H39Q66 337 66 354L65 370H-53L-54 351Q-54 334-40 327Z');
      if(cat) fill(gold,'M-51 350Q-31 329 5 335Q35 331 56 351L59 360Q33 339 10 344L6 360H-1L-5 345Q-27 340-52 358Z');
      fill(ch.soleColor,'M-53 360H65V377H-53Z');c.restore();
    }
    const legPath='M-92 5L25 -17L92 216L65 263L52 272L33 275H-56L-85 239L-92 174Z';
    fill(pants,legPath);c.save();c.clip(YUJI68_LINES.get(legPath));
    fill(folds,side<0?'M-95 7H-54L-89 166ZM14 116L87 229L65 266L52 273H-9L-49 212L38 257Z':'M-93 7H-53L-92 167ZM13 115L87 228L66 263L51 274H-54L-85 239L-91 222L-22 254L38 209Z');
    c.restore();if(cat) ruffle(-53,264,107,6);c.restore();
  }
  function arm(side,angle){
    c.save();body.upper();c.translate(cx+side*124,530);c.rotate(-(angle||0));c.scale(side,1);body.arm();
    // 用肩肌、上臂和前臂的受光面表现体积，外沿仍是原来的方臂。
    const base=side<0?skinDark:skin;
    const mid=mix(base,shadeSkin,.49), core=mix(base,deep,.46);
    const light=mix(base,'#ffe0be',side<0?.23:.34);
    c.fillStyle=base;c.fillRect(-4,0,78,314);
    fill(mid,'M-4 31Q7 65 31 75Q16 92 17 115Q18 137 37 152Q23 173 24 193L12 268L15 288H-4ZM34 83Q57 68 74 53V68Q57 84 34 83Z');
    fill(light,'M16 7H53L74 17V41Q60 65 34 70Q16 61 9 40ZM43 84Q60 80 67 104Q73 130 47 146Q30 141 27 123Q24 101 43 84ZM50 164Q63 161 70 181L62 220L48 253L28 272L36 218Q34 184 50 164Z');
    fill(core,'M15 137Q28 150 47 148Q33 157 28 169Q21 157 15 137Z');
    if(cat){
      ruffle(-8,71,86,5);
      c.save();c.translate(0,123);c.scale(1,-1);ruffle(-8,0,86,5);c.restore();
      fill(sash,'M-6 87Q33 93 76 87V105Q31 112-6 105Z');
      fill(vest,'M-4 182Q32 175 74 182V294H-4Z');
      fill(sash,'M1 196L64 238L4 278L14 286L75 239L11 188ZM69 195L5 237L66 284L74 274L20 237L75 201Z');
      fill(gold,'M-4 185H74V195H-4ZM-4 282H74V294H-4Z');
      ruffle(-8,168,87,5);
    }
    c.restore();
  }
  arm(-1,pose.armB);
  c.save();body.upper();
  const waist=Math.max(-24,Math.min(35,(1-body.waistRatio)*112));
  const waistL=508+waist,waistR=744-waist;
  const torso=`M494 531L567 503L574 472H679L686 503L760 531L752 683L${737-waist} 744L742 785H511L${514+waist} 744L502 686Z`;
  // 肤色在腰带上沿下方 1px 截断；与腰带共用端点和弧度，不靠加宽遮瑕。
  c.save();c.clip(GameRender.path(`M370 455H877V741H${waistR}Q626 763 ${waistL} 741H370Z`));
  fill(cloth,torso);c.save();c.clip(YUJI68_LINES.get(torso));
  fill(lit,'M503 551L556 547L609 563L599 603L544 614L506 593ZM645 565L700 547L750 551L747 592L710 614L653 604ZM557 647L626 633L697 647L682 661L627 654L572 662ZM572 685L626 680L683 685L691 697L673 707H582L562 698Z');
  fill(soft,'M499 530L559 536L584 544L530 545ZM752 530L693 536L669 544L721 545ZM493 569V603L542 630L613 621L626 558L642 621L711 630L760 603V569L792 628H756L752 684L734 705L728 752H679L682 719L696 698L681 677L698 647L627 632L555 647L572 677L557 699L573 719L576 751H528L519 709L501 683L488 628H461Z');
  fill(deep,'M500 630L541 650L554 647L535 675L519 688L530 716L531 752L513 747L510 705L498 681ZM752 630L713 650L698 647L717 675L734 688L724 717L722 752L741 747L744 706L754 680Z');
  fill(shadeSkin,'M572 678L627 661L681 678ZM572 718L627 700L681 718ZM583 753L627 740L671 753Z');
  fill(mix(skinDark,deep,.64),'M565 481H688L686 508Q679 525 626 531Q577 527 566 508Z');c.restore();c.restore();
  fill('#343743','M563 506L568 503Q577 531 626 556Q673 531 684 502L689 506Q680 536 626 563Q575 538 563 506Z');
  fill('#626372','M619 554H635L633 582H621Z');fill('#a9a7aa','M623 557H631V579H623Z');
  const belt=`M${waistL} 740Q626 762 ${waistR} 740L${742-waist} 777L747 834Q626 852 505 834L${512+waist} 778Z`;
  if(cat){
    for(const side of [-1,1]){
      c.save();c.translate(cx,0);c.scale(side,1);
      fill(gold,'M54 495L77 501L124 524Q113 562 122 611L129 716L55 726L47 645L46 551L56 526Z');
      fill(vest,'M61 497L78 507L117 526Q106 565 115 612L120 708L62 716L54 645L53 552L63 529Z');
      fill('#231c27','M111 623L120 708L62 716L57 664Z');
      c.strokeStyle=gold;c.lineWidth=4;
      c.stroke(GameRender.path('M65 566C44 550 50 536 63 542Q74 547 65 566C78 546 95 551 91 562Q87 573 65 566C51 554 35 559 39 570Q45 581 65 566'));
      fill(gold,'M59 569Q65 561 72 569L70 586H62Z');
      fill(sash,'M60 585Q65 579 72 585L82 625Q65 635 50 624Z');c.restore();
    }
    fill(sash,'M557 554L695 578L695 587L556 564ZM695 554L557 578V587L696 564Z');
    // 腰头与绳结贴在躯干；只让悬挂部件绕各自挂点摆动。直接读当前姿势，便于暂停、换向和导出。
    const legNear=pose.legA||0, legFar=pose.legB||0;
    const limit=(v,m)=>Math.max(-m,Math.min(m,v));
    const swing=limit((legNear-legFar)*.22,.19);
    const lift=limit(((pose.gojoLiftA||0)-(pose.gojoLiftB||0))*.006,.08);
    for(const side of [-1,1]){
      const kick=limit((side>0?legNear:legFar)*.38,.24);
      c.save();c.translate(cx+side*(81-waist*.62),770);c.scale(side,1);
      c.save();c.rotate(-kick-side*swing*.24);
      fill('#512a42','M-47 -5L27 -16L67 70L124 168L104 194L64 132L-7 111Z');
      fill(sash,'M-40 -5L26 -11L61 66L94 127L22 104L-11 87Z');
      fill('#442b40','M8 67L94 127L22 106L-13 93Z');c.restore();
      c.save();c.rotate(-kick*.73-side*(swing+lift)*.31);
      fill(lilac,'M-56 0L24 -15Q47 27 74 53L126 82L102 108L94 93L73 83L49 73L35 54L12 49L-17 29Z');
      fill(pale,'M-50 -2L24 -12Q31 14 44 31Q56 48 79 52L126 82Q104 94 71 91Q53 88 53 73Q46 61 28 63Q7 65 10 48Q-4 38-21 39Q-35 32-50 -2Z');
      fill(lilac,'M-17 26Q-6 26 10 48L7 57Q-1 45-21 39ZM37 47Q53 52 65 69Q58 68 53 76Q50 64 30 63ZM80 74Q98 80 126 82Q109 90 91 90Z');
      fill(shade(sash,-.05),'M-47 -14Q-20 -29 25 -16L57 28Q26 31-3 19L-34 12Z');c.restore();
      c.restore();
    }
    fill(vest,belt);ruffle(waistL,733,waistR-waistL,11);
    c.save();c.translate(cx,781);c.rotate(swing+lift*.58);
    fill('#261f2b','M-29 4L34 4L65 204L-14 251L-23 238L-65 212Z');
    fill('#ac813e','M-34 7L21 4L41 192L-22 241L-14 164Z');
    fill('#602d48','M-27 9L14 10L32 187L-11 222L-4 160Z');
    fill(gold,'M-28 7L35 4L54 202L15 222L-59 182Z');
    fill(sash,'M-20 12L27 9L45 197L15 212L-50 177Z');
    fill(gold,'M-48 173Q3 156 34 121L35 128Q5 160-48 178ZM-41 181Q6 164 36 131L37 136Q10 168-37 184Z');
    for(const [x,y] of [[16,67],[-21,111],[21,191]]){
      c.save();c.translate(x,y);
      for(let i=0;i<5;i++){fill(gold,'M0 -3Q-8 -9-3 -13Q4 -16 4 -8Z');c.rotate(Math.PI*2/5);}
      fill('#edc875','M-2 -2H2V2H-2Z');c.restore();
    }
    c.restore();
    const ropeWidth=waistR-waistL;
    fill(shade(sash,-.32),`M${waistL-2} 759Q626 779 ${waistR+2} 759L${waistR+4} 781Q626 807 ${waistL-4} 781Z`);
    for(let i=0;i<14;i++){
      const t=i/13;
      c.save();c.translate(waistL+t*ropeWidth,766+Math.sin(t*Math.PI)*11);c.rotate((.5-t)*.38);
      fill(i%2?sash:mix(sash,'#a44967',.45),'M-10 -1Q-8 -10 0 -9L9 -4Q15 1 9 9Q3 13-4 9Z');
      fill(shade(sash,-.19),'M-8 4Q0 10 11 3Q10 10 3 11L-5 8Z');c.restore();
    }
    fill(sash,'M625 775C602 738 565 741 558 759C546 789 586 802 619 791L626 786C658 800 697 792 695 766C695 742 664 738 643 752Z');
    fill(shade(sash,-.27),'M619 781Q597 749 577 761Q562 775 595 783ZM635 780Q657 749 677 760Q693 775 659 783Z');
    fill(mix(sash,'#c05878',.45),'M558 760Q576 732 600 748Q613 755 620 768Q595 746 572 762L564 770ZM634 768Q650 740 679 746Q692 750 695 767Q682 749 658 758Z');
    c.save();c.translate(cx,773);c.rotate(swing*.43-lift*.35);c.translate(-cx,-773);
    fill(gold,'M613 776Q614 761 626 761Q638 761 640 777L635 779Q632 768 626 768Q620 768 618 779Z');
    fill('#8a622b','M626 775C656 775 662 799 652 817Q642 833 626 832Q604 832 598 812C590 795 601 776 626 775Z');
    fill(gold,'M626 777Q650 777 652 800Q643 821 628 825Q607 827 600 803Q601 780 626 777Z');
    fill('#e7bf6b','M604 794Q610 779 626 780Q628 785 622 790Z');
    fill('#fae09a','M599 797H653V802H599Z');fill(vest,'M623 814Q616 812 621 806Q626 801 631 806Q636 812 629 815L628 829H624Z');
    c.restore();
  }else{
    fill(sash,belt);c.save();c.clip(YUJI68_LINES.get(belt));
    const beltShade=mix(sash,'#696873',.47);
    fill(beltShade,'M498 749L530 773L617 786L747 759L752 780L620 789L498 780ZM504 802L629 822L502 821ZM748 795L662 822L747 817Z');c.restore();
  }
  c.restore();
  c.save();body.upper();body.head();
  const face='M488 351Q474 344 467 354Q445 397 495 425Q509 477 579 491Q626 501 675 491Q745 478 757 425Q806 403 785 354Q776 343 764 350L753 252Q626 187 500 252Z';
  fill(skin,face);c.save();c.clip(YUJI68_LINES.get(face));c.fillStyle=skinDark;c.fillRect(449,227,177,274);
  const scar=mix(skinDark,'#805d52',.47),scarDark=mix(scar,'#735346',.3);
  fill(scar,'M670 254L726 249L718 297L707 332L728 347L721 374L695 424L700 374L679 366L677 323L662 309Z');
  fill(scarDark,'M662 309L718 297L707 332H678L677 323ZM679 366L728 347L721 374L695 424L700 374Z');
  c.restore();
  if(cat){
    for(const side of [-1,1]){
      c.save();c.translate(cx+side*111,217);c.scale(side,1);
      c.rotate((ch.todoEarAngle||0)*Math.PI/180);
      const s=(ch.todoEarSize==null?100:ch.todoEarSize)/100;c.scale(s,s);
      fill('#352637','M-31 -8Q-4 -43 53 -65Q67 -22 38 24Z');
      fill('#ad5d70','M-10 -7Q12 -32 46 -51Q52 -19 32 12Z');
      fill('#e3a0a7','M-7 -5L15 -24L33 -25L26 -17L40 -15L31 -8L37 -3L29 11Z');c.restore();
    }
  }
  if(ch.hairType==='todoTopknotFlat'){
    const x=ch.gojoHairX||0,y=ch.gojoHairY||0;
    const w=(ch.gojoHairWidth==null?100:ch.gojoHairWidth)/100,h=(ch.gojoHairHeight==null?100:ch.gojoHairHeight)/100;
    c.translate(cx+x/unit,261+y/unit);c.scale(w,h);c.translate(-cx,-261);
    const hair=ch.hair, dark=ch.hairDark, shine=mix(hair,'#53525d',.30);
    fill(hair,'M555 170C519 169 517 136 547 124Q550 143 563 150C528 118 560 76 597 99C608 68 641 68 657 99C694 74 725 117 690 151Q704 147 707 124C738 134 734 170 701 170L672 185H580ZM582 142Q581 122 593 109Q569 114 582 142ZM606 144Q626 123 648 144Q630 107 606 144ZM672 143Q689 117 661 109Q674 123 672 143Z');
    fill(dark,'M491 387L479 353Q475 343 468 351Q455 323 460 283L478 238Q539 157 627 158Q716 157 775 238L793 283Q798 326 785 351Q778 344 774 353L762 387L759 322L749 295L720 300L726 250Q626 275 528 250L534 300L506 295L494 325Z');
    fill(hair,'M479 239Q540 157 627 158Q715 157 775 239Q780 270 724 287L726 250Q626 275 528 250L533 285Q480 275 479 239Z');
    fill(shine,'M528 192Q546 176 575 167Q561 211 582 240Q527 228 528 192ZM576 166Q626 150 662 167Q659 213 636 261H614Q580 232 576 166ZM663 168Q699 175 725 192Q716 231 655 241Q677 218 663 168Z');
  }else if(ch.hairType){
    c.translate(cx,343);c.scale(151/p.headR,151/p.headR);drawHair(c,ch,0,p.headR);
  }
  c.restore();arm(1,pose.armA);c.restore();
}

const CHOSO_FLAT_PRO = {...CHARS.choso.pro};
function drawChosoFlat(c,ch,pose){
  const fill=(color,path)=>drawYuji68Shape(c,color,path);
  const cx=512,hip=960,foot=1494,unit=.050;
  const body=referenceBody(c,ch,CHOSO_FLAT_PRO,cx,hip,foot,613,unit), p=rigOf(ch);
  const {skin,skinDark,cloth,clothDark,lower}=ch;
  const purple=ch.accent||'#513553', mid=shade(purple,-.13), dark=shade(purple,-.28), gleam=shade(purple,.11);
  c.save();c.rotate((pose.lean||0)*.52);c.scale(unit,unit);c.translate(-cx,-foot);
  c.save();body.upper();fill(lower,'M407 946H615L620 1148L512 1248L404 1148Z');c.restore();
  for(const side of [-1,1]){
    const pivot=cx+side*99, angle=side<0?pose.legB:pose.legA, lift=side<0?pose.gojoLiftB:pose.gojoLiftA;
    c.save();body.leg(side,pivot);c.translate(pivot,hip-(lift||0)*.88);c.rotate(-(angle||0)*.67);c.scale(side,1);
    const s=p.shoeScale||1;
    c.save();c.scale(p.ankleWidth==null?1:p.ankleWidth,1);
    fill(ch.wraps,'M-48 379H46L42 450H-41Z');
    fill(ch.wrapShade,'M-47 395Q0 402 45 394L44 409Q1 419-46 411ZM-43 423Q0 431 43 422V429Q0 438-42 430Z');c.restore();
    if(ch.shoe!=='none'){
      c.save();c.translate(0,534);c.scale(s,s);c.translate(0,-534);
      fill(ch.shoeColor,'M-49 433Q0 451 43 433L44 464Q48 476 61 485L66 508V528H-66V491Q-64 480-52 471Z');
      fill(ch.soleColor,'M-66 507H66V524Q66 534 55 534H-54Q-66 534-66 524Z');c.restore();
    }
    const leg='M-106 2Q-105 -25 -74 -25H22Q46 -25 54 6L83 174L123 303L111 329L82 374Q66 398 17 400Q-40 405-63 387L-103 353L-109 283Z';
    fill(lower,leg);c.save();c.clip(YUJI68_LINES.get(leg));
    const fold=mix(lower,'#767477',.47);
    fill(fold,'M58 98L96 212L24 120L-54 90L-106 215L-106 28ZM-108 243L-89 346L-30 324L-65 369L-30 382L37 304L42 218L83 315L30 377L124 306L112 346L75 389L38 400H-40L-104 355Z');
    c.restore();c.restore();
  }
  // 腋下到腰侧的灰色内衬属于衣身，留在白袖后方，不参与手臂旋转。
  c.save();body.upper();
  for(const side of [-1,1]){
    c.save();c.translate(cx+side*146,708);c.scale(side,1);
    // 大块灰影是衣身内衬，收进躯干侧边；不带动这块阴影抬手。
    fill(clothDark,'M-24 55L7 92L13 167L9 294L2 372H-22L-30 165Z');
    c.restore();
  }
  c.restore();
  function sleeve(side,angle,layer){
    c.save();body.upper();c.translate(cx+side*146,708);c.rotate(-(angle||0));c.scale(side,1);body.arm();
    // 按独立袖片分层：远侧整只在衣襟后，近侧只将袖口和手放到衣襟前。
    if(layer){c.beginPath();c.rect(-32,layer==='root'?-44:98,200,layer==='root'?142:296);c.clip();}
    const hand=side<0?skinDark:skin;
    fill(hand,'M15 307H89L86 357Q85 371 73 372H27Q15 372 15 359Z');
    fill(mix(hand,'#ac7b69',.32),'M15 307H89L88 326L32 336L28 356Q30 365 80 366Q76 372 67 372H27Q15 372 15 359Z');
    const part='M-20 -10Q12 -44 49 18L141 265Q108 305 15 330L12 279L17 166L10 91Z';
    fill(cloth,part);c.save();c.clip(YUJI68_LINES.get(part));
    fill(clothDark,'M-26 -10Q5 -49 37 -5L49 18Q20 10-2 43ZM11 88L33 154L45 129L31 207L24 283L40 323L14 335L9 262ZM141 265L79 228L115 293Z');
    c.restore();
    c.restore();
  }
  sleeve(-1,pose.armB);
  sleeve(1,pose.armA,'root');
  c.save();body.upper();
  const w=Math.max(-22,Math.min(29,(1-body.waistRatio)*92));
  fill(mid,`M345 712L396 679H628L680 712L638 864L${632-w} 933L650 1036L625 1054L634 1156L590 1177L582 1208Q512 1235 441 1208L433 1177L389 1156L398 1054L373 1036L${391+w} 933L384 864Z`);
  fill(cloth,'M467 701H556L512 789Z');fill(clothDark,'M469 708H554L547 720L512 725L476 718Z');
  fill(dark,'M441 703L511 788L448 881L386 895L384 864L375 766ZM628 703L651 766L638 864L629 899L544 892ZM445 878L387 892L499 891L549 835Q505 863 445 878ZM422 956Q510 973 602 956Q570 985 499 1031ZM410 964L429 975L437 1035L463 1126L431 1078ZM601 963L613 965L583 1142L547 1170L588 1070Z');
  fill(purple,`M${392+w} 893Q513 900 ${632-w} 893V923Q511 938 ${392+w} 923ZM${390+w} 932Q512 942 ${634-w} 932L643 952Q512 976 381 952Z`);
  // 紫色肩片属于背心，固定在躯干空间；手臂只带动白袖和手。
  for(const side of [-1,1]){
    c.save();c.translate(cx+side*146,708);c.scale(side,1);
    const shoulder='M-54 -6L-18 -27L15 -32L52 -16Q62 -15 60 -4L33 44L-17 145L-25 95Z';
    fill(mid,shoulder);c.save();c.clip(YUJI68_LINES.get(shoulder));
    fill(gleam,'M-25 -29L-15 -30L-45 52L-52 50ZM0 -34L12 -33L-24 79L-31 87L-40 83ZM25 -31L35 -28L-6 101L-12 108L-20 105ZM46 -24L54 -21L12 97L5 107L-1 100Z');
    c.restore();c.restore();
  }
  fill(dark,'M367 600Q512 548 657 600L643 652H381Z');
  fill(skinDark,'M466 589H558V638H466Z');
  fill(purple,'M367 600Q447 628 512 630Q587 624 657 600L648 645L663 654L659 681Q589 714 512 712Q434 714 365 681L359 656L377 642Z');
  fill(dark,'M377 640Q447 664 512 674Q585 665 648 640L661 654Q584 686 512 697Q432 686 361 658Z');
  c.restore();
  sleeve(1,pose.armA,'front');
  c.save();body.upper();body.head();
  const face='M344 475Q331 369 402 322Q510 259 628 320Q691 367 679 483Q676 546 619 583Q574 614 512 614Q449 613 404 580Q352 546 344 475Z';
  fill(skin,face);c.save();c.clip(YUJI68_LINES.get(face));c.fillStyle=skinDark;c.fillRect(328,283,184,334);c.restore();
  if(ch.chosoMark!==false){c.fillStyle='#302633';c.fillRect(459,477,106,14);}
  if(ch.hairType==='chosoBuns'){
    const scale=(ch.chosoHairSize==null?100:ch.chosoHairSize)/100;
    c.translate(cx+(ch.chosoHairX||0)/unit,300+(ch.chosoHairY||0)/unit);c.scale(scale,scale);c.translate(-cx,-300);
    const hair=ch.hair, low=ch.hairDark;
    fill(hair,'M309 320Q225 328 190 342Q243 331 276 287Q207 270 173 230Q222 256 284 237Q227 185 220 137Q263 194 324 194Q302 135 257 103Q330 123 345 141Q332 99 316 80Q382 119 403 178Q420 123 413 67Q441 99 445 166Q480 134 486 104Q495 149 463 190Q497 191 512 206Q537 192 566 191Q526 152 536 97Q547 144 578 171Q575 121 615 72Q602 125 620 175Q657 110 743 93Q686 126 659 193Q754 180 789 122Q775 188 727 229Q802 240 844 214Q812 252 744 274Q780 307 834 320Q790 335 733 323Q763 349 776 390Q737 348 711 350Q723 392 767 409Q739 422 709 410L751 460L704 449L733 494L698 477Q696 507 675 531L674 480L651 508L655 463L633 498Q652 444 630 390Q632 427 618 452Q630 400 603 366L588 340Q605 389 578 430Q591 377 569 327L555 322Q580 378 543 428Q563 379 541 321Q522 317 512 323Q490 317 477 322Q468 377 488 417Q473 400 463 365L470 430Q447 385 463 322L443 330Q426 369 437 418Q420 389 427 341Q400 367 414 445Q391 410 392 380Q377 418 398 491Q377 464 370 425Q361 458 379 509Q357 486 348 455Q340 480 356 535Q329 513 325 476L288 494L321 443L269 459L308 416Q288 424 258 418Q293 400 298 381L298 351Q267 371 248 400Q254 351 309 320Z');
    // 后束的暗面向各自发根收拢，额前的两片发盖单独叠在前面。
    fill(low,'M273 303Q323 245 375 244Q344 270 310 328Q320 305 332 281ZM643 239Q701 234 773 307Q732 299 699 293L724 321Q675 299 643 239ZM345 141Q375 162 391 226L403 211Q391 164 345 141ZM580 146Q576 182 579 202L611 216L619 174Q610 202 602 206L585 199ZM391 225Q451 179 512 219Q552 180 619 218L623 226Q550 195 520 232L511 259L503 231Q448 200 391 225Z');
    const front=mix(hair,'#57433c',.27);
    fill(front,'M298 381Q328 332 336 293Q365 236 419 208Q468 179 512 219Q551 185 601 211Q651 232 681 284Q690 334 719 383Q674 346 636 315Q658 343 664 381Q631 338 590 310Q557 283 537 292Q520 298 512 322Q497 289 480 290Q455 291 419 326Q388 357 358 404Q357 365 378 322Q329 351 298 381Z');
    fill(low,'M337 332Q367 276 418 244Q454 226 486 240Q456 226 422 227Q469 203 505 231L504 279Q485 246 445 254Q396 271 337 332ZM520 276Q523 228 544 220Q564 213 597 226Q564 224 537 241Q600 226 679 324Q616 267 576 253Q538 247 520 276Z');
    // 参考图的深色不是零散亮条：发束根部、鬓发下层与细刘海根部各有连贯暗面。
    const under=mix(low,'#201817',.43);
    fill(low,'M317 81Q374 120 403 178L390 226Q379 176 345 141Q335 109 317 81ZM414 70Q422 113 403 178Q413 179 429 171Q441 139 429 108ZM738 95Q673 121 644 151Q620 175 611 216L622 222Q636 180 659 193Q682 133 738 95Z');
    fill(low,'M190 342Q257 325 292 290L332 280Q314 298 296 323Q260 349 190 342ZM698 292Q730 297 774 307Q803 317 831 320Q788 330 734 323L754 344Q717 329 698 292Z');
    fill(under,'M348 455Q359 424 368 402Q359 461 378 507Q359 486 348 455ZM393 383Q408 355 426 343Q412 365 409 387L414 444Q396 417 393 383ZM447 328L463 322Q448 377 470 430Q450 396 454 363L448 368Q445 350 447 328ZM476 310Q491 300 511 322L480 321Q473 363 488 417Q468 386 469 351ZM514 322Q527 300 542 306L555 322L541 321Q562 374 543 428Q552 386 542 352ZM570 326L588 340Q601 382 578 430Q590 378 570 326ZM631 388Q657 421 651 465L633 498Q647 458 631 388ZM666 430L681 450Q685 499 675 530L674 481L652 507Q667 472 666 430Z');
    fill(mix(front,low,.62),'M352 376Q400 321 451 301Q483 278 502 307L512 322Q493 308 477 322Q446 326 420 347Q381 373 360 403ZM512 322Q524 292 540 292Q569 296 605 328Q640 352 661 386Q628 363 604 349Q567 324 546 321Q528 317 512 322Z');
  }else if(ch.hairType){c.translate(cx,430);c.scale(157/p.headR,157/p.headR);drawHair(c,ch,0,p.headR);}
  c.restore();
  c.restore();
}

function drawChosoSheet(c,ch,pose){
  const fill=(color,path)=>drawYuji68Shape(c,color,path);
  const cx=307,hip=703,foot=1002,unit=.075, p=rigOf(ch);
  const body=referenceBody(c,ch,CHOSO_FLAT_PRO,cx,hip,foot,394,unit);
  const purple=ch.accent, dark=shade(purple,-.24), light=shade(purple,.17);
  c.save();c.scale(unit,unit);c.translate(-cx,-foot);
  c.save();body.upper();fill(ch.lower,'M200 676H414L415 775L311 829L197 779Z');c.restore();
  for(const side of [-1,1]){
    const pivot=cx+side*72, angle=side<0?pose.legB:pose.legA, lift=side<0?pose.gojoLiftB:pose.gojoLiftA;
    c.save();body.leg(side,pivot);c.translate(pivot,hip-(lift||0)*.59);c.rotate(-(angle||0)*.67);c.scale(side,1);
    c.save();c.scale(p.ankleWidth==null?1:p.ankleWidth,1);
    fill(ch.wraps,'M-31 192H28L25 239Q0 248-29 237Z');
    fill(ch.wrapShade,'M-31 198H28L27 214Q0 222-31 215Z');c.restore();
    if(ch.shoe!=='none'){
      c.save();c.translate(0,299);c.scale(p.shoeScale||1,p.shoeScale||1);c.translate(0,-299);
      fill(ch.shoeColor,'M-30 230Q-5 239 27 230Q36 228 33 240Q30 250 45 264Q56 273 56 286V294H-36V273Q-33 266-32 253Z');
      fill(ch.soleColor,'M-36 281Q-27 284-11 283H56V291Q56 299 47 299H-28Q-36 299-36 291Z');c.restore();
    }
    const leg='M-70 -22Q-69 -41-50 -42H15Q40 -40 47 -13L80 135Q73 156 47 184Q37 199 23 206Q-9 211-33 203Q-53 195-67 173Z';
    fill(ch.lower,leg);c.save();c.clip(YUJI68_LINES.get(leg));
    fill(ch.clothDark,'M-71 -24H37L46 31L-38 22L-15 56L-28 110L-65 127ZM24 83L70 168L31 186ZM-71 151L-19 187L47 151L80 126L66 172L32 212H-41Z');c.restore();c.restore();
  }
  function sleeve(side,angle,layer){
    c.save();body.upper();c.translate(cx+side*91,476);c.rotate(-(angle||0));c.scale(side,1);body.arm();
    if(layer){c.beginPath();c.rect(-38,layer==='root'?-54:93,158,layer==='root'?147:199);c.clip();}
    const hand=side<0?ch.skinDark:ch.skin;
    fill(mix(hand,'#a78975',.34),'M17 194L78 190L88 250Q93 268 66 271H38Q23 271 22 254Z');
    fill(hand,'M23 193L77 190L87 252Q89 263 72 263H42Q31 263 29 251Z');
    const arm='M-23 8Q-20 -25 10 -25Q25 -23 34 1L118 184Q86 221 6 232L-1 174L4 66Z';
    fill(ch.cloth,arm);c.save();c.clip(YUJI68_LINES.get(arm));
    fill(ch.clothDark,'M-24 8Q-18 -25 11 -28L25 -14L4 15L-4 46ZM7 132L36 86L26 161L6 228L-1 171ZM118 184L61 148L96 209Z');c.restore();c.restore();
  }
  sleeve(-1,pose.armB);sleeve(1,pose.armA,'root');
  c.save();body.upper();
  const w=Math.max(-20,Math.min(24,(1-body.waistRatio)*75));
  const left=210+w,right=399-w;
  fill(purple,`M176 467Q198 448 232 437H379Q407 449 433 468L401 541L${right} 592L${right-5} 604L${right+1} 648L${right+7} 653L419 707Q407 719 390 725Q375 799 307 806Q238 804 219 725L189 708L${left-5} 651L${left+4} 604L${left} 594L208 541Z`);
  fill(ch.cloth,'M271 467H342L307 532Z');fill(ch.clothDark,'M273 473H339L332 487Q308 494 280 484Z');
  fill(dark,`M213 593L306 532L248 604H${left+11}ZM258 603L366 584L${right-1} 595L${right-6} 604ZM${left} 612L274 627L${left+1} 637ZM${right-1} 615L317 632H${right+1}ZM238 655L326 677L376 657L358 707L324 766L266 762L374 687L376 656ZM224 657L248 660L266 734Z`);
  for(const side of [-1,1]){
    c.save();c.translate(cx+side*92,465);c.scale(side,1);
    fill(light,'M-7 -14L1 -12L-23 59L-23 42ZM6 -10L14 -6L-11 65L-12 44ZM20 -3L27 1L0 70L2 51Z');c.restore();
  }
  fill(dark,'M211 401Q229 377 306 378Q379 380 399 401L389 433H219Z');
  fill(ch.skinDark,'M275 380H335V415H275Z');
  fill(purple,'M211 400Q253 417 305 412Q360 414 400 399L394 429L391 437L400 447Q355 478 307 478Q257 473 211 447L218 437Z');
  fill(dark,'M218 430Q303 447 393 426L391 437Q349 449 308 460Q263 451 219 439Z');
  c.restore();sleeve(1,pose.armA,'front');
  c.save();body.upper();body.head();
  const hairScale=(ch.chosoHairSize==null?100:ch.chosoHairSize)/100;
  function hairTransform(){c.translate(cx+(ch.chosoHairX||0)/unit,194+(ch.chosoHairY||0)/unit);c.scale(hairScale,hairScale);c.translate(-cx,-194);}
  if(ch.hairType==='chosoBuns'){
    c.save();hairTransform();
    fill(ch.hair,'M146 312Q144 293 157 273Q135 284 118 276Q145 272 158 249Q143 252 126 248Q151 241 164 219Q133 228 101 209Q137 210 164 175Q129 181 99 150Q125 161 158 145Q125 126 127 76Q155 113 198 119Q172 93 179 46Q189 78 215 101Q218 63 251 45Q230 70 232 105Q255 96 278 73Q275 91 260 102Q301 88 351 103Q337 89 336 73Q352 89 371 101Q375 71 355 46Q390 63 397 102Q426 82 435 47Q448 82 421 117Q461 113 488 94Q482 127 452 145L509 176Q482 188 448 175Q472 195 501 210Q477 221 442 204Q456 234 485 249Q471 255 450 247Q458 265 487 274Q467 285 446 275Q459 291 461 315L442 296Q451 324 430 344L422 335L415 362L407 346Q400 363 391 374L385 343H227L219 374Q209 365 204 350L196 365Q185 351 186 334L175 341Q164 327 161 304Z');c.restore();
  }
  const face='M199 294Q184 293 180 312Q174 333 195 345Q204 350 216 348Q244 394 307 395Q367 395 394 349Q409 351 420 340Q436 324 430 308Q424 290 409 293L409 237Q391 193 307 190Q227 190 201 241Z';
  fill(ch.skin,face);c.save();c.clip(YUJI68_LINES.get(face));c.fillStyle=ch.skinDark;c.fillRect(170,186,137,215);c.restore();
  if(ch.chosoMark!==false){c.fillStyle='#302633';c.fillRect(268,310,76,10);}
  if(ch.hairType==='chosoBuns'){
    c.save();hairTransform();
    fill(ch.hairDark,'M162 296Q167 218 198 177Q241 118 307 155Q362 120 408 170Q443 211 445 289L432 303Q433 290 421 294Q408 320 392 332Q407 300 395 264Q395 292 381 316Q389 294 381 252Q369 286 350 299Q371 261 362 212Q354 207 348 205Q352 244 328 271Q340 228 328 200Q317 196 306 205Q297 198 286 202Q276 224 286 268Q262 242 267 204Q248 218 253 249L263 285Q240 265 232 238Q224 270 244 300Q226 288 216 267Q211 296 221 331Q205 318 189 294Q181 294 177 309Z');
    fill(mix(ch.hair,'#5a4941',.33),'M149 248Q177 215 184 186Q215 124 268 116Q290 113 308 136Q328 113 353 117Q401 123 434 180L457 205Q433 197 405 180Q430 207 442 251Q419 219 397 204Q411 240 395 264Q398 224 375 195Q370 180 356 171Q375 201 363 238Q361 188 332 176Q319 174 308 186Q297 174 278 176Q245 185 252 246Q224 220 244 176Q208 209 215 253Q198 239 204 217Q179 238 149 248Z');
    fill(ch.hairDark,'M188 189Q222 143 257 144Q224 158 188 189ZM260 161L286 146Q301 153 309 177Q326 148 341 143L368 147Q332 158 309 192Q289 163 260 161ZM374 152Q397 153 411 171Q394 160 374 152Z');
    c.restore();
  }else if(ch.hairType){c.translate(cx,251);c.scale(102/p.headR,102/p.headR);drawHair(c,ch,0,p.headR);}
  c.restore();c.restore();
}

const URAUME_REFERENCE_PRO=rigOf(CHARS.uraume);
function drawUraumeReference(c,ch,pose){
  const fill=(color,path)=>drawYuji68Shape(c,color,path);
  const cx=269,hip=795,foot=1092,unit=.061, p=rigOf(ch);
  const body=referenceBody(c,ch,URAUME_REFERENCE_PRO,cx,hip,foot,350,unit);
  const white='#e5e7ee', whiteShade='#adb2bf', sock='#f0eee7';
  const black=ch.cloth, dark=ch.clothDark, purple=ch.lower, purpleDark=shade(purple,-.24);
  const a=pose.legA||0,b=pose.legB||0;
  const spread=Math.min(77,Math.abs(Math.sin(a)-Math.sin(b))*62);
  c.save();c.rotate((pose.lean||0)*.48);c.scale(unit,unit);c.translate(-cx,-foot);
  // 足袋和草履单独随腿走；上面的长袴是整体衣摆，不把左右裤腿画穿外袍。
  for(const side of [-1,1]){
    const pivot=cx+side*36,angle=side<0?b:a,lift=side<0?pose.gojoLiftB:pose.gojoLiftA;
    c.save();body.leg(side,pivot);c.translate(pivot,hip-(lift||0)*.75);c.rotate(-angle*.59);c.scale(side,1);
    c.save();c.scale(p.ankleWidth==null?1:p.ankleWidth,1);
    fill(sock,'M-38 150H33L28 254Q37 266 36 279V288H-36V269L-30 252Z');
    fill('#a9aaa4','M-38 150H33L30 207L25 254Q14 260 3 256L-1 225L-9 250L-29 245Z');c.restore();
    if(ch.shoe!=='none'){
      const size=p.shoeScale||1;c.save();c.translate(0,297);c.scale(size/.84,size/.84);c.translate(0,-297);
      fill(ch.soleColor,'M-38 280Q-33 267-23 266H22Q38 271 38 286L36 294Q0 301-38 293Z');
      fill(ch.shoeColor,'M-35 282Q-32 267-23 265Q-11 262-4 268L1 279L4 269Q17 260 28 270Q35 276 35 287Q17 291 3 288L0 284L-4 289Q-37 292-35 282Z');
      fill(ch.strapColor,'M-35 269Q-21 267 0 281Q16 268 33 266L35 273Q17 275 3 285H-3Q-17 277-35 276Z');c.restore();
    }
    c.restore();
  }
  function sleeve(side,angle){
    const pale=side<0;
    c.save();body.upper();c.translate(cx+side*94,464);c.rotate(-(angle||0)*.83);c.scale(side,1);body.arm();
    fill(pale?whiteShade:dark,'M-40 156L104 203L72 281Q50 325 10 309L-22 262Z');
    fill(ch.skin,'M25 225L88 225L88 269Q81 289 63 290Q43 287 35 275L21 252Z');
    fill(shade(ch.skinDark,-.11),'M71 232L88 230L88 266Q81 284 70 288L72 273L64 262Z');
    if(pale){
      fill(white,'M-22 -18Q15 -18 44 16L118 217Q72 253 11 247L-13 234L-25 117Z');
      fill('#c6cbd5','M-22 -18Q5 -18 21 3L3 60L-9 160L11 247L-13 234L-25 117Z M92 151L118 217L96 231L91 206Z');
    }else{
      fill(black,'M-23 -19Q15 -20 44 9Q61 27 72 76L117 220Q77 256 16 249L-18 224L-29 88Z');
      fill(dark,'M-20 4L-3 46Q8 124 27 160L56 195L16 178L-9 152L-29 88Z M78 125L104 178L113 207L70 198L92 186Z');
    }
    c.restore();
  }
  sleeve(-1,pose.armB);
  c.save();body.upper();
  const waist=Math.max(-22,Math.min(24,(1-body.waistRatio)*80));
  const pull=Math.max(-20,Math.min(20,(a+b)*23));
  // 衣摆在腰上固定，开幅逐渐往下增加；浅里衣、紫袴和黑外袍分三层。
  c.save();c.translate(cx,hip);c.transform(1,0,pull/257,1,-cx,-hip);
  c.save();c.translate(cx,0);c.scale(1+spread/288,1);c.translate(-cx,0);
  fill(white,'M167 920H371L367 1017Q269 1035 171 1017Z');
  fill(whiteShade,'M168 966H370L368 1003Q268 1017 170 1002Z');
  fill(purple,'M141 839H398L416 983Q352 1008 269 1005Q178 1004 119 983Z');
  fill(purpleDark,'M167 847H195L190 988L176 997L173 937ZM237 845H252L246 1004H233L236 935ZM292 849H309L315 1003L304 1004L298 937ZM348 842H365L378 994L365 998L359 925ZM394 860L416 983L404 988Z');
  c.restore();c.restore();
  const edge=spread*.72;
  const robe=GameRender.path(`M133 480Q167 423 225 399H310Q365 414 410 472L387 615L${373-waist} 697Q${398+edge*.28} 804 ${407+edge+pull} 927L${386+edge+pull} 900Q263 941 ${129-edge+pull} 925Q${122-edge*.24} 819 ${148+waist} 693Z`);
  c.fillStyle=black;c.fill(robe);c.save();c.clip(robe);
  fill(dark,'M145 615Q159 689 217 754Q178 731 153 693L147 723L111 804L110 694ZM386 535L418 620L403 795Q370 710 386 535Z');
  c.fillStyle=dark;c.fill(GameRender.path(`M252 643Q292 783 ${390+edge*.69+pull} 906L${398+edge+pull} 929Q323 858 277 759Z`));
  c.fillStyle='#393a42';c.fill(GameRender.path(`M270 646Q304 599 418 572L449 713L${419+edge+pull} 943L${383+edge*.59+pull} 894Q305 780 270 646Z`));
  fill(dark,'M403 661Q381 723 347 755Q375 753 391 738L406 691Z');
  c.restore();
  fill(ch.skinDark,'M230 359H309L315 405L270 445L223 403Z');
  fill(white,'M229 391Q244 413 269 432Q294 411 309 391L330 409Q346 442 329 487L315 521L270 539L153 583L159 511L177 454Z');
  fill(whiteShade,'M230 391L237 400Q253 426 274 440L267 447Q245 431 225 404ZM309 391L319 402Q300 446 260 493L223 535L157 581L184 538Q255 489 292 423ZM327 448Q328 481 314 520L302 526Z');
  fill('#f4f3f7','M316 399L326 410Q303 476 241 545L182 571Q259 483 316 399Z');
  c.restore();sleeve(1,pose.armA);
  c.save();body.upper();body.head();
  if(ch.hairType==='uraumeBob'){
    fill(ch.hairDark,'M136 185Q138 51 268 48Q398 48 403 181L398 326Q391 354 361 359L348 348H187L173 359L143 350Q129 278 136 185Z');
  }
  const face='M158 174Q267 114 379 174L374 278Q370 330 309 365Q269 388 231 366Q174 338 165 282Z';
  fill(ch.skin,face);c.save();c.clip(YUJI68_LINES.get(face));c.fillStyle=ch.skinDark;c.fillRect(149,146,120,254);c.restore();
  if(ch.hairType==='uraumeBob'){
    const bob='M139 189Q132 49 263 48Q396 46 400 183L396 307Q391 347 375 353L364 352L372 260L369 196L359 229L344 232L342 179L329 231L316 230L312 184L301 236L284 235L279 172L270 234L253 229L249 185L238 232L224 226L218 184L205 233L190 229L185 181L175 224L168 200L165 272L176 352L158 344L148 320Z';
    fill(ch.hair,bob);c.save();c.clip(YUJI68_LINES.get(bob));
    fill(ch.hairPatch,'M143 132Q151 164 157 180Q150 199 137 210L132 161ZM392 132Q379 161 381 180Q388 198 403 205L402 153Z');
    fill(mix(ch.hair,ch.hairDark,.50),'M157 221L166 205L168 275L176 352L162 346ZM376 195L388 207L384 307L376 350L366 355L373 273Z M205 219L218 184L216 231H205ZM253 224L264 189L262 235H254ZM315 225L325 190L326 233H318Z');
    fill(mix(ch.hair,'#ffffff',.43),'M173 129Q192 75 260 64Q329 63 369 109Q315 84 270 91Q216 88 173 129Z');c.restore();
  }else if(ch.hairType){c.translate(cx,213);c.scale(109/p.headR,109/p.headR);drawHair(c,ch,0,p.headR);}
  c.restore();c.restore();
}

function drawUraumeCompact(c,ch,p){
  const x=542, hip=1138, foot=1340, u=.053, rig=rigOf(ch);
  const body=referenceBody(c,ch,URAUME_REFERENCE_PRO,x,hip,foot,675,u);
  const f=(color,d)=>drawYuji68Shape(c,color,d);
  const white='#d9d7df', grey='#a5a3af', black=ch.cloth, dark=ch.clothDark;
  const skin=mix(ch.skin,'#ffc5ad',.34), shadow=mix(skin,ch.skinDark,.45);
  const a=p.legA||0,b=p.legB||0;
  c.save();c.rotate((p.lean||0)*.28);c.scale(u,u);c.translate(-x,-foot);
  for(const side of [-1,1]){
    const pivot=x+side*61, step=side<0?b:a;
    c.save();body.leg(side,pivot);c.translate(pivot,1244-Math.max(0,-step)*48);c.rotate(-step*.56);
    f('#b0b1ad','M-43 -38H43L41 54H-42Z');
    f('#eeece7','M-41 20L-5 25L41 18L43 57L-43 61Z');
    if(ch.shoe!=='none'){
      const scale=rig.shoeScale/.84;c.translate(0,96);c.scale(scale,scale);c.translate(0,-96);
      f(ch.soleColor,'M-50 52H50L53 78L49 96H-50L-53 78Z');
      f(ch.shoeColor,'M-48 48Q-34 30 0 47Q32 31 48 48L48 71Q47 79 7 78L0 70L-7 78Q-47 81-49 71Z');
      f(ch.strapColor,'M-47 36Q-26 36 0 55Q23 38 47 35L48 45Q25 47 5 66H-5Q-25 48-49 46Z');
    }
    c.restore();
  }
  // 走路时白袖是远侧手臂，连同手一起画在身体后层。
  c.save();body.upper();
  if(p.uraumeWalk) sleeve(-1);
  const swing=Math.max(-.09,Math.min(.09,(a-b)*.12));
  c.save();c.translate(x,1080);c.transform(1,0,swing,1,0,0);c.translate(-x,-1080);
  f(white,'M411 1176H681L674 1252H409Z');
  f(grey,'M410 1223L675 1214L674 1239L409 1231Z');
  f(ch.lower,'M380 1112L702 1116L721 1219L497 1228L364 1220Z');
  f(shade(ch.lower,-.30),'M424 1139L430 1221H412ZM485 1136L496 1227H476ZM553 1133L563 1226H544ZM613 1126L625 1222H607ZM668 1127L682 1220H668Z');
  c.restore();
  const waist=Math.max(-22,Math.min(22,(1-body.waistRatio)*72));
  f(black,`M437 703L502 669H582L647 704L${677-waist} 948L729 1164L650 1132L358 1149L${403+waist} 945Z`);
  f(dark,'M427 874L628 807L653 1125L727 1163L650 1132L575 1136L593 960L438 914Z');
  f(shadow,'M482 649H602V693L544 725L482 690Z');
  f(white,'M479 689L502 668L543 705L583 668L611 687L599 795L441 831L439 708Z');
  f(grey,'M478 689L486 685L526 730L520 737ZM500 671L506 667L548 702L542 708ZM443 709L456 758L480 777L446 815ZM611 688L609 704L528 811L520 812Z');
  f(shade(black,.08),'M443 831L599 796L611 688L646 705L629 830L449 899Z');
  function sleeve(side){
    const pale=side<0;
    c.save();c.translate(x+side*101,715);c.rotate(-(pale?p.armB||0:p.armA||0)*.77);c.scale(-side,1);body.arm();
    // 同一套路径镜像：宽袖和方手的形状完全一致，只换配色。
    f(shadow,'M-135 232L-7 255L-27 285L-93 282Z');
    f(skin,'M-90 249H-24V322L-69 325L-91 307Z');
    f(shadow,'M-90 249H-24V271H-90Z');
    f(pale?white:shade(black,.16),'M-5 -12L5 16L4 273L-41 264L-135 233L-35 5Z');
    f(pale?grey:black,'M5 16L4 273L-41 264L3 108Z');
    c.restore();
  }
  if(!p.uraumeWalk) sleeve(-1);
  sleeve(1);
  c.restore();
  c.save();body.upper();body.head();c.translate(x,645);c.rotate((p.headTilt||0)*.55);c.translate(-x,-645);
  const bob='M284 441Q285 233 448 181Q543 147 635 183Q793 238 798 436Q802 543 757 634L660 681L666 653Q544 674 415 654L424 680L325 636Q286 580 284 441Z';
  const face='M379 412Q542 343 705 412L698 537Q688 632 600 656Q542 676 484 656Q389 631 382 535Z';
  if(ch.hairType==='uraumeBob')f(ch.hairDark,bob);
  f(skin,face);c.save();c.clip(YUJI68_LINES.get(face));c.fillStyle=mix(skin,shadow,.38);c.fillRect(374,405,168,269);c.restore();
  if(ch.hairType==='uraumeBob'){
    const fringe='M284 441Q285 233 448 181Q543 147 635 183Q793 238 798 436Q802 543 757 634L660 681Q696 609 700 478L666 473L660 362L648 466H607L590 280L584 467H539L516 399L515 467H499L490 280L474 467L439 470L425 362L418 470L381 477Q384 602 424 680L325 636Q286 580 284 441Z';
    f(ch.hair,fringe);c.save();c.clip(YUJI68_LINES.get(fringe));
    f(ch.hairPatch,'M303 318Q317 369 337 402Q316 451 284 479L278 369ZM780 317Q765 372 745 402Q763 447 799 478L807 368Z');
    f(ch.hairDark,'M346 421Q341 553 383 661L346 645Q319 544 346 421ZM365 521Q380 633 406 675L382 666Q362 617 365 521ZM734 421Q766 527 738 649L702 664Q739 559 734 421ZM715 522Q721 604 688 670L669 677Q707 607 715 522ZM400 288Q369 378 394 464L381 477Q361 370 400 288ZM682 286Q725 378 700 478L688 470Q715 379 682 286Z');
    f(mix(ch.hair,'#ffffff',.6),'M346 364Q352 282 432 232Q371 293 346 364ZM738 364Q733 282 652 232Q713 293 738 364Z');
    c.restore();
  }else if(ch.hairType){c.translate(x,420);c.scale(242/rig.headR,242/rig.headR);drawHair(c,ch,0,rig.headR);}
  c.restore();c.restore();
}

const JOGO_COMPACT_PRO=rigOf(CHARS.jogo);
function drawJogoCompact(c,ch,p){
  const x=599, hip=920, foot=1218, u=.060;
  const body=referenceBody(c,ch,JOGO_COMPACT_PRO,x,hip,foot,682,u);
  const f=(color,d)=>drawYuji68Shape(c,color,d);
  const cloth=mix(ch.cloth,'#3a3844',.53), deep=mix(ch.clothDark,'#302c35',.52);
  const cape=mix(ch.cape,'#d0bf4a',.55), capeShade=mix(cape,ch.capeDark,.60), spot=mix(ch.spot,'#3d3b3c',.60);
  const skin=mix(ch.skin,ch.skinDark,.50), skinDark=shade(ch.skinDark,-.14);
  const rock=ch.volcano, rockDark=mix(rock,ch.volcanoDark,.60), rim=mix(rock,'#e8ac76',.60);
  const swingA=p.armA||0,swingB=p.armB||0;
  c.save();c.rotate((p.lean||0)*.38);c.scale(u,u);c.translate(-x,-foot);
  for(const side of [-1,1]){
    const pivot=x+side*125,step=side<0?p.legB||0:p.legA||0;
    c.save();body.leg(side,pivot);c.translate(pivot,hip-Math.max(0,-step)*34);c.rotate(-step*.60);c.scale(-side,1);
    f(shade(ch.boot,-.10),'M-46 149H52L52 235L72 253L72 298H-75V254L-48 231Z');
    f(ch.boot,'M-48 230H52L72 253V285H-75V254Z');
    f(ch.sole,'M-75 282H72V298H-75Z');
    f(deep,'M-118 -46L111 -37L131 138L75 199H-78L-111 151Z');
    f(cloth,'M-112 16L99 18L126 141L48 174L-47 139L-105 80Z');
    f(deep,'M-105 47L110 98L41 139L-34 137Z');c.restore();
  }
  c.save();body.upper();
  function arm(side,angle){
    c.save();c.translate(x+side*226,800);c.rotate(-angle*.82);c.scale(-side,1);body.arm();
    f(skinDark,'M-80 79H4V201Q4 209-5 209H-69Q-80 209-80 199Z');
    f(skin,'M-78 124H-13V208H-70Q-78 208-78 199Z');
    f(cloth,'M-30 -59L20 9L17 127L-97 105L-76 -17Z');c.restore();
  }
  arm(-1,swingB);
  f(deep,'M374 722L477 650H724L824 726L817 950L624 980Q599 988 574 980L381 950Z');
  if(!p.farewellReach)arm(1,swingA);
  const drape='M399 592Q599 563 801 594L947 852Q841 914 621 934L599 771L582 934Q363 922 248 852Z';
  f(cape,drape);c.save();c.clip(YUJI68_LINES.get(drape));
  f(capeShade,'M363 663L425 704L599 768L584 846L478 788L400 707ZM599 768L840 661L791 734L613 849Z');
  f(spot,'M350 694Q383 682 401 712L398 737L374 749L346 737Z M329 762Q340 759 347 774Q345 787 332 789Q314 781 322 769Z M300 810L324 807L347 831L340 853Q331 874 306 866L284 851L285 829Z M396 787Q413 785 420 800L417 814L395 821L384 811L386 798Z M450 746Q481 737 494 764L481 790Q475 803 454 796L440 783Z M422 866L441 860L453 874L452 885L437 896L419 889L416 877Z M532 825Q547 822 555 842L565 859L554 888Q544 908 516 898L495 879L497 862Z M656 840Q675 837 671 857Q660 866 651 855Q647 846 656 840Z M680 892Q700 894 712 911L706 931H663L658 911Z M695 826L729 812L762 824L768 857L745 882L715 876L700 858Z M713 749L752 738L764 766L754 791L727 794L715 779Z M804 778Q821 777 814 793Q807 805 795 794Q791 785 804 778Z M804 862Q819 861 813 875Q806 886 795 878Q792 868 804 862Z M829 733Q843 722 852 731L862 748L855 765Q838 774 824 757Q815 745 829 733Z M888 778Q903 777 912 797L925 821L909 851L887 860L865 851L852 833L857 807Z');
  c.restore();
  f(ch.fur,'M418 459Q355 469 341 558L318 578L312 635Q315 704 379 732L482 770L548 778L599 757L652 778L718 770L824 732Q881 709 888 638L879 578L855 554Q840 478 781 461L753 514L743 600L677 647H521L456 600L442 515Z');
  f(ch.furDark,'M351 569L350 628L398 650L368 612ZM317 654L363 680L386 731L354 716ZM411 688L472 721H511L549 741L569 731L575 765L549 778L484 771L418 746ZM851 567L848 631L803 651L833 610ZM884 655L836 679L815 736L851 715ZM792 691L727 721H686L651 740L630 731V768L654 778L720 770L779 746ZM422 503L465 545L494 607L565 668L559 686L472 661L422 617ZM777 503L736 545L704 607L635 668L641 686L727 661L777 617Z');
  f(spot,'M573 704H626L632 709V721L623 725V730L632 734V746L623 750V754L632 758V774L628 777H571L567 773V759L576 754V749L567 745V734L576 729V725L567 721V709Z');
  c.restore();
  c.save();body.upper();body.head();c.translate(x,658);c.rotate((p.headTilt||0)*.53);c.translate(-x,-658);
  f(rock,'M396 503H451V588H396Q388 588 388 581V511Q388 503 396 503ZM747 503H804Q812 503 812 511V581Q812 588 804 588H747Z');
  // 无眼脸只保留蓝灰平面和火山口边缘下的岩斑。
  f(skin,'M410 472L444 408H754L788 472L763 605Q756 627 720 639L650 670Q600 696 551 672L476 637Q441 626 434 601Z');
  f(rock,'M411 466L439 376L478 352L501 300V283Q501 258 599 257Q698 258 698 283V300L722 353L760 376L789 469L782 491Q770 501 760 489Q753 481 761 474Q767 461 758 461Q746 460 746 478Q743 493 727 489L713 479Q701 469 689 471Q682 475 682 486Q674 501 659 494Q649 489 652 479Q644 464 634 475Q629 480 635 487Q642 494 630 499Q612 503 603 491Q598 483 589 488Q581 499 569 496Q557 494 559 484Q559 475 550 475Q540 473 541 483Q542 497 527 496L511 491Q499 489 505 479Q516 469 509 460Q501 452 493 459Q488 464 490 473Q489 484 475 480Q454 468 450 483V497Q446 506 436 503Q431 501 432 491Q431 480 415 481Z');
  f(rockDark,'M465 398L494 377L520 303L546 313L526 390L563 406L575 319L629 321L636 381L595 419L590 466L578 487L566 485L561 471L545 468L534 485L508 483L517 462L491 457L477 475L454 467Z M670 378L682 307L705 357L724 383L748 399L770 453L751 461L739 479L721 480Z');
  f(rim,'M501 286Q499 273 529 263Q600 249 668 264Q698 273 698 286L693 301L647 317L669 380L638 382L629 321H573L563 406L526 389L547 318L509 304L494 377L478 353L501 300Z M685 305L698 300L722 353L708 377Z');
  f(rockDark,'M539 280Q549 269 597 269Q641 269 659 279Q669 292 600 294Q548 293 539 284Z');
  f(rock,'M443 526Q443 518 450 518Q457 518 457 526Q457 534 450 534Q443 534 443 526Z M465 505Q465 495 478 495Q491 495 491 505Q491 517 478 517Q465 517 465 505Z M700 505Q700 495 712 495Q724 495 724 505Q724 516 712 516Q700 516 700 505Z M745 512Q745 504 752 504Q760 504 760 512Q759 520 752 520Q745 520 745 512Z');
  if(p.farewellTears){c.translate(x,516);c.scale(14,14);p.farewellTears(c,0,11);}
  c.restore();
  if(p.farewellReach>0){
    c.save();body.upper();c.translate(-80*p.farewellReach,0);arm(1,swingA);c.restore();
  }
  c.restore();
}

const MAHITO_SHEET_PRO={headR:12,neck:1,torso:19,leg:16,chest:19,waist:15,hip:17,armW:6.2,armL:14,legW:9.2,hipSpread:2.3};
function drawMahitoSheet(c,ch,pose){
  const f=(color,path)=>drawYuji68Shape(c,color,path);
  const x=512, hip=1020, foot=1503, unit=.043;
  const body=referenceBody(c,ch,MAHITO_SHEET_PRO,x,hip,foot,510,unit),p=rigOf(ch);
  const hair=ch.hair,hshade=ch.hairDark, ink=ch.stitchColor, shirt=ch.cloth, dark=ch.clothDark, pants=ch.lower;
  const grid=ch.patternColor, ha=pose.armA||0,hb=pose.armB||0;
  const step=(pose.legA||0)-(pose.legB||0), drift=Math.max(-.14,Math.min(.14,step*.22+(hb-ha)*.035));
  function line(color,w,path){c.strokeStyle=color;c.lineWidth=w;c.stroke(GameRender.path(path));}
  function hairFit(){c.translate(x+(ch.gojoHairX||0)/unit,285+(ch.gojoHairY||0)/unit);c.scale((ch.gojoHairWidth==null?100:ch.gojoHairWidth)/100,(ch.gojoHairHeight==null?100:ch.gojoHairHeight)/100);c.translate(-x,-285);}
  c.save();c.rotate((pose.lean||0)*.45);c.scale(unit,unit);c.translate(-x,-foot);
  c.save();body.upper();body.head();hairFit();
  if(ch.hairType==='mahitoSheetHair'){
    c.translate(x,278);c.rotate(drift*.39);c.translate(-x,-278);
    f(hshade,'M308 232Q309 102 421 70Q525 32 639 96Q705 145 714 272L731 414Q722 477 753 533Q778 587 788 661L759 633Q759 685 725 752L675 706L636 748L594 680L461 712L407 772L368 705L313 751Q279 736 268 649L244 692Q239 614 273 537Q300 468 295 398Z');
    f(hair,'M301 396Q313 475 292 534Q249 613 248 676L284 620L305 547L332 693Q354 620 327 521L321 438ZM694 367Q719 460 749 524Q779 590 785 653L753 621L725 520L714 649Q688 565 692 478Z');
    f(mix(hair,hshade,.47),'M351 319Q368 441 451 508L464 657L437 717L398 624L377 662L347 537Z M643 363Q643 460 582 512L557 652L614 713L671 613L682 456Z');
  }
  c.restore();
  for(const side of [-1,1]){
    const pivot=x+side*69,angle=side<0?pose.legB:pose.legA,lift=side<0?pose.gojoLiftB:pose.gojoLiftA;
    c.save();body.leg(side,pivot);c.translate(pivot,hip-(lift||0)*1.2);c.rotate(-(angle||0)*.73);c.scale(side,1);
    f(pants,'M-66 -26L64 -27L59 172L51 343L52 381H-57L-64 212Z');
    f(shade(pants,-.19),'M-66 14L-17 63L-34 71L-62 179L-65 79ZM-65 160L0 228L58 163L51 349H-56Z');
    f(mix(pants,shirt,.34),'M-55 344H49Q56 344 57 357V381Q56 389 49 389H-53Q-61 386-61 379V357Q-60 348-55 344Z');
    if(ch.shoe!=='none'){
      c.save();c.translate(0,483);c.scale(p.shoeScale||1,p.shoeScale||1);c.translate(0,-483);
      f(ch.soleColor,'M-57 420H54L88 446Q101 464 90 478Q86 483 64 483H-27Q-63 479-63 456Z');
      f(ch.shoeColor,'M-52 389H48L54 406Q82 422 91 448Q87 458 61 459H-16Q-33 457-43 448L-61 436Z');
      f('#a3a5ac','M-52 389H-43L-52 439L-61 436Z');f(dark,'M-8 389H15L27 420L43 434H11L4 422Z');c.restore();
    }
    c.restore();
  }
  function sleeve(left,angle){
    c.save();body.upper();c.translate(left?349:654,595);c.rotate(-(angle||0)*.92);body.arm();
    if(left){
      const skinTop=ch.armStyle==='bare'?2:ch.armStyle==='short'?185:306;
      c.fillStyle=ch.skinDark;c.fillRect(-65,skinTop,72,419-skinTop);
      c.fillStyle=ch.skin;c.fillRect(-65,skinTop,49,419-skinTop);
      if(ch.armStyle!=='bare'){
        c.save();if(ch.armStyle==='short')c.scale(1,.70);
        f(dark,'M-4 -8L29 20L25 348L8 387L-65 362L-129 338L-119 299L-35 16Z');
        f(shirt,'M-6 -9L14 11L10 382L-129 338L-35 16L-22 2Z');
        line(grid,4,'M-19 19L10 30M-30 36L-39 94M-55 101L4 111M-34 125L-37 181M-73 194L4 199M-41 212L-49 276M-100 283L-63 290M-46 292L1 298M-50 300L-56 340');c.restore();
      }
    }else{
      f(ch.skin,'M-10 -15Q33 -15 54 6L73 179V419H-8Z');
      f(ch.skinDark,'M-10 146L14 151L20 419H-8Z');
      if(ch.stitches!==false){line(ink,3.5,'M-7 338H73');line(ink,4.5,'M10 330V347M18 330V347M43 330V347M51 330V347');}
      if(ch.armStyle!=='bare'){
        f(shirt,'M-11 -22L21 -12L-33 51L52 6L68 37L-39 92L73 71L98 167L73 180L-9 211Z');
        f(dark,'M-9 91L10 202L-9 211Z');line(grid,4,'M53 108L56 163M62 157L88 152');
      }
    }
    c.restore();
  }
  sleeve(true,hb);
  c.save();body.upper();
  const waist=Math.max(-24,Math.min(28,(body.waistRatio-1)*75));
  const top=`M348 587L454 549H573L600 550L674 581L652 808L${651+waist} 1005L491 1040L348 1053L${351-waist} 850Z`;
  f(dark,top);c.save();c.clip(YUJI68_LINES.get(top));
  f(shirt,'M373 589L454 551L514 580L596 549L674 582L623 847L597 977L381 1044Z');
  line(grid,4,'M376 635L421 633M463 629L505 627M525 625L565 617H609M582 572V606M582 630V677M507 637L510 687M488 699L521 697M537 694L570 691L598 692M511 710V778M580 708L583 773M383 818H412M465 790L504 790M528 789L602 789M582 801L587 857M512 801V850M391 878L444 880M466 878L512 876M528 874L577 871M594 871H614M429 891V941M515 890V933M585 881L587 933M385 952L417 953M429 954L447 952M430 956V1011M461 948H509M545 948L596 947');c.restore();
  f(ch.skin,'M463 478H561L562 551L581 558Q550 577 513 581Q476 576 451 554L463 549Z');
  f(ch.skinDark,'M463 484L561 489V514Q518 541 463 532Z');
  if(ch.stitches!==false){line(ink,3.5,'M463 532Q515 547 562 529');line(ink,5,'M486 526L483 545M495 528L492 545M531 528L534 546M540 526L544 545');}
  c.restore();sleeve(false,ha);
  c.save();body.upper();body.head();
  const face='M359 283Q384 177 513 170Q642 177 666 281L658 405Q637 462 576 495Q512 527 453 499Q388 474 366 411Z';
  f(ch.skin,face);c.save();c.clip(YUJI68_LINES.get(face));c.fillStyle=ch.skinDark;c.fillRect(350,170,162,350);
  if(ch.stitches!==false){
    line(ink,4,'M363 373Q514 338 656 368M460 256Q408 334 418 483');
    line(ink,6,'M429 292L449 301M416 332L438 338M407 395L430 396M407 409L429 409M454 347L455 367M467 346L468 366M599 347L597 367M611 348L608 368');
  }
  c.restore();
  if(ch.hairType==='mahitoSheetHair'){
    hairFit();
    f(hair,'M241 349Q275 313 296 230Q317 140 376 93Q445 39 525 54Q629 64 688 157Q720 206 733 289Q743 349 774 385Q733 381 697 344Q694 446 639 513L660 404L631 437L641 360L626 239L613 344Q586 302 557 213Q573 296 550 354L534 230Q528 330 508 405Q479 342 471 266L459 334L449 218L406 347L399 252Q379 300 378 355Q375 406 390 437Q352 411 347 354Q335 449 371 517Q333 463 321 371L267 422Q291 373 294 333Z');
    f(hshade,'M344 231L387 168Q353 237 347 321ZM437 155L472 111Q446 205 432 259ZM540 111L572 154L594 273L558 204ZM634 164L677 225Q680 277 662 352Q668 269 654 226ZM481 174Q474 259 488 333Q461 288 469 238ZM534 230Q551 302 508 405L521 330Z');
    c.save();c.translate(437,496);c.rotate(drift*.94);c.translate(-437,-496);
    f(hair,'M349 386Q373 451 415 497L458 576L446 632L406 644Q363 614 340 562Q326 484 349 386Z');
    f(hshade,'M352 430Q370 485 399 534L430 597L422 626H409L378 556Q350 504 352 430Z');
    f(hair,'M402 660L452 653Q490 691 492 793L466 739Q467 807 448 863L428 771L414 817Q399 772 401 728L375 761Q382 704 402 660Z');
    f(hshade,'M413 665L437 662L422 726Z');
    f(dark,'M392 637Q414 615 448 619L460 665Q431 663 402 677Z');
    f(shirt,'M396 643Q419 631 451 635L454 645Q426 643 399 657ZM401 662Q426 649 455 652L459 664Q429 660 404 674Z');c.restore();
  }else if(ch.hairType){c.translate(x,353);c.scale(152/p.headR,152/p.headR);drawHair(c,ch,0,p.headR);}
  c.restore();c.restore();
}

CHARS.mahito = {
  name: '真人', tag: '灰蓝长发 / 胸前束发 / 缝线与不对称黑衣', hair: '#a0b3bc', hairDark: '#6b808a',
  hairType: 'mahitoSheetHair', skin: '#f9dbc3',
  skinDark: '#eacbb5', cloth: '#303037',
  clothDark: '#232329', lower: '#2e2e35', accent: '#9fb3c8', outfit: 'mahitoSheet',
  patternColor: '#48484f', armStyle: 'sleeve', shoe: 'sneaker',
  shoeColor: '#d9dadd', soleColor: '#2a2a31',
  stitches: true, stitchColor: '#645b56', weapon: 'none', atk: 'punch',
  pro: { headR: 12, neck: 1, torso: 19, leg: 16, chest: 19, hip: 17, armW: 6.2, armL: 14, legW: 9.2, hipSpread: 2.3 },
  gameScale: 1.18, robe: false,
};

function drawMahoSheet(c,ch,pose){
  if(mahoReferenceReady()){drawMahoReference(c,ch,pose);return;}
  const f=(color,path)=>drawYuji68Shape(c,color,path);
  const x=599,hip=819,foot=1306,s=.0725;
  const skin='#dcd6e5', lit='#ece7f1', mid='#b6afc3', dark='#9890a4', deep='#827a8f';
  const cloth='#36343f', fold='#282730', clothLight='#45434f', wrap='#cfccc7', wrapDark='#999793';
  const a=pose.legA||0,b=pose.legB||0, swing=pose.skirtFlap||0;
  const t=rigOf(ch);
  c.save();
  if(!pose.noShadow){c.fillStyle='rgba(0,0,0,.34)';c.beginPath();c.ellipse((pose.lunge||0)*.3,0.6,t.chest*.48+3,4.2,0,0,Math.PI*2);c.fill();}
  c.translate((pose.lunge||0)*.55,pose.bob||0);c.scale(s*t.chest/30,s*t.leg/24);c.translate(-x,-foot);
  // 法轮是背层：与身体共用位置/尺寸，但不随躯干倾斜；手、头和眼翼都能遮住它。
  if(ch.wheel!==false&&!pose.noWheel)drawRearWheel(c,x,125,ch.accent,pose.wheel);
  for(const side of [-1,1]){
    const angle=side<0?a:b, lift=side<0?pose.legLiftA:pose.legLiftB;
    c.save();c.translate(x+side*128,hip-(lift==null?Math.max(0,angle)*.95:lift)/s);c.rotate(-angle*.75);c.scale(side,1);
    f(wrap,'M-50 348H51V450H-50Z');f(wrapDark,'M-50 348H-41V450H-50ZM-50 371L51 397V401L-50 379ZM51 386L-50 403V408L51 391ZM-50 414L51 431V435L-50 420Z');
    f(mid,'M-50 433H52L83 463L94 475V487H-51Z');
    f(skin,'M-26 433H51L83 463H-9Z');f(lit,'M-9 463H83L94 475H-9Z');f(dark,'M-51 475H94V487H-51Z');
    f('#aea6bc','M-50 433H-26L-9 463V475H-51Z M41 463H83L94 475H41Z');
    f(cloth,'M-123 2L28 -36L73 82L89 191L119 309L75 369H-55L-116 333L-132 258Z');
    f(fold,'M-123 2L-61 -8L-78 117L-58 217L-57 272L-21 344L-55 369L-116 333L-132 258Z M89 191L119 309L75 369H-55L-21 329L73 315Z');
    f(clothLight,'M5 41L48 123L62 201L87 310L57 334H35L-58 245L-53 187L-3 174L29 125Z');
    f('#403d49','M-68 220L-44 339L-106 322Z M92 203L119 309L87 310L66 223Z');
    f('#302e38','M-116 333L-46 340L-55 369L-84 369Z M34 333H57L87 310L104 332L75 369H-14Z');c.restore();
  }
  c.save();c.translate(x,hip);c.rotate((pose.lean||0)*.37);c.translate(-x,-hip);
  // 先画后脑附肢，让肩、脸和眼翼覆盖它；末端随动作轻摆。
  c.save();c.translate(658,354);c.rotate((pose.headTilt||0)*.5+swing*.042);c.translate(-658,-354);
  f(dark,'M641 348L702 347L757 385L794 433L810 492L814 544L784 582L755 552L748 504L733 457L706 429L669 410Z');
  f(mid,'M656 351L703 353L749 382L782 427L733 453L704 424L666 406Z M738 460L789 438L802 486L752 497Z M755 505L806 494L808 534L766 552Z');
  f(skin,'M711 409L750 384L782 427L733 448Z');
  f(deep,'M698 395L718 416L731 449L720 439L704 424L686 415Z M728 449L782 427L786 434L733 458Z M750 498L804 485L807 492L753 507Z');c.restore();
  function arm(right){
    // armA 始终是带剑的右臂，正面显示在画面的左边。
    const side=right?-1:1,angle=right?(pose.armA==null ? .265 : pose.armA):(pose.armB==null ? -.12 : pose.armB);
    c.save();c.translate(x+side*180,512);c.rotate(side*(-.20)+(right?angle-.265:-(angle+.12)));c.scale(side,1);
    f(mid,'M-14 -1H84V344H-11Z');
    f(skin,'M-7 0H72V86H-7ZM-4 118L69 94L73 197L9 215ZM-2 243L80 221V338L48 347H0Z');
    f(dark,'M-14 86H84L47 119L-4 105Z M-10 201L29 213L84 203V217L-8 242Z');
    f('#a8a0b6','M72 0H84V86H72Z M69 94L84 86V203L73 197Z M-11 239L0 237L0 341H-11Z');
    if(right){
      f('#817a91','M-12 194L84 188V345H-12Z');
      f('#9a93a9','M-12 205L84 194V213L-12 235ZM-12 246L84 224V250L-12 270ZM-12 283L84 263V290L-12 311ZM-12 320L84 301V331L-12 342Z');
    }
    f(mid,'M-14 341H85V431L70 443H1L-14 431Z');f(skin,'M-1 345H65V416H-1Z');f('#e5dfed','M-1 345H17V416H-1Z');
    f('#a09aaf','M-1 416H65L70 443H1L-14 431Z');f('#beb7cb','M65 345L85 341V431L65 416Z');
    if(right){
      f('#393a44','M65 300L91 295L63 604L55 521Z');f('#666773','M73 301L88 298L63 604L64 520Z');
      f('#42424a','M61 198H88V297L60 300Z');f('#55545d','M68 201H83V288H67Z');
      for(const y of [216,280]){c.fillStyle='#92918a';c.beginPath();c.arc(74,y,7,0,Math.PI*2);c.fill();}
    }
    c.restore();
  }
  const front=!!pose.ap||Math.abs(pose.armA||0)>.6;
  if(!front)arm(true);arm(false);
  f(mid,'M500 438L545 422H649L697 438L746 499L780 533L778 662L745 720L756 800L600 829L439 799L453 722L422 661L419 534Z');
  f(skin,'M521 443L557 441L600 484L645 441L678 441L756 512L780 541L745 603L666 649H534L451 614L419 538Z');
  f('#aaa2b7','M499 453L530 444L516 478L479 513L451 525Z M698 453L668 444L683 478L720 513L747 525Z');
  f('#9b93a8','M550 459L576 475H623L650 457L638 502L616 529L598 544L578 527L560 500Z');
  f('#c5bdd0','M588 491H610L612 530L598 543L587 533Z');
  f(lit,'M429 535L509 514L555 517L598 548L642 517L685 514L770 535L653 554H546Z M442 548L599 571L588 631L528 647L475 629L421 602Z M755 550L600 571L611 631L673 647L723 629L775 601Z');
  f(dark,'M421 602L475 630L529 646L588 638L566 650L477 662L435 634Z M775 602L723 630L673 646L611 638L633 650L721 662L763 634Z M532 439L559 460L568 520L542 511Z M666 439L641 460L630 520L654 511Z');
  f(deep,'M421 601L471 639L477 662L438 642L429 675L422 661Z M777 601L727 639L721 662L760 642L771 675L778 661Z');
  f(skin,'M479 660L548 653L589 643V783L525 791L476 764Z M719 660L649 653L610 643V783L674 791L723 764Z');
  f(lit,'M502 662L589 646V681H520Z M696 662L610 646V681H678Z M531 694H590V720H535Z M610 694H668L665 720H610Z M533 734H590V759H535Z M610 734H665L663 759H610Z M535 771H590V788H538Z M610 771H663L661 787H610Z');
  f('#a9a1b6','M520 681H590V694H525Z M610 681H678L674 694H610Z M535 720H590V734H533Z M610 720H665V734H610Z M535 759H590V771H535Z M610 759H663V771H610Z');
  f('#c4bccf','M473 661L505 666L520 681L522 737L512 761L502 730L476 709Z M725 661L693 666L678 681L676 737L686 761L696 730L722 709Z');
  f(dark,'M449 666L480 691L480 717L504 732L511 780L479 778L465 732L449 716Z M749 666L718 691L718 717L694 732L687 780L719 778L733 732L749 716Z');
  f('#484652','M492 535L599 566L707 535V545L605 576V590H594V576L492 545Z M586 590H613V622H586Z');
  for(const [px,py] of [[493,542],[554,558],[645,558],[706,542]]){
    c.fillStyle='#494752';c.fillRect(px-4,py,8,44);c.beginPath();c.arc(px,py,15,0,Math.PI*2);c.arc(px,py+46,14,0,Math.PI*2);c.fill();
    c.fillStyle='#c1bbca';c.beginPath();c.arc(px,py,7,0,Math.PI*2);c.fill();
    c.fillStyle='#65616f';c.beginPath();c.arc(px-2,py+43,6,0,Math.PI*2);c.fill();
  }
  // 腰头固定，左右垂摆各读一条腿；中间三条布带从结后摆动。
  for(const side of [-1,1]){
    const angle=side<0?a:b;
    c.save();c.translate(x+side*89,827);c.scale(side,1);c.rotate(-angle*.29+swing*side*.05);
    f(wrap,'M-82 -23L76 -23L110 87L150 207L77 190L66 163L6 163Z');
    f('#dedad5','M-50 -19L72 -19L83 12L-23 2Z M-36 31L100 51L111 92L53 73Z M15 114L128 136L146 190L76 165L62 149L18 152Z');
    f(wrapDark,'M-62 13L95 43L99 59L-57 27ZM-49 30L113 95L122 120L-11 59ZM47 97L77 190L69 187L42 110Z');c.restore();
  }
  f(wrap,'M441 768L598 788L755 768L769 818L599 850L430 818Z');
  f(wrapDark,'M437 792L599 809L760 790L765 810L599 835L431 812Z');
  c.save();c.translate(x,836);c.rotate(swing*.11+(a-b)*.06);
  f(wrap,'M-38 -5L43 -6L73 133L35 151L0 137L-34 146L-66 133Z');
  f(wrapDark,'M-29 10L-51 141L-43 144L-14 9ZM30 10L46 146L38 151L19 10Z');
  f('#d9d5d0','M-20 -10H21L36 193L-28 205Z');f(wrapDark,'M-20 -10H-12L-22 204L-28 205Z');c.restore();
  f(wrap,'M570 786H633L659 817L637 856H566L550 824Z');f('#dedbd6','M574 787H632L623 830H581Z');f(wrapDark,'M581 830H623L637 856H567Z');
  if(front)arm(true);
  c.save();c.translate(x,380);c.rotate(pose.headTilt||0);c.translate(-x,-380);
  f(mid,'M517 274L560 230H637L680 273L700 401L671 440L619 474H580L529 445L496 400Z');
  f(skin,'M558 231H639L659 274L627 372L660 417L619 472H580L538 432L535 380Z');
  f(dark,'M514 335L557 358L568 400L534 427L508 407Z M685 335L640 358L631 400L666 427L692 407Z');
  f(lit,'M566 233H633L627 296L607 382H590L573 296Z');
  f('#a7a0b5','M559 279L573 282L590 377L570 329Z M638 279L625 282L608 377L628 329Z');
  f('#a39bac','M505 385L531 378L545 407L541 433L579 471L552 460L529 445L496 400Z M694 385L669 378L654 407L658 433L619 472L648 458L671 440L700 401Z');
  for(const side of [-1,1]){
    c.save();c.translate(x,0);c.scale(side,1);
    f(mid,'M10 394L36 312L104 279L123 241H294L261 274L240 299L208 316L239 334L279 362L209 373L218 388L147 381L153 398L99 390L46 370Z');
    f(lit,'M10 391L29 310L78 282L122 243H294L246 268H206L164 288L103 306L52 331Z M46 340L99 306L165 289L234 287L203 312H149L102 327L79 347Z M63 354L119 327L207 323L276 363L231 369L180 352L127 352Z M44 365L87 350L143 347L196 375L213 386L155 381L114 370L58 378Z M51 379L101 369L139 383L154 394L105 387L76 375Z');
    f(skin,'M39 329L72 306L106 292L155 257H218L193 274L151 279L103 307L59 330Z M77 348L128 324L173 315L213 329L157 332L132 342Z M112 356L154 344L195 364L210 376L165 370Z');
    f(dark,'M177 270H241L259 274L239 279L165 279Z M144 288H234L215 300H191L168 296Z M116 311H201L183 323L149 322Z M124 333H159L140 346H102Z M174 351L210 369L232 372L211 373L183 362Z M127 370L156 380L193 386L168 388L147 381L153 397L137 384L101 377Z');
    f('#a79fb3','M31 314L62 324L82 337L65 335L43 330L27 351L10 391Z M76 348L112 340L99 351L73 359L44 370Z M61 374L96 362L109 367L86 376L61 383L35 383Z');
    c.restore();
  }
  f('#4c4955','M556 389H643V430H556Z');f('#e8e2ee','M562 394H637V426H562Z');
  c.strokeStyle='#4c4955';c.lineWidth=2.5;c.stroke(GameRender.path('M562 410H637M575 394V426M591 394V426M607 394V426M623 394V426'));
  c.restore();c.restore();
  c.restore();

}
function drawRearWheel(c,x,y,accent,spin){
    c.save();c.translate(x,y);
    const gold=accent||'#c8b878', phase=spin||0;
    function wheelStroke(color,w,rx,ry,y){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.ellipse(0,y,rx,ry,0,0,Math.PI*2);c.stroke();}
    wheelStroke('#80703d',20,150,60,5);wheelStroke(gold,12,151,60,-3);
    for(let i=0;i<8;i++){
      const ang=phase+Math.PI*i/4,rx=Math.cos(ang),ry=Math.sin(ang),px=191*rx,py=82*ry;
      c.strokeStyle='#8e793d';c.lineWidth=15;c.beginPath();c.moveTo(0,1);c.lineTo(px,py);c.stroke();
      c.strokeStyle=gold;c.lineWidth=6;c.beginPath();c.moveTo(0,-2);c.lineTo(px,py-3);c.stroke();
    }
    wheelStroke('#a28b49',12,150,60,3);wheelStroke(gold,7,150,60,-3);
    function knob(px,py,r){for(const [ox,oy,rr,col] of [[0,3,r,'#85713e'],[0,-3,r*.88,gold],[-4,-10,r*.49,'#e8d79b']]){c.fillStyle=col;c.beginPath();c.arc(px+ox,py+oy,rr,0,Math.PI*2);c.fill();}}
    knob(0,0,26);
    for(let i=0;i<8;i++){const ang=phase+Math.PI*i/4;knob(191*Math.cos(ang),82*Math.sin(ang),30);}
    c.restore();
}

function mahoReferenceReady(){
  const img=typeof document!=='undefined'&&document.getElementById('mahoraga-reference');
  return img&&img.complete&&img.naturalWidth===1199&&img.naturalHeight===1312;
}

function drawMahoReference(c,ch,p){
  const img=document.getElementById('mahoraga-reference'), t=rigOf(ch), s=.0717;
  const cut=p.mahoCut, w=p.wheel||0;
  function joint(x,y,angle){c.translate(x,y);c.rotate(angle||0);c.translate(-x,-y);}
  function section(points){
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.clip();
    c.drawImage(img,0,229,1199,1083,0,229,1199,1083);
  }
  function piece(points,x,y,angle,dy){c.save();c.translate(0,dy||0);joint(x,y,angle);section(points);c.restore();}
  c.save();
  if(!p.noShadow){c.fillStyle='rgba(0,0,0,.34)';c.beginPath();c.ellipse(0,.6,t.chest*.48+3,4.2,0,0,Math.PI*2);c.fill();}
  // 参考图剑在画面左边；统一镜像到模型的正向（朝右），外层 facing 再负责换边。
  c.translate(cut?p.lunge||0:0,cut?p.bob||0:0);c.scale(-s*t.chest/30,s*t.leg/24);c.translate(-599,-1306);
  // 法轮各辐条在固定的投影平面内转；金球不旋转、不拉伸，高光不跟着打转。
  if(ch.wheel!==false&&!p.noWheel){
    const a=p.lean||0;
    c.save();c.translate(599+383*Math.sin(a),119+383*(1-Math.cos(a)));
    const nodes=[];
    for(let i=0;i<8;i++){
      const angle=w+i*Math.PI/4;
      nodes.push([Math.cos(angle)*190,Math.sin(angle)*79]);
    }
    nodes.sort((a,b)=>a[1]-b[1]);
    function rim(color,width,y){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.ellipse(0,y,157,63,0,0,Math.PI*2);c.stroke();}
    function spoke(x,y,color,width,offset){c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(0,offset);c.lineTo(x,y+offset);c.stroke();}
    function goldCap(x,y,sx,sy,r){
      c.save();c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.clip();
      c.drawImage(img,sx-r,sy-r,r*2,r*2,x-r,y-r,r*2,r*2);c.restore();
    }
    rim('#85713b',17,5);rim('#c4aa61',12,0);
    for(const [x,y] of nodes){spoke(x,y,'#8f7840',13,3);spoke(x,y,'#c7ad65',7,-2);}
    rim('#cbb16a',6,-3);
    for(const [x,y] of nodes)if(y<0)goldCap(x,y,599,33,29);
    goldCap(0,0,599,122,23);
    for(const [x,y] of nodes)if(y>=0)goldCap(x,y,599,33,29);
    c.restore();
  }
  // 腰布和大腿同一张原图，仅从裆点以下形变裤脚，不在动作中替换裤褶。
  const seam=1075;
  function crop(x,y,w,h){c.drawImage(img,x,y,w,h,x,y,w,h);}
  function cuff(x,w,angle,lift){
    const drop=((p.mahoGround?p.bob||0:0)+(lift||0))/(s*t.leg/24);
    const brace=(p.mahoGround?p.lunge||0:0)/(s*t.chest/30*(1306-seam));
    if (c.device) return GameRender.SkeletonRenderer.cuff(c,img,x,seam-4,w,1316-seam,brace-1.55*(angle||0),drop);
    c.save();c.translate(0,seam);c.transform(1,0,brace-1.55*(angle||0),1-drop/(1306-seam),0,0);c.translate(0,-seam);
    crop(x,seam-4,w,1316-seam);c.restore();
  }
  if(cut){cuff(335,265,p.legA,p.legLiftA);cuff(599,265,p.legB,p.legLiftB);}
  else crop(335,seam,529,1312-seam);
  if(!cut || (!p.armA&&!p.armB&&!p.legA&&!p.legB&&!p.bob&&!p.lean)){
    crop(0,229,1199,seam-229);crop(0,seam,335,57);c.restore();return;
  }
  c.save();c.beginPath();c.rect(0,750,1199,seam-750);c.clip();
  section([[448,752],[755,752],[774,836],[822,973],[870,1120],[328,1120],[371,973],[415,836]]);c.restore();
  const sword=[[0,485],[425,494],[437,548],[418,596],[421,681],[384,851],[388,956],[290,956],[272,1128],[0,1128]];
  // 腋下的暗面随胸腹，不随空手摆动。
  const free=[[779,509],[1199,486],[1199,991],[836,981],[790,847],[774,755],[765,715],[779,690],[781,677],[780,609]];
  const torso=[[449,508],[528,429],[670,429],[745,508],[778,535],[780,609],[781,677],[779,690],[765,715],[741,772],[762,809],[655,812],[653,835],[635,863],[568,860],[548,833],[553,811],[433,811],[454,769],[442,709],[419,653],[411,608],[415,533]];
  const head=[[282,229],[917,229],[917,397],[809,403],[830,511],[751,514],[704,458],[673,450],[617,478],[580,479],[543,452],[500,438],[478,403],[282,397]];
  function swordArm(){
    c.save();joint(383,547,p.armA);
    if(!p.mahoElbow){section(sword);c.restore();return;}
    c.save();c.beginPath();c.rect(0,480,450,237);c.clip();section(sword);c.restore();
    c.save();joint(358,704,p.mahoElbow);c.beginPath();c.rect(0,690,450,460);c.clip();section(sword);c.restore();
    c.restore();
  }
  c.save();joint(599,820,p.lean);
  const swordFront=!!p.mahoSwordFront;
  if(!swordFront)swordArm();
  piece(free,816,547,p.armB);
  piece(torso,599,819,0);
  piece(head,599,437,p.headTilt);
  if(swordFront)swordArm();
  c.restore();c.restore();
}

// 东堂合击舞台：模型工坊保存的 takadaSailor 预设。
const TODO_TAKADA_SAILOR = {
  name:'小高田 · 双马尾水手服', tag:'高双马尾 / 百褶短裙 / 长腿', sailorSheet:true,
  hair:'#303136', hairDark:'#202125', skin:'#f2c7b1', skinDark:'#d99e89',
  cloth:'#eae8e9', clothDark:'#b5b5c0', lower:'#34364f', lowerLight:'#3f425e', collar:'#292b43',
  cuff:'#292b43', accent:'#b6353c', armStyle:'sleeve', shoe:'boot', shoeColor:'#292729', soleColor:'#181719',
  tights:'#60483e', weapon:'none', atk:'punch',
  pro:{headR:13.7,neck:1.4,chest:17,waist:12,hip:18,torso:16,leg:41,legW:6.2,hipSpread:.8,ankleWidth:.84,shoeScale:.97,armW:5,armL:24},
  bodyScale:.75, gameScale:.885, sailorSkirtY:-1.2, sailorSkirtHeight:119, sailorSkirtWidth:117
};
if(typeof Path2D !== 'undefined') CHARS.takada = TODO_TAKADA_SAILOR;

function drawTakadaSailor(c,ch,p){
  const t=rigOf(ch), f=(color,d)=>drawYuji68Shape(c,color,d);
  const shoulder=t.chest*.53, hx=t.hip*.21+t.hipSpread*.55;
  const torsoY=t.torso/190, top=-t.torso, headScale=t.headR/170;
  const headY=top-t.neck;
  c.save(); c.translate(p.lunge||0,(p.bob||0)-t.leg);
  function head(back){
    c.save(); c.translate(0,headY); c.rotate(p.headTilt||0); c.scale(headScale,headScale); c.translate(-626,-473);
    if(back){
      for(const side of [1,-1]){
        c.save(); c.translate(626,0); c.scale(side,1); c.translate(-626,0);
        f(ch.hairDark,'M744 137Q777 91 808 93Q852 91 875 165Q892 222 877 333Q855 454 924 493Q891 504 861 470Q870 529 900 546Q855 555 823 493Q828 518 841 539Q802 522 792 471Q787 433 796 376Q806 309 775 259Z');
        f(ch.hair,'M778 128Q811 84 842 116Q877 151 883 225Q883 273 869 331Q850 424 889 476Q900 488 917 492Q881 487 855 450Q849 514 882 545Q847 531 819 467Q813 440 823 386Q845 272 813 195Q801 153 778 128Z');
        f(shade(ch.hair,.18),'M816 127 Q864 164 869 247 L850 208 L846 225 Q842 168 816 127Z M844 319 Q849 411 829 461 Q838 391 844 319Z');
        c.restore();
      }
    }else{
      f(ch.skinDark,'M600 427H652V476 Q628 490 600 476Z');
      f(ch.skin,'M485 319 Q473 319 467 343 Q462 373 483 389 L493 391 M765 320 Q780 320 785 347 Q790 374 769 389 L757 390 M482 247 Q506 145 628 142 Q750 145 773 247 L766 376 Q755 431 660 451 Q624 459 591 450 Q499 430 486 378Z');
      f(ch.hair,'M478 390Q453 318 455 237Q457 137 546 92Q615 55 687 83Q781 116 797 213Q811 316 760 373Q768 337 761 295Q748 356 721 371Q740 329 717 254Q719 303 698 330Q695 283 676 238Q678 301 668 328Q654 289 640 240Q642 271 645 304Q622 280 613 236Q608 286 626 328Q569 269 576 183Q551 231 551 302Q538 279 539 248Q524 288 528 333Q514 318 503 280Q500 348 529 371Q508 362 501 348Q499 406 532 450Q487 427 478 390Z');
      f(ch.hairDark,'M597 86 Q614 82 626 89 Q640 82 658 86 Q640 92 627 101 Q615 90 597 86Z M518 163 Q580 98 609 110 Q617 113 626 120 Q572 111 518 163Z M620 163 Q618 253 634 338 Q610 303 604 263 Q605 201 620 163Z M490 271 Q488 368 527 423 Q503 413 490 396 Q476 340 490 271Z M774 243 Q789 288 763 378 Q759 414 731 446 Q757 381 750 343 Q774 296 774 243Z');
      f(shade(ch.hair,.20),'M490 215 Q515 149 552 128 Q524 156 516 179Z M524 236 Q530 189 558 170 Q542 195 539 219Z M563 232 Q566 176 594 156 Q574 192 563 232Z M666 215 Q657 194 649 166 Q669 189 666 215Z M731 228 Q720 189 708 163 Q732 192 731 228Z M760 206 Q740 158 702 121 Q750 146 767 225Z');
    }
    c.restore();
  }
  function arm(side){
    const near=side===1;
    c.save(); c.translate(side*shoulder,top+1.2); c.rotate(-side*.18-(near?p.armA||0:p.armB||0)); c.scale(side*t.armW/57,t.armL/335);
    f(ch.skin,'M-25 285H25V335H-25Z');
    f(ch.skinDark,'M-25 285H-16V335H-25Z');
    f(ch.cloth,'M-30-10H30V291H-30Z');
    f(ch.clothDark,'M-30-10L-13 115L-30 202Z M30 49V112L-11 164L-19 123Z M-30 202L-16 161V246H-30Z');
    f(ch.cuff,'M-30 245H30V291H-30Z');
    f(ch.accent,'M-30 254H30V261H-30Z M-30 270H30V277H-30Z');
    c.restore();
  }
  function leg(side){
    const near=side===1;
    const joint=t.leg*105/544;
    c.save(); c.translate(side*hx,joint); c.rotate(-(near?p.legA||0:p.legB||0)); c.translate(0,-joint); c.scale(side*t.legW/87,t.leg/544);
    const base=ch.tights||'#60483e';
    f(near?base:shade(base,-.11),'M-43.5 83H43.5V487H-43.5Z');
    f(shade(base,-.17),'M-43.5 83H43.5V191H-43.5Z M43.5 253V487H-43.5V376Z');
    c.scale(t.shoeScale/.9,1);
    f(ch.shoeColor,'M-36 466Q0 447 36 466L53 506V544H-53V506Z');
    f('#484549','M-29 469Q0 456 29 469L35 482H-35Z M-35 489H35L32 501H-32Z');
    f(ch.soleColor,'M-53 526H53V544H-53Z'); c.restore();
  }
  c.save(); c.rotate(-(p.lean||0)); head(true); c.restore();
  leg(-1); leg(1);
  c.save(); c.rotate(-(p.lean||0));
  // 由后往前画：双腿 → 裙片 → 上衣。上衣盖住裙腰，裙片盖住腿根。
  c.save(); c.translate(ch.sailorSkirtX||0,ch.sailorSkirtY||0);
  c.scale(t.hip/245*(ch.sailorSkirtWidth==null?113:ch.sailorSkirtWidth)/100,
    t.leg/544*(ch.sailorSkirtHeight==null?100:ch.sailorSkirtHeight)/100);
  c.translate(-626,-675);
  f(ch.collar,'M544 666H708L729 733L759 828L733 844L625 850L519 844L492 828L523 733Z');
  const pleats=[[550,568,542,506],[571,591,566,546],[593,611,602,565],[615,645,669,619],[649,676,705,677],[680,700,745,716]];
  for(const [a,b,d,e] of pleats) f(b%2?ch.lowerLight:ch.lower,`M${a} 695 L${b} 685 L${d} 840 Q${(d+e)/2} 851 ${e} 844Z`);
  f(shade(ch.collar,-.16),'M550 665Q626 677 702 665L701 686L613 713L551 686Z');
  c.restore();
  c.save(); c.scale(t.chest/207,torsoY); c.translate(-626,-675);
  f(ch.cloth,'M512 503L596 459L626 478L653 459L740 503L707 541L703 575L712 675H540L548 575L545 541Z');
  f(ch.clothDark,'M547 548L571 564L630 575L703 548L704 578L646 614L618 617L548 581Z M543 653L580 622L652 654L594 648L541 673Z');
  c.restore();
  // 两侧袖片与双手同层，裙摆不截断手掌；水手领压住袖根接缝。
  arm(-1); arm(1);
  c.save(); c.scale(t.chest/207,torsoY); c.translate(-626,-675);
  f(ch.collar,'M522 503L595 459L607 501Q626 496 645 501L654 459L729 503Q699 545 626 566Q554 545 522 503Z');
  f(ch.skin,'M596 469Q625 489 654 469L644 502Q624 495 607 502Z');
  f(ch.accent,'M532 494Q572 530 626 542Q679 530 720 494L725 499Q683 538 626 549Q569 537 527 499Z M542 488Q579 521 626 533Q673 521 710 488L715 492Q675 527 626 540Q577 527 537 492Z M529 510Q578 547 626 550Q680 547 724 510Q700 550 652 562L636 570Q690 600 684 669Q654 645 630 602L624 579Q611 630 567 669Q565 597 610 574L596 567Q550 551 529 510Z');
  f(shade(ch.accent,-.23),'M618 572L597 609L608 576Z M632 571L652 610L641 578Z');
  f(ch.accent,'M609 557Q626 546 642 557L641 571Q636 583 613 577Q604 570 609 557Z');
  c.restore();
  head(false); c.restore(); c.restore();
}

/* === NAOKO_MODEL_START (from the character editor) === */
const drawCatSkin=GojoCatModel.install(CHARS,drawYuji68Shape,shade,mix);
const NAOKO_PRO={headR:13,neck:1,torso:21,leg:14,chest:19,hip:17,armW:6.2,armL:16,legW:7.2,hipSpread:2.3};
CHARS.naoko={name:'禅院直子',tag:'橄榄金长发 / 黑发箍 / 深蓝交领短袍',outfit:'naokoRobe',
  skin:'#f7cfbb',skinDark:'#ebbfaa',hair:'#b5ac64',hairDark:'#817d4e',bandColor:'#292a2c',
  cloth:'#333845',clothDark:'#272b34',lower:'#48403d',collar:'#e9e8e5',sash:'#f0efed',cuff:'#e4e3e0',
  pro:{...NAOKO_PRO},atk:'punch',weapon:'none',armStyle:'sleeve',shoe:'none',gameScale:1.2};
function drawNaoko(c,ch,p){
  const x=626, hip=945, foot=1158, unit=.053;
  const b=referenceBody(c,ch,NAOKO_PRO,x,hip,foot,515,unit);
  const f=(color,d)=>drawYuji68Shape(c,color,d);
  const hair=ch.hair, shadeHair=ch.hairDark, lightHair=mix(hair,'#fff4bf',.30);
  const dark=ch.clothDark, cloth=ch.cloth, trim=ch.collar, seam=shade(trim,-.18);
  c.save();c.rotate((p.lean||0)*.65);c.scale(unit,unit);c.translate(-x,-foot);
  c.save();b.upper();b.head();
  const drift=Math.max(-.1,Math.min(.1,((p.legA||0)-(p.legB||0))*.10));
  c.save();c.translate(x,340);c.rotate(drift);c.translate(-x,-340);
  f(shadeHair,'M407 311Q432 137 626 111Q820 137 845 313L826 478Q832 557 867 636Q930 758 882 844Q899 773 868 729Q883 851 835 901L845 862Q827 895 788 915L803 861L749 888H497L450 861L465 916Q419 889 404 844L415 892Q369 850 382 728Q353 777 370 844Q322 772 383 647Q422 555 420 477Z');
  f(hair,'M435 385Q454 499 419 603Q372 721 366 766Q364 804 370 844Q333 781 359 711Q375 649 398 603Q368 644 338 659Q397 607 413 491Z M814 382L835 490Q856 603 914 656Q887 644 855 606Q880 657 897 714Q922 782 882 844Q899 781 871 724Q858 686 840 653Q862 754 847 801Q838 859 805 893Q834 828 822 754L798 638Q782 504 814 382Z');
  c.restore();c.restore();
  for(const side of [-1,1]){
    const px=x+side*63;
    c.save();b.leg(side,px);c.translate(px,hip);c.rotate(-((side===1?p.legA:p.legB)||0)*.8);c.scale(side,1);
    const tone=mix(ch.lower,ch.skin,side===1?.09:.05);
    // Only a broad, low-contrast shift in the base color; no separate highlights.
    const softTone=c.createLinearGradient(-48,0,58,0);
    softTone.addColorStop(0,shade(tone,-.10));
    softTone.addColorStop(.48,mix(tone,ch.skin,.055));
    softTone.addColorStop(1,shade(tone,-.07));
    f(softTone,'M-58 7H63L36 174Q44 209 31 213H-35Q-51 213-47 195L-43 170Z');
    f(shade(tone,-.13),'M-58 7H63L57 46Q4 34-54 53Z');
    c.restore();
  }
  c.save();b.upper();
  if(p.naokoRearArm) arm(-1);
  const w=b.waistInset*.27;
  f(cloth,`M510 563L587 529H666L742 563L${722-w} 741L${730-w} 791L798 951Q630 984 455 950L${523+w} 791L${530+w} 742Z`);
  f(dark,'M555 805Q629 844 730 791L735 950L605 963L733 818Q645 852 555 805Z M532 585L566 542L624 631L601 676Z');
  f(trim,'M581 515Q626 525 674 515L673 543L632 615L583 541Z');
  f(seam,'M581 515L589 517L591 541Q625 556 667 541L670 516L674 515L673 544Q624 562 585 545Z M615 520H619V586L615 579Z');
  for(const y of [537,568]){c.strokeStyle=seam;c.lineWidth=2;c.beginPath();c.arc(630,y,6,0,Math.PI*2);c.stroke();}
  f(trim,'M565 541L568 539L624 629L621 634Z M691 540L695 542L588 723L583 724Z M579 799L592 800L571 962L559 962Z M457 946Q627 980 796 946L798 955Q627 991 455 955Z');
  c.save();c.translate(x,0);c.scale(1-w/105,1);c.translate(-x,0);
  f(ch.sash,'M532 724H721L732 796Q627 810 522 796Z');
  f(shade(ch.sash,-.2),'M532 732Q587 754 713 729Q630 760 531 737Z M528 751Q606 782 721 741Q665 783 527 757Z M525 775Q632 766 726 774L728 780Q635 777 524 780Z M524 787Q628 796 731 785L730 789Q635 805 523 790Z');
  c.restore();
  function arm(side){
    c.save();c.translate(x+side*109,560);c.rotate(-((side===1?p.armA:p.armB)||0)*.88);c.scale(side,1);b.arm();
    f(ch.skin,'M10 258L67 252L74 295L54 314L9 310Z');
    f(ch.cuff,'M4 229L64 219L72 264L10 272Z');
    f(seam,'M17 239L21 270L18 271L13 239Z M34 235L40 267L36 268L30 236Z M52 231L58 264L54 265L48 232Z');
    f(dark,'M-7-4Q20-2 31 21L117 212L71 256L5 255L-11 160Z');
    f(cloth,'M-7-4Q20-2 31 21L117 212L24 251L-6 129Z');
    c.restore();
  }
  if(!p.naokoRearArm) arm(-1);
  if(!p.handOverHead) arm(1);
  c.save();b.head();
  const headPivot=330;
  c.translate(x,headPivot);c.rotate(p.headTilt||0);c.translate(-x,-headPivot);
  f(ch.skin,'M475 311Q492 206 625 202Q755 207 778 314L764 410Q752 484 665 509Q624 525 585 509Q496 483 487 419Z');
  f(mix(ch.skin,ch.skinDark,.53),'M475 311L497 335Q494 466 585 509Q496 483 487 419Z');
  f(hair,'M419 485Q377 449 395 325Q404 217 478 147Q542 87 626 92Q712 92 777 153Q843 215 855 329Q866 446 833 485Q852 431 842 373L827 332Q821 410 802 457Q797 537 750 682L743 602Q734 635 712 667Q735 600 746 510L756 451L736 467Q754 431 764 372L740 319Q737 352 724 384Q724 332 692 268Q695 339 674 373L671 311Q658 374 636 398Q609 363 597 331L614 390Q582 354 569 269L561 369Q541 323 542 268Q521 308 510 383L494 332Q479 404 515 466L497 452L509 521Q520 616 541 668L511 632L503 684Q484 624 468 528L449 453Q428 414 409 345Q390 428 419 485Z');
  f(shadeHair,'M447 254Q446 400 470 475L483 560Q454 493 443 427Q424 355 447 254Z M802 254Q816 336 806 414L780 486Q797 414 797 343Z M585 222Q596 304 637 346Q655 303 658 227Q669 285 636 367Q603 334 585 222Z M542 233Q542 297 516 349Q520 286 542 233Z M692 234Q720 285 729 340Q711 300 694 279Z');
  f(ch.bandColor,'M489 245Q499 197 516 173Q563 133 626 134Q685 134 733 174Q751 204 760 245Q703 196 626 195Q547 195 489 245Z');
  f(lightHair,'M455 256Q462 181 532 135Q474 189 455 256Z M720 135Q777 166 792 246Q774 192 720 135Z');
  c.restore();
  if(p.handOverHead) arm(1);
  c.restore();c.restore();
}
/* === NAOKO_MODEL_END === */

function drawFigure(c,key,rig,pose){
  if(pose===undefined) pose=rig;          // 允许 draw(c,key,pose) 两参调用
  // 编辑器扩展：key 也可以直接传一个与 CHARS 条目同构的角色对象
  const ch = (key && typeof key === 'object') ? key : CHARS[key];
  if(!ch) return;
  if(ch.sailorSheet){drawTakadaSailor(c,ch,pose||{});return;}
  if(ch.garuda){ drawGaruda(c,ch,pose||{}); return; }
  if(typeof key !== 'string') key = ch.legacyKey || null;
  T=rigOf(ch);
  // 魔虚罗：整套换成用户模型 v7 —— 剧情敌人 / 伏黑惠被动召唤 / 玩家选用 / 立绘，
  // 全部走 RIG.draw，所以在这一处拦一次就够了，下面那套矩形素体不再对魔虚罗生效。
  if(key==='mahoraga'){
    if(typeof Path2D!=='undefined') drawMahoSheet(c,ch,pose||{});
    else drawMahoRig(c,pose);
    return;
  }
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
  const gojoReference=((ch.outfit==='gojoShinjuku' && (ch.hairType==='gojoShinjuku' || ch.tojiFeatures)) || (ch.outfit==='gojoSwim' && ch.hairType==='gojoShinjuku')) && typeof Path2D!=='undefined';
  c.translate(lunge,bob);
  if(ch.outfit==='gojoCat'){
    drawCatSkin(T,c,ch,pose,hipY,headLocal);c.restore();return;
  }
  if(ch.outfit==='naokoRobe' && typeof Path2D!=='undefined'){
    drawNaoko(c,ch,pose);c.restore();return;
  }
  if(ch.jogo&&!ch.classicModel&&typeof Path2D!=='undefined'){
    drawJogoCompact(c,ch,pose);c.restore();return;
  }
  if(ch.outfit==='uraumeRobe'&&!ch.classicModel&&typeof Path2D!=='undefined'){
    drawUraumeCompact(c,ch,pose);c.restore();return;
  }
  if(ch.outfit==='mahitoSheet' && typeof Path2D!=='undefined'){
    drawMahitoSheet(c,ch,pose);c.restore();return;
  }
  if(ch.outfit==='chosoFlatRobe' && typeof Path2D!=='undefined'){
    if(ch.classicModel) drawChosoFlat(c,ch,pose); else drawChosoSheet(c,ch,pose);
    c.restore();return;
  }
  if((ch.outfit==='todoReference'||ch.outfit==='todoMaoniang') && typeof Path2D!=='undefined'){
    drawTodoReference(c,ch,pose);c.restore();return;
  }
  if(ch.outfit==='megumiUniform' && typeof Path2D!=='undefined'){
    drawMegumiReference(c,ch,pose);c.restore();return;
  }
  if(ch.outfit==='naoyaHakama' && typeof Path2D!=='undefined'){
    drawNaoyaReference(c,ch,pose);c.restore();return;
  }
  if(ch.outfit==='hakariCoat' && typeof Path2D!=='undefined'){
    drawHakariReference(c,ch,pose);c.restore();return;
  }
  if((ch.outfit==='getoKesa'||ch.outfit==='getoHyUniform') && typeof Path2D!=='undefined'){
    drawGetoReference(c,ch,pose);c.restore();return;
  }
  if(ch.miwaFringe && typeof Path2D!=='undefined'){
    drawMiwaReference(c,ch,hipY,headLocal,lean,legA,legB,pose);
    c.restore();return;
  }
  if(key==='yuta' && ch.outfit==='offsetJacket' && ch.hairType==='part37' && typeof Path2D!=='undefined'){
    drawYutaReference(c,ch,hipY,headLocal,lean,legA,legB,pose);
    c.restore();return;
  }
  if(rigKey(key)==='sukunaTrue' && !ch.classicModel && typeof Path2D!=='undefined'){
    drawSukunaTrueReference(c,ch,hipY,headLocal,lean,legA,legB,armA,armB,armC,armD,pose.fistFx,pose.farewellTears);
    c.restore();return;
  }
  if(ch.outfit==='tenShadowsGi' && typeof Path2D!=='undefined'){
    drawTenShadowsSukuna(c,ch,pose);c.restore();return;
  }
  if(ch.outfit==='kashimoUniform' && typeof Path2D!=='undefined'){
    drawKashimoReference(c,ch,pose);c.restore();return;
  }
  if(ch.outfit==='higurumaSuit' && typeof Path2D!=='undefined'){
    drawHigurumaReference(c,ch,pose);c.restore();return;
  }
  if((key==='sukunaVessel2'||ch.outfit==='vesselUniform2') && typeof Path2D!=='undefined'){
    drawSukunaVessel2(c,ch,pose);c.restore();return;
  }
  if(key==='sukuna' && !ch.classicVessel && typeof Path2D!=='undefined' && ch.hairType==='spike'){
    drawSukunaVesselReference(c,ch,pose);
    c.restore();return;
  }
  if(gojoReference){
    drawGojoReference(c,ch,pose,armA,armB,legA,legB);
    c.restore();
    return;
  }
  if(!ch.classicModel && ch.outfit==='gojoHyUniform' && typeof Path2D!=='undefined'){
    drawGojoHyReference(c,ch,pose,armA,armB,legA,legB);
    c.restore();
    return;
  }
  if(!ch.classicModel && ch.outfit==='yujiUniform' && typeof Path2D!=='undefined'){
    drawYujiReference(c,ch,pose,armA,armB,legA,legB);
    c.restore();
    return;
  }
  if(!ch.classicModel && ch.outfit==='tojiOutfit' && typeof Path2D!=='undefined'){
    drawTojiReference(c,ch,pose,armA,armB,legA,legB);
    c.restore();
    return;
  }
  if(!ch.classicModel && (ch.outfit==='yukiMaoniang' || (key==='yuki' && ch.outfit==='yukiHighneck')) && ch.hairType==='yukiPart' && typeof Path2D !== 'undefined'){
    drawYukiReference(c,ch,hipY,headLocal,lean,legA,legB,pose);
    c.restore();
    return;
  }
  if(key==='choso' && typeof Path2D !== 'undefined' && ch.outfit==='chosoRobe' && ch.hairType==='chosoBuns'){
    drawChosoReference(c,ch,hipY,headLocal,lean,legA,legB,pose);
    c.restore();
    return;
  }
  if(ch.yuji68 && typeof Path2D !== 'undefined'){
    drawYuji68Reference(c,ch,hipY,headLocal,lean,legA,legB);
    c.restore();
    return;
  }
  if(ch.waistScabbard && ch.weapon==='katana'){
    c.save();
    c.translate(0,hipY);
    const waistCover=Math.max(T.hip,T.waist||0)*.5+1.5;
    c.rotate(lean);
    c.beginPath();
    c.rect(-30,-10,30-waistCover,20);
    c.rect(waistCover,-10,26-waistCover,20);
    c.clip();
    c.rotate(-.14);
    c.fillStyle='#523a38';c.fillRect(-24,-2,35,2.8);
    c.fillStyle='#a48154';c.fillRect(-24,-2,2,2.8);
    if(!(pose.miwaDrawn!=null ? pose.miwaDrawn : (pose.ap>0))){
      c.fillStyle='#393744';c.fillRect(10,-3,2,5);
      c.fillStyle=ch.katanaGrip||'#a83442';c.fillRect(12,-2,7,2.7);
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
    MAHO.drawWheel(c, headLocal-hr*0.30, hr, pose.wheel||0);
    c.restore();
  }

  // 后臂（原身：两条）
  c.save(); c.translate(0,hipY); c.rotate(lean);
  // 梯形叠片长发：最底层，先于手臂、躯干落笔，免得盖住后面的那只手
  if(ch.trapHair) drawTrapHair(c,ch,headLocal,T.headR*0.96);
  if((ch.miwaFringe && ch.hairType==='long')||ch.hairType==='yukiPart'||ch.hairType==='takadaTails') drawHairBack(c,ch,headLocal,T.headR*0.96);
  if(!ch.yuji68) drawArm(c,ch,-shX,shLocal+3,armB,1,0);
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
    if(ch.yuji68 && ch.shoeLayer==='back'){
      drawLeg(c,ch,hipY,-T.hipSpread,legB,null,null,true);
      drawLeg(c,ch,hipY,T.hipSpread,legA,null,null,true);
    }
    if(ch.outfit==='gojoShinjuku'){
      drawLeg(c,ch,hipY,-T.hipSpread,legB,shade(lower,-.16),shade(lower,-.32));
      drawLeg(c,ch,hipY,T.hipSpread,legA,lower,shade(lower,-.23));
    } else {
      drawLeg(c,ch,hipY,-T.hipSpread,legB,mix(lower,'#000000',0.56),mix(lower,'#000000',0.74));
      drawLeg(c,ch,hipY,T.hipSpread,legA,tone(lower,0.30),mix(lower,'#000000',0.42));
    }
    if(ch.yuji68 && ch.shoeLayer!=='back'){
      drawLeg(c,ch,hipY,-T.hipSpread,legB,null,null,true);
      drawLeg(c,ch,hipY,T.hipSpread,legA,null,null,true);
    }
  }

  // 躯干 + 前臂 + 武器 + 头
  c.save();
  c.translate(0,hipY);
  c.rotate(lean);

  // 长发后层必须先于躯干落下：drawHead 是最后画的，跟着头画就会盖在衣服上，
  // 肩背会糊成两片灰。所以长发族在这里先铺一层，drawHead 里不再重复。
  if((ch.hairType==='long' && !ch.miwaFringe)||ch.hairType==='longpony'||ch.hairType==='mane')
    drawHairBack(c,ch,headLocal,T.headR*0.96);

  if(ch.backScabbard && ch.weapon==='katana'){
    c.save(); c.translate(-T.chest*.68,-T.torso*.93); c.rotate(-.83);
    c.fillStyle='#503a35'; c.fillRect(-1.5,0,3,34);
    c.fillStyle='#a48154'; c.fillRect(-1.5,32.2,3,1.8);
    c.fillStyle='#785648'; c.fillRect(-1.25,2,.65,29);
    if(!(pose.ap>0)){
      c.fillStyle='#393744'; c.fillRect(-2.6,-1,5.2,1.5);
      c.fillStyle=ch.katanaGrip||'#a83442'; c.fillRect(-1.2,-8,2.4,7.6);
    }
    c.restore();
  }
  if(ch.inventoryCurse) drawInventoryCurse(c,true);
  drawTorso(c,ch);
  if(ch.robe) drawRobe(c,ch);
  drawAccents(c,ch,key,pose);
  if(ch.yuji68) drawYuji68Coat(c,ch);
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

  if(!ch.yuji68) drawArm(c,ch,shX,shLocal+3,armA,0,0);
  if(ch.arms===4) drawArm(c,ch,shX*1.08,shLocal+3+T.torso*0.20,armD,0,0,0.80);

  // 武器：七人的刀 / 棒 / 法槌，跟着前臂的角度走
  const cfg=WCFG[ch.weapon];
  if(cfg && !(ch.backScabbard && ch.weapon==='katana' && !(pose.ap>0))
      && (!ch.waistScabbard || ch.weapon!=='katana' || (pose.miwaDrawn!=null ? pose.miwaDrawn : (pose.ap>0)))){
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
  if(ch.yuji68 && ch.hairLayer==='back') drawYuji68HeadDetail(c,ch,headLocal);
  if(ch.outfit==='yukiMaoniang') drawYukiCatEars(c,ch,headLocal,hr);
  if(ch.outfit==='todoMaoniang') drawTodoCatEars(c,headLocal,hr);
  drawHead(c,ch,headLocal);
  if(ch.yuji68){
    if(ch.hairLayer!=='back') drawYuji68HeadDetail(c,ch,headLocal);
    drawYuji68Scar(c,headLocal);
  }
  if(ch.inventoryCurse) drawInventoryCurseHead(c);
  // 夏油杰：发髻 + 单侧刘海 —— 都压在脸上，所以只能排在头之后
  if(ch.bun && ch.hairType!=='getoStudent') drawBun(c,ch,headLocal,hr*0.96);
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
function todoCatPoly(c, points, color){
  c.beginPath();
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.closePath();c.fillStyle=color;c.fill();
}
function drawTodoCatEars(c,y,r){
  for(const side of [-1,1]){
    c.save();c.translate(0,y);c.scale(side*r,r);
    todoCatPoly(c,[[.48,-.72],[1.11,-1.52],[1.04,-.62],[.77,-.39]],'#241c28');
    todoCatPoly(c,[[.65,-.76],[1.00,-1.32],[.93,-.67],[.78,-.54]],'#aa7280');
    todoCatPoly(c,[[.79,-.63],[.93,-.96],[.92,-.77],[.99,-.79],[.91,-.61]],'#dfbdba');
    c.restore();
  }
}
function drawTodoCatOutfit(c,ch,pose){
  const stride=Math.min(1,Math.abs(Math.sin((pose&&pose.legA) || 0)-Math.sin((pose&&pose.legB) || 0))*.8);
  const h=T.torso,bw=T.chest*.5,w=T.hip*.55,gold=ch.accent;
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    todoCatPoly(c,[[bw*.29,-h],[bw*.76,-h*.91],[bw*.91,-h*.46],[bw*.62,-h*.19],[bw*.23,-h*.36],[bw*.36,-h*.67]],gold);
    todoCatPoly(c,[[bw*.33,-h*.98],[bw*.73,-h*.89],[bw*.87,-h*.47],[bw*.60,-h*.24],[bw*.30,-h*.38],[bw*.40,-h*.68]],'#2d2332');
    c.save();
    c.translate(w*.58,-3);
    c.scale(1+stride*.28,1-stride*.07);
    c.translate(-w*.58,3);
    todoCatPoly(c,[[w*.62,-3],[w*1.04,-2],[w*1.42,11],[w*1.01,14],[w*.48,5]],'#e7dce9');
    todoCatPoly(c,[[w*.57,-2.6],[w*.98,-2],[w*1.31,10],[w*.97,11],[w*.46,4]],ch.sash);
    c.restore();
    c.fillStyle='#51354a';
    todoCatPoly(c,[[bw*.70,-h*.83],[bw*.80,-h*.52],[bw*.59,-h*.29],[bw*.67,-h*.51]],'#51354a');
    c.strokeStyle='#8c3754';c.lineWidth=1.1;
    c.beginPath();c.moveTo(0,-h*.67);c.quadraticCurveTo(bw*.28,-h*.64,bw*.48,-h*.72);c.stroke();
    c.strokeStyle=gold;c.lineWidth=.55;
    for(const tilt of [-.65,.65]){
      c.beginPath();c.ellipse(bw*.48+tilt,-h*.72-1,.67,1.35,tilt,0,Math.PI*2);c.stroke();
    }
    c.fillStyle=gold;c.beginPath();c.arc(bw*.48,-h*.72,.82,0,Math.PI*2);c.fill();
    c.save();
    c.translate(w*.58,-3);
    c.scale(1+stride*.28,1-stride*.07);
    c.translate(-w*.58,3);
    for(let i=0;i<4;i++){
      const x=w*(.72+i*.13),y=2+i*2.4;
      todoCatPoly(c,[[x-1.1,y],[x+1.2,y+1],[x+.8,y+2.1],[x-.9,y+1.4]],'#b4a0bc');
    }
    const flowerX=w*.93,flowerY=5.1;
    c.fillStyle=gold;
    for(let i=0;i<5;i++){
      const a=i*Math.PI*2/5;
      c.beginPath();c.ellipse(flowerX+Math.cos(a)*.9,flowerY+Math.sin(a)*.9,.56,.34,a,0,Math.PI*2);c.fill();
    }
    c.restore();
    todoCatPoly(c,[[bw*.47,-h*.69],[bw*.41,-h*.58],[bw*.54,-h*.56]],ch.sash);
    c.restore();
  }
  todoCatPoly(c,[[-w,-4],[w,-4],[w*.91,1],[-w*.93,1]],'#eadde8');
  todoCatPoly(c,[[-w,-3],[0,-1.2],[w,-3],[w,.2],[0,2.3],[-w,.3]],ch.sash);
  for(let i=-4;i<=4;i++){
    const x=i*w/5,y=-1.2-Math.abs(i)*.28;
    todoCatPoly(c,[[x-1,y-.7],[x+.1,y-1],[x+1.1,y+.4],[x,y+.75]],'#a6536e');
  }
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    c.transform(1,0,stride*.13,1-stride*.035,0,0);
    todoCatPoly(c,[[1.5,-.6],[3.4,-.2],[5.6,7.9],[4.4,9],[3,8.4]],'#752944');
    todoCatPoly(c,[[2.2,.7],[2.8,.8],[4.65,8.2],[4.1,8.45]],'#ad526c');
    c.restore();
  }
  c.save();c.scale(1+stride*.05,1-stride*.04);
  todoCatPoly(c,[[-3,.2],[3,.2],[4,10],[0,8.6],[-4,10]],gold);
  todoCatPoly(c,[[-2.45,1],[2.45,1],[3.2,8.8],[0,7.9],[-3.2,8.8]],'#453047');
  c.fillStyle=gold;c.beginPath();c.ellipse(0,6,1.35,1.1,0,0,Math.PI*2);c.fill();
  for(const x of [-1.2,0,1.2]){c.beginPath();c.arc(x,4.35,.43,0,Math.PI*2);c.fill();}
  c.restore();
  c.fillStyle=gold;c.beginPath();c.arc(0,.15,2.45,0,Math.PI*2);c.fill();
  c.fillStyle='#62442e';c.fillRect(-1.65,.6,3.3,.55);c.fillRect(-.26,.8,.52,.8);
}
function drawYukiCatEars(c,ch,y,r){
  for(const side of [-1,1]){
    c.save();c.translate(0,y);c.scale(side*r,r);
    todoCatPoly(c,[[.43,-.78],[1.09,-1.48],[1.12,-.90],[.85,-.54]],ch.hairDark);
    todoCatPoly(c,[[.46,-.82],[1.06,-1.43],[1.07,-.90],[.84,-.57]],ch.hair);
    todoCatPoly(c,[[.65,-.89],[1.01,-1.29],[.99,-.91],[.84,-.68]],'#d38d91');
    todoCatPoly(c,[[.78,-.77],[.78,-.97],[.87,-.91],[.92,-1.01],[.92,-.83],[.84,-.69]],'#fff1e7');
    c.restore();
  }
}
function drawYukiCatBow(c,ch,x,y,w){
  todoCatPoly(c,[[x,y],[x-w,y-2],[x-w*.91,y+2],[x,y+.6],[x+w*.91,y+2],[x+w,y-2]],ch.sash);
  todoCatPoly(c,[[x-.9,y],[x-2.4,y+3.4],[x-.5,y+2.6],[x,y+1],[x+1,y+3.6],[x+2.1,y+3.1],[x+1,y]],shade(ch.sash,-.22));
  c.fillStyle=shade(ch.sash,.22);c.fillRect(x-.7,y-.66,1.4,1.32);
}
function drawYukiCatOutfit(c,ch,pose){
  const h=T.torso,b=T.chest*.5,w=T.waist*.5;
  c.save();torsoPath(c);c.clip();
  c.fillStyle=ch.skin;c.fillRect(-b,-h,b*2,h);
  todoCatPoly(c,[[-b,-h*.8],[-w*.59,-h],[0,-h*.73],[w*.59,-h],[b,-h*.8],
    [w,-h*.31],[0,-h*.27],[-w,-h*.31]],ch.cloth);
  todoCatPoly(c,[[-b,-h*.56],[0,-h*.46],[b,-h*.56],[w,-h*.31],[0,-h*.27],[-w,-h*.31]],ch.clothDark);
  const opening=[[-2.7,-h*.84],[0,-h*.87],[2.7,-h*.84],
    [2.2,-h*.75],[0,-h*.66],[-2.2,-h*.75]];
  todoCatPoly(c,opening.map(([x,y])=>[x*1.17,y+.35]),'#80606e');
  todoCatPoly(c,opening,ch.skin);
  for(const side of [-1,1]){
    todoCatPoly(c,[[side*b*.84,-h*.64],[side*b*.65,-h*.54],
      [side*w*.80,-h*.32],[side*w*.97,-h*.33]],'#584053');
    for(let i=0;i<3;i++){
      const y=-h*.53+i*1.05,x=side*w*.79;
      c.fillStyle=ch.accent;c.fillRect(x-.23,y,.46,.46);
      if(i<2){
        todoCatPoly(c,[[x,y],[x+side*.95,y+.85],[x+side*.92,y+1.2],[x,y+.35]],ch.sash);
      }
    }
  }
  c.fillStyle='#eadde9';
  for(let i=-3;i<=3;i++){
    c.beginPath();c.arc(i*1.3,-h*.29-Math.abs(i)*.08,.77,0,Math.PI*2);c.fill();
  }
  c.restore();
  c.fillStyle=ch.clothDark;c.fillRect(-3.5,-h-1.4,7,2.4);
  c.fillStyle='#776070';
  for(let i=-2;i<=2;i++){c.beginPath();c.arc(i*1.3,-h-1.35,.54,0,Math.PI*2);c.fill();}
  drawYukiCatBow(c,ch,0,-h+1.1,4.1);
  c.fillStyle=ch.accent;c.beginPath();c.arc(0,-h+1.75,1.4,0,Math.PI*2);c.fill();
  c.fillStyle='#73512f';c.fillRect(-.85,-h+2,.7,1);
  const stride=Math.min(1,Math.abs(Math.sin((pose&&pose.legA)||0)-Math.sin((pose&&pose.legB)||0))*.8);
  const hem=T.hip*(.75+stride*.13),length=T.leg*(.43-stride*.035);
  for(const [offset,color] of [[2.0,'#bcabbf'],[.9,'#fff0f4'],[-.55,ch.cloth]]){
    const edge=[[-w,-2],[w,-2]];
    for(let i=0;i<=14;i++)edge.push([hem*(1-i/7),length+offset+(i%2?.75:0)-Math.abs(i-7)*.16]);
    todoCatPoly(c,edge,color);
  }
  for(const side of [-1,1]){
    for(const fraction of [.24,.52,.76]){
      const root=side*w*fraction, edge=side*hem*fraction;
      todoCatPoly(c,[[root,-1],[edge,length-1.2],[edge+side*.65,length-1.35]],'#514053');
      todoCatPoly(c,[[edge-side*.65,length+.65],[edge,length+.25],
        [edge+side*.8,length+1.1],[edge+side*.35,length+1.45]],'#ccbacd');
    }
  }
  c.fillStyle=ch.sash;c.fillRect(-w,-2,w*2,1.3);
  c.fillStyle=ch.accent;c.fillRect(-1.1,-1.95,2.2,1.25);
  c.fillStyle=ch.clothDark;c.fillRect(-.65,-1.65,1.3,.63);
  drawYukiCatBow(c,ch,-w*.75,-.85,3.25);
}
function drawOutfit(c,ch,pose){
  const h=T.torso, bw=T.chest/2, o=ch.outfit;
  // 图案先铺，细节后压：领口/腰带不会被格线穿过去
  if(o==='tee'||o==='school'||o==='suit'||o==='hoodie'||o==='tank'){
    drawPattern(c,ch,-bw,-h,bw*2,h);
  }

  if(o==='gojoShinjuku'){
    const panel=(color,points)=>{
      c.fillStyle=color;c.beginPath();c.moveTo(...points[0]);
      for(const point of points.slice(1))c.lineTo(...point);
      c.closePath();c.fill();
    };
    const shirt=(color,points)=>panel(color,points.map(([x,y])=>[(x-495)*bw/168,(y-1154)*h/379]));
    c.save();torsoPath(c,ch);c.clip();
    c.fillStyle=ch.clothDark;c.fillRect(-bw,-h,bw,h);
    c.fillStyle=ch.cloth;c.fillRect(0,-h,bw,h);
    shirt('#2c2c35',[[365,835],[439,812],[495,819],[495,941],[440,960],[491,919],[405,924]]);
    shirt('#363641',[[495,819],[565,801],[578,783],[663,783],[663,858],[638,919],[588,954],[505,941],[495,943]]);
    shirt('#1a1a23',[[440,960],[505,941],[588,954],[638,919],[663,858],[663,918],[575,989],[495,974],[451,992]]);
    shirt('#32323c',[[451,992],[494,974],[572,990],[533,1011],[495,1014],[473,1020],[458,1014]]);
    shirt('#17171e',[[456,1020],[494,1014],[532,1020],[504,1034],[455,1039],[462,1054],[500,1063],[550,1049],[584,1035],[544,1078],[434,1078],[391,1031]]);
    c.restore();
    c.fillStyle=ch.clothDark;c.beginPath();c.ellipse(0,-h+.65,bw*.47,1.45,0,0,Math.PI*2);c.fill();
    c.fillStyle=shade(ch.skin,-.16);c.beginPath();c.ellipse(0,-h+.31,bw*.35,.81,0,0,Math.PI*2);c.fill();
    shirt(shade(ch.lower,-.14),[[347,1076],[419,1080],[495,1078],[495,1164],[420,1168],[339,1157],[343,1122]]);
    shirt(shade(ch.lower,.24),[[495,1078],[567,1079],[640,1076],[645,1111],[649,1154],[591,1161],[495,1164]]);
    shirt('#a7a1b7',[[344,1110],[413,1107],[495,1109],[571,1105],[645,1103],[645,1117],[572,1119],[495,1124],[414,1123],[342,1129]]);
    shirt('#9a94aa',[[361,1153],[437,1153],[495,1147],[552,1151],[601,1149],[646,1141],[648,1153],[590,1160],[516,1170],[448,1167]]);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      panel(shade(ch.sash,-.22),[[.18,-.13],[1.58,.33],[2.22,6.78],[.38,7.46]]);
      panel(ch.sash,[[.49,-1.46],[2.67,-.53],[4.86,3.12],[2.36,4.23],[.22,.65]]);
      c.restore();
    }
    c.fillStyle=shade(ch.sash,.18);c.fillRect(-.88,-1.04,1.76,1.95);
  } else if(o==='yukiMaoniang'){
    drawYukiCatOutfit(c,ch,pose);
  } else if(o==='todoMaoniang'){
    drawMuscle(c,ch);
    drawTodoCatOutfit(c,ch,pose);
  } else if(o==='takadaIdol'){
    const scarf=ch.accent, navy='#282b40', hem=T.hip*.83;
    const waistY=-h*.23, hemY=T.leg*.39;
    c.fillStyle=ch.clothDark;
    c.beginPath(); c.moveTo(bw*.73,-h*.60);
    c.quadraticCurveTo(bw*.43,-h*.42,bw*.52,waistY);
    c.lineTo(bw*.34,waistY); c.quadraticCurveTo(bw*.38,-h*.48,bw*.73,-h*.60); c.fill();
    c.fillStyle=navy;
    c.beginPath(); c.moveTo(-bw*.90,-h*.94); c.lineTo(-bw*.43,-h);
    c.lineTo(0,-h*.71); c.lineTo(bw*.43,-h); c.lineTo(bw*.90,-h*.94);
    c.lineTo(bw*.49,-h*.73); c.lineTo(0,-h*.61); c.lineTo(-bw*.49,-h*.73);
    c.closePath(); c.fill();
    c.fillStyle=shade(scarf,-.23);
    c.beginPath(); c.moveTo(-bw*.72,-h*.91); c.lineTo(0,-h*.72);
    c.lineTo(bw*.72,-h*.91); c.quadraticCurveTo(bw*.51,-h*.63,0,-h*.63);
    c.quadraticCurveTo(-bw*.51,-h*.63,-bw*.72,-h*.91); c.fill();
    c.fillStyle=scarf;
    c.beginPath(); c.moveTo(-1,-h*.69);
    c.quadraticCurveTo(-bw*.54,-h*.64,-bw*.80,-h*.43);
    c.quadraticCurveTo(-bw*.29,-h*.45,0,-h*.59);
    c.quadraticCurveTo(bw*.29,-h*.45,bw*.80,-h*.43);
    c.quadraticCurveTo(bw*.54,-h*.64,1,-h*.69); c.fill();
    c.fillStyle=shade(scarf,.19);
    c.beginPath(); c.ellipse(0,-h*.66,1.55,1.2,-.19,0,Math.PI*2); c.fill();

    c.save();
    c.beginPath(); c.moveTo(-T.waist*.54,waistY); c.lineTo(T.waist*.54,waistY);
    c.lineTo(hem,hemY); c.quadraticCurveTo(0,hemY+1.7,-hem,hemY); c.closePath();
    c.fillStyle=navy; c.fill(); c.clip();
    const pleats=[-.72,-.32,.12,.54];
    for(const x of pleats){
      c.fillStyle=x<0?'#202336':'#49536b';
      c.beginPath(); c.moveTo(x*hem*.48,waistY);
      c.lineTo((x+.12)*hem*.48,waistY);
      c.lineTo((x+.16)*hem,hemY+2); c.lineTo(x*hem,hemY+2); c.closePath(); c.fill();
    }
    c.fillStyle='#1d1e2d'; c.fillRect(-hem,waistY,hem*2,2.0);
    c.restore();
  } else if(o==='yukiHighneck'){
    const waist=T.waist*.5, hip=T.hip*.5, gold=ch.accent;
    c.save(); torsoPath(c); c.clip();
    c.fillStyle=ch.skin;
    c.beginPath(); c.moveTo(-bw,-h*.28);
    c.quadraticCurveTo(0,-h*.38,bw,-h*.29);
    c.lineTo(bw,1); c.lineTo(-bw,1); c.closePath(); c.fill();
    c.fillStyle=ch.skinDark;
    c.beginPath(); c.moveTo(-waist,-h*.31); c.lineTo(-waist*.55,-h*.28);
    c.lineTo(-hip*.58,-2); c.lineTo(-hip,-2); c.closePath(); c.fill();
    c.fillRect(.15,-h*.2,.55,1.05);
    c.fillStyle=ch.clothDark;
    c.beginPath(); c.moveTo(-bw,-h*.53); c.lineTo(bw*.75,-h*.6);
    c.lineTo(bw*.27,-h*.48); c.lineTo(-bw*.65,-h*.40); c.closePath(); c.fill();
    c.restore();
    c.fillStyle=ch.clothDark;
    c.beginPath(); c.moveTo(-bw*.43,-h-2.5); c.lineTo(bw*.43,-h-2.5);
    c.lineTo(bw*.51,-h+1.8); c.quadraticCurveTo(0,-h+3.2,-bw*.51,-h+1.8);
    c.closePath(); c.fill();
    c.strokeStyle=gold; c.lineWidth=.58;
    c.beginPath(); c.moveTo(-bw*.47,-h+.2);
    c.quadraticCurveTo(-bw*.42,-h+3.8,0,-h+6.7);
    c.quadraticCurveTo(bw*.42,-h+3.8,bw*.47,-h+.2); c.stroke();
    c.fillStyle=gold;
    c.beginPath(); c.arc(0,-h+7.4,1.2,0,Math.PI*2); c.fill();
    c.fillStyle='#f5cf75';
    c.fillRect(-.27,-h+6.8,.54,.6);
    c.fillStyle=ch.lower;
    c.beginPath(); c.moveTo(-waist*1.08,-2.7); c.lineTo(waist*1.08,-2.7);
    c.lineTo(hip,0); c.lineTo(-hip,0); c.closePath(); c.fill();
    c.fillStyle=ch.sash;
    c.fillRect(-waist*1.08,-2.7,waist*2.16,1.5);
    c.fillStyle=shade(ch.lower,.24);
    for(const x of [-waist*.72,waist*.61]) c.fillRect(x,-2.9,.72,2.05);
    c.fillStyle='#b3a3aa';
    c.beginPath(); c.arc(.65,-2,.48,0,Math.PI*2); c.fill();
  } else if(o==='uraumeRobe'){
    c.fillStyle='#e6e8ee';
    c.beginPath(); c.moveTo(-bw,-h); c.lineTo(bw*.66,-h);
    c.quadraticCurveTo(bw*.72,-h*.58,bw*.12,-h*.43);
    c.lineTo(-bw,-h*.22); c.closePath(); c.fill();
    c.fillStyle='#adb5c1';
    c.beginPath(); c.moveTo(-bw*.39,-h); c.lineTo(-bw*.26,-h);
    c.lineTo(bw*.08,-h*.72); c.lineTo(-bw*.01,-h*.64); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(bw*.38,-h); c.lineTo(bw*.50,-h);
    c.lineTo(-bw*.79,-h*.29); c.lineTo(-bw*.92,-h*.26); c.closePath(); c.fill();
    c.fillStyle=ch.clothDark;
    c.beginPath(); c.moveTo(bw*.88,-h*.34); c.lineTo(bw*.79,-h*.23);
    c.lineTo(-bw*.58,0); c.lineTo(-bw*.46,-h*.10); c.closePath(); c.fill();
  } else if(o==='naoyaKimono'){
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
  } else if(o==='chosoRobe'){
    const purple=ch.accent, waist=T.waist*.56;
    c.fillStyle=purple;
    c.beginPath(); c.moveTo(-bw*.94,-h*.91); c.lineTo(-bw*.43,-h);
    c.lineTo(-.2,-h*.40); c.lineTo(bw*.42,-h); c.lineTo(bw*.96,-h*.91);
    c.quadraticCurveTo(bw*.92,-h*.66,waist,-h*.20);
    c.lineTo(waist,-1); c.quadraticCurveTo(bw*1.12,1,bw*1.04,4);
    c.quadraticCurveTo(bw*.77,T.leg*.44,0,T.leg*.45);
    c.quadraticCurveTo(-bw*.85,T.leg*.45,-bw*1.04,4);
    c.quadraticCurveTo(-bw*1.10,1,-waist,-1);
    c.lineTo(-waist,-h*.20); c.quadraticCurveTo(-bw*.94,-h*.60,-bw*.94,-h*.91);
    c.closePath(); c.fill();
    c.fillStyle=shade(purple,.18);
    for(const side of [-1,1]){
      c.save(); c.scale(side,1);
      for(let i=0;i<3;i++){
        const px=bw*(.47+i*.16);
        c.beginPath(); c.moveTo(px,-h*.91+i*.5);
        c.lineTo(px+1.2,-h*.89+i*.5); c.lineTo(px-1.0,-h*.57);
        c.lineTo(px-1.7,-h*.55); c.closePath(); c.fill();
      }
      c.restore();
    }
    c.fillStyle=shade(purple,-.22);
    c.beginPath(); c.moveTo(-waist,-h*.23); c.quadraticCurveTo(0,-h*.13,waist,-h*.23);
    c.lineTo(waist,-h*.055); c.quadraticCurveTo(0,0,-waist,-h*.055); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-waist*.85,1); c.quadraticCurveTo(-waist*.62,4,waist*.72,2);
    c.quadraticCurveTo(waist*.35,5,-waist*.24,5); c.closePath(); c.fill();
    c.fillStyle=purple;
    c.beginPath(); c.moveTo(-bw*.66,-h-2.8); c.quadraticCurveTo(0,-h-.6,bw*.66,-h-2.8);
    c.lineTo(bw*.71,-h+1.9); c.quadraticCurveTo(bw*.52,-h+6.0,0,-h+6.1);
    c.quadraticCurveTo(-bw*.52,-h+5.9,-bw*.71,-h+1.9); c.closePath(); c.fill();
    c.fillStyle=shade(purple,.19);
    c.beginPath(); c.moveTo(-bw*.63,-h-1.5); c.quadraticCurveTo(0,-h+2.8,bw*.62,-h-.7);
    c.quadraticCurveTo(0,-h+4.1,-bw*.63,-h-.4); c.closePath(); c.fill();
    c.fillStyle=shade(purple,-.26);
    c.beginPath(); c.moveTo(-bw*.68,-h+.7);
    c.quadraticCurveTo(-bw*.26,-h+3.7,bw*.55,-h+1.5);
    c.quadraticCurveTo(bw*.19,-h+4.7,-bw*.55,-h+2.2); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-bw*.46,-h+4.15);
    c.quadraticCurveTo(0,-h+5.8,bw*.53,-h+3.4);
    c.quadraticCurveTo(bw*.20,-h+6.1,-bw*.29,-h+5.4); c.closePath(); c.fill();
    c.fillStyle=shade(purple,.12);
    c.beginPath(); c.moveTo(-waist*.87,-h*.14); c.quadraticCurveTo(0,-h*.06,waist*.85,-h*.18);
    c.quadraticCurveTo(0,-h*.105,-waist*.87,-h*.19); c.closePath(); c.fill();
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
  if(ch.chosoMark){
    c.fillStyle='#35282c';
    c.beginPath(); c.moveTo(-r*.48,hy+r*.055); c.lineTo(-r*.19,hy+r*.018);
    c.lineTo(0,hy-r*.012); c.lineTo(r*.19,hy+r*.018); c.lineTo(r*.48,hy+r*.055);
    c.lineTo(r*.46,hy+r*.17); c.lineTo(r*.18,hy+r*.14); c.lineTo(0,hy+r*.105);
    c.lineTo(-r*.18,hy+r*.14); c.lineTo(-r*.46,hy+r*.17); c.closePath(); c.fill();
  }
  if(ch.name==='东堂葵' || ch.outfit==='todoMaoniang'){
    c.fillStyle=hexA(ch.skinDark||'#ae795f',.83);
    c.beginPath();c.moveTo(r*.34,hy-r*.65);c.lineTo(r*.63,hy-r*.63);
    c.lineTo(r*.47,hy-r*.18);c.lineTo(r*.54,hy+r*.09);c.lineTo(r*.26,hy+r*.38);
    c.lineTo(r*.30,hy+r*.02);c.lineTo(r*.21,hy-r*.20);c.closePath();c.fill();
  }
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


  /* 编辑器扩展皮肤与默认预设同步 */
  if (!CHARS.gojoSwim && CHARS.gojo) {
    CHARS.gojoSwim = Object.assign({}, CHARS.gojo, {
      pro: Object.assign({}, CHARS.gojo.pro),
      name: '五条悟 · 泳装', tag: '珊瑚红开襟外套 / 泳裤',
      outfit: 'gojoSwim', cloth: '#ed786b', clothDark: '#ac4b47',
      lower: '#3d4250', sash: '#a7aab6', shoe: 'none', hakama: false, darkInnerHakama: false
    });
  }
  if (!CHARS.miwaSwimsuit && CHARS.miwa) {
    CHARS.miwaSwimsuit = Object.assign({}, CHARS.miwa, {
      name: '泳装三轮霞', tag: '深蓝连体泳装 / 白色侧线',
      outfit: 'miwaSwimsuit', cloth: '#313958', shoe: 'none',
      pro: Object.assign({}, CHARS.miwa.pro, { legW: 7.4, hip: 13.9, armW: 5 })
    });
  }
  if (!CHARS.miwaCatYukata && CHARS.miwa) {
    CHARS.miwaCatYukata = Object.assign({}, CHARS.miwa, {
      name: '猫耳浴衣三轮霞', tag: '绣球花浴衣 / 猫耳',
      outfit: 'miwaCatYukata', cloth: '#40466f', accent: '#caab67',
      weapon: 'katana', waistScabbard: true, atk: 'slash',
      miwaEarSize: 122, miwaEarAngle: 40.3, miwaEarX: -3.2, miwaEarY: -8.6,
      pro: Object.assign({}, CHARS.miwa.pro, { armW: 4.9 })
    });
  }
  /* === STUDIO_IMPORT_PRESETS_START === */
  (function applyImportedPresets(){
    var P = {
  "gojo": {
    "name": "五条悟",
    "hair": "#f7eef4",
    "hairDark": "#aba0b5",
    "skin": "#fde3d5",
    "cloth": "#35333b",
    "clothDark": "#242429",
    "lower": "#e1d4db",
    "accent": "#7ecbff",
    "sash": "#383a4f",
    "outfit": "gojoShinjuku",
    "hakama": true,
    "darkInnerHakama": true,
    "shoe": "sneaker",
    "shoeColor": "#38353e",
    "soleColor": "#d8cbd2",
    "hairType": "gojoShinjuku",
    "armStyle": "short",
    "weapon": "none",
    "atk": "punch",
    "gameScale": 1.18,
    "bodyScale": 1,
    "pro": {
      "hipSpread": 2.46,
      "neck": 0.4,
      "leg": 14.7,
      "armL": 13.8,
      "armW": 6.2,
      "torso": 19.3,
      "headR": 10.3
    }
  },
  "gojoHy": {
    "name": "五条悟",
    "tag": "高专 / 墨镜与立领制服",
    "hair": "#f7eef4",
    "hairDark": "#aba0b5",
    "skin": "#fde3d5",
    "cloth": "#36354e",
    "clothDark": "#232235",
    "lower": "#323149",
    "accent": "#7ecbff",
    "collar": "#2b2a40",
    "pin": "#d4af52",
    "cuff": "#29283d",
    "hairType": "gojoShinjuku",
    "glasses": true,
    "outfit": "gojoHyUniform",
    "singleButton": true,
    "pattern": "none",
    "armStyle": "sleeve",
    "outfitLine": false,
    "shoe": "boot",
    "shoeColor": "#202128",
    "soleColor": "#111218",
    "weapon": "none",
    "atk": "punch",
    "pro": {
      "hipSpread": 2.46,
      "neck": 0.4,
      "leg": 15.3,
      "armL": 13.8,
      "armW": 6.2,
      "torso": 17.6,
      "headR": 10.3,
      "chest": 19,
      "hip": 17
    },
    "gameScale": 1.357,
    "bodyScale": 1.15,
    "height": 60
  },
  "yuji": {
    "name": "虎杖悠仁",
    "tag": "高专制服 / 双扣红连帽 / 九分裤与红运动鞋",
    "hair": "#da9997",
    "hairDark": "#b87674",
    "skin": "#fbdcc8",
    "cloth": "#2c2d3e",
    "clothDark": "#1c1d2a",
    "lower": "#292b3d",
    "accent": "#bf3a3f",
    "collar": "#a5383d",
    "cuff": "#a5383d",
    "pin": "#a99548",
    "outfit": "yujiUniform",
    "shoe": "sneaker",
    "shoeColor": "#9e2c32",
    "soleColor": "#25262e",
    "hairType": "yujiSpike",
    "armStyle": "sleeve",
    "weapon": "none",
    "atk": "punch",
    "gojoHairWidth": 101,
    "gojoHairHeight": 110,
    "gojoHairY": 0.9,
    "pro": {
      "hipSpread": 2.46,
      "neck": 0.4,
      "leg": 14.7,
      "armL": 14.9,
      "armW": 6.2,
      "torso": 19.3,
      "headR": 10.3,
      "chest": 17.3,
      "hip": 15.8,
      "waist": 19,
      "shoeScale": 1.07
    },
    "gameScale": 1.239,
    "bodyScale": 1.05,
    "height": 60,
    "tail": false
  },
  "yuji68": {
    "yuji68": true,
    "hair": "#e9b7b2",
    "hairDark": "#a8797c",
    "skin": "#f7cfbb",
    "cloth": "#dad0cf",
    "clothDark": "#9b929e",
    "lower": "#34343e",
    "accent": "#a0363a",
    "collar": "#642530",
    "outfit": "yuji68Coat",
    "pro": {
      "headR": 11,
      "neck": 2.1,
      "torso": 18,
      "leg": 21,
      "chest": 19,
      "hip": 17
    },
    "shoeX": 0,
    "shoeWidth": 100,
    "shoeLayer": "back",
    "shoeGap": 0,
    "shoeHeight": 100,
    "weapon": "none",
    "atk": "punch",
    "cargoPants": true,
    "shoe": "boot",
    "shoeColor": "#29292e",
    "soleColor": "#a0363a",
    "name": "68虎 · 摘下兜帽",
    "hoodUp": false,
    "bodyScale": 1,
    "gameScale": 1.18
  },
  "yuji68Hood": {
    "yuji68": true,
    "hair": "#e9b7b2",
    "hairDark": "#a8797c",
    "skin": "#f7cfbb",
    "cloth": "#dad0cf",
    "clothDark": "#9b929e",
    "lower": "#34343e",
    "accent": "#a0363a",
    "collar": "#642530",
    "outfit": "yuji68Coat",
    "pro": {
      "headR": 11,
      "neck": 2.1,
      "torso": 18,
      "leg": 21,
      "chest": 19,
      "hip": 17
    },
    "shoeX": 0,
    "shoeWidth": 100,
    "shoeLayer": "back",
    "shoeGap": 0,
    "shoeHeight": 100,
    "weapon": "none",
    "atk": "punch",
    "cargoPants": true,
    "shoe": "boot",
    "shoeColor": "#29292e",
    "soleColor": "#a0363a",
    "name": "68虎 · 戴上兜帽",
    "hoodUp": true,
    "bodyScale": 1,
    "gameScale": 1.18
  },
  "sukunaTenShadows": {
    "name": "十影宿傩",
    "tag": "浅色无袖交襟道服 / 黑腰带垂带 / 手臂咒纹",
    "hair": "#242328",
    "hairDark": "#1f1e23",
    "skin": "#f7d1bc",
    "marks": "#242225",
    "cloth": "#cec3c6",
    "clothDark": "#a2999e",
    "lower": "#cec3c6",
    "accent": "#ff3a3a",
    "eye": "#ff4a4a",
    "sash": "#26252b",
    "tenShadows": true,
    "pin": "#c2aa70",
    "shoe": "boot",
    "shoeColor": "#242329",
    "soleColor": "#555152",
    "hairType": "spike",
    "armStyle": "bare",
    "weapon": "none",
    "atk": "punch",
    "gameScale": 1.397,
    "bodyScale": 1.1,
    "outfit": "tenShadowsGi",
    "gojoHairY": 0.4,
    "gojoHairHeight": 90,
    "gojoHairWidth": 100,
    "pro": {
      "headR": 6,
      "neck": 0.5,
      "torso": 10.2,
      "leg": 10.1,
      "chest": 12.1,
      "hip": 10.7,
      "armL": 8,
      "armW": 4.8,
      "legW": 6,
      "hipSpread": 2.46,
      "shoeScale": 0.95,
      "ankleWidth": 1.01
    }
  },
  "toji": {
    "skin": "#fde3d5",
    "cloth": "#35333b",
    "clothDark": "#242429",
    "lower": "#e1d4db",
    "accent": "#7ecbff",
    "sash": "#383a4f",
    "outfit": "gojoShinjuku",
    "hakama": true,
    "darkInnerHakama": true,
    "shoe": "sneaker",
    "shoeColor": "#38353e",
    "soleColor": "#d8cbd2",
    "armStyle": "short",
    "gameScale": 1.18,
    "bodyScale": 1,
    "pro": {
      "hipSpread": 2.46,
      "neck": 0.4,
      "leg": 14.7,
      "armL": 14.4,
      "armW": 7.1,
      "torso": 20.9,
      "headR": 10.3,
      "chest": 20,
      "waist": 18.7,
      "hip": 17,
      "legW": 9.6
    },
    "name": "伏黑甚尔",
    "tag": "新宿素体 / 正脸丑宝与噬魂刀",
    "hair": "#2b2e36",
    "hairDark": "#181a21",
    "gojoHairWidth": 126,
    "gojoHairHeight": 103,
    "inventoryCurse": true,
    "tojiFeatures": true,
    "hairType": "tojiPart",
    "weapon": "soulBlade",
    "atk": "slash",
    "gojoHairX": -1.2,
    "gojoHairY": 0.1,
    "soulBladeSize": 70,
    "soulBladeGripLength": 65,
    "soulBladeEdgeLength": 131,
    "soulBladeOffsetX": 0.6,
    "soulBladeOffsetY": -1.7
  },
  "kashimo": {
    "skin": "#fde3d5",
    "cloth": "#eae7f2",
    "clothDark": "#b5b0c8",
    "lower": "#ebe8f3",
    "accent": "#9fe8dc",
    "sash": "#383a4f",
    "outfit": "kashimoUniform",
    "hakama": true,
    "darkInnerHakama": true,
    "shoe": "boot",
    "shoeColor": "#a7b6c0",
    "soleColor": "#85959f",
    "armStyle": "sleeve",
    "gameScale": 1.18,
    "bodyScale": 1,
    "pro": {
      "hipSpread": 2.46,
      "neck": 0.4,
      "leg": 14.7,
      "armL": 13.8,
      "armW": 6.2,
      "torso": 19.3,
      "headR": 10.3,
      "waist": 17.2,
      "chest": 18.2,
      "legW": 8.2,
      "hip": 15.1
    },
    "name": "鹿紫云一",
    "tag": "新宿五条素体 / 薄荷绿双髻、叠领与绑带宽裤",
    "hair": "#b4eacb",
    "hairDark": "#83bda2",
    "collar": "#ebe8f4",
    "wraps": "#f3f3f1",
    "wrapShade": "#c9cac9",
    "hairType": "kashimoBuns",
    "weapon": "staff",
    "atk": "staff",
    "kashimoStaffLength": 87,
    "kashimoStaffOffsetX": 0.9,
    "kashimoStaffOffsetY": 0.9,
    "kashimoStaffTilt": 14
  },
  "higuruma": {
    "skin": "#fde3d5",
    "cloth": "#2e2e2e",
    "clothDark": "#141414",
    "lower": "#2e2e2e",
    "accent": "#6fbf9a",
    "sash": "#383a4f",
    "outfit": "higurumaSuit",
    "hakama": true,
    "darkInnerHakama": true,
    "shoe": "boot",
    "shoeColor": "#3b3635",
    "soleColor": "#272423",
    "armStyle": "sleeve",
    "gameScale": 1.18,
    "bodyScale": 1,
    "pro": {
      "hipSpread": 2.46,
      "neck": 0.4,
      "leg": 14.7,
      "armL": 13.8,
      "armW": 6.2,
      "torso": 19.3,
      "headR": 10.3
    },
    "name": "日车宽见",
    "tag": "后梳短发 / 炭灰西装 · 墨绿领带",
    "hairType": "higurumaSweep",
    "hair": "#292929",
    "hairDark": "#171717",
    "shirt": "#edeaee",
    "tie": "#2d4034",
    "pin": "#aa8b44",
    "weapon": "hammer",
    "atk": "hammer",
    "higurumaHammerTilt": 102,
    "higurumaHammerSize": 91,
    "higurumaHammerOffsetX": -0.2
  },
  "yuta": {
    "name": "乙骨忧太",
    "hair": "#383838",
    "hairDark": "#1a1a1a",
    "skin": "#ecd1c3",
    "cloth": "#efeff0",
    "clothDark": "#adb0bb",
    "lower": "#242429",
    "accent": "#a8d8ff",
    "outfit": "offsetJacket",
    "collar": "#f8faf9",
    "cuff": "#d4e0e4",
    "shoe": "sneaker",
    "shoeColor": "#f4f3ed",
    "soleColor": "#d0cbc0",
    "pin": "#a38a42",
    "pro": {
      "headR": 10.4,
      "torso": 19.9,
      "neck": 0.4,
      "leg": 21.7,
      "hip": 14.9,
      "chest": 16,
      "waist": 18.7,
      "hipSpread": 2.45,
      "armL": 14.4,
      "armW": 7.1,
      "legW": 9.5
    },
    "hairType": "part37",
    "armStyle": "sleeve",
    "weapon": "katana",
    "atk": "slash",
    "bodyScale": 1,
    "gameScale": 1.18,
    "yutaKatanaGripLength": 77,
    "yutaKatanaBladeLength": 138,
    "yutaKatanaSize": 76,
    "yutaKatanaOffsetY": -0.8,
    "yutaKatanaOffsetX": 0.5,
    "yutaKatanaTilt": 0
  },
  "hakari": {
    "name": "秤 金次",
    "tag": "浅金后梳短发 / 墨绿高领外套 / 棕褐长裤",
    "hair": "#e6c694",
    "hairDark": "#b99a6b",
    "skin": "#f9d5c4",
    "skinDark": "#efc7b6",
    "cloth": "#2c3531",
    "clothDark": "#1b2420",
    "collar": "#2c3632",
    "pin": "#bea140",
    "lower": "#70563d",
    "accent": "#5affc8",
    "outfit": "hakariCoat",
    "hairType": "hakariSweep",
    "armStyle": "sleeve",
    "weapon": "none",
    "atk": "punch",
    "shoe": "boot",
    "shoeColor": "#303033",
    "soleColor": "#98854c",
    "pro": {
      "headR": 11,
      "neck": 1,
      "torso": 17.4,
      "leg": 20.2,
      "chest": 17.3,
      "hip": 15.2,
      "armW": 9.1,
      "armL": 14,
      "legW": 8.8,
      "hipSpread": 2.3
    },
    "gameScale": 1.18,
    "bodyScale": 1
  },
  "naoya": {
    "name": "禅院直哉",
    "tag": "人形 / 橄榄金碎发 / 深蓝和服与浅灰长袴",
    "hair": "#b1a965",
    "hairDark": "#777555",
    "hairType": "naoyaFringe",
    "skin": "#f9d6c3",
    "skinDark": "#edc6b2",
    "cloth": "#3a4350",
    "clothDark": "#29313d",
    "lower": "#bfc2c7",
    "outfit": "naoyaHakama",
    "inner": "#f0f0ed",
    "collar": "#b0b5b6",
    "cuff": "#f0f0ed",
    "accent": "#b4ac64",
    "wideSleeves": true,
    "pleatedHakama": true,
    "armStyle": "sleeve",
    "hakama": true,
    "shoe": "sneaker",
    "flipflop": true,
    "shoeColor": "#454746",
    "soleColor": "#a59d60",
    "strapColor": "#a8a164",
    "weapon": "none",
    "atk": "punch",
    "gameScale": 1.18,
    "pro": {
      "chest": 18,
      "hip": 16,
      "leg": 17,
      "legW": 8.6
    },
    "bodyScale": 1
  },
  "megumi": {
    "name": "伏黑惠",
    "tag": "十种影法术 / 双扣偏襟高专制服 / 深蓝黑刺发",
    "hair": "#262a3a",
    "hairDark": "#1c202e",
    "skin": "#fbd9c5",
    "skinDark": "#f0c8b3",
    "cloth": "#2b2e40",
    "clothDark": "#1e2130",
    "lower": "#2b2e3f",
    "accent": "#c8a24a",
    "pin": "#bc9c47",
    "sash": "#70623d",
    "bandColor": "#8e96a4",
    "cuff": "#222737",
    "hairType": "megumiSpiky",
    "outfit": "megumiUniform",
    "pattern": "none",
    "armStyle": "sleeve",
    "shoe": "boot",
    "shoeColor": "#816632",
    "soleColor": "#41413f",
    "weapon": "none",
    "atk": "slash",
    "gameScale": 1.239,
    "height": 60,
    "pro": {
      "neck": 1.2,
      "torso": 18.4,
      "leg": 17.7,
      "chest": 16.6,
      "hip": 13.7,
      "armL": 15.7,
      "legW": 8.7,
      "headR": 12.5,
      "armW": 7.2,
      "waist": 16.7
    },
    "bodyScale": 1.05
  },
  "todo": {
    "name": "东堂葵",
    "tag": "方臂 / 束发 / 额角伤疤 / 白腰布",
    "hair": "#2b2a30",
    "hairDark": "#232328",
    "hairType": "todoTopknotFlat",
    "skin": "#e8bc96",
    "skinDark": "#d8ac89",
    "cloth": "#e8bc96",
    "clothDark": "#ab8063",
    "lower": "#353949",
    "accent": "#e7e4dc",
    "outfit": "todoReference",
    "sash": "#dedde2",
    "muscle": true,
    "armStyle": "bare",
    "hakama": true,
    "darkInnerHakama": true,
    "shoe": "sneaker",
    "shoeColor": "#242428",
    "soleColor": "#d9d7dc",
    "weapon": "none",
    "atk": "punch",
    "gameScale": 1.298,
    "pro": {
      "headR": 11.4,
      "neck": 1.2,
      "chest": 29,
      "waist": 14.3,
      "hip": 16.4,
      "torso": 20.8,
      "armW": 10.1,
      "armL": 17.3,
      "leg": 19.1,
      "legW": 10.7,
      "hipSpread": 2.1,
      "shoeScale": 0.87
    },
    "bodyScale": 1.1,
    "glasses": false,
    "inventoryCurse": false
  },
  "choso": {
    "name": "胀相",
    "tag": "中分散发 / 平直横纹 / 紫色围领与白灯笼裤",
    "hair": "#29201e",
    "hairDark": "#1f1a19",
    "hairType": "chosoBuns",
    "bodyScale": 1,
    "chosoHairSize": 94,
    "chosoHairX": 0,
    "chosoHairY": 1.2,
    "skin": "#f9d9c8",
    "skinDark": "#efcbb9",
    "chosoMark": true,
    "cloth": "#e9e7e3",
    "clothDark": "#bab7b3",
    "lower": "#e3e1dc",
    "accent": "#513553",
    "outfit": "chosoFlatRobe",
    "armStyle": "sleeve",
    "wideSleeves": true,
    "chosoTrousers": true,
    "wraps": "#b7b2ae",
    "wrapShade": "#908985",
    "shoe": "boot",
    "shoeColor": "#47382e",
    "soleColor": "#252326",
    "weapon": "none",
    "atk": "punch",
    "pro": {
      "headR": 13.4,
      "neck": 0,
      "chest": 19,
      "waist": 15.2,
      "hip": 15.6,
      "torso": 17.9,
      "armW": 6.8,
      "armL": 14.5,
      "leg": 22.5,
      "legW": 8.7,
      "hipSpread": 2.5,
      "shoeScale": 1.11
    },
    "gameScale": 1.18
  },
  "todoMaoniang": {
    "name": "东堂葵 · 猫娘联动",
    "tag": "猫耳 / 金边短褂 / 金铃和装",
    "hair": "#2b2a30",
    "hairDark": "#232328",
    "hairType": "todoTopknotFlat",
    "skin": "#e8bc96",
    "skinDark": "#d8ac89",
    "cloth": "#e8bc96",
    "clothDark": "#ab8063",
    "lower": "#392a40",
    "accent": "#d4aa55",
    "outfit": "todoMaoniang",
    "sash": "#762b48",
    "muscle": true,
    "armStyle": "bare",
    "hakama": true,
    "darkInnerHakama": true,
    "shoe": "sneaker",
    "shoeColor": "#2d2433",
    "soleColor": "#987339",
    "weapon": "none",
    "atk": "punch",
    "gameScale": 1.18,
    "pro": {
      "headR": 11.4,
      "neck": 1.2,
      "chest": 29,
      "waist": 14.3,
      "hip": 16.4,
      "torso": 20.8,
      "armW": 10.1,
      "armL": 17.3,
      "leg": 19.1,
      "legW": 10.7,
      "hipSpread": 2.1,
      "shoeScale": 0.87
    },
    "todoEarSize": 121,
    "todoEarAngle": 2,
    "bodyScale": 1
  },
  "mahito": {
    "name": "真人",
    "tag": "灰蓝长发 / 胸前束发 / 缝线与不对称黑衣",
    "hair": "#a0b3bc",
    "hairDark": "#6b808a",
    "hairType": "mahitoSheetHair",
    "skin": "#f9dbc3",
    "skinDark": "#eacbb5",
    "cloth": "#303037",
    "clothDark": "#232329",
    "lower": "#2e2e35",
    "accent": "#9fb3c8",
    "outfit": "mahitoSheet",
    "patternColor": "#48484f",
    "armStyle": "sleeve",
    "shoe": "sneaker",
    "shoeColor": "#d9dadd",
    "soleColor": "#2a2a31",
    "stitches": true,
    "stitchColor": "#645b56",
    "weapon": "none",
    "atk": "punch",
    "pro": {
      "headR": 15,
      "neck": 1,
      "torso": 20.3,
      "leg": 17.5,
      "chest": 20.8,
      "hip": 21.8,
      "armW": 7.3,
      "armL": 14,
      "legW": 10.4,
      "hipSpread": 2,
      "shoeScale": 1.03
    },
    "gameScale": 1.121,
    "robe": false,
    "bodyScale": 0.95,
    "gojoHairY": 0
  },
  "mahoraga": {
    "name": "魔虚罗",
    "tag": "方肢巨躯 / 羽翼眼部 / 悬浮八柄法轮",
    "hair": null,
    "skin": "#e3dcee",
    "skinDark": "#bdb4d0",
    "cloth": "#ddd6ea",
    "clothDark": "#b0a7c6",
    "lower": "#c3b9d6",
    "accent": "#c8b878",
    "marks": "#463d5e",
    "hairType": null,
    "armStyle": "bare",
    "armTone": -0.09,
    "wheel": true,
    "pro": {
      "headR": 13,
      "neck": 1,
      "torso": 27,
      "leg": 24,
      "chest": 30,
      "hip": 25,
      "armW": 11,
      "armL": 26,
      "legW": 13,
      "hipSpread": 3.2
    },
    "atk": "hammer",
    "height": 78,
    "gameScale": 1.846,
    "bodyScale": 1
  },
  "uraume": {
    "name": "里梅",
    "tag": "白色短发 / 红色侧发 / 黑白和装",
    "hair": "#e8eaea",
    "hairDark": "#b8c1c6",
    "hairType": "uraumeBob",
    "hairPatch": "#94313a",
    "skin": "#f1d9cc",
    "skinDark": "#cca99c",
    "cloth": "#303038",
    "clothDark": "#202127",
    "lower": "#5d3c67",
    "accent": "#b4d7ea",
    "outfit": "uraumeRobe",
    "robe": true,
    "pleatedHakama": true,
    "armStyle": "sleeve",
    "shoe": "sneaker",
    "flipflop": true,
    "shoeColor": "#eae8de",
    "soleColor": "#746342",
    "strapColor": "#60406e",
    "weapon": "none",
    "atk": "punch",
    "gameScale": 1.243,
    "pro": {
      "headR": 10.1,
      "neck": 0.9,
      "chest": 15.4,
      "waist": 13,
      "hip": 15.8,
      "torso": 18.5,
      "leg": 17,
      "armW": 4.8,
      "legW": 7.4,
      "hipSpread": 1.85,
      "shoeScale": 0.84
    },
    "bodyScale": 1.1
  },
  "jogo": {
    "name": "漏瑚",
    "hair": null,
    "skin": "#cdd6de",
    "skinDark": "#a9b4bf",
    "cloth": "#242a33",
    "clothDark": "#161b22",
    "lower": "#20252d",
    "accent": "#ff7a3a",
    "eye": null,
    "marks": "#2a1712",
    "cape": "#c3cb57",
    "capeDark": "#8d9538",
    "spot": "#1b1b18",
    "fur": "#eee7d5",
    "furDark": "#c9bf9f",
    "boot": "#4a2e23",
    "sole": "#7d2c24",
    "volcano": "#5d3a2a",
    "volcanoDark": "#361f16",
    "jogo": true,
    "hairType": null,
    "armStyle": "bare",
    "weapon": "none",
    "atk": "punch",
    "pro": {
      "headR": 10.9,
      "neck": 0.8,
      "torso": 18.4,
      "leg": 15.8,
      "chest": 17.1,
      "hip": 12.6,
      "armW": 6,
      "armL": 14.5,
      "legW": 7.4,
      "hipSpread": 2.3,
      "waist": 19.3,
      "shoeScale": 1.01
    },
    "height": 58,
    "gameScale": 1.239,
    "bodyScale": 1.05
  }
};
    var ks = Object.keys(P);
    for (var i = 0; i < ks.length; i++) {
      var k = ks[i], p = P[k];
      if (!p || !CHARS[k]) continue;
      var mPro = p.pro ? Object.assign({}, CHARS[k].pro || {}, p.pro) : CHARS[k].pro;
      Object.assign(CHARS[k], p);
      if (mPro) CHARS[k].pro = mPro;
    }
    // 只分开显示倍率：怀玉另有场景缩放，新宿按无阴影待机高度 83px 校准。
    CHARS.gojoHy.gameScale=1.374;
    CHARS.gojoYouth=Object.assign({},CHARS.gojoHy,{name:'五条悟 · 苍蓝所栖',pro:Object.assign({},CHARS.gojoHy.pro),gameScale:1.18,noShoulderPatch:true});
    if (!P.todoMaoniang && P.todo) CHARS.todoMaoniang = todoCatBase(CHARS.todo);
    /* 游戏内一阶段 BOSS 受肉宿傩（sukuna）由 sukunaTenShadows 驱动，同时保留游戏气场所需 accent/eye */
    var bossSrc = "sukunaTenShadows";
    var prevSukunaAccent = (CHARS.sukuna && CHARS.sukuna.accent) || '#ff3a3a';
    var prevSukunaEye = (CHARS.sukuna && CHARS.sukuna.eye) || '#ff4a4a';
    if (bossSrc !== 'sukuna' && CHARS[bossSrc]) {
      CHARS.sukuna = Object.assign({ accent: prevSukunaAccent, eye: prevSukunaEye }, CHARS[bossSrc], {
        pro: Object.assign({}, CHARS[bossSrc].pro || {})
      });
    }
    if (CHARS.sukuna && !CHARS.sukuna.accent) CHARS.sukuna.accent = prevSukunaAccent;
    if (CHARS.sukuna && !CHARS.sukuna.eye) CHARS.sukuna.eye = prevSukunaEye;
  })();
  /* === STUDIO_IMPORT_PRESETS_END === */
return {
  drawRearWheel,
  vesselHeight: ((CHARS.sukuna && CHARS.sukuna.outfit==='tenShadowsGi')
    ? (.039*(372*CHARS.sukuna.pro.leg/9.4+276*CHARS.sukuna.pro.torso/10.2+473*CHARS.sukuna.pro.headR/6.4)+(CHARS.sukuna.pro.neck-.5))
    : (.049*(507*(CHARS.sukuna.pro.leg||BASE.leg)/BASE.leg+399*(CHARS.sukuna.pro.torso||BASE.torso)/BASE.torso+439*1.5*(CHARS.sukuna.pro.headR||BASE.headR)/BASE.headR)+(CHARS.sukuna.pro.neck||BASE.neck)-BASE.neck)) / ((CHARS.sukuna && CHARS.sukuna.bodyScale) || 1),
  yutaSwordPose: yutaSwordPose, miwaSwordPose: miwaSwordPose,
  CHARS: CHARS, BASE: BASE, TOTAL: TOTAL,
  R: BASE,
  rigOf: rigOf, heightOf: heightOf,
  draw(c,key,rig,pose) { return GameRender.SkeletonRenderer.draw(c,key,rig,pose,drawFigure); },
  blank: blankPose, blend: blendPose,
  attack: attackPose, idle: idlePose, walk: walkPose,
  // 编辑器会直接传一个角色对象进来；传 key 时仍然走角色专属动作
  walkOf: function(key,ph){
    const ch = (typeof key === 'object') ? key : (CHARS[key] || {});
    T = rigOf(ch);
    if(ch.outfit==='mahitoSheet'){
      const phase=ph*Math.PI*4.25,s=Math.sin(phase),lift=Math.cos(phase);
      return {legA:s*.44,legB:-s*.44,armA:-s*.23,armB:s*.19,gojoLiftA:38*Math.max(0,lift)**2,gojoLiftB:38*Math.max(0,-lift)**2,bob:-1.3*s*s,lean:.025,lunge:0,strike:0};
    }
    if(ch.outfit==='getoKesa'||ch.outfit==='getoHyUniform'||ch.outfit==='hakariCoat'||ch.outfit==='naoyaHakama'||ch.outfit==='megumiUniform'||ch.outfit==='todoReference'||ch.outfit==='todoMaoniang'||ch.outfit==='chosoFlatRobe'){
      const phase=ph*Math.PI*4.25, swing=Math.sin(phase), step=Math.cos(phase);
      return {legA:swing*.48,legB:-swing*.48,armA:-swing*.15,armB:swing*.15,
        gojoLiftA:46*Math.max(0,step)**2,gojoLiftB:46*Math.max(0,-step)**2,
        bob:1.7*swing*swing*T.leg/16,lean:.035,lunge:0,strike:0};
    }
    if(ch.outfit==='vesselUniform2'||ch.outfit==='tenShadowsGi'||ch.outfit==='kashimoUniform'||(ch.outfit==='offsetJacket'&&ch.hairType==='part37')||(!ch.classicModel&&(ch.outfit==='gojoHyUniform'||ch.outfit==='yujiUniform'||ch.outfit==='tojiOutfit'))||((ch.outfit==='gojoShinjuku'||ch.outfit==='gojoSwim')&&ch.hairType==='gojoShinjuku')||(ch.outfit==='gojoShinjuku'&&ch.tojiFeatures)){
      const phase=ph*Math.PI*4.25;
      const stride=Math.sin(phase), stance=Math.cos(phase);
      const swingA=Math.max(0,stance), swingB=Math.max(0,-stance);
      const legA=stride*(.52+.055*swingA);
      const legB=-stride*(.52+.055*swingB);
      const support=stance>=0 ? legB : legA;
      const arm=Math.sin(phase-.24)*.34;
      return {legA,legB,gojoLiftA:swingA*swingA*56,gojoLiftB:swingB*swingB*56,
        armA:-arm,armB:arm,bob:24.85*(1-Math.cos(support)),
        lean:.018,lunge:0,strike:0};
    }
    const wk = (typeof key === 'string' && WALK_OF[rigKey(key)]) ? WALK_OF[rigKey(key)] : walkPose;
    const pose=wk(ph,T);
    if(ch.outfit==='uraumeRobe'&&!ch.classicModel) pose.uraumeWalk=true;
    return pose;
  },
  atkOf: function(key,ap){
    const ch = (typeof key === 'object') ? key : (CHARS[key] || {});
    T = rigOf(ch);
    if(key==='mahoraga'&&mahoReferenceReady()) return atkMahoraga(ap);
    // 普攻保留各自的挥臂、持械和位移，不把起手/收招的角度施加到躯干。
    const upright = pose => { pose.lean=0; return pose; };
    if(ch.outfit==='kashimoUniform'){
      // 整套复用新宿五条攻击轨迹（双臂与平移），仅去掉躯干倾斜。
      const swing=upright(attackPose(CHARS.gojo.atk,ap));
      swing.kashimoStaffAngle=ap<.34?lerp(0,-.24,smooth(ap/.34)):
        ap<.55?lerp(-.24,.96,smooth((ap-.34)/.21)):.96*(1-smooth((ap-.55)/.45));
      return swing;
    }
    if(ch.outfit==='higurumaSuit'||ch.outfit==='getoKesa'||ch.outfit==='getoHyUniform'||ch.outfit==='hakariCoat'||ch.outfit==='naoyaHakama'||ch.outfit==='megumiUniform'||ch.outfit==='chosoFlatRobe'){
      return upright(attackPose(CHARS.gojo.atk,ap));
    }
    if(ch.tojiFeatures && ch.outfit==='gojoShinjuku' && ch.weapon==='soulBlade') return upright(tojiOverheadPose(ap));
    if(ch.outfit==='vesselUniform2'||ch.outfit==='tenShadowsGi') return upright(atkSukuna(ap));
    if (ch.miwaFringe && ch.waistScabbard) return upright(miwaSwordPose(ap));
    if (ch.outfit === 'offsetJacket' && ch.hairType === 'part37') return upright(tojiOverheadPose(ap));
    if((ch.outfit==='gojoShinjuku' || ch.outfit==='gojoSwim') && ch.hairType==='gojoShinjuku'){
      return upright(attackPose(ch.atk, ap));
    }
    const fn = (typeof key === 'string' && ATK_OF[rigKey(key)]) ? ATK_OF[rigKey(key)] : null;
    return upright(fn ? fn(ap) : attackPose(ch.atk, ap));
  },
  idleOf: function(key,t){
    const ch = (typeof key === 'object') ? key : (CHARS[key] || {});
    T = rigOf(ch);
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
