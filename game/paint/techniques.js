// ---------- 宿傩「空间斩」：最高优先级特效层 ----------
// 领域是无敌的麻烦：伏魔御厨子 / 无量空处都会铺满全屏，无量空处还有一层
// 前景碎片（drawVoidForeground）甚至画在 UI 之上。空间斩是终结技，
// 蓄力预警画在最上面，斩下后的切屏由 drawRyoDimCut 统一绘制。
function drawFinalSlashAim(ss) {
  const locked=ss.t>=ss.lockAt;
  const a=ss.aim, x=locked?a.cx:gojo.x, y=locked?a.cy:gojo.y-gojo.h/2;
  const pulse=locked?Math.max(0,1-(ss.t-ss.lockAt)/8):0;
  // 三次缓出：前段快速扫过，后段缓慢对准腰线，锁定时角速度归零。
  const fade=clamp(ss.t/15,0,1), core=clamp((ss.t-8)/30,0,1);
  const turn=1-clamp(ss.t/ss.lockAt,0,1);
  // 线宽随追踪进度平滑收细，锁定时只提亮，不再突然变粗。
  const thickness=turn*turn*(3-2*turn);
  ctx.save();ctx.translate(x,y);
  ctx.rotate(a.ang-Math.PI*3*turn*turn*turn);
  ctx.globalAlpha*=fade*fade*(3-2*fade);
  ctx.shadowColor='#ff172d';ctx.shadowBlur=locked?12+6*pulse:6;
  ctx.setLineDash([]);
  ctx.beginPath();ctx.moveTo(-2*W,0);ctx.lineTo(2*W,0);
  ctx.strokeStyle=locked?'#ff2339':'#ff3344d9';ctx.lineWidth=1.8+6.2*thickness;ctx.stroke();
  ctx.globalAlpha*=core*core*(3-2*core);
  ctx.shadowBlur=0;ctx.strokeStyle=locked?'#fffaf0':'#ffc1b4';ctx.lineWidth=.8+1.6*thickness;ctx.stroke();
  ctx.restore();
}
function drawSpaceSlashTop() {
  if (!sukuna) return;
  // ① 蓄力预警：横扫地面的水平斩击带
  const ss = sukuna.spaceSlash;
  if (ss) {
    const p = ss.t / ss.charge;
    ctx.fillStyle = 'rgba(10,0,0,' + p * 0.3 + ')';
    ctx.fillRect(0, 0, W, H);
    if(sukuna.abyss){if(!settings.hideSubtitles)Abyss.drawChant(ss);return;}
    ctx.fillStyle = 'rgba(255,30,30,' + (0.07 + p * 0.25) + ')';
    ctx.fillRect(0, ss.yTop, W, ss.yBot - ss.yTop);
    ctx.strokeStyle = 'rgba(255,80,80,' + (0.5 + p * 0.5) + ')';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, ss.yTop, W - 4, ss.yBot - ss.yTop);
    // 斩击高度的白色虚线（必须跳到这条线以上）
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.3 + p * 0.6) + ')';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 9]);
    ctx.beginPath(); ctx.moveTo(0, ss.yTop); ctx.lineTo(W, ss.yTop); ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6a6a';
    ctx.font = 'bold 22px "Microsoft YaHei"';
    ctx.fillText('空 间 斩 · ' + ((ss.charge - ss.t) / 60).toFixed(1) + 's', W / 2, 84);
    ctx.font = 'bold 15px "Microsoft YaHei"';
    ctx.fillStyle = '#ffd0d0';
    ctx.fillText('↑ 跳到虚线以上！↑', W / 2, ss.yTop - 14);
  }
}

// ---------- 乱斗「空间斩」的预警带 ----------
// 一条贯穿全场的红色竖带：斩下前亮一小段（RYO.spaceWarn 帧），站在这条带里才会被斩中。
// 躲法只有两种：横向走出这条带，或者用瞬移 / 无敌 / 无下限 / 里香庇护硬吃这一下。
function drawSpaceWarnBands() {
  if (!spaceWarns || !spaceWarns.length) return;
  for (const w of spaceWarns) {
    const p = Math.min(1, w.t / w.dur);
    // 带体：整条绕 (cx, cy) 转 ang —— 局部 x 轴就是斩击方向，局部 y 轴是法线方向，
    // 所以画出来和 ryoDim 切屏的那条线完全重合：玩家看到哪条，落下来就是哪条。
    ctx.save();
    ctx.translate(w.cx, w.cy);
    ctx.rotate(w.ang);
    const hw = w.halfW, L = 1800;
    const g = ctx.createLinearGradient(0, -hw, 0, hw);
    g.addColorStop(0, 'rgba(255,40,40,0)');
    g.addColorStop(0.5, 'rgba(255,60,60,' + (0.10 + p * 0.26).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,40,40,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-L, -hw, L * 2, hw * 2);
    // 两侧边线：越接近斩下闪得越急
    const blink = 0.45 + 0.55 * Math.abs(Math.sin(w.t * 0.22));
    ctx.strokeStyle = 'rgba(255,90,90,' + blink.toFixed(3) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-L, -hw); ctx.lineTo(L, -hw);
    ctx.moveTo(-L, hw); ctx.lineTo(L, hw);
    ctx.stroke();
    // 中线：这一刀真正落下的位置（虚线 = 还没斩，是「预兆」）
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.25 + p * 0.5).toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 9]);
    ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(L, 0); ctx.stroke();
    ctx.setLineDash([]);
    // 沿法线向外的小箭头：直观告诉玩家「往这个方向挪出去」
    ctx.strokeStyle = 'rgba(255,150,150,' + (0.35 + p * 0.4).toFixed(3) + ')';
    ctx.lineWidth = 2;
    for (const sgn of [-1, 1]) {
      for (const ax of [-260, 0, 260]) {
        const y0 = sgn * (hw + 6), y1 = sgn * (hw + 26);
        ctx.beginPath();
        ctx.moveTo(ax, y0); ctx.lineTo(ax, y1);
        ctx.moveTo(ax - 6, y1 - sgn * 7); ctx.lineTo(ax, y1); ctx.lineTo(ax + 6, y1 - sgn * 7);
        ctx.stroke();
      }
    }
    ctx.restore();
    // 倒计时与提示（水平文字，不跟着斩带转）
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6a6a';
    ctx.font = 'bold 22px "Microsoft YaHei"';
    ctx.fillText('空 间 斩 · ' + ((w.dur - w.t) / 60).toFixed(1) + 's', W / 2, 84);
    ctx.font = 'bold 15px "Microsoft YaHei"';
    ctx.fillStyle = '#ffd0d0';
    ctx.fillText('沿箭头方向离开斜斩带', W / 2, 108);
    ctx.restore();
  }
}

