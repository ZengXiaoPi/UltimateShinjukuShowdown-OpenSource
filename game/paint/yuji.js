// ---------- 虎杖悠仁的领域背景：仙台车站 ----------
// 完全不透明的站内场景（彻底盖掉新宿废墟），站台外一列极长的列车持续驶过
const TRAIN_CARS = 34;            // 编组长度：34 节 ≈ 11140px
const TRAIN_CAR_W = 316;
const TRAIN_CAR_GAP = 12;
const TRAIN_SPEED = 14;           // 每帧左移像素
// 列车位置：领域开始的瞬间，车头已经在屏幕左侧之外、车尾还远在屏幕右侧之外。
// 领域只有 360 帧，整列车最多前进 5040px，因此全程都看不到首尾，只有车厢一节节驶过。
function yujiTrainPos(t) {
  const trainW = TRAIN_CARS * TRAIN_CAR_W + (TRAIN_CARS - 1) * TRAIN_CAR_GAP;
  const headX = -320 - t * TRAIN_SPEED;
  return { headX: headX, tailX: headX + trainW };
}
function yujiStationInner(d) {
  const t = frame;
  // 开幕渐入：整座车站由透明逐渐浮现（心灵世界缓缓覆盖战场），不是一瞬间跳出来
  const intro = d && d.intro ? clamp(1 - d.t / d.intro, 0, 1) : 0;
  ctx.save();
  ctx.globalAlpha = 1 - intro;
  // ① 站内墙面（不透明底色）
  ctx.fillStyle = '#33191d';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#3f2227';
  ctx.fillRect(0, 96, W, GROUND - 252);
  ctx.strokeStyle = 'rgba(0,0,0,.32)';
  ctx.lineWidth = 1;
  for (let yy = 132; yy < GROUND - 246; yy += 34) {
    ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(W, yy); ctx.stroke();
  }
  // ② 天花板与灯带
  ctx.fillStyle = '#1b0e11';
  ctx.fillRect(0, 0, W, 96);
  for (let i = 0; i < 7; i++) {
    const bx = 26 + i * 138;
    ctx.fillStyle = '#f0e2c8';
    ctx.fillRect(bx, 30, 86, 9);
    const g = ctx.createLinearGradient(0, 39, 0, 132);
    g.addColorStop(0, 'rgba(255,228,190,.22)');
    g.addColorStop(1, 'rgba(255,228,190,0)');
    ctx.fillStyle = g;
    ctx.fillRect(bx - 18, 39, 122, 93);
  }
  // ③ 站名吊牌
  ctx.fillStyle = '#0f2a24';
  ctx.fillRect(W / 2 - 98, 56, 196, 36);
  ctx.strokeStyle = '#c8d8cc'; ctx.lineWidth = 2;
  ctx.strokeRect(W / 2 - 98, 56, 196, 36);
  ctx.fillStyle = '#e8f0e8';
  ctx.font = 'bold 19px "Microsoft YaHei"'; ctx.textAlign = 'center';
  ctx.fillText('仙 台', W / 2, 82);
  // ④ 轨道区（深色，不透明）
  ctx.fillStyle = '#150b0d';
  ctx.fillRect(0, GROUND - 158, W, 158);
  ctx.fillStyle = '#241417';
  for (let x = -((t * 14) % 64); x < W; x += 64) ctx.fillRect(x, GROUND - 46, 40, 8);
  ctx.fillStyle = '#5c4c4a';
  ctx.fillRect(0, GROUND - 42, W, 4);
  ctx.fillRect(0, GROUND - 24, W, 4);
  // ⑤ 一列车：编组极长，领域 6 秒内车头与车尾都不会进入画面（持续有车经过）
  const TP = yujiTrainPos(d && d.t !== undefined ? d.t : frame);
  for (let c = 0; c < TRAIN_CARS; c++) {
    drawTrainCar(TP.headX + c * (TRAIN_CAR_W + TRAIN_CAR_GAP), GROUND - 152, TRAIN_CAR_W, 112);
  }
  // ⑥ 站台（前景，不透明，压住列车下缘）
  ctx.fillStyle = '#4d3236';
  ctx.fillRect(0, GROUND - 20, W, 20);
  ctx.fillStyle = '#e0bc62';
  ctx.fillRect(0, GROUND - 20, W, 5);
  ctx.fillStyle = '#3a2428';
  ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.strokeStyle = 'rgba(0,0,0,.26)';
  for (let x = 0; x < W; x += 96) {
    ctx.beginPath(); ctx.moveTo(x, GROUND); ctx.lineTo(x - 40, H); ctx.stroke();
  }
  // ⑦ 前景立柱
  for (let i = 0; i < 3; i++) {
    const px = 128 + i * 352;
    ctx.fillStyle = '#2a1a1e';
    ctx.fillRect(px, GROUND - 306, 26, 306);
    ctx.fillStyle = 'rgba(255,226,190,.10)';
    ctx.fillRect(px + 4, GROUND - 302, 6, 296);
  }
  // ⑧ 领域色罩（叠在最上，依旧完全覆盖背景）
  ctx.fillStyle = 'rgba(255,90,110,.06)';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  // 开幕：从四周收拢的黑暗与触须，像把宿傩拽进这片风景
  if (intro > 0) {
    const cx = W / 2, cy = H / 2 - 40;
    const vg = ctx.createRadialGradient(cx, cy, 120 * (1 - intro) + 70, cx, cy, 900);
    vg.addColorStop(0, 'rgba(10,0,6,0)');
    vg.addColorStop(1, 'rgba(10,0,6,' + (0.9 * intro) + ')');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.strokeStyle = 'rgba(24,0,12,' + (0.55 * intro) + ')';
    ctx.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      const a = i * 0.3927 + frame * 0.02;
      const r0 = 320 + 460 * intro, r1 = 190 + 320 * intro;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.72);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.72);
      ctx.stroke();
    }
    ctx.restore();
  }
}
// 仙台车站：从虎杖脚下展开
function drawYujiStation(d) {
  const o = d.owner || gojo;
  domainReveal(d, o.x, o.y - o.h * 0.5, function () { yujiStationInner(d); });
}

