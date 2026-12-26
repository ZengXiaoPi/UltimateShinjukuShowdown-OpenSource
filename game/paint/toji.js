// 链环贴图：和「伏黑惠召唤魔虚罗」那条锁链完全同一套画法 ——
// 长方形链环「□」与线性链结「−」交替、金属渐变（见 drawMahoIntroC 里的 metalGrad /
// metalRing / metalBar）。那边是一条十来节的短链，可以逐节现算渐变；
// 万里锁最长 1400px、约 200 节，每节新建 CanvasGradient 在手机上就是几毫秒。
// 所以这里把两种链环各烘一张小贴图，之后沿曲线一节一节 drawImage（200 次小图，<0.5ms）。
const TOJI_LINK = { pitch: 6.8, size: 10 };      // pitch 与召唤场景的链节间距一致
let TOJI_LINK_TEX = null;
function tojiLinkTex() {
  if (TOJI_LINK_TEX) return TOJI_LINK_TEX;
  const SS = 2, S = TOJI_LINK.size;             // 2 倍图，放大屏也不糊
  const mk = (draw) => {
    const c2 = document.createElement('canvas');
    c2.width = S * SS; c2.height = S * SS;
    const b = c2.getContext('2d');
    b.scale(SS, SS); b.translate(S / 2, S / 2);
    draw(b);
    return c2;
  };
  // 金属渐变：横向明暗拉开，做出金属反光（与召唤场景的 metalGrad 同参）
  const metalGrad = (c, r) => {
    const g = c.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, 'rgba(244,248,255,.98)');
    g.addColorStop(.32, 'rgba(202,208,224,.96)');
    g.addColorStop(.55, 'rgba(120,126,144,.96)');
    g.addColorStop(.80, 'rgba(180,186,204,.96)');
    g.addColorStop(1, 'rgba(96,102,120,.96)');
    return g;
  };
  const roundRectPath = (c, x, y, w, h, r) => {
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
  };
  // 长方形链环「□」
  const ring = mk((c) => {
    c.lineWidth = 1.7;
    c.strokeStyle = metalGrad(c, 3.45);
    roundRectPath(c, -3.5, -2.45, 7, 4.9, 0.6); c.stroke();
    // 内侧暗边：让链结「厚」起来
    c.strokeStyle = 'rgba(34,36,48,.45)';
    c.lineWidth = .5;
    roundRectPath(c, -2.65, -1.6, 5.3, 3.2, 0.45); c.stroke();
  });
  // 线性链结「−」
  const bar = mk((c) => {
    c.lineWidth = 1.7; c.lineCap = 'round';
    c.strokeStyle = metalGrad(c, 1.7);
    c.beginPath(); c.moveTo(-2.7, 0); c.lineTo(2.7, 0); c.stroke();
  });
  TOJI_LINK_TEX = { ring, bar, w: S, h: S };
  return TOJI_LINK_TEX;
}
// 万里锁 · 锁链 + 勾头
// 链身：沿「手 → 钩头」的垂链线等距撒链环（□ / − 交替），整条只有一次折线 stroke + 一次逐节贴图
function drawTojiChain(p) {
  const o = (p.cast && p.cast.caster) || A || null;
  const dirx = p.dirX || (Math.sign(p.vx) || 1);
  const hook = p.phase === 'hook';
  // 手：勾中之后人已经瞬身贴脸，所以每帧都按「当前位置」取，不能用出生点
  const hx = o ? o.x + (o.facing || dirx) * 20 : p.x - dirx * 60;
  const hy = o ? o.y - o.h * 0.6 : p.y;
  const dx = p.x - hx, dy = p.y - hy;
  const len = Math.hypot(dx, dy);
  // 收索最后 6 帧淡出，免得整条链「啪」地凭空消失
  const fade = hook ? Math.min(1, (p.hookDur - p.hookT) / 6) : 1;
  if (fade <= 0.02) return;
  // 松垂：飞行时链子被钩头拖着往后下方坠；勾住后绷直，只留一点撞击后的余震
  const sag = hook
    ? 2 + Math.sin(p.hookT * 0.85) * 2.4 * Math.exp(-p.hookT / 5)
    : Math.min(52, 10 + len * 0.075);
  const tex = tojiLinkTex();
  const n = Math.max(2, Math.round(len / TOJI_LINK.pitch));
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push({
      x: hx + dx * t,
      y: hy + dy * t + Math.sin(Math.PI * t) * sag,
    });
  }
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // ① 链身暗芯：压住链孔里的背景，铁环才立得起来
  ctx.strokeStyle = 'rgba(8,10,18,.42)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
  // ② 链环：一节「□」一节「−」，交替扣过去
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[i + 1];
    ctx.save();
    ctx.translate((a.x + b.x) / 2, (a.y + b.y) / 2);
    ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
    ctx.drawImage(i % 2 ? tex.bar : tex.ring, -tex.w / 2, -tex.h / 2, tex.w, tex.h);
    ctx.restore();
  }
  // ③ 勾头：三爪铁钩 —— 飞行时张着钩，咬中后合拢钩进身体
  const ang = len < 0.5 ? 0 : Math.atan2(dy, dx);
  ctx.translate(p.x, p.y);
  ctx.rotate(ang);
  const steel = (r) => {
    const g = ctx.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, 'rgba(246,250,255,.98)');
    g.addColorStop(.45, 'rgba(196,202,218,.96)');
    g.addColorStop(1, 'rgba(110,116,134,.96)');
    return g;
  };
  // 尾环（链条扣进来的地方）
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(190,198,214,.95)';
  ctx.beginPath(); ctx.arc(-11, 0, 3.2, 0, 6.2832); ctx.stroke();
  // 柄
  ctx.lineWidth = 3.6; ctx.lineCap = 'round';
  ctx.strokeStyle = '#c8d0e2';
  ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(3.5, 0); ctx.stroke();
  // 三爪：k = -1 / 0 / +1，合拢时收进来
  const fl = hook ? 0.52 : 1;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = steel(6);
  ctx.beginPath();
  for (let k = -1; k <= 1; k++) {
    const sp = k * 8.6 * fl;
    ctx.moveTo(3, sp * 0.34);
    ctx.lineTo(12.5, sp);
    ctx.lineTo(8.6, sp * 1.55);
  }
  ctx.stroke();
  // 飞行时钩头后面拖一条白亮的速度线
  if (!hook) {
    ctx.strokeStyle = 'rgba(255,255,255,.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(-36, 0); ctx.stroke();
  }
  // 咬中那一下的白光
  if (hook && p.hookT < 5) {
    ctx.globalAlpha = fade * (1 - p.hookT / 5);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, 10 + p.hookT * 3.4, 0, 6.2832); ctx.fill();
  }
  ctx.restore();
}

