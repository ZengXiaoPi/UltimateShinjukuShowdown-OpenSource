/* ================= 里香：特级咒灵形态 =================
   形态：上半身灰白人形（外露肋骨）/ 下半身黑色蛇身 / 颅顶白发黑斑触须 /
        脸上只有一张裂到下巴的大嘴；释放纯爱炮时额头睁开一只红瞳圆眼。
   平时是半透明虚影漂在乙骨身侧（见 drawPlayer）；替他挡下伤害时显形嘶吼、随后消散；
   只有「纯爱大炮」才有攻击动作（蓄力 → 喷发 → 收势）。
   画法与其它角色一致：无描边、纯色块 + 明暗带。
   通高约 360 单位，调用时乘 0.59（约 210px，乙骨的 3 倍）。
   ============================================================ */

// 里香配色：上半身灰白 / 黑蛇身 / 白发黑斑 / 红瞳
const RIKA = {
  skin:      '#dfe2ea',
  skinDark:  '#b2b8c6',
  skinDeep:  '#878e9f',
  skinShade: '#c3c8d4',
  hair:      '#e8e9f0',
  hairShade: '#b4b9c8',
  spot:      '#15151d',
  snake:     '#15151e',
  snakeDeep: '#08080e',
  snakeHi:   '#3b3d50',
  claw:      '#d5d8e2',
  clawDark:  '#a7adbd',
  mouth:     '#1e0a13',
  mouthDeep: '#070205',
  teeth:     '#f2f2f6',
  accent:    '#a8d8ff',
  accentDim: '#6f9fc9',
  eyeRed:    '#e02330',
  eyeRedHi:  '#ff5a5a',
};
// 局部的线性插值（RIG 里那个 lerp 在闭包内，外面拿不到）
const rikaLerp = (a, b, t) => a + (b - a) * t;
const rikaEase = t => 1 - Math.pow(1 - t, 2.2);

// —— 三次贝塞尔采样 ——
function rikaBez(p0, p1, p2, p3, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), u = 1 - t;
    const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    out.push([a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0],
              a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]]);
  }
  return out;
}
function rikaCR(pts, n) {
  const out = [];
  const P = [pts[0], ...pts, pts[pts.length - 1]];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) * (pts.length - 1);
    const k = Math.min(Math.floor(t), pts.length - 2);
    const u = t - k;
    const p0 = P[k], p1 = P[k + 1], p2 = P[k + 2], p3 = P[k + 3];
    const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u +
                                     (-a + 3 * b - 3 * c + d) * u * u * u);
    out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
  }
  return out;
}
function rikaTubePath(pts, wFn) {
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const t = i / (pts.length - 1);
    const p = pts[i];
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const w = wFn(t);
    L.push([p[0] + nx * w, p[1] + ny * w]);
    R.push([p[0] - nx * w, p[1] - ny * w]);
  }
  ctx.beginPath();
  ctx.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i < L.length; i++) ctx.lineTo(L[i][0], L[i][1]);
  for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  ctx.closePath();
  return { end: pts[pts.length - 1], w: wFn(1) };
}