function drawTrainCar(x0, y0, w, h) {
  if (x0 > W + 60 || x0 + w < -60) return;
  ctx.save();
  ctx.fillStyle = '#dfe4ec';
  ctx.fillRect(x0, y0, w, h);
  ctx.fillStyle = '#9aa3b0';
  ctx.fillRect(x0, y0, w, 6);
  ctx.fillRect(x0, y0 + h - 8, w, 8);
  ctx.fillStyle = '#7d8794';
  ctx.fillRect(x0, y0 + 6, w, 3);
  const n = 12, wgap = w / (n + 1);
  for (let i = 1; i <= n; i++) {                     // 车窗暖光
    const wx = x0 + i * wgap - wgap * 0.3;
    ctx.fillStyle = 'rgba(255,238,204,.92)';
    ctx.fillRect(wx, y0 + h * 0.2, wgap * 0.6, h * 0.4);
    ctx.fillStyle = 'rgba(120,92,72,.55)';
    ctx.fillRect(wx, y0 + h * 0.62, wgap * 0.6, h * 0.07);
  }
  ctx.fillStyle = 'rgba(88,98,110,.75)';             // 车门缝
  ctx.fillRect(x0 + w * 0.5 - 2, y0 + 10, 4, h - 20);
  ctx.fillStyle = 'rgba(255,240,200,.85)';           // 车头灯
  ctx.fillRect(x0, y0 + 16, 9, 13);
  ctx.globalAlpha = 0.45;                            // 速度残影
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 4; i++) ctx.fillRect(x0 + w + 6 + i * 16, y0 + 14 + i * (h / 5), 13, 3);
  ctx.restore();
}

