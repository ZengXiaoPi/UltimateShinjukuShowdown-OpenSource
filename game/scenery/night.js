/* ===================== 新宿战场背景（原 bg-night.js） ===================== */
/* ============================================================
   新宿战场背景 · 两阶段
   ------------------------------------------------------------
   第一段：工具函数（画楼轮廓 / 发光 / 竖招牌 / 倒影）
   第二段：新宿夜空城 + 废墟两张底图，以及 crossfade 与动态层

   接入方式（见 index.html）：
     drawBackground()  →  BGS.night.draw(ctx, frame / 60)
     宿傎受肉完成 s.phase = 2 时  →  BGS.night.setPhase(1)
     resetGame()  开头  →  BGS.night.reset()
   ============================================================ */

/* ============================================================
   战场背景 · 四套方案原型（v2）
   ------------------------------------------------------------
   全部按游戏的真实参数画：逻辑画布 960×540，地平线 GROUND=470，
   角色按 RIG_SCALE=1.18 缩放、脚底落在地平线上。

   设计上的共同约束（从现有代码反推）：
   1. 角色只有 ~71px 高，战斗集中在 y=380~470 —— 这一带必须
      低对比、低细节，否则人和弹幕会糊进背景。
   2. 紫色 / 蓝色的技能特效要能跳出来 —— 背景要么压暗，要么用
      暖色对冲，别在同一个色相上抢。
   3. 静态部分一次性烘焙进离屏 canvas，每帧只贴图 + 少量粒子。
   ============================================================ */
