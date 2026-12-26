// 新宿决战 · 魔虚罗降临 · 方案 C「逆吊 · 天降神将」
// 对外只暴露 drawMahoIntroC(ctx, f)；f = 0 .. drawMahoIntroC.dur
var drawMahoIntroC = (function () {
  'use strict';
  const W = 960, H = 540, GROUND = 470, DUR = MAHO_INTRO_FRAMES;
  const FONT = '"Microsoft YaHei","PingFang SC",sans-serif';

  /* ---------- 基础工具 ---------- */
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const seg = (f, a, b) => clamp((f - a) / (b - a), 0, 1);
  const lerp = (a, b, t) => a + (b - a) * t;
  const eOut = t => 1 - Math.pow(1 - t, 3);
  const eIn = t => t * t * t;
  const eInOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  /* ---------- 夜空 / 城市 / 地面（与方案 A 同一套底） ---------- */
  function drawSky(ctx) {
    const g = ctx.createLinearGradient(0, -340, 0, GROUND);
    g.addColorStop(0, '#070b16'); g.addColorStop(.5, '#121a30'); g.addColorStop(1, '#1d2742');
    ctx.fillStyle = g; ctx.fillRect(-420, -420, W + 840, GROUND + 420);
    // 月晕
    const mg = ctx.createRadialGradient(748, 116, 8, 748, 116, 150);
    mg.addColorStop(0, 'rgba(210,220,242,.28)');
    mg.addColorStop(.45, 'rgba(150,170,215,.09)');
    mg.addColorStop(1, 'rgba(150,170,215,0)');
    ctx.fillStyle = mg; ctx.fillRect(560, -60, 380, 360);
    ctx.fillStyle = '#dde3f3';
    ctx.beginPath(); ctx.arc(748, 116, 38, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(146,157,182,.28)';
    ctx.beginPath(); ctx.arc(736, 104, 8, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.arc(760, 126, 5, 0, 6.2832); ctx.fill();
    // 星
    for (let i = 0; i < 54; i++) {
      const x = rnd(i * 2.13) * W, y = rnd(i * 4.77) * 330;
      ctx.globalAlpha = .12 + .5 * rnd(i * 6.31);
      ctx.fillStyle = '#ccd6ee'; ctx.fillRect(x, y, 1.5, 1.5);
    }
    ctx.globalAlpha = 1;
  }
  function drawCity(ctx) {
    // 远层
    for (let i = 0; i < 16; i++) {
      const w = 48 + rnd(i * 1.7) * 44;
      const x = i * 68 - 20;
      const h = 52 + rnd(i * 3.3) * 96;
      ctx.fillStyle = '#090e1b';
      ctx.fillRect(x, GROUND - h, w, h);
      // 楼顶边光：压暗后仍能读出城市轮廓
      ctx.fillStyle = 'rgba(120,158,220,.16)';
      ctx.fillRect(x, GROUND - h, w, 1.2);
      ctx.fillStyle = 'rgba(120,150,200,.16)';
      for (let k = 0; k < 4; k++) {
        if (rnd(i * 9.1 + k) > .62) ctx.fillRect(x + 8 + (k % 2) * 20, GROUND - h + 10 + k * 16, 7, 5);
      }
    }
    // 近层
    for (let i = 0; i < 9; i++) {
      const w = 74 + rnd(i * 2.9 + 40) * 60;
      const x = i * 118 - 40;
      const h = 26 + rnd(i * 5.3 + 7) * 54;
      ctx.fillStyle = '#060a13';
      ctx.fillRect(x, GROUND - h, w, h);
      ctx.fillStyle = 'rgba(120,158,220,.12)';
      ctx.fillRect(x, GROUND - h, w, 1);
    }
  }
  function drawGround(ctx) {
    const g = ctx.createLinearGradient(0, GROUND - 10, 0, H);
    g.addColorStop(0, '#131a2b'); g.addColorStop(.35, '#0a0e1a'); g.addColorStop(1, '#05070e');
    ctx.fillStyle = g; ctx.fillRect(-420, GROUND - 10, W + 840, H - GROUND + 430);
    // 地平线冷光
    const hg = ctx.createLinearGradient(0, GROUND - 26, 0, GROUND + 6);
    hg.addColorStop(0, 'rgba(95,134,201,0)');
    hg.addColorStop(.7, 'rgba(95,134,201,.30)');
    hg.addColorStop(1, 'rgba(95,134,201,0)');
    ctx.fillStyle = hg; ctx.fillRect(-420, GROUND - 26, W + 840, 32);
    // 地面透视纹
    ctx.strokeStyle = 'rgba(120,150,200,.05)'; ctx.lineWidth = 1;
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.moveTo(-200 + i * 180, H);
      ctx.lineTo(W / 2 + (i - 4) * 30, GROUND);
      ctx.stroke();
    }
  }
  /* ---------- 静止的宿傩 ---------- */
  function drawSukuna(ctx, x, dim) {
    const y = GROUND;
    ctx.save();
    ctx.globalAlpha = dim;
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.beginPath(); ctx.ellipse(x, y + 2, 42, 7, 0, 0, 6.2832); ctx.fill();
    // 长袍
    ctx.fillStyle = '#0b0a11';
    ctx.beginPath();
    ctx.moveTo(x - 27, y);
    ctx.lineTo(x - 21, y - 96);
    ctx.quadraticCurveTo(x, y - 112, x + 21, y - 96);
    ctx.lineTo(x + 27, y);
    ctx.closePath(); ctx.fill();
    // 四条手臂
    ctx.strokeStyle = '#0b0a11'; ctx.lineCap = 'round';
    ctx.lineWidth = 9;
    const poses = [
      [x - 21, y - 88, x - 52, y - 58], [x + 21, y - 88, x + 50, y - 56],
      [x - 20, y - 70, x - 44, y - 40], [x + 20, y - 70, x + 43, y - 38],
    ];
    for (const p of poses) { ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[2], p[3]); ctx.stroke(); }
    // 头
    ctx.fillStyle = '#0d0c13';
    ctx.beginPath(); ctx.ellipse(x, y - 104, 12, 13, 0, 0, 6.2832); ctx.fill();
    // 尖发
    ctx.fillStyle = '#0b0a11';
    for (let i = 0; i < 7; i++) {
      const a = -2.5 + i * .32;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 11, y - 105 + Math.sin(a) * 12);
      ctx.lineTo(x + Math.cos(a) * 20, y - 105 + Math.sin(a) * 22);
      ctx.lineTo(x + Math.cos(a + .22) * 11, y - 105 + Math.sin(a + .22) * 12);
      ctx.closePath(); ctx.fill();
    }
    // 脸上的纹（暗红）
    ctx.strokeStyle = 'rgba(120,36,48,.55)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x - 9, y - 108); ctx.lineTo(x - 4, y - 100); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 9, y - 108); ctx.lineTo(x + 4, y - 100); ctx.stroke();
    // 月光轮廓
    ctx.strokeStyle = 'rgba(150,170,210,.30)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + 21, y - 96);
    ctx.quadraticCurveTo(x + 6, y - 113, x - 6, y - 108);
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- 静止的敌方魔虚罗（游戏里的真建模 drawMahoRig） ---------- */
  function drawEnemyMaho(ctx, x, dim, wheel) {
    ctx.save();
    ctx.globalAlpha = dim * .92;
    ctx.translate(x, GROUND);
    ctx.scale(-1.18, 1.18);                 // 面向左，与游戏里一致的比例
    drawMahoRig(ctx, {
      armA: -0.02, armB: 0.12,
      wheel: wheel == null ? 0.24 : wheel,
      noShadow: false,
    });
    ctx.restore();
  }

  /* ---------- 伏黑惠 ---------- */
  function drawMegumi(ctx, x, alpha, chantT, sink) {
    if (alpha <= 0.001) return;
    const y = GROUND + 62 * sink;           // 沉入影子：整体没入地面以下
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.beginPath(); ctx.ellipse(x, GROUND - 1, 26, 5, 0, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.rect(0, 0, W, GROUND); ctx.clip();   // 沉下去的身子被地面吞掉
    // 制服
    ctx.fillStyle = '#151a2a';
    ctx.beginPath();
    ctx.moveTo(x - 15, y);
    ctx.lineTo(x - 13, y - 74);
    ctx.quadraticCurveTo(x, y - 84, x + 13, y - 74);
    ctx.lineTo(x + 15, y);
    ctx.closePath(); ctx.fill();
    // 双手结印（吟唱时抬起）
    const lift = eOut(chantT) * 10;
    ctx.strokeStyle = '#0f1119'; ctx.lineCap = 'round'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x - 12, y - 70); ctx.lineTo(x - 4, y - 46 - lift); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 12, y - 70); ctx.lineTo(x + 4, y - 46 - lift); ctx.stroke();
    // 头（吟唱时低垂）
    const headY = y - 82 + eOut(chantT) * 3;
    ctx.fillStyle = '#111320';
    ctx.beginPath(); ctx.ellipse(x + 1, headY, 10, 11, 0, 0, 6.2832); ctx.fill();
    // 刺发
    ctx.fillStyle = '#0d0f18';
    for (let i = 0; i < 9; i++) {
      const a = -2.75 + i * .3;
      ctx.beginPath();
      ctx.moveTo(x + 1 + Math.cos(a) * 9, headY + Math.sin(a) * 10);
      ctx.lineTo(x + 1 + Math.cos(a) * 19, headY + Math.sin(a) * 20);
      ctx.lineTo(x + 1 + Math.cos(a + .2) * 9, headY + Math.sin(a + .2) * 10);
      ctx.closePath(); ctx.fill();
    }
    // 月光轮廓：让他从楼群里分出来
    ctx.strokeStyle = 'rgba(150,175,220,.30)'; ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x - 15, y - 2);
    ctx.lineTo(x - 13, y - 74);
    ctx.quadraticCurveTo(x, y - 85, x + 13, y - 74);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 1, headY, 10.5, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    // 影之力：脚下蔓延的暗纹
    if (chantT > 0) {
      ctx.globalAlpha = alpha * (0.16 + 0.3 * chantT);
      ctx.strokeStyle = '#0a0d18'; ctx.lineWidth = 2;
      for (let r = 0; r < 3; r++) {
        const t = (r + chantT * 3) % 3 / 3;
        ctx.beginPath();
        ctx.ellipse(x, GROUND - 2, 20 + t * 86, 4 + t * 16, 0, 0, 6.2832);
        ctx.stroke();
      }
      ctx.globalAlpha = alpha;
    }
    ctx.restore();
  }

  /* ---------- 影子（薄的一层 / 合拢成细线） ---------- */
  function drawShadowPool(ctx, x, rx, a, slit) {
    if (a <= 0.001 || rx <= 0.5) return;
    ctx.save();
    ctx.globalAlpha = a;
    // 合拢：横向收成一条细线
    const ry = lerp(rx * 0.17, 2.2, slit);
    const g = ctx.createRadialGradient(x, GROUND - 2, 2, x, GROUND - 2, rx);
    g.addColorStop(0, 'rgba(2,3,8,.98)');
    g.addColorStop(.62, 'rgba(4,6,14,.9)');
    g.addColorStop(1, 'rgba(6,9,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, GROUND - 2, rx, ry, 0, 0, 6.2832); ctx.fill();
    // 细线本体：合拢后地面上只剩一道发光裂口
    if (slit > 0.01) {
      const sg = ctx.createLinearGradient(x - rx, 0, x + rx, 0);
      sg.addColorStop(0, 'rgba(150,175,225,0)');
      sg.addColorStop(.5, 'rgba(178,200,244,' + (0.55 * slit).toFixed(3) + ')');
      sg.addColorStop(1, 'rgba(150,175,225,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(x - rx, GROUND - 2.6, rx * 2, 1.4);
    }
    ctx.restore();
  }

  /* ---------- 锁链 ---------- */
  // 从身体某点钉向场外的锁链：分段画链环，可逐节断裂
  function chainPoints(ax, ay, bx, by, sag, n) {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      pts.push({
        x: lerp(ax, bx, t),
        y: lerp(ay, by, t) + Math.sin(Math.PI * t) * sag,
      });
    }
    return pts;
  }
  // 长方形金属链环：长边沿链身，隔一节转 90°，两两相扣
  function roundRectPath(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }
  // 金属渐变：横向明暗拉开，做出金属反光
  function metalGrad(c, r) {
    const g = c.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, 'rgba(244,248,255,.98)');
    g.addColorStop(.32, 'rgba(202,208,224,.96)');
    g.addColorStop(.55, 'rgba(120,126,144,.96)');
    g.addColorStop(.80, 'rgba(180,186,204,.96)');
    g.addColorStop(1, 'rgba(96,102,120,.96)');
    return g;
  }
  // 线性链结：一段直杆（−）
  function metalBar(c, len) {
    c.strokeStyle = metalGrad(c, 1.7);
    c.lineWidth = 1.7;
    c.beginPath(); c.moveTo(-len / 2, 0); c.lineTo(len / 2, 0); c.stroke();
  }
  // 长方形链结：空心方框（□）
  function metalRing(c, len, wid) {
    c.strokeStyle = metalGrad(c, wid / 2 + 1);
    c.lineWidth = 1.7;
    roundRectPath(c, -len / 2, -wid / 2, len, wid, 0.6);
    c.stroke();
    // 内侧暗边：让链结"厚"起来
    c.strokeStyle = 'rgba(34,36,48,.45)';
    c.lineWidth = .5;
    roundRectPath(c, -len / 2 + .85, -wid / 2 + .85, len - 1.7, wid - 1.7, 0.45);
    c.stroke();
  }
  // grow：从起点长出的比例；breakK：从最远端（终点）向起点逐节断掉的比例
  function drawChain(ctx, pts, grow, breakK, tremble, tension, f, idx) {
    const n = Math.floor((pts.length - 1) * grow);
    if (n <= 0 || breakK >= 0.999) return;
    ctx.save();
    ctx.lineCap = 'round';
    // 链身暗芯：细一线就好 —— 太粗会把环孔堵死，看起来又变成带子
    ctx.strokeStyle = 'rgba(8,10,18,.42)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= n; i++) {
      const t = i / (pts.length - 1);
      if (t > 1 - breakK) { started = false; continue; }
      const p = pts[i];
      const px = p.x + Math.sin(f * .4 + i) * tension * 1.2, py = p.y;
      if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py);
    }
    ctx.stroke();
    // 链结：长方形链结（□）与线性链结（−）交替，沿链身首尾相接：
    //   −□−□−□−□−
    // 相邻两节之间只留一道细缝，整条看上去就是一节一节扣起来的铁链。
    const PITCH = 6.8;
    const jit = (i2) => (rnd(i2 * 3.1 + idx * 7.7) - .5) * tremble;
    let li = 0;
    for (let i = 0; i < n; i++) {
      const t = i / (pts.length - 1);
      if (t > 1 - breakK) continue;             // 最远端已崩断的节
      const p = pts[i], q = pts[i + 1];
      const dx = q.x - p.x, dy = q.y - p.y;
      const ang = Math.atan2(dy, dx);
      const seg = Math.hypot(dx, dy) || PITCH;
      const cnt = Math.max(1, Math.round(seg / PITCH));
      for (let s = 0; s < cnt; s++) {
        const tt = (s + 0.5) / cnt;
        const bx = p.x + dx * tt + jit(li) + Math.sin(f * .4 + i) * tension * 1.2;
        const by = p.y + dy * tt + jit(li + 97);
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(ang);
        if (li % 2) metalBar(ctx, 5.4);          // 线性链结
        else metalRing(ctx, 7.0, 4.9);           // 长方形链结
        ctx.restore();
        li++;
      }
    }
    ctx.restore();
  }
  /* ---------- 绷带木乃伊（游戏里的魔虚罗建模 + 绷带） ---------- */
  // 做法：drawMahoRig 画进离屏画布 → source-atop 只在实体像素上叠绷带条纹
  //      → 整层贴回主画布。茧的身形就是魔虚罗本人，外层 rotate(PI) 让它头朝下。
  let _mcv = null;
  function mummyCanvas() {
    if (typeof document === 'undefined' || !document.createElement) return null;
    if (!_mcv) { _mcv = document.createElement('canvas'); _mcv.width = W; _mcv.height = H; }
    return _mcv;
  }
  // 在模型本地坐标里缠绷带：脚底 = 0，头顶 ≈ -80
  function wrapBands(c2) {
    const TOP = -80, Hh = 82, hw = 27;
    c2.save();
    c2.globalCompositeOperation = 'source-atop';
    // 横向绷带环
    for (let i = 0; i < 34; i++) {
      const y = TOP + (i / 34) * Hh;
      c2.save();
      c2.translate(0, y);
      c2.rotate((i % 3 === 0 ? 1 : i % 3 === 1 ? -1 : .4) * 0.05);
      c2.fillStyle = i % 2 ? 'rgba(228,220,200,.92)' : 'rgba(186,178,158,.95)';
      c2.fillRect(-hw, -1.9, hw * 2, 3.6);
      c2.restore();
    }
    // 几道斜缠
    for (let i = 0; i < 7; i++) {
      const y = TOP + 5 + i * 11;
      c2.save();
      c2.translate(0, y);
      c2.rotate(.28 + rnd(i * 2.7) * .12);
      c2.fillStyle = 'rgba(208,200,180,.85)';
      c2.fillRect(-hw - 8, -1.4, (hw + 8) * 2, 2.8);
      c2.restore();
    }
    // 缝隙阴影
    c2.strokeStyle = 'rgba(44,39,32,.50)'; c2.lineWidth = .8;
    for (let i = 0; i < 34; i++) {
      const y = TOP + ((i + .5) / 34) * Hh;
      c2.beginPath();
      c2.moveTo(-hw, y);
      c2.quadraticCurveTo(0, y + (i % 2 ? 1.6 : -1.6), hw, y);
      c2.stroke();
    }
    // 绷带下渗出的咒纹
    c2.strokeStyle = 'rgba(14,12,20,.42)'; c2.lineWidth = 1.1;
    for (let i = 0; i < 9; i++) {
      const y = TOP + ((i + .5) / 9) * Hh;
      c2.beginPath();
      c2.moveTo(-hw * .70, y);
      c2.quadraticCurveTo(hw * .20, y + (i % 2 ? 8 : -8), hw * .70, y + 3);
      c2.stroke();
    }
    c2.restore();
  }
  // cx, cy = 茧的中心；s = 缩放；crack 0..1 崩裂；alpha 显隐
  // 注意：不额外旋转 —— 让茧跟随世界朝向（镜头倒转时它就是「逆吊」，落地时自然头朝上站稳）
  function drawMummy(ctx, cx, cy, s, crack, alpha) {
    if (alpha <= 0.001) return;
    const feetY = cy + 39 * s;              // 模型原点（脚）在下方 → 茧心对齐 cy
    const cv = mummyCanvas();
    if (!cv) {                              // 离屏不可用时（脚本自检）直接画模型
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.translate(cx, feetY); ctx.scale(s, s);
      drawMahoRig(ctx, { noShadow: true, noWheel: true, armA: -0.06, armB: 0.14, wheel: 0 });
      ctx.restore();
      return;
    }
    const c2 = cv.getContext('2d');
    c2.setTransform(1, 0, 0, 1, 0, 0);
    c2.clearRect(0, 0, W, H);
    c2.save();
    c2.translate(cx, feetY);
    c2.scale(s, s);
    drawMahoRig(c2, {
      noShadow: true, noWheel: true, armA: -0.06, armB: 0.14, wheel: 0,
      headTilt: -0.05, lean: 0.03,
    });
    wrapBands(c2);
    if (crack > 0) {                        // 崩裂：只在身体上裂出白光
      c2.save();
      c2.globalCompositeOperation = 'source-atop';
      c2.strokeStyle = 'rgba(255,255,255,' + (0.30 + .6 * crack).toFixed(3) + ')';
      c2.lineWidth = .6 + 1.4 * crack;
      for (let i = 0; i < 9; i++) {
        const cy0 = -78 + i * 8.4;
        c2.beginPath();
        c2.moveTo((rnd(i * 3.7) - .5) * 20, cy0);
        for (let k = 1; k <= 4; k++) {
          c2.lineTo(
            (rnd(i * 5.1 + k) - .5) * 80 * crack,
            cy0 + (rnd(i * 2.3 + k) - .5) * 26
          );
        }
        c2.stroke();
      }
      c2.restore();
    }
    c2.restore();
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(cv, 0, 0);
    ctx.restore();
  }
  // 被重力扯出的绷带细丝（世界坐标里朝 -y 方向垂落 → 颠倒画面里就是向下垂）
  function drawThreads(ctx, cx, cy, s, t, alpha) {
    if (t <= 0.001 || alpha <= 0.001) return;
    ctx.save();
    ctx.globalAlpha = alpha * .55;
    ctx.strokeStyle = 'rgba(226,220,200,.85)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 15; i++) {
      const ax = cx + (rnd(i * 3.9) - .5) * 54 * s;
      const ay = cy + (rnd(i * 7.1) - .5) * 78 * s;
      const len = (24 + rnd(i * 2.3) * 58) * eOut(t);
      const sw = (rnd(i * 5.5) - .5) * 34;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo(ax + sw * .5, ay - len * .6, ax + sw, ay - len);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- 真身 · 魔虚罗（游戏里的真建模） ---------- */
  function drawTrueMaho(ctx, x, base, scale, t, alpha) {
    if (t <= 0 || alpha <= 0.001) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();                 // 从坑里自下而上站起
    ctx.rect(0, base - 140 * scale * t, W, 140 * scale * t + 10);
    ctx.clip();
    ctx.save();
    ctx.translate(x, base);
    ctx.scale(scale, scale);
    drawMahoRig(ctx, {
      headTilt: -0.06 * (1 - t),
      armA: -0.05, armB: 0.13,
      wheel: 0,
      bob: 0.6 * (1 - t),
      lean: 0.03 * (1 - t),
      noShadow: false,
    });
    ctx.restore();
    ctx.restore();
  }

  /* ---------- 文字 ---------- */
  function spacedWidth(ctx, text, sp) {
    let w = 0;
    for (const ch of text) w += ctx.measureText(ch).width + sp;
    return w - sp;
  }
  function drawSpaced(ctx, text, cx, y, sp, fill, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    const w = spacedWidth(ctx, text, sp);
    let x = cx - w / 2;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const ch of text) {
      ctx.fillText(ch, x, y);
      x += ctx.measureText(ch).width + sp;
    }
    ctx.restore();
  }
  // 竖排字幕：自上而下一字一字写，每字从下往上用遮罩展开
  const TITLE = '八握剑·异戒神将·魔虚罗';
  function drawVerticalTitle(ctx, cx, yBottom, sp, f, a) {
    if (a <= 0.001) return;
    const n = TITLE.length;
    const fh = 30;
    const yTop = yBottom - (n - 1) * sp;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 27px ' + FONT;
    // 左侧竖线
    const lineT = seg(f, 256, 340);
    ctx.globalAlpha = a * .5 * lineT;
    const lg = ctx.createLinearGradient(0, yTop - 20, 0, yBottom + 10);
    lg.addColorStop(0, 'rgba(232,224,255,.55)');
    lg.addColorStop(1, 'rgba(232,224,255,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(cx - 26, yTop - 10, 1.2, n * sp + 30);
    for (let i = 0; i < n; i++) {
      const ch = TITLE[i];
      const ap = seg(f, 262 + i * 6, 262 + i * 6 + 18);
      if (ap <= 0.001) continue;
      const y = yTop + i * sp;
      ctx.save();
      ctx.globalAlpha = a * ap;
      ctx.beginPath();                 // 遮罩：从下往上展开
      ctx.rect(cx - fh, y - fh * .5 + fh * (1 - ap), fh * 2, fh * ap + 2);
      ctx.clip();
      ctx.shadowColor = 'rgba(198,190,222,.75)';
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#efeaff';
      const dy = (1 - eOut(ap)) * 8;
      if (ch === '·') {
        ctx.font = 'bold 20px ' + FONT;
        ctx.globalAlpha = a * ap * .8;
        ctx.fillText('·', cx, y + 4 + dy);
        ctx.font = 'bold 27px ' + FONT;
      } else {
        ctx.fillText(ch, cx, y + dy);
      }
      ctx.restore();
    }
    ctx.restore();
  }
/*__PART4__*/
  /* ---------- 主绘制 ---------- */
  return function draw(ctx, f, o) {
    o = o || {};
    f = ((f % DUR) + DUR) % DUR;

    // —— 时间轴 ——
    const darkIn = eInOut(seg(f, 0, 34));
    const chant = eOut(seg(f, 34, 96));
    const sink = eInOut(seg(f, 110, 164));
    const slit = eInOut(seg(f, 148, 196)) * (1 - eInOut(seg(f, 444, 478)));
    const rotT = eInOut(seg(f, 172, 252));
    const backT = eIn(seg(f, 398, 444));           // 落地瞬间转回 0°
    const angle = Math.PI * (rotT - backT);
    const descendT = eOut(seg(f, 236, 316));
    const driftT = seg(f, 316, 372);
    const fallT = 0.14 * seg(f, 398, 444) + 0.86 * eIn(seg(f, 398, 444));   // 锁链崩碎之后才开始自由坠落
    const cocoonA = seg(f, 232, 262) * (1 - seg(f, 444, 452));
    const chainsGrow = eOut(seg(f, 236, 268));     // 茧一进画面就已经被铁链缠上
    const hush = seg(f, 336, 398);
    const brk = seg(f, 362, 400);
    const reveal = eOut(seg(f, 452, 528));
    const restore = eInOut(seg(f, 456, 536));
    const dark = darkIn * 0.78 * (1 - restore);   // 黑幕：只是把实机战场压暗，不另画背景

    // —— 镜头：推镜 + 旋转 180° ——
    const zoom = 1 + 0.055 * eInOut(seg(f, 0, 60)) * (1 - eInOut(seg(f, 412, 472)));
    let shake = 0;
    if (f < 34) shake = 3;
    if (f >= 362 && f < 400) shake = 2 + 3 * hush;
    if (f >= 444 && f < 470) shake = 15 * (1 - seg(f, 444, 470));
    if (f >= 510 && f < 540) shake = 3;
    const sx = (rnd(f * 1.7) - .5) * shake;
    const sy = (rnd(f * 2.3 + 9) - .5) * shake;

    ctx.save();
    ctx.translate(W / 2 + sx, H / 2 + sy);
    // 旋转中推近，避免 90° 时四角露底
    const spinZoom = 1 + 0.80 * Math.abs(Math.sin(angle));
    ctx.scale(zoom * spinZoom, zoom * spinZoom);
    ctx.rotate(angle);
    ctx.translate(-W / 2, -H / 2);

    // —— 底图：直接铺本帧实机战场（真实背景 + 真实宿傩 / 惠 / 魔虚罗） ——
    if (o.world) ctx.drawImage(o.world, 0, 0, W, H);

    // —— 黑幕：压暗实机战场（画在锁链 / 茧 / 真身之下，主角保持明亮） ——
    if (dark > 0.002) {
      ctx.fillStyle = 'rgba(2,3,8,' + dark.toFixed(3) + ')';
      ctx.fillRect(-W, -H, W * 3, H * 3);
    }

    // —— 惠的位置（= 茧与真身的位置） ——
    const MX = o.mx != null ? o.mx : 380;
    // 影池跟着惠的实际站位：他在哪没入影子，影池就出现在哪；茧 / 真身仍固定在 MX
    const PX = o.poolX != null ? o.poolX : MX;
    const MSCALE = 2.05 * (0.94 + 0.06 * descendT);

    // 影子：合拢成细线（惠沉下去之后就在他自己脚下收掉）
    const poolA = seg(f, 96, 120) * (1 - seg(f, o.poolX != null ? 164 : 430, o.poolX != null ? 208 : 486));
    drawShadowPool(ctx, PX, 34 + 56 * eOut(seg(f, 100, 152)) + 26 * eOut(seg(f, 448, 504)), poolA, slit);

    // —— 茧：从天顶垂落、缓缓下坠，最后砸地 ——
    let cy = lerp(662, 258, descendT);
    cy -= 24 * driftT;
    cy += 156 * fallT;              // 砸地：世界坐标里脚底正好落在 GROUND

    if (cocoonA > 0.001) {
      // 锁链：从茧身拉出画面顶端（世界 -y 越界 → 颠倒画面里即画面顶端之外）
      // 只钉在躯干/腿上，脑袋不穿链（头在 cy-88..cy-35 那一段，所以起点最上只到 cy-28）
      // 左右交替出链，两条腿都挂得住，不会有一条腿空着
      const CHAIN = 12;
      for (let i = 0; i < CHAIN; i++) {
        const sgn = (i % 2) ? 1 : -1;
        const row = (i / 2) | 0;
        const ax = MX + sgn * (8 + rnd(i * 5.3) * 24) * MSCALE;
        const ay = cy - 28 + row * 20 + (rnd(i * 9.7) - .5) * 9;
        // 去程必须和落点同侧，否则链子会横穿身体（穿模）
        const bx = MX + sgn * (160 + rnd(i * 7.7) * 420);
        const by = 566 + rnd(i * 3.3) * 180;
        const pts = chainPoints(ax, ay, bx, by, 16, 20);
        const g = clamp((chainsGrow - (i % 7) * 0.03) * 1.3, 0, 1);
        const cut = clamp((brk - (i / CHAIN) * 0.55) * 2.2, 0, 1);
        drawChain(ctx, pts, g, cut, 1.2 + hush * 2.4, 1 + 3 * hush, f, i);
        // 崩断处飞散的链环
        if (cut > 0 && cut < 1 && i % 3 === 0) {
          const p = pts[Math.max(0, Math.min(pts.length - 1, Math.round((1 - cut) * 20)))];
          for (let k = 0; k < 3; k++) {
            const kk = seg(f, 388 + i * .6, 448 + i * .6);
            ctx.save();
            ctx.globalAlpha = (1 - kk) * .9;
            ctx.translate(p.x + (rnd(k * 7.1 + i) - .5) * 300 * kk,
              p.y + (rnd(k * 3.3 + i) - .5) * 200 * kk + 180 * kk * kk);
            ctx.rotate(kk * 9 + rnd(k * 2.7 + i) * 6);
            metalRing(ctx, 6.6, 4.8);
            ctx.restore();
            ctx.globalAlpha = 1;
          }
        }
      }
      // 绷带被重力扯出的细丝
      drawThreads(ctx, MX, cy, MSCALE, seg(f, 300, 398), cocoonA);
      // 茧本体（crack：锁链崩碎时绷带开始裂白）
      drawMummy(ctx, MX, cy, MSCALE, seg(f, 400, 440), cocoonA);
    }

    // —— 崩碎：绷带炸开 ——
    const burst = seg(f, 444, 498);
    if (burst > 0.001 && burst < 0.999) {
      for (let i = 0; i < 26; i++) {
        const a0 = rnd(i * 3.1) * 6.2832;
        const sp = 170 + rnd(i * 5.7) * 420;
        const x0 = MX + (rnd(i * 7.3) - .5) * 56;
        const y0 = Math.min(GROUND - 6, cy + 68) - rnd(i * 2.9) * 130;
        const x = x0 + Math.cos(a0) * sp * burst * .16;
        const y = y0 + Math.sin(a0) * sp * burst * .16 + 320 * burst * burst;
        ctx.globalAlpha = (1 - burst) * .92;
        ctx.fillStyle = 'rgba(206,198,178,.94)';
        ctx.save();
        ctx.translate(x, y); ctx.rotate(a0 + burst * 7);
        ctx.fillRect(-10, -2, 20 + rnd(i) * 14, 3.6);
        ctx.restore();
        ctx.globalAlpha = 1;
      }
    }

    // —— 落地：坑 / 冲击环 / 碎石 ——
    const hit = seg(f, 444, 500);
    if (f >= 444) {
      // 坑
      const pg = ctx.createRadialGradient(MX, GROUND, 6, MX, GROUND, 110);
      pg.addColorStop(0, 'rgba(0,0,0,.92)');
      pg.addColorStop(.55, 'rgba(6,7,14,.80)');
      pg.addColorStop(1, 'rgba(8,10,18,0)');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.ellipse(MX, GROUND + 4, 104, 20, 0, 0, 6.2832); ctx.fill();
      // 坑缘冷光 + 裂纹
      ctx.strokeStyle = 'rgba(150,175,225,' + (.30 * (1 - hit * .5)).toFixed(3) + ')';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(MX, GROUND + 3, 92, 16, 0, 0, 6.2832); ctx.stroke();
      ctx.lineWidth = 1;
      for (let i = 0; i < 9; i++) {
        const a0 = Math.PI + (i / 8) * Math.PI + (rnd(i * 3.3) - .5) * .2;
        const r = 96 + rnd(i * 5.1) * 70;
        ctx.beginPath();
        ctx.moveTo(MX + Math.cos(a0) * 88, GROUND + 4 + Math.sin(a0) * 15);
        ctx.lineTo(MX + Math.cos(a0) * r, GROUND + 4 + Math.sin(a0) * r * .17);
        ctx.stroke();
      }
    }
    if (hit > 0.001 && hit < 0.999) {
      // 冲击波环
      ctx.strokeStyle = 'rgba(238,234,255,' + (.62 * (1 - hit)).toFixed(3) + ')';
      ctx.lineWidth = 4 * (1 - hit) + 1;
      ctx.beginPath();
      ctx.ellipse(MX, GROUND, 40 + 300 * eOut(hit), 8 + 52 * eOut(hit), 0, 0, 6.2832);
      ctx.stroke();
      // 碎石
      for (let i = 0; i < 22; i++) {
        const vx = (rnd(i * 2.3) - .5) * 640;
        const vy = -(110 + rnd(i * 4.1) * 420);
        const x = MX + (rnd(i * 6.1) - .5) * 62 + vx * hit;
        const y = GROUND - 6 + vy * hit + 560 * hit * hit;
        if (y > GROUND + 8) continue;
        const sz = 2.5 + rnd(i * 8.7) * 7;
        ctx.globalAlpha = (1 - hit) * .95;
        ctx.fillStyle = i % 3 ? '#151a26' : '#232a3a';
        ctx.save();
        ctx.translate(x, y); ctx.rotate(hit * (rnd(i) - .5) * 12);
        ctx.fillRect(-sz / 2, -sz / 2, sz, sz * .8);
        ctx.restore();
        ctx.globalAlpha = 1;
      }
      // 扬尘
      for (let i = 0; i < 6; i++) {
        const t = clamp(hit * 1.4 - i * .07, 0, 1);
        ctx.globalAlpha = (1 - t) * .16;
        ctx.fillStyle = '#8d93a8';
        ctx.beginPath();
        ctx.ellipse(MX + (rnd(i * 4.3) - .5) * 260 * t, GROUND - 10 - rnd(i * 2.7) * 40 * t,
          40 + 90 * t, 14 + 26 * t, 0, 0, 6.2832);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    // —— 真身：从坑里站起 ——
    if (reveal > 0.001) {
      drawTrueMaho(ctx, MX, GROUND, 2.0, reveal, Math.min(1, reveal * 1.5));
      // 降临光环
      const ringT = seg(f, 462, 524);
      ctx.strokeStyle = 'rgba(232,226,248,' + (.5 * (1 - ringT)).toFixed(3) + ')';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(MX, GROUND, 40 + 210 * eOut(ringT), 8 + 34 * eOut(ringT), 0, 0, 6.2832);
      ctx.stroke();
    }

    ctx.restore();   // 镜头结束

    // —— 屏幕层：闪 / 暗角（黑幕已移到世界层，主角不被压暗） ——
    // 颠倒期的冷调
    const cold = Math.min(1, rotT - backT) * (1 - restore);
    if (cold > 0.01) {
      ctx.fillStyle = 'rgba(28,40,86,' + (.10 * cold).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    let flash = 0;
    if (f >= 444 && f < 454) flash = .45 * (1 - seg(f, 444, 454));
    if (f >= 232 && f < 252) flash = Math.max(flash, .18 * (1 - seg(f, 232, 252)));
    if (flash > 0.003) {
      ctx.fillStyle = 'rgba(255,255,255,' + flash.toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * .32, W / 2, H / 2, H * .92);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,' + (0.26 + dark * .30).toFixed(3) + ')');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    // —— 咒词：画在旋转之外，颠倒画面里保持正立（神的视角） ——
    const chantA = seg(f, 30, 60) * (1 - seg(f, 168, 210));
    if (chantA > 0.001 && !settings.hideSubtitles) {
      ctx.save();
      ctx.font = 'bold 25px ' + FONT;
      ctx.shadowColor = 'rgba(95,134,201,.85)';
      ctx.shadowBlur = 22;
      const txt = '布瑠部　由良由良';
      const n = txt.length;
      let x0 = W / 2 - spacedWidth(ctx, txt, 14) / 2;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      for (let i = 0; i < n; i++) {
        const ch = txt[i];
        const wv = ctx.measureText(ch).width;
        const ap = seg(f, 30 + i * 5.5, 62 + i * 5.5);
        const dy = (1 - eOut(ap)) * 10;
        ctx.globalAlpha = chantA * ap;
        ctx.fillStyle = '#bcd2f2';
        ctx.fillText(ch, x0, 202 + dy - Math.sin((f + i * 9) * .06) * 2);
        x0 += wv + 14;
      }
      ctx.restore();
    }

    // —— 竖排字幕：画面中央偏左，自下而上一字一字写出 ——
    if(!settings.hideSubtitles)drawVerticalTitle(ctx, 268, 462, 34, f, seg(f, 256, 276) * (1 - seg(f, 516, 546)));

    // 恢复时的微光
    if (restore > 0.01 && restore < 0.99) {
      ctx.fillStyle = 'rgba(232,226,248,' + (.10 * Math.sin(restore * Math.PI)).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }
  };
})();
drawMahoIntroC.dur = MAHO_INTRO_FRAMES;
