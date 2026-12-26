// ---------- 绘制 · 嵌合暗翳庭（方案 A · 影潮沼泽） ----------
// 影子像潮水一样层层漫上地面：几乎没有颜色，越靠下越厚、越黑。
// 被拖慢的对手脚下会糊一层黑色粘稠物 —— 见 drawMgSlowedGoo（画在人物之上）。
function drawMgDomain(d) {
  const fin = Math.min(1, d.t / 22);
  const fout = Math.min(1, Math.max(0, (d.dur - d.t) / 48));
  const a = fin * fout;
  if (a <= 0.01) return;
  ctx.save();
  // 底：上暗下亮 —— 地面这一段要留出光，人才站得住
  const g0 = ctx.createLinearGradient(0, 0, 0, H);
  g0.addColorStop(0, 'rgba(4,5,11,' + (0.92 * a) + ')');
  g0.addColorStop(0.55, 'rgba(15,19,32,' + (0.90 * a) + ')');
  g0.addColorStop(1, 'rgba(24,30,50,' + (0.92 * a) + ')');
  ctx.fillStyle = g0; ctx.fillRect(0, 0, W, H);
  // 影潮：5 层影子从远到近一层层压上来，越靠下振幅越大、越黑
  const shades = [
    { y: 300, amp: 10, k: 0.0100, c: 0.14 },
    { y: 340, amp: 14, k: 0.0090, c: 0.17 },
    { y: 384, amp: 18, k: 0.0080, c: 0.20 },
    { y: 424, amp: 22, k: 0.0070, c: 0.23 },
    { y: 456, amp: 26, k: 0.0060, c: 0.26 },
  ];
  for (let i = 0; i < shades.length; i++) {
    const s = shades[i];
    const ph = d.t * 0.012 + i * 1.31;
    const pts = [];
    for (let x = -40; x <= W + 40; x += 24) {
      pts.push([x, s.y + Math.sin(x * s.k + ph) * s.amp + Math.sin(x * s.k * 2.3 - ph * 0.7) * s.amp * 0.45]);
    }
    // 面：从这条起伏线一直填到底
    ctx.beginPath();
    for (let j = 0; j < pts.length; j++) {
      if (j === 0) ctx.moveTo(pts[j][0], pts[j][1]); else ctx.lineTo(pts[j][0], pts[j][1]);
    }
    ctx.lineTo(W + 40, H); ctx.lineTo(-40, H); ctx.closePath();
    ctx.fillStyle = 'rgba(0,0,0,' + (s.c * a) + ')';
    ctx.fill();
    // 前缘一道极淡的冷灰，交代出影子的厚度（细线，不做水波那种高光）
    ctx.beginPath();
    for (let j = 0; j < pts.length; j++) {
      if (j === 0) ctx.moveTo(pts[j][0], pts[j][1]); else ctx.lineTo(pts[j][0], pts[j][1]);
    }
    ctx.strokeStyle = 'rgba(146,152,178,' + (0.10 * a) + ')';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  // 地面受光：最后再铺一层，让 GROUND 这一条亮起来 —— 影子再厚也不能把人的腿吃掉
  const fl = ctx.createLinearGradient(0, GROUND - 160, 0, H);
  fl.addColorStop(0, 'rgba(124,130,152,0)');
  fl.addColorStop(0.5, 'rgba(124,130,152,' + (0.30 * a) + ')');
  fl.addColorStop(1, 'rgba(140,146,170,' + (0.46 * a) + ')');
  ctx.fillStyle = fl; ctx.fillRect(0, GROUND - 160, W, H - (GROUND - 160));
  // 域界金环
  ctx.strokeStyle = 'rgba(200,162,74,' + (0.30 * a) + ')'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(W / 2, GROUND + 10, W * 0.60, 50, 0, 0, Math.PI * 2); ctx.stroke();
  // 四周压暗
  const vg = ctx.createRadialGradient(W / 2, H * 0.44, H * 0.28, W / 2, H * 0.44, W * 0.76);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,' + (0.42 * a) + ')');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// 领域当前的显示强度（与 drawMgDomain 的淡入/淡出同一套算法）
function mgDomainAlpha() {
  let best = 0;
  for (const d of domains) {
    if (d.type !== 'megumi') continue;
    const a = Math.min(1, d.t / 22) * Math.min(1, Math.max(0, (d.dur - d.t) / 48));
    if (a > best) best = a;
  }
  return best;
}

// 嵌合暗翳庭 · 减速的可视化：被拖慢的人（宿傩 / 魔虚罗）脚底糊一层黑色粘稠物
function drawMgSlowedGoo() {
  if (state !== 'play') return;
  const a = mgDomainAlpha();
  if (a <= 0.01) return;
  const list = brawl() ? [A, B] : [gojo, sukuna, mahoraga];
  const seen = [];
  for (const f of list) {
    if (!f || (f.mgSlowT || 0) <= 0 || f.hp <= 0) continue;
    if (seen.indexOf(f) >= 0) continue;
    seen.push(f);
    drawOneFootGoo(f, a);
  }
}
function drawOneFootGoo(f, a) {
  // 潜影（沉在影子里）/ 降临茧 / 破屏飞出：本体不画，粘稠物也不画
  if (f.mgShadow > 0 || f.mahoCocoon > 0 || f.mahoWarp > 0) return;
  const x = f.x;
  const air = clamp((GROUND - f.y) / 90, 0, 1);           // 起跳越高，粘稠物越薄
  const pulse = 0.5 + 0.5 * Math.sin(frame * 0.09 + x * 0.03);
  const rx = (38 + 4 * pulse) * (1 - air * 0.45);
  const ry = (11 + 1.8 * pulse) * (1 - air * 0.45);
  ctx.save();
  ctx.globalAlpha = a;
  // ① 贴地的一滩：中间厚、边缘薄（径向渐变做出“稠”的厚度，始终留在地上）
  const gr = ctx.createRadialGradient(x, GROUND + 2, 3, x, GROUND + 2, rx * 1.2);
  gr.addColorStop(0, 'rgba(0,0,0,.95)');
  gr.addColorStop(0.62, 'rgba(1,2,7,.86)');
  gr.addColorStop(1, 'rgba(3,6,14,0)');
  ctx.fillStyle = gr;
  ctx.beginPath(); ctx.ellipse(x, GROUND + 2, rx * 1.2, ry * 1.25, 0, 0, Math.PI * 2); ctx.fill();
  // ② 向外淌的 4 条「舌」—— 避免变成一颗规整的圆盘
  for (let i = 0; i < 4; i++) {
    const ang = i * 1.57 + Math.sin(frame * 0.03 + i * 1.7) * 0.3;
    ctx.fillStyle = 'rgba(0,0,0,.92)';
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(ang) * rx * 0.76, GROUND + 2 + Math.sin(ang) * ry * 0.5,
      rx * 0.44 * (1 - air * 0.4), ry * 0.66, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // ③ 不规则的主体边（轮廓缓慢起伏，读作“在流动”）
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const ang = i / 24 * Math.PI * 2;
    const wob = 1 + 0.16 * Math.sin(ang * 3 + frame * 0.07 + x * 0.01) + 0.10 * Math.sin(ang * 7 - frame * 0.05);
    const px = x + Math.cos(ang) * rx * wob;
    const py = GROUND + 3 + Math.sin(ang) * ry * wob;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(1,2,6,.90)'; ctx.fill();
  // ④ 脚还沾着地时：脚踝糊住一圈 + 几道下坠的拉丝（糖浆感）
  if (air < 0.35) {
    ctx.fillStyle = 'rgba(2,4,10,.94)';
    ctx.beginPath(); ctx.ellipse(x, f.y - 12, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 3; i++) {
      const ox = x + (i - 1) * 10;
      const top = f.y - 18 - i * 3;
      const mx = ox + Math.sin(frame * 0.07 + i * 2) * 2;
      ctx.beginPath();
      ctx.moveTo(ox - 3.5, top);
      ctx.quadraticCurveTo(mx - 2.8, GROUND + 2, ox, GROUND + 5);
      ctx.quadraticCurveTo(mx + 2.8, GROUND + 2, ox + 3.5, top);
      ctx.closePath();
      ctx.fillStyle = 'rgba(2,4,10,.95)'; ctx.fill();
    }
  }
  // ⑤ 湿面反光：贴边一点冷光 + 脚踝高光，避免整块死黑
  ctx.strokeStyle = 'rgba(150,180,235,.16)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.ellipse(x, GROUND + 1, rx * 0.88, ry * 0.82, 0, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  if (air < 0.35) {
    ctx.beginPath(); ctx.ellipse(x, f.y - 12, 13, 5.5, 0, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
  }
  // ⑥ 边上偶尔冒上来的小黏块
  for (let i = 0; i < 2; i++) {
    const bx = x + (i ? 1 : -1) * rx * 0.55 + Math.sin(frame * 0.05 + i * 3) * 3;
    const by = GROUND + 2 + Math.sin(frame * 0.11 + i * 2) * 3;
    ctx.fillStyle = 'rgba(0,0,0,.8)';
    ctx.beginPath(); ctx.arc(bx, by, 3 + i, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---------- 绘制 · 式神 / 茧 / 被打飞的伏黑惠 ----------
function drawMgUnits() {
  const list = brawl() ? [A, B] : [gojo];
  for (const f of list) {
    if (!f) continue;
    if (f.mahoCocoon > 0) drawMgCocoon(f);
    if (f.mahoWarp > 0) drawMgWarp(f);
  }
  for (const u of mgUnits) {
    if (u.kind === 'dog') drawMgDog(u);
    else if (u.kind === 'nue') { if (!u.ridden) drawMgNue(u); }   // 被抓住的那只画在人物下层（见 drawMgRiddenNue）
    else if (u.kind === 'eleph') drawMgEleph(u);
  }
}
// 抓鵺飞行时，鵺要画在伏黑惠的下面（人被鸟挡在后面会看不出是谁抓着谁）
function drawMgRiddenNue() {
  for (const u of mgUnits) if (u.kind === 'nue' && u.ridden) drawMgNue(u);
}
// 潜影：地上一薄层影子 —— 人不画在本体层，只留贴地的一片影子与剩余时间
function drawMgShadowPool(f) {
  const x = f.x, y = GROUND;
  const k = clamp(f.mgShadow / MG.shadowDur, 0, 1);
  const pulse = 0.5 + 0.5 * Math.sin(frame * 0.12);
  const rx = 50 + 5 * pulse, ry = 5.5 + 1.2 * pulse;      // 薄薄一层，贴着地面
  ctx.save();
  // ① 影层：一滩极扁的黑，向外淡掉，不吃人物轮廓
  const gr = ctx.createRadialGradient(x, y, 2, x, y, rx * 1.35);
  gr.addColorStop(0, 'rgba(3,4,10,.95)');
  gr.addColorStop(.6, 'rgba(7,9,20,.72)');
  gr.addColorStop(1, 'rgba(10,13,26,0)');
  ctx.fillStyle = gr;
  ctx.beginPath(); ctx.ellipse(x, y, rx * 1.35, ry * 2.1, 0, 0, Math.PI * 2); ctx.fill();
  // ② 压成薄片的伏黑惠：贴地的暗色人形，只剩一层影子（快结束时稍稍鼓起来，提示该出影了）
  const lift = (1 - k) * 3;
  ctx.fillStyle = 'rgba(4,5,13,.96)';
  ctx.beginPath();
  ctx.ellipse(x, y - 1 - lift, 27, ry * 0.9 + lift * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // ③ 移动时在身后拖一道淡淡的影尾
  if (Math.abs(f.vx) > 0.6) {
    const dir = Math.sign(f.vx);
    for (let i = 1; i <= 3; i++) {
      ctx.globalAlpha = 0.2 / i;
      ctx.beginPath();
      ctx.ellipse(x - dir * i * 16, y - 1, 20 - i * 3, ry * (0.85 - i * 0.12), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // ④ 影中剩余时间（只留这一行）
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fc0e8';
  ctx.font = 'bold 12px "Microsoft YaHei"';
  ctx.fillText((f.mgShadow / 60).toFixed(1) + 's', x, y - 44);
  ctx.restore();
}
function drawMgCocoon(f) {
  const p = 1 - Math.max(0, f.mahoCocoon) / 144;
  const cx = f.x, cy = f.y - f.h * 0.5;
  const rx = 34 + p * 12, ry = 50 + p * 20;
  ctx.save();
  ctx.translate(cx, cy);
  // 影子外壳
  ctx.fillStyle = 'rgba(6,7,14,.93)';
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, Math.sin(frame * 0.02) * 0.08, 0, Math.PI * 2); ctx.fill();
  // 缠在茧上的影带
  ctx.strokeStyle = 'rgba(95,134,201,' + (0.45 + 0.3 * Math.sin(frame * 0.1)) + ')';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    const a0 = frame * 0.035 + i * 2.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * (0.72 + i * 0.10), ry * (0.68 + i * 0.09), a0 * 0.25, a0, a0 + Math.PI * 1.15);
    ctx.stroke();
  }
  // 金色符文环
  ctx.strokeStyle = 'rgba(200,162,74,.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, ry * 0.92, 0, Math.PI * 2); ctx.stroke();
  // 倒计时
  ctx.fillStyle = '#c9c2d8'; ctx.font = 'bold 12px "Microsoft YaHei"'; ctx.textAlign = 'center';
  ctx.fillText('魔虚罗 · ' + (f.mahoCocoon / 60).toFixed(1) + 's', 0, -ry - 14);
  ctx.restore();
}
function drawMgWarp(f) {
  const p = 1 - Math.max(0, f.mahoWarp) / 40;
  const dir = f.mahoWarpDir || 1;
  const x = f.mahoWarpX + dir * p * 520;
  const y = f.y - f.h * 0.5 - Math.sin(p * Math.PI) * 70;
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - p * 0.35);
  // 速度线
  ctx.strokeStyle = 'rgba(200,210,235,.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const oy = (i - 2.5) * 11;
    ctx.beginPath();
    ctx.moveTo(x - dir * 34, y + oy);
    ctx.lineTo(x - dir * (100 + i * 22), y + oy);
    ctx.stroke();
  }
  // 被打飞的剪影
  ctx.translate(x, y);
  ctx.rotate(dir * p * 1.1);
  ctx.fillStyle = '#0c0f18';
  ctx.beginPath(); ctx.ellipse(0, 0, 16, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -34, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5f86c9';
  ctx.beginPath(); ctx.arc(-4, -36, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawMgSinking() {
  const c = mahoCine;
  if (!c) { drawPlayer(); return; }
  const k = clamp((c.t - 108) / 56, 0, 1);      // 108 → 164 帧：沉下去
  if (k >= 1) return;                            // 完全没入地面：不再画人
  const sk = k * k * (3 - 2 * k);                // smoothstep
  ctx.save();
  ctx.beginPath(); ctx.rect(-400, -700, W + 800, GROUND + 700); ctx.clip();  // 地面以下被吞掉
  ctx.translate(0, 74 * sk);
  drawPlayer();
  ctx.restore();
}
// 召唤被截断：沿用对局双方的模型，定格世界，只推进过场帧。
function drawSummonIntercept(c){
  const t=c.t,d=c.dir,key=c.phase===1?'sukuna':'sukunaTrue',classic=settings.bossModel==='classic';
  const u=(a,n)=>clamp((t-a)/n,0,1),ease=(a,n)=>1-Math.pow(1-u(a,n),3);
  const smooth=(a,n)=>{const v=u(a,n);return v*v*(3-2*v)};
  const {blink,catchAt,slash}=SUMMON_STOP,hit=t-catchAt;
  const grab=smooth(catchAt,14),lift=smooth(76,32)+.09*Math.sin(Math.PI*u(95,23));
  const sway=hit<0?0:Math.sin(hit*.155)*Math.exp(-hit/54),breath=Math.sin(t*.08);
  const cut=u(slash+4,43),zoom=1+.32*smooth(0,54)+1.42*smooth(46,45)+.35*smooth(91,115)-.28*ease(slash,30);
  const gx=c.x+(clamp(c.x,166,W-166)-c.x)*smooth(0,56),center=gx+d*17;
  const impact=hit<0?0:Math.sin(hit*1.4)*5*Math.pow(1-u(catchAt,12),2);
  const focus=clamp(480+(center-480)*smooth(0,65),480/zoom,W-480/zoom);
  ctx.save();ctx.translate(480+impact,GROUND-22*smooth(45,48));ctx.scale(zoom,zoom);ctx.translate(-focus,-GROUND);
  ctx.fillStyle='#110d19';ctx.fillRect(-W,-H,3*W,3*H);drawBackground();
  ctx.fillStyle='rgba(8,4,16,'+(.32+.35*grab)+')';ctx.fillRect(-W,-H,3*W,3*H);
  ctx.translate(gx,GROUND);ctx.scale(d,1);
  if(grab<1){ctx.fillStyle='#080712';ctx.beginPath();ctx.ellipse(0,0,(8+smooth(0,55)*53)*(1-grab),6,0,0,Math.PI*2);ctx.fill();}
  const m=Object.assign(RIG.blank(),{
    summonFacing:d,
    armA:1.82*smooth(3,28)-1.56*smooth(68,24)+.18*sway+.18*lift*breath,
    armB:2.07*smooth(8,31)-2.33*smooth(72,29)-.23*sway,
    lean:.10*smooth(0,38)-.23*grab-.1*sway,legA:.23*lift+.32*sway+.06*lift*breath,legB:-.16*lift-.23*sway});
  const ms=RIG.CHARS.megumi.gameScale||RIG_SCALE;
  ctx.save();ctx.translate(-1.8*sway,-8*lift-.5*lift*breath);
  for(const half of [-1,1]){
    ctx.save();ctx.translate(half*ease(slash+4,43)*32,half*cut*14+cut*cut*44-39);ctx.rotate(half*cut*.22);ctx.translate(0,39);
    ctx.beginPath();ctx.moveTo(-80,-29);ctx.lineTo(80,-49);ctx.lineTo(80,half*200);ctx.lineTo(-80,half*200);ctx.clip();
    ctx.scale(ms,ms);RIG.draw(ctx,'megumi',null,m);ctx.restore();
  }
  ctx.restore();
  const size=key==='sukuna'&&!classic?92/TODO_EDITOR_RIG.vesselHeight:RIG.CHARS[key].gameScale||RIG_SCALE;
  const bx=key==='sukuna'?34:42;
  function boss(x,alpha){
    ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,0);ctx.scale(-size,size);
    const reach=c.phase===1?1.64:1.26;
    const wind=smooth(180,25),strike=ease(slash-4,9),recover=smooth(slash+6,33);
    const step=smooth(44,12)-smooth(65,23);
    const p=Object.assign(RIG.blank(),{
      armA:(reach-.32)*smooth(52,14)+.32*lift+.02*breath-(reach-.15)*smooth(slash+3,25),
      armB:-.23-.42*step-.53*wind+2.55*strike-1.72*recover,
      armC:.13+.1*breath-.23*wind+.3*strike,armD:-.21-.21*step+.16*wind,
      lean:.18*step+.09*grab+.014*breath-.09*wind+.2*strike-.15*recover,
      legA:.13+.19*step+.08*wind,legB:-.16-.24*step-.08*strike});
    RIG.draw(ctx,classic?CLASSIC_BOSS_MODELS[key]:key,null,p);ctx.restore();
  }
  const from=Math.max(bx+22,(c.sx-gx)*d);
  if(t<blink)boss(from,1);
  else{
    const dist=Math.min(142,from-bx);
    if(t<76)for(let j=1;j<=3;j++)boss(bx+dist*(1-ease(blink+j*2,12)),(1-u(blink,20))*.45/j);
    boss(bx+dist*(1-ease(blink,11))-2*sway,1);
  }
  ctx.restore();ctx.save();
  if(t<slash){
    if(settings.hideSubtitles){ctx.restore();return;}
    ctx.textAlign='center';ctx.font='bold 30px "Microsoft YaHei"';ctx.strokeStyle='#09050c';ctx.lineWidth=5;
    const text=t<76?'「布瑠部，由良由良——」':'「小鬼，你又想用这招？」';
    ctx.globalAlpha=t<76?smooth(0,10)*(1-smooth(60,10)):smooth(86,14)*(1-smooth(193,13));ctx.fillStyle=t<76?'#d4d4ec':'#fff0d9';
    ctx.strokeText(text,480,82);ctx.fillText(text,480,82);
  }else{
    ctx.fillStyle=t<slash+5?'#fff':'#070408';ctx.globalAlpha=t<slash+5?.93*(1-u(slash,5)):smooth(slash+23,32);ctx.fillRect(0,0,W,H);
    ctx.globalAlpha=1-smooth(slash+7,25);ctx.translate(480-d*17*zoom,GROUND-22-47*zoom);ctx.rotate(-.124*d);
    ctx.fillStyle='#ed2044';ctx.fillRect(-W,-5,W*2,10);ctx.fillStyle='#fff';ctx.fillRect(-W,-1.6,W*2,3.2);
  }
  ctx.restore();
}
let mahoSnap = null, mahoSnapCtx = null;
function drawMahoCineFrame() {
  const c = mahoCine;
  if (!c) return;
  // ① 世界层已经画在画布上了：先拷一张快照（演出要把整个画面旋转 180°，只能对位图做）
  if (ctx.device) mahoSnap=GameRender.CaptureRenderer.snapshot(ctx,'mahoraga');
  else {
  if (!mahoSnap || mahoSnap.handle) {
    mahoSnap = document.createElement('canvas');
    mahoSnap.width = W; mahoSnap.height = H;
    mahoSnapCtx = mahoSnap.getContext('2d');
  }
  mahoSnapCtx.setTransform(1, 0, 0, 1, 0, 0);
  mahoSnapCtx.clearRect(0, 0, W, H);
  mahoSnapCtx.drawImage(renderer.capture(), 0, 0, cv.width, cv.height, 0, 0, W, H);
  }
  // ② 清屏，按演出镜头重画（底图就是刚才的快照，再叠半透明黑幕与锁链 / 茧 / 真身）
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.clearRect(0, 0, W, H);
  drawMahoIntroC(ctx, c.t, { mx: c.mx, poolX: c.owner ? c.owner.x : c.mx, world: mahoSnap });
  if (flashAlpha > 0) {
    ctx.globalAlpha = clamp(flashAlpha, 0, 1);
    ctx.fillStyle = flashColor;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
}
