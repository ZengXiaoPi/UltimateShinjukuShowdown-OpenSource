// ================= 乙骨忧太 · 真贗相爱的古战场 =================
// 静态的山峦 / 残旗 / 尸骸一次性烘进离屏画布（同 shrineBake 的做法），
// 每帧只贴图 + 画会动的火星与地上的刀剑，手机上也不掉帧。

function yutaFieldHash(i, k) {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
}
// 真赝相爱的古战场分两层烘焙：
//   back  —— 天空 / 血月 / 远山 / 残旗 / 硝烟
//   front —— 焦土地面 + 散落的断枪破盾骸骨
// 中间留出来的那一层专门画刀剑，土面盖住刀身没入地下的部分，刀剑才像真的从地里升起来。
// ================= 真赝相爱 · 领域景象（墨绘）=================
// 十字废墟 + 插在废墟里的刀剑 + 注连绳 + 黑日
// 静态部分（地面 / 废墟 / 碎石 / 刀剑 / 暗角）烘一次成图；
// 黑日、绳索、雾气每帧现画，所以会动。
const YUTA_DOM = (function () {
  const HOR = 296;
  let D = null;
  function hsh(i, s) { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); }
  function rgba(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function mixHex(a2, b2, k) {
    const pa = parseInt(a2.slice(1), 16), pb = parseInt(b2.slice(1), 16);
    const r = Math.round(((pa >> 16) & 255) * (1 - k) + ((pb >> 16) & 255) * k);
    const g = Math.round(((pa >> 8) & 255) * (1 - k) + ((pb >> 8) & 255) * k);
    const bl = Math.round((pa & 255) * (1 - k) + (pb & 255) * k);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1);
  }

const P = {
  sky: ['#ffffff', '#f3f0e8', '#d5d0c3'],
  disc: 'rgba(13,11,9,0.93)',
  stoneHi: '#ffffff',
  stoneLo: '#131210',
  blade: '#fbfaf6', bladeEdge: '#0b0a08', grip: '#0e0c0a',
  rope: '#0e0c0a', ropeHi: '#ffffff',
  ground: '#0a0908', groundHi: '#4a453e',
  haze: 'rgba(255,255,255,',
  vign: 'rgba(8,7,6,',
};
// 空气透视：越远越接近天色
function depthPal(d) {
  const k = Math.max(0, 1 - d) * 0.88;
  if (k <= 0.02) return P;
  const sky = P.sky[2];
  return Object.assign({}, P, {
    stoneLo: mixHex(P.stoneLo, sky, k),
    stoneHi: mixHex(P.stoneHi, sky, k * 0.5),
    blade: mixHex(P.blade, sky, k * 0.45),
    bladeEdge: mixHex(P.bladeEdge, sky, k * 0.40),
    grip: mixHex(P.grip, sky, k * 0.45),
    rope: mixHex(P.rope, sky, k * 0.72),
  });
}

/* ============================================================================
   3. 零件
   ============================================================================ */
// 一块石板
function slab(x, y, w, h, tilt, p, alpha, opt) {
  opt = opt || {};
  D.save();
  D.translate(x, y);
  D.rotate(tilt);
  D.globalAlpha = alpha;
  const n = opt.jag || 4, amt = opt.jagAmt === undefined ? 0.05 : opt.jagAmt;
  D.beginPath();
  D.moveTo(-w / 2, 0);
  D.lineTo(-w / 2, -h + hsh(1, x) * h * amt);
  for (let i = 1; i <= n; i++) {
    D.lineTo(-w / 2 + w * (i / n), -h - hsh(i, x + y) * h * amt);
  }
  D.lineTo(w / 2, -h + hsh(2, y) * h * amt);
  D.lineTo(w / 2, 0);
  D.closePath();
  D.fillStyle = p.stoneLo;
  D.fill();
  D.save();
  D.clip();
  // 受光边
  D.fillStyle = p.stoneHi;
  D.globalAlpha = alpha * 0.30;
  D.fillRect(-w / 2, -h, Math.max(2.5, w * 0.16), h);
  D.globalAlpha = alpha * 0.07;
  D.fillRect(w * 0.22, -h, w * 0.22, h);
  // 横纹
  D.fillStyle = rgba(p.bladeEdge, 0.20);
  for (let i = 1; i * 28 < h; i++) D.fillRect(-w / 2, -i * 28 - hsh(i, y) * 12, w, Math.max(1, w * 0.03));
  // 裂缝
  D.strokeStyle = rgba(p.bladeEdge, 0.32);
  D.lineWidth = Math.max(0.8, w * 0.05);
  for (let i = 0; i < 3; i++) {
    const cx = -w / 2 + hsh(i + 9, x) * w;
    D.beginPath();
    D.moveTo(cx, -h * (0.12 + hsh(i, x + 3) * 0.3));
    D.lineTo(cx + (hsh(i + 4, y) - 0.5) * w * 0.5, -h * (0.42 + hsh(i + 5, x) * 0.36));
    D.stroke();
  }
  // 版画的排线（只在近处用）
  if (opt.hatch) {
    D.strokeStyle = rgba(p.stoneHi, 0.16);
    D.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      const yy = -h * (0.1 + i * 0.12);
      D.beginPath();
      D.moveTo(-w * 0.44, yy);
      D.lineTo(-w * 0.06, yy - h * 0.02);
      D.stroke();
    }
  }
  D.restore();
  D.restore();
}