const RIKA_SCALE = 0.50;        // 里香在游戏里的绘制比例（约 180px，乙骨的 2.5 倍）
const RIKA_OFFSET = 20;         // 她几乎贴着乙骨站（重叠没关系）
const RIKA_FIRE_LUNGE = 26;     // 开炮时上身向前扑出的距离（像素，按 st.lunge 0~1 插值）
// 她的锚点 / 嘴巴在屏幕上的位置（drawPlayer 与纯爱炮共用同一套换算）
// 带 owner 参数：乱斗里敌方乙骨也要按他自己的位置换算（原来写死 gojo）
function rikaAnchorXOf(f) {
  // 开炮时会向前「扑」出去一点（st.lunge）：嘴要越过乙骨的身位，炮口才不会被他自己挡住
  const st = rikaAnimOf(f).st;
  const lunge = (st && st.lunge) || 0;
  return f.x - f.facing * (RIKA_OFFSET - lunge * RIKA_FIRE_LUNGE);
}
function rikaAnchorYOf(f) { return f.y + 2; }
function rikaAnchorX() { return rikaAnchorXOf(gojo); }
function rikaAnchorY() { return rikaAnchorYOf(gojo); }
// 嘴的模型局部坐标（与 drawRika 里那团口部激光同高）
function rikaMouthWorldOf(f) {
  const st = rikaAnimOf(f).st || {};
  const bow = st.bow || 0, lean = st.lean || 0, bob = st.bob || 0;
  const PIV = -140;
  const dy = -238 - PIV;
  const cb = Math.cos(bow), sb = Math.sin(bow);
  const rx = -dy * sb;
  const ry = dy * cb + PIV + bob;
  const cl = Math.cos(lean), sl = Math.sin(lean);
  const X = rx * cl - ry * sl;
  const Y = rx * sl + ry * cl;
  return { x: rikaAnchorXOf(f) + f.facing * RIKA_SCALE * X, y: rikaAnchorYOf(f) + RIKA_SCALE * Y };
}
function rikaMouthWorld() { return rikaMouthWorldOf(gojo); }
// ---------- 激光的「同高」约定 ----------
// 幻兽琥珀冲击波与纯爱大炮必须从同一个高度打出来（双方、镜像局都一样），
// 否则两条炮口一高一低，对波的撞击点和观感都对不上。
// 炮手在蓄力 / 开炮期间都被 beamGroundLock 钉在地面，y、h 一致时算出来的高度必然相同。
const BEAM_MUZZLE_RATIO = 0.55;                  // 炮口离脚底的高度比例（鹿紫云一直用的那套）
function beamMuzzleY(f) { return f.y - f.h * BEAM_MUZZLE_RATIO; }
// 开炮那一刻一定贴地（beamGroundLock），所以算里香俯角时按 GROUND 预算 ——
// 起手可能还在空中，直接读 f.y 会反解出一个错的角度。
function beamMuzzleGroundY(f) { return GROUND - f.h * BEAM_MUZZLE_RATIO; }
// 反解里香的上身俯角：让她的嘴正好落在炮口高度上。
// 嘴里用的模型坐标是 (0, -238)，绕腰 (y = -140) 旋转，再乘 RIKA_SCALE 落到世界坐标；
// 只在 bob = 0、lean = 0 时成立 —— 开炮的两个阶段就按这个前提写死。
const RIKA_MOUTH_Y = -238, RIKA_PIVOT_Y = -140;
function rikaBowForBeam(f) {
  // 贴地预算：世界高度 = 炮口高度，锚点 = GROUND + 2
  const localY = (beamMuzzleGroundY(f) - (GROUND + 2)) / RIKA_SCALE;
  const c = (localY - RIKA_PIVOT_Y) / (RIKA_MOUTH_Y - RIKA_PIVOT_Y);
  return Math.acos(clamp(c, -1, 1));
}
// 眼部锚点仅供渲染；BEAMS 本身继续使用旧判定起点和同高规则。
function rikaWorkshopOn() {
  return typeof RIKA_MODEL !== 'undefined' && RIKA_MODEL.ready();
}
function rikaWorkshopEye(f, beamY) {
  if (!f || !rikaWorkshopOn()) return null;
  const anchorY = rikaAnchorYOf(f);
  const eye = RIKA_MODEL.eyeAt(RIKA_MODEL.bowAtHeight(beamY - anchorY));
  return { x: rikaAnchorXOf(f) + f.facing * eye.x, y: anchorY + eye.y };
}
function drawRika(ox, oy, sc, st, owner) {
  const al = st.alpha;
  if (al <= 0.004) return;
  const S = RIKA;
  ctx.save();
  ctx.translate(ox + (st.shakeX || 0), oy);
  ctx.scale(sc * (st.face < 0 ? -1 : 1), sc);
  ctx.globalAlpha = al;

  /* ---------- ① 咒力光晕 ---------- */
  if (st.glow > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, -190, 10, 0, -190, 255);
    g.addColorStop(0, hexA(S.accent, 0.20 * st.glow));
    g.addColorStop(0.45, hexA(S.accentDim, 0.10 * st.glow));
    g.addColorStop(1, hexA(S.accentDim, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, -190, 255, 0, 6.2832); ctx.fill();
    ctx.restore();
  }

  if (owner && rikaWorkshopOn()) {
    const shot = st.filmShot || beamOf(owner, 'purity');
    const bow = RIKA_MODEL.bowAtHeight((shot ? shot.y : beamMuzzleGroundY(owner)) - oy);
    ctx.restore();
    RIKA_MODEL.draw(ctx, ox, oy, st.face < 0 ? -1 : 1, st, bow, !!shot);
    return;
  }

  ctx.translate(0, st.bob || 0);
  ctx.rotate(st.lean || 0);

  // 俯身：上身绕腰（y = -140）前倾，蛇身保持不动
  const RIKA_PIVOT = -140;
  function rikaBow() {
    const b = st.bow || 0;
    if (!b) return;
    ctx.translate(0, RIKA_PIVOT);
    ctx.rotate(b);
    ctx.translate(0, -RIKA_PIVOT);
  }

  const sway = st.hairSway || 0;
  const tp = st.tailPhase || 0;

  ctx.save(); rikaBow();          // 触须跟着上身一起俯
  /* ---------- ② 白斑触须 ---------- */
  function tentacle(p0, p1, p2, p3, w0, w1, phase, spots) {
    const sw = Math.sin(tp * 1.05 + phase) * 4 + sway * 0.7;
    const pts = rikaBez([p0[0] + sw * 0.3, p0[1]],
                     [p1[0] + sw * 0.7, p1[1]],
                     [p2[0] + sw, p2[1]],
                     [p3[0] + sw * 1.25, p3[1]], 16);
    const wf = t => rikaLerp(w0, w1, Math.pow(t, 0.55));
    // 底：暗一档
    let info = rikaTubePath(pts, t => wf(t) + 1.3);
    ctx.fillStyle = S.hairShade; ctx.fill();
    // 亮面（往左上偏）
    info = rikaTubePath(pts.map(p => [p[0] - 1.5, p[1] - 1.2]), wf);
    ctx.fillStyle = S.hair; ctx.fill();
    // 圆头收口
    ctx.beginPath();
    ctx.arc(info.end[0] - 1.5, info.end[1] - 1.2, info.w, 0, 6.2832);
    ctx.fillStyle = S.hair; ctx.fill();
    // 黑斑
    if (spots) {
      for (let i = 0; i < 5; i++) {
        const t = 0.12 + i * 0.19;
        const idx = Math.round(t * (pts.length - 1));
        const p = pts[idx], q = pts[Math.min(pts.length - 1, idx + 1)];
        const ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
        ctx.save();
        ctx.translate(p[0] - 1, p[1] - 1); ctx.rotate(ang);
        ctx.fillStyle = hexA(S.spot, 0.92);
        ctx.beginPath();
        ctx.ellipse(0, 0, 1.7 + wf(t) * 0.2, 1.3 + wf(t) * 0.16, 0, 0, 6.2832);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // 颅顶生出的七根：向外拱起、再垂落（只保留拱成皇冠的这一层）
  const CROWN = [
    [[-26, -292], [-58, -332], [-96, -314], [-108, -228], 11, 6.4, 0.1],
    [[-18, -295], [-46, -340], [-82, -330], [-90, -244], 11, 6.4, 0.7],
    [[-9, -297], [-26, -346], [-56, -346], [-62, -260], 11.5, 6.8, 1.4],
    [[0, -298], [-2, -352], [-24, -354], [-28, -270], 11.5, 6.8, 2.1],
    [[9, -297], [18, -352], [42, -350], [48, -266], 11.5, 6.8, 2.8],
    [[18, -295], [38, -344], [72, -334], [80, -250], 11, 6.4, 3.5],
    [[26, -292], [54, -328], [90, -312], [102, -224], 11, 6.4, 4.2],
  ];
  for (const C of CROWN) tentacle(C[0], C[1], C[2], C[3], C[4], C[5], C[6], true);
  ctx.restore();                  // 离开触须的俯身坐标系

  /* ---------- ③ 下半身：黑色蛇身 ---------- */
  const snakeSpine = [
    [-2, -146], [4, -118], [18, -92], [38, -68], [62, -48],
    [78, -24], [70, -6], [44, 2], [12, 4], [-22, 0], [-52, -12], [-68, -34],
  ];
  const spine = rikaCR(snakeSpine, 48);
  const snakeW = t => rikaLerp(27, 4, Math.pow(t, 0.52));
  rikaTubePath(spine, t => snakeW(t) + 1.6);
  ctx.fillStyle = S.snakeDeep; ctx.fill();
  rikaTubePath(spine, snakeW);
  ctx.fillStyle = S.snake; ctx.fill();
  rikaTubePath(spine.map(p => [p[0] - 2.6, p[1] - 3.4]), t => rikaLerp(10, 1.6, Math.pow(t, 0.6)));
  ctx.fillStyle = hexA(S.snakeHi, 0.5); ctx.fill();
  for (let i = 3; i < spine.length - 4; i += 5) {
    const p = spine[i], q = spine[i + 1];
    const ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const w = snakeW(i / (spine.length - 1));
    ctx.save();
    ctx.translate(p[0], p[1]); ctx.rotate(ang);
    ctx.fillStyle = hexA('#000000', 0.38);
    ctx.fillRect(-1.5, -w * 0.92, 3, w * 1.84);
    ctx.restore();
  }
  const tip = spine[spine.length - 1];
  ctx.beginPath();
  ctx.moveTo(tip[0], tip[1] - 4);
  ctx.quadraticCurveTo(tip[0] - 15, tip[1] - 13, tip[0] - 28, tip[1] - 30);
  ctx.quadraticCurveTo(tip[0] - 13, tip[1] - 2, tip[0], tip[1] + 4);
  ctx.closePath();
  ctx.fillStyle = S.snakeDeep; ctx.fill();

  ctx.save(); rikaBow();          // 躯干 / 手臂 / 头 一起俯
  /* ---------- ④ 躯干：灰白人形 + 外露肋骨 ---------- */
  const torso = () => {
    ctx.beginPath();
    ctx.moveTo(-34, -202);
    ctx.bezierCurveTo(-37, -186, -30, -170, -25, -156);
    ctx.bezierCurveTo(-22, -147, -20, -142, -16, -136);
    ctx.lineTo(16, -136);
    ctx.bezierCurveTo(20, -142, 22, -147, 25, -156);
    ctx.bezierCurveTo(30, -170, 37, -186, 34, -202);
    ctx.bezierCurveTo(25, -210, -25, -210, -34, -202);
    ctx.closePath();
  };
  ctx.beginPath(); torso(); ctx.fillStyle = S.skin; ctx.fill();
  ctx.save();
  ctx.beginPath(); torso(); ctx.clip();
  ctx.fillStyle = S.skinDark; ctx.fillRect(-40, -212, 18, 90);
  ctx.fillStyle = hexA('#ffffff', 0.07); ctx.fillRect(13, -212, 18, 90);
  // 肋骨：一根胸骨 + 四对弯肋（细线，压得很淡）
  ctx.strokeStyle = hexA(S.skinDeep, 0.42);
  ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -204); ctx.lineTo(0, -150); ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const y = -198 + i * 13;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(s * 17, y + 1.5, s * (27 - i * 2), y + 9);
      ctx.stroke();
    }
  }
  // 腰腹过渡到黑蛇身
  ctx.fillStyle = hexA(S.snake, 0.5); ctx.fillRect(-36, -152, 72, 15);
  ctx.fillStyle = hexA(S.snake, 0.87); ctx.fillRect(-36, -142, 72, 10);
  ctx.restore();

  /* ---------- ⑤ 手臂 ---------- */
  function arm(side, up, fore, claw, back) {
    const sk = back ? S.skinShade : S.skin;
    const skd = back ? S.skinDeep : S.skinDark;
    ctx.save();
    ctx.translate(side * 31, -196);
    ctx.rotate(-side * up);
    ctx.beginPath(); ctx.arc(0, 0, 10.5, 0, 6.2832); ctx.fillStyle = sk; ctx.fill();
    ctx.beginPath(); ctx.rect(-9.5, -4, 19, 56); ctx.fillStyle = sk; ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.rect(-9.5, -4, 19, 56); ctx.clip();
    ctx.fillStyle = skd; ctx.fillRect(side > 0 ? -9.5 : 0, -4, 9.5, 56);
    ctx.fillStyle = hexA('#ffffff', 0.06); ctx.fillRect(side > 0 ? 1.5 : -7.5, -4, 4.5, 56);
    ctx.restore();
    ctx.translate(0, 52);
    ctx.rotate(-side * fore);
    ctx.beginPath(); ctx.arc(0, 0, 7.2, 0, 6.2832); ctx.fillStyle = skd; ctx.fill();
    ctx.beginPath(); ctx.rect(-7.4, -3, 14.8, 48); ctx.fillStyle = sk; ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.rect(-7.4, -3, 14.8, 48); ctx.clip();
    ctx.fillStyle = skd; ctx.fillRect(side > 0 ? -7.4 : 0, -3, 7.4, 48);
    ctx.restore();
    // 掌
    ctx.translate(0, 46);
    ctx.beginPath(); ctx.rect(-9, 0, 18, 14); ctx.fillStyle = sk; ctx.fill();
    ctx.fillStyle = skd; ctx.fillRect(side > 0 ? -9 : 0, 0, 9, 14);
    // 四根长指
    ctx.translate(0, 12);
    const curl = 0.3 + claw * 0.9;
    for (let i = 0; i < 4; i++) {
      const a = (i - 1.5) * (0.24 + curl * 0.34);
      ctx.save();
      ctx.rotate(-a);
      ctx.beginPath();
      ctx.moveTo(-2.6, 0);
      ctx.lineTo(2.6, 0);
      ctx.lineTo(1.2, 23 + curl * 7);
      ctx.lineTo(-1.2, 23 + curl * 7);
      ctx.closePath();
      ctx.fillStyle = i < 2 ? S.clawDark : S.claw;
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  arm(-1, st.armL, st.foreL, st.claw, true);

  /* ---------- ⑥ 颈 + 头 ---------- */
  ctx.fillStyle = S.skinDark;
  ctx.fillRect(-11, -228, 22, 24);
  ctx.fillStyle = hexA('#000000', 0.28);
  ctx.beginPath(); ctx.ellipse(0, -254, 42, 50, 0, 0, 6.2832); ctx.fill();
  ctx.save();
  ctx.translate(0, -258);
  ctx.rotate(st.headTilt || 0);

  // 竖槽脑壳：上圆下收的一整块，没有任何五官
  const headPath = () => {
    ctx.beginPath();
    ctx.moveTo(0, -44);
    ctx.bezierCurveTo(-25, -44, -35, -26, -34, -2);
    ctx.bezierCurveTo(-33, 22, -22, 40, 0, 44);
    ctx.bezierCurveTo(22, 40, 33, 22, 34, -2);
    ctx.bezierCurveTo(35, -26, 25, -44, 0, -44);
    ctx.closePath();
  };
  ctx.beginPath(); headPath(); ctx.fillStyle = S.skin; ctx.fill();
  const sg = ctx.createLinearGradient(0, -46, 0, 46);
  sg.addColorStop(0, 'rgba(0,0,0,.14)');
  sg.addColorStop(0.42, 'rgba(0,0,0,0)');
  sg.addColorStop(1, 'rgba(0,0,0,.2)');
  ctx.beginPath(); headPath(); ctx.fillStyle = sg; ctx.fill();
  // 竖槽：五道
  ctx.save();
  ctx.beginPath(); headPath(); ctx.clip();
  ctx.fillStyle = hexA(S.skinDeep, 0.30);
  for (let i = 0; i < 5; i++) {
    const x = -22 + i * 11;
    const h = i === 2 ? 30 : 34 - Math.abs(i - 2) * 3;
    ctx.fillRect(x - 1.3, -44, 2.6, h);
  }
  ctx.restore();

  // 大嘴：整张下半脸都是嘴（不是一条缝），张口时下缘继续往下坠
  const jaw = clamp(st.jaw, 0, 1.25);
  const mTop = -2;                              // 上缘大致在脸的中线
  const mBot = 38 + jaw * 12;                   // 下缘贴着下巴
  const mw = 23 + jaw * 8;                      // 静止时就占满下半脸的宽度
  const mouthPath = () => {
    ctx.beginPath();
    ctx.moveTo(-mw, mTop);
    ctx.quadraticCurveTo(0, mTop + 5, mw, mTop);            // 上缘微微下凹
    ctx.bezierCurveTo(mw * 1.01, mTop + (mBot - mTop) * 0.62, mw * 0.74, mBot, 0, mBot);
    ctx.bezierCurveTo(-mw * 0.74, mBot, -mw * 1.01, mTop + (mBot - mTop) * 0.62, -mw, mTop);
    ctx.closePath();
  };
  ctx.beginPath(); mouthPath(); ctx.fillStyle = S.mouthDeep; ctx.fill();
  ctx.save();
  ctx.beginPath(); mouthPath(); ctx.clip();
  const mg = ctx.createLinearGradient(0, mTop, 0, mBot);
  mg.addColorStop(0, '#3a1220');
  mg.addColorStop(0.45, S.mouth);
  mg.addColorStop(1, '#080205');
  ctx.fillStyle = mg;
  ctx.fillRect(-mw - 3, mTop - 3, mw * 2 + 6, mBot - mTop + 6);
  // 沿口缘一圈细针牙：上排沿上缘、下排沿下缘弧线
  ctx.fillStyle = S.teeth;
  const TN = 9;
  for (let i = 0; i < TN; i++) {
    const u = i / (TN - 1);
    const x = -mw * 0.94 + u * mw * 1.88;
    const len = (6 + jaw * 11) * (1 - Math.abs(x) / (mw * 1.25) * 0.32);
    // 上排：从上缘往下扎
    const yT = mTop + 1 + Math.abs(x) / mw * 4;
    ctx.beginPath();
    ctx.moveTo(x - 1.2, yT - 1); ctx.lineTo(x + 1.2, yT - 1); ctx.lineTo(x, yT + len);
    ctx.closePath(); ctx.fill();
    // 下排：沿下颌弧线往上扎
    const t = Math.abs(x) / mw;
    const yB = mBot - 1 - t * t * 12;
    ctx.beginPath();
    ctx.moveTo(x - 1.2, yB + 1); ctx.lineTo(x + 1.2, yB + 1); ctx.lineTo(x, yB - len * 0.9);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  /* ---------- ⑦ 额头圆眼：只在释放激光时睁开（有眼白，红瞳） ---------- */
  const eo = clamp(st.eye, 0, 1);
  if (eo > 0.02) {
    const ey = -23, r = 2 + eo * 15;
    // 眼眶：一层暗底，让眼白有边
    ctx.beginPath(); ctx.arc(0, ey, r + 1.6, 0, 6.2832);
    ctx.fillStyle = '#14060a'; ctx.fill();
    if (eo > 0.2) {
      ctx.save();
      ctx.beginPath(); ctx.arc(0, ey, r, 0, 6.2832); ctx.clip();
      // 眼白
      ctx.fillStyle = '#f1eff5';
      ctx.beginPath(); ctx.arc(0, ey, r, 0, 6.2832); ctx.fill();
      // 上眼睑的一点阴影，眼球才不是一块死白
      const lid = ctx.createLinearGradient(0, ey - r, 0, ey + r * 0.2);
      lid.addColorStop(0, 'rgba(0,0,0,.35)');
      lid.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lid;
      ctx.beginPath(); ctx.arc(0, ey, r, 0, 6.2832); ctx.fill();
      // 红瞳：外圈暗红 + 内圈亮红 + 高光
      ctx.fillStyle = '#a01018';
      ctx.beginPath(); ctx.arc(0, ey, r * 0.58, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#e02330';
      ctx.beginPath(); ctx.arc(0, ey, r * 0.46, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#ff5a5a';
      ctx.beginPath(); ctx.arc(0, ey, r * 0.22, 0, 6.2832); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      ctx.beginPath(); ctx.arc(-r * 0.26, ey - r * 0.3, r * 0.17, 0, 6.2832); ctx.fill();
      ctx.restore();
    }
    const eg = ctx.createRadialGradient(0, ey, 1, 0, ey, 34);
    eg.addColorStop(0, hexA('#e02330', 0.40 * eo));
    eg.addColorStop(1, hexA('#e02330', 0));
    ctx.fillStyle = eg;
    ctx.beginPath(); ctx.arc(0, ey, 34, 0, 6.2832); ctx.fill();
  }
  ctx.restore();   // 头部坐标系结束

  /* ---------- ⑧ 右手（近处） ---------- */
  arm(1, st.armR, st.foreR, st.claw, false);

  /* ---------- ⑨ 口部激光 ---------- */
  if (st.beam > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const by = -238;
    const rr = 38 * st.beam;
    const g2 = ctx.createRadialGradient(0, by, 2, 0, by, rr);
    g2.addColorStop(0, 'rgba(255,255,255,' + (0.9 * st.beam) + ')');
    g2.addColorStop(0.3, hexA(S.accent, 0.72 * st.beam));
    g2.addColorStop(1, hexA(S.accent, 0));
    ctx.fillStyle = g2;
    ctx.beginPath(); ctx.arc(0, by, rr, 0, 6.2832); ctx.fill();
    ctx.restore();
  }

  ctx.restore();                  // 离开上身的俯身坐标系
  /* ---------- ⑩ 咒力浮尘 ---------- */
  if (st.motes) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) {
      const ph = tp * 0.7 + i * 1.31;
      const px = Math.sin(ph) * 92;
      const py = -70 - ((tp * 18 + i * 32) % 240);
      const s2 = 1.6 + (i % 3);
      ctx.fillStyle = hexA(S.accent, 0.3 + 0.22 * Math.sin(ph * 2.3));
      ctx.fillRect(px, py, s2, s2);
    }
    ctx.restore();
  }

  ctx.restore();
}

/* ================= 里香 · 动画状态机
   —— 这段是要搬进游戏的部分：外部只给 dt，它吐出 st
   状态：phantom（虚影漂浮）/ guard（挡伤：显形→嘶吼→消散）/ beam（纯爱炮）
   ============================================================================ */
// 状态机做成工厂：A / B 两侧各持一份。
// 原来只有全局单例，敌方乙骨一旦开炮就会把「我方的里香」切到 beam 状态，
// 而敌方自己又从来没有被绘制过 —— 于是 AI 的乙骨背后永远是空的。
function rikaPhantomOpacity(f) { return f.shieldReady ? 0.80 : 0.40; }
function makeRikaAnim() {
  return {
  state: 'phantom',
  t: 0,          // 当前状态已播放时间（秒）
  clock: 0,      // 全局时钟
  loop: false,   // 三态连播
  phantomAlpha: 0.80,
  beamCharge: 0.62,      // 蓄力时长（秒）—— 由 yutaFireF 按 YUTA_CANNON_CHARGE 传入
  beamHold: 1.75,        // 喷射时长（秒）—— 由 yutaFireF 按 PURITY_DUR 传入
  beamBow: 1.45,         // 开炮时的上身俯角 —— 由 yutaCannon 按「炮口高度」反解后传入
  phase: '',
  st: null,

  set(state) {
    this.state = state;
    this.t = 0;
  },
  // 纯爱炮：蓄力与喷射两段时长跟游戏本体对齐；bow 让嘴的高度对齐冲击波的炮口高度
  startBeam(charge, hold, bow) {
    this.beamCharge = charge;
    this.beamHold = hold;
    if (bow !== undefined && isFinite(bow)) this.beamBow = bow;
    this.set('beam');
  },
  reset() {
    this.state = 'phantom';
    this.t = 0;
    this.clock = 0;
    this.loop = false;
    this.phantomAlpha = 0.80;
    this.beamCharge = 0.62;
    this.beamHold = 1.75;
    this.beamBow = 1.45;
    // st 也要回到起点：炮口位置（rikaMouthWorldOf）读的就是 st，不能带着上一局最后一帧的姿态进新局。
    // dt=0 只重算、不推进时钟。
    this.st = this.update(0);
  },

  update(dt) {
    this.t += dt;
    this.clock += dt;
    const c = this.clock, T = this.t;
    const st = {
      alpha: this.phantomAlpha, face: 1, bob: 0, lean: 0, headTilt: 0,
      jaw: 0.14, armL: 0.10, armR: 0.10, foreL: 0.22, foreR: 0.22, bow: 0,
      claw: 0.28, hairSway: 0, tailPhase: c * 1.6, glow: 0.10,
      eye: 0, beam: 0, shakeX: 0, motes: true, lunge: 0,
    };

    /* ---------- 虚影漂浮 ---------- */
    if (this.state === 'phantom') {
      st.bob = Math.sin(c * 1.7) * 7;
      st.lean = Math.sin(c * 0.9) * 0.018;
      st.headTilt = Math.sin(c * 1.3 + 0.6) * 0.035;
      st.jaw = 0.15 + Math.sin(c * 1.9) * 0.05;
      st.armL = 0.10 + Math.sin(c * 1.5) * 0.07;
      st.armR = 0.10 + Math.cos(c * 1.5) * 0.07;
      st.foreL = 0.22 + Math.sin(c * 1.2) * 0.06;
      st.foreR = 0.22 + Math.cos(c * 1.2) * 0.06;
      st.claw = 0.26;
      st.hairSway = Math.sin(c * 1.1) * 2.4;
      st.glow = 0.12;
      this.phase = '<em>虚影</em>　半透明漂浮，慢速呼吸 + 发丝摆动';
    }

    /* ---------- 挡伤：显形 → 嘶吼 → 消散 ---------- */
    else if (this.state === 'guard') {
      const MAT = 0.12, ROAR1 = 0.84, GONE = 1.16;
      if (T < MAT) {                                   // ① 显形
        const p = T / MAT;
        st.alpha = rikaLerp(this.phantomAlpha, 1, rikaEase(p));
        st.glow = rikaLerp(0.12, 1.2, p);
        st.jaw = rikaLerp(0.15, 0.26, p);
        st.armL = st.armR = rikaLerp(0.10, 0.55, p);
        st.foreL = st.foreR = rikaLerp(0.22, 0.75, p);
        this.phase = '<em>① 显形</em>　0.12 秒从虚影凝实';
      } else if (T < ROAR1) {                          // ② 嘶吼
        const p = clamp((T - MAT) / 0.24, 0, 1);
        const hold = T > 0.36;
        st.alpha = 1;
        st.jaw = rikaLerp(0.24, 1.05, rikaEase(p)) + (hold ? Math.sin(c * 46) * 0.06 : 0);
        st.lean = -0.05 - 0.06 * p;
        st.headTilt = -0.10 * p + (hold ? Math.sin(c * 40) * 0.02 : 0);
        st.armL = st.armR = rikaLerp(0.55, 1.55, rikaEase(p));
        st.foreL = st.foreR = rikaLerp(0.75, 0.50, rikaEase(p));
        st.claw = 0.95;
        st.glow = 1.2 + (hold ? Math.sin(c * 30) * 0.12 : 0);
        st.shakeX = hold ? Math.sin(c * 62) * 3.2 : 0;
        this.phase = '<em>② 嘶吼</em>　双臂张到最开、巨口全开、光晕炸亮';
      } else if (T < GONE) {                           // ③ 消散
        const p = (T - ROAR1) / (GONE - ROAR1);
        st.alpha = 1 - rikaEase(p);
        st.jaw = rikaLerp(1.05, 0.15, p);
        st.lean = -0.11 * (1 - p);
        st.armL = st.armR = rikaLerp(1.55, 0.10, p);
        st.foreL = st.foreR = rikaLerp(0.5, 0.22, p);
        st.glow = rikaLerp(1.2, 0, p);
        st.bob = -16 * p;
        st.hairSway = 4 * p;
        this.phase = '<em>③ 消散</em>　0.32 秒化回虚影';
      } else {
        this.set('phantom');
      }
    }

    /* ---------- 纯爱炮：蓄力 → 发射 → 喷射 → 收势 ---------- */
    else if (this.state === 'beam') {
      const CH1 = this.beamCharge || 0.62;
      const FI1 = CH1 + 0.26;
      const EN = FI1 + (this.beamHold || 1.75);
      // 开炮俯角：把嘴压到「冲击波炮口」的高度（由调用方反解）。没有传入时退回 1.45。
      const BW = (this.beamBow !== undefined && isFinite(this.beamBow)) ? this.beamBow : 1.45;
      st.alpha = 1;
      if (T < CH1) {                                   // ① 蓄力
        const p = T / CH1;
        st.jaw = rikaLerp(0.15, 0.85, rikaEase(p));
        st.eye = clamp((p - 0.35) / 0.65, 0, 1);
        st.lean = 0.05 * Math.sin(Math.PI * clamp(p, 0, 1));   // 前后轻晃，两端归零：开炮那一帧才不会把嘴带偏
        st.bob = -8 * (1 - rikaEase(p));             // 蓄力末段把浮沉收干净：开炮瞬间嘴的高度才是准的
        st.bow = BW * rikaEase(p);                   // 蓄力时一路压低身子
        st.lunge = rikaEase(p);                      // 蓄力末段已经扑到位：开炮那一帧的嘴位就是最终炮位
        st.armL = st.armR = rikaLerp(0.1, 2.25, rikaEase(p));
        st.foreL = st.foreR = rikaLerp(0.22, 0.35, rikaEase(p));
        st.claw = 0.85;
        st.glow = rikaLerp(0.35, 1.7, p);
        st.beam = p * 0.22;
        st.headTilt = -0.08 * p;
        this.phase = '<em>① 蓄力</em>　双臂高举、咒力汇聚';
      } else if (T < FI1) {                            // ② 发射
        const p = (T - CH1) / (FI1 - CH1);
        st.jaw = rikaLerp(0.85, 1.25, p);
        st.lean = 0;                                 // 归零：lean 会带着嘴偏一两个像素，开炮这一下要准
        st.bob = 0;                                  // 发射：整个上身俯到最低，嘴钉在炮口高度
        st.bow = BW;
        st.lunge = 1;                                // 前扑到位：嘴越过乙骨的身位
        st.armL = st.armR = rikaLerp(2.25, 1.65, rikaEase(p));
        st.foreL = st.foreR = rikaLerp(0.35, 0.95, p);
        st.glow = 1.7;
        st.beam = rikaLerp(0.22, 1, p);
        st.eye = 1;
        this.phase = '<em>② 发射</em>　身体前压、巨口全开';
      } else if (T < EN) {                             // ③ 喷射
        st.jaw = 1.25;
        st.lean = 0;                                   // 同上：喷射期间不许嘴上下漂
        st.bow = BW + Math.sin(c * 44) * 0.006;       // 俯着身持续喷射（只留极轻的颤动）
        st.lunge = 1;
        st.bob = 0;
        st.headTilt = Math.cos(c * 45) * 0.012;
        st.armL = st.armR = 1.65;
        st.foreL = st.foreR = 0.95;
        st.claw = 0.95;
        st.glow = 1.7 + Math.sin(c * 40) * 0.15;
        st.beam = 1;
        st.eye = 1;
        st.shakeX = Math.sin(c * 58) * 2.2;
        this.phase = '<em>③ 喷射</em>　纯爱炮持续输出';
      } else {                                         // ④ 收势
        const p = clamp((T - EN) / 0.45, 0, 1);
        st.alpha = rikaLerp(1, this.phantomAlpha, p);
        st.jaw = rikaLerp(1.25, 0.15, p);
        st.bow = BW * (1 - p);                       // 直回身子
        st.lunge = 1 - p;
        st.bob = 0;
        st.armL = st.armR = rikaLerp(1.65, 0.10, p);
        st.foreL = st.foreR = rikaLerp(0.95, 0.22, p);
        st.glow = rikaLerp(1.7, 0.12, p);
        st.beam = rikaLerp(1, 0, p);
        st.eye = 1 - clamp(p * 1.8, 0, 1);      // 竖眼先闭上，再收势
        this.phase = '<em>④ 收势</em>　竖眼闭合，回到虚影';
        if (p >= 1) this.set('phantom');
      }
    }

    // 虚影态的整体透明度跟着滑杆走
    if (this.state === 'phantom') st.alpha = this.phantomAlpha;
    this.st = st;
    return st;
  },
  };
}
// 我方（A 侧）沿用原名 rikaAnim —— 故事模式与原来的调用点完全一致
let rikaAnim = makeRikaAnim();
// 敌方（B 侧）：乱斗里 AI 的乙骨也要有自己的里香
let rikaAnimB = makeRikaAnim();
function rikaAnimOf(f) { return (brawl() && f === B) ? rikaAnimB : rikaAnim; }
rikaAnim.st = rikaAnim.update(0);
rikaAnimB.st = rikaAnimB.update(0);
// ================= 终结技 · 纯爱大炮 =================
// 与「幻兽琥珀冲击波」同一套锥形光束 + 电弧丝，换成里香与乙骨的青白配色
function drawPurityBeam(b) {
  if (!b) return;
  const g = beamGeomOf(b);
  const eye = rikaWorkshopEye(b.owner, b.y);
  if (eye) {
    // 只把光束近端接到眼睛；远端和对波截断点仍是原来的位置。
    g.x0 = eye.x;
    g.len = Math.max(0, (g.x1 - g.x0) * g.dir);
    if (!g.len) return;
  }
  const f = 0.92 + rnd() * 0.08;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';
  // ① 外泛光
  beamConePath(g, 0);
  ctx.fillStyle = beamGrad(g, g.rf, [
    [0, 'rgba(70,20,140,0)'],
    [0.30, 'rgba(150,90,255,' + (0.34 * f) + ')'],
    [0.5, 'rgba(205,160,255,' + (0.48 * f) + ')'],
    [0.70, 'rgba(150,90,255,' + (0.34 * f) + ')'],
    [1, 'rgba(70,20,140,0)'],
  ]);
  ctx.fill();
  // ② 白热本体
  beamConePath(g, 0.50);
  ctx.fillStyle = beamGrad(g, g.rf * 0.52, [
    [0, 'rgba(255,255,255,0)'],
    [0.18, 'rgba(238,224,255,' + (0.68 * f) + ')'],
    [0.30, 'rgba(255,250,255,' + f + ')'],
    [0.70, 'rgba(255,250,255,' + f + ')'],
    [0.82, 'rgba(238,224,255,' + (0.68 * f) + ')'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  ctx.fill();
  // ③ 沿程的青色电弧丝
  ctx.globalCompositeOperation = 'source-over';
  ctx.save();
  beamConePath(g, 0.03);
  ctx.clip();
  for (let i = 0; i < 14; i++) {
    const seed = i * 5.13;
    const u = stormNoise(seed) * 2 - 1;
    const N = 10;
    ctx.strokeStyle = 'rgba(160,110,240,' + (0.20 + stormNoise(seed + 5.5) * 0.26).toFixed(2) + ')';
    ctx.lineWidth = 1.6 + stormNoise(seed + 2.2) * 3.4;
    ctx.beginPath();
    for (let j = 0; j <= N; j++) {
      const k = j / N;
      const jit = (stormNoise(Math.floor(g.t / 2) * 3.1 + seed + j * 1.7) * 2 - 1) * 0.11;
      const uu = u * 0.92 + jit + u * k * 0.10;
      const r = g.rn + (g.rf - g.rn) * k;
      const x = g.x0 + g.dir * g.len * k, yy = g.y + uu * r;
      if (j === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // 推进的脉冲环
  for (let i = 0; i < 6; i++) {
    const k = ((g.t * 0.026 + i / 6) % 1);
    const x = g.x0 + g.dir * g.len * k;
    const r = (g.rn + (g.rf - g.rn) * k);
    ctx.strokeStyle = 'rgba(170,120,250,' + (0.32 * (1 - k)).toFixed(3) + ')';
    ctx.lineWidth = 4.5 * (1 - k * 0.6);
    ctx.beginPath();
    ctx.ellipse(x, g.y, 8 + 22 * k, r, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // ④ 白色亮丝
  ctx.globalCompositeOperation = 'lighter';
  ctx.save();
  beamConePath(g, 0.03);
  ctx.clip();
  for (let i = 0; i < 10; i++) {
    const seed = 200 + i * 6.2;
    const u = stormNoise(seed) * 2 - 1;
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 + stormNoise(seed + 3.1) * 0.45).toFixed(2) + ')';
    ctx.lineWidth = 1.2 + stormNoise(seed + 2.2) * 1.8;
    ctx.beginPath();
    const N = 10;
    for (let j = 0; j <= N; j++) {
      const k = j / N;
      const jit = (stormNoise(Math.floor(g.t / 2) * 4.7 + seed + j * 2.1) * 2 - 1) * 0.10;
      const uu = u * 0.9 + jit + u * k * 0.1;
      const r = g.rn + (g.rf - g.rn) * k;
      const x = g.x0 + g.dir * g.len * k, yy = g.y + uu * r;
      if (j === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
  // ⑤ 炮口光斑
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const open = Math.min(1, g.t / 12);
  const core = ctx.createRadialGradient(g.x0, g.y, 0, g.x0, g.y, 60 * open + 6);
  core.addColorStop(0, 'rgba(255,255,255,.95)');
  core.addColorStop(0.35, 'rgba(224,190,255,.6)');
  core.addColorStop(1, 'rgba(140,90,240,0)');
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(g.x0, g.y, 60 * open + 6, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 4; i++) {
    const rr = (16 + i * 22) * open;
    ctx.strokeStyle = 'rgba(238,224,255,' + (0.5 - i * 0.1) + ')';
    ctx.lineWidth = 2.4 - i * 0.4;
    ctx.beginPath(); ctx.ellipse(g.x0 - g.dir * i * 12, g.y, rr * 0.35, rr, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}
