/* ============================================================
   分享战绩卡
   ------------------------------------------------------------
   整张卡由 Canvas 现场合成（1600×900），下面的 SCARD 就是参数表，
   改数值就能改外观。

   背景是 kard/ 下的十二张整卡图（1600×900，jpg），每生成一张卡随机挑一张
   铺满画布，左侧再压一层渐变遮罩保证文字可读。

   ⚠ 素材从「内嵌 base64」改成了「独立 jpg 文件」，代价要说清楚：
     · 平台（https）下同源，drawImage 不会污染画布，导出正常。
     · 本地 file:// 双击打开时页面与图片不同源，画布会被判定「已污染」，
       toBlob() 抛 SecurityError —— 卡能画出来、能看，但导不出文件。
       这种情况下面会给出明确提示，不当作 bug 处理。
   要换图：直接把 kard/ 下的 jpg 覆盖成同名文件即可，不用改代码。
   ============================================================ */
const SCARD = {
  w: 1600, h: 900,
  split: 988,
  art: {
    cx: 0.5, cy: 0.5, zoom: 1,             // cover 裁切：铺垫满 1600×900
    dim: 0.02,                             // 整图几乎不压暗（再压就闷了）
    scrimX: [0, 0.38, 0.55, 0.70, 0.82],    // 左侧遮罩的渐变停点（按卡宽比例）
    scrimA: [0.96, 0.93, 0.82, 0.34, 0],     // 文字区压够、右侧插画基本不动
    topFade: 150, bottomFade: 250
  },
  C: {
    bg: '#06070d', accent: '#7ecbff', title: '#9fd8ff',
    goldTop: '#fff2cd', goldBot: '#dfa93f',
    text: '#eef4ff', sub: '#7e8ca8', sub2: '#8c98b6', line: '#ffffff'
  },
  ch: { flip: 0, glow: 0.5, shadow: 0, opacity: 1 },
  T: {
    kicker: '宇宙无敌超级霹雳新宿决战 · 战 绩 战 报',
    roleLabel: '使 用 角 色',
    qrCaption: '扫码开玩，你打宿傩，真的！',
    footer: '作者 知无邪　·　交流群 1131650353'
  },
  L: {
    pad: 72, kickerY: 86, tdivY: 114, tdivW: 828,
    nameY: 302, titleY: 366, chipY: 396, chipH: 42, lineY: 496,
    scoreLabelY: 552, scoreY: 694,
    rankX: 425, rankY: 636, rankR: 70,
    statsY: 706, statsGap: 206, statBarW: 168,
    qrX: 1228, qrY: 594, qrSize: 243,
    bdivY: 836, bdivW: 800, footerY: 878,
    charX: 770, charY: 700, charH: 400
  },
  Z: {
    kicker: 21, kickerR: 17, roleLabel: 19, name: 88, nameGap: 8,
    title: 38, titleGap: 6, chip: 19, line: 20,
    scoreLabel: 19, score: 142, rankLabel: 19, rank: 54,
    statK: 17, statV: 31, qrCaption: 17, footer: 18
  }
};

// kard/ 下的背景图，顺序与 SHARE_SKINS 一一对应。
// 第一次生成战绩卡时才去取，省首屏下载。
const SHARE_BG_URLS = [
  'kard/gojo.jpg', 'kard/sukuna.jpg', 'kard/megumi.jpg',
  'kard/toji.jpg', 'kard/itadori.jpg', 'kard/okkotsu.jpg',
  'kard/geto.jpg', 'kard/higuruma.jpg',
  'kard/jogo.jpg', 'kard/kashimo.jpg', 'kard/kinji.jpg', 'kard/mahito.jpg', 'kard/naoya.jpg', 'kard/kasumi.jpg', 'kard/todo.jpg', 'kard/uraume.jpg', 'kard/todo2.jpg', 'kard/yuki.jpg', 'kard/yuki2.jpg', 'kard/choso.jpg', 'kard/kasumi2.jpg', 'kard/kasumi3.jpg', 'kard/gojo2.jpg', 'kard/naoko.jpg', 'kard/gojo3.jpg',
  'kard/gojo4.jpg'
];
// 每套背景各自的点缀色（下标与 SHARE_BG_URLS 一一对应），免得红线稿配霓虹蓝
const SHARE_SKINS = [
  { accent: '#7ecbff', title: '#9fd8ff', zoom: 1, cx: 0.5, cy: 0.5 },   // GOJO：整图铺满
  { accent: '#ff8f6a', title: '#ffb391', zoom: 1, cx: 0.5, cy: 0.5 },   // SUKUNA
  { accent: '#8fa6ff', title: '#b7c6ff', zoom: 1, cx: 0.5, cy: 0.5 },   // MEGUMI
  { accent: '#c9b483', title: '#e3d3a8', zoom: 1, cx: 0.5, cy: 0.5 },   // TOJI
  { accent: '#ff7a8a', title: '#ffa3ae', zoom: 1, cx: 0.5, cy: 0.5 },   // ITADORI
  { accent: '#b9cdf0', title: '#dbe8ff', zoom: 1, cx: 0.5, cy: 0.5 },   // OKKOTSU
  { accent: '#b49cff', title: '#d3c4ff', zoom: 1, cx: 0.5, cy: 0.5 },   // GETO：紫
  { accent: '#ffd76a', title: '#ffe6a8', zoom: 1, cx: 0.5, cy: 0.5 },   // HIGURUMA：金
  { accent: '#ff6a26', title: '#ffb07a', zoom: 1, cx: 0.5, cy: 0.5 },   // JOGO：熔岩橙红
  { accent: '#9b6bff', title: '#d8c2ff', zoom: 1, cx: 0.5, cy: 0.5 },   // KASHIMO：雷紫
  { accent: '#2fe0c2', title: '#8ef0dc', zoom: 1, cx: 0.5, cy: 0.5 },   // KINJI：咒力翠青
  { accent: '#5a7dff', title: '#9fb6ff', zoom: 1, cx: 0.5, cy: 0.5 },   // MAHITO：灵魂钴蓝
  { accent: '#e2cc75', title: '#f4e5ad', zoom: 1, cx: 0.5, cy: 0.5 },
  { accent: '#92d6ef', title: '#d5f3ff', zoom: 1, cx: 0.5, cy: 0.5 },
  { accent: '#efbc89', title: '#f7d9b6', zoom: 1, cx: 0.5, cy: 0.5 },  // TODO：橙褐
  { accent: '#b4d7ea', title: '#dceff8', zoom: 1, cx: 0.5, cy: 0.5 },
  { accent: '#f6b6e2', title: '#ffe5f5', zoom: 1, cx: 0.5, cy: 0.5 },
  { accent: '#e7ba76', title: '#ffe3b2', zoom: 1, cx: 0.5, cy: 0.5 },
  { accent:'#db9eb4', title:'#ffe7ee', zoom:1, cx:.5, cy:.5 },
  { accent:'#dd8792', title:'#ffdde0', zoom:1, cx:.5, cy:.5 }, // 胀相
  { accent: '#82d7ec', title: '#ddfaff', zoom: 1, cx: 0.5, cy: 0.5 }, // 水色绮遇
  { accent: '#b2b9e4', title: '#fff1d6', zoom: 1, cx: 0.5, cy: 0.5 }, // 夏祭猫影
  { accent: '#ef9179', title: '#ffe1bc', zoom: 1, cx: 0.5, cy: 0.5 }, // 夏日闲游
  { accent: '#e0e76b', title: '#f1f5af', zoom: 1, cx: 0.5, cy: 0.5 }, // 禅院直子
  { accent: '#b7afff', title: '#ede8ff', zoom: 1, cx: 0.5, cy: 0.5 }, // 苍眸喵姬
  { accent: '#72deff', title: '#e5faff', zoom: 1, cx: 0.5, cy: 0.5 }, // 高专五条悟
];

