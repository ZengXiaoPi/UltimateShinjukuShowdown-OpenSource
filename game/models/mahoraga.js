// ============================================================
// 人物模型 v4 定稿：2.5 头身 / 60px / 纯矩形 / 无描边 / 无关节
// 整块包进 IIFE —— 里面同样有 CHARS / R / mix / easeIn 这些名字，
// 直接摊到全局会和游戏本身的同名变量打架。
// ============================================================
/* ============================================================
   魔虚罗 · 绘制模块 v7（用户提供，已内联）
   ------------------------------------------------------------
   内部仍是用户文件原样：只把 window.MAHO 改成 const MAHO，
   包装函数收成 IIFE 并 return 出去，其它一个字符没动。
   游戏里所有画魔虚罗的地方（剧情敌人 / 伏黑惠召唤 / 玩家选用 /
   立绘卡片）都在 RIG.drawFigure 顶部统一转到这里。
   ============================================================ */
/* =========================================================
   魔虚罗 · 独立绘制模块 v7
   ---------------------------------------------------------
   形体（躯干 / 腿 / 头 / 后臂）1:1 照抄游戏 RIG 的矩形语言：
     · 躯干 = 一个 rect + 背侧暗 + 正面亮 + 下摆压暗
     · 腿   = 矩形长条，平切收口，没有脚、没有脚趾
     · 头   = 一个正圆 + 上下极轻明度差，脸上不留五官
     · 手臂 = 矩形长条 + 小方块手，没有手指
   只在这套骨架上追加三样自制品：
     · 服饰：破布长裙 / 腰带 / 腰下灰布带 / 黑绳四珠项链 / 脚踝绑带
     · 面部：空的（脸上不放任何东西）
     · 上身：肌肉只用实色平涂的明暗色块交代
     · 一条手臂：末端收成长尖刺，比另一只手更长

   调用：
     window.MAHO.draw(ctx, { x, y, scale, face, alpha, pose })
   pose: bob lean lunge armA foreA armB foreB
         legSwingA legSwingB legLiftA legLiftB
         wheel skirtBack headTilt
         armFrom  —— 尖刺臂的“起手角”。与 armA 差超过 0.75 时
                     自动补一道弧带残影，用来表现八握剑极快的砸落
         skirtFlap —— 裙摆甩动，-1..1 一个迈步周期来回一次

   铁律：只用 fill()，不用 stroke()，不用渐变，不用阴影。
   ========================================================= */