const TOJI_SPEAR_SPIN = 26;     // 180° 转完用时（帧）
const TOJI_SPEAR_K = .20;       // 剪影高约 295px
let tojiSpearSil = null;
(function () {
  const im = new Image();
  im.onload = function () {
    const c = document.createElement('canvas');
    c.width = im.width; c.height = im.height;
    const g = c.getContext('2d');
    g.drawImage(im, 0, 0);
    g.globalCompositeOperation = 'source-in';   // 只保留 alpha，填成冷白 → 剪影
    g.fillStyle = '#dbe9ff';
    g.fillRect(0, 0, c.width, c.height);
    tojiSpearSil = c;
  };
  im.src = 'fx/toji_spear.png';
})();

// 暗场滤镜：独立一层，铺在背景之后、角色与地面杂物之前 —— 只压背景，不压人
function drawTojiSpearDark() {
  if (tojiSpearT <= 0) return;
  const f = TOJI_SPEAR_DUR - tojiSpearT;
  // 和白闪同一帧压下去，转完（26 帧）才开始散
  const dark = f < 26 ? .55 : clamp(.55 * (1 - (f - 26) / 22), 0, 1);
  if (dark <= 0.002) return;
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(3,5,9,' + dark.toFixed(3) + ')';
  ctx.fillRect(-120, -120, W + 240, H + 240);   // 外扩：镜头抖动/缩放时不留边
  ctx.restore();
}