let SHARE_IMGS = null;       // { arts: [背景图], qr }，解码一次缓存住
let LAST_END = null;         // showEnd 里写入：{ win, r, line }
let shareReady = false, shareBusy = false;   // 卡片是否已经画好（画在 #shareCanvas 上，不导出文件）
let shareBgNow = -1;         // 本张卡用的背景下标（-1 = 尚未选择），点「换背景」时按它往后轮换
let shareFromEnd = false;      // true = 这张卡是战斗结算直接弹出的（关掉就等于「返回」）
let shareToBrawl = false;      // 关掉卡片回哪里：true = 乱斗编成，false = 剧情选人

/* ---------- 小工具（和编辑器同一套） ---------- */
function scA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}
function scRR(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
function scCrop(c, img, cx, cy, zoom, pw, ph, x, y) {
  const srcW = img.width, srcH = img.height;
  let sh = srcH / Math.max(.2, zoom);
  let sw = sh * (pw / ph);
  if (sw > srcW) { sw = srcW; sh = sw * (ph / pw); }
  let sx = cx * srcW - sw / 2, sy = cy * srcH - sh / 2;
  sx = Math.max(0, Math.min(srcW - sw, sx));
  sy = Math.max(0, Math.min(srcH - sh, sy));
  c.drawImage(img, sx, sy, sw, sh, x, y, pw, ph);
}
// 左侧文字遮罩 + 上下暗角：背景图铺满整张卡之后，靠它把文字区压回可读的暗色
function scCardScrim(c, W, H, A, bg) {
  const xs = A.scrimX.map(v => v * W);
  const x1 = xs[xs.length - 1];
  const g = c.createLinearGradient(0, 0, x1, 0);
  A.scrimA.forEach((a, i) => g.addColorStop(xs[i] / x1, scA(bg, a)));
  c.fillStyle = g; c.fillRect(0, 0, x1 + 2, H);
  if (A.topFade > 0) scLg(c, 0, 0, 0, A.topFade, [scA(bg, .38), scA(bg, 0)], 0, 0, W, A.topFade);
  if (A.bottomFade > 0) {
    scLg(c, 0, H - A.bottomFade, 0, H, [scA(bg, 0), scA(bg, .62)], 0, H - A.bottomFade, W, A.bottomFade);
  }
}
function scLg(c, x0, y0, x1, y1, stops, rx, ry, rw, rh) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  c.fillStyle = g;
  c.fillRect(rx === undefined ? Math.min(x0, x1) : rx,
    ry === undefined ? Math.min(y0, y1) : ry,
    rw === undefined ? (Math.abs(x1 - x0) || 1) : rw,
    rh === undefined ? (Math.abs(y1 - y0) || 1) : rh);
}
function scSpaced(c, text, x, y, gap, align) {
  const chars = Array.from(String(text));
  const ws = chars.map(ch => c.measureText(ch).width);
  const total = ws.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const old = c.textAlign;
  c.textAlign = 'left';
  chars.forEach((ch, i) => { c.fillText(ch, cx, y); cx += ws[i] + gap; });
  c.textAlign = old;
  return total;
}
function scHexPath(c, cx, cy, r) {
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 3;
    const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
    i ? c.lineTo(px, py) : c.moveTo(px, py);
  }
  c.closePath();
}
function scFont(sz, w) {
  return (w || 400) + ' ' + sz + 'px "Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif';
}
function scToday() {
  const n = new Date();
  return n.getFullYear() + '.' + String(n.getMonth() + 1).padStart(2, '0') + '.' + String(n.getDate()).padStart(2, '0');
}