const MAHO = (function () {
  'use strict';

  var TAU = Math.PI * 2;

  /* ---------------- 体格：直接取 RIG.CHARS.mahoraga.pro ---------------- */
  var T = {
    headR: 13, neck: 1, torso: 27, leg: 28,
    chest: 30, hip: 25,
    armW: 11.0, armL: 26, legW: 13,
    hipSpread: 3.2
  };
  T.TOTAL = T.leg + T.torso + T.neck + T.headR * 2;   // 82

  var HIP_Y = -T.leg;                                  // -28
  var SH_LOCAL = -T.torso;                             // -27（相对髋）
  var HEAD_LOCAL = SH_LOCAL - T.neck - T.headR;        // -41（相对髋）
  var SH_X = T.chest * 0.5 + T.armW * 0.30;            // 18.3

  /* ---------------- 色板：冷白骨 / 墨黑布 / 暗金 ---------------- */
  var C = {
    skin:    '#e7e1f1',
    skinDk:  '#b9afcc',
    skinLt:  '#fbf9ff',
    bone:    '#f5f2ff',
    boneDk:  '#c9bfdb',
    gold:    '#c8b878',
    goldLt:  '#e6d59a',
    goldDk:  '#6a5b2c',
    goldRing:'#332c48',
    cloth:   '#252c3c',
    clothDk: '#11151f',
    clothLt: '#3b4558',
    wrap:    '#a4aab8',        /* 腰下布带：灰，别和肤色撞 */
    wrapDk:  '#6f7583',
    bead:    '#0d0f16',
    pearl:   '#f7f4ff',
    pearlDk: '#b3a7c9',
    legF:    '#ddd6ec',
    legB:    '#b2a8c8',
    armF:    '#e1dbef',
    armB:    '#b9afd0'
  };

  /* ---------------- 颜色工具（照搬 RIG 的 shade / mix 语义） ---------------- */
  function n(v) { return parseInt(v.slice(1), 16); }
  function shade(hex, k) {
    var x = n(hex);
    function f(v) { return Math.round(Math.max(0, Math.min(255, v * (1 + k)))); }
    return '#' + [f((x >> 16) & 255), f((x >> 8) & 255), f(x & 255)]
      .map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
  }
  function mix(a, b, t) {
    if (t <= 0) return a;
    if (t >= 1) return b;
    var pa = n(a), pb = n(b);
    function f(sh) { return Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t); }
    return '#' + [f(16), f(8), f(0)]
      .map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
  }
  function dk(c, k) { return shade(c, -k); }

  function rect(c, x, y, w, h, col, a) {
    if (a != null) c.globalAlpha = a;
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
    if (a != null) c.globalAlpha = 1;
  }

  function circ(c, x, y, r, col) {
    c.beginPath();
    c.arc(x, y, r < 0.15 ? 0.15 : r, 0, TAU);
    c.fillStyle = col;
    c.fill();
  }

  function poly(c, pts, col) {
    var i;
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1]);
    for (i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
    c.fillStyle = col;
    c.fill();
  }

  /* =========================================================
     躯干：一个矩形，靠三道明暗立起来（RIG 原样）
     ========================================================= */
  function torsoPath(c) {
    c.beginPath();
    c.rect(-T.chest * 0.5, -T.torso, T.chest, T.torso);
  }

  /* 上色块：带透明度的一步到位填充 */
  function polyA(c, pts, col, a) {
    c.globalAlpha = a;
    poly(c, pts, col);
    c.globalAlpha = 1;
  }

  function drawTorso(c) {
    var cs = T.chest, sx, i, y;

    torsoPath(c);
    c.fillStyle = C.skin;
    c.fill();

    c.save();
    torsoPath(c);
    c.clip();

    /* ---------------- 肌肉：实色平涂色块，不描边 ----------------
       游戏画风是硬边平涂，所以肌肉用三档实色直接拼，
       最后再盖一层很淡的背光，统一到整体光照。 */
    var ML = '#f4f0fd';        /* 肌肉亮面 */
    var ML2 = '#fbf9ff';       /* 受光侧亮面 */
    var MD = '#d5cce5';        /* 肌肉沟 */
    var MD2 = '#b3a7c9';       /* 深沟 */

    for (i = 0; i < 2; i++) {
      sx = i === 0 ? -1 : 1;

      /* 斜方肌 */
      poly(c, [
        [sx * 1.0, -27.2], [sx * 8.6, -26.8],
        [sx * 12.8, -25.2], [sx * 3.0, -24.6]
      ], i === 0 ? ML : ML2);

      /* 锁骨沟 */
      poly(c, [
        [sx * 1.8, -25.2], [sx * 11.4, -24.5],
        [sx * 11.2, -23.5], [sx * 1.8, -24.2]
      ], MD);

      /* 胸大肌 */
      poly(c, [
        [sx * 2.2, -23.4], [sx * 9.8, -23.0], [sx * 13.1, -20.8],
        [sx * 12.2, -17.0], [sx * 6.8, -15.8], [sx * 2.6, -17.4]
      ], i === 0 ? ML : ML2);

      /* 胸肌下缘：两层实色暗，做出圆弧的厚度 */
      poly(c, [
        [sx * 2.6, -17.4], [sx * 6.8, -15.8], [sx * 12.2, -17.0],
        [sx * 12.4, -15.0], [sx * 6.6, -13.8], [sx * 2.8, -15.4]
      ], MD);
      poly(c, [
        [sx * 3.0, -16.6], [sx * 6.7, -15.2], [sx * 12.1, -16.2],
        [sx * 12.2, -15.4], [sx * 6.6, -14.6], [sx * 3.2, -15.8]
      ], MD2);

      /* 三角肌：肩头隆起，与胸之间一道沟 */
      poly(c, [
        [sx * 13.0, -24.6], [sx * 15.0, -23.4],
        [sx * 15.0, -17.4], [sx * 12.9, -18.2]
      ], i === 0 ? ML : ML2);
      poly(c, [
        [sx * 12.5, -22.6], [sx * 13.5, -22.6],
        [sx * 13.3, -14.6], [sx * 12.4, -15.4]
      ], MD);

      /* 腹外斜肌 */
      poly(c, [
        [sx * 12.4, -14.6], [sx * 8.8, -11.4],
        [sx * 7.4, -3.4], [sx * 11.0, -2.8]
      ], i === 0 ? MD : mix(MD, '#ffffff', 0.30));
    }

    /* 腹直肌：一整块亮面，再切三道横沟 + 一道竖沟 */
    poly(c, [
      [-6.4, -15.2], [6.4, -15.2], [6.4, -3.0], [-6.4, -3.0]
    ], ML);

    /* 胸骨沟 */
    poly(c, [
      [-1.15, -23.2], [1.15, -23.2], [0.95, -15.0], [-0.95, -15.0]
    ], MD2);

    var AB = [-12.2, -9.0, -5.8];
    for (i = 0; i < 3; i++) {
      y = AB[i];
      poly(c, [
        [-5.9, y], [5.9, y], [5.2, y + 1.15], [-5.2, y + 1.15]
      ], MD);
    }

    /* 腹直肌中间竖沟 */
    poly(c, [
      [-0.95, -15.0], [0.95, -15.0], [0.80, -3.0], [-0.80, -3.0]
    ], MD);

    /* 覆盖：背光侧统一压一档，下摆压暗 */
    rect(c, -cs * 0.5, -T.torso - 4, cs * 0.36, T.torso + 8, C.skinDk, 0.34);
    rect(c, -cs * 0.5, -3.2, cs, 3.2, '#000000', 0.30);

    c.restore();
    c.globalAlpha = 1;
  }

  /* =========================================================
     腿：矩形长条，平切收口，没有脚、没有脚趾
     ========================================================= */
  function drawLeg(c, side, ang, lift, main, dark) {
    c.save();
    c.translate(side * T.hipSpread, HIP_Y - lift);
    c.rotate(-ang);

    var w = T.legW, L = T.leg;
    c.beginPath();
    c.rect(-w / 2, -1, w, L + 1);
    c.fillStyle = main;
    c.fill();

    c.save();
    c.clip();
    rect(c, -w / 2 - 1, -2, w * 0.34, L + 6, dark, 0.62);
    rect(c, w * 0.18, -2, w * 0.32, L + 6, '#ffffff', 0.07);


    c.restore();
    c.restore();
  }

  /* =========================================================
     手臂（普通）：矩形长条 + 小方块手，没有手指（RIG 原样）
     ========================================================= */
  function drawPlainArm(c, shX, shY, ang, dark, fore) {
    c.save();
    c.translate(shX, shY);
    c.rotate(-ang);

    var w = T.armW, L = T.armL;
    var skinTone = C.armB;
    var d = dark == null ? 0 : dark;        // 0 = 靠前，1 = 完全在身后
    var body = shade(skinTone, -0.20 * d);
    var upper = L * 0.52;

    /* 上臂 */
    c.beginPath();
    c.rect(-w / 2, -w * 0.44, w, upper + w * 0.44);
    c.fillStyle = body;
    c.fill();
    /* 肩头压暗 */
    rect(c, -w / 2, -w * 0.44, w, w * 1.05, '#000000', 0.11 + 0.09 * d);
    /* 外侧一条暗缝：把手臂从躯干里切出来 */
    rect(c, -w / 2, -w * 0.44, w * 0.16, upper + w * 0.44, '#000000', 0.16);

    /* 前臂：在肘部向外折（正 = 向外张）。上臂贴着躯干不动，
       只让下臂外撇，手才能落在身侧外面而不在肩下露一道空隙。 */
    var fa = fore == null ? 0.22 : fore;
    c.save();
    c.translate(0, upper - 0.6);
    c.rotate(fa);

    var fl = L - upper + 1.2;
    c.beginPath();
    c.rect(-w * 0.47, -0.6, w * 0.94, fl + 0.6);
    c.fillStyle = body;
    c.fill();
    rect(c, -w * 0.47, -0.6, w * 0.15, fl + 0.6, '#000000', 0.16);

    /* 手腕压一道暗缝，手才不会和臂连成一块板 */
    rect(c, -w * 0.47, fl - w * 1.02, w * 0.94, 1.5, '#000000', 0.30);

    /* 手：和手臂同一个色（原版 RIG 的手臂就是一色平涂，手不单独调色），
       只靠手腕那道暗缝和略窄的宽度跟手臂分开 */
    var hs = w * 0.80;
    var hy = fl - w * 0.90;
    rect(c, -hs / 2, hy, hs, hs, body);
    rect(c, -hs / 2, hy, hs * 0.16, hs, '#000000', 0.16);

    c.restore();
    c.restore();
  }

  /* =========================================================
     手臂（尖刺）：上臂条 → 前臂条 → 收成长尖刺，整体比普通手更长
     ========================================================= */
  function drawSpikeArm(c, shX, shY, ang, fore, col) {
    c.save();
    c.translate(shX, shY);
    c.rotate(-ang);

    var w = T.armW;
    var upper = T.armL * 0.58;          // 上臂
    var foreL = T.armL * 0.40;          // 前臂
    var spike = T.armL * 0.64;          // 手刀（明显长于另一只手）

    /* 上臂 */
    c.beginPath();
    c.rect(-w / 2, -w * 0.44, w, upper + w * 0.44);
    c.fillStyle = col;
    c.fill();
    rect(c, -w / 2, -w * 0.44, w, w * 1.05, '#000000', 0.11);
    rect(c, -w / 2, -w * 0.44, w * 0.16, upper + w * 0.44, '#000000', 0.16);

    /* 前臂：从肘开始，按 fore 再折一次 */
    c.save();
    c.translate(0, upper);
    c.rotate(-fore);

    var wf = w * 0.84;
    c.beginPath();
    c.rect(-wf / 2, -wf * 0.30, wf, foreL + wf * 0.30);
    c.fillStyle = col;
    c.fill();
    rect(c, -wf / 2, -wf * 0.30, wf * 0.18, foreL + wf * 0.30, '#000000', 0.18);

    /* 尖刺：两段收细，末端收成针尖 */
    var y0 = foreL - 1.0;
    var y1 = y0 + spike * 0.60;
    var y2 = y0 + spike;
    /* 手刀：从根部两条近乎直线的斜边一路收到针尖，中间不留台阶。
       台阶会把刃读成「被削过一层的锥子」，直线收尖才是刀。 */
    var w1 = wf * 1.02, w2 = wf * 0.22;

    poly(c, [
      [-w1 / 2, y0], [w1 / 2, y0],
      [w2 / 2, y1], [0.12, y2],
      [-0.12, y2], [-w2 / 2, y1]
    ], col);

    /* 刃口：右侧窄窄一条亮线，从根直贯到针尖 */
    poly(c, [
      [w1 * 0.40, y0 + 0.5], [w1 / 2 - 0.5, y0 + 1.0],
      [w2 * 0.46, y1], [0.14, y2 - 1.0]
    ], mix(col, '#ffffff', 0.72));

    /* 刃背：左侧一条暗边 */
    poly(c, [
      [-w1 / 2, y0], [-w1 * 0.28, y0 + 0.7],
      [-w2 * 0.26, y1], [-0.12, y2]
    ], dk(col, 0.26));

    c.restore();

    /* 前臂两道黑绑带 */
    rect(c, -w * 0.56, upper - 4.0, w * 1.12, 2.0, C.cloth);
    rect(c, -w * 0.52, upper - 8.6, w * 1.04, 1.7, C.cloth);

    c.restore();
  }

  /* =========================================================
     头：一个正圆 + 上下极轻明度差，脸上不留五官
     （面部交给两对骨翼）
     ========================================================= */
  function drawHead(c, hy, tilt) {
    var r = T.headR * 0.96;

    c.save();
    c.translate(0, hy);
    c.rotate(tilt);

    /* 颈 */
    rect(c, -r * 0.30, r * 0.42, r * 0.60, T.neck + r * 0.62, shade(C.skin, -0.24));

    /* 颅 */
    circ(c, 0, 0, r, C.skin);
    /* 上半压暗一档、下半压暗一档，脸不糊成一块 */
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.save();
    c.clip();
    rect(c, -r, -r, r * 2, r * 1.52, '#000000', 0.075);
    rect(c, -r, r * 0.50, r * 2, r * 0.52, '#000000', 0.115);
    c.restore();

    c.restore();
  }

  /* =========================================================
     法轮：挂在头后（先于头和躯干落，只露上半圈）
     全部用 fill 画环，不用 stroke
     ========================================================= */
  function drawWheel(c, cy, r, spin) {
    var R0 = r * 1.14, R1 = r * 1.52;
    var i, a, ca, sa;

    c.save();
    c.translate(0, cy);
    c.rotate(spin);

    /* 外环：先垫一层暗，再压一层金 */
    c.beginPath();
    c.arc(0, 0, R0 + 1.5, 0, TAU);
    c.arc(0, 0, R0 - 1.5, 0, TAU);
    c.fillStyle = C.goldRing;
    c.fill('evenodd');

    c.beginPath();
    c.arc(0, 0, R0 + 0.72, 0, TAU);
    c.arc(0, 0, R0 - 0.72, 0, TAU);
    c.fillStyle = C.gold;
    c.fill('evenodd');

    /* 八根辐条 + 末端直刃 */
    for (i = 0; i < 8; i++) {
      a = Math.PI / 4 * i;
      ca = Math.cos(a);
      sa = Math.sin(a);

      c.save();
      c.translate(ca * R0, sa * R0);
      c.rotate(a);
      rect(c, 0, -0.62, R1 - R0, 1.24, C.gold);

      circ(c, R1 - R0, 0, r * 0.20, C.goldDk);
      circ(c, R1 - R0, 0, r * 0.16, C.gold);
      circ(c, R1 - R0 - 0.5, -0.6, r * 0.07, C.goldLt);
      c.restore();
    }

    /* 轮心 */
    circ(c, 0, 0, r * 0.30, C.goldRing);
    c.beginPath();
    c.arc(0, 0, r * 0.30, 0, TAU);
    c.arc(0, 0, r * 0.22, 0, TAU);
    c.fillStyle = C.gold;
    c.fill('evenodd');
    circ(c, 0, 0, r * 0.10, mix(C.goldLt, '#000000', 0.15));

    c.restore();
  }

  /* =========================================================
     自制品 · 服饰
     ========================================================= */
  /* 一条斜垂的布带：上端贴着腰带，中段向外弯一点，末端撕出不齐的口 */
  function ribbon(c, x0, x1, len, w, bow) {
    var mx = (x0 + x1) * 0.5 + (bow || 0), my = len * 0.52;

    poly(c, [
      [x0 - w * 0.5, -1.4], [x0 + w * 0.5, -1.4],
      [mx + w * 0.52, my], [x1 + w * 0.55, len - 1.8],
      [x1 + w * 0.50, len + 0.4], [x1 - w * 0.16, len - 0.5],
      [x1 - w * 0.62, len + 0.1], [mx - w * 0.60, my]
    ], C.wrap);

    /* 背侧暗面 */
    poly(c, [
      [x0 - w * 0.5, -1.4], [x0 - w * 0.06, -1.4],
      [mx - w * 0.04, my], [x1 - w * 0.04, len - 1.0],
      [x1 - w * 0.62, len + 0.1]
    ], C.wrapDk);

    /* 上端在腰带下压一道，别像浮在裙子上 */
    poly(c, [
      [x0 - w * 0.55, -1.6], [x0 + w * 0.55, -1.6],
      [x0 + w * 0.50, 0.7], [x0 - w * 0.50, 0.7]
    ], C.wrapDk);
  }

  /* =========================================================
     破布裙：不是一整块布，是九条各自独立的破布条。
     每条布条自己挂在腰上、各有一个铰点，底下被腿推 ——
     靠左的跟左腿、靠右的跟右腿，腿一迈，那几条就各自荡开。
     布条之间本来就有缝，缝里露出来的就是腿本身。
     ========================================================= */
  function drawSkirt(c, spread, p) {
    p = p || {};
    var i;
    var waistY = -3.4;                /* 布条挂点：在腰带里面，被腰带压住 */
    var hTop = 12.4;                  /* 腰宽（半宽） */
    var flap = p.skirtFlap || 0;      /* -1..1，一个迈步周期来回一次 */
    var sway = p.skirtBack || 0;

    /* 两条腿的脚各自甩到哪儿 —— 布条就是被它推开的 */
    var swA = p.legSwingA || 0, swB = p.legSwingB || 0;
    var fxA = -T.hipSpread + Math.sin(swA) * T.leg;
    var fxB = T.hipSpread + Math.sin(swB) * T.leg;
    var liftA = p.legLiftA || 0, liftB = p.legLiftB || 0;

    var N = 13, tw = hTop * 2 / N;
    /* 每条布条的长度、下摆尖角、自己的偏角都各不相同 —— 一样了就成了百褶裙 */
    var LENJ = [0.01, -0.07, 0.04, -0.04, 0.02, -0.08, 0.05, -0.02, 0.03, -0.06, 0.00, -0.07, 0.03];
    var TIP = [3.2, 0.4, 4.6, 0.8, 2.4, 0.3, 3.8, 0.6, 5.0, 0.5, 2.8, 0.4, 3.4];
    var JIT = [0.5, -1.0, 0.2, -0.6, 0.8, -0.3, -1.1, 0.4, -0.7, 1.0, -0.2, 0.6, -0.9];
    /* 最外那条的倾角：整条裙子就是从这里散开的，宽度全靠它 */
    var SPAN = 0.68, dth = SPAN * 2 / (N - 1);

    /* 单条布条的几何：挂点、摆角、下摆四个角 */
    function geom(n) {
      var u = (n + 0.5) / N;                    /* 0 最左 .. 1 最右 */
      var xa = -hTop + n * tw - 0.40, xb = xa + tw + 0.80;
      var topC = (xa + xb) * 0.5;

      /* 这条布条被哪条腿推：靠左跟左腿，靠右跟右腿。
         注意推的是“腿相对自己站直时的位移”，不是脚的绝对位置 ——
         按绝对位置算，外圈的布条会被一起拽向髋中心，裙子缩成一束。 */
      var wA = Math.pow(1 - u, 1.8), wB = Math.pow(u, 1.8), k = wA + wB;
      var pushX = (wA * (fxA + T.hipSpread) + wB * (fxB - T.hipSpread)) / k;
      var lift = (wA * liftA + wB * liftB) / k;

      /* 先定“连尖在内”的总长，再扣掉尖的长度 —— 尖也算在长度里，
         不扣的话中间几条（尖最长）就会一直垂到地上 */
      var edge = Math.abs(n - (N - 1) * 0.5) / ((N - 1) * 0.5);
      var len = T.leg * (0.90 - edge * 0.04 + LENJ[n] - lift * 0.05) - TIP[n];

      /* 以腰为圆心散开：中间几条几乎垂直，越靠外倾得越狠。
         再叠上被腿推的偏转、迈步的甩动、每条自己的小偏角。 */
      var th = (n - (N - 1) * 0.5) * dth * spread
             + JIT[n] * dth * 0.55
             + (pushX / len) * 0.80
             + sway * Math.sin(u * Math.PI) * 0.10
             + flap * (0.075 + Math.sin(n * 1.9) * 0.022);

      var sn = Math.sin(th), cs = Math.cos(th);
      var cx = topC + sn * len, cy = waistY + cs * len;

      /* 底宽 = 扇开之后相邻两条的间距。窄了露缝，宽了糊成一块 */
      var bw = (tw + len * dth) * 1.02;
      var sg = n % 2 ? 1 : -1;

      return {
        xa: xa, xb: xb, tw: tw,
        pts: [
          [xa, waistY], [xb, waistY],
          [cx + cs * bw * 0.5, cy - sn * bw * 0.5],
          [cx + sn * TIP[n] - cs * sg * 1.30, cy + cs * TIP[n] + sn * sg * 1.30],
          [cx - cs * bw * 0.5, cy + sn * bw * 0.5]
        ]
      };
    }

    /* 画一条布条。back=1 的是夹在后面的，压暗一档 */
    function paint(n, back) {
      var g = geom(n), pts = g.pts, j;
      var base = back ? dk(C.cloth, 0.15) : C.cloth;
      base = mix(base, n % 3 === 0 ? '#ffffff' : '#000000', n % 3 === 0 ? 0.05 : 0.045);

      /* 下摆亮边：先画一版略亮的同形，再把布面整体上移一档盖掉，
         只在下沿留一道细亮 —— 破布边才读得出来 */
      poly(c, pts, mix(base, '#ffffff', 0.19));

      c.save();
      c.translate(0, -0.85);
      poly(c, pts, base);

      c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]);
      for (j = 1; j < pts.length; j++) c.lineTo(pts[j][0], pts[j][1]);
      c.closePath();
      c.clip();

      /* 左背光、右受光、中间一道折痕 */
      poly(c, [[g.xa - 2, waistY - 4], [g.xa + g.tw * 0.46, waistY - 4],
               [g.xa + g.tw * 0.30, 40], [g.xa - 2, 40]], dk(base, 0.24));
      poly(c, [[g.xb - g.tw * 0.24, waistY - 4], [g.xb + 2, waistY - 4],
               [g.xb + 2, 40], [g.xb - g.tw * 0.10, 40]],
           mix(base, '#ffffff', 0.09));

      var mx = (g.xa + g.xb) * 0.5;
      poly(c, [[mx - 0.30, waistY - 4], [mx + 0.26, waistY - 4],
               [mx + 0.92, 40], [mx + 0.20, 40]], dk(base, 0.18));

      c.restore();
    }

    /* 先画夹在后面的四/五条，再画前面的 */
    for (i = 1; i < N; i += 2) paint(i, 1);
    for (i = 0; i < N; i += 2) paint(i, 0);

    /* 腰带：把所有布条的挂点压住 */
    rect(c, -12.8, -3.2, 25.6, 4.0, C.clothDk);
    rect(c, -12.8, -3.2, 25.6, 1.2, C.clothLt);

    /* 腰下两条灰布带：从腰带中间分开、各自斜着垂下，长短不一 */
    ribbon(c, -1.9, -5.1, 9.8, 3.7, -1.1);
    ribbon(c, 1.8, 5.6, 8.4, 3.4, 1.2);
  }

  /* 黑绳 + 四颗垂下的黑珍珠（锁骨位置） */
  function drawNecklace(c) {
    var i, t, x, y;
    var topY = -T.torso + 2.2;
    var SPAN = 11.6;
    var SAG = 2.4;                       /* 中间下垂量：弧口朝上 */
    var DROP = [-7.9, -2.7, 2.7, 7.9];

    /* 绳：开口向上的弧，两端挂在锁骨外侧、中间垂到胸口 */
    for (i = 0; i <= 34; i++) {
      t = i / 34 * 2 - 1;
      x = t * SPAN;
      y = topY + (1 - t * t) * SAG;
      circ(c, x, y, 0.54, C.bead);
    }

    /* 绳上的四个小方结 */
    for (i = 0; i < 4; i++) {
      x = DROP[i];
      t = x / SPAN;
      y = topY + (1 - t * t) * SAG;
      rect(c, x - 0.85, y - 0.85, 1.7, 1.7, C.bead);
    }

    /* 四颗黑珍珠：细线吊在结下 */
    for (i = 0; i < 4; i++) {
      x = DROP[i];
      t = x / SPAN;
      y = topY + (1 - t * t) * SAG + 0.9;

      rect(c, x - 0.30, y, 0.60, 1.8, C.bead);
      circ(c, x, y + 3.0, 1.30, '#0a0c12');
      circ(c, x - 0.14, y + 2.86, 1.02, '#1d2029');
      circ(c, x - 0.46, y + 2.46, 0.40, '#5a6172');
      circ(c, x - 0.58, y + 2.30, 0.17, '#9aa2b4');
    }
  }

  /* =========================================================
     挥落残影：在“举起角”和“当前角”之间补两道半透明的尖刺。
     砸落本身只占 0.12 的时长，靠这两道残影把轨迹读出来，
     否则手臂会在两帧之间瞬移，看不出是在劈。
     ========================================================= */
  function drawSpikeTrail(c, x, y, a0, a1, col) {
    /* 照 game.js drawTrail 的几何：以肩为心、半径约一条臂长的弧带。
       游戏那边用 stroke 画弧，这里改成两条 arc 反向 closePath 再 fill，
       零描边一样能出弧带。分四段，越靠近手越实。 */
    var span = 1.30;
    var dir = (a1 >= a0) ? 1 : -1;
    if (Math.abs(a1 - a0) > span) a0 = a1 - dir * span;
    var rad = T.armL * 1.46;
    var N = 4, i, t0, t1, k, sa, ea, ccw;

    c.save();
    c.translate(x, y);
    for (i = 0; i < N; i++) {
      t0 = a0 + (a1 - a0) * (i / N);
      t1 = a0 + (a1 - a0) * ((i + 1) / N);
      k = 0.26 + 0.74 * ((i + 1) / N);
      sa = Math.PI / 2 - t0;
      ea = Math.PI / 2 - t1;
      ccw = ea < sa;

      c.beginPath();
      c.arc(0, 0, rad, sa, ea, ccw);
      c.arc(0, 0, rad - 4.2, ea, sa, !ccw);
      c.closePath();
      c.globalAlpha = 0.24 * k;
      c.fillStyle = col;
      c.fill();
    }
    /* 刃口：贴近手的那一道更亮 */
    t0 = a0 + (a1 - a0) * 0.86;
    sa = Math.PI / 2 - t0;
    ea = Math.PI / 2 - a1;
    c.beginPath();
    c.arc(0, 0, rad + 1.0, sa, ea, ea < sa);
    c.arc(0, 0, rad - 0.6, ea, sa, ea >= sa);
    c.closePath();
    c.globalAlpha = 0.42;
    c.fillStyle = mix(col, '#ffffff', 0.55);
    c.fill();
    c.restore();
    c.globalAlpha = 1;
  }

  /* =========================================================
     主绘制：顺序完全照 RIG.drawFigure
     ========================================================= */
  function draw(c, o) {
    o = o || {};
    var s = o.scale || 1;
    var face = (o.face < 0) ? -1 : 1;
    var alpha = (o.alpha == null) ? 1 : o.alpha;
    var p = o.pose || {};

    var bob = p.bob || 0;
    var lean = p.lean || 0;
    var lunge = p.lunge || 0;
    var spread = 1 + (p.skirtBack || 0) * 0.11;
    var tilt = p.headTilt || 0;

    c.save();
    c.globalAlpha = alpha;
    c.translate(o.x || 0, o.y || 0);
    c.scale(s * face, s);
    c.translate(lunge * 0.55, -bob);

    /* 法轮：整幅最先画，让躯干和头把它压住，只露上半圈。
       茧（绷带木乃伊）阶段不放法轮 —— 法轮要等真身释放后才显形 */
    if (!p.noWheel) {
      c.save();
      c.translate(0, HIP_Y);
      c.rotate(lean);
      drawWheel(c, HEAD_LOCAL - T.headR * 0.30, T.headR, p.wheel || 0);
      c.restore();
    }

    /* 腿：矩形长条，平切收口 */
    drawLeg(c, -T.hipSpread, p.legSwingA || 0, p.legLiftA || 0,
            C.legB, dk(C.legB, 0.26));
    drawLeg(c, T.hipSpread, p.legSwingB || 0, p.legLiftB || 0,
            C.legF, dk(C.legF, 0.26));

    /* 髋以上整体随前倾 */
    c.save();
    c.translate(0, HIP_Y);
    c.rotate(lean);

    drawSkirt(c, spread, p);

    /* 后臂：放在裙摆之后画。原来画在裙子之前，手被裙子整个吃掉，
       只留下一条从肩上斜出来的板子，看着像藏在背后。 */
    drawPlainArm(c, -SH_X, SH_LOCAL + 3,
                 p.armB == null ? -0.06 : p.armB, 0.5,
                 p.foreB == null ? 0.22 : p.foreB);

    drawTorso(c);
    drawNecklace(c);

    /* 前臂：尖刺手，比另一只手长 */
    var armA = p.armA == null ? 0.265 : p.armA;
    var armFrom = p.armFrom == null ? armA : p.armFrom;
    if (Math.abs(armFrom - armA) > 0.75) {
      drawSpikeTrail(c, SH_X, SH_LOCAL + 3, armFrom, armA,
                     mix(C.armF, '#ffffff', 0.45));
    }
    drawSpikeArm(c, SH_X, SH_LOCAL + 3, armA,
                 p.foreA == null ? 0.17 : p.foreA, C.armF);

    drawHead(c, HEAD_LOCAL, tilt);

    c.restore();
    c.restore();
  }

  return { draw: draw, T: T, C: C, TOTAL: T.TOTAL };
})();