// 十字废墟
function stoneCross(x, gy, w, h, p, opt) {
  opt = opt || {};
  const alpha = opt.alpha === undefined ? 1 : opt.alpha;
  const barY = h * (opt.barY || 0.64);
  const barW = w * (opt.barW || 3.2);
  const barH = w * (opt.barH === undefined ? 0.92 : opt.barH);
  D.save();
  D.translate(x, gy);
  D.rotate(opt.tilt || 0);
  slab(0, 0, w * 1.10, h * 0.15, 0, p, alpha, { jag: 2 });   // 基座
  slab(0, 0, w, h, 0, p, alpha, { jag: 5, hatch: d_hatch });
  const bt = (hsh(7, x) - 0.5) * 0.035;
  D.save();
  D.translate(0, -barY);
  D.rotate(bt);
  slab(0, barH * 0.5, barW, barH, 0, p, alpha, { jag: 3, jagAmt: 0.03 });
  D.restore();
  // 接合凸块
  D.save();
  D.translate(0, -barY);
  D.rotate(bt);
  D.globalAlpha = alpha;
  D.fillStyle = p.stoneLo;
  D.fillRect(-w * 0.62, -barH * 0.56, w * 1.24, barH * 1.12);
  D.fillStyle = rgba(p.stoneHi, 0.22);
  D.fillRect(-w * 0.62, -barH * 0.56, w * 0.28, barH * 1.12);
  D.fillStyle = rgba(p.stoneHi, 0.36);
  D.fillRect(-w * 0.62, -barH * 0.56, w * 1.24, Math.max(1.2, w * 0.06));
  D.fillStyle = rgba(p.bladeEdge, 0.25);
  D.fillRect(-w * 0.62, barH * 0.50, w * 1.24, Math.max(1, w * 0.05));
  D.restore();
  D.restore();
}

let d_hatch = false;   // 近景排线开关（由绘制循环临时置位）

// 刀身：严格等宽的带子，整体轻微上弯；只有刀尖（或断口）在最后一小段才变化
// 以镡为原点，刀身朝 -y 长；opt.flat = 平口（刀尖在石头/土里，看不见）
// opt.broken = 锯齿断口
function katanaBlade(w, len, curve, p, opt) {
  opt = opt || {};
  const alpha = opt.alpha === undefined ? 1 : opt.alpha;
  const N = 12;
  const L = [], R = [];
  for (let i = 0; i <= N; i++) {
    const tt = i / N;
    const cx = curve * tt * tt;          // 轻微上弯
    const cy = -len * tt;
    // 刀身：靠刀尖那头略收（武士刀本来就不是等粗的直棍）
    const hw = w * (0.90 + 0.10 * tt);
    L.push([cx - hw, cy]);
    R.push([cx + hw, cy]);
  }
  const tipX = curve + w * 0.05;
  if (opt.flat) {
    // 平口：宽度原样保留，被镡压住
  } else if (opt.broken) {
    // 锯齿断口
    L[N] = [tipX - w * 0.9, -len];
    R[N] = [tipX + w * 0.95, -len - w * 0.5];
  } else {
    // 切先：最后收成一个尖
    L[N] = [tipX, -len];
    R[N] = [tipX, -len];
  }
  D.save();
  D.globalAlpha = alpha;
  D.beginPath();
  D.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i <= N; i++) D.lineTo(L[i][0], L[i][1]);
  if (opt.broken) {                        // 断口的锯齿
    D.lineTo(tipX - w * 0.45, -len - w * 0.42);
    D.lineTo(tipX - w * 0.05, -len + w * 0.16);
    D.lineTo(tipX + w * 0.38, -len - w * 0.34);
  }
  for (let i = N; i >= 0; i--) D.lineTo(R[i][0], R[i][1]);
  D.closePath();

  // 填色：整片浅色，靠刃口一侧压一条暗调
  D.save();
  D.clip();
  D.fillStyle = p.blade;
  D.fillRect(-w * 3, -len - w * 4, w * 6, len + w * 8);
  const mg = D.createLinearGradient(-w, 0, w, 0);
  mg.addColorStop(0, rgba(p.bladeEdge, 0.30));
  mg.addColorStop(0.22, rgba(p.bladeEdge, 0));
  mg.addColorStop(0.80, rgba(p.bladeEdge, 0));
  mg.addColorStop(1, rgba(p.bladeEdge, 0.18));
  D.fillStyle = mg;
  D.fillRect(-w * 3, -len - w * 4, w * 6, len + w * 8);
  // 刃文：贴着刃口的一条细线（等宽，不跟着刀身变形）
  D.strokeStyle = rgba(p.bladeEdge, 0.68);
  D.lineWidth = Math.max(0.9, w * 0.17);
  D.beginPath();
  D.moveTo(-w * 0.80, 0);
  for (let i = 1; i <= N; i++) {
    const tt = i / N;
    D.lineTo(curve * tt * tt - w * 0.80, -len * tt * (0.985));
  }
  D.stroke();
  // 刀背高光
  D.strokeStyle = 'rgba(255,255,255,.9)';
  D.lineWidth = Math.max(0.6, w * 0.12);
  D.beginPath();
  D.moveTo(w * 0.78, 0);
  for (let i = 1; i <= N; i++) {
    const tt = i / N;
    D.lineTo(curve * tt * tt + w * 0.78, -len * tt);
  }
  D.stroke();
  D.restore();

  // 外轮廓
  D.strokeStyle = p.bladeEdge;
  D.lineWidth = Math.max(1, w * 0.17);
  D.lineJoin = 'round';
  D.stroke();
  D.restore();
}

