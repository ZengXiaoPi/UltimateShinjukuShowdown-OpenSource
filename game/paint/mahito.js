// ---------- 绘制 · 场上单位 ----------
function drawMahitoActors() {
  for (const h of mahitoHumans) drawMahitoHuman(h);
  for (const k of mahitoCharas) drawMahitoChara(k);
  drawMahitoShatters();
  for (const k of mahitoKikons) if (k && k.alive) drawMahitoKikon(k);
}
let MHF_CV = null, MHF_CX = null;
const MHF_BOX = { w: 132, h: 150, foot: 0.82 };   // 敌方人类的离屏画布：脚底对齐 82% 处
function drawMahitoHuman(h) {
  const key = 'custom';
  const gs = RIG.CHARS[key].gameScale || RIG_SCALE;
  // 下落中的影子：越高越淡越小，落地才变实
  if (h.fall) {
    const hgt = clamp(GROUND - h.y, 0, 640);
    const f = 1 - Math.min(1, hgt / 640);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,' + (0.30 * f) + ')';
    ctx.beginPath();
    ctx.ellipse(h.x, GROUND - 3, 24 * (0.42 + 0.58 * f), 8 * (0.42 + 0.58 * f), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const pose = {...(h._rig || RIG.idleOf(key,frame*.02))};
  // 自己掉的人类：正常画
  if ((h.owner || A) === A) {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.scale((h.dir || 1) * gs, gs);
    RIG.draw(ctx, key, null, pose);
    ctx.restore();
    return;
  }
  // 敌方真人掉的人类：与敌方战士同一套泛红处理（脚下红光 + 红边 + 淡红蒙版）
  ctx.save();
  const g0 = ctx.createRadialGradient(h.x, h.y, 2, h.x, h.y, 46);
  g0.addColorStop(0, 'rgba(255,60,60,.15)');
  g0.addColorStop(1, 'rgba(255,60,60,0)');
  ctx.fillStyle = g0;
  ctx.beginPath(); ctx.ellipse(h.x, h.y, 38, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  pose.noShadow = true;
  const s = (cv.width / W) || SCALE || 1;
  const bw = Math.max(2, Math.ceil(MHF_BOX.w * s)), bh = Math.max(2, Math.ceil(MHF_BOX.h * s));
  if (ctx.device) {
    ctx.save();

    GameRender.SkeletonRenderer.opponent(ctx,'MHF',MHF_BOX,s,key,pose,(h.dir||1)*gs,gs,h.x,h.y,true,RIG.draw);
    ctx.restore();
  } else {
    if (!MHF_CV) { MHF_CV = document.createElement('canvas'); MHF_CX = MHF_CV.getContext('2d'); }
    if (MHF_CV.width !== bw || MHF_CV.height !== bh) { MHF_CV.width = bw; MHF_CV.height = bh; }
    const b = MHF_CX;
    const paint = () => {
      b.save();
      b.translate(MHF_BOX.w / 2, MHF_BOX.h * MHF_BOX.foot);
      b.scale((h.dir || 1) * gs, gs);
      RIG.draw(b, key, null, pose);
      b.restore();
    };
    b.setTransform(s, 0, 0, s, 0, 0);
    b.globalCompositeOperation = 'source-over';
    b.globalAlpha = 1;
    b.clearRect(0, 0, MHF_BOX.w, MHF_BOX.h);
    paint();
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.globalCompositeOperation = 'source-atop';
    b.fillStyle = 'rgba(255,52,52,0.14)';
    b.fillRect(0, 0, bw, bh);
    b.globalCompositeOperation = 'source-over';
    ctx.drawImage(MHF_CV, 0, 0, bw, bh,
      h.x - MHF_BOX.w / 2, h.y - MHF_BOX.h * MHF_BOX.foot, MHF_BOX.w, MHF_BOX.h);
  }
  delete pose.noShadow;
}
// Q 召唤的改造人：人类素体同款骨架，只换肤色（青 / 蓝 / 红）
function drawMahitoChara(k) {
  const model=k._def || Object.assign({},RIG.CHARS.custom,{skin:k.color,skinDark:mhTint(k.color,.72)});
  const gs = model.gameScale || RIG_SCALE;
  const pose = {...(k._rig || RIG.walkOf(model,k.walkT))};
  const fade = Math.min(1, k.t / 10, Math.max(0, k.life / 24));
  ctx.save();
  ctx.globalAlpha = Math.max(0, fade);
  ctx.translate(k.x, k.y);
  ctx.scale(k.facing * gs, gs);
  RIG.draw(ctx, model, null, pose);
  ctx.restore();
  // 脚下一圈同色魂光
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const hr = ctx.createRadialGradient(k.x, GROUND - 6, 2, k.x, GROUND - 6, 54);
  hr.addColorStop(0, hexA(k.color, 0.20 * fade));
  hr.addColorStop(1, hexA(k.color, 0));
  ctx.fillStyle = hr;
  ctx.beginPath(); ctx.ellipse(k.x, GROUND - 6, 54, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
// 多魂异性体：无敌且没有碰撞体积，贴着地面向前冲撞（撞碎弹道、撞飞目标）
function drawMahitoKikon(k) {
  const key = 'kikon';
  const gs = RIG.CHARS[key].gameScale || RIG_SCALE;
  // 登场 / 消散的淡入淡出
  const fade = Math.min(1, k.t / 12, Math.max(0, k.life / 20));
  // 冲刺姿势：放慢循环的走路帧 + 身体前倾
  const pose = {...(k._rig || RIG.walkOf(key,k.walkT))};
  ctx.save();
  ctx.globalAlpha = Math.max(0, fade);
  ctx.translate(k.x, k.y);
  ctx.scale(k.facing * gs, gs);
  ctx.rotate(0.14);
  RIG.draw(ctx, key, null, pose);
  ctx.restore();
  // 脚下的紫黑魂雾
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const hr = ctx.createRadialGradient(k.x, GROUND - 6, 2, k.x, GROUND - 6, 80);
  hr.addColorStop(0, 'rgba(201,166,255,' + (0.22 * fade) + ')');
  hr.addColorStop(1, 'rgba(60,30,90,0)');
  ctx.fillStyle = hr;
  ctx.beginPath(); ctx.ellipse(k.x, GROUND - 6, 80, 20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
// E「拨体」肉块：灰色皮肤的软体 + 缝合线 + 同色毛发，一只眼睛，贴地缓慢弹跳（落地会压扁）
function drawMahitoChunk(p) {
  const r = p.r || 22;
  const dir = Math.sign(p.vx) || 1;
  const sq = clamp((p.landT || 0) / 12, 0, 1);       // 落地形变
  const breath = Math.sin(frame * 0.12) * 0.035;     // 软体呼吸
  const sx = 1 + 0.26 * sq + breath;
  const sy = 1 - 0.28 * sq - breath;
  // 地面投影
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = '#000000';
  ctx.beginPath(); ctx.ellipse(p.x, GROUND - 3, r * 0.92, r * 0.24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // 拖尾肉雾（真人的肤色，不再是血雾）
  ctx.save();
  for (let i = 1; i <= 3; i++) {
    ctx.globalAlpha = 0.10 * (4 - i);
    ctx.fillStyle = '#b0b2b6';
    ctx.beginPath();
    ctx.ellipse(p.x - dir * r * 0.72 * i, p.y + Math.sin(frame * 0.22 + i) * 3,
      r * (0.66 - i * 0.14) * sx, r * (0.50 - i * 0.10) * sy, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // 软体本体
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(dir * sx, sy);                  // 眼睛永远朝前进方向
  // 轮廓半径：本体与毛发共用同一个函数，毛发才会始终贴住会呼吸 / 形变的表面
  const bodyR = (a) => r * (0.90 + 0.15 * Math.sin(frame * 0.13 + a * 3.2 + p.x * 0.02));
  ctx.beginPath();
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2;
    const rr = bodyR(a);
    const px2 = Math.cos(a) * rr * 1.05, py2 = Math.sin(a) * rr * 0.92;
    if (i === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
  }
  ctx.closePath();
  const gd = ctx.createRadialGradient(-r * 0.28, -r * 0.38, r * 0.12, 0, 0, r * 1.25);
  gd.addColorStop(0, '#cfd1d5');
  gd.addColorStop(0.5, '#aeb1b6');
  gd.addColorStop(1, '#7b7e83');
  ctx.fillStyle = gd; ctx.fill();
  ctx.strokeStyle = 'rgba(72,72,80,.85)'; ctx.lineWidth = 2.5; ctx.stroke();
  // 头发：和真人同色（#b9c1cf / #79818f）的一小片发际贴在肉块后上方，几缕发丝顺轮廓飘出
  ctx.save();
  ctx.beginPath();
  const hs = -2.62, he = -1.42, hn = 6;
  for (let i = 0; i <= hn; i++) {
    const a = hs + (he - hs) * (i / hn);
    const rr = bodyR(a) * 0.94;          // 略微收进轮廓里，避免随呼吸 / 形变而戳出皮肤
    const hx = Math.cos(a) * rr * 1.05, hy = Math.sin(a) * rr * 0.92;
    if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
  }
  for (let i = hn; i >= 0; i--) {
    const a = hs + (he - hs) * (i / hn);
    const rr = bodyR(a) * (0.74 + ((i + 1) % 2) * 0.05);
    ctx.lineTo(Math.cos(a) * rr * 1.05, Math.sin(a) * rr * 0.92);
  }
  ctx.closePath();
  const hgd = ctx.createLinearGradient(-r, -r, r * 0.2, 0);
  hgd.addColorStop(0, '#b9c1cf');
  hgd.addColorStop(0.6, '#939baa');
  hgd.addColorStop(1, '#79818f');
  ctx.fillStyle = hgd;
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,76,88,.55)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = -2.52 + i * 0.22 + Math.sin(i * 2.1) * 0.04;
    const bR = bodyR(a) * 0.95;
    const bx = Math.cos(a) * bR * 1.05, by = Math.sin(a) * bR * 0.92;
    const len = r * (0.30 + (i % 3) * 0.12);
    const sw = Math.sin(frame * 0.06 + i * 1.4) * 0.14;
    const ta = a - 0.55 + sw;                       // 发丝朝后上方飘
    const tipx = bx + Math.cos(ta) * len, tipy = by + Math.sin(ta) * len;
    const px3 = -Math.sin(a), py3 = Math.cos(a);
    const w0 = 2.8 * (r / 26) * (1 - (i % 2) * 0.25);
    ctx.beginPath();
    ctx.moveTo(bx + px3 * w0, by + py3 * w0);
    ctx.quadraticCurveTo(bx + Math.cos(ta + 0.3) * len * 0.6 + px3 * w0 * 0.6,
      by + Math.sin(ta + 0.3) * len * 0.6 + py3 * w0 * 0.6, tipx, tipy);
    ctx.quadraticCurveTo(bx + Math.cos(ta - 0.3) * len * 0.55 - px3 * w0 * 0.5,
      by + Math.sin(ta - 0.3) * len * 0.55 - py3 * w0 * 0.5,
      bx - px3 * w0, by - py3 * w0);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? '#8d95a4' : '#b9c1cf';
    ctx.fill();
  }
  ctx.restore();
  // 缝合线：两道从边缘缝向中心的伤口 + 整齐的针脚（和真人脸上的缝线同一语言）
  ctx.globalAlpha = 0.75;
  ctx.strokeStyle = '#4a3b40'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 2; i++) {
    const a = -0.85 + i * 1.7;
    const r0 = bodyR(a) * 0.97;
    const x0 = Math.cos(a) * r0 * 1.05, y0 = Math.sin(a) * r0 * 0.92;
    const x1 = Math.cos(a + 0.55) * r * 0.26, y1 = Math.sin(a + 0.55) * r * 0.26;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    const nx = -(y1 - y0), ny = (x1 - x0);
    const nl = Math.sqrt(nx * nx + ny * ny) || 1;
    for (let s = 1; s <= 4; s++) {
      const t2 = s / 5;
      const mx = x0 + (x1 - x0) * t2, my = y0 + (y1 - y0) * t2;
      const tx = nx / nl * 3.4, ty = ny / nl * 3.4;
      ctx.beginPath(); ctx.moveTo(mx - tx, my - ty); ctx.lineTo(mx + tx, my + ty); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  // 一只眼睛（偶尔眨一下）
  const blink = Math.abs(Math.sin(frame * 0.034)) > 0.986 ? 0.12 : 1;
  const ex = r * 0.34, ey = -r * 0.12, ew = r * 0.40, eh = r * 0.30 * blink;
  ctx.fillStyle = '#f5f5f6';
  ctx.beginPath(); ctx.ellipse(ex, ey, ew, eh, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(60,62,68,.85)'; ctx.lineWidth = 2; ctx.stroke();
  // 瞳孔：永远看向前进方向
  ctx.fillStyle = '#22242a';
  ctx.beginPath(); ctx.arc(ex + ew * 0.42, ey + eh * 0.16, Math.min(ew, eh) * 0.56, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  ctx.beginPath(); ctx.arc(ex - ew * 0.10, ey - eh * 0.28, Math.min(ew, eh) * 0.16, 0, Math.PI * 2); ctx.fill();
  // 湿亮高光
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#e4e5e7';
  ctx.beginPath(); ctx.ellipse(-r * 0.34, -r * 0.44, r * 0.26, r * 0.13, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // 肤色柔光
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(p.x, p.y, r * 0.6, p.x, p.y, r * 1.6);
  halo.addColorStop(0, 'rgba(150,152,160,0.10)');
  halo.addColorStop(1, 'rgba(120,122,130,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}


// ---------- 绘制 · 领域：自闭圆顿裹 ----------
function mhHash(i, k) {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
}
// 一只写实的人类手掌：手掌 + 四指（各三节）+ 拇指（两节），带掌纹与指节
// 每个配色只画一次、缓存成精灵，绘制时只做旋转/缩放，几十只手也不会掉帧
const _mhHandSprites = {};
function mahitoHandSprite(col, dark) {
  const key = col + '|' + dark;
  if (_mhHandSprites[key]) return _mhHandSprites[key];
  const SS = 3, LX0 = -114, LY0 = -62, LW = 228, LH = 214;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(LW * SS); cv.height = Math.ceil(LH * SS);
  const c = cv.getContext('2d');
  c.scale(SS, SS);
  c.translate(-LX0, -LY0);
  c.lineCap = 'round'; c.lineJoin = 'round';
  const gd = c.createLinearGradient(-70, -55, 66, 150);
  gd.addColorStop(0, col);
  gd.addColorStop(0.52, col);
  gd.addColorStop(1, dark);
  // 手掌：腕部略窄、指根处最宽，边缘全部是圆角
  const palm = GameRender.path();
  palm.moveTo(-46, 36);
  palm.bezierCurveTo(-52, 10, -46, -22, -38, -44);
  palm.bezierCurveTo(-22, -57, 22, -57, 38, -44);
  palm.bezierCurveTo(46, -22, 52, 10, 46, 36);
  palm.bezierCurveTo(26, 48, -26, 48, -46, 36);
  palm.closePath();
  // 上缘单独一条路径：只描掌的外轮廓，不把四指根部横着切断
  const palmEdge = GameRender.path();
  palmEdge.moveTo(-46, 36);
  palmEdge.bezierCurveTo(-52, 10, -46, -22, -38, -44);
  palmEdge.bezierCurveTo(-22, -57, 22, -57, 38, -44);
  palmEdge.bezierCurveTo(46, -22, 52, 10, 46, 36);
  // 四指：指根在掌缘，越靠外越张开，远端微微内扣（从掌心一侧看过去的角度）
  const fingers = [
    { bx: -32, by: 35, w: 18.0, len: 58, spread: -0.08 },
    { bx: -10.5, by: 39, w: 19.5, len: 70, spread: -0.025 },
    { bx: 11, by: 39, w: 18.5, len: 65, spread: 0.035 },
    { bx: 31.5, by: 34, w: 15.0, len: 48, spread: 0.10 },
  ];
  // 拇指：从掌根外侧出来，先往外下方走，再朝四指方向回扣（curl 为正才会向手心弯）
  const thumbSeg = { bx: -44, by: 12, w: 23, lens: [26, 21], spread: -0.75, curl: 0.35 };
  const segsToDraw = [];
  function collectFinger(f) {
    const parts = [0.42, 0.33, 0.25];
    let x = f.bx, y = f.by;
    const out = [];
    for (let i = 0; i < 3; i++) {
      const a = f.spread + i * 0.11;        // 每往下一节再弯一点
      const sl = f.len * parts[i];
      const nx = x + Math.sin(a) * sl, ny = y + Math.cos(a) * sl;
      out.push({ x, y, nx, ny, w: f.w * (1 - i * 0.13) });
      x = nx; y = ny;
    }
    return out;
  }
  segsToDraw.push(collectFinger(fingers[0]), collectFinger(fingers[1]), collectFinger(fingers[2]), collectFinger(fingers[3]));
  (function collectThumb() {
    let x = thumbSeg.bx, y = thumbSeg.by;
    const out = [];
    for (let i = 0; i < 2; i++) {
      const a = thumbSeg.spread + thumbSeg.curl * i;
      const sl = thumbSeg.lens[i];
      const nx = x + Math.sin(a) * sl, ny = y + Math.cos(a) * sl;
      out.push({ x, y, nx, ny, w: thumbSeg.w - i * 3.5 });
      x = nx; y = ny;
    }
    segsToDraw.push(out);
  })();
  // 先描一圈深色轮廓，再把肉色压在轮廓上 → 指尖是圆的，关节处留一道很浅的折线
  c.strokeStyle = dark; c.globalAlpha = 0.5;
  for (const seg of segsToDraw) {
    for (const s of seg) {
      c.lineWidth = s.w + 3.2;
      c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.nx, s.ny); c.stroke();
    }
  }
  c.globalAlpha = 1; c.strokeStyle = gd;
  for (const seg of segsToDraw) {
    for (const s of seg) {
      c.lineWidth = s.w;
      c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.nx, s.ny); c.stroke();
    }
  }
  // 掌心最后压上去：把四指和拇指的根部盖住，接口处不再有一道深色缝
  c.fillStyle = gd; c.fill(palm);
  c.strokeStyle = dark; c.globalAlpha = 0.55; c.lineWidth = 1.6; c.stroke(palmEdge);
  c.globalAlpha = 1;
  // 掌纹：感情线 / 头脑线 / 生命线
  c.strokeStyle = dark; c.globalAlpha = 0.40; c.lineWidth = 1.7;
  c.beginPath(); c.moveTo(-23, -20); c.quadraticCurveTo(0, -13, 27, -17); c.stroke();
  c.beginPath(); c.moveTo(-33, -7); c.quadraticCurveTo(-6, 2, 22, 12); c.stroke();
  c.beginPath(); c.moveTo(-35, 8); c.quadraticCurveTo(-12, 17, 3, 33); c.stroke();
  // 关节折线：每根手指两个小弧
  c.globalAlpha = 0.45; c.lineWidth = 1.4;
  for (const seg of segsToDraw) {
    for (let i = 0; i < seg.length - 1; i++) {
      const s = seg[i];
      const a = Math.atan2(s.ny - s.y, s.nx - s.x) + Math.PI / 2;
      const hw = s.w * 0.34;
      c.beginPath();
      c.moveTo(s.nx + Math.cos(a) * hw, s.ny + Math.sin(a) * hw);
      c.lineTo(s.nx - Math.cos(a) * hw, s.ny - Math.sin(a) * hw);
      c.stroke();
    }
  }
  // 掌心高光
  c.globalAlpha = 0.16;
  const hl = c.createRadialGradient(-14, -16, 4, -14, -16, 46);
  hl.addColorStop(0, '#ffffff'); hl.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = hl;
  c.beginPath(); c.ellipse(-10, -12, 40, 34, -0.3, 0, Math.PI * 2); c.fill();
  c.globalAlpha = 1;
  _mhHandSprites[key] = cv;
  return cv;
}
// _mhCtx 非空时（烘焙领域背景）画到那块离屏画布上，正常战斗时是 null（画主画布）
let _mhCtx = null;
function mahitoHand(x, y, ang, size, alpha, col, dark, flip) {
  const sp = mahitoHandSprite(col, dark);
  const k = Math.max(0.01, size / 44);      // size ≈ 手掌半宽（沿用原来的尺度）
  const c = _mhCtx || ctx;
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  if (flip) c.scale(-1, 1);                 // 左右手混着来，避免整片手掌像同一枚图章
  c.globalAlpha = alpha;
  c.drawImage(sp, -114 * k, -62 * k, 228 * k, 214 * k);
  c.restore();
}
function drawMahitoDomain(d) {
  const g = d.cast ? d.cast.caster : gojo;
  const cx = g ? g.x : W / 2;
  const cy = g ? g.y - g.h * 0.5 : H / 2;
  domainReveal(d, cx, cy, function () { paintMahitoDomain(d); });
}
// 自闭圆顿裹的性能账：原来每帧要铺 10 张全屏渐变（天空 / 中央辉光 / 5 团紫雾 / 3 道光柱 / 暗角）
// 再画 100 多只手 —— 手机上直接掉帧。现在把「几乎不动的东西」烘到两块离屏画布上：
//   · MAHITO_BG  ：天空、辉光、紫雾、光柱、远景 30 只手、中景 34 只手、中央 12 只手
//   · MAHITO_VIG ：四周暗角（必须盖在「会动的手」之上，所以单独一层）
// 每帧只剩：2 次 drawImage + 6 只中近景手 + 8 只近景巨掌 + 46 颗微尘。
let MAHITO_BG = null, MAHITO_NEAR = null, MAHITO_VIG = null;
function mahitoDomainBake() {
  const pw = cv.width, ph = cv.height;
  if (MAHITO_BG && MAHITO_BG.width === pw && MAHITO_BG.height === ph) return;
  const mk = function () { const c = document.createElement('canvas'); c.width = pw; c.height = ph; return c; };
  MAHITO_BG = mk(); MAHITO_NEAR = mk(); MAHITO_VIG = mk();
  const b = MAHITO_BG.getContext('2d');
  b.setTransform(pw / W, 0, 0, pw / W, 0, 0);
  _mhCtx = b;
  try { paintMahitoBgStatic(b); } finally { _mhCtx = null; }
  const nr = MAHITO_NEAR.getContext('2d');
  nr.setTransform(pw / W, 0, 0, pw / W, 0, 0);
  _mhCtx = nr;
  try { paintMahitoNearStatic(nr); } finally { _mhCtx = null; }
  const v = MAHITO_VIG.getContext('2d');
  v.setTransform(pw / W, 0, 0, pw / W, 0, 0);
  paintMahitoVignette(v);
}
// 静态背景（只烘焙一次）：位置全部用「静止态」，缓慢的呼吸交给整层缩放
function paintMahitoBgStatic(c) {
  // ① 冷紫底：上方近黑，下方透一点紫
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#05050c');
  sky.addColorStop(0.5, '#0d0b1c');
  sky.addColorStop(1, '#1a1530');
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  // ② 中央的冷白微光（灵魂暴露的那一团）
  const glow = c.createRadialGradient(W / 2, H * 0.55, 20, W / 2, H * 0.55, W * 0.55);
  glow.addColorStop(0, 'rgba(186,188,226,.13)');
  glow.addColorStop(0.5, 'rgba(118,116,168,.05)');
  glow.addColorStop(1, 'rgba(10,10,22,0)');
  c.fillStyle = glow; c.fillRect(0, 0, W, H);
  // ③ 紫雾团：几团厚薄不同的紫雾，让底色不是一张均匀的渐变
  const FOG = [
    [0.16, 0.20, 0.46, 0.18], [0.84, 0.16, 0.42, 0.16],
    [0.10, 0.80, 0.40, 0.15], [0.90, 0.84, 0.44, 0.16],
    [0.50, 0.00, 0.38, 0.13],
  ];
  for (let i = 0; i < FOG.length; i++) {
    const f = FOG[i];
    const fx = W * f[0], fy = H * f[1];
    const rr = Math.min(W, H) * f[2];
    const rg = c.createRadialGradient(fx, fy, rr * 0.06, fx, fy, rr);
    rg.addColorStop(0, 'rgba(134,110,208,' + f[3] + ')');
    rg.addColorStop(0.55, 'rgba(92,76,158,' + (f[3] * 0.5).toFixed(3) + ')');
    rg.addColorStop(1, 'rgba(40,32,74,0)');
    c.fillStyle = rg; c.fillRect(0, 0, W, H);
  }
  // ④ 三道光柱：从上方斜插下来，只给画面一点方向感
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const bxx = W * (0.28 + i * 0.22);
    c.save();
    c.translate(bxx, -20);
    c.rotate(-0.20 + i * 0.07);
    const bg = c.createLinearGradient(0, 0, 0, H * 1.05);
    bg.addColorStop(0, 'rgba(146,136,216,.085)');
    bg.addColorStop(0.65, 'rgba(112,102,186,.035)');
    bg.addColorStop(1, 'rgba(96,86,170,0)');
    c.fillStyle = bg;
    c.fillRect(-W * 0.045, 0, W * 0.09, H * 1.1);
    c.restore();
  }
  c.restore();
  // ⑤ 远景手影：小、暗、数量多，读作黑暗深处伸出来的无数只手
  for (let i = 0; i < 30; i++) {
    const seed = mhHash(i, 5);
    const hx = W * (-0.06 + mhHash(i, 31) * 1.12);
    const hy = H * (-0.05 + mhHash(i, 32) * 1.10);
    const toC = Math.atan2(H * 0.5 - hy, W * 0.5 - hx) - Math.PI / 2;
    mahitoHand(hx, hy, toC + (mhHash(i, 33) - 0.5) * 1.1, 5.5 + seed * 4.5,
      0.42 + seed * 0.24, '#413b5c', '#1b1830', mhHash(i, 34) < 0.5);
  }
  // ⑥ 中景手掌群：绕中心散开，离中心越远越大越亮（透视）
  const MH_PAL = [['#ece4ff', '#8f7fd0'], ['#e4daf7', '#7b6cb6'], ['#f2ebf9', '#9d8fca'], ['#ddd3f3', '#6f61a4'], ['#f7efe6', '#b9a6c8']];
  for (let i = 0; i < 34; i++) {
    const seed = mhHash(i, 1);
    const a = mhHash(i, 11) * Math.PI * 2;
    const rn = 0.34 + Math.pow(mhHash(i, 12), 0.72) * 0.60;      // 0.34 ~ 0.94
    const hx = W * 0.5 + Math.cos(a) * W * rn * 0.66;
    const hy = H * 0.5 + Math.sin(a) * H * rn * 0.78;
    const toC = Math.atan2(H * 0.5 - hy, W * 0.5 - hx) - Math.PI / 2;
    const pal = MH_PAL[i % MH_PAL.length];
    // 两成手掌完全随机朝向，其余只微微错开 → 都在伸手，但角度杂乱
    const ang = (seed < 0.2) ? mhHash(i, 8) * Math.PI * 2 : toC + (mhHash(i, 7) - 0.5) * 0.9;
    mahitoHand(hx, hy, ang, 12 + rn * 14 + seed * 6,
      0.30 + rn * 0.14 + seed * 0.10, pal[0], pal[1], mhHash(i, 13) < 0.5);
  }
  // ⑥b 中央手掌群：原先中景从 0.34R 起步，画面正中是一块空洞。
  //     这里补一层小手掌，从灵魂核心往外伸出来做背景（人物会盖在它们上面）
  for (let i = 0; i < 9; i++) {
    const seed = mhHash(i, 61);
    const a = mhHash(i, 62) * Math.PI * 2;
    const rn = 0.08 + Math.pow(mhHash(i, 63), 0.85) * 0.25;      // 0.08 ~ 0.33
    const hx = W * 0.5 + Math.cos(a) * W * rn * 0.62;
    const hy = H * 0.5 + Math.sin(a) * H * rn * 0.74;
    const toC = Math.atan2(H * 0.5 - hy, W * 0.5 - hx) - Math.PI / 2;
    // 掌心朝外：像从中心被撑开的手，和外圈「伸向中心」的手正好对撞
    const ang = toC + Math.PI + (mhHash(i, 64) - 0.5) * 1.3;
    const pal = MH_PAL[(i + 2) % MH_PAL.length];
    // 中间这层要「有」但不能抢戏：比外圈更小更淡，人物站上去也不会看不清楚
    mahitoHand(hx, hy, ang, 10 + seed * 10, 0.08 + seed * 0.07, pal[0], pal[1], mhHash(i, 65) < 0.5);
  }
  // ⑥c 正中央再压两片「贴着镜头」的掌心虚影，把空处填满但不抢戏
  mahitoHand(W * 0.5 - 26, H * 0.5 + 6, -0.55, 44, 0.06, '#c9bdf0', '#6b5fa2', false);
  mahitoHand(W * 0.5 + 30, H * 0.5 - 4, 0.62, 40, 0.055, '#c9bdf0', '#6b5fa2', true);
  // ⑦ 灵魂微尘：一堆极小的亮点（原来每帧画 46 个 arc，现在一并烘掉）
  for (let i = 0; i < 46; i++) {
    const seed = mhHash(i, 51);
    const px = W * (0.05 + mhHash(i, 52) * 0.90);
    const py = H * (0.05 + mhHash(i, 53) * 0.90);
    const ea = 0.10 + 0.22 * (0.5 + 0.5 * Math.sin(seed * 12.5));
    c.fillStyle = 'rgba(214,206,255,' + ea.toFixed(3) + ')';
    c.beginPath();
    c.arc(px, py, 0.7 + seed * 1.6, 0, Math.PI * 2);
    c.fill();
  }
}

// 暗角：单独一层（要画在「会动的手」之上，不然边缘那几只手会显得过亮）
function paintMahitoVignette(c) {
  const vig = c.createRadialGradient(W / 2, H * 0.5, H * 0.30, W / 2, H * 0.5, H * 1.0);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(0.7, 'rgba(2,4,10,.34)');
  vig.addColorStop(1, 'rgba(0,0,0,.72)');
  c.fillStyle = vig; c.fillRect(0, 0, W, H);
}

// 中近景 + 近景巨掌：原来每帧要画 14 只「大手掌」（近景那几只铺开后接近半屏），
// 现在也烘成一层，靠整体上下平移做出「合拢/张开」的呼吸，省掉 14 次大图绘制。
function paintMahitoNearStatic(c) {
  // 中近景：补上中景与近景之间的尺度断层
  for (let i = 0; i < 6; i++) {
    const seed = mhHash(i, 41);
    const a = (i / 6) * Math.PI * 2 + 0.42;
    const dd = 0.52 + mhHash(i, 42) * 0.20;
    const hx = W * 0.5 + Math.cos(a) * W * dd;
    const hy = H * 0.5 + Math.sin(a) * H * dd * 1.08;
    const toC = Math.atan2(H * 0.5 - hy, W * 0.5 - hx) - Math.PI / 2;
    mahitoHand(hx, hy, toC + (seed - 0.5) * 0.7, 32 + seed * 14,
      0.30 + seed * 0.16, '#d8ceff', '#8674c2', mhHash(i, 43) < 0.5);
  }
  // 近景巨掌：贴在四条边上，指尖朝画面中心，制造「正在合拢」的压迫感
  const near = [
    [W * 0.50, -104, 104, 0.62], [W * 0.16, -72, 88, 0.50], [W * 0.85, -72, 88, 0.50],
    [W * 0.50, H + 114, 112, 0.56], [W * 0.12, H + 66, 90, 0.46], [W * 0.89, H + 66, 90, 0.46],
    [-62, H * 0.52, 78, 0.42], [W + 62, H * 0.48, 78, 0.42],
  ];
  for (let i = 0; i < near.length; i++) {
    const hx = near[i][0], hy = near[i][1], size = near[i][2], alpha = near[i][3];
    const toC = Math.atan2(H * 0.5 - hy, W * 0.5 - hx) - Math.PI / 2;
    mahitoHand(hx, hy, toC, size, alpha, '#f8f2ff', '#b3a3da', i % 2 === 1);
  }
}

function paintMahitoDomain(d) {
  const t = d.t;
  mahitoDomainBake();
  // 三张 1:1 贴图搞定整块背景（缩放贴图会走双线性采样，实测贵一倍多，不划算）
  MAHITO_BG.renderVersion=MAHITO_NEAR.renderVersion=MAHITO_VIG.renderVersion=1;
  ctx.drawImage(MAHITO_BG, 0, 0, W, H);
  // 中近景 + 近景巨掌整体上下浮动几像素：读作「无数只手在往里合拢」
  ctx.drawImage(MAHITO_NEAR, 0, Math.sin(t * 0.015) * 7, W, H);
  // ⑩ 四周压暗（透明度极缓地呼吸一下，整幅画就不会显得「死」）
  ctx.save();
  ctx.globalAlpha = 0.92 + 0.08 * Math.sin(t * 0.007);
  ctx.drawImage(MAHITO_VIG, 0, 0, W, H);
  ctx.restore();
}

// ---------- HUD ----------
function drawMahitoHud() {
  const g = gojo;
  if (!g) return;
  const gx0 = 20, gy0 = 18, gw = 320, gh = 22;
  // 虚血：叠在血条上的一段暗红，并在下方标注剩余秒数
  if (g.mahitoVoid > 0) {
    const w = Math.min(1, g.mahitoVoid / Math.max(1, g.maxHp)) * gw;
    ctx.save();
    ctx.fillStyle = 'rgba(180,60,80,.55)';
    ctx.fillRect(gx0, gy0, w, gh);
    ctx.strokeStyle = 'rgba(255,120,140,.7)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(gx0 + 0.5, gy0 + 0.5, Math.max(1, w - 1), gh - 1);
    ctx.restore();
    ctx.fillStyle = '#ffb0bc'; ctx.font = 'bold 11px "Microsoft YaHei"';
    ctx.textAlign = 'left';
    ctx.fillText('虚血 ' + Math.round(g.mahitoVoid) + ' · ' + (Math.max(0, g.mahitoVoidT) / 60).toFixed(1) + 's',
      26, 74);
  }
  // 改造人储备：10 格，一格 = 1 个改造人（领域不再提升上限，只负责自动吸收）
  const bx = 20, by = 42, bw = 320, seg = bw / MAHITO.stockMax, bh = 6;
  const stock = g.mahitoStock || 0;
  const cap = mahitoStockCap(g);
  ctx.save();
  for (let i = 0; i < MAHITO.stockMax; i++) {
    ctx.fillStyle = i < stock
      ? (i < 5 ? 'rgba(84,214,200,.95)' : 'rgba(120,232,216,.92)')
      : 'rgba(24,42,44,.8)';
    ctx.fillRect(bx + i * seg + 1.5, by, seg - 3, bh);
  }
  ctx.strokeStyle = 'rgba(111,216,208,.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx, by, bw, bh);
  // Q 要 1 格、F 要 3 格：在两处画刻度线
  ctx.strokeStyle = 'rgba(216,255,250,.75)';
  ctx.beginPath();
  for (const v of [1, 3]) {
    const x = bx + seg * v;
    ctx.moveTo(x, by - 3); ctx.lineTo(x, by + bh + 3);
  }
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#8ff0d8';
  ctx.font = 'bold 11px "Microsoft YaHei"';
  ctx.textAlign = 'left';
  ctx.fillText('改造人 ' + stock + ' / ' + cap, 26, 60);
}

function drawMahitoShatters() {
  for (const s of mahitoShatters) {
    const a = Math.min(1, (s.life - s.t) / 40);
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    if (!s.landed) {                          // 空中的碎块带一点影子
      ctx.globalAlpha = Math.max(0, a) * 0.22;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.ellipse(s.x, GROUND - 2, s.size * 1.1, s.size * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = Math.max(0, a);
    }
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    const n = 5;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const ang = i / n * Math.PI * 2;
      const rr = s.size * (0.66 + 0.34 * Math.sin(i * 2.7 + s.seed));
      const px = Math.cos(ang) * rr, py = Math.sin(ang) * rr * (s.landed ? 0.66 : 1);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = s.color; ctx.fill();
    ctx.strokeStyle = 'rgba(20,8,32,.8)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.restore();
  }
}
// 颚吐也能被迎面撞到，仍保留每趟一次的限制。