/* 魔虚罗：把 RIG 的一帧姿态翻译成 v7 模块的 pose，再交给模块绘制。
   字段对照：bob 正负相反（RIG 正=下沉，模块正=上抬）；lean / armA / armB
   的角度约定两边一致（都是 rotate(-ang)），可以直接传；lunge 传像素，
   模块内部会再乘 0.55。腿没有抬脚参数，就用摆动角的正负去推 ——
   腿往哪边摆就顺势抬哪只脚，走路才不会像滑行。 */
const MAHO_FIT = 78 / 82;   // 模块素体 82 单位，游戏仍按 78 单位算 → 实机高度保持不变
function mahoWorkshopOn() {
  return typeof MAHORAGA_MODEL !== 'undefined' && MAHORAGA_MODEL.ready();
}
function drawMahoRig(c, pose) {
  pose = pose || {};
  if (mahoWorkshopOn() && MAHORAGA_MODEL.draw(c, pose)) return;
  // 落地影：模块不管影子，这里照 RIG.drawFigure 的做法补一圈
  if (!pose.noShadow) {
    c.save();
    c.fillStyle = 'rgba(0,0,0,.34)';
    c.beginPath();
    c.ellipse((pose.lunge || 0) * 0.3, 0.6, MAHO.T.chest * 0.42 + 3, 4.2, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  const strike = pose.strike || 0;
  const legA = pose.legA || 0, legB = pose.legB || 0;
  const rArmA = pose.armA || 0, rArmB = pose.armB || 0;
  MAHO.draw(c, {
    x: 0, y: 0, scale: MAHO_FIT,
    pose: {
      bob: -(pose.bob || 0),                 // RIG 的 bob 正 = 下沉，模块正 = 上抬
      lean: pose.lean || 0,
      lunge: pose.lunge || 0,                // 模块内部再乘 0.55，实机位移更含蓄
      /* v7 演出的手臂角本身就带“垂在身侧 0.265 / 身后 -0.12”的偏置，
         直接照搬即可，不需要再加外张补偿 */
      armA: rArmA,
      foreA: 0.11,
      armB: rArmB,
      foreB: 0.24,
      legSwingA: legA,
      legSwingB: legB,
      // 抬脚：姿势里给了就照用（v7 演出是自己算的），没给就按腿摆幅推
      legLiftA: pose.legLiftA != null ? pose.legLiftA : Math.max(0, legA) * 0.95,
      legLiftB: pose.legLiftB != null ? pose.legLiftB : Math.max(0, legB) * 0.95,
      skirtBack: pose.skirtBack != null ? pose.skirtBack : strike * 1.8,
      skirtFlap: pose.skirtFlap || 0,
      headTilt: pose.headTilt || 0,
      wheel: pose.wheel || 0,
      noWheel: !!pose.noWheel,                // 茧阶段不出法轮
      armFrom: pose.armFrom === undefined ? (pose.armA || 0) : pose.armFrom,
    },
  });
}