// 柄：从原点沿 -y 长出去（0 是镡那一头，-gripLen 是柄头）
function katanaGrip(w, gripLen, p, opt) {
  opt = opt || {};
  const alpha = opt.alpha === undefined ? 1 : opt.alpha;
  D.save();
  D.globalAlpha = alpha;
  // 柄身
  D.fillStyle = p.grip;
  D.fillRect(-w * 0.52, -gripLen, w * 1.04, gripLen);
  D.strokeStyle = p.bladeEdge;
  D.lineWidth = Math.max(0.8, w * 0.16);
  D.strokeRect(-w * 0.52, -gripLen, w * 1.04, gripLen);
  // 菱形缠绳
  const n = Math.max(2, Math.round(gripLen / (w * 1.35)));
  D.fillStyle = p.blade;
  for (let i = 0; i < n; i++) {
    const cy = -gripLen + gripLen * (i + 0.5) / n;
    const hh = Math.min(w * 0.42, gripLen / n * 0.36);
    D.beginPath();
    D.moveTo(0, cy - hh);
    D.lineTo(w * 0.36, cy);
    D.lineTo(0, cy + hh);
    D.lineTo(-w * 0.36, cy);
    D.closePath();
    D.fill();
  }
  // 柄头
  D.fillStyle = p.bladeEdge;
  D.beginPath();
  D.ellipse(0, -gripLen, w * 0.62, Math.max(1.4, w * 0.28), 0, 0, 6.2832);
  D.fill();
  D.restore();
}

// 镡：一道细十字（参考图是薄薄一片）
function katanaGuard(w, p, alpha) {
  D.save();
  D.globalAlpha = alpha === undefined ? 1 : alpha;
  D.fillStyle = p.bladeEdge;
  D.beginPath();
  D.ellipse(0, 0, w * 2.5, Math.max(1.8, w * 0.38), 0, 0, 6.2832);
  D.fill();
  D.fillStyle = rgba(p.blade, 0.55);
  D.beginPath();
  D.ellipse(0, -Math.max(0.6, w * 0.10), w * 2.2, Math.max(0.9, w * 0.14), 0, 0, 6.2832);
  D.fill();
  D.restore();
}

/* ---- 刀：一把样板刀 + 外部摆位表（坐标由编辑器导出） ---- */
const SWORD = { blade: 62, w: 5.6, grip: 32 };
const SWORD_DECOR = [
  { x: 679, y: 175, a: 84,   s: 0.66 },
  { x: 650, y: 221, a: -100, s: 0.60 },
  { x: 453, y: 131, a: -72,  s: 0.78 },
  { x: 272, y: 376, a: -17,  s: 0.69 },
  { x: 596, y: 411, a: 15,   s: 0.83 },
  { x: 60,  y: 512, a: -20,  s: 1.21 },
  { x: 907, y: 511, a: 12,   s: 1.38 },
  { x: 187, y: 529, a: -5,   s: 1.31 },
  { x: 404, y: 368, a: 6,    s: 0.72 },
  { x: 352, y: 307, a: 12,   s: 0.36 },
  { x: 338, y: 190, a: 66,   s: 0.44 },
  { x: 312, y: 73,  a: -57,  s: 0.48 },
  { x: 114, y: 116, a: 81,   s: 0.92 },
  { x: 104, y: 251, a: -78,  s: 0.96 },
  { x: 848, y: 157, a: 75,   s: 0.96 },
  { x: 477, y: 241, a: 72,   s: 0.84 },
  { x: 18,  y: 100, a: 57,   s: 0.44 },
];

// (x,y) = 刀身入石点；ang 弧度；sc 缩放
function drawSword(x, y, ang, sc, pal) {
  const p = pal || P;
  D.save();
  D.translate(x, y);
  D.rotate(ang);
  D.scale(sc, sc);
  // 入石口
  D.fillStyle = rgba(p.bladeEdge, 0.92);
  D.beginPath(); D.ellipse(0, 0, SWORD.w * 1.3, SWORD.w * 0.62, 0, 0, 6.2832); D.fill();
  D.strokeStyle = rgba(p.bladeEdge, 0.7);
  D.lineWidth = Math.max(0.8, SWORD.w * 0.16);
  for (let i = 0; i < 2; i++) {
    const a2 = i ? 0.5 : -0.6;
    D.beginPath();
    D.moveTo(Math.cos(a2) * SWORD.w * 1.1, Math.sin(a2) * SWORD.w * 0.58);
    D.lineTo(Math.cos(a2) * SWORD.w * 1.9, Math.sin(a2) * SWORD.w * 0.95);
    D.stroke();
  }
  D.translate(0, -SWORD.w * 0.3);
  katanaBlade(SWORD.w, SWORD.blade, 0, p, { flat: true });
  D.translate(0, -SWORD.blade);
  katanaGuard(SWORD.w, p);
  D.translate(0, -Math.max(1, SWORD.w * 0.3));
  katanaGrip(SWORD.w, SWORD.grip, p);
  D.restore();
}

/* ---- ① 插在废墟里的刀：刀身扎进石头，镡和柄露在外面 ---- */
// (x,y) = 刀身入石的那个点；刀从石面往外长 outLen，之后是镡、柄
function embeddedSword(x, y, ang, outLen, p, opt) {
  opt = opt || {};
  const w = opt.w || 4.5;
  const alpha = opt.alpha === undefined ? 1 : opt.alpha;
  D.save();
  D.translate(x, y);
  D.rotate(ang);
  D.globalAlpha = alpha;
  // 入石口：一圈暗 + 两道碎屑，卖「扎进去」
  D.fillStyle = rgba(p.bladeEdge, 0.92);
  D.beginPath(); D.ellipse(0, 0, w * 1.25, w * 0.6, 0, 0, 6.2832); D.fill();
  D.strokeStyle = rgba(p.bladeEdge, 0.7);
  D.lineWidth = Math.max(0.8, w * 0.16);
  for (let i = 0; i < 2; i++) {
    const a2 = i ? 0.5 : -0.6;
    D.beginPath();
    D.moveTo(Math.cos(a2) * w * 1.15, Math.sin(a2) * w * 0.6);
    D.lineTo(Math.cos(a2) * w * 1.9, Math.sin(a2) * w * 0.95);
    D.stroke();
  }
  // 刀身：平口（刀尖在石头里，看不到）
  D.translate(0, -w * 0.25);
  katanaBlade(w, outLen, opt.curve || 0, p, { alpha: alpha, flat: true, broken: false });  // 外端平口，被镡压住
  D.translate(0, -outLen);
  if (opt.hilt !== false) {
    katanaGuard(w, p, alpha);
    D.translate(0, -Math.max(1, w * 0.3));
    katanaGrip(w, opt.gripLen || w * 9, p, { alpha: alpha });
  }
  D.restore();
}