/* ---------- 卡片绘制 ---------- */
function drawShareCard(c, img, d) {
  const W = SCARD.w, H = SCARD.h, SW = SCARD.split, P = SCARD.L.pad;
  const K = SCARD.L, Z = SCARD.Z, T = SCARD.T, CH = SCARD.ch, A = SCARD.art;
  const C = Object.assign({}, SCARD.C, img.skin || {});   // 点缀色跟着背景走

  /* 背景：GOJO / SUKUNA 整卡铺满，左侧压一层渐变遮罩保证文字可读 */
  c.fillStyle = C.bg; c.fillRect(0, 0, W, H);
  if (img.art) {
    const SK = img.skin || {}, skx = SK.cx, skz = SK.zoom;
    scCrop(c, img.art, skx == null ? A.cx : skx, A.cy, skz == null ? A.zoom : skz, W, H, 0, 0);
    if (A.dim > 0) { c.fillStyle = scA('#000000', A.dim); c.fillRect(0, 0, W, H); }
    scCardScrim(c, W, H, A, C.bg);
  } else {
    // 素材没加载出来时的兜底：铺一层暗色渐变，别留一块生硬的黑
    scLg(c, 0, 0, W, H, [scA('#141a2c', 1), scA('#05060b', 1)], 0, 0, W, H);
  }

  /* 角色模型（RIG 矢量；实际包围盒高 76.25 单位、鞋底比原点低 4.75 单位） */
  if (d.charKey && typeof RIG !== 'undefined') {
    const sc = K.charH / 76.25;
    const originY = K.charY - 4.75 * sc;
    if (CH.glow > 0) {
      const gr = c.createRadialGradient(K.charX, K.charY - K.charH * .45, 10,
        K.charX, K.charY - K.charH * .45, K.charH * .82);
      gr.addColorStop(0, scA(C.accent, CH.glow));
      gr.addColorStop(.55, scA(C.accent, CH.glow * .3));
      gr.addColorStop(1, scA(C.accent, 0));
      c.fillStyle = gr;
      c.fillRect(K.charX - K.charH, K.charY - K.charH * 1.5, K.charH * 2, K.charH * 2);
    }
    c.save();
    c.globalAlpha = CH.opacity;
    if (CH.shadow) {
      c.save();
      c.globalAlpha = CH.opacity * .55;
      c.fillStyle = '#000';
      c.beginPath();
      c.ellipse(K.charX, K.charY + 2, K.charH * .19, K.charH * .025, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    c.translate(K.charX, originY);
    c.scale(CH.flip ? -sc : sc, sc);
    RIG.draw(c, (d.skin && d.skin.model) || d.charKey, null, RIG.poseIdle(d.charKey, 0));
    c.restore();
  }

  /* 顶部 */
  c.textAlign = 'left';
  c.font = scFont(Z.kicker); c.fillStyle = scA('#cbb8ee', .78);
  scSpaced(c, T.kicker, P, K.kickerY, 4);
  c.font = scFont(Z.kickerR); c.fillStyle = scA(C.sub2, .95);
  c.textAlign = 'right';
  scSpaced(c, d.date, SW - P + 12, K.kickerY, 1, 'right');
  c.textAlign = 'left';
  c.fillStyle = scA(C.line, .10);
  c.fillRect(P, K.tdivY, K.tdivW, 1);

  /* 角色名 */
  c.font = scFont(Z.roleLabel); c.fillStyle = scA(C.sub, .95);
  scSpaced(c, T.roleLabel, P, K.nameY - Z.name * .95, 4);
  c.font = scFont(Z.name, 700); c.fillStyle = C.text;
  scSpaced(c, d.name, P - 2, K.nameY, Z.nameGap);

  /* 胜负标题 */
  c.font = scFont(Z.title, 700);
  c.fillStyle = d.draw ? '#ffcf8f' : d.win ? C.title : '#ff9d9d';
  scSpaced(c, d.title, P, K.titleY, d.title.length <= 2 ? 26 : Z.titleGap);

  /* 难度 */
  c.font = scFont(Z.chip); c.fillStyle = scA('#c8bceb', .9);
  const cw = c.measureText(d.chip).width + 40;
  scRR(c, P, K.chipY, cw, K.chipH, K.chipH / 2);
  c.strokeStyle = scA('#a078ff', .4); c.lineWidth = 1; c.stroke();
  c.fillText(d.chip, P + 20, K.chipY + K.chipH * .66);
  if (d.playerId) {
    const idX = P + cw + 18;
    const idWidth = Math.min(400, c.measureText(d.playerId).width + 56);
    scRR(c, idX, K.chipY, idWidth, K.chipH, K.chipH / 2);
    c.fillStyle = scA('#100d19', .72); c.fill();
    c.strokeStyle = scA(C.accent, .48); c.stroke();
    c.textAlign = 'center';
    c.fillStyle = C.text;
    c.fillText(d.playerId, idX + idWidth / 2, K.chipY + K.chipH * .66, idWidth - 56);
    c.textAlign = 'left';
  }

  /* 台词：长句会一路顶到角色身上，先量宽、再把字号收进安全区；
     靠右的字符压在辉光上，加一层暗影保证可读 */
  const lineChars = Array.from(String(d.line));
  let lfs = Z.line;
  c.font = scFont(lfs);
  const lineWidth = () => lineChars.reduce((a, ch) => a + c.measureText(ch).width, 0) + Math.max(0, lineChars.length - 1);
  if (lineWidth() > 612) { lfs = Math.max(15, lfs * 612 / lineWidth()); c.font = scFont(lfs); }
  c.save();
  c.shadowColor = scA('#000000', .92);
  c.shadowBlur = 12;
  c.fillStyle = scA('#aab5d0', .95);
  scSpaced(c, d.line, P, K.lineY, 1);
  c.restore();

  /* 评分 / 比分：四位数会撞到右边的评级六边形，
     所以先量宽 → 六边形右让 → 还挤不下才缩字号（乱斗画比分，无六边形） */
  c.font = scFont(Z.scoreLabel); c.fillStyle = scA(C.sub, .95);
  scSpaced(c, d.scoreLabel || '评 分', P, K.scoreLabelY, 5);
  const scoreTxt = String(d.score);
  let sfs = Z.score, rankX = K.rankX;
  c.font = scFont(sfs, 700);
  let swid = c.measureText(scoreTxt).width;
  const needX = (P - 4) + swid + 16 + K.rankR;
  if (needX > rankX) {
    rankX = Math.min(needX, K.rankX + 172);
    const avail = rankX - K.rankR - 16 - (P - 4);
    if (swid > avail) { sfs = Math.max(64, sfs * avail / swid); c.font = scFont(sfs, 700); }
  }
  const grad = c.createLinearGradient(0, K.scoreY - sfs * .8, 0, K.scoreY);
  grad.addColorStop(0, C.goldTop); grad.addColorStop(1, C.goldBot);
  c.fillStyle = grad;
  c.fillText(scoreTxt, P - 4, K.scoreY);

  /* 段位（乱斗模式不计分，跳过） */
  if (!d.noRank) {
    c.textAlign = 'center';
    scHexPath(c, rankX, K.rankY, K.rankR);
    c.strokeStyle = scA(d.rankColor, .85); c.lineWidth = 2.5; c.stroke();
    c.font = scFont(Z.rankLabel); c.fillStyle = scA(C.sub, .9);
    scSpaced(c, '评 级', rankX, K.rankY - K.rankR - 20, 4, 'center');
    c.font = scFont(Z.rank, 700); c.fillStyle = d.rankColor;
    const rankSize = Math.min(Z.rank, Z.rank * K.rankR * 1.44 / Math.max(1,c.measureText(d.rank).width));
    c.font = scFont(rankSize, 700);
    c.fillText(d.rank, rankX, K.rankY + rankSize * .34);
    c.textAlign = 'left';
  }

  /* 数据四格 */
  d.stats.forEach((s, i) => {
    const x = P + i * K.statsGap;
    c.fillStyle = scA(C.line, .10);
    c.fillRect(x, K.statsY, K.statBarW, 1);
    c.font = scFont(Z.statK); c.fillStyle = scA(C.sub2, .95);
    scSpaced(c, s[0], x, K.statsY + 38, 2);
    c.font = scFont(Z.statV, 700); c.fillStyle = C.text;
    c.fillText(s[1], x, K.statsY + 82);
  });

  /* 二维码：放大近两倍，关掉插值让模块保持锐利 */
  if (img.qr) {
    const smp = c.imageSmoothingEnabled;
    c.imageSmoothingEnabled = false;
    c.fillStyle = '#fff';
    scRR(c, K.qrX, K.qrY, K.qrSize, K.qrSize, K.qrSize * .05); c.fill();
    const qp = K.qrSize * .085;
    c.drawImage(img.qr, K.qrX + qp, K.qrY + qp, K.qrSize - qp * 2, K.qrSize - qp * 2);
    c.imageSmoothingEnabled = smp;
    c.textAlign = 'center';
    c.font = scFont(Z.qrCaption); c.fillStyle = scA('#d2d8eb', .9);
    c.fillText(T.qrCaption, K.qrX + K.qrSize / 2, K.qrY + K.qrSize + 26);
    c.textAlign = 'left';
  }

  /* 页脚 */
  c.fillStyle = scA(C.line, .10);
  c.fillRect(P, K.bdivY, K.bdivW, 1);
  c.font = scFont(Z.footer); c.fillStyle = scA(C.sub2, .95);
  scSpaced(c, T.footer, P, K.footerY, 1);
}

/* ---------- 乱斗战绩表（MOBA 式）：左上比分 + 三行队员数据 + 右侧 MVP 立绘 ---------- */
function bwNum(n) {
  return String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
function drawBrawlCard(c, img, d) {
  const W = SCARD.w, H = SCARD.h, SW = SCARD.split, P = SCARD.L.pad;
  const T = SCARD.T, A = SCARD.art;
  const C = Object.assign({}, SCARD.C, img.skin || {});   // 点缀色跟着背景走
  const bw = d.brawlCard || {};
  const team = (bw.team || []).filter(Boolean);
  const mvp = team.find(x => x.mvp) || team[0] || null;
  const maxDealt = Math.max(1, ...team.map(m => m.dealt));
  const maxTaken = Math.max(1, ...team.map(m => m.taken));

  /* 背景：与剧情卡同一套 —— 整卡铺满 + 左侧遮罩 */
  c.fillStyle = C.bg; c.fillRect(0, 0, W, H);
  if (img.art) {
    const SK = img.skin || {}, skx = SK.cx, skz = SK.zoom;
    scCrop(c, img.art, skx == null ? A.cx : skx, A.cy, skz == null ? A.zoom : skz, W, H, 0, 0);
    if (A.dim > 0) { c.fillStyle = scA('#000000', A.dim); c.fillRect(0, 0, W, H); }
    // 乱斗卡左半是表格，遮罩要比剧情卡铺得更宽，否则右侧列会飘在亮部上
    scCardScrim(c, W, H, Object.assign({}, A, {
      scrimX: [0, 0.46, 0.62, 0.74, 0.86],
      scrimA: [0.96, 0.94, 0.88, 0.42, 0]
    }), C.bg);
  } else {
    scLg(c, 0, 0, W, H, [scA('#141a2c', 1), scA('#05060b', 1)], 0, 0, W, H);
  }
  /* 顶部 */
  c.textAlign = 'left';
  c.font = scFont(21); c.fillStyle = scA('#cbb8ee', .78);
  scSpaced(c, '宇宙无敌超级霹雳新宿决战 · 死 灭 洄 游 战 报', P, 86, 4);
  c.textAlign = 'right'; c.font = scFont(17); c.fillStyle = scA(C.sub2, .95);
  scSpaced(c, d.date, SW - P + 12, 86, 1, 'right');
  c.textAlign = 'left';
  c.fillStyle = scA(C.line, .10); c.fillRect(P, 114, 844, 1);

  /* 胜负标题 */
  c.textAlign = 'left';
  c.font = scFont(52, 700); c.fillStyle = d.draw ? '#ffcf8f' : d.win ? C.title : '#ff9d9d';
  scSpaced(c, d.title, P - 2, 176, 12);
  // 联机：标题右边补一行小字，写明是谁战胜了谁（AI / 本地双人不画）
  if (d.vs) {
    c.textAlign = 'right';
    c.font = scFont(19); c.fillStyle = scA(C.sub, .92);
    scSpaced(c, d.vs, SW - P, 174, 1, 'right');
    c.textAlign = 'left';
  }

  /* 胶囊：难度 / 单局时长 / 总时长 */
  let cx = P;
  c.font = scFont(19);
  const chips = [
    // 联机对战的对手不是 AI，别在卡上写成「联机对战 AI」
    bw.ai === '联机对战' ? '联 机 对 战' : (bw.ai + ' AI'),
    '单 局 ' + (bw.singleSecs === 0 ? '不 限 时' : (bw.singleSecs || 60) + ' 秒'),
    '总 时 长 ' + fmtTime(bw.secs || 0),
    '血 量 ×' + bwHpMulOf(bw.hpMul || 1)
  ];
  for (const t of chips) {
    const w = c.measureText(t).width + 40;
    scRR(c, cx, 196, w, 38, 19);
    c.strokeStyle = scA('#a078ff', .42); c.lineWidth = 1; c.stroke();
    c.fillStyle = scA('#c8bceb', .92);
    c.fillText(t, cx + 20, 221);
    cx += w + 14;
  }

  /* 比分 */
  c.font = scFont(19); c.fillStyle = scA(C.sub, .95);
  scSpaced(c, '比 分', P, 282, 6);
  const g1 = c.createLinearGradient(0, 290, 0, 376);
  g1.addColorStop(0, C.goldTop); g1.addColorStop(1, C.goldBot);
  c.font = scFont(98, 700); c.fillStyle = g1;
  scSpaced(c, String(bw.score || '0 : 0'), P - 4, 376, 12);

  /* 阵容 */
  c.font = scFont(17); c.fillStyle = scA('#aab5d0', .95);
  scSpaced(c, '我方 ' + (bw.my || '') + '　VS　敌方 ' + (bw.foe || ''), P, 410, 1);

  /* 表头 */
  const cols = [[P, '角 色'], [396, '击 杀 / 阵 亡'], [520, '输 出'], [688, '承 伤'], [826, '评 分']];
  c.font = scFont(14); c.fillStyle = scA(C.sub2, .95);
  cols.forEach(([x, t]) => scSpaced(c, t, x, 450, 2));
  c.fillStyle = scA(C.line, .10); c.fillRect(P, 462, 844, 1);

  /* 三行队员 */
  team.forEach((m, i) => {
    const R = 462 + i * 104;
    if (m.mvp) { c.fillStyle = scA('#ffd76a', .05); c.fillRect(P - 12, R, 884, 104); }
    c.fillStyle = scA(C.line, .07); c.fillRect(P, R + 104, 844, 1);

    /* 头像：角色色底 + 矢量小人 */
    const col = (CHARS[m.key] && CHARS[m.key].color) || C.accent;
    c.save();
    c.beginPath(); scRR(c, P, R + 26, 52, 52, 13); c.clip();
    const pg = c.createLinearGradient(P, R + 26, P, R + 78);
    pg.addColorStop(0, scA(col, .36)); pg.addColorStop(1, '#0a0e18');
    c.fillStyle = pg; c.fillRect(P, R + 26, 52, 52);
    c.translate(P + 26, R + 26 + 49);
    const ps = 52 / 100; c.scale(ps, ps);
    if (typeof RIG !== 'undefined') { try { RIG.draw(c, m.model || m.key, null, RIG.poseIdle(m.key, 0)); } catch (e) {} }
    c.restore();
    c.strokeStyle = scA(col, .72); c.lineWidth = 1.4;
    scRR(c, P, R + 26, 52, 52, 13); c.stroke();

    /* 名字 + 顺位（MVP 顶上挂一枚徽章） */
    const nx = P + 66;
    if (m.mvp) {
      scRR(c, nx, R + 16, 54, 22, 11);
      c.fillStyle = scA('#ffd76a', .14); c.fill();
      c.strokeStyle = scA('#ffd76a', .55); c.lineWidth = 1; c.stroke();
      c.font = scFont(14); c.fillStyle = '#ffd76a';
      scSpaced(c, bw.mvpTag || 'MVP', nx + 5, R + 32, 1);
      c.font = scFont(29, 700); c.fillStyle = C.text;
      scSpaced(c, m.name, nx, R + 70, 3);
      c.font = scFont(15); c.fillStyle = scA(C.sub2, .95);
      scSpaced(c, m.role, nx, R + 92, 2);
    } else {
      c.font = scFont(29, 700); c.fillStyle = C.text;
      scSpaced(c, m.name, nx, R + 62, 3);
      c.font = scFont(15); c.fillStyle = scA(C.sub2, .95);
      scSpaced(c, m.role, nx, R + 86, 2);
    }

    /* K / D */
    c.font = scFont(34, 700);
    c.fillStyle = m.death === 0 ? '#8affc0' : C.text;
    c.fillText(m.kill + ' / ' + m.death, 396, R + 72);

    /* 输出 + 占比条 */
    c.font = scFont(29, 700); c.fillStyle = C.text;
    c.fillText(bwNum(m.dealt), 520, R + 66);
    c.fillStyle = scA('#ffffff', .10); c.fillRect(520, R + 78, 132, 4);
    c.fillStyle = scA(C.accent, .9); c.fillRect(520, R + 78, 132 * (m.dealt / maxDealt), 4);

    /* 承伤 + 占比条 */
    c.font = scFont(29, 700); c.fillStyle = C.text;
    c.fillText(bwNum(m.taken), 688, R + 66);
    c.fillStyle = scA('#ffffff', .10); c.fillRect(688, R + 78, 112, 4);
    c.fillStyle = scA('#ff8a8a', .9); c.fillRect(688, R + 78, 112 * (m.taken / maxTaken), 4);

    /* 评分 + 评级 */
    if (m.rating == null) {
      c.font = scFont(38, 700); c.fillStyle = scA(C.sub2, .85);
      c.fillText('—', 826, R + 72);
    } else {
      const g2 = c.createLinearGradient(0, R + 36, 0, R + 76);
      g2.addColorStop(0, C.goldTop); g2.addColorStop(1, C.goldBot);
      const rTxt = m.rating.toFixed(1);
      c.font = scFont(38, 700); c.fillStyle = g2;
      c.fillText(rTxt, 826, R + 72);
      // 评级跟着数字宽度走（11.1 这种四位数会顶到 S+ 上）
      const rw = c.measureText(rTxt).width;
      c.font = scFont(21, 700); c.fillStyle = m.rankColor || '#c8b8ff';
      c.fillText(m.rank, 826 + rw + 10, R + 70);
    }
  });

  /* 团队合计 + MVP */
  c.fillStyle = scA(C.line, .10); c.fillRect(P, 782, 844, 1);
  c.font = scFont(17); c.fillStyle = scA(C.sub2, .95);
  scSpaced(c, '全队输出 ' + bwNum(bw.dealt || 0) + '　·　全队承伤 ' + bwNum(bw.taken || 0) +
    '　·　DPM ' + bwNum(bw.dpm || 0) + '　·　击杀 ' + (bw.kills || 0) + ' / 阵亡 ' + (bw.deaths || 0), P, 814, 1);
  c.textAlign = 'right'; c.font = scFont(17, 700); c.fillStyle = '#ffd76a';
  scSpaced(c, (bw.mvpTag || 'MVP') + '　' + (bw.mvpName || ''), SW - P, 814, 2, 'right');
  c.textAlign = 'left';
  c.font = scFont(18); c.fillStyle = scA(C.sub2, .95);
  scSpaced(c, T.footer, P, 862, 1);

  /* 二维码 */
  if (img.qr) {
    const smp = c.imageSmoothingEnabled; c.imageSmoothingEnabled = false;
    const qx = 1330, qy = 600, qs = 196;
    c.fillStyle = '#fff'; scRR(c, qx, qy, qs, qs, qs * .05); c.fill();
    const qp = qs * .085;
    c.drawImage(img.qr, qx + qp, qy + qp, qs - qp * 2, qs - qp * 2);
    c.imageSmoothingEnabled = smp;
    c.textAlign = 'center'; c.font = scFont(16); c.fillStyle = scA('#d2d8eb', .9);
    c.fillText(T.qrCaption, qx + qs / 2, qy + qs + 24);
    c.textAlign = 'left';
  }
}

/* ---------- 数据装配 ---------- */
function shareData() {
  const e = LAST_END;
  const ck = e.charKey || (typeof gojo !== 'undefined' && gojo ? gojo.key : 'gojo');
  const c = CHARS[ck] || CHARS.gojo;
  const r = e.r;
  const isBW = !!e.brawl;      // 乱斗模式：比分 / 双方阵容（不计分、无评级）
  const rk = isBW||e.draw ? ['—', '#8affc0'] : rankOf(r.score);
  // 卡片上不画空格，改为负字距，标题按字数自适应间距
  const titleTxt = String((e.line && e.line.t) || (e.win ? '宿傩祓除' : '败北')).replace(/\s+/g, '');
  return {
    win: e.win,
    draw: !!e.draw,
    charKey: ck,
    skin: e.skin,
    name: characterDisplayName(ck, e.skin || null),
    playerId: isBW ? '' : (netMyNick().trim() || '挑战者'),
    title: titleTxt,
    line: (e.line && e.line.s) || '',
    chip: isBW ? ('死灭洄游 ' + ((e.brawl.myNames || []).length) + 'V' + ((e.brawl.foeNames || []).length) + ' · ' + e.brawl.score) : ('难度 · ' + DIFF.name),
    score: e.draw?'平局':isBW ? String(e.brawl.score).replace(/\s+/g, '') : String(r.score),
    scoreLabel: e.draw?'结 局':isBW ? '比 分' : '评 分',
    noRank: isBW||!!e.draw,
    rank: rk[0],
    rankColor: rk[1],
    date: scToday(),
    vs: (e.brawl && e.brawl.vs) || '',   // 联机：标题旁的「谁战胜了谁」
    brawlCard: isBW ? e.brawl : null,   // 有它就画 MOBA 式战绩表，否则还是剧情卡
    stats: isBW ? [
      ['时 间', fmtTime(r.secs)],
      ['全队输出', String(e.dealt != null ? e.dealt : 0)],
      ['全队受创', String(e.taken != null ? e.taken : 0)],
      [e.brawl.ai === '联机对战' ? '对 战' : 'AI 难度', String(e.brawl.ai || '—')]
    ] : [
      ['时 间', fmtTime(r.secs)],
      ['受到伤害', String(e.taken != null ? e.taken : Math.round(BATTLE.taken))],
      ['造成伤害', String(e.dealt != null ? e.dealt : Math.round(BATTLE.dealt))],
      ['抗 伤', Math.round(r.taken * 100) + '%']
    ]
  };
}

/* ---------- 图片资源（懒加载：不点分享就不解码） ---------- */
function scLoadImg(src) {
  return new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error('图片资源加载失败'));
    i.src = src;
  });
}
// 取 kard/ 下的背景图（只试一次，失败就退化成「没有背景的卡」）
async function scEnsureAssets(avoid, character, skin) {
  if (!SHARE_IMGS) {
    const one = (src) => src ? scLoadImg(src).catch(() => null) : Promise.resolve(null);
    SHARE_IMGS = {
      arts: await Promise.all(SHARE_BG_URLS.map(one)),
      qr: await one(window.SHARE_QR_SRC || '')
    };
  }
  const ok = [];
  const equippedArt = skin && skin.art;
  SHARE_IMGS.arts.forEach((a, i) => {
    if (a && (!Object.values(CHARACTER_SKINS).some(list => list.some(skin => skin.art === SHARE_BG_URLS[i])) || equippedArt === SHARE_BG_URLS[i])) ok.push(i);
  });
  // avoid = 当前这张：切背景时取它后面的下一张（末尾回到第一张）；加载失败的下标会在 ok 里被跳过
  let pick = 0;
  if (ok.length) {
    if (avoid < 0) {
      const preferred = SHARE_BG_URLS.indexOf(equippedArt || baseKardUrl(character || 'gojo'));
      const fallback = SHARE_BG_URLS.indexOf(baseKardUrl(character === 'mahoraga' ? 'megumi' : character || 'gojo'));
      pick = ok.includes(preferred) ? preferred : ok.includes(fallback) ? fallback : ok[0];
    } else {
      const cur = ok.indexOf(avoid);
      pick = ok[(cur + 1) % ok.length];
    }
  }
  return {
    art: SHARE_IMGS.arts[pick] || null,
    qr: SHARE_IMGS.qr,
    bg: pick,
    skin: SHARE_SKINS[pick] || null
  };
}