// ---------- 宿傩的斩击层：画在人物之上、UI 之下 ----------
// 这一层专门解决「斩击被人物挡住」的问题：三条线都要压在人身上才像真的被切开。
// 顺序：空间错位薄带 → 「解」的黑缝 → 「捌」的白色刀光。
let _sliceSnap = null, _sliceSctx = null, _sliceTaken = -1;
function ryoSliceSnap() {
  if (ctx.device) return GameRender.CaptureRenderer.snapshot(ctx,'slice');
  if (!_sliceSnap || _sliceSnap.width !== cv.width || _sliceSnap.height !== cv.height) {
    _sliceSnap = document.createElement('canvas');   // 窗口尺寸变了要重建，否则快照会和画布对不上
    _sliceSnap.width = cv.width; _sliceSnap.height = cv.height;
    _sliceSctx = _sliceSnap.getContext('2d');
  }
  if (_sliceTaken !== frame) {                      // 每帧只拍一次：这一帧的背景 + 人物
    _sliceTaken = frame;
    _sliceSctx.setTransform(1, 0, 0, 1, 0, 0);
    _sliceSctx.clearRect(0, 0, cv.width, cv.height);
    _sliceSctx.drawImage(renderer.capture(), 0, 0);
  }
  return _sliceSnap;
}
function drawRyoCutLayer() {
  // ① 空间错位：紧贴切口的两片「世界」各自滑开一点，中间让出一条暗缝
  // 注意别铺满全屏再平移：那样画面上下边缘会露出黑边，看着像渲染出错。
  // 只画切口旁边那两片薄片，错位感就落在切口附近，干净得多。
  // 只在整轮斩击的「第一刀」上做，多了会互相覆盖，反而看不出是切开。
  // 同一时刻也只让「最新亮起」的那一道做错位：伏魔御厨子里每 20 帧就有一轮，
  // 相邻两轮的切口会重叠 13 帧，两套薄片一叠，画面就碎得看不出是切口了。
  let snap = null, newCut = null;
  for (const sl of slashes) {
    if (sl.type !== 'ryoCut' || !sl.slice) continue;
    const lt = sl.t - (sl.delay || 0);
    if (lt < 0 || lt > 13) continue;
    if (!newCut || lt < newCut.lt) newCut = { sl, lt };
  }
  if (newCut) {
    const sl = newCut.sl, lt = newCut.lt;
    snap = ryoSliceSnap();
    const k = lt / 13;
    const sh = Math.sin(k * Math.PI) * (sl.sliceAmp || 14);   // 0 → amp → 0：先撑开再合拢
    const inner = 6, B = 92;                         // 让开黑缝本体，往外取一条薄片
    const nx = -Math.sin(sl.ang), ny = Math.cos(sl.ang);
    ctx.save();
    ctx.translate(sl.cx, sl.cy); ctx.rotate(sl.ang);
    ctx.fillStyle = 'rgba(4,0,8,.75)';               // 切口两侧那条暗缝
    if (sh > 0.5) {
      ctx.fillRect(-820, inner, 1640, sh);
      ctx.fillRect(-820, -inner - sh, 1640, sh);
    }
    ctx.restore();
    for (const sgn of [1, -1]) {                     // 两片各滑开一点
      ctx.save();
      ctx.translate(sl.cx, sl.cy); ctx.rotate(sl.ang);
      ctx.beginPath();
      ctx.rect(-820, sgn > 0 ? inner : -inner - B, 1640, B);
      ctx.clip();
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);    // 裁剪区已定在设备坐标，回到屏幕坐标再平移
      ctx.drawImage(snap, 0, 0, cv.width, cv.height, nx * sh * sgn, ny * sh * sgn, W, H);
      ctx.restore();
    }
  }
  // ② 「解」：贯穿全场的黑色切割线，一道接一道亮起来
  for (const sl of slashes) {
    if (sl.type !== 'ryoCut') continue;
    const lt = sl.t - (sl.delay || 0);
    if (lt < 0) continue;                           // 还没轮到这一道
    const a = Math.max(0, 1 - lt / sl.dur);
    const flash = Math.max(0, 1 - lt / 10);
    const grow = Math.min(1, lt / 4);               // 切口由中心向两端张开
    const half = grow * 760;
    const w = 5 + flash * 8;                        // 黑缝宽度（斩开的瞬间略胖，随后收细）
    ctx.save();
    ctx.translate(sl.cx, sl.cy);
    ctx.rotate(sl.ang);
    ctx.lineCap = 'butt';
    // 外层暗晕：给裂缝一点厚度
    ctx.strokeStyle = 'rgba(0,0,0,' + (0.45 * a) + ')';
    ctx.lineWidth = w * 2;
    ctx.beginPath(); ctx.moveTo(-half, 0); ctx.lineTo(half, 0); ctx.stroke();
    // 黑缝本体
    ctx.strokeStyle = 'rgba(2,0,4,' + (0.95 * Math.min(1, a * 3)) + ')';
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(-half, 0); ctx.lineTo(half, 0); ctx.stroke();
    // 两侧白热刃口：黑缝边上两条细白线，切割感主要靠它
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.30 * a + 0.9 * flash) + ')';
    ctx.lineWidth = 1.2 + flash * 2;
    for (const sy of [-w / 2, w / 2]) {
      ctx.beginPath(); ctx.moveTo(-half, sy); ctx.lineTo(half, sy); ctx.stroke();
    }
    // 中心的白热核（刚斩开的那几帧）
    if (flash > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.9 * flash) + ')';
      ctx.lineWidth = 1 + flash * 2.4;
      ctx.beginPath(); ctx.moveTo(-half, 0); ctx.lineTo(half, 0); ctx.stroke();
    }
    ctx.restore();
  }
  // ③ 「捌」：十二道近身白刃 —— 更长、更快，压在被擒住的敌人身上
  for (const sl of slashes) {
    if (sl.type !== 'ryoGrabSlash') continue;
    const a = Math.max(0, 1 - sl.t / sl.dur);
    const grow = Math.min(1, sl.t / 3);             // 一帧之内就抽满，读起来是「极快」
    // scale：调用方自带的缩放。宿傩「捌」不传（= 1，原手感）；
    // 其它调用方可以传一个小于 1 的 scale 把这一刀缩短（裂口女现在不用了，字段留着备用）。
    const sc = sl.scale || 1;
    const L = (118 * grow + 52) * sc;               // 主体长度 170，是原来的两倍多
    ctx.save();
    ctx.translate(sl.x, sl.y);
    ctx.rotate(sl.ang);
    // 两头尖、中间厚的「刀光」形状：比圆头直线更像一刀劈过
    const lens = (halfW, fill) => {
      ctx.beginPath();
      ctx.moveTo(-L, 0);
      ctx.quadraticCurveTo(0, -halfW, L, 0);
      ctx.quadraticCurveTo(0, halfW, -L, 0);
      ctx.fillStyle = fill;
      ctx.fill();
    };
    lens((15 * a + 2) * sc, 'rgba(255,150,120,' + (a * 0.38) + ')');   // 外层暖光
    lens((7 * a + 1) * sc, 'rgba(255,255,255,' + (0.35 + a * 0.6) + ')'); // 白色刀身
    ctx.strokeStyle = 'rgba(255,255,255,' + (a * 0.9) + ')';
    ctx.lineWidth = (1.2 + a * 1.6) * sc;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-L * 1.04, 0); ctx.lineTo(L * 1.04, 0); ctx.stroke();
    ctx.restore();
  }
}

// ---------- 空间斩：把整帧画面沿一条斜线切成两半、短暂错位 ----------
// 做法是「后处理」：先把这一帧拍成快照，再按斜线裁成两个半平面、各自沿法线偏移一点，
// 中间露出底色 —— 读起来就是刀把屏幕划开、两半错位了一下。
let _dimSnap = null, _dimSctx = null;
function snapshotDimFrame() {
  if (ctx.device) { _dimSnap=GameRender.CaptureRenderer.snapshot(ctx,'dimension'); return; }
  if (!_dimSnap || _dimSnap.handle) {
    _dimSnap = document.createElement('canvas');
    _dimSctx = _dimSnap.getContext('2d');
  }
  if (_dimSnap.width !== cv.width || _dimSnap.height !== cv.height) {
    _dimSnap.width = cv.width; _dimSnap.height = cv.height;
  }
  _dimSctx.setTransform(1, 0, 0, 1, 0, 0);
  _dimSctx.clearRect(0, 0, cv.width, cv.height);
  _dimSctx.drawImage(renderer.capture(), 0, 0);                                 // 快照（画布可能被污染：只读不取像素，安全）
}