/* ---- ② 插在地上的刀：刀尖扎进土里，镡贴地，柄朝上 ---- */
function plantedSword(x, y, tilt, bladeLen, p, opt) {
  opt = opt || {};
  const w = opt.w || 6;
  const alpha = opt.alpha === undefined ? 1 : opt.alpha;
  const gripLen = opt.gripLen || bladeLen * 0.30;
  D.save();
  D.translate(x, y);
  D.rotate(tilt);
  // 刀身：从镡往下长（刀尖在土里）
  D.save();
  D.translate(0, -bladeLen);
  D.scale(1, -1);
  katanaBlade(w, bladeLen, opt.curve || 0, p, { alpha: alpha });
  D.restore();
  // 镡贴在地面附近
  D.translate(0, -bladeLen);
  katanaGuard(w, p, alpha);
  D.translate(0, -Math.max(1, w * 0.3));
  katanaGrip(w, gripLen, p, { alpha: alpha });
  D.restore();
}

// 注连绳
function shimenawa(x1, y1, x2, y2, sag, p, opt) {
  opt = opt || {};
  const alpha = opt.alpha === undefined ? 1 : opt.alpha;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + sag;
  const thick = opt.thick || 8;
  const path = (off) => {
    D.beginPath();
    D.moveTo(x1, y1 + off);
    D.quadraticCurveTo(mx, my + off, x2, y2 + off);
  };
  D.save();
  D.globalAlpha = alpha;
  D.lineCap = 'round';
  D.strokeStyle = p.rope;
  D.lineWidth = thick;
  path(0); D.stroke();
  D.strokeStyle = rgba(p.ropeHi, 0.24);
  D.lineWidth = thick * 0.22;
  path(-thick * 0.20); D.stroke();
  D.strokeStyle = rgba(p.bladeEdge, 0.32);
  D.lineWidth = Math.max(1, thick * 0.12);
  const seg = Math.max(14, Math.round(thick * 3.4));
  for (let i = 1; i < seg; i++) {
    const t = i / seg, mt = 1 - t;
    const px = mt * mt * x1 + 2 * mt * t * mx + t * t * x2;
    const py = mt * mt * y1 + 2 * mt * t * my + t * t * y2;
    D.beginPath();
    D.moveTo(px - thick * 0.22, py - thick * 0.38);
    D.lineTo(px + thick * 0.22, py + thick * 0.38);
    D.stroke();
  }
  if (opt.knot) {
    const kt = opt.knotT === undefined ? 0.5 : opt.knotT;
    const mt = 1 - kt;
    const kx = mt * mt * x1 + 2 * mt * kt * mx + kt * kt * x2;
    const ky = mt * mt * y1 + 2 * mt * kt * my + kt * kt * y2;
    D.fillStyle = p.rope;
    D.beginPath(); D.ellipse(kx, ky, thick * 1.55, thick * 1.15, 0.28, 0, 6.2832); D.fill();
    D.strokeStyle = rgba(p.ropeHi, 0.40);
    D.lineWidth = Math.max(1, thick * 0.14);
    D.beginPath(); D.ellipse(kx, ky, thick * 1.1, thick * 0.72, 0.28, 0, 6.2832); D.stroke();
    if (opt.shide !== false) {
      D.fillStyle = p.blade;
      for (const dx of [-thick * 1.6, thick * 1.6]) {
        D.beginPath();
        D.moveTo(kx + dx, ky + thick * 0.4);
        D.lineTo(kx + dx + thick * 0.9, ky + thick * 1.0);
        D.lineTo(kx + dx + thick * 0.3, ky + thick * 2.1);
        D.lineTo(kx + dx + thick * 1.2, ky + thick * 2.7);
        D.lineTo(kx + dx + thick * 0.6, ky + thick * 3.8);
        D.lineTo(kx + dx - thick * 0.2, ky + thick * 1.3);
        D.closePath();
        D.fill();
      }
    }
  }
  D.restore();
}

/* ============================================================================
   4. 场景
   ============================================================================ */
