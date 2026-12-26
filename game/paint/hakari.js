// ================= 坐杀博徒 · 赌场大厅 =================
// 领域展开后，新宿的战场被整个改写成一座精致的赌场：
// 金色藻井穹顶与水晶吊灯、护墙板前成排的老虎机与绿呢赌桌、筹码与扑克，
// 大厅尽头是那台被绿色彩灯环绕的巨型老虎机 —— 摇号期间彩灯随震屏一起闪烁。
// 建成过程分三层落下：墙面层自上而下 → 地板层自下而上 → 招牌与老虎机最后砸落。
function drawHakariCasino(d) {
  const ph = casinoPhases();
  // 彩灯亮度：跟随震屏（落成冲击 / 摇号震动 / 开奖）一起闪烁
  const lvl = clamp(Math.max(shake / 6.5, ((slot && slot.quake) || 0) / 6), 0, 1);
  const t = d ? (d.t || 0) : 0;
  const cx = W / 2;
  const wallDy = ph.wallDy, floorDy = ph.floorDy;     // 落成演出的三层偏移（就位后全为 0）
  let g;

  // ================= 墙面层 =================
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, 392 + floorDy); ctx.clip();   // 被升起的地板裁开
  ctx.translate(0, wallDy);

  // ---------- ① 大厅底色：深绿穹顶 + 中央聚光 ----------
  g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#03100b');
  g.addColorStop(0.30, '#0a2b20');
  g.addColorStop(0.70, '#0b1d18');
  g.addColorStop(1, '#040b09');
  ctx.fillStyle = g; ctx.fillRect(-1, -1, W + 2, H + 2);
  // 老虎机背后的聚光灯晕（随彩灯一起呼吸）
  g = ctx.createRadialGradient(cx, 250, 16, cx, 250, 340);
  g.addColorStop(0, 'rgba(90,255,154,' + (0.20 + lvl * 0.20).toFixed(3) + ')');
  g.addColorStop(0.45, 'rgba(40,180,110,' + (0.09 + lvl * 0.08).toFixed(3) + ')');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(cx - 350, 0, 700, H);

  // ---------- ② 金色藻井穹顶 ----------
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const y = 3 + i * 15, inset = i * 30;
    ctx.fillStyle = 'rgba(255,214,122,.055)';
    ctx.fillRect(-30 + inset, y, W + 60 - inset * 2, 13);
    ctx.strokeStyle = 'rgba(255,214,122,' + (0.34 - i * 0.05).toFixed(2) + ')';
    ctx.lineWidth = 1;
    ctx.strokeRect(-30 + inset, y, W + 60 - inset * 2, 13);
  }
  ctx.restore();
  // 穹顶与墙面交界的金色檐口
  ctx.fillStyle = 'rgba(255,214,122,.16)'; ctx.fillRect(0, 76, W, 10);
  ctx.fillStyle = 'rgba(255,214,122,.5)';  ctx.fillRect(0, 84, W, 2);
  ctx.fillStyle = 'rgba(255,214,122,.22)'; ctx.fillRect(0, 95, W, 1);

  // ---------- ③ 后墙：金线护墙板 + 金色壁柱 ----------
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const px = 40 + i * 200;
    ctx.strokeStyle = 'rgba(255,214,122,.20)'; ctx.lineWidth = 2;
    ctx.strokeRect(px, 104, 160, 152);
    ctx.strokeStyle = 'rgba(255,214,122,.09)'; ctx.lineWidth = 1;
    ctx.strokeRect(px + 9, 113, 142, 134);
    // 护墙板中央的绿色霓虹菱形徽记（随彩灯明灭）
    const ex = px + 80, ey = 180, er = 30;
    ctx.strokeStyle = 'rgba(90,255,154,' + (0.28 + lvl * 0.32).toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ex, ey - er); ctx.lineTo(ex + er, ey);
    ctx.lineTo(ex, ey + er); ctx.lineTo(ex - er, ey);
    ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,214,122,.22)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ex, ey - er * 0.6); ctx.lineTo(ex + er * 0.6, ey);
    ctx.lineTo(ex, ey + er * 0.6); ctx.lineTo(ex - er * 0.6, ey);
    ctx.closePath(); ctx.stroke();
    ctx.fillStyle = 'rgba(90,255,154,' + (0.30 + lvl * 0.45).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(ex, ey, 4, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 5; i++) {
    const px = 212 + i * 200;
    const cg = ctx.createLinearGradient(px, 0, px + 15, 0);
    cg.addColorStop(0, 'rgba(255,214,122,.05)');
    cg.addColorStop(0.45, 'rgba(255,232,176,.30)');
    cg.addColorStop(1, 'rgba(120,80,20,.10)');
    ctx.fillStyle = cg; ctx.fillRect(px, 96, 15, 296);
    ctx.fillStyle = 'rgba(255,214,122,.30)';
    ctx.fillRect(px - 5, 96, 25, 11);        // 柱头
    ctx.fillRect(px - 5, 382, 25, 10);       // 柱础
  }
  ctx.restore();

  // ---------- ④ 水晶吊灯（悬在两侧，不挡中央的老虎机） ----------
  ctx.strokeStyle = 'rgba(255,226,150,.42)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(112, 86); ctx.lineTo(112, 166); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(848, 86); ctx.lineTo(848, 166); ctx.stroke();
  drawCasinoChandelier(112, 176, 1, lvl);
  drawCasinoChandelier(848, 176, 1, lvl);

  // ---------- ⑤ 两侧成排的老虎机（撑出大厅纵深） ----------
  for (let side = 0; side < 2; side++) {
    for (let row = 0; row < 2; row++) {
      const n = 5, w = row ? 48 : 40, gap = row ? 13 : 15;
      const total = n * w + (n - 1) * gap;
      const x0 = side ? W - 26 - total : 26;
      const bottom = row ? 366 : 322;
      for (let i = 0; i < n; i++) {
        drawCasinoSlotUnit(x0 + i * (w + gap), bottom - (row ? 58 : 46),
                           w, row ? 58 : 46, i + row * 7 + side * 3, lvl);
      }
    }
  }

  // ---------- ⑥ 吊灯往下的暖光雾（大厅的空气感） ----------
  ctx.save();
  ctx.globalAlpha = 0.18 + lvl * 0.10;
  for (const lp of [[112, 190], [848, 190]]) {
    g = ctx.createRadialGradient(lp[0], lp[1], 4, lp[0], lp[1], 150);
    g.addColorStop(0, 'rgba(255,232,170,.5)');
    g.addColorStop(1, 'rgba(255,232,170,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lp[0], lp[1], 150, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  ctx.restore();   // ================= 墙面层结束 =================

  // ================= 地板层（从下方升起） =================
  ctx.save();
  ctx.translate(0, floorDy);

  // ---------- ⑦ 地上的红金地毯 ----------
  g = ctx.createLinearGradient(0, 392, 0, H);
  g.addColorStop(0, '#0b2019');
  g.addColorStop(0.22, '#2c0e19');
  g.addColorStop(1, '#120510');
  ctx.fillStyle = g; ctx.fillRect(-1, 392, W + 2, H - 392 + 2);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 392, W, H - 392); ctx.clip();
  ctx.strokeStyle = 'rgba(255,206,120,.13)'; ctx.lineWidth = 1.2;
  for (let x = -160; x < W + 160; x += 46) {
    ctx.beginPath(); ctx.moveTo(x, 392); ctx.lineTo(x + 150, H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, 392); ctx.lineTo(x - 150, H); ctx.stroke();
  }
  // 地毯上的绿色光池（彩灯照下来的反光，随震动闪烁）
  g = ctx.createRadialGradient(cx, 470, 10, cx, 470, 300);
  g.addColorStop(0, 'rgba(90,255,154,' + (0.11 + lvl * 0.14).toFixed(3) + ')');
  g.addColorStop(1, 'rgba(90,255,154,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 380, W, H - 380);
  ctx.restore();
  // 墙脚金线
  ctx.fillStyle = 'rgba(255,214,122,.30)'; ctx.fillRect(0, 390, W, 3);

  // ---------- ⑧ 赌桌与筹码（摆在两侧的绿呢台面，不挡两位赌徒） ----------
  for (const tx of [58, W - 58]) {
    ctx.save();
    const sh = ctx.createRadialGradient(tx, 462, 6, tx, 462, 90);
    sh.addColorStop(0, 'rgba(0,0,0,.5)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh;
    ctx.beginPath(); ctx.ellipse(tx, 462, 92, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    drawCasinoTable(tx, 442, 0.72);
  }
  ctx.restore();   // ================= 地板层结束 =================

  // ================= 招牌 + 领域名（与老虎机一起砸落） =================
  ctx.save();
  ctx.translate(0, ph.machDy);

  // ---------- ⑨ 穹顶招牌：CASINO ROYALE ----------
  const sx0 = cx - 198, sx1 = cx + 198, sy0 = 38, sy1 = 90;
  ctx.save();
  g = ctx.createLinearGradient(0, sy0, 0, sy1);
  g.addColorStop(0, '#0e3d2a'); g.addColorStop(0.5, '#051a13'); g.addColorStop(1, '#0e3d2a');
  ctx.fillStyle = g; ctx.fillRect(sx0, sy0, sx1 - sx0, sy1 - sy0);
  ctx.strokeStyle = 'rgba(255,214,122,.85)'; ctx.lineWidth = 3;
  ctx.strokeRect(sx0 + 1.5, sy0 + 1.5, sx1 - sx0 - 3, sy1 - sy0 - 3);
  ctx.strokeStyle = 'rgba(255,214,122,.32)'; ctx.lineWidth = 1;
  ctx.strokeRect(sx0 + 7, sy0 + 7, sx1 - sx0 - 14, sy1 - sy0 - 14);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 21px Georgia, "Microsoft YaHei", serif';
  ctx.shadowColor = '#5aff9a'; ctx.shadowBlur = 10 + lvl * 18;
  ctx.fillStyle = 'rgba(226,255,238,' + (0.82 + lvl * 0.18).toFixed(2) + ')';
  ctx.fillText('C A S I N O   R O Y A L E', cx, sy0 + 27);
  ctx.shadowBlur = 0;
  ctx.restore();
  // 招牌四周的跑马灯
  casinoBulbs(sx0 + 12, sy0, sx1 - 12, sy0, 13, 0, lvl, 3.1);
  casinoBulbs(sx0 + 12, sy1, sx1 - 12, sy1, 13, 1.6, lvl, 3.1);
  casinoBulbs(sx0, sy0 + 12, sx0, sy1 - 12, 4, 0.8, lvl, 3.1);
  casinoBulbs(sx1, sy0 + 12, sx1, sy1 - 12, 4, 2.4, lvl, 3.1);

  // ---------- ⑩ 领域名 · 坐杀博徒（霓虹） ----------
  const pulse = 0.6 + 0.4 * Math.sin(t * 0.11);
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 30px "Microsoft YaHei", sans-serif';
  ctx.shadowColor = '#5aff9a'; ctx.shadowBlur = 14 + pulse * 20;
  ctx.fillStyle = 'rgba(214,255,232,' + (0.72 + pulse * 0.28).toFixed(2) + ')';
  ctx.fillText('坐 杀 博 徒', cx, 119);
  ctx.restore();
  ctx.restore();   // ================= 招牌层结束 =================

  // ---------- ⑪ 彩灯外溢：绿色光晕随震动在画面四角闪烁 ----------
  if (lvl > 0.14) {
    g = ctx.createRadialGradient(cx, 300, 120, cx, 300, 560);
    g.addColorStop(0, 'rgba(90,255,154,0)');
    g.addColorStop(0.6, 'rgba(90,255,154,' + (0.11 * lvl).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(140,255,190,' + (0.24 * lvl).toFixed(3) + ')');
    ctx.fillStyle = g;
    // 只铺画面外圈（中心区域留空，省掉一次全屏渐变填充）
    ctx.fillRect(0, 0, 150, H);   ctx.fillRect(W - 150, 0, 150, H);
    ctx.fillRect(150, 0, W - 300, 110); ctx.fillRect(150, H - 110, W - 300, 110);
  }
}

// 跑马灯：一排会闪的灯泡（赌场招牌／机台的彩灯轨道）
// phase 决定这一排的闪烁相位，lvl（0~1）是震动带来的整体亮度
function casinoBulbs(x0, y0, x1, y1, count, phase, lvl, size) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const k = count > 1 ? i / (count - 1) : 0;
    const bx = x0 + (x1 - x0) * k, by = y0 + (y1 - y0) * k;
    const wave = 0.5 + 0.5 * Math.sin(phase + i * 0.95 - frame * 0.24);   // 沿轨道滚动的亮灯
    const a = clamp(0.14 + wave * (0.40 + lvl * 0.60), 0, 1);
    const r = size * (0.72 + wave * 0.42);
    ctx.fillStyle = 'rgba(90,255,154,' + (a * 0.22).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(bx, by, r * 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(90,255,154,' + a.toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
    if (a > 0.5) {
      ctx.fillStyle = 'rgba(232,255,244,' + (a * 0.8).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(bx, by, r * 0.42, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

// 水晶吊灯
function drawCasinoChandelier(x, y, s, lvl) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s);
  for (let i = 0; i < 3; i++) {
    const ry = i * 13, rw = 36 - i * 9;
    ctx.fillStyle = 'rgba(255,236,180,' + (0.10 + (2 - i) * 0.05).toFixed(2) + ')';
    ctx.beginPath(); ctx.ellipse(0, ry, rw, rw * 0.40, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,226,150,.48)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(0, ry, rw, rw * 0.40, 0, 0, Math.PI * 2); ctx.stroke();
    // 垂坠的水晶
    const cnt = 9 - i * 2;
    for (let k = 0; k < cnt; k++) {
      const ang = (k / cnt) * Math.PI * 2 + i * 0.5;
      const px = Math.cos(ang) * rw, py = ry + Math.sin(ang) * rw * 0.40;
      ctx.fillStyle = 'rgba(238,255,248,.42)';
      ctx.beginPath(); ctx.arc(px, py, 1.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,226,150,.30)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + 7 + (i === 2 ? 2 : 5)); ctx.stroke();
      ctx.fillStyle = 'rgba(255,244,206,.45)';
      ctx.beginPath(); ctx.arc(px, py + 9 + (i === 2 ? 2 : 5), 2, 0, Math.PI * 2); ctx.fill();
    }
  }
  // 暖光
  const gl = ctx.createRadialGradient(0, 14, 0, 0, 14, 74);
  gl.addColorStop(0, 'rgba(255,232,170,' + (0.28 + lvl * 0.16).toFixed(2) + ')');
  gl.addColorStop(1, 'rgba(255,232,170,0)');
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 14, 74, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// 大厅两侧的小老虎机
function drawCasinoSlotUnit(x, y, w, h, seed, lvl) {
  ctx.save();
  const tt = frame * 0.09 + seed * 1.7;
  ctx.fillStyle = 'rgba(11,38,28,.95)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,214,122,.42)'; ctx.lineWidth = 1.2;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  // 顶灯条（跟着彩灯一起闪）
  const blink = 0.5 + 0.5 * Math.sin(tt * 2.6);
  ctx.fillStyle = 'rgba(90,255,154,' + (0.22 + blink * (0.34 + lvl * 0.44)).toFixed(3) + ')';
  ctx.fillRect(x + 3, y + 3, w - 6, 4);
  // 屏幕与三个小转轮
  const sy = y + 11, sh = h - 17;
  ctx.fillStyle = 'rgba(3,13,9,.96)';
  ctx.fillRect(x + 4, sy, w - 8, sh);
  ctx.strokeStyle = 'rgba(255,214,122,.18)'; ctx.lineWidth = 1;
  ctx.strokeRect(x + 4.5, sy + 0.5, w - 9, sh - 1);
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold ' + Math.round(sh * 0.52) + 'px "Microsoft YaHei", sans-serif';
  for (let k = 0; k < 2; k++) {
    const rx = x + 4 + (w - 8) * (k + 0.5) / 2;
    const dd = Math.floor((Math.sin(tt * 3.1 + seed + k * 2.1) * 0.5 + 0.5) * 10);
    ctx.fillStyle = 'rgba(150,235,190,' + (0.26 + blink * 0.30).toFixed(2) + ')';
    ctx.fillText(String(dd), rx, sy + sh * 0.74);
  }
  // 底部出币口
  ctx.fillStyle = 'rgba(255,214,122,.30)';
  ctx.fillRect(x + w * 0.32, y + h - 5, w * 0.36, 3);
  ctx.restore();
}

// 绿呢赌桌：轮盘、扑克与筹码
function drawCasinoTable(cxx, cyy, s) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cxx - 96 * s, cyy - 18 * s);
  ctx.lineTo(cxx + 96 * s, cyy - 18 * s);
  ctx.lineTo(cxx + 122 * s, cyy + 50 * s);
  ctx.lineTo(cxx - 122 * s, cyy + 50 * s);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, cyy - 18 * s, 0, cyy + 50 * s);
  g.addColorStop(0, '#1f6142'); g.addColorStop(0.55, '#14452f'); g.addColorStop(1, '#0a2618');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,122,.72)'; ctx.lineWidth = 4 * s; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,200,.20)'; ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  ctx.moveTo(cxx - 84 * s, cyy - 12 * s);
  ctx.lineTo(cxx + 84 * s, cyy - 12 * s);
  ctx.lineTo(cxx + 106 * s, cyy + 42 * s);
  ctx.lineTo(cxx - 106 * s, cyy + 42 * s);
  ctx.closePath(); ctx.stroke();
  // 轮盘
  ctx.save();
  ctx.translate(cxx + 34 * s, cyy + 8 * s);
  ctx.fillStyle = '#3a2412';
  ctx.beginPath(); ctx.arc(0, 0, 24 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1a0f06';
  ctx.beginPath(); ctx.arc(0, 0, 20 * s, 0, Math.PI * 2); ctx.fill();
  const spin = frame * 0.012;
  for (let i = 0; i < 18; i++) {
    const a0 = spin + i * (Math.PI * 2 / 18), a1 = a0 + (Math.PI * 2 / 18) * 0.86;
    ctx.fillStyle = i === 0 ? '#2fa05a' : (i % 2 ? 'rgba(190,40,50,.85)' : 'rgba(20,20,26,.9)');
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.arc(0, 0, 17 * s, a0, a1); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,232,180,.9)';
  ctx.beginPath(); ctx.arc(0, 0, 4 * s, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // 扑克牌
  for (let i = 0; i < 3; i++) {
    const px = cxx - 66 * s + i * 13 * s, py = cyy + 6 * s;
    ctx.save();
    ctx.translate(px, py); ctx.rotate(-0.22 + i * 0.19);
    ctx.fillStyle = '#f2efe4'; ctx.fillRect(-9 * s, -13 * s, 18 * s, 26 * s);
    ctx.strokeStyle = 'rgba(30,30,40,.5)'; ctx.lineWidth = 1;
    ctx.strokeRect(-9 * s, -13 * s, 18 * s, 26 * s);
    ctx.fillStyle = i === 1 ? '#c8203a' : '#20202a';
    ctx.font = 'bold ' + Math.round(11 * s) + 'px Georgia, serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(i === 0 ? 'A' : i === 1 ? 'K' : 'Q', -7 * s, -11 * s);
    ctx.restore();
  }
  // 筹码柱
  for (const [ox, oy, col] of [[-34 * s, 8 * s, '#e8e8ee'], [-20 * s, 18 * s, '#5aff9a'], [58 * s, 30 * s, '#ffd76a']]) {
    for (let k = 0; k < 3; k++) {
      ctx.fillStyle = k === 1 ? col : 'rgba(0,0,0,.35)';
      ctx.beginPath();
      ctx.ellipse(cxx + ox, cyy + oy - k * 4 * s, 9 * s, 3.4 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(cxx + ox, cyy + oy - k * 4 * s - 1, 8 * s, 3 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// 后台的巨大老虎机（数字在滚动，机体本身不动）
// dy：落成演出时的下落偏移（0 = 已经就位）
function drawSlotMachine(dy) {
  const cx = W / 2;
  const bx = cx - 155, by = 140, bw = 310, bh = 252;
  const src = slot || slotLast;                            // 摇奖结束后沿用定格的开奖画面
  const shown = src ? src.shown : [0, 0, 0];
  const lvl = clamp(Math.max(shake / 6.5, ((slot && slot.quake) || 0) / 6), 0, 1);   // 彩灯 / 震动亮度
  const resolved = src && src.resolved;
  const jack = src && src.result === 'jack';
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  if (dy) ctx.translate(0, dy);
  // 机台背后的绿色霓虹光柱（随彩灯闪烁）
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 8; i++) {
    const ang = frame * 0.006 + i * (Math.PI / 4);
    const a = (0.05 + lvl * 0.09) * (0.6 + 0.4 * Math.sin(frame * 0.08 + i));
    ctx.strokeStyle = 'rgba(90,255,154,' + a.toFixed(3) + ')';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(cx, 250);
    ctx.lineTo(cx + Math.cos(ang) * 420, 250 + Math.sin(ang) * 420);
    ctx.stroke();
  }
  ctx.restore();
  const halo = ctx.createRadialGradient(cx, 236, 40, cx, 236, 300);
  halo.addColorStop(0, 'rgba(90,255,154,' + (0.16 + lvl * 0.22).toFixed(3) + ')');
  halo.addColorStop(1, 'rgba(90,255,154,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(cx, 236, 300, 0, Math.PI * 2); ctx.fill();

  // 机柜（金边 + 内阴影的立体机身）
  const bg = ctx.createLinearGradient(bx, by, bx, by + bh);
  bg.addColorStop(0, '#1d6b45');
  bg.addColorStop(0.45, 'rgba(22,84,52,.96)');
  bg.addColorStop(1, '#0d3323');
  ctx.fillStyle = bg;
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.fillRect(bx, by + bh - 26, bw, 26);
  // 双层金框
  ctx.strokeStyle = 'rgba(255,214,122,.95)'; ctx.lineWidth = 4;
  ctx.strokeRect(bx + 2, by + 2, bw - 4, bh - 4);
  ctx.strokeStyle = 'rgba(255,240,190,.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(bx + 9, by + 9, bw - 18, bh - 18);
  // 四角装饰
  ctx.fillStyle = 'rgba(255,226,150,.85)';
  for (const [ax, ay] of [[bx + 6, by + 6], [bx + bw - 6, by + 6], [bx + 6, by + bh - 6], [bx + bw - 6, by + bh - 6]]) {
    ctx.beginPath(); ctx.arc(ax, ay, 4.5, 0, Math.PI * 2); ctx.fill();
  }
  // 顶部灯箱
  const lb = ctx.createLinearGradient(0, by + 12, 0, by + 44);
  lb.addColorStop(0, 'rgba(255,236,160,.98)');
  lb.addColorStop(1, 'rgba(226,180,70,.95)');
  ctx.fillStyle = lb;
  ctx.fillRect(bx + 14, by + 14, bw - 28, 32);
  ctx.strokeStyle = 'rgba(120,80,16,.55)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(bx + 14, by + 14, bw - 28, 32);
  ctx.fillStyle = '#14512f'; ctx.font = 'bold 18px "Microsoft YaHei"'; ctx.textAlign = 'center';
  ctx.fillText('坐 杀 博 徒', cx, by + 36);

  // 拉杆（摇号时被拉下）
  const pull = slot ? Math.max(0, 1 - slot.t / (slot.dur * 0.5)) * 26 : 0;
  ctx.strokeStyle = '#cfcfd8'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(bx + bw + 15, by + 46); ctx.lineTo(bx + bw + 15, by + 116 + pull); ctx.stroke();
  ctx.fillStyle = '#ff5a5a';
  ctx.beginPath(); ctx.arc(bx + bw + 15, by + 42 + pull, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  ctx.beginPath(); ctx.arc(bx + bw + 12, by + 38 + pull, 3.2, 0, Math.PI * 2); ctx.fill();

  // 三个转轮
  for (let i = 0; i < 3; i++) {
    const rx = cx - 66 + i * 66;
    const isStopped = slot ? slot.t >= slot.stopAt[i] : true;
    // 边框金圈
    ctx.fillStyle = 'rgba(255,214,122,.85)';
    ctx.fillRect(rx - 33, 186, 66, 92);
    const rgl = ctx.createLinearGradient(0, 190, 0, 274);
    rgl.addColorStop(0, '#04120c'); rgl.addColorStop(0.5, '#0a2418'); rgl.addColorStop(1, '#04120c');
    ctx.fillStyle = rgl;
    ctx.fillRect(rx - 29, 190, 58, 84);
    // 玻璃反光
    ctx.fillStyle = 'rgba(255,255,255,.07)';
    ctx.fillRect(rx - 29, 190, 58, 16);
    ctx.textAlign = 'center';
    if (isStopped) {
      // 定格：清晰的大数字（开奖后中大奖的数字发金光，抽选途中不提前泄露结果）
      if (jack && resolved) {
        ctx.shadowColor = '#ffe27a'; ctx.shadowBlur = 16 + lvl * 12;
      }
      ctx.fillStyle = (jack && resolved) ? '#ffe27a' : '#eafff2';
      ctx.font = 'bold 52px "Microsoft YaHei", sans-serif';
      ctx.fillText(String(shown[i]), rx, 251);
      ctx.shadowBlur = 0;
    } else {
      // 滚动中：三条残影数字（位置固定，只切换数字）+ 速度线
      const ys = [214, 240, 266];
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = 'rgba(234,255,242,' + (0.22 + k * 0.32).toFixed(2) + ')';
        ctx.font = 'bold 38px "Microsoft YaHei", sans-serif';
        ctx.fillText(String((shown[i] + k) % 10), rx, ys[k]);
      }
      ctx.strokeStyle = 'rgba(90,255,154,.35)'; ctx.lineWidth = 1;
      for (let k = 0; k < 4; k++) {
        const ly = 198 + ((frame * 3 + k * 21 + i * 7) % 72);
        ctx.beginPath(); ctx.moveTo(rx - 24, ly); ctx.lineTo(rx + 24, ly); ctx.stroke();
      }
    }
  }
  // 转轮间的分隔金条
  ctx.fillStyle = 'rgba(255,214,122,.55)';
  ctx.fillRect(cx - 33, 190, 2, 84);
  ctx.fillRect(cx + 31, 190, 2, 84);

  // 结果条
  const ry = 294;
  ctx.fillStyle = 'rgba(8,22,15,.92)';
  ctx.fillRect(bx + 24, ry, bw - 48, 46);
  ctx.strokeStyle = '#5aff9a'; ctx.lineWidth = 2;
  ctx.strokeRect(bx + 24, ry, bw - 48, 46);
  ctx.textAlign = 'center';
  if (resolved) {
    const r = src.result;
    ctx.fillStyle = r === 'jack' ? '#ffe27a' : r === 'small' ? '#5aff9a' : '#9ab8ff';
    ctx.font = 'bold 26px "Microsoft YaHei"';
    if (r !== 'none') { ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 18; }
    ctx.fillText(r === 'jack' ? '大 当 た り' : r === 'small' ? '小 当 た り' : '残 念 …', cx, ry + 34);
    ctx.shadowBlur = 0;
  } else if (slotIntro) {
    // 落成演出中：机台还在天上，先不显示抽选状态
    ctx.fillStyle = 'rgba(138,255,192,.85)'; ctx.font = 'bold 20px "Microsoft YaHei"';
    ctx.fillText('赌 场 落 成 …', cx, ry + 33);
  } else {
    ctx.fillStyle = '#8affc0'; ctx.font = 'bold 20px "Microsoft YaHei"';
    ctx.fillText('抽 选 中 …', cx, ry + 33);
    // 抽选中：一条来回扫的绿光
    const sweep = cx + Math.sin(frame * 0.09) * (bw / 2 - 46);
    const sg = ctx.createLinearGradient(sweep - 40, 0, sweep + 40, 0);
    sg.addColorStop(0, 'rgba(90,255,154,0)');
    sg.addColorStop(0.5, 'rgba(140,255,190,.30)');
    sg.addColorStop(1, 'rgba(90,255,154,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(bx + 24, ry, bw - 48, 46);
  }
  // 显示这一把实际开奖时使用的概率，结算清掉赌运后也保持一致。
  const odds = src || slotPending;
  ctx.fillStyle = 'rgba(138,255,194,.95)'; ctx.font = 'bold 14px "Microsoft YaHei"';
  ctx.fillText(odds ? odds.oddsLabel : '大奖率 ' + Math.round(jackRate(gojo) * 100) + '%', cx, ry + 74);

  // 机台四周的绿色彩灯（跑马灯）—— 亮度完全由震动强度驱动
  casinoBulbs(bx + 10, by, bx + bw - 10, by, 12, 0, lvl, 3.4);
  casinoBulbs(bx + 10, by + bh, bx + bw - 10, by + bh, 12, 1.5, lvl, 3.4);
  casinoBulbs(bx, by + 12, bx, by + bh - 12, 8, 0.7, lvl, 3.4);
  casinoBulbs(bx + bw, by + 12, bx + bw, by + bh - 12, 8, 2.2, lvl, 3.4);
  // 中大奖的一瞬间：整个机台爆闪一层绿光
  if (jack && resolved) {
    ctx.fillStyle = 'rgba(90,255,154,' + (0.10 + lvl * 0.12).toFixed(3) + ')';
    ctx.fillRect(bx, by, bw, bh);
  }
  ctx.restore();
}

// 筹码精灵：略微侧倾的圆盘 + 白色虚线边（粒子与弹道共用）
function drawChipSprite(x, y, r, color, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot || 0);
  ctx.scale(1, 0.86);
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.beginPath(); ctx.arc(0, r * 0.18, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color || '#ffe27a';
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  if (r >= 5) {                       // 小筹码不画虚线边（省开销，肉眼也看不出差别）
    ctx.strokeStyle = 'rgba(253,253,245,.92)'; ctx.lineWidth = Math.max(1.1, r * 0.3);
    ctx.setLineDash([r * 0.32, r * 0.5]);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

// 钢珠精灵：银白小球 + 高光（不用渐变对象，粒子多时省开销）
function drawBallSprite(x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#9fb0bd';
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#dfe8ef';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  ctx.beginPath(); ctx.arc(-r * 0.28, -r * 0.3, r * 0.34, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