/* ---------- 把卡画到页面上的 canvas（不再导出文件，玩家自己截屏） ---------- */
function drawShareBoard(cvs, assets, cardData) {
  if (!cvs || !cardData) return;
  renderer.ui.paint(cvs,c=>{
    c.clearRect(0, 0, SCARD.w, SCARD.h);
    if (cardData.brawlCard) drawBrawlCard(c, assets, cardData);
    else drawShareCard(c, assets, cardData);
  });
}

/* ---------- 面板 ---------- */
function fitShareScale() {
  const el = document.getElementById('sharePanel');
  if (!el || !el.clientWidth) return;
  const fit = el.querySelector('.share-fit');
  if (!fit) return;
  // 卡片按「整列（标题+卡+按钮+提示）刚好装下」来放大，不再拿 960 宽的窄框去缩
  // 提示区多了一行「关注作者」的链接，预算高度从 610 放到 632
  const s = Math.max(.34, Math.min(2.60, el.clientWidth / 740, (el.clientHeight - 12) / 632));
  fit.style.zoom = s.toFixed(4);
}
function setShareHint() {
  const el = document.getElementById('shareHint');
  if (!el) return;
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) {
    el.innerHTML = '点 <b>全屏截图</b> 铺满整屏后直接截屏保存。';
  } else {
    el.innerHTML = '点 <b>全屏截图</b> 铺满整屏后直接截屏保存。';
  }
}
async function openShare(fromEnd, backLabel) {
  if (shareBusy) return;
  if (!LAST_END) return;
  shareBusy = true;
  shareFromEnd = !!fromEnd;
  if (shareFromEnd) endFrozen = true;      // 结算卡：背后的对局就此定格
  const rb2 = document.getElementById('shareReplay');
  // 乱斗卡：不计分、无评级、也不录像 —— 「观看回放」和「看排行榜」都不该出现在这张卡上。
  // （原先只看 shareFromEnd && LAST_REC，结果先打一局新宿决战、再打乱斗时，
  //   上一局留下的录像会让乱斗卡也冒出「观看回放」，点下去演的是新宿决战。）
  const bwCard = !!(LAST_END && LAST_END.brawl);
  if (rb2) rb2.style.display = (shareFromEnd && LAST_REC && !bwCard) ? '' : 'none';
  const rkBtn = document.getElementById('rkShareBtn');       // toy.js 注入的「看排行榜」
  if (rkBtn) rkBtn.style.display = bwCard||LAST_END.draw ? 'none' : '';
  if (window.ToyRank && window.ToyRank.showStoryUpload) window.ToyRank.showStoryUpload(LAST_END);
  const panel = document.getElementById('sharePanel');
  const cvs = document.getElementById('shareCanvas');
  const load = document.getElementById('shareLoading');
  const zoomTip = document.getElementById('shareZoomTip');
  const closeBtn = panel ? panel.querySelector('.share-close') : null;
  // 关掉这张卡之后回哪儿：剧情=选人，乱斗=编成；联机结算卡允许「再战一局」或「离开房间」
  if (closeBtn) closeBtn.textContent = (NETG.on && shareFromEnd) ? '离 开 房 间' : (backLabel || (shareFromEnd ? '返 回 选 人' : '关 闭'));
  if (typeof syncRematchUI === 'function') syncRematchUI();
  shareReady = false;
  if (cvs) {
    cvs.classList.remove('ready');
    const c0 = cvs.getContext('2d');
    if (c0) c0.clearRect(0, 0, SCARD.w, SCARD.h);
  }
  if (zoomTip) zoomTip.classList.remove('on');
  load.style.display = 'block';
  load.textContent = '正在生成…';
  panel.style.display = 'flex';
  fitShareScale();
  if(window.Dec24 && fromEnd && !bwCard)Dec24.reward();
  setShareHint();
  try {
    const data = shareData();
    const assets = await scEnsureAssets(-1, data.charKey, data.skin);
    if (!bwCard) data.playerId = netMyNick().trim() || data.playerId;
    shareBgNow = assets.bg;
    drawShareBoard(cvs, assets, data);
    shareReady = true;
    if (cvs) cvs.classList.add('ready');
    load.style.display = 'none';
    if (zoomTip) zoomTip.classList.add('on');   // 卡画出来了才提示「点卡片放大」
    sfx.blink();
  } catch (err) {
    load.textContent = '生成失败：' + (err && err.message ? err.message : err);
  }
  shareBusy = false;
}