function drawNaoyaRift(skinLayer) {
  const actor = A && A.naoyaDashFx ? A : B;
  const dash = actor && actor.naoyaDashFx;
  if (!dash || dash.t < 6) return;
  const gold = naokoBattleLook(actor);
  if (gold !== !!skinLayer) return;
  const y = clamp(dash.y,0,H);
  const offset = (dash.t-5) * 2.2;
  snapshotDimFrame();
  ctx.save();
  ctx.setTransform(SCALE,0,0,SCALE,0,0);
  ctx.fillStyle='#161225';ctx.fillRect(0,0,W,H);
  for (const [top,height,dx] of [[0,y,-offset],[y,H-y,offset]]) {
    if (height <= 0) continue;
    ctx.save();ctx.beginPath();ctx.rect(0,top,W,height);ctx.clip();
    ctx.drawImage(_dimSnap,0,0,cv.width,cv.height,dx,0,W,H);
    ctx.restore();
  }
  ctx.restore();
}
function drawRyoDimCut() {
  const bossSlash = slashes.find(sl => sl.type === 'spaceSlash');
  const d = bossSlash || ryoDim;
  if (!d) return;
  const k = d.t / d.dur;
  const off = Math.sin(Math.min(1, k * 1.5) * Math.PI) * (bossSlash ? 96 : 38);
  const nx = -Math.sin(d.ang), ny = Math.cos(d.ang);            // 切割线的法线
  snapshotDimFrame();
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.save();
  ctx.fillStyle = '#06020c';                                    // 缝隙底色
  ctx.fillRect(0, 0, W, H);
  const big = 2400;
  const tx = Math.cos(d.ang) * big, ty = Math.sin(d.ang) * big;
  for (const sgn of [1, -1]) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(d.cx - tx, d.cy - ty);
    ctx.lineTo(d.cx + tx, d.cy + ty);
    ctx.lineTo(d.cx + tx + nx * big * sgn, d.cy + ty + ny * big * sgn);
    ctx.lineTo(d.cx - tx + nx * big * sgn, d.cy - ty + ny * big * sgn);
    ctx.closePath();
    ctx.clip();
    // 横斩沿切口滑动：下半屏向右，上半屏向左；玩家的斜斩仍沿法线错位。
    const dx = (bossSlash ? ny : nx) * off * sgn;
    const dy = (bossSlash ? -nx : ny) * off * sgn;
    ctx.drawImage(_dimSnap, 0, 0, cv.width, cv.height, dx, dy, W, H);
    ctx.restore();
  }
  // 切口本身：两半的断口各留一条白热边，中间压一道黑缝
  const a = Math.max(0, 1 - k * 1.2);
  const f = Math.max(0, 1 - k * 3);                             // 刚斩开时最亮
  ctx.save();
  ctx.translate(d.cx, d.cy);
  ctx.rotate(d.ang);
  const L = 1500;
  ctx.strokeStyle = 'rgba(255,120,90,' + (0.5 * a) + ')';
  ctx.lineWidth = 2;
  for (const o of bossSlash ? [0] : [off, -off]) {
    ctx.beginPath(); ctx.moveTo(-L, o); ctx.lineTo(L, o); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0,0,0,' + (0.95 * a) + ')';
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(L, 0); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,' + (0.9 * f + 0.18 * a) + ')';
  ctx.lineWidth = 1.5 + 5 * f;
  ctx.beginPath(); ctx.moveTo(-L, 0); ctx.lineTo(L, 0); ctx.stroke();
  ctx.restore();
  ctx.restore();
}

// BOSS 宿傩「灶·开」放出去的那一下：横贯全屏的火斩，一道纵向渐变的炽带，扩散并淡出
function drawFugaBeam() {
  if (!fugaBeam) return;
  const b = fugaBeam, k = b.t / b.dur, a = 1 - k * k;
  const hh = 26 + k * 34;
  ctx.save();
  const g = ctx.createLinearGradient(0, b.y - hh, 0, b.y + hh);
  g.addColorStop(0, 'rgba(255,90,20,0)');
  g.addColorStop(0.3, 'rgba(255,120,30,0.6)');
  g.addColorStop(0.5, 'rgba(255,246,214,0.95)');
  g.addColorStop(0.7, 'rgba(255,120,30,0.6)');
  g.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.globalAlpha = a;
  ctx.fillStyle = g;
  ctx.fillRect(-12, b.y - hh, W + 24, hh * 2);
  ctx.globalAlpha = a * 0.4;
  ctx.fillStyle = '#ff8a3a';
  ctx.fillRect(-12, b.y - 2.5, W + 24, 5);          // 中间那道白热芯留一条边
  ctx.restore();
}

// ================= 鹿紫云一 · 幻兽琥珀：全屏雷电场景特效 =================
// 这一层画在「领域特效之上」—— 无论伏魔御厨子铺得多满，咒力风暴的雷光都压在它上面。
function stormNoise(seed) {
  const v = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}