function persp(d) {
  return { y: HOR + (GROUND - HOR) * d, s: 0.16 + d * 1.02 };
}

  /* ---------- 十字群：固定排布 ---------- */
  function crossList() {
    const crosses = [];
    for (let i = 0; i < 13; i++) {
      crosses.push({
        d: 0.03 + hsh(i, 3) * 0.10, x: -30 + i * 80 + hsh(i, 7) * 36,
        hm: 0.40 + hsh(i, 11) * 0.26, wm: 0.85, barY: 0.60 + hsh(i, 13) * 0.14,
      });
    }
    for (let i = 0; i < 7; i++) {
      crosses.push({
        d: 0.30 + hsh(i, 23) * 0.32, x: 40 + i * 150 + (hsh(i, 27) - 0.5) * 66,
        hm: 0.62 + hsh(i, 31) * 0.34, wm: 1.0 + hsh(i, 33) * 0.28,
        barY: 0.52 + hsh(i, 37) * 0.16,
      });
    }
    for (let i = 0; i < 2; i++) {
      crosses.push({
        d: 0.80 + hsh(i, 41) * 0.12, x: 212 + i * 536 + (hsh(i, 43) - 0.5) * 56,
        hm: 0.92 + hsh(i, 47) * 0.20, wm: 1.15, barY: 0.52,
      });
    }
    crosses.push({ d: 1.16, x: 104, hm: 1.45, wm: 2.1, barY: 0.66 });
    crosses.push({ d: 1.22, x: 856, hm: 1.52, wm: 2.15, barY: 0.62 });
    crosses.push({ d: 1.30, x: -26, hm: 1.55, wm: 1.7, barY: 0.70 });
    crosses.push({ d: 1.34, x: W + 24, hm: 1.58, wm: 1.7, barY: 0.66 });
    crosses.sort((p1, p2) => p1.d - p2.d);
    return crosses;
  }

  /* ---------- 静态层：地面 / 十字 / 碎石 / 暗角 / 刀剑 ---------- */
  function paintWorld(c) {
    D = c;
    // 地面
    const soil = D.createLinearGradient(0, HOR, 0, H);
    soil.addColorStop(0, rgba(P.ground, 0.72));
    soil.addColorStop(0.35, rgba(P.ground, 0.86));
    soil.addColorStop(0.72, P.ground);
    soil.addColorStop(1, rgba(P.ground, 0.99));
    D.fillStyle = soil;
    D.fillRect(0, HOR, W, H - HOR);
    // 地平线：实线 + 上方亮边
    D.save();
    D.strokeStyle = P.ground;
    D.lineWidth = 2.6;
    D.beginPath();
    D.moveTo(-2, HOR);
    for (let i = 0; i <= 24; i++) D.lineTo(-2 + (W + 4) * i / 24, HOR + (hsh(i, 211) - 0.5) * 1.6);
    D.stroke();
    D.strokeStyle = 'rgba(255,255,255,.55)';
    D.lineWidth = 1.4;
    D.beginPath();
    D.moveTo(-2, HOR - 2.2);
    for (let i = 0; i <= 24; i++) D.lineTo(-2 + (W + 4) * i / 24, HOR - 2.2 + (hsh(i, 213) - 0.5) * 1.2);
    D.stroke();
    D.restore();

    // 十字废墟
    const crosses = crossList();
    for (const cr of crosses) {
      const pr = persp(cr.d);
      const h = cr.hm * 620 * pr.s;
      const w = Math.min(cr.wm * (10 + 30 * pr.s), 44);
      const barAbs = Math.min(h * 0.78, 90 + (cr.barY === undefined ? 150 : cr.barY * 260) + hsh(cr.x, 5) * 50);
      const barYf = barAbs / h;
      const pal = depthPal(cr.d);
      d_hatch = cr.d > 0.75;
      stoneCross(cr.x, pr.y, w, h, pal, {
        alpha: 0.72 + cr.d * 0.28, barY: barYf, barW: 3.0 + hsh(cr.x, 9) * 0.6,
        barH: 1.15, tilt: (hsh(cr.x, 13) - 0.5) * 0.05,
      });
      d_hatch = false;
    }

    // 碎石
    D.fillStyle = P.groundHi;
    D.globalAlpha = 0.40;
    D.beginPath();
    D.moveTo(0, GROUND + 2);
    for (let i = 0; i <= 66; i++) {
      const x = (W * i) / 66;
      D.lineTo(x, GROUND + 2 - hsh(i, 107) * (4 + hsh(i, 109) * 15));
    }
    D.lineTo(W, GROUND + 16); D.lineTo(0, GROUND + 16);
    D.closePath(); D.fill();
    D.globalAlpha = 1;
    for (let i = 0; i < 54; i++) {
      const x = hsh(i, 113) * W;
      const y = GROUND + 12 + hsh(i, 127) * 70;
      const w2 = 9 + hsh(i, 131) * 34;
      D.save();
      D.translate(x, y);
      D.rotate((hsh(i, 137) - 0.5) * 1.1);
      D.globalAlpha = 0.44 + hsh(i, 139) * 0.46;
      D.fillStyle = P.stoneLo;
      D.fillRect(-w2 / 2, -w2 * 0.28, w2, w2 * 0.56);
      D.fillStyle = rgba(P.stoneHi, 0.16);
      D.fillRect(-w2 / 2, -w2 * 0.28, w2, 2);
      D.fillStyle = rgba(P.bladeEdge, 0.30);
      D.fillRect(-w2 / 2, w2 * 0.24, w2, 1.4);
      D.restore();
    }

    // 暗角
    const vig = D.createRadialGradient(W / 2, H * 0.5, 200, W / 2, H * 0.5, 660);
    vig.addColorStop(0, P.vign + '0)');
    vig.addColorStop(1, P.vign + '0.50)');
    D.fillStyle = vig;
    D.fillRect(0, 0, W, H);

    // 刀剑（编辑器导出的坐标）
    for (const sd of SWORD_DECOR) drawSword(sd.x, sd.y, sd.a * Math.PI / 180, sd.s);

    D = null;
  }

  /* ---------- 天空 ---------- */
  function drawSky(c) {
    const sky = c.createLinearGradient(0, 0, 0, HOR + 60);
    sky.addColorStop(0, P.sky[0]);
    sky.addColorStop(0.58, P.sky[1]);
    sky.addColorStop(1, P.sky[2]);
    c.fillStyle = sky;
    c.fillRect(0, 0, W, HOR + 60);
  }

  /* ---------- 黑日：缓慢漂移 ---------- */
  function drawSun(c, time, prog) {
    const R = 92;
    const dx0 = 520 + Math.sin(time * 0.0042) * 52;
    const dy0 = 138 + Math.sin(time * 0.0061 + 1.3) * 15;
    c.fillStyle = P.disc;
    c.beginPath(); c.arc(dx0, dy0, R, 0, 6.2832); c.fill();
    const rim = c.createLinearGradient(dx0 - R, dy0 - R, dx0 + R, dy0 + R);
    rim.addColorStop(0, 'rgba(255,255,255,.95)');
    rim.addColorStop(0.55, 'rgba(255,255,255,.30)');
    rim.addColorStop(1, 'rgba(255,255,255,0)');
    c.strokeStyle = rim;
    c.lineWidth = Math.max(2, R * 0.032);
    c.beginPath(); c.arc(dx0, dy0, R + 1.5, 0, 6.2832); c.stroke();

    // 领域剩余时间：黑日外一圈白色进度环，像时钟一样从 12 点顺时针消掉
    if (prog !== undefined) {
      const left = 1 - Math.max(0, Math.min(1, prog));
      const RR = R - 11;      // 环画在黑日内部
      if (left > 0.002) {
        const A0 = -Math.PI / 2, A1 = A0 + left * 6.2832;
        c.strokeStyle = 'rgba(255,255,255,.92)';
        c.lineWidth = 1.6;
        c.lineCap = 'butt';
        c.beginPath();
        c.arc(dx0, dy0, RR, A0, A1);
        c.stroke();
      }
    }
  }

  /* ---------- 注连绳：被风吹动 ---------- */
  function drawRopes(c, time) {
    D = c;
    const crosses = crossList();
    const big = crosses.filter(x => x.d > 0.70).sort((p1, p2) => p1.x - p2.x);
    for (let i = 0; i + 1 < big.length; i += 2) {
      const ca = big[i], cb = big[i + 1];
      const pa = persp(ca.d), pb = persp(cb.d);
      const ha = Math.min(ca.hm * 620 * pa.s, 900);
      const hb = Math.min(cb.hm * 620 * pb.s, 900);
      const barA = Math.min(ha * 0.78, 240);
      const barB = Math.min(hb * 0.78, 240);
      const s1 = Math.sin(time * 0.021 + i * 1.7) * 7;
      const s2 = Math.cos(time * 0.017 + i * 1.1) * 6;
      shimenawa(ca.x + s1 * 0.4, pa.y - barA + 26 + s1,
                cb.x + s2 * 0.4, pb.y - barB + 26 + s2,
                (cb.x - ca.x) * 0.09 + 26 + Math.sin(time * 0.026 + i) * 6,
        depthPal(Math.min(ca.d, cb.d)),
        { alpha: 0.84, thick: 3.5 + pa.s * 4.5, knot: true, knotT: 0.3 + hsh(i, 97) * 0.32 });
    }
    // 前景那条粗绳
    const s3 = Math.sin(time * 0.014) * 6;
    const s4 = Math.cos(time * 0.011 + 0.8) * 5;
    shimenawa(-60, 44 + s3, W + 60, 70 + s4, 104,
      P, { alpha: 0.34, thick: 13, knot: true, knotT: 0.24, shide: false });
    D = null;
  }

  /* ---------- 雾：贴着地面漂 ---------- */
  function drawFog(c, time) {
    // 贴地浓雾
    const gf = c.createLinearGradient(0, GROUND - 130, 0, H);
    gf.addColorStop(0, P.haze + '0)');
    gf.addColorStop(0.55, P.haze + (0.26 + Math.sin(time * 0.02) * 0.04).toFixed(3) + ')');
    gf.addColorStop(1, P.haze + '0.05)');
    c.fillStyle = gf;
    c.fillRect(0, GROUND - 130, W, H - GROUND + 130);
    // 横向漂移的雾团
    for (let i = 0; i < 4; i++) {
      const seed = i * 37.13;
      const speed = 0.16 + (i % 3) * 0.10;
      const bx = ((time * speed + seed * 11) % (W + 520)) - 260;
      const by = HOR + 26 + (i % 4) * 42 + Math.sin(time * 0.013 + i) * 7;
      const rr = 150 + (i % 3) * 78;
      const g = c.createRadialGradient(bx, by, 0, bx, by, rr);
      g.addColorStop(0, P.haze + '0.085)');
      g.addColorStop(1, P.haze + '0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(bx, by, rr, 0, 6.2832); c.fill();
    }
  }

  return { paintWorld: paintWorld, drawSky: drawSky, drawSun: drawSun,
           drawRopes: drawRopes, drawFog: drawFog };
})();