/* ---------- 全屏看卡 ----------
   有些手机/内置浏览器既不能保存也不能下载图片，所以给一条「放大后自己截屏」的路。
   点缩略图 → 整屏黑底铺满卡片，卡片本身不参与任何 UI 缩放，截出来就是干净的一张。 */
let lightTipTimer = null, shotDownAt = 0;
function shotDown() { shotDownAt = Date.now(); }
function shotTap() {
  if (Date.now() - shotDownAt > 700) return;   // 长按（微信长按存图）后松手的那一下不算点击
  openLight();
}
function openLight() {
  if (!shareReady || shareBusy) return;        // 还在生成中
  const box = document.getElementById('shareLight');
  const src = document.getElementById('shareCanvas');
  const dst = document.getElementById('shareLightCanvas');
  if (!box || !src || !dst) return;
  // canvas → canvas 只是复制像素，不读回数据，所以外部图片不会造成污染
  const c = dst.getContext('2d');
  c.clearRect(0, 0, SCARD.w, SCARD.h);
  c.drawImage(src, 0, 0);
  box.classList.remove('tip-off');
  box.style.display = 'flex';
  clearTimeout(lightTipTimer);
  // 提示字停 2.6 秒自己淡出，免得截进图里
  lightTipTimer = setTimeout(() => box.classList.add('tip-off'), 2600);
}
function closeLight() {
  const box = document.getElementById('shareLight');
  if (!box) return;
  box.style.display = 'none';
  box.classList.remove('tip-off');
  clearTimeout(lightTipTimer);
}