function drawTojiSpearFx() {
  if (tojiSpearT <= 0 || !tojiSpearSil) return;
  const f = TOJI_SPEAR_DUR - tojiSpearT;

  const a = f < 3 ? f / 3
    : f < 34 ? 1
      : clamp(1 - (f - 34) / 26, 0, 1);
  if (a <= 0) return;

  const t = clamp(f / TOJI_SPEAR_SPIN, 0, 1);      // 180° 用 26 帧转完
  const spin = 1 - (1 - t) * (1 - t);
  const ang = spin * Math.PI;
  const cx = W / 2, cy = H / 2;
  const iw = tojiSpearSil.width, ih = tojiSpearSil.height;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 3; i >= 0; i--) {                 // 3 层残影 + 本体
    ctx.save();
    ctx.globalAlpha = i === 0 ? Math.min(1, a * 1.2) : a * .12 * (4 - i) / 3;
    ctx.translate(cx, cy);
    ctx.rotate(i === 0 ? ang : ang * (1 - i * .085));
    ctx.scale(TOJI_SPEAR_K, TOJI_SPEAR_K);
    ctx.drawImage(tojiSpearSil, -iw / 2, -ih / 2);
    ctx.restore();
  }
  // 中心一圈冷光，托一下剪影
  if (f < 20) {
    const k = Math.pow(clamp(1 - f / 20, 0, 1), 2);
    const rg = ctx.createRadialGradient(cx, cy, 10, cx, cy, 300);
    rg.addColorStop(0, 'rgba(200,225,255,' + (.20 * k).toFixed(3) + ')');
    rg.addColorStop(1, 'rgba(160,200,255,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

// 天逆鉾「结界刺穿」的破碎表现：玻璃碎屑 + 两道冲击环。
// 纯演出，不依赖场上是否真的立着领域 —— 不在领域里也照放一次。

function drawTbossGround() {
  const f = B;
  if (!f || !f.tb || f.hp <= 0) return;
  const t = f.tb;
  // —— 突进预警：固定在地面的红色带（不再跟着玩家的高度漂）——
  if (t.rush && t.rush.phase === 1) {
    const r = t.rush;
    const k = 1 - clamp(r.t / TBOSS.rushWind, 0, 1);
    // 长度 = 起手位置到地图边界（整张地图都是预警区），方向反过来就从另一边铺出去
    const span = r.reach || TBOSS.rushLen;
    const x0 = r.dir > 0 ? f.x : f.x - span;
    const y0 = GROUND - TBOSS.rushBand, h = TBOSS.rushBand + 10;
    ctx.save();
    // 底：半透明红
    const g = ctx.createLinearGradient(x0, 0, x0 + span, 0);
    g.addColorStop(0, 'rgba(255,40,52,.26)');
    g.addColorStop(0.75, 'rgba(255,40,52,.12)');
    g.addColorStop(1, 'rgba(255,40,52,.02)');
    ctx.fillStyle = g;
    ctx.fillRect(x0, y0, span, h);
    // 上下两条亮边
    ctx.strokeStyle = 'rgba(255,70,80,' + (0.35 + 0.55 * k).toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, y0); ctx.lineTo(x0 + span, y0);
    ctx.moveTo(x0, y0 + h); ctx.lineTo(x0 + span, y0 + h);
    ctx.stroke();
    // 起手侧：一道竖线（他要从这里冲出去）
    ctx.strokeStyle = 'rgba(255,90,96,' + (0.5 + 0.45 * k).toFixed(3) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(f.x, y0); ctx.lineTo(f.x, y0 + h);
    ctx.stroke();
    // 斜纹（随时间流动）
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y0, span, h); ctx.clip();
    ctx.strokeStyle = 'rgba(255,120,120,.22)';
    ctx.lineWidth = 10;
    const off = (frame * 3) % 60;
    for (let x = x0 - 60 + off; x < x0 + span + 60; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, y0 + h); ctx.lineTo(x + h, y0);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }
}
// ---- 绘制：世界层（红点 / 锁链 / 刀光 / 飞刀，压在人物之上）----
function drawTbossWorld() {
  const f = B;
  if (!f || !f.tb || f.hp <= 0) return;
  const t = f.tb;
  // —— 瞄准器：红点 + 收缩红圈 ——
  if (t.aim) {
    const a = t.aim;
    const ambush = a.kind === 'ambush';
    const total = ambush ? TBOSS.ambushAim : TBOSS.spearAim;
    const R0 = ambush ? TBOSS.ambushR0 : TBOSS.spearR0;
    const Rh = ambush ? TBOSS.ambushR : TBOSS.spearR;
    const cx = a.tx, cy = a.ty;
    ctx.save();
    if (a.t < total) {
      const k = clamp(a.t / total, 0, 1);
      const r = Math.max(Rh, R0 * (1 - k) + Rh * k);
      ctx.strokeStyle = 'rgba(255,58,72,' + (0.40 + 0.45 * k).toFixed(3) + ')';
      ctx.lineWidth = 2 + 3 * k;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.2832); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,90,90,.16)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, Math.max(Rh * 0.55, r * 0.62), 0, 6.2832); ctx.stroke();
    } else {
      const br = 1 + Math.sin(frame * 0.42) * 0.035;
      ctx.fillStyle = 'rgba(255,60,70,.10)';
      ctx.beginPath(); ctx.arc(cx, cy, Rh * br, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = 'rgba(255,72,82,.90)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, Rh * br, 0, 6.2832); ctx.stroke();
      const kk = clamp(a.lock / (ambush ? TBOSS.ambushLock : TBOSS.spearLock), 0, 1);
      ctx.strokeStyle = 'rgba(255,220,220,.9)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, Rh * br + 5, -1.5708, -1.5708 + 6.2832 * kk); ctx.stroke();
    }
    const pr = 5 + Math.sin(frame * 0.35) * 1.3;
    ctx.fillStyle = 'rgba(255,56,60,.95)';
    ctx.beginPath(); ctx.arc(cx, cy, pr, 0, 6.2832); ctx.fill();
    ctx.fillStyle = 'rgba(255,214,214,.92)';
    ctx.beginPath(); ctx.arc(cx, cy, pr * 0.42, 0, 6.2832); ctx.fill();
    ctx.restore();
  }
  // —— 万里锁预警：粗光带 + 流动虚线 + 手部亮环 + 箭头，一眼看出「这一条会被抓」——
  if (t.chainWind > 0) {
    const k = 1 - t.chainWind / TBOSS.chainWind;
    const dir = t.chainDir || f.facing || 1;
    const y = f.y - f.h * 0.6;
    const x0 = f.x + dir * 22;
    const x1 = dir > 0 ? duelRight(0) : 0;
    const len = Math.abs(x1 - x0);
    const pulse = 0.55 + 0.45 * Math.sin(frame * 0.4);
    const fade = 0.45 + 0.55 * k;
    ctx.save();
    // 1) 光带底：整条提亮（越接近出手越亮）
    const bandH = 16 + 10 * k;
    const gr = ctx.createLinearGradient(x0, 0, x1, 0);
    gr.addColorStop(0, 'rgba(255,70,84,' + (0.30 * fade).toFixed(3) + ')');
    gr.addColorStop(1, 'rgba(255,70,84,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(Math.min(x0, x1), y - bandH / 2, len, bandH);
    // 2) 流动虚线（顺着出手方向跑，读起来像锁链正在甩出）
    ctx.strokeStyle = 'rgba(255,120,130,' + (0.55 + 0.4 * k).toFixed(3) + ')';
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 12]);
    ctx.lineDashOffset = -frame * 8 * dir;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    // 3) 中线：细亮芯
    ctx.strokeStyle = 'rgba(255,236,238,' + (0.35 + 0.5 * k * pulse).toFixed(3) + ')';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    // 4) 手部亮环
    ctx.strokeStyle = 'rgba(255,90,100,' + (0.5 + 0.45 * k * pulse).toFixed(3) + ')';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x0, y, 13 + 6 * k, 0, 6.2832); ctx.stroke();
    // 5) 箭头：贴着带子往出手方向指
    const ax = x0 + dir * Math.min(len, 92);
    ctx.fillStyle = 'rgba(255,120,130,' + (0.45 + 0.45 * k).toFixed(3) + ')';
    ctx.beginPath();
    ctx.moveTo(ax + dir * 16, y);
    ctx.lineTo(ax, y - 9);
    ctx.lineTo(ax, y + 9);
    ctx.closePath(); ctx.fill();
    // 6) 文字
    ctx.fillStyle = 'rgba(255,170,178,' + (0.55 + 0.4 * k).toFixed(3) + ')';
    ctx.font = 'bold 13px "Microsoft YaHei", sans-serif';
    ctx.textAlign = dir > 0 ? 'left' : 'right';
    ctx.fillText('万 里 锁', x0 + dir * 34, y - 20);
    ctx.textAlign = 'left';
    ctx.restore();
  }
  // —— 万里锁 ——
  if (t.chain && !t.chain.tied) {
    const c = t.chain;
    drawTojiChain({
      cast: { caster: f, target: A }, phase: 'fly', dirX: c.dirX,
      x: c.x, y: c.y, vx: c.vx, vy: 0, hookT: 0, hookDur: 30,
    });
  }
  if (t.chain && t.chain.tied) {
    const c = t.chain;
    drawTojiChain({
      cast: { caster: f, target: A }, phase: 'hook', dirX: c.dirX,
      x: A ? A.x : c.x, y: A ? A.y - A.h * 0.55 : c.y, vx: c.vx, vy: 0,
      hookT: 0, hookDur: 30,
    });
  }
  // —— 突进刀光 ——
  for (const s of t.swings) {
    const k = s.t / s.dur;
    if (s.band) {
      // 噬魂突进：刀光严格关在预警带高度里 —— 看到多大就是打多大
      const a = Math.max(0, 1 - k);
      const y0 = s.y0, bh = s.h, cy = y0 + bh / 2;
      ctx.save();
      // 只做上下裁切（x 方向给足，别把刀光横向截断）
      ctx.beginPath(); ctx.rect(s.x - 600, y0, 1200, bh); ctx.clip();
      // 带身整条提亮：这一整条就是判定范围
      ctx.fillStyle = 'rgba(255,255,255,' + (0.10 + 0.20 * a).toFixed(3) + ')';
      ctx.fillRect(s.x - 600, y0, 1200, bh);
      ctx.strokeStyle = 'rgba(255,236,236,' + (0.18 + 0.52 * a).toFixed(3) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x - 600, y0 + 1); ctx.lineTo(s.x + 600, y0 + 1);
      ctx.moveTo(s.x - 600, y0 + bh - 1); ctx.lineTo(s.x + 600, y0 + bh - 1);
      ctx.stroke();
      // 三道斜切刀光（同宿傩「捌」的两头尖刀形，高度方向压满整条带）
      ctx.translate(s.x, cy);
      const L = Math.min(s.reach, 34 + 150 * Math.min(1, k * 2));
      for (let i = 0; i < 3; i++) {
        const ang = (s.dir > 0 ? -0.5 : Math.PI + 0.5) + (i - 1) * 0.62;
        ctx.save();
        ctx.rotate(ang);
        const lens = (hw, fill) => {
          ctx.beginPath();
          ctx.moveTo(-L, 0);
          ctx.quadraticCurveTo(0, -hw, L, 0);
          ctx.quadraticCurveTo(0, hw, -L, 0);
          ctx.fillStyle = fill;
          ctx.fill();
        };
        lens(13 * a + 2, 'rgba(255,150,120,' + (a * 0.34).toFixed(3) + ')');
        lens(6 * a + 1, 'rgba(255,255,255,' + (0.30 + a * 0.62).toFixed(3) + ')');
        ctx.strokeStyle = 'rgba(255,255,255,' + (a * 0.9).toFixed(3) + ')';
        ctx.lineWidth = 1 + a * 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-L * 1.04, 0); ctx.lineTo(L * 1.04, 0); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      continue;
    }
    ctx.save();
    ctx.globalAlpha = (1 - k) * 0.9;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 7 * (1 - k) + 1.5;
    ctx.beginPath();
    const a0 = s.dir > 0 ? -1.1 : Math.PI + 1.1;
    ctx.arc(s.x, s.y, Math.min(s.reach, 40 + 130 * k), a0 - 0.9 * s.dir, a0 + 0.9 * s.dir, s.dir < 0);
    ctx.stroke();
    // 内层亮芯
    ctx.globalAlpha = (1 - k) * 0.5;
    ctx.strokeStyle = '#ffd9d9';
    ctx.lineWidth = Math.max(1, 2.5 * (1 - k));
    ctx.stroke();
    ctx.restore();
  }
  // —— 投掷物 ——
  for (const s of t.shots) {
    ctx.save();
    if (s.kind === 'spear') {
      const ang = Math.atan2(s.vy, s.vx);
      ctx.translate(s.x, s.y);
      ctx.rotate(ang);
      ctx.fillStyle = '#e8ecf6';
      ctx.fillRect(-14, -1.8, 28, 3.6);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(12, -4.5); ctx.lineTo(12, 4.5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(207,214,230,.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-52, 0); ctx.stroke();
    } else {
      const ang = Math.atan2(s.vy, s.vx);
      ctx.translate(s.x, s.y);
      ctx.rotate(ang);
      // 拖影：往飞行反方向拖一截尾迹（战场底色偏浅，纯白刀身容易糊在背景里）
      ctx.strokeStyle = 'rgba(255,255,255,.45)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-10, 0); ctx.stroke();
      // 刀身：深色描边 + 浅色刃面
      ctx.fillStyle = 'rgba(52,46,54,.5)';
      ctx.fillRect(-14, -2.8, 28, 5.6);
      ctx.fillStyle = '#eef2fb';
      ctx.fillRect(-13, -1.5, 26, 3);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(21, 0); ctx.lineTo(9, -5); ctx.lineTo(9, 5); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

// ---- 绘制：暴君偷袭的「聚光灯」全场压暗 ----
// 不是真的去调亮度，而是在世界层之上盖一层「中心透明、往外渐黑」的径向渐变：
// 玩家站在光斑里，整座战场沉下去，红圈在光里一圈圈收拢 —— 三秒后落刀。
// 位置用世界坐标，画之前先换算成屏幕坐标（世界层相机只有水平平移，见主绘制里的
// translate(W/2 - HY_DUEL.camX, 0)），所以这里也只做一次 x 平移。
function drawTbossSpotlight() {
  const f = B;
  const t = f && f.tb;
  if (!t || !t.spot) return;
  // 打完了就立刻收灯：tbossTick 不再跑，状态会冻在这里，压暗会一直糊在结算画面上
  if (!BRAWL || BRAWL.phase !== 'fight') return;
  const s = t.spot;
  const k = clamp(s.a, 0, 1);
  if (k <= 0.002) return;
  const ox = hyDuelOn ? (W / 2 - HY_DUEL.camX) : 0;
  const cx = s.cx + ox;
  const cy = s.cy;
  const r = Math.max(48, s.r);
  const dim = TBOSS.ambushSpotDim * k;
  ctx.save();
  // 光斑内 0.94r 还是干净的，往外三倍半径处压到最暗
  // （径向渐变的最后一个 stop 会一直延伸到画布边缘，所以 fillRect 整屏也只在中心留洞）
  const g = ctx.createRadialGradient(cx, cy, r * 0.94, cx, cy, r * 3.2);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.16, 'rgba(0,0,0,' + (dim * 0.14).toFixed(3) + ')');
  g.addColorStop(0.44, 'rgba(0,0,0,' + (dim * 0.62).toFixed(3) + ')');
  g.addColorStop(1, 'rgba(0,0,0,' + dim.toFixed(3) + ')');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // 灯圈边缘：一圈极淡的冷白，让「光照到哪儿」有个交代，而不是一团糊开的黑
  ctx.strokeStyle = 'rgba(222,234,255,' + (0.11 * k).toFixed(3) + ')';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.96, 0, 6.2832);
  ctx.stroke();
  ctx.restore();
}