// ================= 乙骨的术式特效 =================
// ① 咒言（白）：前方浮出「不 准 动」三个大字，随音浪往外扩、慢慢淡掉
// ② 定身：被压住的敌人头顶不断落下白色的重力线条，脚下浮起一圈重压的阴影
// ③ 填充术式：对应颜色的光球绕着乙骨盘旋，再收进队列
// ④ 雅各布天梯（黄）：光柱两侧展开一对天使之翼，头顶浮起光环
function drawYutaFx() {
  const g = gojo;
  for (const wd of yutaWords) {
    const p = clamp(wd.t / wd.dur, 0, 1);
    const a = clamp(1 - p * p, 0, 1);
    const sc = 0.7 + p * 0.75;
    ctx.save();
    ctx.translate(wd.x + wd.dir * p * 30, wd.y - p * 18);
    ctx.scale(sc, sc);
    ctx.globalAlpha = a;
    ctx.globalCompositeOperation = 'lighter';
    ctx.font = 'bold 42px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(150,190,255,.45)';
    ctx.strokeText(wd.text, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(wd.text, 0, 0);
    ctx.restore();
  }
  // 咒言定身：从上往下压的黑色速度线（不是束缚那种圈）
  for (const pr of yutaPress) {
    const e = pr.e;
    if (!e) continue;
    const alive = (e === sukuna) ? e.hp > 0 : (e.alive && e.hp > 0);
    if (!alive) continue;
    const a = clamp(Math.min(pr.t / 4 - 1, (pr.dur - pr.t) / 14), 0, 1);
    if (a <= 0) continue;
    const bx = e.x;
    const top = e.y - e.h - 132, bot = GROUND - 2;
    const span = bot - top;
    ctx.save();
    ctx.globalAlpha = a;
    // ① 压下来的黑色气柱：上端透明，越接近地面越浓
    const cg = ctx.createLinearGradient(0, top, 0, bot);
    cg.addColorStop(0, 'rgba(0,0,0,0)');
    cg.addColorStop(0.45, 'rgba(0,0,0,0.20)');
    cg.addColorStop(0.85, 'rgba(0,0,0,0.42)');
    cg.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = cg;
    ctx.fillRect(bx - 52, top, 104, span);
    // ② 黑色速度线：粗细、长度、速度都不一样，一路往下刷
    ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const off = (i - 4.5) * 11.5;
      const xx = bx + off + Math.sin(frame * 0.18 + i) * 2.5;
      const spd = 10 + (i % 3) * 4;
      const y0 = top + ((frame * spd + i * 61) % span);
      const len = 34 + (i % 4) * 24;
      const y1 = Math.min(bot, y0 + len);
      if (y1 <= y0) continue;
      // 线体：纯黑，中间粗两头细
      const lg = ctx.createLinearGradient(0, y0, 0, y1);
      lg.addColorStop(0, 'rgba(0,0,0,0)');
      lg.addColorStop(0.35, 'rgba(0,0,0,' + (0.62 + (i % 3) * 0.10) + ')');
      lg.addColorStop(1, 'rgba(0,0,0,0.10)');
      ctx.strokeStyle = lg;
      ctx.lineWidth = 2.2 + (i % 3) * 1.8;
      ctx.beginPath();
      ctx.moveTo(xx, y0);
      ctx.lineTo(xx, y1);
      ctx.stroke();
      // 线一侧的极淡灰边，让黑线在黑底上也能看出来
      ctx.strokeStyle = 'rgba(210,220,245,0.10)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(xx + 1.6, y0);
      ctx.lineTo(xx + 1.6, y1);
      ctx.stroke();
    }
    // ③ 被压出来的地面暗斑 + 一圈极淡的压痕
    const gp = ctx.createRadialGradient(bx, GROUND - 1, 0, bx, GROUND - 1, 86);
    gp.addColorStop(0, 'rgba(0,0,0,0.55)');
    gp.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gp;
    ctx.beginPath(); ctx.ellipse(bx, GROUND - 1, 86, 21, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(bx, GROUND - 1, 56, 14, 0, 0, Math.PI * 2); ctx.stroke();
    // ④ 剩余时间
    ctx.globalAlpha = a * 0.85;
    ctx.fillStyle = '#e8ecf6';
    ctx.font = 'bold 12px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.fillText('定身 ' + ((pr.dur - pr.t) / 60).toFixed(1) + 's', bx, top + 14);
    ctx.restore();
  }
  // ③ 填充术式的光球：从身前升起、绕着乙骨转一圈半，再收进队列
  if (g && g.key === 'yuta') {
    for (const of of yutaOrbFx) {
      const p = clamp(of.t / of.dur, 0, 1);
      const col = yutaOrbCol(of.kind), core = yutaOrbCore(of.kind);
      const fade = Math.sin(Math.PI * p);                   // 起落都平滑
      const rad = 34 + 44 * (1 - p);                        // 越转越贴近身体
      for (let i = 0; i < 3; i++) {
        const ang = p * Math.PI * 3 + i * (Math.PI * 2 / 3);
        const ox = g.x + Math.cos(ang) * rad;
        const oy = g.y - g.h / 2 + Math.sin(ang) * rad * 0.62 - 6;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.globalCompositeOperation = 'lighter';
        const glow = ctx.createRadialGradient(ox, oy, 0, ox, oy, 26);
        glow.addColorStop(0, hexA(core, 1));
        glow.addColorStop(0.32, hexA(col, 0.85));
        glow.addColorStop(0.62, hexA(col, 0.35));
        glow.addColorStop(1, hexA(col, 0));
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(ox, oy, 26, 0, Math.PI * 2); ctx.fill();
        // 球心：实心亮核 + 一圈暗描边，白天/黑夜都看得清
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(ox, oy, 6.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = core;
        ctx.beginPath(); ctx.arc(ox, oy, 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
  }
  // ④ 雅各布天梯：一对天使之翼 + 头顶光环
  for (const hl of yutaHalo) {
    const e = hl.e;
    const alive = e ? ((e === sukuna) ? e.hp > 0 : (e.alive && e.hp > 0)) : true;
    const p = clamp(hl.t / hl.dur, 0, 1);
    const a = alive ? clamp(Math.min(hl.t / 5, (hl.dur - hl.t) / 16), 0, 1) : clamp((hl.dur - hl.t) / 16, 0, 1);
    if (a <= 0) continue;
    const bx = e ? e.x : hl.x;
    // 六道金色光索螺旋缠下，越接近底部摇晃越小，最后汇成一根
    const build = Math.min(1, p * 6.0);          // 落得干脆：约 1/6 时长就砸到底
    const fade = 1 - Math.pow(p, 2.6) * 0.55;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const off = 26 + i * 7;
      ctx.strokeStyle = hexA(hl.color, (0.46 - i * 0.055) * a * fade);
      ctx.lineWidth = 6 - i * 0.7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let k = 0; k <= 22; k++) {
        const tt = k / 22;
        const y = -40 + (GROUND + 40) * tt * build;
        const wob = Math.sin(tt * 7 + i * 1.07 + frame * 0.05) * off * (1 - tt * 0.86);
        const x = bx + wob;
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // 中心主柱
    const pg = ctx.createLinearGradient(0, -40, 0, GROUND);
    pg.addColorStop(0, hexA(hl.color, 0));
    pg.addColorStop(0.35, hexA(hl.color, 0.42 * a * fade));
    pg.addColorStop(1, 'rgba(255,248,214,' + (0.85 * a * fade) + ')');
    ctx.fillStyle = pg;
    const pw2 = 15 + Math.sin(frame * 0.3) * 3;
    ctx.fillRect(bx - pw2, -40, pw2 * 2, (GROUND + 40) * build);
    // 落地：地面金色光环（贴地椭圆）+ 地面亮斑，两层一起扩
    const land = clamp((p - 0.10) / 0.60, 0, 1);
    if (land > 0 && land < 1) {
      const rr1 = 24 + land * 168;
      ctx.strokeStyle = hexA('#fffdf2', (0.85 * (1 - land)) * a);
      ctx.lineWidth = 7 * (1 - land) + 1;
      ctx.beginPath();
      ctx.ellipse(bx, GROUND - 1, rr1, rr1 * 0.26, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = hexA(hl.color, (0.75 * (1 - land)) * a);
      ctx.lineWidth = 3 * (1 - land) + 0.8;
      const rr2 = 14 + land * 108;
      ctx.beginPath();
      ctx.ellipse(bx, GROUND - 1, rr2, rr2 * 0.26, 0, 0, Math.PI * 2);
      ctx.stroke();
      const gp = ctx.createRadialGradient(bx, GROUND - 1, 0, bx, GROUND - 1, 90);
      gp.addColorStop(0, 'rgba(255,248,214,' + (0.50 * (1 - land)).toFixed(3) + ')');
      gp.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = gp;
      ctx.beginPath();
      ctx.ellipse(bx, GROUND - 1, 90, 90 * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
// 烘焙：地面 + 废墟 + 碎石 + 刀剑（透明底，叠在天空之上）
let YUTA_BG_CACHE = null;
function yutaBake() {
  const pw = cv.width, ph = cv.height, key = pw + 'x' + ph;
  if (YUTA_BG_CACHE && YUTA_BG_CACHE.key === key) return YUTA_BG_CACHE.cv;
  const bg = document.createElement('canvas');
  bg.width = pw; bg.height = ph;
  const bb = bg.getContext('2d');
  bb.setTransform(pw / W, 0, 0, pw / W, 0, 0);
  YUTA_DOM.paintWorld(bb);
  YUTA_BG_CACHE = { key: key, cv: bg };
  bg.renderVersion=1;
  return bg;
}

// 领域覆盖：从乙骨脚下向四周铺开；收束时缩回他身上
const YUTA_DOM_IN = 84;      // 展开 1.4 秒
const YUTA_DOM_OUT = 100;    // 收束 1.67 秒

// 展开或收束时只画一次底图，径向遮罩随技能时钟变化。
function domainReveal(d, cx, cy, paint) {
  const pIn = clamp(d.t / YUTA_DOM_IN, 0, 1);
  const pOut = clamp((d.dur - d.t) / (d.out || YUTA_DOM_OUT), 0, 1);
  const p = Math.min(pIn, pOut);
  if (p <= 0.002) return;
  // smoothstep 再压 1.35 次方：开头几帧真的只是一个点，末段又能平滑停住
  const ease = Math.pow(p * p * (3 - 2 * p), 1.35);
  // 半径留够余量：羽化从 0.62R 才开始，R 得比最远角大不少
  const maxR = Math.hypot(Math.max(cx, W - cx) + 40, Math.max(cy, H - cy) + 40) * 1.6;
  const R = Math.max(1, maxR * ease);
  const diag = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));

  // 完全展开：直接画
  if (p >= 0.999) { paint(); return; }

  // 圆已经盖住整个可见区域：羽化没有意义，画一遍就够。
  // （否则 R 很大时会变成「叠 10 个全屏」，实测 t=83 那一帧要 100ms）
  if (R*.62 >= diag) { paint(); return; }

  const width = Math.min(domainWidth(), FX_LOW ? 640 : W);
  if (ctx.device) {
    const main=ctx;
    return GameRender.EffectRenderer.reveal(main,width,cx,cy,R,b=>{
      ctx=b;
      try { paint(); } finally { ctx=main; }
    });
  }
  const layer = revealLayer || (revealLayer = document.createElement('canvas'));
  const height = Math.round(width * H / W);
  if (layer.width !== width) { layer.width=width; layer.height=height; }
  const target = ctx;
  ctx = layer.getContext('2d');
  ctx.save();
  try {
    ctx.setTransform(width/W,0,0,height/H,0,0);
    ctx.clearRect(0,0,W,H);
    ctx.save();
    try { paint(); } finally { ctx.restore(); }
    const mask=ctx.createRadialGradient(cx,cy,R*.62,cx,cy,R);
    mask.addColorStop(0,'black'); mask.addColorStop(1,'transparent');
    ctx.globalCompositeOperation='destination-in';
    ctx.fillStyle=mask;
    ctx.fillRect(0,0,W,H);
  } finally { ctx.restore(); ctx=target; }
  ctx.drawImage(layer,0,0,W,H);
}
let revealLayer;

// 真赝相爱：乙骨自己的领域
function drawYutaDomain(d) {
  const t = d.t;
  const baked = yutaBake();
  const o = d.owner || gojo;
  domainReveal(d, o.x, o.y - o.h * 0.5, function () {
    YUTA_DOM.drawSky(ctx);
    YUTA_DOM.drawSun(ctx, t, clamp(d.t / Math.max(1, d.dur), 0, 1));
    ctx.drawImage(baked, 0, 0, cv.width, cv.height, 0, 0, W, H);
    YUTA_DOM.drawRopes(ctx, t);
    YUTA_DOM.drawFog(ctx, t);
  });
}
