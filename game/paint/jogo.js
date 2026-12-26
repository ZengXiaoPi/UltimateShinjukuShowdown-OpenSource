// ---------- 漏瑚 · 盖棺铁围山 / 熔岩 / 陨石 / 火海 ----------
// 领域：暗红火山天空 + 铁山剪影 + 底部岩浆湖 + 浮游火星
// 确定性伪随机：领域里的静物（浮壳 / 碎屑 / 亮点）每帧必须落在同一处，
// 用 Math.random 会让整片岩浆「发抖」
function jogoRng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// 弱化版暗角：只压四角，别把地面压黑
function jogoDomainVignette(c, a1, a2) {
  const vg = c.createRadialGradient(W / 2, H * 0.46, H * 0.34, W / 2, H * 0.46, W * 0.84);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(0.62, 'rgba(6,2,3,' + a1 + ')');
  vg.addColorStop(1, 'rgba(4,1,2,' + a2 + ')');
  c.fillStyle = vg; c.fillRect(0, 0, W, H);
}

// 领域的「静物层」烘焙
// 天空 / 灰云 / 远山 / 远景岩浆原 / 主火山 / 熔岩流 / 近景岩浆海 / 浮壳 / 壳缝亮点
// 这些东西一帧都没动过，却要每帧重画 150+ 个径向渐变 —— 实测 8ms/帧，
// 手机端直接把 16.7ms 的预算吃掉一半。烘到离屏画布，之后每帧只贴一次。
// 离屏分辨率跟主画布 1:1（内部逻辑坐标仍是 960×540），所以贴上去不糊。
const JOGO_DOM_CACHE = {};
function jogoDomainLayer(name, paint) {
  const key = cv.width + 'x' + cv.height;
  let slot = JOGO_DOM_CACHE[name];
  if (!slot) slot = JOGO_DOM_CACHE[name] = { cv: null, ctx: null, key: '' };
  if (slot.cv && slot.key === key) return slot.cv;
  if (!slot.cv) slot.cv = document.createElement('canvas');
  if (slot.cv.width !== cv.width || slot.cv.height !== cv.height) {
    slot.cv.width = cv.width;
    slot.cv.height = cv.height;
    slot.ctx = null;                 // 尺寸变了，上下文状态全部重置
  }
  if (!slot.ctx) slot.ctx = slot.cv.getContext('2d');
  const g = slot.ctx;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, slot.cv.width, slot.cv.height);
  g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  paint(g);
  slot.key = key;
  slot.cv.renderVersion=key;
  return slot.cv;
}