(function () {
  const W = 960, H = 540, G = 470;

  /* ---------- 小工具 ---------- */
  function mk() {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    return cv;
  }
  function rng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function glow(c, x, y, r0, r1, col, a) {
    const g = c.createRadialGradient(x, y, r0, x, y, r1);
    g.addColorStop(0, col.replace('ALPHA', a));
    g.addColorStop(0.5, col.replace('ALPHA', a * 0.34));
    g.addColorStop(1, col.replace('ALPHA', 0));
    c.fillStyle = g;
    c.fillRect(x - r1, y - r1, r1 * 2, r1 * 2);
  }
  /* 一团柔边烟：圆饼直接叠会看到一圈圈边界，必须用径向渐变把边缘化开 */
  function puff(c, x, y, rad, rgb, a) {
    const g = c.createRadialGradient(x, y, rad * 0.1, x, y, rad);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a.toFixed(3) + ')');
    g.addColorStop(0.42, 'rgba(' + rgb + ',' + (a * 0.84).toFixed(3) + ')');
    g.addColorStop(0.72, 'rgba(' + rgb + ',' + (a * 0.40).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    c.fillStyle = g;
    c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  /* 碎顶楼的轮廓：底边贴地，顶边一段段断掉。返回顶边折点，方便补轮廓光 */
  function towerPath(c, x, w, h, r, jag) {
    const top = G - h;
    const pts = [[x, top + 5]];
    c.beginPath();
    c.moveTo(x, G);
    c.lineTo(x, top + 5);
    let cx = x;
    while (cx < x + w - 1) {
      cx = Math.min(x + w, cx + 9 + r() * 17);
      const py = top + 5 - jag * r();
      c.lineTo(cx, py);
      pts.push([cx, py]);
    }
    c.lineTo(x + w, G);
    c.closePath();
    return pts;
  }
  /* 楼身上的竖向分隔 + 稀疏窗格，让它一眼是楼不是山 */
  function towerDetail(c, x, w, h, r, winCol) {
    const top = G - h;
    c.save();
    c.beginPath(); c.rect(x, top + 8, w, h); c.clip();
    // 立面分隔线
    c.fillStyle = 'rgba(0,0,0,.22)';
    for (let vx = x + 10; vx < x + w - 4; vx += 13 + r() * 9) c.fillRect(vx, top, 1.2, h);
    // 窗格
    if (winCol) {
      for (let wy = top + 14; wy < G - 6; wy += 13) {
        for (let wx = x + 5; wx < x + w - 8; wx += 12) {
          if (r() > 0.34) continue;
          c.fillStyle = winCol;
          c.fillRect(wx, wy, 3.2, 4.6);
        }
      }
    }
    c.restore();
  }

  /* ============================================================
     ① 余烬残阳 —— 暖色逆光
     ============================================================ */
  /* ============================================================
     ② 霓虹雨夜 —— 新宿街头
     ============================================================ */
/* 竖招牌里的「字」：每格用 3~5 笔真实汉字结构（归一化 0~1 坐标画）
   早先版本是「横—竖—横」三段，缩到 16px 宽就只剩刻度尺的感觉 */
const GLYPH = [
  [[.12, .18, .88, .18], [.12, .50, .88, .50], [.12, .84, .88, .84], [.50, .18, .50, .84]], // 王
  [[.22, .10, .78, .10], [.22, .10, .22, .90], [.22, .90, .78, .90], [.78, .10, .78, .90], [.22, .50, .78, .50]], // 日
  [[.14, .12, .86, .12], [.14, .12, .14, .88], [.14, .88, .86, .88], [.86, .12, .86, .88], [.14, .50, .86, .50], [.50, .12, .50, .88]], // 田
  [[.12, .20, .88, .20], [.50, .20, .50, .56], [.50, .56, .16, .92], [.50, .56, .84, .92]], // 大
  [[.12, .22, .88, .22], [.12, .52, .88, .52], [.12, .84, .88, .84]], // 三
  [[.50, .08, .50, .92], [.20, .26, .80, .26], [.20, .26, .80, .72], [.50, .50, .50, .92]], // 丰
];
/* 竖招牌：外发光 → 面板 → 灯管边框 → 竖排字 → 侧向托架
   bright：亮区比例（1 = 全亮；0.55 = 下半截还亮着、上半已经烧了） */
function vSign(c, x, y, w, h, col, n, seed, bright) {
  const r = rng(seed || 1);
  const cut = bright == null ? 1 : bright;
  // 面板：一点点色，让招牌不是空框
  c.fillStyle = 'rgba(' + col + ',.055)';
  rr(c, x, y, w, h, 3); c.fill();
  // 面板上的暗色「烧坏」区：从顶端全黑过渡到靠近亮区的一点焦黄，断口才不生硬
  if (cut < 1) {
    const dg = c.createLinearGradient(0, y, 0, y + h * (1 - cut));
    dg.addColorStop(0, 'rgba(6,6,10,.82)');
    dg.addColorStop(0.72, 'rgba(10,10,16,.54)');
    dg.addColorStop(1, 'rgba(24,16,10,.26)');
    c.fillStyle = dg;
    c.fillRect(x + 1, y + 1, w - 2, h * (1 - cut) - 1);
  }

  c.save();
  if (cut < 1) { c.beginPath(); c.rect(x - 6, y + h * (1 - cut), w + 12, h * cut + 6); c.clip(); }

  // 外发光：先铺一层粗的模糊描边，招牌才有「亮到发晕」的感觉
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.shadowColor = 'rgba(' + col + ',.9)';
  c.shadowBlur = 34;
  c.strokeStyle = 'rgba(' + col + ',.30)';
  c.lineWidth = 5;
  rr(c, x, y, w, h, 3); c.stroke();
  c.restore();

  // 灯管边框 + 字
  c.save();
  c.shadowColor = 'rgba(' + col + ',.85)';
  c.shadowBlur = 13;
  c.strokeStyle = 'rgba(' + col + ',.92)';
  c.lineWidth = 1.5;
  c.lineJoin = 'miter';
  rr(c, x, y, w, h, 3); c.stroke();

  const padT = 7, cellH = (h - padT * 2) / n;
  c.strokeStyle = 'rgba(' + col + ',.98)';
  for (let i = 0; i < n; i++) {
    const gw = w - 9, gh = Math.min(gw * 1.02, cellH * 0.80);
    const gx = x + 4.5, gy = y + padT + i * cellH + (cellH - gh) / 2;
    const g = GLYPH[(i + (seed || 0)) % GLYPH.length];
    c.lineWidth = Math.max(1.15, gw * 0.135);
    c.lineCap = 'round';
    c.beginPath();
    for (const s of g) {
      c.moveTo(gx + s[0] * gw, gy + s[1] * gh);
      c.lineTo(gx + s[2] * gw, gy + s[3] * gh);
    }
    c.stroke();
  }
  c.restore();
  c.restore();   // 亮区 clip

  // 托架：招牌挂在楼身上，得有横向连接件，否则像浮空
  c.fillStyle = 'rgba(12,16,30,.92)';
  const side = (x < 480) ? 1 : -1;      // 朝画面中间那一侧接楼
  const ax = side > 0 ? x + w : x - 9;
  c.fillRect(ax, y + 10, 9 * side, 3);
  c.fillRect(ax, y + h - 13, 9 * side, 3);
}
/* 湿地面上的倒影：一条条横片，越往下越宽越淡、横向被水波推得更散 */
function reflection(c, x, w, col, inten) {
  const cx = x + w / 2, N = 20;
  for (let i = 0; i < N; i++) {
    const k = i / N;
    const y = G + 2 + k * 52;
    const a = 0.26 * inten * Math.pow(1 - k, 1.7);
    if (a <= 0.005) continue;
    const wob = Math.sin(i * 2.3 + cx * 0.06) * (2 + k * 10);
    const wj = w * (1 + k * 2.1) * (0.72 + 0.5 * Math.abs(Math.sin(i * 1.7 + cx)));
    c.fillStyle = 'rgba(' + col + ',' + a.toFixed(3) + ')';
    c.fillRect(cx - wj / 2 + wob, y, wj, 1.6 + k * 3.4);
  }
  // 落点那一小块，最亮
  const g = c.createRadialGradient(cx, G + 4, 1, cx, G + 4, w * 1.4);
  g.addColorStop(0, 'rgba(' + col + ',' + (0.30 * inten).toFixed(3) + ')');
  g.addColorStop(1, 'rgba(' + col + ',0)');
  c.fillStyle = g;
  c.beginPath(); c.ellipse(cx, G + 4, w * 1.4, 22, 0, 0, 6.3); c.fill();
}

  /* ============================================================
     ③ 焦土烽烟 —— 没有城市的战场
     ============================================================ */
  /* ============================================================
     ④ 咒力深渊 —— 抽象，不要实景
     ============================================================ */
  window.BGS = {};   // 方案由 shinjuku.js 挂上去（游戏只用 night）
  window.BG_ORDER = [];
  /* 给小件工具留个出口，新方案（shinjuku.js）直接复用，免得重复实现 */
  window.BGU = { W, H, G, mk, rng, rr, glow, towerPath, towerDetail, vSign, reflection, puff };
})();


/* ============================================================
   新宿决战 · 夜（主方案）
   ------------------------------------------------------------
   这一版是「拉远了的空城」：
     镜头离街区更远，楼变矮变小、数量变多，天空占到画面上部四成；
     整座城已经疏散完毕 —— 窗几乎全黑，招牌倒了大半只剩两三点还亮着，
     街上没有车、没有人，只有一盏还工作的路灯。

   构图为什么是「正对街对面」而不是街道透视：
     横版对战的地面是一条水平线（GROUND=470），角色脚底必须落在这条线上。
     一旦画街道透视，地面就有了纵深，2D 角色站上去会「滑」，所以纵深只能
     靠「远处更亮更雾、近处更黑更实」来做，不能靠地平面。

   四层景深（从后往前）：
     超远天际线（密集窄楼，几乎无窗）
       → 远层（更亮更雾）
       → 街谷（中缝，唯一有纵深处）
       → 中景矮楼（角色背景板，刻意留成中灰）
       → 两侧近楼（画框）
       → 招牌 / 路灯 / 电缆
       → 湿马路 → 地面雾 → 前景碎石

   三条硬约束：
     1. 战斗带 y=380~470 必须低对比 —— 角色只有 71px 高，背景一花就糊。
     2. 紫蓝特效要能跳 —— 所以整张图压在暖黄/暗紫之间。
     3. 窗要小、要稀、要暗 —— 夜景最容易翻车的地方：窗一大一亮，整条街立刻变乐高。
   ============================================================ */
(function () {
  const W = 960, H = 540, G = 470;
  /* 烘焙倍率：游戏用 setTransform(SCALE…) 把 960×540 的逻辑画布放大到屏幕上，
     底图如果只按 960 烘，放大后窗格和招牌会发糊。按 2 倍烘，任何尺寸都是向下缩。 */
  const SS = 2;
  const U = window.BGU;
  const { mk, rng, glow, towerPath, vSign, reflection } = U;

  const MAGENTA = '255,42,116';
  const CYAN = '58,222,255';
  const AMBER = '255,178,92';

  /* ---------- 窗格 ----------------------------------------------------
     9×13 的格、3.2×5.4 的窗。镜头拉远之后窗还要更小 ——
     一栋 90px 的楼大约 11 列，接近「从街对面看过去」的真实密度。 */
  function winGrid(c, x, y, w, h, r, o) {
    o = o || {};
    const lit = o.lit == null ? 0.08 : o.lit;
    const cw = o.cw || 7.6, ch = o.ch || 11;
    const px = o.px || 4, py = o.py || 6;
    const warmP = o.warm == null ? 0.80 : o.warm;
    const maxB = o.maxB == null ? 0.50 : o.maxB;
    c.save();
    c.beginPath(); c.rect(x + 1, y + 2, w - 2, h - 4); c.clip();

    // 楼层面板：很淡的横线，让楼看起来是一层一层盖上去的
    if (o.floors !== false) {
      c.fillStyle = 'rgba(0,0,0,.30)';
      for (let fy = y + py + ch - 2.5; fy < y + h - 5; fy += ch * 2) c.fillRect(x + 1, fy, w - 2, 0.8);
    }

    for (let yy = y + py; yy < y + h - 8; yy += ch) {
      for (let xx = x + px; xx < x + w - 6; xx += cw) {
        if (r() > lit) continue;
        const b = 0.16 + r() * maxB;
        const isWarm = r() < warmP;
        const cr = isWarm ? 255 : 168;
        const cg = isWarm ? 188 + r() * 30 : 200;
        const cb = isWarm ? 122 + r() * 38 : 248;
        c.fillStyle = 'rgba(' + (cr | 0) + ',' + (cg | 0) + ',' + (cb | 0) + ',' + b.toFixed(2) + ')';
        c.fillRect(Math.round(xx), Math.round(yy), 3.2, 5.4);
      }
    }
    c.restore();
  }

  /* ---------- 碎窗：被打出来的窟窿 + 放射裂纹 ---------- */
  function brokenWin(c, x, y, w, h, r) {
    c.fillStyle = 'rgba(2,3,7,.94)';
    c.beginPath();
    c.moveTo(x, y + h);
    c.lineTo(x + w * 0.10, y + h * 0.14);
    c.lineTo(x + w * 0.58, y);
    c.lineTo(x + w, y + h * 0.30);
    c.lineTo(x + w * 0.84, y + h);
    c.closePath(); c.fill();
    c.strokeStyle = 'rgba(140,160,200,.14)';
    c.lineWidth = 0.5;
    c.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = r() * 6.28;
      c.moveTo(x + w * 0.5, y + h * 0.5);
      c.lineTo(x + w * 0.5 + Math.cos(a) * w * 0.7, y + h * 0.5 + Math.sin(a) * h * 0.7);
    }
    c.stroke();
  }

  /* ---------- 楼顶设备 ---------- */
  function roofKit(c, x, top, w, r, col) {
    c.fillStyle = col || '#04050a';
    if (r() < 0.6) {                       // 水塔
      const tw = 8 + r() * 6, th = 6 + r() * 5;
      const tx = x + 6 + r() * Math.max(1, w - tw - 16);
      c.fillRect(tx + 1.6, top - th - 4, 1.2, 4);
      c.fillRect(tx + tw - 2.8, top - th - 4, 1.2, 4);
      c.fillRect(tx, top - th, tw, th);
      c.fillRect(tx - 0.8, top - th - 1.2, tw + 1.6, 1.5);
    }
    if (r() < 0.7) {                       // 空调外机堆
      const nx = x + 5 + r() * Math.max(1, w - 26);
      for (let i = 0; i < 3; i++) {
        const bw = 4.5 + r() * 4, bh = 3.4 + r() * 2.6;
        c.fillRect(nx + i * 6, top - 2.4 - i * 1.8 - bh, bw, bh);
      }
    }
    if (r() < 0.55) {                      // 天线 + 航空障碍灯
      const ax = x + w * 0.5 + (r() - 0.5) * w * 0.55, ah = 10 + r() * 16;
      c.fillRect(ax, top - ah, 0.9, ah);
      for (let i = 0; i < 3; i++) c.fillRect(ax - 2.4 - i, top - ah + 2.6 + i * 2.8, 4.8 + i * 1.4, 0.8);
      c.fillStyle = 'rgba(255,58,58,.55)';
      c.fillRect(ax - 0.6, top - ah - 1.4, 1.9, 1.9);
    }
  }

  /* ---------- 路灯 ---------- */
  function lamp(c, x, h, side, on) {
    const topY = G - h, hx = x + side * 22, hy = topY + 3;
    c.fillStyle = '#06080e';
    c.fillRect(x - 1.2, topY, 2.4, h + 4);
    if (on) {                              // 杆被自己的灯照亮的那一面
      c.fillStyle = 'rgba(150,126,96,.13)';
      c.fillRect(x + (side > 0 ? -1.2 : 0.9), topY, 0.9, h);
    }
    c.beginPath();
    c.moveTo(x, topY + 2.5);
    c.quadraticCurveTo(x + side * 8, topY - 8, hx, hy);
    c.lineWidth = 2.1; c.strokeStyle = '#06080e'; c.stroke();
    c.beginPath(); c.ellipse(hx, hy + 1.6, 6, 3.4, 0, 0, 6.3); c.fill();
    if (!on) return;                       // 坏掉的路灯：只留一根杆

    c.save();
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(hx, hy + 1.6, 1, hx, hy + 1.6, 54);
    g.addColorStop(0, 'rgba(255,222,172,.98)');
    g.addColorStop(0.16, 'rgba(255,194,124,.42)');
    g.addColorStop(0.52, 'rgba(255,158,82,.12)');
    g.addColorStop(1, 'rgba(255,144,64,0)');
    c.fillStyle = g;
    c.fillRect(hx - 54, hy - 52, 108, 108);
    c.restore();
    c.fillStyle = '#fff6e0';
    c.beginPath(); c.ellipse(hx, hy + 1.6, 3, 1.8, 0, 0, 6.3); c.fill();
  }

  /* ---------- 地面光斑 ---------- */
  function lightPool(c, x, y, rx, ry, col, a) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.translate(x, y); c.scale(1, ry / rx);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, 'rgba(' + col + ',' + a + ')');
    g.addColorStop(0.42, 'rgba(' + col + ',' + (a * 0.42).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(' + col + ',0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(0, 0, rx, 0, 6.3); c.fill();
    c.restore();
  }

  /* ---------- 电缆 ---------- */
  function wire(c, x0, y0, x1, y1, sag, lw) {
    c.strokeStyle = 'rgba(4,5,9,.95)';
    c.lineWidth = lw || 1.1;
    c.beginPath();
    c.moveTo(x0, y0);
    c.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag * 2, x1, y1);
    c.stroke();
  }

  /* ---------- 横向招牌 ---------- */
  function boardSign(c, x, y, w, h, col, on) {
    c.fillStyle = 'rgba(8,10,17,.95)';
    c.fillRect(x, y, w, h);
    if (!on) {
      c.strokeStyle = 'rgba(112,124,158,.07)';
      c.lineWidth = 0.8;
      c.strokeRect(x + 0.4, y + 0.4, w - 0.8, h - 0.8);
      return;
    }
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.shadowColor = 'rgba(' + col + ',.8)';
    c.shadowBlur = 12;
    c.strokeStyle = 'rgba(' + col + ',.40)';
    c.lineWidth = 1;
    c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    c.restore();
    c.fillStyle = 'rgba(' + col + ',.62)';
    const rows = h > 18 ? 2 : 1;
    for (let i = 0; i < rows; i++) {
      let cx = x + 5;
      const ry = y + (h - rows * 6) / 2 + i * 7;
      while (cx < x + w - 7) {
        const bw = 3 + ((cx | 0) % 3) * 1.5;
        c.fillRect(cx, ry, bw, 3.4);
        cx += bw + 2.8;
      }
    }
  }

  /* ---------- 商铺层：疏散了，卷帘门全拉下来 ---------- */
  function shopRow(c, x, w, r) {
    const y = G - 24;
    c.fillStyle = 'rgba(9,11,17,.98)';
    c.fillRect(x, y, w, 24);
    for (let bx = x + 3; bx < x + w - 6; bx += 18) {
      const bw = 12;
      c.fillStyle = 'rgba(16,18,26,.95)';
      c.fillRect(bx, y + 5, bw, 19);
      c.strokeStyle = 'rgba(96,86,74,.06)';
      c.lineWidth = 0.6;
      for (let ly = y + 7; ly < y + 24; ly += 2.6) {
        c.beginPath(); c.moveTo(bx, ly); c.lineTo(bx + bw, ly); c.stroke();
      }
    }
  }

  /* ---------- 墙面细节 ---------- */
  function wallDetail(c, x, top, w, h, r) {
    c.save();
    c.beginPath(); c.rect(x + 1, top + 2, w - 2, h - 4); c.clip();
    for (let i = 0; i < 2; i++) {
      const px = x + 4 + r() * (w - 8);
      c.fillStyle = 'rgba(0,0,0,.34)';
      c.fillRect(px, top + 6, 1.2, h - 12);
    }
    const n = Math.max(1, Math.floor(w / 24));
    for (let i = 0; i < n; i++) {
      if (r() < 0.42) continue;
      const ax = x + 5 + r() * Math.max(1, w - 18), ay = top + 12 + r() * Math.max(1, h - 46);
      c.fillStyle = 'rgba(5,6,11,.92)';
      c.fillRect(ax, ay, 6, 4.2);
      c.fillStyle = 'rgba(126,138,162,.06)';
      c.fillRect(ax + 0.8, ay + 0.8, 4.4, 1);
    }
    if (r() < 0.5) {
      const by = top + 28 + r() * Math.max(1, h - 84);
      c.fillStyle = 'rgba(0,0,0,.28)';
      c.fillRect(x + 2, by, w - 4, 1.1);
      for (let bx = x + 4; bx < x + w - 4; bx += 3) c.fillRect(bx, by - 2.6, 0.7, 2.6);
    }
    c.restore();
  }

  /* ---------- 一挂小招牌（疏散之后绝大多数是灭的） ---------- */
  function signStack(c, x, top, h, r, y0, onRate) {
    let y = y0;
    const rate = onRate == null ? 0.06 : onRate;
    while (y < top + h - 90) {
      const sh = 5.5 + r() * 7, sw = 11 + r() * 13;
      const on = r() < rate;
      if (on) {
        const col = r() < 0.5 ? MAGENTA : CYAN;
        c.save();
        c.globalCompositeOperation = 'lighter';
        const g = c.createRadialGradient(x + sw / 2, y + sh / 2, 1, x + sw / 2, y + sh / 2, 22);
        g.addColorStop(0, 'rgba(' + col + ',.14)');
        g.addColorStop(1, 'rgba(' + col + ',0)');
        c.fillStyle = g;
        c.fillRect(x + sw / 2 - 22, y + sh / 2 - 22, 44, 44);
        c.restore();
        c.fillStyle = 'rgba(' + col + ',.42)';
        c.fillRect(x, y, sw, sh);
      } else {
        c.fillStyle = 'rgba(8,10,16,.94)';
        c.fillRect(x, y, sw, sh);
        c.strokeStyle = 'rgba(112,124,158,.055)';
        c.lineWidth = 0.6;
        c.strokeRect(x + 0.3, y + 0.3, sw - 0.6, sh - 0.6);
      }
      y += sh + 1.6 + r() * 4;
    }
  }

  /* ============================================================
     方案本体
     ============================================================ */
  /* ---------- 塌楼的钢筋：从断口支出来的几根，塌陷才有「断」的感觉 ---------- */
  /* 被斩断的楼：断口是一道斜切，而不是平顶锯齿。
     平顶只会「矮一点」，斜切才看得出是被打掉的。返回斜切的落差。 */
  function shearTower(c, x, w, h, r, dir) {
    const top = G - h;
    const lean = Math.min(h * 0.42, w * 0.62);
    const n = 4;
    c.beginPath();
    c.moveTo(x, G);
    c.lineTo(x, top + (dir > 0 ? 0 : lean));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const bx = x + w * t;
      const by = top + (dir > 0 ? lean * t : lean * (1 - t)) + (r() - 0.5) * 6;
      c.lineTo(bx, by);
    }
    c.lineTo(x + w, G);
    c.closePath();
    return lean;
  }

  function rebar(c, x, top, w, q) {
    c.strokeStyle = 'rgba(5,6,10,.95)';
    c.lineWidth = 0.9;
    const n = 3 + Math.floor(q() * 3);
    for (let i = 0; i < n; i++) {
      const bx = x + 5 + q() * Math.max(1, w - 10);
      c.beginPath();
      c.moveTo(bx, top + 3);
      c.lineTo(bx + (q() - 0.5) * 8, top - 5 - q() * 13);
      c.stroke();
    }
    // 断口边：被火光照亮的一线
    c.strokeStyle = 'rgba(255,150,96,.10)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x + 2, top + 3);
    c.lineTo(x + w - 2, top + 3);
    c.stroke();
  }

  const night = {
    id: 'night',
    name: '新宿决战 · 夜',
    tag: '夜 / 空城 / 雨',
    desc: '镜头拉远的空城：整条街区已经疏散完毕，窗几乎全黑，招牌倒了大半，' +
      '只剩一盏路灯还亮着，远处有两三块没断电的霓虹。' +
      '中间留一条街谷给纵深，湿马路上只有雨和水。',

    init(phase, scale = SS) {
      const R = phase === 1;            // 废墟态
      const cv = mk();
      cv.width = W * scale; cv.height = H * scale;
      const c = cv.getContext('2d');
      if (!c) return null;
      c.scale(scale, scale);            // 之后全程用逻辑坐标，不用管倍率
      const r = rng(20261019);          // 布局用：两个阶段必须完全一致
      const rb = rng(771231);           // 废墟专用随机：绝不能在主序列里掺 r()

      /* ---------- 1. 夜空 ---------- */
      const sky = c.createLinearGradient(0, 0, 0, G);
      sky.addColorStop(0.00, '#020307');
      sky.addColorStop(0.32, '#04060e');
      sky.addColorStop(0.58, '#080a18');
      sky.addColorStop(0.78, '#0d0d20');
      sky.addColorStop(0.92, '#110d22');
      sky.addColorStop(1.00, '#1a1228');
      c.fillStyle = sky; c.fillRect(0, 0, W, G);

      /* ---------- 2. 云 ---------- */
      function clouds(n, y0, y1, alpha, seed) {
        const q = rng(seed);
        for (let i = 0; i < n; i++) {
          const cy = y0 + q() * (y1 - y0);
          const rx = 210 + q() * 320, ry = 7 + q() * 20;
          const a = alpha * (0.5 + q() * 0.7);
          c.save();
          c.translate(q() * W, cy);
          c.scale(1, ry / rx);
          const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
          g.addColorStop(0, 'rgba(50,44,78,' + a.toFixed(3) + ')');
          g.addColorStop(0.55, 'rgba(38,33,60,' + (a * 0.55).toFixed(3) + ')');
          g.addColorStop(1, 'rgba(28,24,46,0)');
          c.fillStyle = g;
          c.beginPath(); c.arc(0, 0, rx, 0, 6.3); c.fill();
          c.restore();
        }
      }
      clouds(4, 24, 190, 0.075, 7);

      /* ---------- 3. 月 ---------- */
      glow(c, 150, 66, 6, 120, 'rgba(180,190,224,ALPHA)', R ? 0.04 : 0.075);
      c.fillStyle = 'rgba(206,214,236,' + (R ? '.07' : '.16') + ')';
      c.beginPath(); c.arc(150, 66, 16, 0, 6.3); c.fill();
      clouds(3, 40, 104, R ? 0.46 : 0.30, 33);

      /* ---------- 4. 地平线的光（后面每一层楼的「底衬」） --------------
         没有这一层，远楼和天空就是同一个灰值，叠多少层楼都是叠纸片。
         有光压在后面，楼才有「被空气隔开多远」这件事。 */
      if (R) {
        // 火把半边天映成暗橙，烟压在更上面
        const lp = c.createLinearGradient(0, G - 300, 0, G);
        lp.addColorStop(0.00, 'rgba(44,26,28,0)');
        lp.addColorStop(0.40, 'rgba(84,40,32,.14)');
        lp.addColorStop(0.72, 'rgba(126,56,34,.28)');
        lp.addColorStop(0.90, 'rgba(158,68,38,.40)');
        lp.addColorStop(1.00, 'rgba(186,84,44,.52)');
        c.fillStyle = lp; c.fillRect(0, G - 300, W, 300);
        const fg = c.createRadialGradient(884, G - 96, 18, 884, G - 96, 560);
        fg.addColorStop(0, 'rgba(255,126,50,.36)');
        fg.addColorStop(0.30, 'rgba(208,74,32,.18)');
        fg.addColorStop(0.66, 'rgba(128,40,24,.065)');
        fg.addColorStop(1, 'rgba(80,24,18,0)');
        c.fillStyle = fg; c.fillRect(0, 0, W, G);
        glow(c, 300, G - 14, 24, 400, 'rgba(216,92,46,ALPHA)', 0.14);
        glow(c, 626, G - 14, 24, 340, 'rgba(190,76,40,ALPHA)', 0.09);
      } else {
        // 光污染：雨云把整条街区的灯又反下来一层
        const lp = c.createLinearGradient(0, G - 300, 0, G);
        lp.addColorStop(0.00, 'rgba(58,52,104,0)');
        lp.addColorStop(0.40, 'rgba(68,60,120,.11)');
        lp.addColorStop(0.72, 'rgba(82,70,140,.26)');
        lp.addColorStop(0.90, 'rgba(94,80,156,.40)');
        lp.addColorStop(1.00, 'rgba(108,92,172,.52)');
        c.fillStyle = lp; c.fillRect(0, G - 300, W, 300);
        glow(c, 250, G - 16, 24, 430, 'rgba(152,88,192,ALPHA)', 0.135);
        glow(c, 632, G - 16, 24, 400, 'rgba(88,112,192,ALPHA)', 0.115);
        glow(c, 898, G - 16, 24, 330, 'rgba(198,100,76,ALPHA)', 0.080);
      }

      // 天空底部的雨雾
      const mist = c.createLinearGradient(0, G * 0.10, 0, G * 0.66);
      mist.addColorStop(0, 'rgba(22,24,46,0)');
      mist.addColorStop(1, R ? 'rgba(56,32,28,.12)' : 'rgba(30,28,56,.10)');
      c.fillStyle = mist; c.fillRect(0, G * 0.10, W, G * 0.56);

      /* 层间雾：景深不是靠颜色差，是靠「这一层被多少空气隔开」 */
      function depthFog(y0, y1, col, a1) {
        const g = c.createLinearGradient(0, y0, 0, y1);
        g.addColorStop(0, 'rgba(' + col + ',0)');
        g.addColorStop(1, 'rgba(' + col + ',' + a1 + ')');
        c.fillStyle = g; c.fillRect(0, y0, W, y1 - y0);
      }

      /* ---------- 5. 第①层：超远天际线 ----------------
         不能画成一排独立的塔 —— 间距一匀，就是一把紫色的梳子。
         远景其实是「一大片楼挤在一起」，所以画成两道连续、顶边断开的剪影：
         后面那道更高更淡，前面那道矮一截，两条顶边一错，深度立刻就出来了。
         这一层还必须比中景楼「高」，矮了就整根埋在中景后面，画了等于没画。 */
      const hazeA = R ? [92, 54, 42] : [92, 82, 142];      // 后面那道：更远、更淡
      const hazeB = R ? [58, 40, 36] : [58, 52, 92];        // 前面那道：稍近、稍实
      for (let pass = 0; pass < 2; pass++) {
        const col = pass === 0 ? hazeA : hazeB;
        const hb = pass === 0 ? 252 : 196;
        const amp = pass === 0 ? 92 : 78;
        c.fillStyle = 'rgba(' + col.join(',') + ',.93)';
        c.beginPath();
        c.moveTo(-20, G);
        let px = -20, py = G - hb;
        c.lineTo(px, py);
        while (px < W + 20) {
          px += (pass === 0 ? 34 : 25) + r() * 42;
          const dp = r(), dp2 = r();
          const nx = Math.min(px, W + 20);
          c.lineTo(nx, py);                       // 平顶：先横着走一段
          // 废墟态顶边断得更狠，还有整段塌下去的缺口
          const notch = R && dp > 0.70;
          py = notch ? G - (30 + dp2 * 52) : G - (hb - amp + dp2 * amp);
          c.lineTo(nx, py);                       // 再竖着跳一档 —— 斜着连就成山了
        }
        c.lineTo(W + 20, G);
        c.closePath();
        c.fill();
      }
      // 这一大团远景里得能看出「很多栋」：加一批极淡的竖缝
      for (let i = 0; i < 30; i++) {
        const sx = r() * W, sh = 90 + r() * 150;
        c.fillStyle = 'rgba(0,0,0,' + (R ? 0.11 : 0.14) + ')';
        c.fillRect(sx, G - sh, 1 + r() * 1.7, sh);
      }
      // 极远处的窗只是留着「这里住过人」，几乎看不见
      for (let i = 0; i < 52; i++) {
        c.fillStyle = 'rgba(255,204,148,' + (0.015 + r() * (R ? 0.018 : 0.038)).toFixed(3) + ')';
        c.fillRect(r() * W, G - 40 - r() * 170, 1.1, 1.5);
      }
      // 靠近地平线再化开一点：远景不是「一块亮砖」，是慢慢溶进雾里
      depthFog(G - 150, G, R ? '96,52,38' : '104,90,158', R ? 0.22 : 0.32);

      /* ---------- 6. 第②层：远楼（比中景高一点、比①矮一截、比①暗一档） ---------- */
      const far = [
        { x: 206, w: 36, h: 124 }, { x: 246, w: 26, h: 96 },
        { x: 288, w: 22, h: 148 }, { x: 340, w: 30, h: 108 },
        { x: 386, w: 30, h: 104 }, { x: 528, w: 26, h: 92 },
        { x: 566, w: 34, h: 136 }, { x: 686, w: 30, h: 112 },
        { x: 722, w: 24, h: 140 }, { x: 752, w: 26, h: 96 },
      ];
      c.fillStyle = R ? 'rgba(36,25,24,.95)' : 'rgba(40,38,64,.95)';
      for (const b of far) {
        const q = rng(b.x);
        const h = R ? b.h * (0.62 + q() * 0.34) : b.h * 1.22;
        const pts = towerPath(c, b.x, b.w, h, q, Math.max(6, h * 0.08));
        c.fill();
        // 顶面接一线光：这是楼与楼之间唯一能分开「边」的东西
        c.strokeStyle = R ? 'rgba(255,150,96,.13)' : 'rgba(132,132,196,.11)';
        c.lineWidth = 1;
        c.beginPath();
        pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
        c.stroke();
      }
      for (const b of far) {
        const q = rng(b.x);
        const h = R ? b.h * (0.62 + q() * 0.34) : b.h * 1.22;
        winGrid(c, b.x, G - h, b.w, h, rng(b.x + 3), { lit: R ? 0.02 : 0.05, maxB: 0.34, cw: 5.4, ch: 7.8, px: 2.6, py: 4.2 });
      }
      depthFog(G - 190, G, R ? '82,44,32' : '70,60,108', 0.10);
      if (R) {
        /* 远处还在烧的几个点：从楼缝里透出来的火。
           比起在楼顶画一堆火，「火在后面」才是整片街区在烧的感觉。 */
        for (const hp of [[214, G - 150, 190, 0.40], [612, G - 134, 226, 0.46], [878, G - 170, 258, 0.52]]) {
          glow(c, hp[0], hp[1], 4, hp[2], 'rgba(255,150,66,ALPHA)', hp[3]);
          c.fillStyle = 'rgba(255,216,154,.62)';
          c.fillRect(hp[0] - 2, hp[1] - 2, 4, 5);
        }
      }

      /* ---------- 7. 第③层：街谷（唯一的纵深处） ----------
         已经疏散，所以里面没有车；只有一盏还没灭的街灯。 */
      const aX0 = 440, aX1 = 520;
      c.fillStyle = 'rgba(7,8,15,.98)';
      c.fillRect(aX0, G - 190, aX1 - aX0, 190);
      c.fillStyle = 'rgba(11,12,21,1)';
      c.fillRect(aX0, G - 186, 7, 186);
      c.fillRect(aX1 - 7, G - 186, 7, 186);
      c.fillStyle = R ? 'rgba(40,34,44,.97)' : 'rgba(38,40,66,.97)';
      [[aX0 + 10, 17, 116], [aX0 + 31, 22, 92], [aX0 + 58, 15, 128]].forEach(b => {
        c.fillRect(b[0], G - b[2] - 12, b[1], b[2] + 12);
      });
      for (let i = 0; i < (R ? 4 : 14); i++) {
        c.fillStyle = 'rgba(255,210,158,' + (0.03 + r() * 0.05).toFixed(2) + ')';
        c.fillRect(aX0 + 10 + r() * 66, G - 22 - r() * 104, 1.2, 1.6);
      }
      if (R) {
        // 尽头那盏也倒了，只剩一小片火
        glow(c, 476, G - 12, 2, 40, 'rgba(255,120,50,ALPHA)', 0.30);
        c.fillStyle = 'rgba(255,160,90,.55)';
        c.fillRect(474, G - 14, 4, 2);
      } else {
        glow(c, 480, G - 26, 2, 48, 'rgba(255,198,132,ALPHA)', 0.36);
        c.fillStyle = 'rgba(255,232,190,.9)';
        c.fillRect(478.6, G - 29, 2.2, 2.2);
        const endLight = c.createLinearGradient(0, G - 22, 0, G);
        endLight.addColorStop(0, 'rgba(255,176,108,0)');
        endLight.addColorStop(1, 'rgba(255,190,124,.22)');
        c.fillStyle = endLight; c.fillRect(aX0 + 7, G - 22, aX1 - aX0 - 14, 22);
      }
      const ag = c.createLinearGradient(0, G - 190, 0, G);
      ag.addColorStop(0, R ? 'rgba(28,20,26,.62)' : 'rgba(19,19,36,.62)');
      ag.addColorStop(0.55, R ? 'rgba(36,26,34,.26)' : 'rgba(28,26,48,.24)');
      ag.addColorStop(1, 'rgba(38,30,58,.04)');
      c.fillStyle = ag; c.fillRect(aX0, G - 190, aX1 - aX0, 190);

      /* ---------- 8. 第④层：中景矮楼（角色的背景板） ----------------
         刻意留成「中灰」—— 深色角色压在纯黑上会糊，压在中灰楼面上轮廓才清楚。 */
      const mid = [
        { x: 264, w: 60, h: 104 }, { x: 330, w: 76, h: 150 },
        { x: 552, w: 68, h: 118 }, { x: 628, w: 78, h: 142 },
      ];
      for (const b of mid) {
        const q2 = rng(b.x * 17 + 3);
        const collapse = R && q2() < 0.45;
        const h = collapse ? b.h * (0.42 + q2() * 0.18) : b.h;
        const top = G - h, q = rng(b.x + 91);
        const bg2 = c.createLinearGradient(0, top, 0, G);
        if (R) {
          bg2.addColorStop(0, 'rgba(30,26,34,.98)');
          bg2.addColorStop(1, 'rgba(17,15,22,.98)');
        } else {
          bg2.addColorStop(0, 'rgba(31,34,56,.98)');
          bg2.addColorStop(1, 'rgba(19,21,38,.98)');
        }
        c.fillStyle = bg2;
        const lean = collapse ? shearTower(c, b.x, b.w, h, q, q2() < 0.5 ? 1 : -1)
                              : (towerPath(c, b.x, b.w, h, q, Math.max(8, h * 0.09)), 0);
        c.fill();
        const wt = top + lean;              // 断口最低处：窗和阴影都从这里往下排
        const swm = Math.min(7, b.w * 0.12);
        c.fillStyle = 'rgba(0,0,0,.30)';
        c.fillRect(b.x + b.w - swm, wt + 3, swm, h - lean - 3);
        c.fillStyle = R ? 'rgba(255,150,92,.13)' : 'rgba(126,142,196,.10)';
        c.fillRect(b.x, wt + 1, b.w, 2.1);
        winGrid(c, b.x, wt, b.w, h - lean, rng(b.x + 7), { lit: R ? 0.03 : 0.16, maxB: 0.54, spill: false });
        if (q() < 0.5) brokenWin(c, b.x + 8 + q() * (b.w - 26), wt + 14 + q() * Math.max(8, h - lean - 60), 9, 12, q);
        if (collapse) rebar(c, b.x + 6, wt, b.w - 12, rb);
        else roofKit(c, b.x, top, b.w, rng(b.x + 3), 'rgba(10,11,19,1)');
        shopRow(c, b.x + 2, b.w - 4, rng(b.x + 17));
      }
      depthFog(G - 170, G, R ? '96,48,30' : '44,40,74', R ? 0.12 : 0.10);

      /* ---------- 9. 第⑤层：两侧近楼（画框） ---------- */
      const towers = [
        { x: -48, w: 100, h: 306 },
        { x: 62, w: 78, h: 178 },
        { x: 150, w: 88, h: 254 },
        { x: 248, w: 40, h: 138 },
        { x: 700, w: 64, h: 156 },
        { x: 774, w: 98, h: 296 },
        { x: 882, w: 80, h: 198 },
      ];
      for (const b of towers) {
        const q2 = rng(b.x * 17 + 3);
        const collapse = R && q2() < 0.42;
        const h = collapse ? b.h * (0.40 + q2() * 0.22) : b.h;
        const top = G - h, q = rng(b.x * 31 + 7);
        const bg2 = c.createLinearGradient(0, top, 0, G);
        if (R) {
          bg2.addColorStop(0, 'rgba(13,11,17,1)');
          bg2.addColorStop(1, 'rgba(8,7,12,1)');
        } else {
          bg2.addColorStop(0, 'rgba(12,14,24,1)');
          bg2.addColorStop(1, 'rgba(8,10,18,1)');
        }
        c.fillStyle = bg2;
        // 塌掉的那几栋走斜切，站着的走碎顶
        let lean = 0, pts = null;
        if (collapse) lean = shearTower(c, b.x, b.w, h, q, q2() < 0.5 ? 1 : -1);
        else pts = towerPath(c, b.x, b.w, h, q, Math.max(8, h * 0.075));
        c.fill();
        const wt = top + lean;
        const sw = Math.min(8, b.w * 0.13);
        c.fillStyle = 'rgba(0,0,0,.34)';
        c.fillRect(b.x + b.w - sw, wt + 4, sw, h - lean - 4);
        c.fillStyle = R ? 'rgba(255,146,88,.10)' : 'rgba(112,128,188,.11)';
        c.fillRect(b.x, wt + 2, b.w - sw, 1.9);
        if (pts) {
          c.strokeStyle = R ? 'rgba(255,140,86,.12)' : 'rgba(104,120,184,.13)';
          c.lineWidth = 0.9;
          c.beginPath();
          pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
          c.stroke();
        }
        winGrid(c, b.x, wt, b.w, h - lean, rng(b.x + 11), { lit: R ? 0.025 : 0.14, maxB: 0.56 });
        wallDetail(c, b.x, wt, b.w, h - lean, rng(b.x + 23));
        if (R) {
          // 废墟态：招牌全灭，只留骨架；塌了的楼支钢筋
          if (b.h > 200 && !collapse) signStack(c, b.x < 480 ? b.x + b.w - 15 : b.x + 3, top, h, rng(b.x + 29), top + 30, 0);
          if (collapse) rebar(c, b.x + 6, wt, b.w - 12, rb);
          else roofKit(c, b.x, top, b.w, rng(b.x + 5), 'rgba(7,8,14,1)');
        } else {
          if (b.h > 200) signStack(c, b.x < 480 ? b.x + b.w - 15 : b.x + 3, top, h, rng(b.x + 29), top + 30, 0.05);
          roofKit(c, b.x, top, b.w, rng(b.x + 5), 'rgba(7,8,14,1)');
        }
        shopRow(c, b.x + 2, b.w - 4, rng(b.x + 19));
      }
      // 右端被打塌的一栋（两个阶段都有，废墟态塌得更狠）
      const rc = R ? 132 : 208;
      c.fillStyle = 'rgba(3,4,9,.97)';
      c.beginPath();
      c.moveTo(944, G - rc);
      c.lineTo(956, G - rc + 24);
      c.lineTo(1002, G - rc + 6);
      c.lineTo(1002, G - 132);
      c.lineTo(944, G - 132);
      c.closePath(); c.fill();
      c.strokeStyle = 'rgba(7,8,14,.95)';
      c.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(946 + i * 6, G - rc + 6 + i * 5);
        c.lineTo(949 + i * 7 + (r() - 0.5) * 8, G - rc - 8 - r() * 12);
        c.stroke();
      }

      /* ---------- 10. 还亮着的东西 ---------- */
      // 左侧：一块巨大的熄屏广告牌（只当尺度参照）
      c.fillStyle = 'rgba(8,10,17,.97)';
      c.fillRect(4, 218, 74, 38);
      c.strokeStyle = 'rgba(88,100,138,.06)';
      c.lineWidth = 0.8;
      c.strokeRect(4.4, 218.4, 73, 37);
      for (let i = 0; i < 4; i++) {
        c.fillStyle = 'rgba(112,130,178,.026)';
        c.fillRect(7 + r() * 40, 223 + i * 8, 14 + r() * 50, 2.2);
      }

      if (R) {
        // 只剩一块招牌还有一点残电，快灭了
        vSign(c, 24, 252, 16, 86, MAGENTA, 3, 0, 0.16);
        vSign(c, 892, 244, 18, 98, CYAN, 4, 3, 0.0);
        vSign(c, 790, 288, 12, 54, AMBER, 2, 5, 0.0);
        c.save();
        c.globalCompositeOperation = 'lighter';
        const g = c.createRadialGradient(32, 296, 4, 32, 296, 70);
        g.addColorStop(0, 'rgba(255,42,116,.045)');
        g.addColorStop(1, 'rgba(255,42,116,0)');
        c.fillStyle = g; c.fillRect(32 - 70, 296 - 70, 140, 140);
        c.restore();
      } else {
        vSign(c, 24, 252, 16, 86, MAGENTA, 3, 0, 0.62);   // 只亮下半截
        vSign(c, 892, 244, 18, 98, CYAN, 4, 3, 0.78);
        vSign(c, 790, 288, 12, 54, AMBER, 2, 5, 0.34);    // 快灭了
        c.save();
        c.globalCompositeOperation = 'lighter';
        const envLights = [
          [32, 296, 92, MAGENTA, 0.052],
          [900, 294, 104, CYAN, 0.058],
          [796, 316, 60, AMBER, 0.026],
        ];
        for (const L of envLights) {
          const g = c.createRadialGradient(L[0], L[1], 4, L[0], L[1], L[2]);
          g.addColorStop(0, 'rgba(' + L[3] + ',' + L[4] + ')');
          g.addColorStop(0.45, 'rgba(' + L[3] + ',' + (L[4] * 0.32).toFixed(3) + ')');
          g.addColorStop(1, 'rgba(' + L[3] + ',0)');
          c.fillStyle = g;
          c.fillRect(L[0] - L[2], L[1] - L[2], L[2] * 2, L[2] * 2);
        }
        c.restore();
      }

      /* ---------- 11. 电缆 ---------- */
      wire(c, -20, 214, 300, 232, 18, 1.1);
      wire(c, -20, 220, 300, 239, 22, 0.9);
      wire(c, 700, 224, 990, 206, 20, 1.1);
      wire(c, 700, 230, 990, 213, 24, 0.9);
      wire(c, 150, 322, 810, 306, 30, 1.2);
      wire(c, 150, 328, 810, 313, 34, 0.85);
      if (R) {                            // 有一根断了，垂在中间
        c.strokeStyle = 'rgba(4,5,9,.95)';
        c.lineWidth = 1.1;
        c.beginPath();
        c.moveTo(150, 328);
        c.quadraticCurveTo(210, 400, 258, 470);
        c.stroke();
      }

      /* ---------- 12. 马路 ---------- */
      const gr = c.createLinearGradient(0, G, 0, H);
      if (R) {
        gr.addColorStop(0.00, '#181418');
        gr.addColorStop(0.28, '#120f13');
        gr.addColorStop(0.66, '#0b0910');
        gr.addColorStop(1.00, '#06050a');
      } else {
        gr.addColorStop(0.00, '#1e2536');
        gr.addColorStop(0.28, '#171b2a');
        gr.addColorStop(0.66, '#10131d');
        gr.addColorStop(1.00, '#0a0b12');
      }
      c.fillStyle = gr; c.fillRect(0, G, W, H - G);

      c.save();
      c.beginPath(); c.rect(0, G, W, H - G); c.clip();

      for (let i = 0; i < 260; i++) {
        const x = r() * W, y = G + 2 + r() * (H - G - 3);
        c.fillStyle = r() < 0.68 ? 'rgba(0,0,0,.32)' : 'rgba(132,146,186,.09)';
        c.fillRect(x, y, 1 + r() * 2, 1);
      }
      // 斑马线
      const zebra = [[G + 8, 1.3, R ? 0.07 : 0.13], [G + 17, 2.0, R ? 0.06 : 0.11], [G + 29, 2.9, R ? 0.05 : 0.09], [G + 46, 4.0, R ? 0.04 : 0.07]];
      for (const z of zebra) {
        c.fillStyle = 'rgba(196,208,234,' + z[2] + ')';
        c.fillRect(0, z[0], W, z[1]);
      }
      c.fillStyle = 'rgba(196,208,234,' + (R ? '.05' : '.10') + ')';
      c.fillRect(0, G + 3, W, 1.4);

      // 积水
      for (let i = 0; i < 6; i++) {
        const px = 40 + r() * 880, py = G + 10 + r() * 48;
        const rx = 40 + r() * 90, ry = 5 + r() * 9;
        const pg = c.createRadialGradient(px, py, 1, px, py, rx);
        pg.addColorStop(0, R ? 'rgba(130,96,86,.10)' : 'rgba(104,124,192,.14)');
        pg.addColorStop(0.6, R ? 'rgba(90,66,60,.05)' : 'rgba(74,90,146,.075)');
        pg.addColorStop(1, 'rgba(60,72,120,0)');
        c.fillStyle = pg;
        c.beginPath(); c.ellipse(px, py, rx, ry, 0, 0, 6.3); c.fill();
      }

      // 裂缝（废墟态多一倍，还有一条横贯的断口）
      const crackN = R ? 15 : 6;
      for (let i = 0; i < crackN; i++) {
        const x0 = r() * W, y0 = G + 3 + r() * (H - G - 8);
        c.strokeStyle = 'rgba(0,0,0,' + (R ? 0.75 : 0.6) + ')';
        c.lineWidth = 0.7 + r() * (R ? 1.4 : 0.7);
        c.beginPath(); c.moveTo(x0, y0);
        let xx = x0, yy = y0;
        for (let k = 0; k < 4; k++) { xx += 18 + r() * 34; yy += (r() - 0.5) * 6; c.lineTo(xx, yy); }
        c.stroke();
      }
      if (R) {
        // 街心的大坑
        const cx0 = 486, cy0 = G + 40;
        const cg = c.createRadialGradient(cx0, cy0 - 4, 3, cx0, cy0, 104);
        cg.addColorStop(0, 'rgba(0,0,0,.88)');
        cg.addColorStop(0.62, 'rgba(0,0,0,.46)');
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = cg;
        c.beginPath(); c.ellipse(cx0, cy0, 104, 24, 0, 0, 6.3); c.fill();
        // 坑沿被火光勾亮
        c.strokeStyle = 'rgba(255,146,84,.13)';
        c.lineWidth = 1.2;
        c.beginPath(); c.ellipse(cx0, cy0, 88, 20, 0, 3.34, 6.06); c.stroke();
      }

      // 瓦砾
      const rubN = R ? 30 : 10;
      for (let i = 0; i < rubN; i++) {
        const bx = r() * W, by = G + 8 + r() * (H - G - 12), bs = 1.6 + r() * (R ? 6.5 : 4.4);
        c.fillStyle = 'rgba(48,54,74,' + (0.30 + r() * 0.38).toFixed(2) + ')';
        c.beginPath();
        c.moveTo(bx - bs, by);
        c.lineTo(bx - bs * 0.2, by - bs * 0.8);
        c.lineTo(bx + bs, by - bs * 0.2);
        c.lineTo(bx + bs * 0.4, by + bs * 0.3);
        c.closePath(); c.fill();
      }
      if (R) {
        // 几堆还在烧的残骸
        for (let i = 0; i < 5; i++) {
          const px = 80 + rb() * (W - 160), py = G + 12 + rb() * (H - G - 22);
          const rr2 = 12 + rb() * 20;
          const g = c.createRadialGradient(px, py, 1, px, py, rr2);
          g.addColorStop(0, 'rgba(255,140,56,.22)');
          g.addColorStop(0.5, 'rgba(255,86,30,.09)');
          g.addColorStop(1, 'rgba(255,60,20,0)');
          c.fillStyle = g;
          c.beginPath(); c.ellipse(px, py, rr2, rr2 * 0.42, 0, 0, 6.3); c.fill();
        }
      }

      // 天光反射
      const rfl = c.createLinearGradient(0, G, 0, G + 48);
      rfl.addColorStop(0, R ? 'rgba(150,104,86,.075)' : 'rgba(96,116,182,.085)');
      rfl.addColorStop(0.5, R ? 'rgba(150,104,86,.03)' : 'rgba(96,116,182,.032)');
      rfl.addColorStop(1, 'rgba(96,116,182,0)');
      c.fillStyle = rfl; c.fillRect(0, G, W, 48);

      // 楼体的竖直暗倒影
      for (const b of towers.concat(mid)) {
        const dg = c.createLinearGradient(0, G, 0, G + 66);
        dg.addColorStop(0, 'rgba(3,4,9,.46)');
        dg.addColorStop(0.5, 'rgba(3,4,9,.17)');
        dg.addColorStop(1, 'rgba(3,4,9,0)');
        c.fillStyle = dg;
        c.fillRect(b.x, G, b.w, 66);
      }

      // 光斑
      if (R) {
        lightPool(c, 486, G + 22, 150, 34, '255,120,60', 0.11);
        lightPool(c, 900, G + 20, 132, 30, '255,92,52', 0.12);
        lightPool(c, 640, G + 16, 120, 26, '255,110,56', 0.09);
      } else {
        lightPool(c, 228, G + 14, 198, 44, AMBER, 0.23);
        lightPool(c, 480, G + 8, 46, 12, '255,190,130', 0.10);
        lightPool(c, 918, G + 18, 132, 30, '255,92,52', 0.055);
      }

      // 招牌倒影
      if (!R) {
        reflection(c, 24, 16, MAGENTA, 0.55);
        reflection(c, 892, 18, CYAN, 0.72);
        reflection(c, 790, 12, AMBER, 0.30);
      } else {
        reflection(c, 24, 16, MAGENTA, 0.14);
      }

      c.restore();

      // 路缘石
      c.fillStyle = R ? 'rgba(26,20,24,.96)' : 'rgba(26,32,50,.96)';
      c.fillRect(0, G - 3.5, W, 4.5);
      c.fillStyle = R ? 'rgba(255,150,96,.10)' : 'rgba(120,140,190,.11)';
      c.fillRect(0, G - 3.5, W, 1.1);

      /* ---------- 13. 路灯 ---------- */
      if (R) {
        lamp(c, 228, 236, -1, false);     // 灭了
        lamp(c, 756, 218, 1, false);
      } else {
        lamp(c, 228, 236, -1, true);
        lamp(c, 756, 218, 1, false);
      }

      /* ---------- 14. 地面雾 ---------- */
      const gf = c.createLinearGradient(0, G - 52, 0, G);
      gf.addColorStop(0, R ? 'rgba(30,20,24,0)' : 'rgba(26,22,44,0)');
      gf.addColorStop(0.6, R ? 'rgba(34,22,26,.26)' : 'rgba(30,24,48,.22)');
      gf.addColorStop(1, R ? 'rgba(40,24,28,.40)' : 'rgba(36,28,54,.33)');
      c.fillStyle = gf; c.fillRect(0, G - 52, W, 52);

      /* ---------- 15. 前景 ---------- */
      c.fillStyle = 'rgba(3,4,8,.97)';
      for (let i = 0; i < (R ? 11 : 8); i++) {
        const bx = r() * W, bw = 26 + r() * 78;
        c.beginPath();
        c.moveTo(bx - bw / 2, H);
        c.lineTo(bx - bw * 0.22, H - 6 - r() * 11);
        c.lineTo(bx + bw * 0.16, H - 2.4 - r() * 5);
        c.lineTo(bx + bw / 2, H);
        c.closePath(); c.fill();
      }

      /* ---------- 16. 空气散射 ---------- */
      const air = c.createLinearGradient(0, H * 0.30, 0, H);
      air.addColorStop(0, R ? 'rgba(34,20,24,0)' : 'rgba(26,22,48,0)');
      air.addColorStop(0.55, R ? 'rgba(34,20,24,.07)' : 'rgba(26,22,48,.055)');
      air.addColorStop(1, R ? 'rgba(40,22,22,.10)' : 'rgba(22,18,40,.12)');
      c.fillStyle = air; c.fillRect(0, H * 0.30, W, H * 0.70);

      /* ---------- 17. 暗角 ---------- */
      const vg = c.createRadialGradient(W / 2, H * 0.52, 250, W / 2, H * 0.52, 700);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(0.74, 'rgba(0,0,0,.07)');
      vg.addColorStop(1, R ? 'rgba(0,0,0,.24)' : 'rgba(0,0,0,.26)');
      c.fillStyle = vg; c.fillRect(0, 0, W, H);

      /* ---------- 18. 整体提亮 ----------------
         最后统一垫一层底光。用加法而不是逐个改颜色：
         加法只抬亮度、不改差值，剪影的对比度原样保留。 */
      c.globalCompositeOperation = 'lighter';
      const lift = c.createLinearGradient(0, 0, 0, H);
      lift.addColorStop(0.00, R ? 'rgba(26,14,12,.26)' : 'rgba(14,17,34,.26)');
      lift.addColorStop(0.42, R ? 'rgba(30,17,14,.52)' : 'rgba(13,16,31,.54)');
      lift.addColorStop(0.74, R ? 'rgba(34,19,15,.84)' : 'rgba(16,20,38,.86)');
      lift.addColorStop(1.00, R ? 'rgba(34,19,15,.96)' : 'rgba(18,22,42,.96)');
      c.fillStyle = lift; c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = 'source-over';

      // WebView 可能没有报错，却返回了一张透明的离屏底图。只在烘焙时检查。
      if (c.getImageData(W / 2 * scale, 12 * scale, 1, 1).data[3] !== 255 ||
          c.getImageData(W / 2 * scale, (G + 28) * scale, 1, 1).data[3] !== 255) return null;
      return cv;
    },

    ensureScene(ruin) {
      const key = ruin ? 'bgRuin' : 'bg';
      const cached = this[key];
      if (cached && cached.width && cached.height) return cached;
      if (cached === false) return null;
      for (const scale of [SS, 1]) {
        let scene;
        try { scene = this.init(ruin ? 1 : 0, scale); } catch (e) { scene = null; }
        if (!scene) continue;
        scene.addEventListener('contextlost', () => {
          if (this[key] === scene) this[key] = null;
        });
        this[key] = scene;
        return scene;
      }
      this[key] = false; // 本局不逐帧重试，使用手绘兜底
      return null;
    },

    /* ============================================================
       两态切换：phase 0 = 空城夜，1 = 废墟
       ============================================================ */
    phase: 0,
    fade: 0,
    flash: 0,
    setPhase(n) {
      if (n === this.phase) return;
      this.phase = n;
      if (n >= 1) this.flash = 0.62;      // 切换瞬间的爆闪
    },
    /* 重开一局：直接回到常态，不走过渡（否则下一局开场还在废墟里） */
    reset() {
      this.phase = 0; this.fade = 0; this.flash = 0;
      if (this.bg === false) this.bg = null;
      if (this.bgRuin === false) this.bgRuin = null;
    },

    tick() {
      /* 两态之间用缓动 crossfade，不硬切 —— 硬切会像换了一张图 */
      const target = this.phase >= 1 ? 1 : 0;
      this.fade += (target - this.fade) * 0.055;
      if (Math.abs(target - this.fade) < 0.003) this.fade = target;

      this.flash=Math.max(0,this.flash-.042);
    },
    drops: [],
    bake() {
      const sc = mk().getContext('2d');
      const mkG = (r1, stops) => {
        const g = GameRender.gradient(sc,'createRadialGradient',[0,0,1,0,0,r1]);
        for (const s of stops) g.addColorStop(s[0], s[1]);
        return g;
      };
      this.gMag = mkG(72, [[0, 'rgba(255,42,116,.30)'], [0.38, 'rgba(255,42,116,.10)'], [1, 'rgba(255,42,116,0)']]);
      this.gLamp = mkG(150, [[0, 'rgba(255,198,126,.32)'], [0.34, 'rgba(255,172,98,.10)'], [1, 'rgba(255,152,72,0)']]);
      this.gFire = mkG(110, [[0, 'rgba(255,142,56,.46)'], [0.30, 'rgba(255,96,34,.16)'], [1, 'rgba(255,70,25,0)']]);
      this.gSmoke = mkG(60, [[0, 'rgba(24,17,19,.46)'], [0.42, 'rgba(32,21,21,.22)'], [1, 'rgba(38,25,23,0)']]);
      this.gEmberGlow = mkG(70, [[0, 'rgba(255,120,44,.22)'], [1, 'rgba(255,90,30,0)']]);
    },

    draw(c, t, weather=this) {
      const bg = this.ensureScene(false);
      if (bg) bg.renderVersion=1;
      const needsRuin = weather.phase >= 1 || weather.fade > 0.001;
      const bgRuin = needsRuin ? this.ensureScene(true) : null;
      if (bgRuin) bgRuin.renderVersion=1;
      if (!bg || (needsRuin && !bgRuin)) return false;
      if (!this.gMag && !this.glowFailed) {
        try { this.bake(); } catch (e) { this.glowFailed = true; }
      }

      if (weather.fade <= 0.001) {
        c.drawImage(bg, 0, 0, W, H);
      } else if (weather.fade >= 0.999) {
        c.drawImage(bgRuin, 0, 0, W, H);
      } else {
        c.drawImage(bg, 0, 0, W, H);
        c.globalAlpha = weather.fade;
        c.drawImage(bgRuin, 0, 0, W, H);
        c.globalAlpha = 1;
      }

      const ruinMix = weather.fade;

      /* ---------- 常态的光 ---------- */
      if (ruinMix < 0.999 && this.gMag && this.gLamp) {
        c.save();
        c.globalAlpha = 1 - ruinMix;

        // 快灭的那块洋红招牌：两个不同频率相乘才像电路故障
        const flick = 0.42 + 0.58 * Math.sin(t * 7.3) * Math.sin(t * 2.1 + 1.7);
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.translate(32, 296);
        c.globalAlpha = (1 - ruinMix) * Math.max(0, Math.min(1, flick));
        c.fillStyle = this.gMag;
        c.fillRect(-72, -72, 144, 144);
        c.restore();

        // 唯一一盏路灯：极轻微的呼吸
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.translate(206, G - 232);
        c.globalAlpha = (1 - ruinMix) * (0.93 + 0.07 * Math.sin(t * 1.15));
        c.fillStyle = this.gLamp;
        c.fillRect(-150, -150, 300, 300);
        c.restore();

        c.restore();
      }

      /* ---------- 废墟态的光 ---------- */
      if (ruinMix > 0.001 && this.gFire && this.gSmoke) {
        c.save();
        c.globalAlpha = ruinMix;
        c.globalCompositeOperation = 'lighter';

        // 几处还在烧的火
        const fires = [
          { x: 928, y: G - 76, s: 1.70, f: 3.1 },
          { x: 722, y: G - 50, s: 1.15, f: 4.0 },
          { x: 640, y: G - 40, s: 0.95, f: 4.4 },
          { x: 168, y: G - 34, s: 0.90, f: 5.2 },
          { x: 486, y: G + 18, s: 1.05, f: 2.7 },
        ];
        for (const f of fires) {
          const fl = 0.60 + 0.40 * Math.sin(t * f.f) * Math.sin(t * f.f * 0.57 + 0.9);
          c.save();
          c.translate(f.x, f.y);
          c.scale(f.s, f.s);
          c.globalAlpha = ruinMix * fl;
          c.fillStyle = this.gFire;
          c.fillRect(-130, -130, 260, 260);
          c.restore();

          /* 火舌：只有光晕没有火舌，那就是一团橘色的雾。
             三片往上收窄的曲线，叠在 lighter 上才会「亮」。 */
          for (let k = 0; k < 3; k++) {
            const ph = t * (2.2 + k * 0.7) + k * 2.1 + f.x * 0.01;
            const fh = (24 + 20 * Math.sin(ph) * Math.sin(ph * 0.6 + 1.1)) * f.s;
            const fw = (6.6 - k * 1.3) * f.s;
            const bx = f.x + (k - 1) * 4.2 * f.s;
            const fg2 = c.createLinearGradient(0, f.y + 3, 0, f.y - fh);
            fg2.addColorStop(0, 'rgba(255,206,132,' + (0.42 * ruinMix).toFixed(3) + ')');
            fg2.addColorStop(0.42, 'rgba(255,138,52,' + (0.26 * ruinMix).toFixed(3) + ')');
            fg2.addColorStop(1, 'rgba(255,96,32,0)');
            c.fillStyle = fg2;
            c.beginPath();
            c.moveTo(bx - fw, f.y + 3);
            c.quadraticCurveTo(bx - fw * 0.55, f.y - fh * 0.55, bx + Math.sin(ph * 1.7) * fw * 0.6, f.y - fh);
            c.quadraticCurveTo(bx + fw * 0.55, f.y - fh * 0.5, bx + fw, f.y + 3);
            c.closePath();
            c.fill();
          }
        }
        c.restore();

        // 烟柱：从塌掉的楼和地面往上升
        c.save();
        c.globalAlpha = ruinMix * 0.9;
        // 先把上半张压暗一大片 —— 只有几根细柱子的话，火不像在城市里烧
        const veil = c.createLinearGradient(0, 0, 0, G - 30);
        veil.addColorStop(0.00, 'rgba(15,10,12,.44)');
        veil.addColorStop(0.52, 'rgba(21,13,12,.27)');
        veil.addColorStop(1.00, 'rgba(30,18,14,0)');
        c.fillStyle = veil; c.fillRect(0, 0, W, G - 30);
        for (const col of [
          { x: 96, h: 330, w: 52, sp: 0.9 },
          { x: 358, h: 268, w: 40, sp: 1.1 },
          { x: 700, h: 300, w: 46, sp: 0.8 },
          { x: 906, h: 372, w: 58, sp: 1.2 },
          { x: 250, h: 220, w: 34, sp: 1.35 },
        ]) {
          for (let i = 7; i >= 0; i--) {
            const k = i / 7;
            const y = G - 8 - k * col.h;
            const sway = Math.sin(t * 0.42 * col.sp + i * 0.6 + col.x) * (5 + k * 26);
            const rad = col.w * (0.85 + k * 1.5);
            const sc = rad / 60;              // 渐变半径固定 60，靠缩放贴进矩形
            c.save();
            c.translate(col.x + sway, y);
            c.scale(sc, sc);
            c.globalAlpha = ruinMix * (1.00 - k * 0.55);
            c.fillStyle = this.gSmoke;
            c.fillRect(-60, -60, 120, 120);
            c.restore();
          }
        }
        c.restore();
      }

      /* ---------- 雨：两个阶段都在下 ---------- */
      if (!this.drops.length) {
        const r = rng(404);
        for (let i = 0; i < 128; i++) {
          const nearLamp = r() < 0.26;
          this.drops.push({
            x: r() * (W + 240), y: r() * H,
            len: 14 + r() * 32,
            v: 10 + r() * 9,
            a: nearLamp ? 0.15 + r() * 0.17 : 0.065 + r() * 0.105,
            w: r() > 0.93 ? 1.4 : 1
          });
        }
      }
      /* 128 条雨若一条一个 stroke：每帧 128 次 draw call + 128 次颜色串拼接。
         按「线宽 2 档 × 透明度 3 档」预先分好组，每帧每组只 beginPath / stroke 一次，
         128 次 draw call 压到最多 6 次，肉眼几乎看不出差别。 */
      if (!this.rainGroups) {
        const A = [0.07, 0.15, 0.26];
        const grp = [];
        for (let k = 0; k < 6; k++) grp.push({ w: k < 3 ? 1 : 1.4, a: A[k % 3], idx: [] });
        for (let i = 0; i < this.drops.length; i++) {
          const d = this.drops[i];
          const ai = d.a < 0.1 ? 0 : d.a < 0.2 ? 1 : 2;
          grp[(d.w > 1.2 ? 3 : 0) + ai].idx.push(i);
        }
        this.rainGroups = grp;
      }
      for (const g of this.rainGroups) {
        if (!g.idx.length) continue;
        c.strokeStyle = 'rgba(188,208,242,' + (g.a * (1 - ruinMix * 0.35)).toFixed(3) + ')';
        c.lineWidth = g.w;
        c.beginPath();
        for (let i = 0; i < g.idx.length; i++) {
          const d = this.drops[g.idx[i]];
          const y = (d.y + t * d.v * 62) % (H + 90) - 44;
          const x = d.x - y * 0.26;
          c.moveTo(x, y);
          c.lineTo(x - d.len * 0.26, y + d.len);
        }
        c.stroke();
      }

      /* ---------- 灰烬：只在废墟态 ---------- */
      if (ruinMix > 0.02) {
        if (!this.ash) {
          const r = rng(991);
          this.ash = [];
          for (let i = 0; i < 46; i++)
            this.ash.push({ x: r() * W, y: r() * G, s: 0.6 + r() * 1.5, v: 0.14 + r() * 0.4, p: r() * 6.3, a: 0.26 + r() * 0.44 });
        }
        // 颜色按亮度分 4 档预先生成（只建一次），透明度交给 globalAlpha ——
        // 原来每颗都拼一次 rgba 字符串，一帧 46 次分配，全落在废墟态。
        if (!this.ashCol) this.ashCol = [
          'rgba(255,90,120,1)', 'rgba(255,130,120,1)',
          'rgba(255,170,120,1)', 'rgba(255,210,120,1)',
        ];
        for (const a of this.ash) {
          const y = ((a.y - t * a.v * 22) % (G + 30) + G + 30) % (G + 30);
          const x = a.x + Math.sin(t * 0.6 + a.p) * 14;
          c.fillStyle = this.ashCol[(Math.round((Math.sin(t * 2 + a.p) + 1) * 1.5)) & 3];
          c.globalAlpha = a.a * ruinMix;
          c.fillRect(x, y, a.s, a.s);
        }
        c.globalAlpha = 1;
      }

      /* ---------- 湿地面细点 ---------- */
      for (let i = 0; i < 20; i++) {
        const sx = (i * 137.5 + 40) % W;
        const sy = G + 6 + ((i * 53) % 58);
        const tw = 0.5 + 0.5 * Math.sin(t * 4 + i * 2.3);
        c.fillStyle = 'rgba(170,196,255,' + (0.022 + tw * 0.04).toFixed(3) + ')';
        c.fillRect(sx, sy, 2.2, 0.9);
      }

      /* ---------- 雨点砸在水面的涟漪 ---------- */
      if (!this.rips) {
        const r = rng(808);
        this.rips = [];
        for (let i = 0; i < 8; i++) {
          this.rips.push({ x: 40 + r() * (W - 80), y: G + 10 + r() * (H - G - 18), ph: r() * 3.2, sp: 0.55 + r() * 0.5 });
        }
      }
      for (const p of this.rips) {
        const life = ((t * p.sp + p.ph) % 3.2) / 3.2;
        const rad = 3 + life * 17;
        const a = (1 - life) * 0.18;
        if (a <= 0.008) continue;
        c.strokeStyle = 'rgba(178,202,255,' + a.toFixed(3) + ')';
        c.lineWidth = 0.8;
        c.beginPath();
        c.ellipse(p.x, p.y, rad, rad * 0.34, 0, 0, 6.3);
        c.stroke();
      }

      /* ---------- 切换的爆闪 ---------- */
      if (weather.flash > 0.002) {
        c.fillStyle = 'rgba(255,196,146,' + (weather.flash * 0.85).toFixed(3) + ')';
        c.fillRect(0, 0, W, H);

      }
      return true;
    }
  };

  window.BGS.night = night;
  window.BG_ORDER.unshift('night');
})();