function closeShare() {
  if(window.Dec24&&Dec24.dismissReward)Dec24.dismissReward();
  endFrozen = false;            // 卡片关掉：解除定格，回选人 / 编成界面
  if (window.ToyRank && window.ToyRank.showStoryUpload) window.ToyRank.showStoryUpload(null);
  closeLight();                                 // 面板关了，全屏也得跟着关
  const panel = document.getElementById('sharePanel');
  if (panel) panel.style.display = 'none';
  const cvs = document.getElementById('shareCanvas');
  if (cvs) {
    cvs.classList.remove('ready');
    const c = cvs.getContext('2d');
    if (c) c.clearRect(0, 0, SCARD.w, SCARD.h);
  }
  const zoomTip = document.getElementById('shareZoomTip');
  if (zoomTip) zoomTip.classList.remove('on');
  shareReady = false;
  // 战斗结算直接弹出的卡：关掉就回到各自的入口界面（这时没有数据面板可回）
  if (typeof syncRematchUI === 'function') syncRematchUI(true);
  if (shareFromEnd) {
    shareFromEnd = false;
    if (shareToBrawl) {
      shareToBrawl = false;
      if (NETG.on && typeof closeFriendRoom === 'function') closeFriendRoom('已离开房间。');
      else brawlBackToSetup();
    }
    else endBack();
  }
}