// 一道雷弧的路径（横贯或纵贯画面）—— 用随机游走做出自然的锯齿，而不是一条平滑的弧
function stormBoltPath(seed, vertical) {
  const pts = [], n = 16;
  if (!vertical) {
    const y0 = 18 + stormNoise(seed) * (GROUND - 70);
    const dir = stormNoise(seed + 3.3) > 0.5 ? 1 : -1;
    const sx = dir > 0 ? -24 : W + 24;
    const len = W * (0.28 + stormNoise(seed + 7.7) * 0.6);
    let rw = 0;
    pts.push([sx, y0]);
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      rw += stormNoise(seed + i * 1.7) - 0.5;
      rw *= 0.72;                                        // 拉回中线，避免整条雷跑偏
      pts.push([sx + dir * len * k, y0 + rw * 76 * Math.sin(Math.PI * k)]);
    }
  } else {
    const x0 = stormNoise(seed) * W;
    const len = (GROUND - 10) * (0.40 + stormNoise(seed + 5.1) * 0.5);
    let rw = 0;
    pts.push([x0, -12]);
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      rw += stormNoise(seed + i * 2.3) - 0.5;
      rw *= 0.72;
      pts.push([x0 + rw * 70 * Math.sin(Math.PI * k), -12 + len * k]);
    }
  }
  return pts;
}
function drawStormBolt(pts, w, colCore, colGlow, alpha) {
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalAlpha = alpha * 0.45;                 // 外辉光：让雷看起来在「发光」
  ctx.strokeStyle = colGlow; ctx.lineWidth = w * 3.2;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) { if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]); else ctx.lineTo(pts[i][0], pts[i][1]); }
  ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = colGlow; ctx.lineWidth = w;
  ctx.stroke();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = colCore; ctx.lineWidth = Math.max(1, w * 0.34);
  ctx.stroke();
  ctx.restore();
}
// 折线描边小工具：极光帷幕要描「宽而暗的本体 + 更亮的细芯」两遍，共用同一条路径
function strokeStormPoly(pts) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
    else ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.stroke();
}
// 背景层：电离风暴 —— 景深（画在领域特效之上、角色之下）
//   远景：五团缓慢漂移的等离子雾，撑出景深
//   中景：七条极光般的紫色帷幕自上方垂下，一路铺到近地面，越往下越淡、越散
//   最上：两三道竖直劈下的紫雷（横贯的长雷像电线，不要；数量也收敛，不盖住宿傩的起手）
// （原先近景还铺过「上百条细丝放电」，因为太碎太杂、也太吃性能，已整体移除）
// 地面（地平线以下）全程不动：不染色、不溅火花，保持初始形态。
// 电离风暴的「底色」—— 紫黑压色 + 紫光晕染。这一块每帧都画、但内容永远不变，
// 而且原来每帧要跑两遍整屏线性渐变的逐像素求值。所以预先烘焙成一张离屏位图，
// 运行时只 blit 一次，省下两遍整屏渐变（全屏分辨率下这是实打实的开销）。
let _stormBackdrop = null;
function stormBackdrop() {
  if (_stormBackdrop) return _stormBackdrop;
  const c = document.createElement('canvas');
  c.width = W; c.height = GROUND;
  const b = c.getContext('2d');
  const wash = b.createLinearGradient(0, 0, 0, GROUND);
  wash.addColorStop(0, 'rgba(38,20,62,0.22)');
  wash.addColorStop(0.55, 'rgba(38,20,62,0.22)');
  wash.addColorStop(1, 'rgba(38,20,62,0)');
  b.fillStyle = wash; b.fillRect(0, 0, W, GROUND);
  const tint = b.createLinearGradient(0, 0, 0, GROUND);
  tint.addColorStop(0, 'rgba(186,130,255,0.14)');
  tint.addColorStop(0.45, 'rgba(0,0,0,0)');
  tint.addColorStop(1, 'rgba(150,90,255,0)');
  b.fillStyle = tint; b.fillRect(0, 0, W, GROUND);
  _stormBackdrop = c;
  return c;
}
function drawAmberStormBack(clock=frame) {
  const g = gojo;
  if (!g || g.key !== 'kashimo' || g.amber <= 0) return;
  const t = clock;
  ctx.save();
  // 咒力风暴形态下，雷电一律是紫色雷电（青色只留给身上缠的那层火焰）
  // ---- 底色：把竞技场压进紫黑的电离层里；浓度往下递减，到地平线（GROUND）正好归零 ----
  // 于是地平线以下完全不叠任何风暴图层，地面保持初始形态（不染色、不溅火花）。
  // （两层渐变的合成结果已烘焙进 stormBackdrop()，这里一次 drawImage 完成）
  ctx.drawImage(stormBackdrop(), 0, 0, W, GROUND);

  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  // ---- 远景 · 等离子雾：五团紫雾缓慢横漂，带轻微上下浮动 ----
  if (!FX_LOW) for (let i = 0; i < 5; i++) {
    const x = ((i * 262 + t * 0.32) % (W + 420)) - 210;
    const y = 84 + i * 42 + Math.sin(t * 0.008 + i * 1.7) * 16;
    const r = 190 + Math.sin(t * 0.006 + i) * 26;
    const fg = ctx.createRadialGradient(x, y, 0, x, y, r);
    fg.addColorStop(0, 'rgba(118,66,198,0.13)');
    fg.addColorStop(0.55, 'rgba(96,52,170,0.06)');
    fg.addColorStop(1, 'rgba(118,66,198,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  // ---- 中景 · 极光帷幕：自上方垂下、一路铺到接近地平线，再往地面方向淡出 ----
  // 淡出靠「沿 y 的渐变」做，每条帷幕只改 globalAlpha，所以整层只需要两个渐变。
  // 渐变一直拉到 GROUND，最下面几条帷幕才不会淡到看不见；最底一条最高也只到 y≈390，
  // 与地平线（GROUND）之间还留一截空隙 —— 地面本身保持初始形态，不加任何东西。
  const bodyFade = ctx.createLinearGradient(0, 8, 0, GROUND);
  bodyFade.addColorStop(0, 'rgba(176,126,252,1)');
  bodyFade.addColorStop(0.78, 'rgba(170,120,250,0.34)');
  bodyFade.addColorStop(1, 'rgba(160,110,248,0)');
  const coreFade = ctx.createLinearGradient(0, 8, 0, GROUND);
  coreFade.addColorStop(0, 'rgba(232,214,255,1)');
  coreFade.addColorStop(0.78, 'rgba(226,206,255,0.30)');
  coreFade.addColorStop(1, 'rgba(220,200,255,0)');
  for (let c = 0; c < 7; c += FX_LOW ? 3 : 1) {
    const base = 20 + c * 58;              // 20 → 368：从顶端一路铺到近地面
    const ph = c * 1.7;
    const w1 = 0.0075 + c * 0.0014;        // 每条帷幕的波长都不同，不会叠成规则的摩尔纹
    const w2 = 0.024 + c * 0.0027;
    const sw = 30 - c * 2.2;               // 起伏幅度也放大，覆盖范围更开阔
    const pts = [];
    for (let x2 = 0; x2 <= W; x2 += FX_LOW ? 48 : 24) {
      pts.push([x2, base
        + Math.sin(x2 * w1 + t * (0.016 + c * 0.0026) + ph) * sw
        + Math.sin(x2 * w2 - t * 0.013 + ph * 1.9) * Math.max(4, 10 - c)]);
    }
    ctx.strokeStyle = bodyFade;
    ctx.globalAlpha = 0.13 + 0.024 * (6 - c);
    ctx.lineWidth = 30 - c * 2.8;
    strokeStormPoly(pts);
    ctx.strokeStyle = coreFade;
    ctx.globalAlpha = 0.12 + 0.020 * (6 - c);
    ctx.lineWidth = Math.max(1.2, 3.6 - c * 0.38);     // 细芯：极光的「丝」
    strokeStormPoly(pts);
  }
  ctx.globalAlpha = 1;

  // ---- 近景 · 细丝放电流场（已移除）----
  // 原先这里每帧铺 110 条 6~18px 的细丝放电，一次 stroke 一条。
  // 它们太碎太密，把画面搅得很「杂」，同时 110 次描边也是全屏掉帧的主要来源之一。
  // 去掉之后留白出来，反而让极光帷幕的走势和竖直紫雷更清晰、更有压迫感。

  // ---- 最上层 · 紫雷：一律竖直劈下（横贯整屏的长雷看着像「电线」，去掉）----
  const bwin = Math.floor(t / 6);                      // 每 6 帧换一批雷光
  const bn = stormNoise(bwin * 1.7) > 0.55 ? 3 : 2;    // 大多两道，偶尔三道
  for (let i = 0; i < bn; i++) {
    const seed = bwin * 13.7 + i * 5.31;
    if (stormNoise(seed + 1.1) < 0.30) continue;       // 随机缺位 —— 雷光才会「闪」
    drawStormBolt(stormBoltPath(seed, true), 3.0,
      'rgba(246,232,255,0.90)', 'rgba(180,120,255,0.52)', 0.85);
  }
  ctx.restore();
}
// 幻兽琥珀 · 背景中央的剩余时间 —— 只有一个半透明的巨大数字。
// 剩 5 秒以上显示整数秒，进入最后 5 秒切成两位小数一路滚到 0.00。
// 不要环形进度、不要刻度、不要标签，也不做任何底衬：就是一个字浮在电离层里。
// 水平、垂直都居中于整个背景（W/2, H/2）；剩不到 5 秒（AMBER_WARN）时和屏幕红边同步转红。
//
// 注意：Middle 基线对齐的是「em 中线」，而雅黑的 ascent 远大于 descent，
// 数字的墨迹中心其实比 em 中线高 20 多像素 —— 直接写 H/2 会明显偏上。
// 所以这里按字体度量算一次偏移并缓存，把数字的「视觉中心」真正压到画布正中。
let amberTimerDy = null;
function drawAmberTimer() {
  const g = gojo;
  if (!g || g.key !== 'kashimo') return;
  const pending = !!g.amberPendingDeath;               // 冲击波还在放：保持显示到 0
  if (!(g.amber > 0) && !pending) return;
  if (state !== 'play') return;
  // 剩不到 5 秒（和屏幕红边同步）起就切成两位小数滚动（5.00 → 0.00），把「要没了」的紧迫感顶上来
  const secs = pending ? 0 : g.amber / 60;
  const left = pending ? '0' : (secs <= AMBER_WARN / 60 ? secs.toFixed(2) : String(Math.ceil(secs)));
  const warn = pending || g.amber <= AMBER_WARN;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';            // 半透明叠亮，不做实心块，不挡后面的东西
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 200px "Microsoft YaHei", sans-serif';
  if (amberTimerDy === null) {
    const m = ctx.measureText('0');
    amberTimerDy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  }
  ctx.fillStyle = warn ? 'rgba(255,96,96,0.26)' : 'rgba(206,168,255,0.22)';
  ctx.fillText(String(left), W / 2, H / 2 + amberTimerDy);
  ctx.restore();
}
// 前景暗角同样是「每帧都画、内容永不变」的整屏径向渐变 —— 径向渐变是逐像素开销最大的一种填充，
// 所以同样烘焙成位图，运行时 blit。暗角本身是低频柔和的，放大后肉眼看不出差别。
let _stormVignette = null;
function stormVignette() {
  if (_stormVignette) return _stormVignette;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const b = c.getContext('2d');
  const vg = b.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, H * 0.98);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(22,8,42,0.30)');
  b.fillStyle = vg; b.fillRect(0, 0, W, H);
  _stormVignette = c;
  return c;
}
// 前景层：紫黑暗角 + 更细更亮的前景雷光（画在 UI 之上，让「整个画面」都浸在电离风暴里）
function drawAmberStormFront() {
  const g = gojo;
  if (!g || g.key !== 'kashimo' || g.amber <= 0) return;
  const win = Math.floor(frame / 5);
  ctx.save();
  // 暗角改成偏紫 —— 和电离风暴的色温统一（原来的青绿会跟紫雷撞色）；
  // 浓度压到 0.30，免得盖在 UI 上糊成一层紫膜
  ctx.drawImage(stormVignette(), 0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let i = 0; i < 3; i++) {
    const seed = win * 7.13 + i * 3.77 + 91;
    if (stormNoise(seed + 2.2) < 0.62) continue;
    drawStormBolt(stormBoltPath(seed, true), 2, 'rgba(255,255,255,0.85)', 'rgba(214,170,255,0.34)', 0.60);
  }
  if (stormNoise(win * 3.1) > 0.93) {                 // 偶发的整屏一闪
    ctx.fillStyle = 'rgba(236,214,255,0.10)';
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}
// 自身缠绕的青色火焰（幻兽琥珀形态）
function drawAmberFlames(x, y, t=frame) {
  const cy = y - 34;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) {
    const base = (i / 9) * Math.PI * 2;
    const ph = t * 0.16 + i * 1.31;
    const ang = base + Math.sin(ph) * 0.30;
    const r0 = 15 + Math.sin(ph * 1.7) * 4;
    const h = 26 + stormNoise(Math.floor(t / 3) * 1.7 + i * 2.9) * 36;
    const ox = x + Math.cos(ang) * r0, oy = cy + Math.sin(ang) * 30;
    const tipX = ox + Math.cos(ang) * 6 + Math.sin(ph * 2.3) * 7;
    const tipY = oy - h;
    const grd = ctx.createLinearGradient(ox, oy, tipX, tipY);
    grd.addColorStop(0, 'rgba(70,215,200,0.85)');
    grd.addColorStop(0.45, 'rgba(150,255,240,0.50)');
    grd.addColorStop(1, 'rgba(225,255,255,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.moveTo(ox - 6, oy);
    ctx.quadraticCurveTo(ox - 4, oy - h * 0.55, tipX, tipY);
    ctx.quadraticCurveTo(ox + 4, oy - h * 0.55, ox + 6, oy);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 4; i++) {                        // 绕身游走的电弧
    const a0 = t * 0.22 + i * 1.57;
    ctx.strokeStyle = 'rgba(210,255,250,' + (0.45 + rnd() * 0.4) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a0) * 15, cy + Math.sin(a0) * 22);
    ctx.lineTo(x + Math.cos(a0) * 40 + rand(-6, 6), cy + Math.sin(a0) * 46 + rand(-6, 6));
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(159,232,220,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, cy, 40 + Math.sin(t * 0.2) * 4, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}
// E「穿雷」残留在路径上的电流：一条路径取样一次，三层描边共用（同一帧形状完全一样）
function trailPath(tr, segs) {
  const pts = new Float32Array((segs + 1) * 2);
  const seed = Math.floor(frame / 4) * 17 + tr.x0 * 0.37;
  for (let i = 0; i <= segs; i++) {
    pts[i * 2] = tr.x0 + (tr.x1 - tr.x0) * (i / segs);
    pts[i * 2 + 1] = tr.y + (stormNoise(seed + i * 2.1) - 0.5) * 30;
  }
  return pts;
}
function strokeTrailPath(pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.stroke();
}
// 穿雷残影：路径上一串由虚到实的电光化身
// ── 改造前为什么卡 ──────────────────────────────────────────────
// 每个残影、每一帧都要对着主画布重画两遍全身像（drawCharBody ×2，其中一遍还开着
// canvas filter 做灰度提亮）。5 个残影 = 每帧 10 次全身重绘 + 5 次逐像素滤镜，
// 残影又要存在 0.9 秒，穿雷一放就是连续掉帧。
// ── 现在 ────────────────────────────────────────────────────
// 把这两遍绘制「预渲染」成两张精灵图缓存起来（左右朝向 × 常态/幻兽琥珀，最多 4 套），
// 运行时每个残影只做两次 drawImage：一次本体、一次 0.6 倍电光层 —— 与改造前的叠加比例一致。
// 观感就是原来那种「一闪而过的白色化身」，只是白衣会更偏青一点、轮廓带一圈电光。
// 开销从「每帧 10 次全身重绘 + 5 次像素滤镜」降到「每帧十几张贴图」（实测 ~0.02ms）。
const GHOST_CACHE = new Map();          // key: 朝向 + 常态/琥珀 + 采样倍率
// 精灵图分辨率 = 画布当前的 SCALE（1 texel / 设备像素，贴图时 1:1 不缩放）。
// 固定按 2 倍画再缩小会把边缘磨糊，残影就变成一团，所以跟着 SCALE 走。
function ghostLsc() { return Math.round(Math.max(1, Math.min(2, SCALE || 1)) * 100) / 100; }
// 取景框（逻辑像素，原点在脚底）：四周留出足够空间，外发光才不会被裁出一条直边
const GHOST_BOX = { x0: -88, x1: 88, y0: -128, y1: 44 };

function buildGhostSprite(face, amber, lsc) {
  const bc = amber ? AMBER_BOLT : CHARGE_COL;
  const bcore = amber ? AMBER_BOLT_FULL : CHARGE_COL_FULL;
  const lw = GHOST_BOX.x1 - GHOST_BOX.x0, lh = GHOST_BOX.y1 - GHOST_BOX.y0;
  const TW = Math.ceil(lw * lsc), TH = Math.ceil(lh * lsc);
  const ent = { key: 'kashimo', facing: face };
  const fresh = () => {
    const cv = document.createElement('canvas');
    cv.width = TW; cv.height = TH;
    const c = cv.getContext('2d');
    c.setTransform(lsc, 0, 0, lsc, -GHOST_BOX.x0 * lsc, -GHOST_BOX.y0 * lsc);
    return { cv, c };
  };
  // ① 本体层：原配色画一次，用来撑住人物结构（白衣、深色袴、铁棒、双丸子）。
  //    注意必须用 lighter 烘：改造前是拿 lighter 画在画布上的，人物内部的每层
  //    （躯干、明暗块、头发、脸）会互相叠加；按 source-over 烘会丢掉这份叠加，
  //    残影就会比原来暗一截。
  const body = fresh();
  body.c.globalCompositeOperation = 'lighter';
  drawCharBody(body.c, ent, 0, 0, 1, false);
  // ② 电光层：改造前那遍「灰度高亮」，烘的时候顺手染成雷电色，
  //    残影因此是青白色而不是死白 —— 这一层运行时按 0.6 倍透明度叠上去，正是原来的配比。
  const glowSrc = fresh();
  glowSrc.c.globalCompositeOperation = 'lighter';
  drawCharBody(glowSrc.c, ent, 0, 0, 1, false, { ghost: true });
  glowSrc.c.setTransform(1, 0, 0, 1, 0, 0);
  glowSrc.c.globalCompositeOperation = 'source-atop';
  glowSrc.c.fillStyle = hexA(bc, 0.34);      glowSrc.c.fillRect(0, 0, TW, TH);
  glowSrc.c.fillStyle = hexA(bcore, 0.16);   glowSrc.c.fillRect(0, 0, TW, TH);
  // 身上烙几道电纹（同样预渲染，运行时零成本）
  glowSrc.c.globalCompositeOperation = 'lighter';
  glowSrc.c.lineCap = 'round'; glowSrc.c.lineJoin = 'round';
  glowSrc.c.setTransform(lsc, 0, 0, lsc, -GHOST_BOX.x0 * lsc, -GHOST_BOX.y0 * lsc);
  for (let i = 0; i < 8; i++) {
    const s = 17 + i * 91;
    let px = -20 + stormNoise(s) * 40;
    let py = -16 - stormNoise(s + 3.1) * 48;
    glowSrc.c.strokeStyle = hexA(bcore, 0.30 + stormNoise(s + 7.7) * 0.30);
    glowSrc.c.lineWidth = 0.9 + stormNoise(s + 11.3) * 1.0;
    glowSrc.c.beginPath(); glowSrc.c.moveTo(px, py);
    for (let j = 0; j < 3; j++) {
      px += (stormNoise(s + j * 13.7 + 2.3) - 0.5) * 15;
      py += (stormNoise(s + j * 17.9 + 5.1) - 0.5) * 13;
      glowSrc.c.lineTo(px, py);
    }
    glowSrc.c.stroke();
  }
  // ③ 给电光层加一圈外发光（shadowBlur 也只在预渲染时用一次）
  const glow = fresh();
  glow.c.setTransform(1, 0, 0, 1, 0, 0);   // 这一层是拿现成精灵图合成，要用像素坐标（不能带取景变换）
  glow.c.globalCompositeOperation = 'lighter';
  glow.c.globalAlpha = 0.45;
  glow.c.shadowColor = hexA(bc, 0.95);
  glow.c.shadowBlur = 8 * lsc;
  glow.c.drawImage(glowSrc.cv, 0, 0);
  glow.c.globalAlpha = 0.22; glow.c.shadowBlur = 20 * lsc;
  glow.c.drawImage(glowSrc.cv, 0, 0);
  glow.c.globalAlpha = 1; glow.c.shadowBlur = 0;
  glow.c.drawImage(glowSrc.cv, 0, 0);   // 电光本体压在最上面
  return {
    cv: body.cv, glow: glow.cv,
    lw: lw, lh: lh, ox: -GHOST_BOX.x0, oy: -GHOST_BOX.y0
  };
}
function ghostSprite(face, amber) {
  const lsc = ghostLsc();
  const key = (face < 0 ? 'L' : 'R') + (amber ? 'A' : 'N') + '@' + lsc;
  let sp = GHOST_CACHE.get(key);
  if (!sp) {
    if (GHOST_CACHE.size > 12) GHOST_CACHE.clear();   // 窗口反复缩放时别无限攒图
    sp = buildGhostSprite(face, amber, lsc);
    GHOST_CACHE.set(key, sp);
  }
  return sp;
}
// 开局预热：不打这一枪，第一次穿雷会在施法瞬间编译两张精灵图（约几毫秒的顿挫）
function warmKashiGhostSprites() {
  if (charKey !== 'kashimo') return;
  ghostSprite(1, false); ghostSprite(-1, false);
  ghostSprite(1, true);  ghostSprite(-1, true);
}
// 穿雷残影：一串由虚到实的电光化身 —— 出场即开始化开，按出发顺序依次淡掉
// 残影保持原本身量原样印在原地（不拉伸、不上浮），只有极轻微的电抖
function drawKashiGhosts() {
  if (!kashiGhosts.length) return;
  const amber = inAmberStorm();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const gh of kashiGhosts) {
    const k = Math.min(1, gh.t / gh.dur);
    // 二次衰减：头几帧掉得最快 —— 出场那一瞬间最亮，之后按各自的寿命依次化干净
    const al = Math.min(1, gh.a0 * (1 - k) * (1 - k));
    if (al <= 0.008) continue;
    const sp = ghostSprite(gh.face, amber);
    const jx = Math.sin(gh.t * 0.85 + (gh.seed || 0)) * 1.4;   // 极轻微电抖，不改变形状
    const dx = gh.x - sp.ox + jx, dy = gh.y - sp.oy;
    ctx.globalAlpha = al;
    ctx.drawImage(sp.cv, dx, dy, sp.lw, sp.lh);
    // 电光层按 0.6 倍透明度叠上去 —— 与改造前 drawCharBody 两遍的配比一致
    ctx.globalAlpha = al * 0.6;
    ctx.drawImage(sp.glow, dx, dy, sp.lw, sp.lh);
  }
  ctx.restore();
}
function drawKashiTrails() {
  if (!kashiTrails || !kashiTrails.length) return;
  const bc = boltCol(), bcore = boltCore();
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const tr of kashiTrails) {
    const fade = tr.t > 150 ? clamp(1 - (tr.t - 150) / 30, 0.2, 1) : 1;
    ctx.globalAlpha = fade;
    const pts = trailPath(tr, 16);
    ctx.strokeStyle = hexA(bc, 0.32); ctx.lineWidth = 10; strokeTrailPath(pts);
    ctx.strokeStyle = hexA(bc, 0.75); ctx.lineWidth = 5;  strokeTrailPath(pts);
    ctx.strokeStyle = hexA(bcore, 0.95); ctx.lineWidth = 2; strokeTrailPath(pts);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
// F「回授电击」释放演出（第二、三段连做）：
// ① 身周那十道电环一环环飞出去，箍在目标身上对应十层电荷的位置
// ② 十环到位 → 环环相连成链 → 同时勒紧
// ③ 勒到极限炸开（爆开见 drawKashiBlasts）
function drawKashiLinks() {
  if (!kashiLinks.length) return;
  const bc = boltCol(), bcore = boltCore();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const L of kashiLinks) {
    const e = L.e;
    if (!e || e.hp <= 0) continue;
    const t = L.t;
    const tx = e.x, ty = e.y - e.h / 2;
    const bx = gojo.x, by = gojo.y - gojo.h * 0.62;
    // 收网进度：十环全部到位之后一起收紧（第 22 帧勒到极限，正与出伤 / 爆闪同一帧）
    const grip = clamp((t - 17) / 5, 0, 1);
    for (let i = 0; i < CHARGE_MAX; i++) {
      // 目标身上的落点（十层电荷的位置）
      const ta = i * (Math.PI * 2 / CHARGE_MAX) - 1.5;
      const TJX = tx + Math.cos(ta) * 22 * (1 - grip * 0.28);
      const TJY = ty + Math.sin(ta) * 26 * (1 - grip * 0.28);
      // 出发点：玩家身周（与蓄力段的环一一对应）
      const sa = i * (Math.PI * 2 / CHARGE_MAX) + gojo.facing * 0.5;
      const SJX = bx + Math.cos(sa) * 40, SJY = by + Math.sin(sa) * 30;
      const u = clamp((t / 16 * (CHARGE_MAX + 4) - i) / 3.2, 0, 1);
      const gx = SJX + (TJX - SJX) * u, gy = SJY + (TJY - SJY) * u;
      // 环半径：飞行中偏大，到位后随勒紧缩小
      const rr = Math.max(1.6, 5.5 - grip * 4);
      ctx.strokeStyle = u >= 1 ? hexA(bcore, 0.95) : hexA(bc, 0.8);
      ctx.lineWidth = u >= 1 ? 2.6 : 2.1;
      ctx.beginPath(); ctx.arc(gx, gy, rr, 0, Math.PI * 2); ctx.stroke();
      // 飞行途中拖一条尾巴
      if (u > 0 && u < 1) {
        const v = Math.max(0, u - 0.3);
        ctx.strokeStyle = hexA(bc, 0.4); ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(SJX + (TJX - SJX) * v, SJY + (TJY - SJY) * v);
        ctx.lineTo(gx, gy);
        ctx.stroke();
      }
      // 到位之后：环环相连，锁链成形
      if (u >= 1 && grip > 0) {
        const na = (i + 1) * (Math.PI * 2 / CHARGE_MAX) - 1.5;
        ctx.strokeStyle = hexA(bc, 0.45 * grip); ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(tx + Math.cos(na) * 22 * (1 - grip * 0.28), ty + Math.sin(na) * 26 * (1 - grip * 0.28));
        ctx.stroke();
      }
    }
    // 勒紧到极限时，目标中心透出一团即将炸开的光
    if (grip > 0.65) {
      const g2 = (grip - 0.65) / 0.35;
      ctx.fillStyle = hexA(bcore, 0.45 * g2);
      ctx.beginPath(); ctx.arc(tx, ty, 6 + g2 * 12, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}
// F「回授电击」第二段：劈中瞬间 —— 地面冲击环 + 八道沿地龟裂开的电纹
function drawKashiBlasts() {
  if (!kashiBlasts.length) return;
  const bc = boltCol(), bcore = boltCore();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const b of kashiBlasts) {
    const e = b.e;
    if (!e || e.hp <= 0) continue;
    const k = b.t / b.dur, al = 1 - k;
    const foot = e.y;
    // 冲击环：贴地向外扩
    const rr = 12 + k * 96;
    ctx.strokeStyle = hexA(bc, 0.9 * al); ctx.lineWidth = 3.4 * al + 0.6;
    ctx.beginPath(); ctx.ellipse(e.x, foot, rr, rr * 0.26, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = hexA(bcore, 0.6 * al); ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(e.x, foot, rr * 0.62, rr * 0.16, 0, 0, Math.PI * 2); ctx.stroke();
    // 八道沿地面向外爬的电纹
    for (let a = 0; a < 8; a++) {
      const ang = a * 0.785 + 0.4;
      const dx = Math.cos(ang), dy = Math.sin(ang) * 0.24, L = k * 78;
      ctx.beginPath(); ctx.moveTo(e.x, foot);
      for (let j = 1; j <= 4; j++) {
        const u = j / 4;
        ctx.lineTo(e.x + dx * L * u + rand(-5, 5), foot + dy * L * u + rand(-3, 3));
      }
      ctx.strokeStyle = hexA(bc, 0.85 * al); ctx.lineWidth = 1.7; ctx.stroke();
      ctx.strokeStyle = hexA(bcore, 0.9 * al); ctx.lineWidth = 0.7; ctx.stroke();
    }
    // 十二道从体内向外炸开的弧（电球命中后的爆发）
    const cy2 = e.y - e.h / 2, g2 = Math.min(1, k / 0.7);
    for (let a = 0; a < 12; a++) {
      const ang = a * 0.5236, L2 = g2 * 84;
      ctx.beginPath(); ctx.moveTo(e.x, cy2);
      for (let j = 1; j <= 3; j++) {
        const u = j / 3;
        ctx.lineTo(e.x + Math.cos(ang) * L2 * u + rand(-8, 8),
          cy2 + Math.sin(ang) * L2 * u * 0.82 + rand(-8, 8));
      }
      ctx.strokeStyle = hexA(bc, 0.8 * al); ctx.lineWidth = 1.7; ctx.stroke();
      ctx.strokeStyle = hexA(bcore, 0.9 * al); ctx.lineWidth = 0.7; ctx.stroke();
    }
  }
  ctx.restore();
}
// ================= 幻兽琥珀 · 冲击波 =================
// 鹿紫云一「术式解放」第二形态：从口中喷出的庞大能量流（射程整个屏幕）。
// 形状是一条锥 —— 贴嘴处细、沿程迅速变粗，所以读起来是「喷出去然后炸开」。
// 观感思路：先铺白热过曝的本体，再用 source-over 在白底上压一层深紫电弧，
// 最后补白色亮丝、脉冲环和边缘辉光。
//   （只靠 lighter 叠白光的话，电弧会被自己冲白、什么都看不见 —— 那层 source-over 是关键）
const BEAM_R_NEAR = 9;             // 贴嘴端半径
const BEAM_R_FAR = 100;            // 远端半径 ← 唯一的宽度旋钮：调大更气派、更挡画面
const BEAM_OPEN_FRAMES = 12;       // 开火瞬间口径张开的帧数（约 0.2 秒）

// 锥形几何：贴嘴端细、沿程迅速变粗（乙骨的纯爱炮共用这一套）
// b.cut：对波时被截断的长度（0 = 没被截断，射满全屏）
function beamGeomOf(b) {
  const open = Math.min(1, b.t / BEAM_OPEN_FRAMES);
  const ease = 1 - Math.pow(1 - open, 3);
  const full = Math.abs(b.x1 - b.x0);
  const cut = (b.cut > 0) ? Math.max(16, Math.min(b.cut, full)) : full;
  const frac = full > 0 ? cut / full : 1;              // 被截断的比例
  const fat = (b.kind === 'geto' && b.palette === 'white') ? 1.3 : 1;   // 虹龙版炮身更粗
  return {
    x0: b.x0, y: b.y, dir: b.dir, x1: b.x0 + b.dir * cut,
    len: cut,
    cut: b.cut > 0,                                    // 渲染层要知道「这一道被顶住了」
    rn: (3 + (BEAM_R_NEAR - 3) * ease) * fat,   // 贴嘴端：3 → 9
    rf: BEAM_R_FAR * ease * (b.cut > 0 ? (0.45 + 0.55 * frac) : 1) * fat,   // 远端：0 → 100（截断时按比例收细）
    t: b.t,
  };
}
// 沿横截面的渐变色带。近端半径小，只会采到中间那段高亮 → 贴嘴处天然是一根细亮线。
function beamGrad(g, span, stops) {
  const gr = ctx.createLinearGradient(0, g.y - span, 0, g.y + span);
  for (let i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
  return gr;
}
// 白热本体：带「平台」的亮带 —— 中间一大段接近纯白，两侧才化开，这样才过曝得起来
function beamHotStops(f, edge) {
  edge = edge || 0.30;
  return [
    [0, 'rgba(255,255,255,0)'],
    [edge * 0.6, 'rgba(248,236,255,' + (0.66 * f) + ')'],
    [edge, 'rgba(255,255,255,' + f + ')'],
    [1 - edge, 'rgba(255,255,255,' + f + ')'],
    [1 - edge * 0.6, 'rgba(248,236,255,' + (0.66 * f) + ')'],
    [1, 'rgba(255,255,255,0)'],
  ];
}
// 锥体轮廓路径（shrink = 整体缩细比例，用来套内芯）
function beamConePath(g, shrink) {
  const N = 24, s = shrink || 0;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const k = i / N, r = (g.rn + (g.rf - g.rn) * k) * (1 - s);
    const x = g.x0 + g.dir * g.len * k;
    if (i === 0) ctx.moveTo(x, g.y - r); else ctx.lineTo(x, g.y - r);
  }
  for (let i = N; i >= 0; i--) {
    const k = i / N, r = (g.rn + (g.rf - g.rn) * k) * (1 - s);
    ctx.lineTo(g.x0 + g.dir * g.len * k, g.y + r);
  }
  ctx.closePath();
}
// 炮口：嘴部的爆闪核心 —— 透镜光斑式。
// 过曝点核 + 沿光束轴线拉长的一道横向光斑 + 四个沿轴线依次后退的光环残影 + 两道收敛的十字星芒。
// 刻意不做球体泛光、不做刺、不做牙：读起来像镜头正对着一个点光源，也最不遮挡人物。
function beamMuzzle(g) {
  const m = g.x0, y = g.y, dir = g.dir, t = g.t;
  const open = Math.min(1, t / 12);          // 与光束同步张开（约 0.2 秒）
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // ① 沿轴线的横向光斑
  const L = 96 * open;
  const streak = ctx.createLinearGradient(m - dir * L * 0.35, y, m + dir * L, y);
  streak.addColorStop(0, 'rgba(214,180,255,0.42)');
  streak.addColorStop(0.45, 'rgba(255,255,255,0.92)');
  streak.addColorStop(1, 'rgba(180,120,255,0)');
  ctx.fillStyle = streak;
  ctx.beginPath();
  ctx.moveTo(m - dir * L * 0.35, y - 5 * open);
  ctx.lineTo(m + dir * L, y - 2.2 * open);
  ctx.lineTo(m + dir * L, y + 2.2 * open);
  ctx.lineTo(m - dir * L * 0.35, y + 5 * open);
  ctx.closePath(); ctx.fill();
  // ② 沿轴线依次后退的光环残影
  for (let i = 1; i <= 4; i++) {
    const rr = (26 - i * 4) * open;
    const a = (0.26 - i * 0.045) * (0.6 + 0.4 * Math.sin(t * 0.16 + i));
    ctx.strokeStyle = 'rgba(226,202,255,' + Math.max(0, a).toFixed(3) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(m + dir * i * 30 * open, y, rr * 0.5, rr, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // ③ 十字星芒（很收敛的两道）
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  for (const ang of [0, Math.PI / 2]) {
    const L2 = (58 + 18 * Math.sin(t * 0.2)) * open;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    ctx.beginPath();
    ctx.moveTo(m + dx * L2, y + dy * L2);
    ctx.lineTo(m - dy * 2.4, y + dx * 2.4);
    ctx.lineTo(m + dy * 2.4, y - dx * 2.4);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(m - dx * L2, y - dy * L2);
    ctx.lineTo(m - dy * 2.4, y + dx * 2.4);
    ctx.lineTo(m + dy * 2.4, y - dx * 2.4);
    ctx.closePath(); ctx.fill();
  }
  // ④ 点核
  const core = ctx.createRadialGradient(m, y, 0, m, y, 22 * open);
  core.addColorStop(0, 'rgba(255,255,255,1)');
  core.addColorStop(0.35, 'rgba(255,255,255,0.85)');
  core.addColorStop(1, 'rgba(214,180,255,0)');
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(m, y, 22 * open, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// 第二形态：幻兽琥珀冲击波 —— 电弧脉冲
function drawAmberBeam(b) {
  if (!b) return;
  const g = beamGeomOf(b);
  const t = g.t, f = 0.92 + rnd() * 0.08;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';
  // ① 外泛光
  beamConePath(g, 0);
  ctx.fillStyle = beamGrad(g, g.rf, [
    [0, 'rgba(62,24,168,0)'],
    [0.30, 'rgba(128,62,250,' + (0.40 * f) + ')'],
    [0.5, 'rgba(164,98,255,' + (0.52 * f) + ')'],
    [0.70, 'rgba(128,62,250,' + (0.40 * f) + ')'],
    [1, 'rgba(62,24,168,0)'],
  ]);
  ctx.fill();
  // ② 白热本体
  beamConePath(g, 0.50);
  ctx.fillStyle = beamGrad(g, g.rf * 0.52, beamHotStops(f, 0.30));
  ctx.fill();

  // ③ 白底上压深紫电弧 + 脉冲环（丝状质感全靠这一层）
  ctx.globalCompositeOperation = 'source-over';
  ctx.save();
  beamConePath(g, 0.03);
  ctx.clip();
  for (let i = 0; i < 14; i++) {
    const seed = i * 5.13;
    const u = stormNoise(seed) * 2 - 1;
    const N = 10;
    ctx.strokeStyle = 'rgba(104,48,200,' + (0.20 + stormNoise(seed + 5.5) * 0.26).toFixed(2) + ')';
    ctx.lineWidth = 1.6 + stormNoise(seed + 2.2) * 3.4;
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
  // 沿程推进的脉冲环（透视椭圆，越远越大）
  for (let i = 0; i < 6; i++) {
    const k = ((t * 0.02 + i / 6) % 1);
    const x = g.x0 + g.dir * g.len * k;
    const r = (g.rn + (g.rf - g.rn) * k);
    ctx.strokeStyle = 'rgba(112,52,214,' + (0.34 * (1 - k)).toFixed(3) + ')';
    ctx.lineWidth = 4.5 * (1 - k * 0.6);
    ctx.beginPath();
    ctx.ellipse(x, g.y, 8 + 22 * k, r, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // ④ 白色亮丝：白核上那几道更亮更细的电弧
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
    ctx.strokeStyle = 'rgba(228,196,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x + g.dir * 26, y0 + side * r * (0.20 + jit * 0.16));
    ctx.lineTo(x + g.dir * 46, y0 + side * r * (0.12 + jit * 0.4));
    ctx.stroke();
  }
  ctx.restore();

  beamMuzzle(g);
  ctx.restore();
}

// ================= 对波 · 撞击点 =================
// 两道相向的光束在中点顶住时画在这里：一团过曝白核 + 放射电弧 + 竖向压面。
// 光束本身的锥形由 drawAmberBeam / drawPurityBeam 各自按 cut 截断，这一层只负责「撞」的那一下。
function drawBeamClash() {
  const c = BEAM_CLASH;
  if (!c) return;
  const x = c.x, y = c.y, t = frame;
  const pulse = 0.86 + Math.sin(t * 0.42) * 0.14;
  // 两道炮口的间距越小，火花收得越小 —— 贴脸对波时不至于整团白核糊住两个人
  const sc = clamp(Math.abs(c.a.x0 - c.c.x0) / 460, 0.42, 1.1);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  // ① 外层辉光（紫 → 蓝白，两色混在一起）
  const r1 = 132 * pulse * sc;
  const g1 = ctx.createRadialGradient(x, y, 0, x, y, r1);
  g1.addColorStop(0, 'rgba(255,255,255,0.72)');
  g1.addColorStop(0.22, 'rgba(226,196,255,0.42)');
  g1.addColorStop(0.55, 'rgba(150,110,255,0.16)');
  g1.addColorStop(1, 'rgba(110,60,220,0)');
  ctx.fillStyle = g1;
  ctx.beginPath(); ctx.arc(x, y, r1, 0, Math.PI * 2); ctx.fill();
  // ② 白核
  const r2 = 34 * pulse * sc;
  const g2 = ctx.createRadialGradient(x, y, 0, x, y, r2);
  g2.addColorStop(0, 'rgba(255,255,255,1)');
  g2.addColorStop(0.55, 'rgba(248,240,255,0.92)');
  g2.addColorStop(1, 'rgba(206,170,255,0)');
  ctx.fillStyle = g2;
  ctx.beginPath(); ctx.arc(x, y, r2, 0, Math.PI * 2); ctx.fill();
  // ③ 放射状电弧：从撞击点往外乱窜
  ctx.lineCap = 'round';
  for (let i = 0; i < 11; i++) {
    const seed = i * 3.7 + Math.floor(t / 2) * 0.9;
    const a = stormNoise(seed) * Math.PI * 2;
    const L = (46 + stormNoise(seed + 2.3) * 78) * sc;
    const w = 1.2 + stormNoise(seed + 4.1) * 2.4;
    const bend = (stormNoise(seed + 6.7) * 2 - 1) * 26 * sc;
    ctx.strokeStyle = 'rgba(255,246,255,' + (0.35 + stormNoise(seed + 8.2) * 0.5).toFixed(2) + ')';
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10);
    ctx.lineTo(x + Math.cos(a) * L * 0.55 + Math.cos(a + 1.4) * bend,
               y + Math.sin(a) * L * 0.55 + Math.sin(a + 1.4) * bend);
    ctx.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L);
    ctx.stroke();
  }
  // ④ 竖向压面：两股力量顶出来的那道窄光带
  const wallH = (96 + Math.sin(t * 0.5) * 12) * sc;
  const gw = ctx.createLinearGradient(0, y - wallH, 0, y + wallH);
  gw.addColorStop(0, 'rgba(255,255,255,0)');
  gw.addColorStop(0.5, 'rgba(255,255,255,0.85)');
  gw.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gw;
  ctx.fillRect(x - 5, y - wallH, 10, wallH * 2);
  ctx.restore();
}

// 幻兽琥珀 · 肉体即将崩解：倒计时剩不到 5 秒时，屏幕四边泛起血红 ——
// 越接近归零，血色越浓、边缘越往中间蚕食、呼吸越促；冲击波把倒计时拖过 0 后仍在报警
const AMBER_WARN = 300;                 // 5 秒
function drawAmberCollapseWarn() {
  const g = gojo;
  if (!g || g.key !== 'kashimo' || state !== 'play') return;
  const pending = !!g.amberPendingDeath;                 // 倒计时已归零但冲击波还在放
  if (!pending && !(g.amber > 0 && g.amber <= AMBER_WARN)) return;
  const k = pending ? 1 : 1 - g.amber / AMBER_WARN;      // 0 → 1：越接近归零越强
  // 呼吸（不是频闪）：一轮完整的明 → 暗 → 明。起初约 2.7 秒一轮，越接近归零越促，
  // 最短约 1.5 秒一轮；用余弦做平滑起落，且暗下去也留 62% 的底，不做成一闪一闪
  const period = 160 - 70 * k;
  const breath = 0.5 - 0.5 * Math.cos(frame * (Math.PI * 2 / period));
  const a = clamp((0.16 + 0.42 * k) * (0.62 + 0.38 * breath), 0, 0.68);   // 血色浓度
  const th = 26 + 96 * k;                                // 边缘厚度（往中间蚕食）
  const edge = '255,26,34';
  ctx.save();
  let gr = ctx.createLinearGradient(0, 0, 0, th);
  gr.addColorStop(0, 'rgba(' + edge + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + edge + ',0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, W, th);
  gr = ctx.createLinearGradient(0, H, 0, H - th);
  gr.addColorStop(0, 'rgba(' + edge + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + edge + ',0)');
  ctx.fillStyle = gr; ctx.fillRect(0, H - th, W, th);
  gr = ctx.createLinearGradient(0, 0, th, 0);
  gr.addColorStop(0, 'rgba(' + edge + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + edge + ',0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, th, H);
  gr = ctx.createLinearGradient(W, 0, W - th, 0);
  gr.addColorStop(0, 'rgba(' + edge + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + edge + ',0)');
  ctx.fillStyle = gr; ctx.fillRect(W - th, 0, th, H);
  // 四个角再压一层暗红，做出「从边缘往里烧」的焦痕
  const cw = 66 + 96 * k;
  for (const c of [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]]) {
    const cg = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], cw);
    cg.addColorStop(0, 'rgba(130,0,12,' + (a * 0.85) + ')');
    cg.addColorStop(1, 'rgba(130,0,12,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(c[2] > 0 ? 0 : W - cw, c[3] > 0 ? 0 : H - cw, cw, cw);
  }
  ctx.restore();
}
