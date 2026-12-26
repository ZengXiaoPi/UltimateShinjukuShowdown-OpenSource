/* ---------------- 夏油杰：绘制 ---------------- */
function gtColorOf(u, a) { return 'rgba(180,156,255,' + a + ')'; }

function drawGtUnits() {
  if (!gtUnits.length) return;
  for (const u of gtUnits) {
    ctx.save();
    if (u.kind === 'vortex') drawGtVortex(u);
    else if (u.kind === 'ripper') drawGtRipper(u);
    else if (u.kind === 'dragon') { drawGtDragonGhost(u); drawGtDragon(u); }
    else if (u.kind === 'laser') drawGtLaser(u);
    ctx.restore();
  }
}
// 红色版龙皮：把整张贴图染成纯红（alpha 形状原样保留），给「重影」用。
// 比每帧套 ctx.filter 便宜得多，颜色也准 —— filter 的 sepia+hue-rotate 在 Edge 上会偏成黄绿。
function gtDragonRedTex(T) {
  if (T.redCv) return T.redCv;
  const c = document.createElement('canvas');
  c.width = T.cv.width; c.height = T.cv.height;
  const g = c.getContext('2d');
  g.drawImage(T.cv, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#ff3524';
  g.fillRect(0, 0, c.width, c.height);
  T.redCv = c;
  return c;
}
// 百鬼夜行：虹龙身后拖出几道「它自己」的红色重影 —— 不描轮廓，直接用红色版的同一张皮
// 再画几遍，透明度按新旧递减。形状完全等于本体。
function drawGtDragonGhost(u) {
  const gs = u.ghost;
  if (!gs || !gs.length) return;
  const T = gtDragonTexBuild();
  const fade = (u.ghostFade == null ? 1 : u.ghostFade);
  if (fade <= 0) return;
  const red={...T,cv:gtDragonRedTex(T)};
  const last = gs.length - 1;
  // 采样 6 份（12 帧），往回每隔 2 份取一格画 3 道 —— 拖尾压在一个身位以内，不要拖太长
  let drawn = 0;
  for (let gi = last; gi >= 0 && drawn < 3; gi -= 2) {
    const F = gs[gi];
    const k = last > 0 ? gi / last : 1;             // 越新越实
    drawn++;
    const ghost={...u,segs:F.segs,faceDir:F.flip?1:-1};
    ctx.save();
    ctx.globalAlpha = (0.16 + 0.34 * k) * fade;
    drawGtDragon(ghost,red);
    ctx.restore();
  }
}

// —— 漩涡（B 版）：一颗沉重的黑球 + 一圈手刷的灰蓝毛边 + 中心紧卷的小涡 ——
// 球体：轮廓带轻微不规则起伏，径向渐变极暗（只靠边亮一丝），这样才是个球，而不是一块色斑
function gvInkSphere(c, R, seed) {
  c.beginPath();
  const N = 72;
  for (let j = 0; j <= N; j++) {
    const a = j / N * Math.PI * 2;
    const r = R * (1 + 0.032 * Math.sin(3 * a + seed) + 0.022 * Math.sin(5 * a + seed * 1.9)
                     + 0.016 * Math.sin(7 * a + seed * 0.7));
    const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.965;
    if (j === 0) c.moveTo(x, y); else c.lineTo(x, y);
  }
  c.closePath();
  const g = c.createRadialGradient(-R * 0.12, -R * 0.16, R * 0.08, 0, 0, R * 1.02);
  g.addColorStop(0, '#020308');
  g.addColorStop(0.68, '#04060c');
  g.addColorStop(1, '#0a0d14');
  c.fillStyle = g;
  c.fill();
}
// 粗细随角度起伏的烟环：填一条带子，不做描边
function gvSmokeRing(c, spin, r0, w0, color, seed, rough) {
  c.fillStyle = color;
  c.beginPath();
  const N = 74;
  const wAt = a => {
    const q = a - spin;
    return w0 * (1 + rough * (0.55 * Math.sin(3 * q + seed) + 0.3 * Math.sin(5 * q + seed * 2.3)
                              + 0.18 * Math.sin(8 * q + seed * 1.7)));
  };
  for (let j = 0; j <= N; j++) {
    const a = j / N * Math.PI * 2, r = r0 + wAt(a);
    if (j === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r * 0.965);
    else c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.965);
  }
  for (let j = N; j >= 0; j--) {
    const a = j / N * Math.PI * 2, r = r0 - wAt(a);
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.965);
  }
  c.closePath();
  c.fill();
}
// 手刷感的毛边：一圈叠八条长短、粗细、浓淡都不同的弧 —— 像刷出来的，不像描出来的
function gvBrushRing(c, spin, R, seed, k) {
  c.lineCap = 'round';
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a0 = spin + i * (Math.PI * 2 / n) + Math.sin(i * 3.1 + seed) * 0.42;
    const len = 0.5 + ((i * 37) % 100) / 100 * 0.95;
    const rr = R * (0.885 + Math.sin(i * 2.3 + seed) * 0.022);
    const lw = R * (0.048 + ((i * 53) % 100) / 100 * 0.06);
    const al = (0.20 + ((i * 71) % 100) / 100 * 0.46) * k;
    c.strokeStyle = 'rgba(88,96,116,' + al.toFixed(3) + ')';
    c.lineWidth = lw;
    c.beginPath(); c.arc(0, 0, rr, a0, a0 + len); c.stroke();
  }
}
// 中心紧卷的小螺旋：由粗到细的一段，反向转（转速约是外环的三倍）
function gvCoreSwirl(c, spin, R, color) {
  c.lineCap = 'round';
  const segs = 4;
  for (let seg = 0; seg < segs; seg++) {
    const q0 = seg / segs, q1 = (seg + 1) / segs;
    c.strokeStyle = color + (0.54 * (1 - q0 * 0.5)).toFixed(3) + ')';
    c.lineWidth = 2.8 * (1 - q0 * 0.66);
    c.beginPath();
    for (let j = 0; j <= 9; j++) {
      const q = q0 + (q1 - q0) * (j / 9);
      const a = spin + q * Math.PI * 2 * 1.75, r = 0.8 + q * R;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (j === 0 && seg === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.stroke();
  }
}
// 边上飘的碎屑（跟着环慢慢走，不像随机噪点）
function gvFlecks(c, spin, R, n) {
  for (let i = 0; i < n; i++) {
    const a = -spin * 0.7 + i * 1.9;
    const r = R * (1.06 + ((i * 7) % 5) * 0.055);
    c.fillStyle = 'rgba(6,8,14,' + (0.55 + (i % 3) * 0.12) + ')';
    c.beginPath();
    c.ellipse(Math.cos(a) * r, Math.sin(a) * r * 0.965,
              1.3 + (i % 3) * 0.6, 1.1 + (i % 3) * 0.5, 0, 0, Math.PI * 2);
    c.fill();
  }
}

// ---- 夏油杰普攻 · 蜈蚣群（纯绘制）----
// 出手那一下，身后的地板上才张开一个黑色漩涡；三条红色蜈蚣从里面探出来、一律朝前，
// 随机一条顺着「漩涡 → 身后拱起 → 身前」的曲线刺出去。
// 命中判定在 tickSlashes 的 punch 分支（靠 sl.r / sl.ry 指定），这里只负责画。
const CENTI_REST = [                       // 另外两条待命的姿态：尾根偏移 / 拱高 / 头前伸 / 头离地
  { ox: -12, peak: 96,  hx: 152, hy: 42, sc: 0.92 },
  { ox: 10,  peak: 142, hx: 122, hy: 122, sc: 1.00 },
];
// 三次贝塞尔采样
function centiBez(P, M) {
  const out = [];
  for (let i = 0; i <= M; i++) {
    const u = i / M, m = 1 - u;
    out.push({
      x: m * m * m * P[0][0] + 3 * m * m * u * P[1][0] + 3 * m * u * u * P[2][0] + u * u * u * P[3][0],
      y: m * m * m * P[0][1] + 3 * m * m * u * P[1][1] + 3 * m * u * u * P[2][1] + u * u * u * P[3][1],
    });
  }
  return out;
}
// 等距重采样：贝塞尔上的点疏密不一，节纹和足要均匀就得先拉直
function centiResample(pts, n) {
  const lens = [0];
  for (let i = 1; i < pts.length; i++) {
    lens.push(lens[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  }
  const total = lens[lens.length - 1] || 1;
  const out = [];
  let j = 1;
  for (let i = 0; i < n; i++) {
    const target = total * (i / (n - 1));
    while (j < lens.length - 1 && lens[j] < target) j++;
    const seg = (lens[j] - lens[j - 1]) || 1;
    const a = Math.min(1, Math.max(0, (target - lens[j - 1]) / seg));
    out.push({
      x: pts[j - 1].x + (pts[j].x - pts[j - 1].x) * a,
      y: pts[j - 1].y + (pts[j].y - pts[j - 1].y) * a,
    });
  }
  return out;
}
// 0~1 平滑：两端导数为 0，钻出和收回都不会「一顿一顿」
function centiSmooth(x) {
  x = x < 0 ? 0 : x > 1 ? 1 : x;
  return x * x * (3 - 2 * x);
}
// 待命那条：从漩涡里钻出来，拱一下再向前伸，头始终朝前
function centiRestPts(px, py, f, i, t, shrink) {
  const R = CENTI_REST[i % CENTI_REST.length];
  const s = 1 - 0.88 * (shrink || 0);            // shrink=1 时几乎全部缩回漩涡里
  const sway = Math.sin(t * 0.055 + i * 1.9) * 6;
  const lift = Math.sin(t * 0.043 + i * 2.7) * 4;
  const P = [
    [px + f * R.ox, py + 2],
    [px + f * (R.ox + 22), GROUND - R.peak * 1.02],
    [px + f * (R.hx * 0.70) + f * sway * 0.5, GROUND - (R.peak * 0.30 + R.hy * 0.70)],
    [px + f * R.hx + f * sway, GROUND - R.hy + lift],
  ];
  // 以尾根为原点等比收放，形状不变、只是往洞里缩
  const bx = P[0][0], by = P[0][1];
  const Q = P.map((q, j) => j === 0 ? q : [bx + (q[0] - bx) * s, by + (q[1] - by) * s]);
  return centiResample(centiBez(Q, 30), 26);
}
// 出击那条：从漩涡里窜出，按 k 截断弧长（k=0 还在洞里，k=1 尖端到 reach）
function centiStrikePts(gx, sy, f, k, t, tip) {
  const px = gx - f * GETO_CENTI.back, py = GROUND - 4;
  const P = [
    [px + f * 8, py + 2],
    [px + f * 32, py - 116],
    [gx + f * (GETO_CENTI.reach * 0.382 + (tip || 0) * 0.6), sy - 18],   // 0.382 = 旧 58/152，reach 变长时形状等比拉伸
    [gx + f * (GETO_CENTI.reach + (tip || 0)), sy],   // tip：刺到底时甩出去的那一点过冲
  ];
  const M = 56;
  const samp = centiBez(P, M);
  // 第二遍：沿法线叠一点起伏 —— 中段最明显、两端归零，尖端位置不受影响
  for (let i = 1; i < M; i++) {
    const a = samp[i - 1], b = samp[i + 1];
    let nx = -(b.y - a.y), ny = b.x - a.x;
    const nl = Math.hypot(nx, ny) || 1;
    const u = i / M;
    const wob = Math.sin(u * 8.4 - (t || 0) * 0.75) * 5.2 * Math.sin(Math.PI * u);
    samp[i].x += (nx / nl) * wob;
    samp[i].y += (ny / nl) * wob;
  }
  let total = 0;
  for (let i = 1; i <= M; i++) total += Math.hypot(samp[i].x - samp[i - 1].x, samp[i].y - samp[i - 1].y);
  const want = total * k;
  const cut = [samp[0]];
  let run = 0;
  for (let i = 1; i <= M; i++) {
    const seg = Math.hypot(samp[i].x - samp[i - 1].x, samp[i].y - samp[i - 1].y);
    if (run + seg >= want) {
      const a = (want - run) / (seg || 1);
      cut.push({ x: samp[i - 1].x + (samp[i].x - samp[i - 1].x) * a,
                 y: samp[i - 1].y + (samp[i].y - samp[i - 1].y) * a });
      break;
    }
    run += seg;
    cut.push(samp[i]);
  }
  // 节数随长度走，窜出去的过程中每节宽度不变、只是多长出来几节。
  // ★ 必须按「弧长 / 8.8px」算点数：写死 34 的话 reach 从 152 拉到 228 后节距被拉长 50%，
  //   甲片会稀掉、整条像根棍子（旧 152 时弧长≈300 → 300/8.8 ≈ 34，等价）。
  return centiResample(cut, Math.max(2, Math.round(total * k / 8.8)));
}
// 画一条蜈蚣：pts 起点是尾（漩涡里）、终点是头（朝前）
function centiDraw(pts, scale, alpha) {
  const n = pts.length;
  if (n < 2 || alpha <= 0.01) return;
  // 法线 + 切线（切线指向头）
  const nr = [], tg = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    let nx = -(b.y - a.y), ny = b.x - a.x;
    const nl = Math.hypot(nx, ny) || 1;
    nr.push([nx / nl, ny / nl]);
    let tx = b.x - a.x, ty = b.y - a.y;
    const tl = Math.hypot(tx, ty) || 1;
    tg.push([tx / tl, ty / tl]);
  }
  // 体宽：尾细 → 中段最粗 → 头前收细
  const R0 = 9.3 * scale;
  const rad = (i) => {
    const u = i / (n - 1);
    return R0 * (0.44 + 0.56 * Math.sin(Math.PI * (0.18 + u * 0.72)))
             * (0.95 + 0.05 * Math.sin(u * 11));
  };
  const bodyPath = () => {
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const r = rad(i), X = pts[i].x + nr[i][0] * r, Y = pts[i].y + nr[i][1] * r;
      if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
    }
    for (let i = n - 1; i >= 0; i--) {
      const r = rad(i);
      ctx.lineTo(pts[i].x - nr[i][0] * r, pts[i].y - nr[i][1] * r);
    }
    ctx.closePath();
  };

  ctx.save();
  ctx.globalAlpha = alpha;

  // ① 足：一节一对，先画在身体后面（外撇 → 折一下再往后蹬）
  ctx.strokeStyle = 'rgba(178,58,46,.92)';
  ctx.lineWidth = 1.25 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 1; i < n - 1; i++) {
    const p = pts[i], nx = nr[i][0], ny = nr[i][1], tx = tg[i][0], ty = tg[i][1];
    const r = rad(i) * 0.82;
    const L = (4.6 + 0.7 * Math.sin(i * 1.7)) * scale;
    for (const sgn of [1, -1]) {
      const bx = p.x + nx * r * sgn, by = p.y + ny * r * sgn;
      const mx = bx + (nx * sgn * 1.10 - tx * 0.30) * L;
      const my = by + (ny * sgn * 1.10 - ty * 0.30) * L;
      ctx.moveTo(bx, by);
      ctx.lineTo(mx, my);
      ctx.lineTo(mx - tx * L * 0.55 + nx * sgn * L * 0.12, my - ty * L * 0.55 + ny * sgn * L * 0.12);
    }
  }
  ctx.stroke();

  // ② 身体：暗红到亮红，带一点红色辉光才压得住夜色
  ctx.shadowColor = 'rgba(196,42,32,.45)';
  ctx.shadowBlur = 9;
  bodyPath();
  const grd = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[n - 1].x, pts[n - 1].y);
  grd.addColorStop(0, '#3a090b');
  grd.addColorStop(0.42, '#8e1b1a');
  grd.addColorStop(1, '#d64a3a');
  ctx.fillStyle = grd;
  ctx.fill();
  ctx.shadowBlur = 0;
  bodyPath();
  ctx.strokeStyle = 'rgba(255,168,142,.32)';
  ctx.lineWidth = 1.4 * scale;
  ctx.stroke();

  // ③ 甲片：一节一道弧形分界，向尾部微弯
  ctx.strokeStyle = 'rgba(36,4,6,.50)';
  ctx.lineWidth = 1.15 * scale;
  ctx.beginPath();
  for (let i = 1; i < n; i++) {
    const r = rad(i) * 0.94;
    const ax = pts[i].x + nr[i][0] * r, ay = pts[i].y + nr[i][1] * r;
    const bx2 = pts[i].x - nr[i][0] * r, by2 = pts[i].y - nr[i][1] * r;
    const cx = pts[i].x - tg[i][0] * r * 0.45, cy = pts[i].y - tg[i][1] * r * 0.45;
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(cx, cy, bx2, by2);
  }
  ctx.stroke();

  // ④ 背脊高光：让圆柱感出来
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const r = rad(i) * 0.46;
    const X = pts[i].x - nr[i][0] * r, Y = pts[i].y - nr[i][1] * r;
    if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
  }
  ctx.strokeStyle = 'rgba(255,214,190,.34)';
  ctx.lineWidth = 1.6 * scale;
  ctx.stroke();

  // ⑤ 头：扁圆，沿身体方向；两根长触角 + 一对小颚
  const hp = pts[n - 1], hn = nr[n - 1], ht = tg[n - 1];
  const ang = Math.atan2(ht[1], ht[0]);
  const hr = 7.3 * scale;
  ctx.beginPath();
  ctx.ellipse(hp.x, hp.y, hr * 1.32, hr, ang, 0, Math.PI * 2);
  const hg = ctx.createLinearGradient(hp.x - ht[0] * hr, hp.y - ht[1] * hr, hp.x + ht[0] * hr, hp.y + ht[1] * hr);
  hg.addColorStop(0, '#8e1b1a');
  hg.addColorStop(1, '#e2604a');
  ctx.fillStyle = hg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,186,160,.55)';
  ctx.lineWidth = 1.1 * scale;
  ctx.stroke();

  // 触角：先向外撇再往前收，末端更细
  ctx.strokeStyle = 'rgba(255,150,124,.72)';
  ctx.lineWidth = 1.15 * scale;
  ctx.lineCap = 'round';
  for (const sgn of [1, -1]) {
    const a0x = hp.x + ht[0] * hr * 0.95 + hn[0] * sgn * hr * 0.30;
    const a0y = hp.y + ht[1] * hr * 0.95 + hn[1] * sgn * hr * 0.30;
    ctx.beginPath();
    ctx.moveTo(a0x, a0y);
    ctx.quadraticCurveTo(
      a0x + ht[0] * hr * 1.5 + hn[0] * sgn * hr * 0.95,
      a0y + ht[1] * hr * 1.5 + hn[1] * sgn * hr * 0.95,
      a0x + ht[0] * hr * 3.2 + hn[0] * sgn * hr * 1.05,
      a0y + ht[1] * hr * 3.2 + hn[1] * sgn * hr * 1.05);
    ctx.stroke();
  }
  // 颚：两枚朝前的小钩
  ctx.strokeStyle = 'rgba(48,7,9,.85)';
  ctx.lineWidth = 1.5 * scale;
  for (const sgn of [1, -1]) {
    const mx0 = hp.x + ht[0] * hr * 0.85 + hn[0] * sgn * hr * 0.34;
    const my0 = hp.y + ht[1] * hr * 0.85 + hn[1] * sgn * hr * 0.34;
    ctx.beginPath();
    ctx.moveTo(mx0, my0);
    ctx.quadraticCurveTo(
      mx0 + ht[0] * hr * 0.85, my0 + ht[1] * hr * 0.85,
      mx0 + ht[0] * hr * 1.05 - hn[0] * sgn * hr * 0.30,
      my0 + ht[1] * hr * 1.05 - hn[1] * sgn * hr * 0.30);
    ctx.stroke();
  }
  // 眼：深色眼窝里两点暖黄
  for (const sgn of [1, -1]) {
    const ex = hp.x + ht[0] * hr * 0.34 + hn[0] * sgn * hr * 0.52;
    const ey = hp.y + ht[1] * hr * 0.34 + hn[1] * sgn * hr * 0.52;
    ctx.beginPath();
    ctx.arc(ex, ey, 2.0 * scale, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(40,5,7,.85)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex, ey, 1.15 * scale, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,206,116,.95)';
    ctx.fill();
  }
  ctx.restore();
}
// 地板上的漩涡：压扁的黑色烟球 + 旋转刷丝 + 往上飘的烟气
function drawGetoCentiPortal(px, py, t, alpha) {
  if (alpha <= 0.01) return;
  const R = 53, br = 1 + Math.sin(t * 0.045) * 0.035;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(px, py);
  ctx.scale(1, 0.40);                         // 地面透视：压成椭圆
  // ① 外圈：把地板压黑
  const g0 = ctx.createRadialGradient(0, 0, R * 0.2, 0, 0, R * 1.36);
  g0.addColorStop(0, 'rgba(3,1,2,.95)');
  g0.addColorStop(0.52, 'rgba(16,3,6,.86)');
  g0.addColorStop(0.84, 'rgba(54,7,10,.40)');
  g0.addColorStop(1, 'rgba(70,10,10,0)');
  ctx.fillStyle = g0;
  ctx.beginPath(); ctx.arc(0, 0, R * 1.36, 0, Math.PI * 2); ctx.fill();
  // ② 涡身：轮廓带一点不规则的手感
  ctx.scale(br, br);
  const g1 = ctx.createRadialGradient(0, 0, 1, 0, 0, R);
  g1.addColorStop(0, 'rgba(0,0,0,.98)');
  g1.addColorStop(0.55, 'rgba(9,2,4,.97)');
  g1.addColorStop(0.88, 'rgba(30,4,7,.72)');
  g1.addColorStop(1, 'rgba(46,6,9,.10)');
  ctx.fillStyle = g1;
  ctx.beginPath();
  for (let i = 0; i <= 44; i++) {
    const a = i / 44 * Math.PI * 2;
    const rr = R * (1 + Math.sin(a * 3 + t * 0.012) * 0.055 + Math.sin(a * 5 - t * 0.021) * 0.035);
    const X = Math.cos(a) * rr, Y = Math.sin(a) * rr;
    if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
  }
  ctx.closePath(); ctx.fill();
  // ③ 旋转的刷丝
  for (let s2 = 0; s2 < 3; s2++) {
    const rr = R * (0.44 + s2 * 0.23);
    const dirn = (s2 % 2) ? -1 : 1;
    const a0 = t * (0.021 + s2 * 0.007) * dirn + s2 * 2.1;
    ctx.beginPath();
    ctx.arc(0, 0, rr, a0, a0 + Math.PI * 1.18);
    ctx.strokeStyle = 'rgba(120,24,24,' + (0.16 + s2 * 0.07) + ')';
    ctx.lineWidth = 3.4 - s2 * 0.7;
    ctx.stroke();
  }
  // ④ 涡心
  ctx.beginPath(); ctx.arc(0, 0, R * 0.21, 0, Math.PI * 2);
  ctx.fillStyle = '#000'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, R * 0.21, t * 0.065, t * 0.065 + Math.PI * 1.4);
  ctx.strokeStyle = 'rgba(200,58,44,.6)'; ctx.lineWidth = 2; ctx.stroke();
  // ⑤ 边缘一圈很淡的暗红辉光
  ctx.beginPath(); ctx.arc(0, 0, R * 1.04, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(196,50,38,.26)'; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.restore();

  // ⑥ 往上飘的烟丝与余烬（不压扁）
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const ph = i * 2.2;
    const k = (t * 0.012 + i * 0.33) % 1;
    const y0 = py - 6 - k * 76;
    const x0 = px + (i - 1) * 11;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 - 8, y0 - 16, x0 + Math.sin(t * 0.05 + ph) * 11, y0 - 32);
    ctx.strokeStyle = 'rgba(58,8,12,' + (0.30 * (1 - k) * alpha) + ')';
    ctx.lineWidth = 5 - k * 3;
    ctx.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const ph = i * 1.7;
    const k = (t * 0.007 + i * 0.37) % 1;
    ctx.globalAlpha = alpha * (1 - k) * 0.85;
    ctx.fillStyle = i === 1 ? '#ffb08a' : '#d9432f';
    ctx.beginPath();
    ctx.arc(px + Math.sin(t * 0.03 + ph) * 20, py - 6 - k * 62, 1.4 + (1 - k), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
// 出手那一下：地板漩涡 + 三条蜈蚣（两条探出来待命，一条刺出去）
// 时间轴（dur=28 帧 ≈ 0.47s）：张洞 1~4 → 钻出 4~11 → 刺击 11~16 → 悬停 16~18 → 收回 18~28
function drawGetoCentiSlash(sl) {
  const t = sl.t, dur = sl.dur, f = sl.dir, gx = sl.gx, sy = sl.sy;
  const px = gx - f * GETO_CENTI.back, py = GROUND - 4;
  const T_OUT = 4, T_FULL = 11, T_THRUST = 16, T_HOLD = 18;
  let k = 0, tip = 0;
  if (t <= T_OUT) k = 0;                                     // 先在洞里张洞，谁都还没出来
  else if (t < T_FULL) k = 0.36 * centiSmooth((t - T_OUT) / (T_FULL - T_OUT));   // 钻出：慢慢探头
  else if (t < T_THRUST) {                                   // 刺击：先加速后减速地捅到底
    const a = centiSmooth((t - T_FULL) / (T_THRUST - T_FULL));  // 不能用 ease-out：第一帧就跳 76px
    k = 0.36 + 0.64 * a;
    tip = 13 * Math.sin(Math.PI * a);                        // 甩出去再收回来的一点过冲
  } else if (t < T_HOLD) k = 1;
  else {                                                     // 收回：先慢后快，缩回洞里
    const a = (t - T_HOLD) / Math.max(1, dur - T_HOLD);
    k = 1 - a * a;
  }
  // 洞：开头 4 帧张开，最后 6 帧合上
  const door = Math.min(1, t / T_OUT) * (t > dur - 6 ? Math.max(0, 1 - (t - (dur - 6)) / 6) : 1);
  drawGetoCentiPortal(px, py, frame, door);
  // 另外两条：开打后一条接一条从洞里挤出来，收尾时跟着缩回去
  const sink = t > T_HOLD ? (t - T_HOLD) / Math.max(1, dur - T_HOLD) : 0;
  let j = 0;
  for (let i = 0; i < GETO_CENTI.tails; i++) {
    if (i === sl.idx) continue;
    const grow = Math.max(0, centiSmooth((t - (4 + j * 3)) / 8) - sink * sink);
    if (grow > 0.02) {
      centiDraw(centiRestPts(px, py, f, j, frame, 1 - grow),
                CENTI_REST[j % CENTI_REST.length].sc, Math.min(1, grow * 2.4));
    }
    j++;
  }
  if (k > 0.012) centiDraw(centiStrikePts(gx, sy, f, k, t, tip), 1.0, 1);
}
function drawGtVortex(u) {
  const k = Math.min(1, u.t / 10);                   // 无限持续：只做出场淡入
  if (k <= 0) return;
  ctx.save();
  ctx.translate(u.x, u.y);
  ctx.scale(1, 0.95);
  ctx.globalAlpha = k;
  const R = 27 * (0.88 + 0.12 * k) * (1 + 0.2 * (u.grow || 0));   // 百鬼夜行：整体 +20%（毛边/涡心/蓝光都跟着 R 走）
  // 球外一层极淡的灰雾：毛边到雾里慢慢散掉，不然外沿是一圈硬边
  const hz = ctx.createRadialGradient(0, 0, R * 0.86, 0, 0, R * 1.26);
  hz.addColorStop(0, 'rgba(96,104,124,.17)');
  hz.addColorStop(0.55, 'rgba(90,98,118,.07)');
  hz.addColorStop(1, 'rgba(90,98,118,0)');
  ctx.fillStyle = hz;
  ctx.beginPath(); ctx.arc(0, 0, R * 1.26, 0, Math.PI * 2); ctx.fill();
  gvInkSphere(ctx, R, 2.3);                                       // 球体
  gvSmokeRing(ctx, u.spin, R * 0.88, R * 0.12, 'rgba(74,82,100,.26)', 0.9, 0.7);
  gvBrushRing(ctx, u.spin, R, 0.9, 1.25);                         // 外缘厚毛边
  gvBrushRing(ctx, u.spin + 0.28, R * 0.97, 2.7, 0.55);           // 再撒一圈更外的淡须
  gvCoreSwirl(ctx, -u.spin * 3.2, R * 0.175, 'rgba(150,160,182,'); // 中心小涡
  gvFlecks(ctx, u.spin, R, 4);
  ctx.globalAlpha = 1;
  // 开火前 6 帧：球体前沿聚起一团蓝光（共鸣时按加快后的射速同步提前）
  const every = (u.owner && u.owner.gtResonT > 0) ? Math.round(GT.laserEvery / GT.resonSpd) : GT.laserEvery;
  const warm = 1 - Math.min(1, (every - u.shotT) / 6);
  if (warm > 0) {
    ctx.fillStyle = 'rgba(110,200,255,' + (0.5 * warm) + ')';
    ctx.beginPath(); ctx.ellipse(u.dir * (R * 0.72), 0, 9 * warm, 6.5 * warm, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(220,246,255,' + (0.5 * warm) + ')';
    ctx.beginPath(); ctx.ellipse(u.dir * (R * 0.8), 0, 4.5 * warm, 3.4 * warm, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
// 蓝色激光：一条「白鱿」——头很短、大半条身子都是触须，白底撒黑斑，一只泛蓝光的黄独眼
// 头身路径单独抽出来：填头用一次、给黑斑做剪裁再用一次，斑点就绝不会漏到身体外面
function gtSquidHead(c, nose, headBack) {
  c.beginPath();
  c.moveTo(nose, 0);
  c.quadraticCurveTo(nose - 3, -7.5, nose - 15, -10.8);
  c.quadraticCurveTo(headBack + 5, -12.2, headBack + 1, -6.4);
  c.quadraticCurveTo(headBack - 3.4, 0, headBack + 1, 6.4);
  c.quadraticCurveTo(headBack + 5, 12.2, nose - 15, 10.8);
  c.quadraticCurveTo(nose - 3, 7.5, nose, 0);
  c.closePath();
}
function drawGtLaser(u) {
  // 从漩涡里出来是渐显：头 10 帧从 0 淡到 1，同时由小撑到正常大小
  const fa = u.spawnT === undefined ? 1 : Math.min(1, u.spawnT / 10);
  if (fa <= 0) return;
  ctx.save();
  ctx.globalAlpha = fa * 0.82;               // 整体略微透明，像半透明的咒灵
  ctx.translate(u.x, u.y);
  // 只用出膛时定下的方向（没有记录角度就按水平朝向）
  ctx.rotate(u.ang === undefined ? (u.dir > 0 ? 0 : Math.PI) : u.ang);
  const gs = (0.68 + 0.32 * fa) * GT.laserDraw;   // 出膛渐大 + 整体缩小
  ctx.scale(gs, gs);
  const L = GT.laserLen;                 // 96：头 + 触须的总长（也是判定长度）
  const nose = L / 2;                    // 前端 48
  const headBack = nose - 30;            // 头身只占 30，剩下 66 全是触须
  const tail = -L / 2;
  const t = frame;
  // 身下的一层冷光：鱿鱼自己在发蓝光（眼睛最亮）
  ctx.fillStyle = 'rgba(78,168,255,.22)';
  ctx.beginPath(); ctx.ellipse(-2, 0, L / 2 + 10, 16, 0, 0, Math.PI * 2); ctx.fill();
  // 触须：七条白带子从头的后端甩出去，长短不一、越往后越细、摆得越开
  // 每条走一条「由粗到细」的填充带子（不是分段描边——分段描边会串成一节节的珠子）
  ctx.lineCap = 'round';
  const NT = 7, NP = 12;
  for (let i = 0; i < NT; i++) {
    const bi = i / (NT - 1) - 0.5;                            // -0.5 … 0.5
    const y0 = bi * 11.4;
    const yEnd = bi * 19;
    const lenK = 0.84 + ((i * 41) % 100) / 100 * 0.24;        // 每条长度略有差异
    const xEnd = headBack + (tail - headBack) * lenK;
    const ph = i * 1.07;
    const cx = [], cy = [];
    for (let j = 0; j <= NP; j++) {
      const q = j / NP;
      cx.push(headBack + (xEnd - headBack) * q);
      cy.push(y0 * (1 - q * 0.55) + yEnd * q
              + Math.sin(t * 0.24 + ph - q * 3.2) * (0.9 + q * 3.6));
    }
    const wAt = q => 1.72 * (1 - q * 0.8);
    const nrm = j => {
      const a = Math.max(0, j - 1), b2 = Math.min(NP, j + 1);
      const dx = cx[b2] - cx[a], dy = cy[b2] - cy[a];
      const dl = Math.sqrt(dx * dx + dy * dy) || 1;
      return [-dy / dl, dx / dl];
    };
    ctx.beginPath();
    for (let j = 0; j <= NP; j++) {
      const n = nrm(j), w = wAt(j / NP);
      const px = cx[j] + n[0] * w, py = cy[j] + n[1] * w;
      if (j === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    for (let j = NP; j >= 0; j--) {
      const n = nrm(j), w = wAt(j / NP);
      ctx.lineTo(cx[j] - n[0] * w, cy[j] - n[1] * w);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(240,247,255,.90)';
    ctx.fill();
  }
  // 头身：短、圆钝的一截（只有 30 长）
  ctx.fillStyle = 'rgba(247,251,255,.97)';
  gtSquidHead(ctx, nose, headBack);
  ctx.fill();
  // 背侧压一层浅蓝的暗部，头才有体积（不然就是一张白片）
  ctx.fillStyle = 'rgba(126,176,224,.24)';
  ctx.beginPath();
  ctx.moveTo(nose, 0);
  ctx.quadraticCurveTo(nose - 3, -7.5, nose - 15, -10.8);
  ctx.quadraticCurveTo(headBack + 5, -12.2, headBack + 1, -6.4);
  ctx.quadraticCurveTo(headBack + 3, -2.0, nose - 7, -2.8);
  ctx.closePath();
  ctx.fill();
  // 黑斑：位置固定（随机的话每帧都在跳），裁在头身里，绝不会飘到外面
  ctx.save();
  gtSquidHead(ctx, nose, headBack);
  ctx.clip();
  ctx.fillStyle = 'rgba(16,24,36,.88)';
  const spots = [[nose - 9.5, -6.0, 1.15], [nose - 14, 5.2, 1.2], [nose - 20, -6.6, 1.05],
                 [nose - 24, 1.6, 0.95], [nose - 27.5, 6.4, 0.9], [nose - 31, -4.2, 1.1],
                 [nose - 36, 2.4, 0.9], [nose - 12, -1.6, 0.8], [nose - 40, -7.0, 0.85]];
  for (const sp of spots) {
    ctx.beginPath();
    ctx.ellipse(sp[0], sp[1], sp[2], sp[2] * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // 独眼：一只黄眼，外面裹着一团冷蓝的光 —— 缩小到 96px 长时也要一眼看出「在发蓝光」
  const ex = nose - 16, ey = -0.6;
  const pulse = 0.84 + Math.sin(frame * 0.19) * 0.16;         // 蓝光自己会呼吸
  // ① 最外层的光：加色混合直接压在背景上，所以头轮廓之外也散得出一圈蓝雾
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bl = ctx.createRadialGradient(ex, ey, 2, ex, ey, 21);
  bl.addColorStop(0, 'rgba(84,180,255,' + (0.50 * pulse) + ')');
  bl.addColorStop(0.40, 'rgba(44,132,255,' + (0.30 * pulse) + ')');
  bl.addColorStop(1, 'rgba(20,88,220,0)');
  ctx.fillStyle = bl;
  ctx.beginPath(); ctx.arc(ex, ey, 21, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // ② 深色眼窝：白头上得先有个底，蓝光才是「从眼里透出来的」而不是糊在皮肤上
  ctx.fillStyle = 'rgba(9,24,48,.9)';
  ctx.beginPath(); ctx.arc(ex, ey, 6.4, 0, Math.PI * 2); ctx.fill();
  // ③ 眼窝里的蓝光：中心最亮、向边缘散
  const ig = ctx.createRadialGradient(ex, ey, 0.8, ex, ey, 6.4);
  ig.addColorStop(0, 'rgba(168,232,255,' + (0.92 * pulse) + ')');
  ig.addColorStop(0.5, 'rgba(58,158,255,' + (0.66 * pulse) + ')');
  ig.addColorStop(1, 'rgba(14,56,132,0)');
  ctx.fillStyle = ig;
  ctx.beginPath(); ctx.arc(ex, ey, 6.4, 0, Math.PI * 2); ctx.fill();
  // ④ 眼窝口一圈亮边（像被光顶起来的水膜）
  ctx.strokeStyle = 'rgba(196,242,255,' + (0.78 * pulse) + ')';
  ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.arc(ex, ey, 6.05, 0, Math.PI * 2); ctx.stroke();
  // ⑤ 黄虹膜 + 竖瞳
  ctx.save();
  ctx.shadowColor = 'rgba(140,220,255,1)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#ffcc2e';
  ctx.beginPath(); ctx.arc(ex, ey, 2.85, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fff6c8';                                  // 米黄的眼底
  ctx.beginPath(); ctx.arc(ex - 0.5, ey - 0.9, 1.35, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(12,24,40,.92)';                       // 竖瞳
  ctx.beginPath(); ctx.ellipse(ex + 0.4, ey + 0.2, 0.75, 1.55, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// 游云锁定标记：被锁目标胸口一枚暗红的咒纹圈 —— 两段留缺口的封印环 + 环内一段反向
// 慢转的内环 + 中心一颗会呼吸的菱形咒核。读起来是「被下了标记」，不是瞄准 HUD。
// 不判断玩家是不是夏油杰 —— 谁身上有 gtLockT 就画谁（乱斗里 AI 侧锁定也能看见）。
function drawGtLockMarks() {
  const raw = brawl() ? mgFoesOf(A).concat(mgFoesOf(B)) : mgFoesOf(gojo);
  const seen = new Set();
  for (const e of raw) {
    if (!e || seen.has(e) || e.hp <= 0 || !(e.gtLockT > 0)) continue;
    seen.add(e);
    const a = clamp(e.gtLockT / 40, 0, 1);                     // 最后 40 帧淡出，不硬切
    const r = Math.min(e.w || 46, e.h || 80) * 0.19 + 5.5 + Math.sin(frame * 0.09) * 0.9;
    const spin = frame * 0.011;                                // 转得极慢，像咒纹自己在走
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(e.x, e.y - e.h * 0.6);
    // ① 封印环：两段留缺口的弧，暗红、带一点柔光（不闭合才像手画的咒）
    ctx.strokeStyle = 'rgba(196,58,48,0.85)';
    ctx.lineWidth = 1.7;
    ctx.shadowColor = 'rgba(184,36,28,0.85)';
    ctx.shadowBlur = 5;
    for (let k = 0; k < 2; k++) {
      const st = spin + k * Math.PI;
      ctx.beginPath(); ctx.arc(0, 0, r, st, st + Math.PI * 0.73); ctx.stroke();
    }
    // ② 内纹：三段错开的短弧，反向慢转 —— 不是一整圈，才不像靶心
    ctx.shadowBlur = 3;
    ctx.strokeStyle = 'rgba(214,96,68,0.72)';
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 3; k++) {
      const a0 = -spin * 1.7 + k * (Math.PI * 2 / 3);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.54, a0, a0 + Math.PI * 0.34);
      ctx.stroke();
    }
    // ③ 咒核：中心一颗小菱形，轻轻呼吸
    const cr = 2.5 + Math.sin(frame * 0.15) * 0.34;
    ctx.shadowColor = 'rgba(236,120,80,0.8)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = 'rgba(244,176,138,0.92)';
    ctx.beginPath();
    ctx.moveTo(0, -cr); ctx.lineTo(cr, 0); ctx.lineTo(0, cr); ctx.lineTo(-cr, 0);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
// 裂口女登场：整块画面先罩上一层青色滤镜，再向内收拢，最后落成罩在地上的半圆
function drawGtRipperIntro() {
  for (const u of gtUnits) {
    if (u.kind !== 'ripper' || !(u.intro > 0)) continue;
    const k = 1 - u.intro / GT.ripperIntro;            // 0 → 1
    const e = 1 - Math.pow(1 - k, 3);                  // 先快后慢
    const rr = 1500 + (GT.ripperDomeR - 1500) * e;     // 半径：铺满整屏 → 收成罩子
    const rest = 1 - k;
    ctx.save();
    // ① 整屏滤镜：阴冷的青绿，不是原来那种亮青 —— 一开始盖住整个画面，随收拢一起淡下去
    ctx.fillStyle = 'rgba(96,168,166,' + (0.30 * rest * rest) + ')';
    ctx.fillRect(0, 0, W, H);
    // ② 收缩中的半圆：内部保持同一种阴冷色 —— 这就是正在收拢的那层滤镜
    const g = ctx.createRadialGradient(u.x, u.y, Math.max(1, rr * 0.05), u.x, u.y, Math.max(2, rr));
    g.addColorStop(0, 'rgba(140,206,204,' + (0.05 + 0.10 * rest) + ')');
    g.addColorStop(0.82, 'rgba(104,176,178,' + (0.10 + 0.16 * rest) + ')');
    g.addColorStop(1, 'rgba(186,232,228,' + (0.18 + 0.32 * rest) + ')');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(u.x, u.y, rr, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    // ③ 收拢的前沿：一圈冷白青，越到最后越亮
    ctx.save();
    ctx.shadowColor = 'rgba(118,198,194,0.95)';
    ctx.shadowBlur = 18;
    ctx.strokeStyle = 'rgba(216,246,240,' + (0.28 + 0.60 * rest) + ')';
    ctx.lineWidth = 2 + 5 * rest;
    ctx.beginPath(); ctx.arc(u.x, u.y, rr, Math.PI, Math.PI * 2); ctx.stroke();
    ctx.restore();
    // ④ 落成的那一下：贴着地面推出去一圈冷色冲击
    if (k > 0.86) {
      const s = (k - 0.86) / 0.14;
      ctx.strokeStyle = 'rgba(224,250,246,' + (0.5 * (1 - s)) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(u.x, u.y, GT.ripperDomeR * (1 + s * 0.35), 12 * (1 + s * 0.4), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// 裂口女：盖在地上的半圆简易领域 + 米色长风衣 + 黑长发（人字刘海）+ 白口罩（不画眼睛、不露嘴）
function drawGtRipper(u) {
  const R = GT.ripperDomeR;
  const fade = u.intro > 0 ? 0 : Math.min(1, (u.t - GT.ripperIntro) / 10);
  ctx.save();
  // ① 简易领域：以她为中心的青色半球罩，扣在地上
  //    整块都是填充：边缘亮、内部透，像一层扣下来的玻璃罩，没有一圈描边
  const grd = ctx.createRadialGradient(u.x, u.y, R * 0.16, u.x, u.y, R);
  grd.addColorStop(0, 'rgba(132,204,204,' + (0.05 * fade) + ')');
  grd.addColorStop(0.7, 'rgba(104,176,178,' + (0.12 * fade) + ')');
  grd.addColorStop(0.93, 'rgba(180,230,226,' + (0.24 * fade) + ')');
  grd.addColorStop(1, 'rgba(206,242,238,' + (0.02 * fade) + ')');
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.arc(u.x, u.y, R, Math.PI, Math.PI * 2);
  ctx.closePath(); ctx.fill();
  // 罩内的简易领域纹路：三层同心弧带（填充出的环，宽度 3px）
  for (let i = 1; i <= 3; i++) {
    const rr = R * (0.28 + i * 0.17);
    ctx.fillStyle = 'rgba(188,234,228,' + ((0.10 - i * 0.02) * fade) + ')';
    ctx.beginPath();
    ctx.arc(u.x, u.y, rr, Math.PI, Math.PI * 2);
    ctx.arc(u.x, u.y, rr - 3, Math.PI * 2, Math.PI, true);
    ctx.closePath(); ctx.fill();
  }
  // 罩底贴地的椭圆光边（填充，代替那条横线）
  ctx.fillStyle = 'rgba(166,220,216,' + (0.18 * fade) + ')';
  ctx.beginPath(); ctx.ellipse(u.x, u.y, R, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(204,242,236,' + (0.12 * fade) + ')';
  ctx.beginPath(); ctx.ellipse(u.x, u.y, R * 0.66, 7, 0, 0, Math.PI * 2); ctx.fill();
  // 寿命环：罩顶亮起一圈青色小环，随 GT.ripperDomeDur 走满（6 秒走满 → 罩碎）
  // 罩子挂在伏魔御厨子那种血红背景上，所以环底下垫一块暗片、半径做大一点，才读得出来。
  if (u.intro <= 0 && u.lifeT > 0) {
    const k = clamp(u.lifeT / GT.ripperDomeDur, 0, 1);
    const ry = u.y - R - 18;
    const rr = 15 + Math.sin(u.t * 0.18) * 1.6;            // 轻微呼吸，红底上也抓得住眼睛
    ctx.save();
    ctx.fillStyle = 'rgba(6,22,22,0.55)';
    ctx.beginPath(); ctx.arc(u.x, ry, rr + 5, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(112,190,186,0.30)';
    ctx.beginPath(); ctx.arc(u.x, ry, rr, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = k > 0.8 ? '#ffffff' : '#c6eee6';      // 快崩的时候整圈发白
    ctx.shadowColor = 'rgba(140,214,208,0.95)'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(u.x, ry, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke();
    ctx.restore();
  }
  // ② 身体（站定原地，不攻击）
  // 她不是瞬间出现的：登场这 34 帧里从雾中一点点凝出来 —— 只在原地由透明转实，
  // 不从地里升起、也不从哪儿滑过来。显形和「滤镜收拢 → 罩子成型」是同一个节奏，
  // 收完的时候她正好完整站在那儿。
  // 用 k^1.7：前 1/3 只有一层几乎看不见的影子，越到后面越实（线性会显得「突然就有个人」）。
  const bk = u.intro > 0 ? (1 - u.intro / GT.ripperIntro) : 1;
  const bodyA = u.intro > 0 ? Math.pow(bk, 1.7) : 1;
  ctx.globalAlpha = bodyA;
  if (bodyA < 1) {
    // 还没凝实：罩一层冷雾光，边缘发虚 —— 像从雨雾里渗出来，而不是凭空贴上去
    ctx.shadowColor = 'rgba(150,220,212,' + (0.55 * (1 - bodyA)) + ')';
    ctx.shadowBlur = 15 * (1 - bodyA);
  }
  ctx.translate(u.x, u.y);
  // 身体：横向拉宽 1.25 倍，纵向按 105px 身高换算
  ctx.save();
  ctx.scale(1.335, 1.068);
  const HAIR = '#15121b', COAT = '#cbb493', COAT_SH = '#aa9070', COAT_HI = '#dcc9ab';
  const SKIN = '#e7cfbb', MASK = '#fdfbf9';
  const sway = Math.sin(u.t * 0.14) * 0.5;

  // 腿 + 鞋
  ctx.fillStyle = '#2a2430';
  ctx.fillRect(-7.8, -34, 4.8, 34);
  ctx.fillRect(3.0, -34, 4.8, 34);
  ctx.fillStyle = '#191520';
  ctx.fillRect(-8.8, -4, 6.4, 4);
  ctx.fillRect(2.4, -4, 6.4, 4);

  // 米色长风衣：肩 → 收腰 → 及踝外摆
  ctx.fillStyle = COAT;
  ctx.beginPath();
  ctx.moveTo(-11.6, -75); ctx.lineTo(11.6, -75); ctx.lineTo(10.2, -56);
  ctx.lineTo(13.4, -21); ctx.lineTo(-13.4, -21); ctx.lineTo(-10.2, -56);
  ctx.closePath(); ctx.fill();
  // 右侧暗面
  ctx.fillStyle = COAT_SH;
  ctx.beginPath();
  ctx.moveTo(11.6, -75); ctx.lineTo(10.2, -56); ctx.lineTo(13.4, -21); ctx.lineTo(8.6, -21);
  ctx.lineTo(6.6, -56); ctx.lineTo(6.2, -75); ctx.closePath(); ctx.fill();
  // 腰带
  ctx.fillStyle = COAT_HI;
  ctx.fillRect(-10.6, -57.4, 21.2, 3.6);
  // 翻领
  ctx.fillStyle = COAT_SH;
  ctx.beginPath();
  ctx.moveTo(-6.2, -75); ctx.lineTo(-1.0, -64); ctx.lineTo(-5.2, -64); ctx.lineTo(-9.4, -75);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(6.2, -75); ctx.lineTo(1.0, -64); ctx.lineTo(5.2, -64); ctx.lineTo(9.4, -75);
  ctx.closePath(); ctx.fill();
  // 扣子
  ctx.fillStyle = '#7d6647';
  ctx.beginPath(); ctx.arc(1.6, -52, 1.1, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1.6, -44, 1.1, 0, Math.PI * 2); ctx.fill();

  // 手臂 + 手
  ctx.fillStyle = COAT;
  ctx.beginPath(); ctx.moveTo(-11.4, -73); ctx.lineTo(-7.8, -73); ctx.lineTo(-9.2, -42); ctx.lineTo(-12.6, -42); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(11.4, -73); ctx.lineTo(7.8, -73); ctx.lineTo(9.2, -42); ctx.lineTo(12.6, -42); ctx.closePath(); ctx.fill();
  ctx.fillStyle = SKIN;
  ctx.fillRect(-12.9, -44.4, 3.8, 3.4);
  ctx.fillRect(9.1, -44.4, 3.8, 3.4);

  // 头 / 头发：等比 1.068 倍（身高 105px）
  ctx.restore();
  ctx.save();
  ctx.scale(1.068, 1.068);

  // 头顶一圈黑发（先画，中间被脸盖住）
  ctx.fillStyle = HAIR;
  ctx.beginPath();
  ctx.moveTo(-7.4, -98.6); ctx.lineTo(7.4, -98.6); ctx.lineTo(11.4, -94.4);
  ctx.lineTo(12.4, -80); ctx.lineTo(-12.4, -80); ctx.lineTo(-11.4, -94.4);
  ctx.closePath(); ctx.fill();

  // 脖子 + 脸
  ctx.fillStyle = SKIN;
  ctx.fillRect(-1.9, -79, 3.8, 5);
  ctx.beginPath(); ctx.ellipse(0, -87.5, 9.6, 10.6, 0, 0, Math.PI * 2); ctx.fill();

  // 两侧长发（搭在肩上）
  ctx.fillStyle = HAIR;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 12.2, -88); ctx.lineTo(s * 8.6, -88); ctx.lineTo(s * 9.2, -56);
    ctx.lineTo(s * (12.2 + sway), -50); ctx.lineTo(s * (14.6 + sway), -50); ctx.lineTo(s * 13.4, -56);
    ctx.closePath(); ctx.fill();
  }

  // 刘海：两个圆按头型裁切，交界处形成那道分缝
  ctx.save();
  ctx.beginPath(); ctx.ellipse(0, -87.5, 9.9, 10.9, 0, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = HAIR;
  ctx.beginPath();
  ctx.arc(-19, -108.5, 23, 0, Math.PI * 2);
  ctx.arc(18, -109, 23, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 白口罩：完整盖住下半张脸，不画眼睛、不露嘴
  ctx.fillStyle = MASK;
  ctx.beginPath();
  ctx.moveTo(-8.7, -85.2); ctx.lineTo(8.7, -85.2);
  ctx.quadraticCurveTo(8.2, -79.2, 0, -77.4);
  ctx.quadraticCurveTo(-8.2, -79.2, -8.7, -85.2);
  ctx.closePath(); ctx.fill();
  ctx.restore();

  ctx.restore();
}
// 虹龙：几何白龙模型（35 个纯色图形 / 246 个顶点），逐顶点行波变形
// 造型取自「白龙_扭动动画」原始模型：头朝左、尾朝右（模型坐标 3452×672）
const GT_DRAGON = {
  amp: 140, wavelength: 3000, speed: 5, shear: 1.5,   // 用户指定：振幅 / 波长 / 速度(rad·s⁻¹) / 弯曲
  headX: 620, tailX: 3700,
  x0: 228, x1: 3680, cy: 590, span: 400,             // span = 头到尾尖的屏幕跨度（体型缩小后约 0.4 屏）
  center: [[750,443],[900,442],[1050,444],[1200,444],[1350,468],[1500,507],[1650,540],[1800,561],[1950,589],[2100,600],[2250,607],[2400,611],[2550,608],[2700,595],[2850,578],[3000,576],[3150,582],[3300,594],[3450,596],[3600,598]],
  shapes: [{"c":"#97b7ba","p":[[2368,664],[2372,704],[2492,696],[2488,660]]},{"c":"#97b7ba","p":[[2624,656],[2520,656],[2508,664],[2508,692],[2620,684]]},{"c":"#97b7ba","p":[[2184,656],[2188,704],[2352,700],[2348,660]]},{"c":"#97b7ba","p":[[1856,644],[1856,668],[1884,708],[1996,704],[2004,692],[2020,704],[2168,700],[2164,652]]},{"c":"#97b7ba","p":[[2936,620],[2640,648],[2640,676]]},{"c":"#97b7ba","p":[[1568,592],[1568,668],[1664,684],[1696,664],[1696,688],[1772,700],[1736,624],[1708,620],[1708,644],[1692,656],[1692,616]]},{"c":"#97b7ba","p":[[1424,564],[1424,644],[1524,660],[1544,652],[1548,584]]},{"c":"#97b7ba","p":[[1276,540],[1276,624],[1400,636],[1404,556]]},{"c":"#97b7ba","p":[[968,608],[1096,612],[1100,536],[1112,532],[1124,616],[1248,620],[1256,536],[992,524]]},{"c":"#97b7ba","p":[[708,568],[728,588],[876,596],[904,528],[780,516]]},{"c":"#b6bbc6","p":[[1668,684],[1696,772],[1840,860],[1868,864],[1864,840],[1876,832],[1752,740],[1748,700]]},{"c":"#b6bbc6","p":[[848,600],[796,600],[744,708],[748,728],[780,732]]},{"c":"#b6bbc6","p":[[272,572],[312,620],[340,684],[368,708],[436,716],[496,704],[388,700],[364,688],[316,600],[284,568]]},{"c":"#b6bbc6","p":[[708,528],[664,504],[600,496],[444,536],[328,532],[292,552],[424,548],[444,576],[456,548],[564,520],[664,516]]},{"c":"#b6bbc6","p":[[764,264],[744,260],[528,420],[528,460],[756,284]]},{"c":"#d4cacc","p":[[788,344],[648,376],[528,464],[524,508],[608,492],[700,516],[696,528],[588,520],[532,532],[536,636],[688,660],[676,620],[756,620],[708,564],[792,496],[704,456],[700,440]]},{"c":"#d4cacc","p":[[632,308],[580,328],[540,364],[524,360],[520,324],[432,428],[528,416],[608,360]]},{"c":"#cdced0","p":[[3292,548],[3356,564],[3368,556],[3332,508]]},{"c":"#cdced0","p":[[3268,548],[3228,492],[3188,536],[3192,552]]},{"c":"#cdced0","p":[[3076,528],[3076,540],[3164,544],[3124,480]]},{"c":"#cdced0","p":[[2956,520],[2964,532],[3012,528],[3016,540],[3052,532],[3008,464]]},{"c":"#cdced0","p":[[2936,524],[2876,456],[2820,532],[2880,540]]},{"c":"#cdced0","p":[[2804,540],[2736,456],[2664,548]]},{"c":"#cdced0","p":[[2360,548],[2504,556],[2432,456]]},{"c":"#cdced0","p":[[2652,540],[2584,452],[2512,548],[2548,560],[2592,548],[2616,556]]},{"c":"#cdced0","p":[[2200,536],[2216,552],[2292,548],[2340,560],[2280,448]]},{"c":"#cdced0","p":[[2180,544],[2116,428],[2032,536],[2060,528],[2096,544],[2108,532]]},{"c":"#cdced0","p":[[2020,528],[1964,408],[1872,516]]},{"c":"#cdced0","p":[[1724,472],[1724,484],[1860,508],[1812,376]]},{"c":"#cdced0","p":[[1664,344],[1576,448],[1704,476],[1688,392]]},{"c":"#cdced0","p":[[1100,352],[1172,372],[1236,368],[1560,440],[1520,300],[1432,396],[1416,400],[1360,256],[1260,376],[1184,228]]},{"c":"#cdced0","p":[[1084,352],[1008,224],[936,356],[920,352],[852,260],[796,364],[840,376],[928,356]]},{"c":"#dfe3f0","p":[[520,424],[364,456],[340,496],[240,528],[228,544],[232,580],[260,580],[272,564],[296,572],[396,556],[396,572],[324,608],[340,640],[448,620],[520,628],[520,540],[464,552],[448,580],[412,552],[292,556],[292,544],[320,528],[436,532],[516,508]]},{"c":"#dfe3f0","p":[[704,444],[796,492],[788,516],[904,520],[840,728],[892,724],[988,520],[1276,532],[1744,620],[1804,756],[2020,896],[2044,876],[2056,896],[2088,880],[1892,748],[1848,640],[2464,656],[2952,612],[3564,612],[3680,592],[2952,536],[2548,564],[2028,544],[1848,520],[1260,380],[1120,368],[764,384]]},{"circle":[403,495,22,17],"c":"#ecca63"}],
};
function gtDragonCenterY(x) {
  const C = GT_DRAGON.center;
  if (x <= C[0][0]) return C[0][1];
  for (let i = 1; i < C.length; i++) {
    if (x <= C[i][0]) {
      const x0 = C[i - 1][0], y0 = C[i - 1][1], x1 = C[i][0], y1 = C[i][1];
      return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
    }
  }
  return C[C.length - 1][1];
}
// 虹龙本体：「原模型切段」—— 把整条白龙沿身长切成 GT_DRAGON_SEGS 张切片，
// 每一节贴的是自己那一段原图，造型 / 配色 / 鳍 / 金眼完全不变，只是拆成一节一节跟链走
let GT_DRAGON_TEX = null;
function gtDragonTexBuild() {
  if (GT_DRAGON_TEX) return GT_DRAGON_TEX;
  const D = GT_DRAGON;
  const s = D.span / (D.x1 - D.x0);
  let minY = Infinity, maxY = -Infinity;
  for (const sh of D.shapes) {
    if (sh.circle) {
      minY = Math.min(minY, sh.circle[1] - sh.circle[3]);
      maxY = Math.max(maxY, sh.circle[1] + sh.circle[3]);
    } else {
      for (const p of sh.p) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
    }
  }
  const SS = 2;                                  // 2 倍超采样，贴合屏幕时依然锐利
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(D.span * SS);
  cv.height = Math.ceil((maxY - minY) * s * SS);
  const c = cv.getContext('2d');
  c.scale(SS, SS);
  c.scale(s, s);
  c.translate(-D.x0, -minY);
  for (const sh of D.shapes) {
    if (sh.circle) {
      c.fillStyle = sh.c;
      c.beginPath();
      c.ellipse(sh.circle[0], sh.circle[1], sh.circle[2], sh.circle[3], 0, 0, Math.PI * 2);
      c.fill();
    } else {
      c.fillStyle = sh.c;
      c.beginPath();
      for (let i = 0; i < sh.p.length; i++) {
        const p = sh.p[i];
        if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]);
      }
      c.closePath();
      c.fill();
    }
  }
  GT_DRAGON_TEX = { cv, minY, s, SS };
  return GT_DRAGON_TEX;
}
// 整条龙按「一张皮」贴图：原图沿身长切成十几段，每段用两个三角形做仿射贴图铺到骨骼网格上，
// 相邻两段共用同一条横截面 → 永远严丝合缝。
// 以前是每节切片各自刚性旋转：弯的外侧会张开楔形口子（露出夜色），内侧又被 7px 重叠把背鳍、
// 腹甲画两遍 —— 玩家看到的「一节节甲片、接缝错开」就是这么来的。整片皮变形没有这两个毛病。
function gtTexTri(img, s0, s1, s2, d0, d1, d2) {
  const den = (s1[0] - s0[0]) * (s2[1] - s0[1]) - (s2[0] - s0[0]) * (s1[1] - s0[1]);
  if (!den) return;
  const m11 = ((d1[0] - d0[0]) * (s2[1] - s0[1]) - (d2[0] - d0[0]) * (s1[1] - s0[1])) / den;
  const m21 = ((d2[0] - d0[0]) * (s1[0] - s0[0]) - (d1[0] - d0[0]) * (s2[0] - s0[0])) / den;
  const m12 = ((d1[1] - d0[1]) * (s2[1] - s0[1]) - (d2[1] - d0[1]) * (s1[1] - s0[1])) / den;
  const m22 = ((d2[1] - d0[1]) * (s1[0] - s0[0]) - (d1[1] - d0[1]) * (s2[0] - s0[0])) / den;
  const tx = d0[0] - m11 * s0[0] - m21 * s0[1];
  const ty = d0[1] - m12 * s0[0] - m22 * s0[1];
  const bx = Math.min(s0[0], s1[0], s2[0]), by = Math.min(s0[1], s1[1], s2[1]);
  const bw = Math.max(s0[0], s1[0], s2[0]) - bx, bh = Math.max(s0[1], s1[1], s2[1]) - by;
  if (bw < 0.02 || bh < 0.02) return;
  // 三角形从重心往外撑 0.5px：两个三角形之间、相邻两段之间都不会留下发丝缝
  const cx = (d0[0] + d1[0] + d2[0]) / 3, cy = (d0[1] + d1[1] + d2[1]) / 3;
  const q0 = gtTexOut(d0, cx, cy), q1 = gtTexOut(d1, cx, cy), q2 = gtTexOut(d2, cx, cy);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); ctx.lineTo(q2[0], q2[1]);
  ctx.closePath();
  ctx.clip();
  ctx.transform(m11, m12, m21, m22, tx, ty);
  // 9 参数版连源矩形一起给：光栅化范围就只有这一小段，比把整张图重铺一遍快得多
  ctx.drawImage(img, bx, by, bw, bh, bx, by, bw, bh);
  ctx.restore();
}
function gtTexOut(p, cx, cy) {
  const vx = p[0] - cx, vy = p[1] - cy, l = Math.hypot(vx, vy) || 1;
  return [p[0] + vx / l * 0.5, p[1] + vy / l * 0.5];
}
// 尾巴先画、头最后画：头压在颈上，身体才像被头拖着
function drawGtDragon(u,T=gtDragonTexBuild()) {
  const G = gtDragonGeom();
  const D = GT_DRAGON;
  const n = u.segs.length;
  const Ht = T.cv.height;
  const Hl = Ht / T.SS;
  const s = T.s;
  // 整条龙共用一个镜像状态。原模型头朝 -x：镜像时不翻向只是把背脊/肚皮翻个面，
  // 所以这里的 faceDir 只决定「肚子朝哪边」，不影响骨链位置
  const flip = u.faceDir > 0;
  // 横截面：龙头最前端 + 每个关节 + 尾尖。相邻两段共用同一条横截面 → 天然无缝
  const secs = [];
  const addSec = (mx, px, py, ang) => {
    const bvx = flip ? -Math.sin(ang) : Math.sin(ang);
    const bvy = flip ? Math.cos(ang) : -Math.cos(ang);
    const axl = (gtDragonCenterY(mx) - T.minY) * s;      // 身体中线到背脊的距离
    secs.push({
      tu: (mx - D.x0) * s * T.SS,                        // 这一刀对应贴图的 x
      x: px, y: py,
      ux: -bvx, uy: -bvy,                                // 背侧单位向量
      up: axl, dn: Hl - axl,
    });
  };
  const head = u.segs[0];
  const a0 = head.ang || 0;
  const tipAhead = (G.centers[0] - D.x0) * s;
  addSec(D.x0, head.x + Math.cos(a0) * tipAhead, head.y + Math.sin(a0) * tipAhead, a0);
  for (let i = 0; i < n; i++) addSec(G.centers[i], u.segs[i].x, u.segs[i].y, u.segs[i].ang || 0);
  const tail = u.segs[n - 1];
  const aT0 = tail.ang || 0;
  const tipBack = (D.x1 - G.centers[n - 1]) * s;
  addSec(D.x1, tail.x - Math.cos(aT0) * tipBack, tail.y - Math.sin(aT0) * tipBack, aT0);
  for (let k = secs.length - 2; k >= 0; k--) {
    const A = secs[k], B = secs[k + 1];
    const aTop = [A.x + A.ux * A.up, A.y + A.uy * A.up];
    const bTop = [B.x + B.ux * B.up, B.y + B.uy * B.up];
    const bBot = [B.x - B.ux * B.dn, B.y - B.uy * B.dn];
    const aBot = [A.x - A.ux * A.dn, A.y - A.uy * A.dn];
    const sAT = [A.tu, 0], sBT = [B.tu, 0];
    const sBB = [B.tu, Ht], sAB = [A.tu, Ht];
    gtTexTri(T.cv, sAT, sBT, sBB, aTop, bTop, bBot);
    gtTexTri(T.cv, sAT, sBB, sAB, aTop, bBot, aBot);
  }
}
// 极之番：黑色大炮 —— 结构与鹿紫云一的冲击波完全一致（同一套锥形、电弧、脉冲环、分叉与炮口），
// 炮身固定纯黑；闪电颜色跟随借来咒力的咒灵：虹龙 → 白色闪电，裂口女 → 红色闪电
function drawGetoBeam(b) {
  if (!b) return;
  const g = beamGeomOf(b);
  const t = g.t, f = 0.92 + rnd() * 0.08;
  const pal = b.palette === 'red' ? 'red' : 'white';
  const bolt = pal === 'red' ? '255,78,88' : '255,255,255';
  const glint = pal === 'red' ? '255,168,178' : '240,244,252';
  const glow0 = pal === 'red' ? '44,8,14' : '44,38,70';
  const glow1 = pal === 'red' ? '118,24,34' : '112,104,150';
  const glow2 = pal === 'red' ? '170,42,54' : '142,132,180';
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // ① 外泛光：黑炮在夜色里也要有一圈轮廓（白闪电偏冷灰，红闪电偏暗红）
  ctx.globalCompositeOperation = 'lighter';
  beamConePath(g, 0);
  ctx.fillStyle = beamGrad(g, g.rf, [
    [0, 'rgba(' + glow0 + ',0)'],
    [0.30, 'rgba(' + glow1 + ',' + (0.30 * f) + ')'],
    [0.5, 'rgba(' + glow2 + ',' + (0.38 * f) + ')'],
    [0.70, 'rgba(' + glow1 + ',' + (0.30 * f) + ')'],
    [1, 'rgba(' + glow0 + ',0)'],
  ]);
  ctx.fill();
  // ② 黑炮本体：比夜色更深一档，靠外圈微光把轮廓托出来
  ctx.globalCompositeOperation = 'source-over';
  beamConePath(g, 0.50);
  ctx.fillStyle = beamGrad(g, g.rf * 0.52, [
    [0, 'rgba(3,3,6,0)'],
    [0.12, 'rgba(10,9,16,.95)'],
    [0.5, 'rgba(0,0,2,.99)'],
    [0.88, 'rgba(10,9,16,.95)'],
    [1, 'rgba(3,3,6,0)'],
  ]);
  ctx.fill();
  // ③ 炮身上的白色电弧 + 沿程脉冲环（seed / 抖动与琥珀冲击波同款）
  ctx.save();
  beamConePath(g, 0.03);
  ctx.clip();
  for (let i = 0; i < 14; i++) {
    const seed = i * 5.13;
    const u = stormNoise(seed) * 2 - 1;
    const N = 10;
    ctx.strokeStyle = 'rgba(' + bolt + ',' + (0.22 + stormNoise(seed + 5.5) * 0.30).toFixed(2) + ')';
    ctx.lineWidth = 1.4 + stormNoise(seed + 2.2) * 2.4;
    ctx.beginPath();
    for (let j = 0; j <= N; j++) {
      const k = j / N;
      const jit = (stormNoise(Math.floor(t / 2) * 3.1 + seed + j * 1.7) * 2 - 1) * 0.11;
      const uu = u * 0.92 + jit + u * k * 0.10;
      const r = g.rn + (g.rf - g.rn) * k;
      const x = g.x0 + g.dir * g.len * k, yy = g.y + uu * r;
      if (j === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const k = ((t * 0.02 + i / 6) % 1);
    const x = g.x0 + g.dir * g.len * k;
    const r = (g.rn + (g.rf - g.rn) * k);
    ctx.strokeStyle = 'rgba(' + bolt + ',' + (0.15 * (1 - k)).toFixed(3) + ')';
    ctx.lineWidth = 4.5 * (1 - k * 0.6);
    ctx.beginPath();
    ctx.ellipse(x, g.y, 8 + 22 * k, r, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // ④ 更亮更细的白色电丝
  ctx.globalCompositeOperation = 'lighter';
  ctx.save();
  beamConePath(g, 0.03);
  ctx.clip();
  for (let i = 0; i < 10; i++) {
    const seed = 200 + i * 6.2;
    const u = stormNoise(seed) * 2 - 1;
    ctx.strokeStyle = 'rgba(' + bolt + ',' + (0.46 + stormNoise(seed + 3.1) * 0.36).toFixed(2) + ')';
    ctx.lineWidth = 1.0 + stormNoise(seed + 2.2) * 1.4;
    ctx.beginPath();
    const N = 10;
    for (let j = 0; j <= N; j++) {
      const k = j / N;
      const jit = (stormNoise(Math.floor(t / 2) * 4.7 + seed + j * 2.1) * 2 - 1) * 0.10;
      const uu = u * 0.9 + jit + u * k * 0.1;
      const r = g.rn + (g.rf - g.rn) * k;
      const x = g.x0 + g.dir * g.len * k, yy = g.y + uu * r;
      if (j === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
  // ⑤ 边缘炸出去的分叉小闪电
  ctx.save();
  beamConePath(g, 0.03);
  ctx.clip();
  for (let i = 0; i < 12; i++) {
    const seed = 90 + i * 4.7;
    const k = 0.08 + stormNoise(seed) * 0.85;
    const r = (g.rn + (g.rf - g.rn) * k);
    const side = stormNoise(seed + 1.1) > 0.5 ? -1 : 1;
    const x = g.x0 + g.dir * g.len * k;
    const y0 = g.y + side * r * 0.72;
    const jit = (stormNoise(Math.floor(t / 2) * 7.7 + seed) * 2 - 1) * 0.5;
    ctx.strokeStyle = 'rgba(' + bolt + ',0.5)'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x + g.dir * 26, y0 + side * r * (0.20 + jit * 0.16));
    ctx.lineTo(x + g.dir * 46, y0 + side * r * (0.12 + jit * 0.4));
    ctx.stroke();
  }
  ctx.restore();
  // ⑥ 炮口：与鹿紫云一同一款透镜光斑，颜色跟随闪电
  const m0 = g.x0, y0 = g.y, d0 = g.dir, op = Math.min(1, t / 12);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const L0 = 96 * op;
  const streak0 = ctx.createLinearGradient(m0 - d0 * L0 * 0.35, y0, m0 + d0 * L0, y0);
  streak0.addColorStop(0, 'rgba(' + glint + ',0.42)');
  streak0.addColorStop(0.45, 'rgba(' + bolt + ',0.92)');
  streak0.addColorStop(1, 'rgba(' + glint + ',0)');
  ctx.fillStyle = streak0;
  ctx.beginPath();
  ctx.moveTo(m0 - d0 * L0 * 0.35, y0 - 5 * op);
  ctx.lineTo(m0 + d0 * L0, y0 - 2.2 * op);
  ctx.lineTo(m0 + d0 * L0, y0 + 2.2 * op);
  ctx.lineTo(m0 - d0 * L0 * 0.35, y0 + 5 * op);
  ctx.closePath(); ctx.fill();
  for (let i = 1; i <= 4; i++) {
    const rr = (26 - i * 4) * op;
    if (rr <= 0) continue;
    const a = (0.26 - i * 0.045) * (0.6 + 0.4 * Math.sin(t * 0.16 + i));
    ctx.strokeStyle = 'rgba(' + glint + ',' + Math.max(0, a).toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(m0 + d0 * i * 30 * op, y0, rr * 0.5, rr, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(' + bolt + ',0.62)';
  for (const ang of [0, Math.PI / 2]) {
    const L2 = (58 + 18 * Math.sin(t * 0.2)) * op;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    ctx.beginPath();
    ctx.moveTo(m0 + dx * L2, y0 + dy * L2);
    ctx.lineTo(m0 - dy * 2.4, y0 + dx * 2.4);
    ctx.lineTo(m0 + dy * 2.4, y0 - dx * 2.4);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(m0 - dx * L2, y0 - dy * L2);
    ctx.lineTo(m0 - dy * 2.4, y0 + dx * 2.4);
    ctx.lineTo(m0 + dy * 2.4, y0 - dx * 2.4);
    ctx.closePath(); ctx.fill();
  }
  const core0 = ctx.createRadialGradient(m0, y0, 0, m0, y0, Math.max(1, 22 * op));
  core0.addColorStop(0, 'rgba(' + bolt + ',1)');
  core0.addColorStop(0.35, 'rgba(' + bolt + ',0.88)');
  core0.addColorStop(1, 'rgba(' + glint + ',0)');
  ctx.fillStyle = core0;
  ctx.beginPath(); ctx.arc(m0, y0, Math.max(0.1, 22 * op), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
}