// 漏瑚 · 领域「火山口边缘」
// 视角在火山口内部：头顶压一圈岩檐，中央一座主火山立在岩浆海里，
// 熔岩分段沿坡溢出、火山弹带尾迹抛出、远景两层矮山、稀疏灰烬雨。
// 站立线只有 GROUND 一带，所以把远景地表线抬到 400，
// 用 400 → 540 这 140px 一起当「地面」用（远段透视压缩、近段堆细节）。
function drawJogoDomain(d) {
  // 展开 / 收束的圆心跟着施术者：从漏瑚身上长出来，结束时也缩回他身上
  const ow = d.owner;
  const cx = (ow && isFinite(ow.x)) ? clamp(ow.x, 30, W - 30) : W / 2;
  const cy = (ow && isFinite(ow.y)) ? clamp(ow.y - (ow.h || 0) * 0.5, 30, H - 30) : H / 2 - 40;
  domainReveal(d, cx, cy, () => {
    const c = ctx, t = d.t, G = GROUND, rng = jogoRng;
    const HZ = 400;
    const vx = W * 0.47, vh = 236, vw = 408, topY = G - vh;
    const RIM_H = 200;                 // 岩檐最多垂到 173，取 200 留余量

    // ── ① 静物层（烘一次，之后每帧贴一张）
    const bg = jogoDomainLayer('bg', (c) => {
      c.save();

      // 天幕：越靠近地面越亮，把「光从岩浆里来」交代清楚
      const sky = c.createLinearGradient(0, 0, 0, HZ + 24);
      sky.addColorStop(0.00, '#050308');
      sky.addColorStop(0.20, '#1c070e');
      sky.addColorStop(0.44, '#4a0f10');
      sky.addColorStop(0.66, '#7c210f');
      sky.addColorStop(0.86, '#a63610');
      sky.addColorStop(1.00, '#c65616');
      c.fillStyle = sky; c.fillRect(0, 0, W, H);

      // 灰烬云：压在天顶的几团暗云，别太实，否则像贴了块黑纸
      const r1 = rng(7717);
      for (let i = 0; i < 12; i++) {
        const px = r1() * W, py = 6 + r1() * 112;
        const rx = 96 + r1() * 186, ry = 15 + r1() * 28;
        const gg = c.createRadialGradient(px, py, 1, px, py, rx);
        const dd = 0.24 * (1 - py / 230);
        gg.addColorStop(0, 'rgba(10,4,7,' + (0.24 + dd).toFixed(3) + ')');
        gg.addColorStop(0.60, 'rgba(16,7,10,' + (0.09 + dd * 0.5).toFixed(3) + ')');
        gg.addColorStop(1, 'rgba(22,9,11,0)');
        c.fillStyle = gg;
        c.beginPath(); c.ellipse(px, py, rx, ry, 0, 0, 7); c.fill();
      }

      // 地平线热辉光（用椭圆铺满整个渐变范围，矩形的边会切出一道横线）
      c.save();
      c.globalCompositeOperation = 'lighter';
      const hglow = c.createRadialGradient(W * 0.5, HZ + 12, 20, W * 0.5, HZ + 12, W * 0.62);
      hglow.addColorStop(0, 'rgba(255,134,48,0.32)');
      hglow.addColorStop(0.42, 'rgba(255,104,34,0.13)');
      hglow.addColorStop(1, 'rgba(180,50,12,0)');
      c.fillStyle = hglow;
      c.beginPath(); c.ellipse(W * 0.5, HZ + 12, W * 0.62, W * 0.62, 0, 0, 7); c.fill();
      c.restore();

      // 远山：两层矮剪影，把主火山衬出纵深
      c.fillStyle = 'rgba(32,12,16,0.78)';
      c.beginPath(); c.moveTo(0, HZ + 8);
      for (let x = 0; x <= W; x += 12) {
        const hh = 16 + Math.abs(Math.sin(x * 0.0049 + 0.5)) * 42
                 + Math.sin(x * 0.0157 + 2.2) * 9 + Math.sin(x * 0.041) * 3;
        c.lineTo(x, HZ - hh);
      }
      c.lineTo(W, HZ + 8); c.closePath(); c.fill();
      c.fillStyle = 'rgba(20,8,10,0.87)';
      c.beginPath(); c.moveTo(0, HZ + 8);
      for (let x = 0; x <= W; x += 12) {
        const hh = 7 + Math.abs(Math.sin(x * 0.0063 + 2.9)) * 30
                 + Math.sin(x * 0.021 + 0.6) * 7;
        c.lineTo(x, HZ - hh);
      }
      c.lineTo(W, HZ + 8); c.closePath(); c.fill();

      // 远景熔岩原（山脚外两侧，透视压缩的碎光）
      const far = c.createLinearGradient(0, HZ, 0, G + 4);
      far.addColorStop(0, '#8a2a08');
      far.addColorStop(0.35, '#b8380c');
      far.addColorStop(0.72, '#dd5a12');
      far.addColorStop(1, '#f0822a');
      c.fillStyle = far; c.fillRect(0, HZ, W, G - HZ + 4);
      c.save();
      c.globalCompositeOperation = 'lighter';
      const fr = rng(3377);
      for (let i = 0; i < 10; i++) {
        const k = i / 9;
        const y = HZ + 2 + Math.pow(k, 1.6) * (G - HZ - 5);
        const al = 0.030 + k * 0.055;
        let x = -70;
        while (x < W + 70) {
          const len = 22 + fr() * 62;
          const dy = (fr() - 0.5) * (1.4 + k * 3.2);   // 每段自己错开高度，避免对齐成砖
          c.fillStyle = 'rgba(255,' + Math.round(150 + k * 46) + ',' + Math.round(64 + k * 40) + ',' + al.toFixed(3) + ')';
          c.fillRect(x, y + dy, len, 0.6 + k * 0.9);
          x += len + 18 + fr() * 54;
        }
      }

      // 远景原上的暗壳小块
      const fshell = rng(2211);
      for (let i = 0; i < 36; i++) {
        const y = HZ + 3 + fshell() * (G - HZ - 6);
        const k = (y - HZ) / (G - HZ);
        const w = 12 + k * 40 * fshell() + 6;
        const hh = 1.6 + k * 6;
        c.fillStyle = 'rgba(20,8,7,' + (0.20 + k * 0.26).toFixed(3) + ')';
        c.beginPath(); c.ellipse(fshell() * W, y, w, hh, 0, 0, 7); c.fill();
      }
      c.restore();

      // 主火山锥：整体一座剪影，力量在轮廓上，不加多余纹理
      // 山脊不是两条直线：左右轮廓各带台阶式起伏，剪影才像岩体而不是金字塔
      const jt = rng(6161);
      const edge = (dir) => {
        const pts = [];
        const N = 11;
        for (let i = 0; i < N; i++) {
          const k = i / (N + 0.55);
          const xx = vx + dir * vw * (0.545 - 0.500 * Math.pow(k, 1.10));
          const yy = G + 10 - (vh + 10) * Math.pow(k, 0.98);
          pts.push([xx + dir * (jt() - 0.5) * 10, yy + (jt() - 0.5) * 5]);
        }
        return pts;
      };
      c.save();
      c.beginPath();
      for (const [x, y] of edge(-1)) c.lineTo(x, y);
      c.lineTo(vx - vw * 0.030, topY + 3);          // 山顶的缺口：口沿凹下去一块
      c.lineTo(vx + vw * 0.024, topY + 12);
      c.lineTo(vx + vw * 0.074, topY + 5);
      for (const [x, y] of edge(1).reverse()) c.lineTo(x, y);
      c.lineTo(vx + vw * 0.56, G + 12);
      c.lineTo(vx - vw * 0.56, G + 12);
      c.closePath();
      c.fillStyle = 'rgba(6,3,4,0.99)';
      c.fill();
      c.clip();

      // 体块明暗：左侧被脚下岩浆烘暖，右侧沉进暗部。一整块渐变，
      // 别做成一层层横条 —— 横纹会让山变成布。
      const cs = c.createLinearGradient(vx - vw * 0.55, topY, vx + vw * 0.55, G);
      cs.addColorStop(0, 'rgba(62,28,18,0.50)');
      cs.addColorStop(0.40, 'rgba(22,10,9,0.20)');
      cs.addColorStop(1, 'rgba(0,0,0,0.50)');
      c.fillStyle = cs;
      c.fillRect(vx - vw * 0.62, topY - 12, vw * 1.24, vh + 34);

      c.globalCompositeOperation = 'lighter';
      // 纵向沟壑：越往上越细越淡，收在山顶
      for (let i = 0; i < 7; i++) {
        const sx = vx - vw * 0.34 + i * 46 + (i % 2) * 7;
        const tx = vx + (sx - vx) * 0.16;
        c.beginPath();
        c.moveTo(sx, G + 4);
        c.quadraticCurveTo(sx + (tx - sx) * 0.35, G - vh * 0.52, tx, topY + 40);
        c.strokeStyle = 'rgba(255,112,42,' + (0.014 + (i % 3) * 0.005).toFixed(3) + ')';
        c.lineWidth = 4.2 - i * 0.25;
        c.lineCap = 'round';
        c.stroke();
      }
      c.restore();

      // 山脚坡积：几块碎石剪影，把「山」和「熔岩原」的交界打散
      c.fillStyle = 'rgba(8,3,4,0.98)';
      for (const [dx, rw, rh] of [[-196, 34, 9], [-150, 22, 6], [-96, 28, 8], [86, 26, 8], [138, 34, 10], [192, 22, 6]]) {
        c.beginPath();
        c.ellipse(vx + dx, G - rh * 0.35 + 2, rw, rh, 0, 0, 7);
        c.fill();
      }

      c.save();
      c.globalCompositeOperation = 'lighter';
      // 山脚被岩浆烘出的暖光
      const warm = c.createLinearGradient(0, G - 140, 0, G + 12);
      warm.addColorStop(0, 'rgba(255,110,40,0)');
      warm.addColorStop(0.70, 'rgba(255,104,36,0.06)');
      warm.addColorStop(1, 'rgba(255,144,58,0.18)');
      c.fillStyle = warm;
      c.fillRect(vx - vw * 0.56, G - 140, vw * 1.12, 156);
      c.restore();

      // 口沿 + 熔岩流
      c.save();
      c.globalCompositeOperation = 'lighter';
      // 口沿那一口熔岩池：全场只有这里该有「亮池」，流到下面不再结点
      const cf = c.createRadialGradient(vx, topY + 4, 2, vx, topY + 4, 82);
      cf.addColorStop(0, 'rgba(255,206,132,0.34)');
      cf.addColorStop(0.30, 'rgba(255,140,48,0.17)');
      cf.addColorStop(0.70, 'rgba(255,88,22,0.06)');
      cf.addColorStop(1, 'rgba(255,70,16,0)');
      c.fillStyle = cf; c.beginPath(); c.arc(vx, topY + 4, 82, 0, 7); c.fill();
      const lip = c.createRadialGradient(vx, topY + 2, 0, vx, topY + 2, 26);
      lip.addColorStop(0, 'rgba(255,228,164,0.30)');
      lip.addColorStop(0.5, 'rgba(255,152,54,0.13)');
      lip.addColorStop(1, 'rgba(255,110,30,0)');
      c.fillStyle = lip; c.beginPath(); c.arc(vx, topY + 2, 26, 0, 7); c.fill();

      // 熔岩流：一条主干 + 两处岔流。不能描边 —— 描边是一根等宽的实心带，
      // 宽了像玻璃管、窄了像霓虹灯丝。改成一坨坨热斑沿水路叠，
      // 边缘自然发虚、宽窄不一，才像在流。
      const fs2 = rng(8123);
      const sampleFlow = (x0, y0, dir, len, meander, drift) => {
        const pts = [];
        const N = 20;
        for (let i = 0; i <= N; i++) {
          const k = i / N;
          const y = Math.min(G - 12, y0 + len * k);
          const x = x0 + dir * (Math.sin(k * 2.05) * meander + k * k * drift)
                  + Math.sin(k * 6.3 + x0) * 1.6;
          pts.push([x, y]);
        }
        return pts;
      };
      const blobFlow = (pts, w0) => {
        const N = pts.length - 1;
        for (let i = 0; i <= N; i++) {
          const k = i / N;
          const r = w0 * (1.36 - k * 0.40) * (0.86 + fs2() * 0.30);
          const ex = pts[i][0], ey = pts[i][1];
          const g2 = c.createRadialGradient(ex, ey, 0, ex, ey, r);
          g2.addColorStop(0, 'rgba(255,236,180,' + (0.34 - k * 0.13).toFixed(3) + ')');
          g2.addColorStop(0.28, 'rgba(255,162,60,' + (0.26 - k * 0.09).toFixed(3) + ')');
          g2.addColorStop(0.62, 'rgba(255,104,30,' + (0.12 - k * 0.05).toFixed(3) + ')');
          g2.addColorStop(1, 'rgba(255,90,22,0)');
          c.fillStyle = g2;
          c.beginPath(); c.ellipse(ex, ey, r, r * 0.92, 0, 0, 7); c.fill();
        }
        // 芯：一条细亮线，把「在流」这件事点出来（细线不会变成管子）
        c.beginPath();
        c.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i <= N; i++) c.lineTo(pts[i][0], pts[i][1]);
        c.lineCap = 'round'; c.lineJoin = 'round';
        const cg = c.createLinearGradient(0, pts[0][1], 0, pts[N][1]);
        cg.addColorStop(0, 'rgba(255,246,206,0.42)');
        cg.addColorStop(0.55, 'rgba(255,214,140,0.26)');
        cg.addColorStop(1, 'rgba(255,170,80,0.12)');
        c.strokeStyle = cg; c.lineWidth = 2.2; c.stroke();
      };
      blobFlow(sampleFlow(vx - 10, topY + 10, -1, 192, 11, 34), 7.4);
      blobFlow(sampleFlow(vx - 29, topY + 114, 1, 74, 6, 14), 4.2);   // 岔流一
      blobFlow(sampleFlow(vx - 41, topY + 160, -1, 38, 4, 8), 3.2);   // 岔流二
      c.restore();

      // 近景熔岩海
      const lk = c.createLinearGradient(0, G - 6, 0, H);
      lk.addColorStop(0.00, '#f2a53c');
      lk.addColorStop(0.10, '#e07d1e');
      lk.addColorStop(0.32, '#c04a10');
      lk.addColorStop(0.62, '#8c2707');
      lk.addColorStop(0.86, '#601604');
      lk.addColorStop(1.00, '#400c03');
      c.fillStyle = lk; c.fillRect(0, G - 6, W, H - G + 6);
      // 岩浆里的一条高热流（只提局部亮点，别整片泛白）
      c.save();
      c.globalCompositeOperation = 'lighter';
      const hot = c.createLinearGradient(0, G + 4, 0, H - 8);
      hot.addColorStop(0, 'rgba(255,150,52,0.10)');
      hot.addColorStop(0.5, 'rgba(255,126,40,0.05)');
      hot.addColorStop(1, 'rgba(255,96,26,0)');
      c.fillStyle = hot;
      c.beginPath();
      c.moveTo(0, G + 2);
      for (let x = 0; x <= W; x += 20) c.lineTo(x, G + 8 + Math.sin(x * 0.007 + 1.1) * 8);
      for (let x = W; x >= 0; x -= 20) c.lineTo(x, G + 26 + Math.sin(x * 0.009) * 10);
      c.closePath(); c.fill();

      // 岩浆表面亮纹
      for (let i = 0; i < 7; i++) {
        const al = 0.10 - i * 0.008;
        if (al <= 0.004) continue;
        c.fillStyle = 'rgba(255,232,168,' + al.toFixed(3) + ')';
        c.fillRect(0, G - 2 + i * 10, W, 1.4);
      }
      c.restore();

      // 冷却浮壳（不规则，两层）—— 必须回到 source-over，否则黑壳会被「加」成发光的
      const mkShells = (rowY, hgt, wBase, wVar, gapBase, seed, alpha0) => {
        const sh = rng(seed);
        let x = -70;
        while (x < W + 70) {
          const w = wBase + sh() * wVar;
          const hh = hgt * (0.7 + sh() * 0.7);
          const dy = (sh() - 0.5) * hgt * 0.55;
          const y0 = rowY + dy;
          const pts = 8 + Math.floor(sh() * 3);
          const jit = [];
          for (let i = 0; i < pts; i++) jit.push(0.80 + sh() * 0.30);
          c.beginPath();
          for (let i = 0; i < pts; i++) {
            const ang = (i / pts) * Math.PI * 2 + 0.3;
            const px = x + w / 2 + Math.cos(ang) * (w / 2) * jit[i];
            const py = y0 + Math.sin(ang) * (hh / 2) * jit[i];
            i ? c.lineTo(px, py) : c.moveTo(px, py);
          }
          c.closePath();
          const sg = c.createLinearGradient(0, y0 - hh / 2, 0, y0 + hh / 2);
          sg.addColorStop(0, 'rgba(' + alpha0 + ',0.97)');
          sg.addColorStop(0.5, 'rgba(19,10,11,0.98)');
          sg.addColorStop(1, 'rgba(9,4,5,0.99)');
          c.fillStyle = sg; c.fill();
          c.strokeStyle = 'rgba(255,96,34,0.17)'; c.lineWidth = 1.1; c.stroke();
          x += w + gapBase + sh() * 16;
        }
      };
      mkShells(G + 6, 16, 92, 124, 4, 4242, '34,19,20');
      mkShells(G + 40, 34, 138, 156, 6, 9314, '28,16,17');

      // 壳缝里的亮点
      c.save();
      c.globalCompositeOperation = 'lighter';
      const gl = rng(5577);
      for (let i = 0; i < 40; i++) {
        const x = gl() * W;
        const y = G + 2 + gl() * (H - G - 4);
        const rad = 3 + gl() * 7;
        const gg = c.createRadialGradient(x, y, 0, x, y, rad);
        gg.addColorStop(0, 'rgba(255,196,104,0.30)');
        gg.addColorStop(1, 'rgba(255,96,24,0)');
        c.fillStyle = gg; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill();
      }
      c.restore();
      c.restore();
    });

    // ── ② 前景岩檐（静物层二：它压在岩浆海之上、火星之下）
    const rim = jogoDomainLayer('rim', (c) => {
      c.save();
      const rimY = (x) => {
        const k = Math.abs(x - W / 2) / (W / 2);
        let y = 96 - Math.pow(k, 1.3) * 74
              + Math.sin(x * 0.0121 + 0.7) * 9
              + Math.sin(x * 0.0298 + 2.4) * 4
              + Math.sin(x * 0.0711) * 1.8
              + Math.pow(Math.abs(Math.sin(x * 0.0182 + 1.1)), 3) * 10;
        y += Math.pow(Math.max(0, Math.sin(x * 0.0513 + 0.4)), 8) * 16;   // 石钟乳式下垂
        y += Math.pow(Math.max(0, Math.sin(x * 0.0231 + 2.7)), 10) * 20;
        return Math.max(12, y);
      };
      // 下缘的厚度面：朝下、正对岩浆，所以略被照亮（别做成亮边）
      const thick = c.createLinearGradient(0, 0, 0, 110);
      thick.addColorStop(0, 'rgba(10,5,4,1)');
      thick.addColorStop(1, 'rgba(21,9,7,1)');
      c.fillStyle = thick;
      c.beginPath();
      c.moveTo(-10, -10); c.lineTo(W + 10, -10);
      for (let x = W + 10; x >= -10; x -= 8) {
        const th = 3 + Math.abs(Math.sin(x * 0.091)) * 8 + Math.abs(Math.sin(x * 0.0295 + 2.1)) * 5;
        c.lineTo(x, rimY(x) + th);
      }
      c.closePath(); c.fill();
      // 岩壁主体
      c.beginPath();
      c.moveTo(-10, -10); c.lineTo(W + 10, -10);
      for (let x = W + 10; x >= -10; x -= 8) c.lineTo(x, rimY(x));
      c.closePath();
      const rgw = c.createLinearGradient(0, 0, 0, 105);
      rgw.addColorStop(0, 'rgba(3,2,3,1)');
      rgw.addColorStop(0.6, 'rgba(7,3,3,1)');
      rgw.addColorStop(1, 'rgba(16,7,5,1)');
      c.fillStyle = rgw; c.fill();
      // 下缘极淡的一线光
      c.globalCompositeOperation = 'lighter';
      c.beginPath();
      for (let x = W + 10; x >= -10; x -= 8) x === W + 10 ? c.moveTo(x, rimY(x)) : c.lineTo(x, rimY(x));
      c.strokeStyle = 'rgba(255,124,48,0.10)'; c.lineWidth = 1.8; c.stroke();
      c.restore();
    });

    // ── ③ 把两张静物图贴上去
    c.save();
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.drawImage(bg, 0, 0, W, H);
    // 岩檐只贴它自己那一条，别整屏再合一次
    c.drawImage(rim, 0, 0, cv.width, Math.ceil(RIM_H * SCALE), 0, 0, W, RIM_H);

    // ── ④ 火山弹：从口沿抛出的亮点，带拖尾
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const ph = ((t * 0.0052 + i * 0.137) % 1);
      if (ph > 0.88) continue;
      const side = i % 2 ? 1 : -1;
      const bx = vx + side * (22 + ph * 168);
      const by = topY - 4 - Math.sin(ph * Math.PI) * 156 + ph * 176;
      const al = 0.60 * (1 - ph * 1.05);
      if (al <= 0.02) continue;
      const gg = c.createRadialGradient(bx, by, 0, bx, by, 7.5);
      gg.addColorStop(0, 'rgba(255,228,156,' + al.toFixed(3) + ')');
      gg.addColorStop(1, 'rgba(255,110,30,0)');
      c.fillStyle = gg; c.beginPath(); c.arc(bx, by, 7.5, 0, 7); c.fill();
      c.strokeStyle = 'rgba(255,130,44,' + (al * 0.40).toFixed(3) + ')';
      c.lineWidth = 1.7;
      c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - side * 15, by + 11); c.stroke();
    }
    c.restore();

    // ── ⑤ 烟柱
    for (let i = 0; i < 9; i++) {
      const drift = (t * 0.28 + i * 25) % 300;
      const py = topY - 16 - i * 30 - drift;
      if (py < -70) continue;
      const px = vx + Math.sin(i * 1.27 + t * 0.011) * (10 + i * 6) + i * 6;
      const rr = 26 + i * 11;
      const al = 0.20 * (1 - i / 10.5);
      const sg = c.createRadialGradient(px, py, 1, px, py, rr);
      sg.addColorStop(0, 'rgba(24,12,13,' + al.toFixed(3) + ')');
      sg.addColorStop(0.66, 'rgba(16,8,10,' + (al * 0.55).toFixed(3) + ')');
      sg.addColorStop(1, 'rgba(12,6,8,0)');
      c.fillStyle = sg; c.beginPath(); c.arc(px, py, rr, 0, 7); c.fill();
    }

    // ── ⑥ 岩浆湖上的气泡（动的只有这一层，浮壳和亮点已经烘进静物层）
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 16; i++) {
      const ph = ((t * 1.3 + i * 29) % 76) / 76;
      if (ph > 0.6) continue;
      const bx = (i * 61.7 + 24) % W;
      const by = G + 4 + (i % 3) * 20;
      const br = (1.5 + ph * 5.6) * (1 + (i % 3) * 0.3);
      const al = 0.48 * (1 - ph);
      const gg = c.createRadialGradient(bx, by, 0, bx, by, br * 2.2);
      gg.addColorStop(0, 'rgba(255,240,190,' + al.toFixed(3) + ')');
      gg.addColorStop(0.55, 'rgba(255,164,70,' + (al * 0.32).toFixed(3) + ')');
      gg.addColorStop(1, 'rgba(255,90,20,0)');
      c.fillStyle = gg;
      c.beginPath(); c.ellipse(bx, by, br * 1.4, br * 0.66, 0, 0, 7); c.fill();
    }
    c.restore();

    // ── ⑦ 热雾
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const hx = ((i * 191 + t * 0.8) % (W + 340)) - 170;
      const hy = G - 18 - ((t * 0.7 + i * 43) % 78);
      const ha = 0.024 + 0.018 * Math.sin(t * 0.041 + i * 1.9);
      if (ha <= 0.005) continue;
      c.fillStyle = 'rgba(255,158,78,' + ha.toFixed(3) + ')';
      c.beginPath(); c.ellipse(hx, hy, 86 + i * 12, 6 + i, 0, 0, 7); c.fill();
    }
    c.restore();

    // ── ⑧ 浮游火星
    for (let i = 0; i < 44; i++) {
      const yy = (t * (0.5 + (i % 5) * 0.18) + i * 41) % (H + 140);
      if (yy < 8) continue;
      const xx = ((i * 167.3) % W) + Math.sin(t * 0.019 + i) * 16;
      c.globalAlpha = 0.5 * (1 - yy / (H + 140));
      c.fillStyle = i % 4 === 0 ? '#fff0c8' : (i % 3 === 0 ? '#ffb056' : '#ff7a2a');
      c.fillRect(xx, H - yy, 1.7, 1.7);
    }
    c.globalAlpha = 1;

    // ── ⑨ 火山灰雨（稀疏的斜线，压在最上层）
    c.strokeStyle = 'rgba(226,180,150,0.10)';
    c.lineWidth = 1;
    for (let i = 0; i < 90; i++) {
      const fall = (t * (1.3 + (i % 4) * 0.4) + i * 47) % (H + 80);
      const y = fall - 40;
      if (y < 150) continue;
      const x = (i * 107.3 + (i % 5) * 23) % W;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - 3.8, y + 11); c.stroke();
    }

    jogoDomainVignette(c, 0.20, 0.54);
    c.restore();
  });
}

