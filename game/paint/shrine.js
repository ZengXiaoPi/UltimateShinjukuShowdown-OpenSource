const SHRINE_PH_RISE = 0.16, SHRINE_PH_END = 0.88;
const SHRINE_SCALE = 1;                       // 神龛整体缩放（1 = 原始尺寸）
const SHRINE_TOP = 290;                       // 神龛总高（自水面线起算，含屋顶月牙角；角尖在 -285）
const SHRINE_COLLAPSE_DUR = 54;              // 领域崩溃动画时长（帧，约 0.9 秒）
const WATER_Y = GROUND;                       // 水面线与地面齐平
const SHRINE_PAL = { dark: '#260604', edge: '#c03a1c', lit: '#ff7438', horn: '#0b0202', bone: '#ece4d4', gold: '#e8b95c', glow: '255,104,48' };
let SHRINE_DUST = null;
function shrineDust() {
  if (SHRINE_DUST) return SHRINE_DUST;
  const hash = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  const arr = [];
  for (let i = 0; i < 34; i++) {
    arr.push({
      x: hash(i, 1) * W, y0: hash(i, 2) * H,
      sp: 0.5 + hash(i, 3) * 1.5, s: 1 + hash(i, 4) * 2.2,
      a: 0.25 + hash(i, 5) * 0.5, sw: hash(i, 6) * 6.28
    });
  }
  SHRINE_DUST = arr;
  return arr;
}
const SHRINE_BGC = {};
function shrineBake(name, paint) {
  const pw = cv.width, ph = cv.height, key = pw + 'x' + ph;
  const s = SHRINE_BGC[name];
  if (s && s.key === key) return s.cv;
  const bg = document.createElement('canvas');
  bg.width = pw; bg.height = ph;
  const b = bg.getContext('2d');
  b.setTransform(pw / W, 0, 0, pw / W, 0, 0);
  paint(b);
  SHRINE_BGC[name] = { key: key, cv: bg };     // 画布尺寸变了自动重烘
  bg.renderVersion=1;
  return bg;
}
function shrineBlit(img, a) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, a));
  voidBlit(img);
  ctx.restore();
}
// 神龛本体：原点在水面线的正中，向上为负 y。pal 决定红（水上）/ 青（倒影）两套配色
function drawShrineBody(a, glow, pal) {
  const P = pal || SHRINE_PAL;
  const baseA = ctx.globalAlpha;
  const pulse = 0.55 + 0.45 * Math.sin(frame * 0.06);
  ctx.globalAlpha = baseA * a;
  // 背后光晕：把深色剪影从背景里托出来
  const halo = ctx.createRadialGradient(0, -140, 16, 0, -140, 230);
  halo.addColorStop(0, 'rgba(' + P.glow + ',' + (0.40 * glow).toFixed(3) + ')');
  halo.addColorStop(0.55, 'rgba(' + P.glow + ',' + (0.16 * glow).toFixed(3) + ')');
  halo.addColorStop(1, 'rgba(' + P.glow + ',0)');
  ctx.fillStyle = halo; ctx.fillRect(-240, -330, 480, 330);

  // ① 屋顶四角：每侧两枚月牙弯角（外侧大、内侧小）
  //    画在最底层 —— 后面的宝珠 / 飞檐 / 斗拱会压在它上面，
  //    所以角看起来是从屋顶后面长出来的，根部不会悬空。
  //    参数：根部 A(ax,ay)、角长 len、尖端内收 tilt、中段外凸 bend（垂直弦方向的鼓出量）、中段厚度 th
  //    由这 4 个量反推两条二次贝塞尔的控制点：外鼓 bend、内鼓 bend-th，两端共用端点 → 自然收尖
  //    根部 ay 故意压得很低（低于檐口、甚至落到龛身里），让角的**下半段整个被屋顶挡住**：
  //    露出高度 = 尖端 y 减去檐口上沿。外角檐口在 -226、内角在 -239，
  //    现在两枚都只露出约原来的一半（外 59 / 内 46），齐平在 y ≈ -285。
  const horns = [
    { ax: 83, ay: -141, len: 144, tilt: 3,  bend: 74, th: 30 },   // 外侧（大）：尖端 y ≈ -285，露出 59
    { ax: 46, ay: -182, len: 104, tilt: 14, bend: 48, th: 20 }    // 内侧（小）：尖端 y ≈ -285，露出 46
  ];
  for (const sg of [-1, 1]) {
    for (const h of horns) {
      const A = { x: sg * h.ax, y: h.ay };
      const tl = Math.min(h.tilt, h.len * 0.92);                  // 内收不能超过角长
      const T = { x: sg * (h.ax - tl), y: h.ay - Math.sqrt(h.len * h.len - tl * tl) };
      const mx = (A.x + T.x) / 2, my = (A.y + T.y) / 2;
      const dx = T.x - A.x, dy = T.y - A.y, L = Math.hypot(dx, dy) || 1;
      // 弦的单位法线，翻转成"指向外侧"，保证月牙是往外鼓的
      let nx = -dy / L, ny = dx / L;
      if (nx * sg < 0) { nx = -nx; ny = -ny; }
      const ox = mx + 2 * h.bend * nx,                oy = my + 2 * h.bend * ny;                  // 外弧
      const ix = mx + 2 * (h.bend - h.th) * nx,       iy = my + 2 * (h.bend - h.th) * ny;         // 内弧
      ctx.fillStyle = P.horn;
      ctx.beginPath();
      ctx.moveTo(A.x, A.y);
      ctx.quadraticCurveTo(ox, oy, T.x, T.y);   // 外缘
      ctx.quadraticCurveTo(ix, iy, A.x, A.y);   // 内缘，回到根部
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = P.edge; ctx.lineWidth = 2.4;   // 外缘：暗红描边
      ctx.beginPath();
      ctx.moveTo(A.x, A.y);
      ctx.quadraticCurveTo(ox, oy, T.x, T.y);
      ctx.stroke();
      ctx.strokeStyle = P.gold || SHRINE_PAL.gold; ctx.lineWidth = 1.8;   // 内缘：金色反光
      ctx.beginPath();
      ctx.moveTo(A.x, A.y);
      ctx.quadraticCurveTo(ix, iy, T.x, T.y);
      ctx.stroke();
    }
  }
  // ② 顶端宝珠
  ctx.fillStyle = '#0d3a2e';
  ctx.beginPath(); ctx.arc(0, -252, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3fd6a8';
  ctx.beginPath(); ctx.arc(0, -252, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(196,255,236,.92)';
  ctx.beginPath(); ctx.arc(-2.6, -255, 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2aa38c';
  ctx.beginPath(); ctx.arc(-24, -246, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(24, -246, 4.5, 0, Math.PI * 2); ctx.fill();
  // ③ 单层大飞檐
  //    半宽必须够：月牙角下移之后，它最宽的那一点在 (x≈155, y≈-214.5)，
  //    而檐口高度就是 -212 —— 屋檐窄于这个位置，"下半截"就会从屋顶两侧探出来变成一团黑。
  //    半宽 174 时檐口上沿在该处是 -216.3，留了约 1.8px 余量。参考图里屋檐本来就远远宽过角。
  ctx.fillStyle = P.edge;
  ctx.beginPath();
  ctx.moveTo(-42, -240); ctx.lineTo(42, -240);
  ctx.lineTo(174, -212); ctx.lineTo(-174, -212);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(174, -212); ctx.lineTo(204, -230); ctx.lineTo(180, -210); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-174, -212); ctx.lineTo(-204, -230); ctx.lineTo(-180, -210); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.34)'; ctx.lineWidth = 2;
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath(); ctx.moveTo(i * 5, -240); ctx.lineTo(i * 21, -212); ctx.stroke();
  }
  // 檐下实心衬底：飞檐下沿(-212)到斗拱上沿(-204)之间原本有条缝，
  // 月牙角的根部会从缝里、以及斗拱/瓦当的间隙里露出来。
  // 先铺一整条暗色底衬（角画在最底层，所以这条就能把角根压住），
  // 再叠瓦当和斗拱 —— 它们盖在底衬上，底衬只从间隙里透出来当阴影。
  ctx.fillStyle = P.dark; ctx.fillRect(-174, -212, 348, 20);
  ctx.fillStyle = P.lit; ctx.fillRect(-174, -214, 348, 4);
  ctx.fillStyle = '#ffb066';
  for (let i = -8; i <= 8; i++) ctx.fillRect(i * 22 - 4.5, -210, 9, 7);
  // ④ 檐下斗拱
  ctx.fillStyle = P.edge;
  for (let i = -6; i <= 6; i++) ctx.fillRect(i * 26 - 8, -204, 16, 12);
  ctx.fillStyle = P.lit;
  for (let i = -6; i <= 6; i++) ctx.fillRect(i * 26 - 8, -204, 16, 3);
  // ⑤ 龛身 + 两根朱红大柱
  ctx.fillStyle = P.dark; ctx.fillRect(-98, -192, 196, 156);
  ctx.fillStyle = P.edge;
  ctx.fillRect(-100, -196, 24, 196); ctx.fillRect(76, -196, 24, 196);
  ctx.fillStyle = P.lit;
  ctx.fillRect(-100, -196, 24, 5); ctx.fillRect(76, -196, 24, 5);
  // ⑥ 龛心的巨口
  ctx.fillStyle = '#060101';
  ctx.beginPath();
  ctx.moveTo(-60, -76);
  ctx.quadraticCurveTo(-74, -130, -56, -166);
  ctx.quadraticCurveTo(-28, -190, 0, -190);
  ctx.quadraticCurveTo(28, -190, 56, -166);
  ctx.quadraticCurveTo(74, -130, 60, -76);
  ctx.quadraticCurveTo(0, -62, -60, -76);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = P.lit; ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-60, -76);
  ctx.quadraticCurveTo(-74, -130, -56, -166);
  ctx.quadraticCurveTo(-28, -190, 0, -190);
  ctx.quadraticCurveTo(28, -190, 56, -166);
  ctx.quadraticCurveTo(74, -130, 60, -76);
  ctx.stroke();
  // 口腔
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.ellipse(0, -132, 44, 48, 0, 0, Math.PI * 2); ctx.fill();
  // 上颚牙
  ctx.fillStyle = P.bone;
  for (let i = 0; i < 11; i++) {
    const fx = (i - 5) / 5;
    const x = fx * 44, y = -170 + fx * fx * 12 + Math.sin(frame * 0.05 + i) * 0.6;
    const h = 15 - Math.abs(fx) * 5;
    ctx.beginPath();
    ctx.moveTo(x - 4.6, y); ctx.lineTo(x + 4.6, y);
    ctx.lineTo(x + 1.4, y + h); ctx.lineTo(x - 1.4, y + h);
    ctx.closePath(); ctx.fill();
  }
  // 下颚牙
  for (let i = 0; i < 9; i++) {
    const fx = (i - 4) / 4;
    const x = fx * 40, y = -100 - fx * fx * 10;
    const h = 13 - Math.abs(fx) * 4;
    ctx.beginPath();
    ctx.moveTo(x - 4.2, y); ctx.lineTo(x + 4.2, y);
    ctx.lineTo(x + 1.4, y - h); ctx.lineTo(x - 1.4, y - h);
    ctx.closePath(); ctx.fill();
  }
  // 口腔深处的微光
  ctx.fillStyle = 'rgba(' + P.glow + ',' + (0.30 + 0.35 * pulse).toFixed(3) + ')';
  ctx.beginPath(); ctx.arc(0, -140, 9 + pulse * 2, 0, Math.PI * 2); ctx.fill();
  // ⑦ 巨口两侧的卷曲装饰
  ctx.strokeStyle = P.lit; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (const sg of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sg * 68, -176);
    ctx.quadraticCurveTo(sg * 90, -158, sg * 74, -134);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sg * 70, -128);
    ctx.quadraticCurveTo(sg * 92, -110, sg * 76, -84);
    ctx.stroke();
  }
  // ⑨ 底座
  ctx.fillStyle = P.dark; ctx.fillRect(-114, -40, 228, 40);
  ctx.fillStyle = P.lit;
  for (let i = -6; i <= 6; i++) ctx.fillRect(i * 17 - 5, -34, 10, 12);
  ctx.fillStyle = P.edge; ctx.fillRect(-120, -8, 240, 8);
  ctx.globalAlpha = baseA;
}
function drawShrineDomain(d) {
  const dur = d.dur || 520;
  const p = Math.min(1, d.t / dur);
  const cx = W / 2;
  const rise = p < SHRINE_PH_RISE ? p / SHRINE_PH_RISE : 1;
  const ke = rise >= 1 ? 1 : rise * rise * (3 - 2 * rise);

  let fade = 1;
  if (p < SHRINE_PH_RISE) fade = Math.min(1, rise * 1.25);
  else if (p > SHRINE_PH_END) fade = Math.max(0, 1 - (p - SHRINE_PH_END) / (1 - SHRINE_PH_END));
  // 崩坏中：用碎裂进度驱动淡出，神龛定格在升起状态
  if (d.collapsing) { const cf = Math.min(1, (d.collapseT || 0) / SHRINE_COLLAPSE_DUR); fade = Math.max(0, 1 - cf); }
  if (fade <= 0.01) return;

  // ① 暗红天幕 + 水面底色（静态，预烘）
  shrineBlit(shrineBake('sky', b => {
    const g = b.createLinearGradient(0, 0, 0, WATER_Y);
    g.addColorStop(0, 'rgba(88,9,6,.95)');
    g.addColorStop(0.5, 'rgba(126,18,9,.93)');
    g.addColorStop(1, 'rgba(64,8,5,.95)');
    b.fillStyle = g; b.fillRect(0, 0, W, WATER_Y);
    const r = b.createRadialGradient(W / 2, WATER_Y - 90, 30, W / 2, WATER_Y - 90, 560);
    r.addColorStop(0, 'rgba(232,72,30,.38)');
    r.addColorStop(0.5, 'rgba(150,26,12,.18)');
    r.addColorStop(1, 'rgba(20,2,2,.42)');
    b.fillStyle = r; b.fillRect(0, 0, W, WATER_Y);
    const wg = b.createLinearGradient(0, WATER_Y, 0, H);
    wg.addColorStop(0, 'rgba(12,60,62,.88)');
    wg.addColorStop(0.38, 'rgba(6,32,38,.94)');
    wg.addColorStop(1, 'rgba(2,10,16,.97)');
    b.fillStyle = wg; b.fillRect(0, WATER_Y, W, H - WATER_Y);
  }), fade);

  // ② 血云：横向流动的暗红波纹
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, WATER_Y); ctx.clip();
  ctx.globalAlpha = fade;
  for (let i = 0; i < 7; i++) {
    const yy = 26 + i * 58, amp = 12 + i * 3;
    const ph = frame * (0.004 + i * 0.001) + i * 1.7;
    ctx.strokeStyle = 'rgba(' + (150 + i * 14) + ',' + (24 + i * 4) + ',' + (14 + i * 2) + ',' + (0.10 + i * 0.015).toFixed(3) + ')';
    ctx.lineWidth = 24 - i * 2;
    ctx.beginPath();
    for (let x = -20; x <= W + 20; x += 60) {
      const y = yy + Math.sin(x * 0.006 + ph) * amp + Math.sin(x * 0.017 + ph * 1.6) * amp * 0.4;
      if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // 神龛纵向位移：从水下升起 / 收尾时沉回去
  let offY = 0;
  if (p < SHRINE_PH_RISE) offY = (1 - ke) * (SHRINE_TOP + 30);
  else if (p > SHRINE_PH_END) offY = ((p - SHRINE_PH_END) / (1 - SHRINE_PH_END)) * (SHRINE_TOP + 30);
  if (d.collapsing) offY = 0;   // 崩坏时定格在升起位置，不沉回水里
  const alpha = Math.min(1, fade * 1.1);

  // ③ 神龛本体（只画水面线以上 → 像是从水里顶出来）
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, WATER_Y + 2); ctx.clip();
  ctx.translate(cx, WATER_Y + offY);
  ctx.scale(SHRINE_SCALE, SHRINE_SCALE);
  drawShrineBody(alpha, 0.45 + 0.55 * ke, SHRINE_PAL);
  ctx.restore();

  // ④ 水面：竖直青色光柱 + 横向波纹 + 水线高光
  ctx.save();
  ctx.globalAlpha = fade;
  for (const bx of [186, 774]) {
    const pg = ctx.createLinearGradient(bx - 44, 0, bx + 44, 0);
    pg.addColorStop(0, 'rgba(70,200,220,0)');
    pg.addColorStop(0.5, 'rgba(110,235,245,.26)');
    pg.addColorStop(1, 'rgba(70,200,220,0)');
    ctx.fillStyle = pg; ctx.fillRect(bx - 44, WATER_Y - 40, 88, H - WATER_Y + 40);
  }
  ctx.strokeStyle = 'rgba(130,235,240,.18)'; ctx.lineWidth = 1.4;
  if (ctx.device) ctx.submit([0,WATER_Y,W,H-WATER_Y],ctx.strokeStyle,[14,0,0,0],null,undefined,[frame,WATER_Y,(H-WATER_Y)/5,0]);
  else for (let i = 0; i < 5; i++) {
    const yy = WATER_Y + 8 + i * (H - WATER_Y) / 5;
    const off = Math.sin(frame * 0.02 + i) * 18;
    ctx.beginPath();
    for (let x = -20; x <= W + 20; x += 80) {
      const y2 = yy + Math.sin(x * 0.012 + frame * 0.03 + i) * 3;
      if (x === -20) ctx.moveTo(x + off, y2); else ctx.lineTo(x + off, y2);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(190,255,255,.28)'; ctx.fillRect(0, WATER_Y - 1, W, 2);
  ctx.restore();

  // ⑤ 升起期：水面破开的裂口 + 迸出的水花骨屑
  const dust = shrineDust();
  if (p < SHRINE_PH_RISE) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,150,90,' + (0.8 * (1 - ke * 0.45)).toFixed(3) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - 190, WATER_Y + 2); ctx.lineTo(cx + 190, WATER_Y + 2); ctx.stroke();
    for (let i = 0; i < 18; i++) {
      const dd = dust[i];
      const px = cx + (dd.x - cx) * (0.2 + rise * 1.4);
      const py = WATER_Y - rise * (50 + dd.sp * 60) + Math.sin(frame * 0.2 + i) * 6;
      ctx.fillStyle = 'rgba(200,246,248,' + (dd.a * (1 - rise)).toFixed(3) + ')';
      ctx.fillRect(px, py, dd.s, dd.s);
    }
    ctx.restore();
  } else if (fade > 0.05) {
    // 常驻：缓缓飘落的骨屑
    ctx.save();
    for (const dd of dust) {
      const y = (dd.y0 + frame * dd.sp * 0.55) % (H + 40) - 20;
      const x = dd.x + Math.sin(frame * 0.012 + dd.sw) * 14;
      ctx.fillStyle = 'rgba(217,208,192,' + (dd.a * 0.5 * fade).toFixed(3) + ')';
      ctx.fillRect(x, y, dd.s, dd.s * 1.6);
    }
    ctx.restore();
  }
  // 崩坏：放射状裂痕 + 坠落碎块（领域被顶碎的瞬间）
  if (d.collapsing) {
    const cf = Math.min(1, (d.collapseT || 0) / SHRINE_COLLAPSE_DUR);
    const cxk = W / 2, cyk = WATER_Y - 30;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - cf);
    ctx.strokeStyle = 'rgba(255,238,225,0.9)';
    ctx.lineWidth = 2 + 3 * cf;
    const n = 9;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + cf * 0.6;
      const r0 = 30, r1 = 60 + cf * 560;
      ctx.beginPath();
      let px = cxk + Math.cos(ang) * r0, py = cyk + Math.sin(ang) * r0;
      ctx.moveTo(px, py);
      const segs = 5;
      for (let k = 1; k <= segs; k++) {
        const rr = r0 + (r1 - r0) * (k / segs);
        const j = (k % 2 ? 1 : -1) * 20 * cf;
        px = cxk + Math.cos(ang) * rr + Math.cos(ang + Math.PI / 2) * j;
        py = cyk + Math.sin(ang) * rr + Math.sin(ang + Math.PI / 2) * j;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,120,70,' + (0.55 * (1 - cf)).toFixed(3) + ')';
    for (let i = 0; i < 16; i++) {
      const x = cxk + Math.cos(i * 2.39) * (50 + i * 28);
      const y = cyk + Math.sin(i * 1.7) * (30 + i * 18) + cf * cf * 230;
      ctx.fillRect(x, y, 6 + (i % 4), 6 + (i % 4));
    }
    ctx.restore();
  }
}

// ---------- 日车宽见：领域展开 · 诛伏赐死（法庭景象 + 审判者） ----------
// 审判者（Judgeman）：形似「天平」的式神 —— 中央一具天平，配一张女性化面具、双眼以线缝合。
// 原作中判处死刑时，它会强行睁开缝住的眼睛、流下血泪。