/* ---------- 换背景 ----------
   面板里就地重抽一张背景重画，不重开面板、不重打一局。
   只换背景图和点缀色，卡片数据（评分/战绩）完全不动。 */
async function shareSwapBg() {
  if (shareBusy || !shareReady) return;
  const cvs = document.getElementById('shareCanvas');
  const btn = document.getElementById('shareSwap');
  if (!cvs) return;
  shareBusy = true;
  if (btn) btn.disabled = true;
  try {
    // 传当前下标 → 一定换成另一张；两张都坏了会退回同一张，不影响出图
    const data = shareData();
    const assets = await scEnsureAssets(shareBgNow, data.charKey, data.skin);
    drawShareBoard(cvs, assets, data);
    shareBgNow = assets.bg;
    sfx.blink();
  } catch (err) {
    // 换背景失败就保持原样，弹面板去骂人反而更烦
  }
  if (btn) btn.disabled = false;
  shareBusy = false;
}
(function bindShareSwap() {
  const btn = document.getElementById('shareSwap');
  if (!btn) return;
  btn.addEventListener('click', (e) => { e.preventDefault(); shareSwapBg(); });
})();

/* Esc 关掉全屏看卡 / 分享面板（拦在游戏自己的按键处理之前） */
window.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const l = document.getElementById('shareLight');
  if (l && l.style.display === 'flex') {       // 先退全屏，再退面板
    closeLight();
    e.stopPropagation();
    return;
  }
  const p = document.getElementById('sharePanel');
  if (p && p.style.display === 'flex') {
    closeShare();
    e.stopPropagation();
  }
}, true);
window.addEventListener('resize', () => {
  const p = document.getElementById('sharePanel');
  if (p && p.style.display === 'flex') fitShareScale();
});