// 漏瑚 · 熔岩喷口：一座很矮的小火山（矮土堆 + 低口沿）。不挡人、也不打不掉，
// 待机时口子一明一暗地呼吸，踩中之后从口里冲出一柱岩浆。
function drawJogoVents() {
  for (const v of jogoVents) {
    if (!v) continue;
    const dormant = !v.fired;
    const rise = dormant ? 1 : clamp(v.t / 10, 0, 1);
    const fade = dormant ? 1 : clamp((v.dur - v.t) / 14, 0, 1);
    const h = v.h * (0.45 + 0.55 * rise);          // 破土时先露半个头
    const topY = GROUND - h;
    const wB = v.w * 0.56;                          // 底部半宽
    const wN = v.w * 0.30;                          // 口沿半宽
    const mouthY = topY + h * 0.14;                 // 岩浆从这个高度往上冲

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, Math.min(rise * 1.4, fade + 0.12)));

    // 待机时地上先铺一圈极淡的暗红：它和踩中判定是同一个半径，
    // 玩家能一眼看出「走进这一圈就会被点着」
    if (dormant) {
      const rr = JOGO.eRadBot * JOGO.eTrig;
      const reach = ctx.createRadialGradient(v.x, GROUND, 4, v.x, GROUND, rr);
      reach.addColorStop(0, "rgba(255,132,48,.13)");
      reach.addColorStop(0.62, "rgba(255,88,26,.06)");
      reach.addColorStop(1, "rgba(255,60,12,0)");
      ctx.fillStyle = reach;
      ctx.beginPath(); ctx.ellipse(v.x, GROUND - 2, rr, rr * 0.14, 0, 0, Math.PI * 2); ctx.fill();
    }

    // 脚下一圈浅浅的熔岩
    const pool = 22 + 14 * rise;
    const lg = ctx.createRadialGradient(v.x, GROUND, 3, v.x, GROUND, pool);
    lg.addColorStop(0, "rgba(255,190,90,.55)");
    lg.addColorStop(0.45, "rgba(255,100,26,.30)");
    lg.addColorStop(1, "rgba(255,60,10,0)");
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.ellipse(v.x, GROUND - 2, pool, pool * 0.26, 0, 0, Math.PI * 2); ctx.fill();

    // 土堆：两侧圆弧收上来，顶上是个浅浅的口
    ctx.beginPath();
    ctx.moveTo(v.x - wB, GROUND);
    ctx.quadraticCurveTo(v.x - wB * 0.80, topY + h * 0.24, v.x - wN, topY + h * 0.06);
    ctx.quadraticCurveTo(v.x, topY - h * 0.18, v.x + wN, topY + h * 0.06);
    ctx.quadraticCurveTo(v.x + wB * 0.80, topY + h * 0.24, v.x + wB, GROUND);
    ctx.closePath();
    ctx.fillStyle = "#3a2418"; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = "rgba(255,206,150,.16)";
    ctx.fillRect(v.x + wN * 0.20, topY - h * 0.30, wB, GROUND - topY + h * 0.4);
    ctx.fillStyle = "rgba(0,0,0,.34)";
    ctx.fillRect(v.x - wB, topY - h * 0.30, wB * 0.60, GROUND - topY + h * 0.4);
    ctx.restore();

    // 口沿 + 火山口里的熔岩
    ctx.beginPath(); ctx.ellipse(v.x, topY + h * 0.11, wN, h * 0.20, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#4d3226"; ctx.fill();
    ctx.beginPath(); ctx.ellipse(v.x, topY + h * 0.12, wN * 0.80, h * 0.15, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#241512"; ctx.fill();
    ctx.beginPath(); ctx.ellipse(v.x, topY + h * 0.13, wN * 0.54, h * 0.10, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#ff7a3a"; ctx.fill();

    // 堆身上往下淌的熔岩裂纹
    ctx.fillStyle = "#ff5a1a";
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(v.x + (i - 1) * v.w * 0.21, topY + h * 0.32 + Math.abs(i - 1) * 2, 2.2, h * 0.24);
    }

    // ---- 待机：口子一明一暗地呼吸，几颗火星慢慢往上飘 ----
    if (dormant) {
      const pu = 0.5 + 0.5 * Math.sin(frame * 0.07 + v.x * 0.05);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const dg = ctx.createRadialGradient(v.x, topY + h * 0.10, 2, v.x, topY + h * 0.10, 24);
      dg.addColorStop(0, "rgba(255,138,50," + (0.14 + 0.20 * pu).toFixed(3) + ")");
      dg.addColorStop(1, "rgba(255,60,10,0)");
      ctx.fillStyle = dg;
      ctx.beginPath(); ctx.arc(v.x, topY + h * 0.10, 24, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // ---- 喷发：火苗从口里冲上来，越往上摊得越开 ----
    if (v.burst > 0) {
      const colH = JOGO.eColumn * v.burst;
      const wob = 1 + Math.sin(frame * 0.42) * 0.07;
      // 地面被烤红的那一片 —— 大致对齐「站在这一带就要挨烧」的范围
      const scorch = JOGO.eRadBot * 0.94;
      const sg = ctx.createRadialGradient(v.x, GROUND, 4, v.x, GROUND, scorch);
      sg.addColorStop(0, "rgba(255,150,60,.20)");
      sg.addColorStop(0.38, "rgba(255,96,24,.11)");
      sg.addColorStop(0.68, "rgba(255,64,12,.04)");
      sg.addColorStop(1, "rgba(255,52,8,0)");
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.ellipse(v.x, GROUND - 2, scorch, scorch * 0.13, 0, 0, Math.PI * 2); ctx.fill();

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      // 只留柱芯：一根亮火柱从口里冲上来，顶头收成弧形
      const g2 = ctx.createLinearGradient(0, mouthY, 0, mouthY - colH * 0.94);
      g2.addColorStop(0, "rgba(255,248,214,.82)");
      g2.addColorStop(0.28, "rgba(255,196,102,.68)");
      g2.addColorStop(0.66, "rgba(255,132,40,.30)");
      g2.addColorStop(1, "rgba(255,72,14,0)");
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.moveTo(v.x - 9, mouthY);
      ctx.quadraticCurveTo(v.x - 11, mouthY - colH * 0.44, v.x - 15 * wob, mouthY - colH * 0.86);
      ctx.quadraticCurveTo(v.x, mouthY - colH * 1.03, v.x + 15 * wob, mouthY - colH * 0.86);
      ctx.quadraticCurveTo(v.x + 11, mouthY - colH * 0.44, v.x + 9, mouthY);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
}
// ---- 陨石的石块造型 ----
// 12 个顶点的轮廓，半径故意取得不均匀：正多边形转起来像个翻滚的箱子，
// 石头得有硬棱和几个长出来的角，所以隔几个顶点给一次 1.08~1.10。
const JOGO_ROCK_R = [1.00, 0.86, 1.10, 0.85, 1.03, 1.06, 0.88, 1.05, 0.86, 1.08, 0.93, 0.90];
// 把顶点按 rot 旋好再返回，而不是用 ctx.rotate：
// 石头可以翻滚，岩浆却必须留在「朝下落」的那一侧 —— 所以岩体转、光照不转。
function jogoRockSpin(R, rot) {
  const n = JOGO_ROCK_R.length, c = Math.cos(rot), sn = Math.sin(rot), out = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 - Math.PI / 2, r = R * JOGO_ROCK_R[i];
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    out.push([x * c - y * sn, x * sn + y * c]);
  }
  return out;
}
function jogoRockPathV(V) {
  ctx.beginPath();
  for (let i = 0; i < V.length; i++) {
    if (i === 0) ctx.moveTo(V[i][0], V[i][1]); else ctx.lineTo(V[i][0], V[i][1]);
  }
  ctx.closePath();
}
// 沿轮廓贴的一块冷壳：相邻两个顶点 + 朝圆心缩进去的两个点，围成一条厚板。
// 板与板之间刻意留缝，底下的岩浆就能从缝里透出来。
function jogoRockPlateV(V, i0, i1, depth, color) {
  const n = V.length, a = V[((i0 % n) + n) % n], b = V[((i1 % n) + n) % n];
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
  ctx.lineTo(b[0] * depth, b[1] * depth); ctx.lineTo(a[0] * depth, a[1] * depth);
  ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}
// 一条熔缝：先铺一层暗橙当辉光，再压一条亮黄当芯，比纯描边更像裂开的岩缝。
// 宽度要封顶 —— 石块放大到 420 之后按比例走会变成 40 像素宽的霓虹管。
function jogoRockSeam(pts, w, hot) {
  w = Math.min(w, 15);
  for (let k = 0; k < 2; k++) {
    ctx.strokeStyle = k ? 'rgba(255,206,128,' + (0.72 * hot) + ')' : 'rgba(255,96,20,' + (0.34 * hot) + ')';
    ctx.lineWidth = k ? w * 0.36 : w;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]); else ctx.lineTo(pts[i][0], pts[i][1]);
    }
    ctx.stroke();
  }
}
function drawImpactWarning(x, y, radius, color) {
  // 落点预警：外圈就是真实伤害半径，只描边不填底，免得糊成一滩泥；
  // 内圈收在 0.35 处，给个「中心更危险」的层次
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.30 + Math.sin(frame * 0.4) * 0.16;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(x, y, radius, radius * 0.16, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.16 + Math.sin(frame * 0.4 + 1) * 0.08;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, radius * 0.35, radius * 0.056, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
// 下落的陨石
function drawJogoMeteors() {
  for (const m of jogoMeteors) {
    const R = JOGO.fRock;
    const s = R / 78;
    const hot = 0.72 + Math.sin(frame * 0.16 + m.x * 0.01) * 0.28;   // 岩浆明暗呼吸
    drawImpactWarning(m.targetX, GROUND - 4, JOGO.fRadius, '#ff7a3a');
    ctx.save();
    // 尾焰：外焰（宽、暗） + 亮芯（窄、白），硬边梯形保持原样，只是分了层
    ctx.globalCompositeOperation = 'lighter';
    let tg = ctx.createLinearGradient(m.x, m.y - R * 5, m.x, m.y);
    tg.addColorStop(0, 'rgba(255,60,10,0)');
    tg.addColorStop(0.5, 'rgba(255,104,26,.20)');
    tg.addColorStop(1, 'rgba(255,150,50,.62)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(m.x - R * 0.77, m.y - R * 4.23);
    ctx.lineTo(m.x + R * 0.77, m.y - R * 4.23);
    ctx.lineTo(m.x + R * 0.42, m.y + R * 0.15);
    ctx.lineTo(m.x - R * 0.42, m.y + R * 0.15);
    ctx.closePath(); ctx.fill();
    // 石块外圈的热雾，把石头和尾焰连起来
    const haloR = Math.min(R * 2.4, 392);      // 半径大了以后热雾再按比例走会把整屏染橙
    let hg = ctx.createRadialGradient(m.x, m.y, R * 0.25, m.x, m.y, haloR);
    hg.addColorStop(0, 'rgba(255,120,34,' + (0.15 * hot) + ')');
    hg.addColorStop(0.55, 'rgba(255,80,18,' + (0.06 * hot) + ')');
    hg.addColorStop(1, 'rgba(255,60,10,0)');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(m.x, m.y, haloR, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 石块本体
    ctx.save();
    ctx.translate(m.x, m.y);
    const V = jogoRockSpin(R, frame * 0.05);
    // 冷壳：上冷下热，靠火的那头已经被烧透
    jogoRockPathV(V);
    const bg = ctx.createLinearGradient(0, -R, 0, R);
    bg.addColorStop(0, '#1b1008');
    bg.addColorStop(0.38, '#26160e');
    bg.addColorStop(0.68, '#3a2011');
    bg.addColorStop(0.9, '#63300f');
    bg.addColorStop(1, '#8f4517');
    ctx.fillStyle = bg; ctx.fill();
    // 底部熔浆：裁在轮廓里，用一圈「硬停」的径向渐变 —— 内缘是干净的弧线，
    // 外缘被轮廓切掉，合起来才是一汪岩浆；平铺渐变只会整块发橙。
    ctx.save();
    jogoRockPathV(V); ctx.clip();
    // 只让下缘烧红：整颗发红的话，420 半径下就是一颗铺满屏的太阳，看不出是块石头
    const band = ctx.createLinearGradient(0, R * 0.28, 0, R * 1.02);
    band.addColorStop(0, 'rgba(120,40,10,0)');
    band.addColorStop(0.42, 'rgba(206,74,16,' + (0.30 + 0.15 * hot) + ')');
    band.addColorStop(0.72, 'rgba(255,146,44,' + (0.55 + 0.25 * hot) + ')');
    band.addColorStop(1, 'rgba(255,244,210,' + (0.70 + 0.28 * hot) + ')');
    ctx.fillStyle = band;
    ctx.fillRect(-R * 1.2, R * 0.28, R * 2.4, R * 0.76);
    ctx.restore();
    // 冷壳板块：四块厚板贴边，缝里透岩浆（跟着石头一起翻）
    jogoRockPlateV(V, 0, 1, 0.62, 'rgba(14,8,5,.60)');
    jogoRockPlateV(V, 3, 4, 0.66, 'rgba(150,78,36,.18)');
    jogoRockPlateV(V, 5, 6, 0.62, 'rgba(14,8,5,.54)');
    jogoRockPlateV(V, 8, 9, 0.64, 'rgba(14,8,5,.46)');
    // 熔缝：从下方热区往斜上方裂，带一次分叉
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    jogoRockSeam([[-10 * s, 26 * s], [-26 * s, 6 * s], [-40 * s, -14 * s], [-52 * s, -30 * s]], R * 0.095, hot);
    jogoRockSeam([[10 * s, 28 * s], [26 * s, 8 * s], [40 * s, -8 * s], [54 * s, -20 * s]], R * 0.095, hot);
    jogoRockSeam([[-26 * s, 6 * s], [-10 * s, -8 * s], [0, -22 * s], [8 * s, -36 * s]], R * 0.08, hot * 0.78);
    jogoRockSeam([[26 * s, 8 * s], [22 * s, 22 * s], [30 * s, 34 * s]], R * 0.07, hot * 0.66);
    // 表面浮着的几粒熔渣
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#ffb347';
    for (const e of [[-30, -34, 3.0], [24, -40, 2.2], [44, 24, 2.6], [-44, 18, 2.0]]) {
      ctx.beginPath(); ctx.arc(e[0] * s, e[1] * s, Math.min(e[2] * s, 11), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // 朝下的底光：落地方向永远是热的
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rg = ctx.createRadialGradient(m.x, m.y + R * 0.5, R * 0.08, m.x, m.y + R * 0.42, R * 0.9);
    rg.addColorStop(0, 'rgba(255,222,160,' + (0.30 * hot) + ')');
    rg.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.ellipse(m.x, m.y + R * 0.5, R * 0.8, R * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// F 落点留下的火海
function drawJogoFires() {
  for (const fr of jogoFires) {
    const life = Math.max(0, Math.min(1, 1 - fr.t / fr.dur));
    const fade = Math.min(1, fr.t / 6) * Math.min(1, life * 2.4);
    if (fade <= 0.01) continue;
    const rr = fr.r || 120;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    let hr = ctx.createRadialGradient(fr.x, GROUND - 6, 2, fr.x, GROUND - 6, rr);
    hr.addColorStop(0, 'rgba(255,214,148,' + (0.4 * fade) + ')');
    hr.addColorStop(0.45, 'rgba(255,120,30,' + (0.28 * fade) + ')');
    hr.addColorStop(1, 'rgba(255,60,10,0)');
    ctx.fillStyle = hr;
    ctx.beginPath(); ctx.ellipse(fr.x, GROUND - 6, rr, 26 * (rr / 420), 0, 0, Math.PI * 2); ctx.fill();
    // 火舌：数量按半径摊开，高度压在 60~75 这一档（420 半径时）——
    // 要的是「铺得很宽的一圈低火」，不是跟着半径一起竖成火墙。
    // hs 让火焰整体跟半径同比缩，所以半径一改，火也跟着矮一截，不会显胖
    const n = clamp(Math.round(rr / 22), 5, 20);
    const span = rr * 0.86;
    const hs = clamp(rr / 420, 0.62, 1.4);
    // 每束火舌必须比间距宽才能连成一条火焰带。宽度直接由间距反算，
    // 不能再用「跟半径同比缩的死值」—— 半径一缩，间距没怎么变而舌头变窄，
    // 就会散成一排小三角锯齿
    const gap = n > 1 ? 2 * span / (n - 1) : span;
    const halfW = clamp(gap * 0.62, 9, 40);
    for (let i = 0; i < n; i++) {
      const k = n === 1 ? 0 : i / (n - 1) * 2 - 1;
      const ox = k * span;
      const hh = (34 + Math.sin(frame * 0.18 + i * 1.7) * 9) * hs * (1 - Math.abs(k) * 0.32);
      let gt = ctx.createLinearGradient(0, GROUND - hh * 1.7, 0, GROUND);
      gt.addColorStop(0, 'rgba(255,236,190,' + (0.26 * fade) + ')');
      gt.addColorStop(0.45, 'rgba(255,158,52,' + (0.32 * fade) + ')');
      gt.addColorStop(1, 'rgba(255,104,24,' + (0.28 * fade) + ')');
      ctx.fillStyle = gt;
      ctx.beginPath();
      ctx.moveTo(fr.x + ox - halfW, GROUND);
      ctx.quadraticCurveTo(fr.x + ox, GROUND - hh * 1.2, fr.x + ox + Math.sin(frame * 0.2 + i) * 8, GROUND - hh * 1.7);
      ctx.quadraticCurveTo(fr.x + ox + halfW * 0.6, GROUND - hh * 1.2, fr.x + ox + halfW, GROUND);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}


// ---- Q · 火烁虫：一只红色的萤火虫 —— 细长软腹、腹部末端一盏呼吸的红灯、薄翅高频振扇 ----
// 之前这颗弹体在绘制层没有任何分支，等于透明飞行；这里给它一整套红色造型。
// 发光件（尾迹 / 外光 / 翅膀 / 触角）统一走 lighter，甲壳走 source-over ——
// 半透明的粉红叠在暗背景上会发灰，只有叠加才是「亮红」。
function drawJogoBug(p) {
  if (p.spawnWait > 0) return;                     // 还没出场的火虫：先别画
  const dir = Math.sign(p.vx) || p.dir || 1;
  const ph = frame * 1.15 + (p.t || 0) * 0.5 + (p.wob || 0);
  const flap = Math.abs(Math.sin(ph));                                   // 膜翅扇动 0..1
  const glow = 0.78 + Math.sin(frame * 0.12 + (p.wob || 0)) * 0.22;      // 尾灯呼吸

  ctx.save();
  ctx.translate(p.x, p.y);
  const BUG_S = 0.5;                              // 整体缩小一半（r49：体型砍半）
  ctx.scale(dir * BUG_S, BUG_S);                   // 造型只画朝右，往左飞就整体翻过来

  ctx.globalCompositeOperation = 'lighter';

  // 1) 尾灯外晕：只把尾端周围烤亮一点，别把整只虫糊成光球
  let halo = ctx.createRadialGradient(-6.2, 0, 1, -6.2, 0, 15.5);
  halo.addColorStop(0, 'rgba(255,104,98,' + (0.21 * glow).toFixed(3) + ')');
  halo.addColorStop(0.44, 'rgba(226,38,54,' + (0.145 * glow).toFixed(3) + ')');
  halo.addColorStop(0.8, 'rgba(166,8,32,' + (0.058 * glow).toFixed(3) + ')');
  halo.addColorStop(1, 'rgba(120,0,20,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(-6.2, 0, 15.5, 0, Math.PI * 2); ctx.fill();

  // 2) 膜翅：鞘翅下一对扇形薄翅，向外斜张、高频扇动（短而圆，别拖成丝带）
  for (const k of [-1, 1]) {
    const ang = k * (0.42 + flap * 0.52);
    ctx.save();
    ctx.translate(1.8, k * 0.8);
    ctx.rotate(ang);
    const wl = 10.2 + flap * 3.0, ww = 7.0 + flap * 2.0;
    const wg = ctx.createLinearGradient(0, 0, -wl, 0);
    wg.addColorStop(0, 'rgba(255,132,126,' + (0.26 + flap * 0.13).toFixed(3) + ')');
    wg.addColorStop(0.5, 'rgba(228,42,60,' + (0.15 + flap * 0.09).toFixed(3) + ')');
    wg.addColorStop(1, 'rgba(150,0,26,0)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-wl * 0.46, -ww * 1.05, -wl * 0.84, -ww * 0.55);   // 前缘
    ctx.quadraticCurveTo(-wl * 1.02, -ww * 0.12, -wl * 0.76, ww * 0.44);     // 圆钝的翼尖
    ctx.quadraticCurveTo(-wl * 0.38, ww * 0.78, 0, 0);                       // 后缘收回
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,158,150,.13)';                               // 一条主翅脉
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-wl * 0.5, -ww * 0.46, -wl * 0.78, -ww * 0.48);
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'source-over';

  // 3) 虫体：短圆的一颗 —— 前胸窄、腹部饱满、尾端收圆，不许拉成雪茄
  const bg = ctx.createLinearGradient(7, 0, -8, 0);
  bg.addColorStop(0, '#8c0e22');
  bg.addColorStop(0.45, '#b01832');
  bg.addColorStop(0.82, '#9c1229');
  bg.addColorStop(1, 'rgba(150,24,46,.5)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(7.2, 0);
  ctx.quadraticCurveTo(6.7, -3.4, 3.4, -4.1);      // 前胸肩
  ctx.quadraticCurveTo(-0.2, -4.6, -3.6, -3.9);    // 腹部最饱满处
  ctx.quadraticCurveTo(-6.6, -3.2, -7.6, 0);       // 尾端收圆
  ctx.quadraticCurveTo(-6.6, 3.2, -3.6, 3.9);
  ctx.quadraticCurveTo(-0.2, 4.6, 3.4, 4.1);
  ctx.quadraticCurveTo(6.7, 3.4, 7.2, 0);
  ctx.closePath(); ctx.fill();
  // 轮廓：极淡的暗边，把身体从背景里托出来
  ctx.strokeStyle = 'rgba(58,2,12,.30)';
  ctx.lineWidth = 0.6;
  ctx.stroke();

  // 4) 鞘翅分缝：两片软鞘之间的中缝（虫不是一整块壳）
  ctx.strokeStyle = 'rgba(58,2,14,.46)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(4.2, 0);
  ctx.quadraticCurveTo(-1.0, 0.6, -6.4, 0);
  ctx.stroke();
  // 鞘翅高光：沿上缘一条窄亮带（光从上面来）
  ctx.strokeStyle = 'rgba(255,146,142,.20)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(5.0, -2.6);
  ctx.quadraticCurveTo(-0.4, -4.0, -4.4, -3.5);
  ctx.stroke();
  // 腹部体节：两道极淡的横断弧线，一道一道地读得出是虫子
  ctx.strokeStyle = 'rgba(62,2,14,.26)';
  ctx.lineWidth = 0.7;
  for (const bx of [-1.2, -3.9]) {
    ctx.beginPath();
    ctx.moveTo(bx, -4.0);
    ctx.quadraticCurveTo(bx - 1.0, 0, bx, 3.9);
    ctx.stroke();
  }

  // 5) 前胸背板：盖在头后的小盾片（萤火虫最标志的一块，比腹部略窄）
  ctx.fillStyle = '#d8293f';
  ctx.beginPath();
  ctx.moveTo(7.3, 0);
  ctx.quadraticCurveTo(6.8, -3.5, 3.4, -4.05);
  ctx.quadraticCurveTo(1.7, 0, 3.4, 4.05);
  ctx.quadraticCurveTo(6.8, 3.5, 7.3, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,172,164,.22)';
  ctx.beginPath();
  ctx.ellipse(5.0, -1.7, 1.8, 0.8, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // 6) 触角：短、细、往前微微外张（长了就是蟑螂）
  ctx.strokeStyle = 'rgba(212,84,96,.50)';
  ctx.lineWidth = 0.7;
  ctx.lineCap = 'round';
  for (const k of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(7.4, k * 1.2);
    ctx.quadraticCurveTo(9.2, k * 2.2, 9.9, k * 3.4);
    ctx.stroke();
  }

  // 7) 尾灯：腹部末端一小块发光器（圆润的一团，不是灯泡）
  ctx.globalCompositeOperation = 'lighter';
  let lamp = ctx.createRadialGradient(-6.4, 0, 0.2, -6.4, 0, 4.7);
  lamp.addColorStop(0, 'rgba(255,116,92,' + (0.30 + glow * 0.18).toFixed(3) + ')');
  lamp.addColorStop(0.34, 'rgba(255,52,60,' + (0.44 * glow).toFixed(3) + ')');
  lamp.addColorStop(0.68, 'rgba(208,18,42,' + (0.20 * glow).toFixed(3) + ')');
  lamp.addColorStop(1, 'rgba(150,0,26,0)');
  ctx.fillStyle = lamp;
  ctx.beginPath(); ctx.ellipse(-6.4, 0, 4.4, 3.6, 0, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

// 「捌」型弧形刀光：从头顶劈向斜下方的一整道弧，刀头厚、刀尾收尖，
// 同一个形状按三种厚度叠三层 —— 外缘发亮、往里散开，不用再描白边。
// 判定与刀光共用 rx / ry（看到多大就打多大）。
//   sl.pal === 'white' → 暴君甚尔的「噬魂斩」，纯白刀气；默认是宿傩「捌」的赤红。