// 音游判定层：中央判定圈（咒印双环）+ 四段收拢的波前 + 判定反馈 + 12 格进度
function drawYujiRhythm() {
  if (!YR.on || state !== 'play') return;
  const t = YR.t;
  const fade = clamp(t / 16, 0, 1) * (1 - clamp((t - (YR_DUR - 24)) / 24, 0, 1));
  if (fade <= 0.01) return;
  const cx = YR_CX, cy = YR_CY;
  ctx.save();
  ctx.globalAlpha = fade;

  // 离这一拍最近、还没判的圈 —— 它决定判定圈「发烫」到什么程度
  let near = null, nd = 1e9;
  for (const nt of YR.notes) {
    if (nt.judge) continue;
    const d = Math.abs(nt.t - t);
    if (d < nd) { nd = d; near = nt; }
  }
  // ① 底光：圆形压暗 + 外圈一层很淡的猩红，把判定圈从站台背景里抬出来
  //    半径要盖过细圈出现的位置（YR_R0），否则收拢途中的细圈会骑在亮车窗上
  const vg = ctx.createRadialGradient(cx, cy, 26, cx, cy, 272);
  vg.addColorStop(0, 'rgba(10,1,5,.74)');
  vg.addColorStop(.55, 'rgba(26,3,11,.44)');
  vg.addColorStop(1, 'rgba(14,2,7,0)');
  ctx.fillStyle = vg;
  ctx.fillRect(cx - 276, cy - 276, 552, 552);

  // ② 判定圈：一个又粗又大的环带。带子的内外沿就是完美窗口的边界 ——
  //    细圈滑进带子（正好占 2×YR_WIN 帧）时按下去才算完美，所见即所得。
  const inBand = !!near && nd <= YR_WIN;
  // hot：在带子里恒为 1，接近时提前亮起来，离开后 16 帧内淡下去
  const hot = near ? clamp(1 - Math.max(0, nd - YR_WIN) / 16, 0, 1) : 0;
  const gold = inBand;

  // 带体：一圈极宽的描边填出整个环带
  ctx.strokeStyle = gold
    ? 'rgba(255,206,96,.30)'
    : 'rgba(255,70,96,' + (0.18 + 0.12 * hot).toFixed(3) + ')';
  ctx.lineWidth = YR_T;
  ctx.beginPath(); ctx.arc(cx, cy, YR_R, 0, Math.PI * 2); ctx.stroke();
  // 带子里的细齿：24 道短辐射线，让这条带子看起来是个「靶带」而不是一块红雾
  ctx.strokeStyle = gold
    ? 'rgba(255,240,190,.34)'
    : 'rgba(255,150,166,' + (0.17 + 0.18 * hot).toFixed(3) + ')';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 16; i++) {
    const a = i * (Math.PI * 2 / 16) + t * 0.004;
    const r1 = YR_RIN + 5, r2 = YR_ROUT - 5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
    ctx.stroke();
  }
  // 内外沿：两条明确的边，细圈越过哪一条都应该看得出来
  ctx.strokeStyle = gold ? 'rgba(255,232,150,.95)' : 'rgba(255,240,240,' + (0.52 + 0.40 * hot).toFixed(3) + ')';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, YR_ROUT, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, YR_RIN, 0, Math.PI * 2); ctx.stroke();
  // 十字准星：四个正交方向各一道，横跨整条带子
  ctx.strokeStyle = gold ? 'rgba(255,236,170,.9)' : 'rgba(255,226,226,' + (0.34 + 0.46 * hot).toFixed(3) + ')';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (YR_RIN - 5), cy + Math.sin(a) * (YR_RIN - 5));
    ctx.lineTo(cx + Math.cos(a) * (YR_ROUT + 5), cy + Math.sin(a) * (YR_ROUT + 5));
    ctx.stroke();
  }
  // （这里原本还有一圈旋转的虚线「表盘」，但细圈收过来时正好和它叠在一起，
  //   视觉上分不清哪条是要看的，索性去掉 —— 带子 + 细齿 + 准星已经够读了。）

  // ③ 收缩细圈：每一拍只有一个，从 YR_R0 一路收到环带内沿。
  //    它和判定共用 yrRingR()，所以「压在环带里」和「算完美」永远是同一件事。
  for (const nt of YR.notes) {
    if (nt.judge) continue;
    const u = t - nt.t;
    if (u < -(nt.lead || 40) || u > YR_WIN) continue;
    const rr = yrRingR(nt, t);
    const inB = Math.abs(u) <= YR_WIN;
    const close = clamp((YR_R0 - rr) / (YR_R0 - YR_RIN), 0, 1);   // 0 = 刚出现，1 = 已到内沿
    // 进了环带就把整条带子点亮成金色，细圈则始终保持纯白 —— 白线压在金板上才看得清，
    // 金线压金板会糊成一片（试过）。
    if (inB) {
      ctx.strokeStyle = 'rgba(10,2,6,.62)';      // 暗衬底：把白线从金带上「抠」出来
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
    }
    // 细圈本体（用户要求「收缩的圈细一点」：靠亮度抢注意力，不靠粗细）
    ctx.strokeStyle = inB
      ? 'rgba(255,255,255,.99)'
      : 'rgba(255,246,246,' + (0.52 + 0.42 * close).toFixed(3) + ')';
    ctx.lineWidth = inB ? 3 : 2;
    ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
    // 带外那一圈微弱光晕：只在还没进带子时给，进了带子交给金色环带自己发亮
    if (!inB) {
      ctx.strokeStyle = 'rgba(255,70,96,' + (0.06 + 0.16 * close).toFixed(3) + ')';
      ctx.lineWidth = 9;
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // ④ 判定反馈：完美是金色冲击环 + 四道外扩光刺，失误是暗红的环向内塌
  for (const f2 of YR.fx) {
    const a = 1 - f2.t / f2.life;
    if (f2.kind === 'perfect') {
      ctx.strokeStyle = 'rgba(255,214,106,' + (a * 0.9).toFixed(3) + ')';
      ctx.lineWidth = 2 + 6 * a;
      ctx.beginPath(); ctx.arc(cx, cy, YR_ROUT + 6 + f2.t * 2.4, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,246,214,' + (a * 0.7).toFixed(3) + ')';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const ang = -Math.PI / 2 + i * Math.PI / 2;
        const r1 = YR_ROUT + 10 + f2.t * 2.2, r2 = r1 + 14 * a;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
        ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = 'rgba(168,52,64,' + (a * 0.72).toFixed(3) + ')';
      ctx.lineWidth = 2 + 3 * a;
      ctx.beginPath(); ctx.arc(cx, cy, Math.max(0, YR_RIN - f2.t * 1.6), 0, Math.PI * 2); ctx.stroke();
    }
  }
  // 判定大字：放在圈心（带子内沿以里永远是空地，反差最好）
  const last = YR.fx.length ? YR.fx[YR.fx.length - 1] : null;
  if (last && last.t < 24) {
    const k2 = last.t / 24;
    const txt = last.kind === 'perfect' ? '完 美' : '失 误';
    ctx.globalAlpha = fade * (1 - k2);
    ctx.font = 'bold ' + Math.round(30 + 10 * k2) + 'px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = last.kind === 'perfect' ? '#ffd76a' : '#ff8a94';
    ctx.fillText(txt, cx, cy);
    ctx.globalAlpha = fade;
  }

  // ⑤ 底部一条渐隐的暗带：统计与提示压在亮着的车窗上也能读清
  const gy0 = cy + YR_ROUT + 2, gh = 74;
  const gb = ctx.createLinearGradient(cx - 250, 0, cx + 250, 0);
  gb.addColorStop(0, 'rgba(10,2,6,0)');
  gb.addColorStop(0.14, 'rgba(10,2,6,.56)');
  gb.addColorStop(0.86, 'rgba(10,2,6,.56)');
  gb.addColorStop(1, 'rgba(10,2,6,0)');
  ctx.fillStyle = gb;
  ctx.fillRect(cx - 250, gy0, 500, gh);

  // ⑥ 进度格：一个圈一个方块（现在是 6 个）—— 灰 = 还没到，金 = 完美，暗红 = 失误
  const n = YR.notes.length;
  const cw = 17, cgap = 6, totalW = n * cw + (n - 1) * cgap;
  let px = cx - totalW / 2;
  let nextIdx = -1;
  for (let i = 0; i < n; i++) { if (!YR.notes[i].judge) { nextIdx = i; break; } }
  for (let i = 0; i < n; i++) {
    const nt = YR.notes[i];
    // 先画「槽」：暗底 + 1px 亮边。只靠一块半透明白的话，压在亮着的车窗上就整排看不见
    ctx.fillStyle = 'rgba(8,2,4,.62)';
    ctx.fillRect(px, gy0 + 11, cw, 7);
    ctx.strokeStyle = 'rgba(255,226,226,.52)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, gy0 + 11.5, cw - 1, 6);
    if (nt.judge === 'perfect') {
      ctx.fillStyle = '#ffd76a';
      ctx.fillRect(px + 1, gy0 + 12, cw - 2, 5);
      ctx.fillStyle = 'rgba(255,250,228,.95)';
      ctx.fillRect(px + 1, gy0 + 12, cw - 2, 1.5);
    } else if (nt.judge === 'miss') {
      ctx.fillStyle = 'rgba(186,58,72,.95)';
      ctx.fillRect(px + 1, gy0 + 12, cw - 2, 5);
    } else if (i === nextIdx) {
      const pl = 0.55 + 0.45 * Math.sin(frame * 0.22);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.45 + 0.50 * pl).toFixed(3) + ')';
      ctx.fillRect(px + 1, gy0 + 12, cw - 2, 5);
    }
    px += cw + cgap;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 15px "Microsoft YaHei"';
  const pct = Math.round(Math.min(1, (YR.owner && YR.owner.bfChance) || 0) * 100);
  const cnt = '完美 ' + YR.perfect + '　失误 ' + YR.miss
    + '　·　黑闪 ' + pct + '%';
  ctx.strokeStyle = 'rgba(0,0,0,.72)'; ctx.lineWidth = 4;
  ctx.strokeText(cnt, cx, gy0 + 38);
  ctx.fillStyle = 'rgba(255,232,232,.94)';
  ctx.fillText(cnt, cx, gy0 + 38);

  // ⑦ 操作提示（最后 0.5 秒收起，别挡着领域收场）
  if (t > 30 && t < YR_DUR - 40) {
    const pulse = 0.5 + 0.5 * Math.sin(frame * 0.14);
    ctx.globalAlpha = fade * (0.45 + 0.5 * pulse);
    ctx.font = 'bold 16px "Microsoft YaHei"';
    const tip = (IS_TOUCH_DEVICE ? '点击屏幕任意位置' : '按 ' + keyLabel('blink') + ' / 点击屏幕')
      + '　—— 细圈滑进粗圈里时按下';
    ctx.strokeStyle = 'rgba(0,0,0,.72)'; ctx.lineWidth = 4;
    ctx.strokeText(tip, cx, gy0 + 61);
    ctx.fillStyle = '#ffd2c8';
    ctx.fillText(tip, cx, gy0 + 61);
    ctx.globalAlpha = fade;
  }
  ctx.restore();
}

// 黑色闪电的绘制：粗黑主干 + 冷白电芯 + 猩红边光
function drawBlackLightning(b) {
  const k = b.t / b.dur;
  const fade = Math.max(0, 1 - k);
  const flick = 0.74 + 0.26 * Math.abs(Math.sin(frame * 1.3));  // 闪烁
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const strokeAll = (width, style) => {
    ctx.lineWidth = width;
    ctx.strokeStyle = style;
    for (const pts of b.bolts) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    }
  };
  ctx.globalAlpha = fade * flick;
  strokeAll(11 * (0.5 + fade * 0.5), 'rgba(6,0,4,.95)');            // 黑色主干
  strokeAll(5.5 * (0.5 + fade * 0.5), 'rgba(196,16,48,' + (0.55 * fade) + ')');  // 猩红边光
  strokeAll(2.4, 'rgba(236,228,255,' + (0.9 * fade * flick) + ')');  // 冷白电芯
  // 起点的电爆球
  const r = 16 + 44 * k;
  const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
  g.addColorStop(0, 'rgba(10,0,8,.95)');
  g.addColorStop(0.45, 'rgba(150,10,60,' + (0.5 * fade) + ')');
  g.addColorStop(1, 'rgba(10,0,8,0)');
  ctx.globalAlpha = 1;
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// 把一段绘制包进「以脚底为原点」的非等比缩放里
function yrJellyWrap(e, fn) {
  const j = yrJelly(e);
  if (!j) { fn(); return; }
  ctx.save();
  ctx.translate(e.x, e.y - j.lift);
  ctx.scale(j.sx, j.sy);
  ctx.translate(-e.x, -e.y);
  fn();
  ctx.restore();
}
