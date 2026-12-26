// Generated from the workshop by sync-gojo-cat.cjs
const GojoCatModel = {
install(CHARS,drawYuji68Shape,shade,mix){
let T;
CHARS.gojoCat={name:'五条悟子',tag:'银白猫耳 / 圆墨镜 / 雾紫阔腿裤',outfit:'gojoCat',
  skin:'#ffebdf',skinDark:'#e4bbaa',hair:'#eee8fa',hairDark:'#b7a7cf',bandColor:'#443855',
  cloth:'#4d4160',clothDark:'#282135',lower:'#463954',lowerLight:'#5c4b70',collar:'#362e46',cuff:'#554568',sash:'#dcd7e2',shoeColor:'#41394e',soleColor:'#282332',
  pro:{...CHARS.yuki.pro},atk:CHARS.yuki.atk,weapon:'none',armStyle:'sleeve',shoe:'none',gameScale:CHARS.yuki.gameScale*1.05};
function drawGojoCat(c,ch,p,hipY,headY){
  // 把衣装路径映射至 drawYukiReference 的 318×333 躯干与 500 高下身。
  function upper(){c.translate(0,hipY);c.rotate(p.lean||0);c.scale(T.chest/318,T.torso/333)}
  function shirt(){upper();c.scale(1.63,333/233);c.translate(0,-698)}
  const f=(col,path)=>drawYuji68Shape(c,col,path),hair=ch.hair,shadow=ch.hairDark,mid=mix(hair,shadow,.46),ink=ch.clothDark;
  function pair(fn){for(const side of [-1,1]){c.save();c.scale(side,1);fn(side);c.restore()}}
  function head(){c.translate(0,hipY);c.rotate(p.lean||0);c.translate(0,headY);c.scale(T.headR/230,T.headR/230);c.translate(0,-266);c.scale(1.32,497/357);c.translate(0,-106)}
  c.save();
  c.save();head();c.scale(.83,1);
  f(shade(shadow,-.2),'M-174 276Q-163 114 0 116Q171 115 174 276L253 697Q0 842-253 697Z');
  pair(side=>{
    const phase=p.catHair||0,amp=p.catRearArm?1.6:1;
    const flow=(p.catFlow||0)*side;
    c.translate(149,310);c.rotate(flow+amp*.023*Math.sin(phase+side*.52));c.translate(-149,-310);
    f(shadow,'M144 257C159 474 342 411 285 542Q230 494 205 442C318 606 232 773 293 787Q270 830 199 811L136 726Q66 497 144 257Z');
    f(mid,'M148 306C169 444 328 423 284 538C295 438 134 477 148 306Z M146 355C153 546 462 547 307 685Q373 584 231 570C323 687 234 794 297 787Q221 840 223 708Q157 625 184 542Q130 494 146 355Z');
    f(hair,'M151 330C183 451 311 431 289 518C282 450 202 478 151 330Z M149 360C164 532 459 546 307 685Q382 568 199 523Q227 548 229 612Q168 543 149 429Q144 498 84 524Q117 500 133 367Z');
    c.translate(229,585);c.rotate(flow*.55+amp*.043*Math.sin(phase-.85+side*.52));c.translate(-229,-585);
    f(mid,'M216 547Q286 684 349 702Q312 795 227 748Q213 816 159 827Q193 781 187 665Q210 707 216 730Q252 647 216 547Z');
    f(hair,'M239 575Q308 667 250 706Q300 752 349 702Q320 797 218 708Q267 650 239 575Z');
  });c.restore();
  // 袖口与衣摆随手臂一起移动，不在腰后补整片外套。
  function leg(s){
    c.save();c.translate(s*T.hipSpread,hipY+90*T.leg/500);
    c.rotate(-((s===1?p.legA:p.legB)||0)*.82);
    c.translate(s*(T.hip*83/336-T.hipSpread),-90*T.leg/500);
    c.scale(s*T.hip/336*1.29,T.leg/392);
    f(ch.soleColor,'M-36 299H36V338L51 350V392H-51V350L-36 338Z');
    f(ch.shoeColor,'M-50 351H50V392H33V377H11V392H-11V377H-33V392H-50Z M-16 325H16V340H-16Z');
    f(ch.lower,'M-65 62Q-62 28-22 28Q34 29 37 84L60 263L70 293L53 327Q0 307-51 327L-64 308L-58 175Z');
    f(ch.lowerLight,'M-49 63Q-29 47 10 59L43 238L70 293L25 285L-48 308L-5 260L-3 204L-15 242L-42 267L-34 111Z M-27 318L20 302L56 314L53 327Q0 307-27 318Z');c.restore();
  }
  if(p.catRearArm)arm(-1);
  c.save();c.translate(0,hipY);c.scale(T.hip/336,T.leg/500);
  f(ch.lower,'M-103 -8H103Q135 51 130 100Q55 108 0 130Q-55 108-130 100Q-135 51-103-8Z');c.restore();
  leg(-1);leg(1);
  // 裤腰固定在胯上，左右压褶向裤腿过渡，不跟着上身倾斜。
  c.save();c.translate(0,hipY);c.scale(T.hip/336,T.leg/500);
  pair(()=>{
    f(ch.lower,'M-1 -6H103Q131 43 131 91L108 75L48 103L0 127Z');
    f(ch.lowerLight,'M22 10H83Q101 41 102 87L74 133L59 91L29 83Z');
    f('#392f49','M83 9H104L94 39L71 62L86 30Z M0 106L62 81L23 118L0 131Z');
  });
  f('#514362','M-12 9H14V95L-12 103Z');c.restore();
  c.save();shirt();
  function arm(s){
    c.save();upper();c.translate(s*158,-273);c.rotate(-(s===1?p.armA||0:p.armB||0));c.scale(s*1.17,347/318);
    f(ink,'M-41 92L14 69L50 81L18 144Z');
    f(ch.skin,'M-45 -17L6 -9Q33 -7 32 27L28 137L-28 138L-36 44Z');
    f(ch.collar,'M-41 119L50 81V121L70 155L56 177L91 263L65 309L76 368L-50 315L-34 192Z');
    f(ch.cuff,'M-41 119L50 81V121L70 155Q19 155-39 184L50 81Z M-17 187L16 172L87 239L79 278L10 198L51 355L-45 311Z');
    f(ink,'M-39 184L-41 119L23 92Z M-50 315L-45 311L51 355L76 368L-7 409Z');c.restore();
  }
  pair(()=>f(ch.skin,'M32 483L88 497Q117 503 111 537L68 572L32 548Z'));
  f(ch.skinDark,'M-35 404H35V517H-35Z');
  c.save();c.translate(0,690);c.scale(T.waist/CHARS.yuki.pro.waist,1);c.translate(0,-690);
  f(ink,'M-38 458H38V485L63 494L74 565Q76 589 64 610Q57 635 67 688H-67Q-57 635-64 610Q-76 589-74 565L-63 494L-38 485Z');
  f(ch.collar,'M-38 458H38V485H-38Z M-38 485L0 505L38 485L63 494L74 573L49 611L-14 603L4 589L-49 595L-74 573L-63 494Z M-42 651L9 634L54 648L60 676H14L10 654Z');
  f(ch.cloth,'M-74 573L-42 532H42L74 559V573L-49 595L-74 582Z');
  f('#443853','M-64 610Q-12 622 64 610Q58 643 66 681H-66Q-58 643-64 610Z');
  f(ch.collar,'M-63 613L19 628L-35 633L-61 650Z M62 645L17 657L63 655L66 678H33Z');
  f('#1e192a','M-67 675Q0 681 67 675L69 707Q0 716-69 707Z');
  pair(()=>f(ch.lowerLight,'M36 678L46 677L49 710H39Z'));
  f(ch.sash,'M-17 679H17V709H-17Z');f(ink,'M-12 684H12V704H-12Z');c.restore();
  c.restore();c.save();head();
  // 由基原版脸型，保持纯色。
  if(!ch.measureWithoutEars)pair(()=>{
    f(shadow,'M18 127L146 67Q158 61 161 77Q173 141 151 222L63 181Z');
    f(hair,'M31 128L150 72L143 184L110 170Z');
    f('#e5bad7','M150 72Q162 133 147 197L84 155Z');f('#bf8cb4','M150 72L115 145L74 159Z');
    f(hair,'M99 181L121 130L118 151L145 145L132 157L148 165L124 196Z');
  });
  c.save();c.translate(0,106);c.scale(1/1.32,345/497);c.translate(-495,-177);
  f(ch.skin,'M495 307C569 276 618 315 638 371C658 429 650 545 628 609C595 648 550 671 495 674C444 672 402 652 365 614C347 582 337 515 338 458C337 372 361 291 412 299C444 301 471 335 495 356Z');c.restore();
  // 刘海底层向下错开，保留脸颊与下颌的纯色。
  f('#eed8d6','M-97 269L-60 235L-10 239L90 251L98 315L57 277L72 314L30 281Q31 306 42 332Q8 323-12 305L-8 328Q-50 302-63 254Q-82 289-77 321L-97 296Z');
  f(shadow,'M-179 250Q-139 106 0 106Q150 106 179 270L107 310L55 260L68 301L25 266Q24 297 37 319Q1 307-19 289L-14 315Q-58 279-62 239Q-91 279-81 311L-111 279Z');
  f(mid,'M-49 211L14 223L25 266Q24 290 37 319Q8 304-24 273L-14 315Q-41 288-49 211Z');
  f(hair,'M-171 239Q-125 105 0 106Q124 107 166 225L98 287L55 246L68 301Q33 276 24 241Q2 229-9 208L4 273Q-23 254-35 246Q-32 284-14 315Q-57 280-63 233L-100 270Z');
  pair(()=>{
    f(shadow,'M99 151Q165 180 184 253L223 292L191 295Q201 333 226 342L192 355Q200 390 250 402Q205 420 171 392Q155 460 82 485L114 417L96 430Q133 375 112 296Z');
    f(hair,'M88 158Q137 142 174 237Q186 270 223 292Q183 302 148 260Q176 333 226 342Q194 363 172 342Q188 387 238 404Q183 414 157 365Q147 443 82 485Q131 420 139 355L96 430Q143 359 89 215Z');
    f(mid,'M113 226Q137 256 134 332L104 412L129 388Q106 455 82 485Q149 439 157 365Q133 399 135 393Q160 341 150 266Q190 315 223 292Q170 284 138 220L142 257Z');
    f('#ffffff','M147 210Q176 261 207 281Q167 266 147 210Z M151 302Q176 340 201 341Q181 356 151 302Z');
  });
  f(ink,'M-111 191L-122 219L-86 189H-29Q0 165 29 189H86L122 219L111 191L86 174H30Q0 155-30 174H-86Z');
  for(const x of [-55,55]){c.save();c.translate(x,180);f(shadow,'M-42 8A42 40 0 1 0 42 8A42 40 0 1 0-42 8');f('#332940','M-43 0A43 41 0 1 0 43 0A43 41 0 1 0-43 0');f('#67557e','M-33 10L6 -31Q21 -28 30 -16L-19 25Z');f('#9a87b9','M-19 -5L6 -31Q21 -28 30 -16L12 -5Z');c.restore()}
  c.restore();
  if(!p.catRearArm)arm(-1);
  arm(1);c.restore();
}
return (body,...args)=>{T=body;drawGojoCat(...args)};
},
walkOf(RIG,ph){return {...RIG.walkOf('yuki',ph),catRearArm:true,catHair:ph*2*Math.PI,catFlow:.032*Math.sin(ph*2*Math.PI-.45)};},
atkOf(RIG,ap){return {...RIG.atkOf('yuki',ap),catRearArm:true,catHair:ap*2*Math.PI,catFlow:.068*Math.sin(ap*Math.PI)*Math.sin((ap-.22)*Math.PI*2)};},
idleOf(RIG,t){return {...RIG.idleOf('yuki',t),catHair:t*2.15};}
};
