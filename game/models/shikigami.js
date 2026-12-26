/* ============================================================
   玉犬 · 绘制模块（黑犬 / 白犬）—— 内联版，不再单独放文件
   ------------------------------------------------------------
   画风约束（和 RIG 一致）：
     · 全部 fill()，没有一处 stroke() —— 没有描边
     · 形体只靠明度差拉开（body / bodyDk / bodyLt / far / farDk）
     · 不用 shadowBlur、不用 filter、不用渐变
   骨架比例（犬 ≠ 马）：
     · 体长短（髋 -52 到肩 38）、胸腔深（背线 -128 / 胸底 -55）
     · 背线前高后低；腿只占肩高 47%，而且粗
     · 脖子短而粗；颈背绝不能加尖角（那是马鬃）
     · 吻部短而方（吻长不到头长一半）
   ============================================================ */
const DOG_SCALE = 0.34;                          // 游戏内体型（肩高 ≈ 128 × 0.34 ≈ 44px）
const DOG = (function () {
  var TAU = Math.PI * 2;

  /* ---------- 色板：黑犬 ---------- */
  var BLACK = {
    key:    'black',
    body:   '#2c2c38',
    bodyDk: '#11111a',
    bodyLt: '#4e4e60',
    far:    '#141420',
    farDk:  '#050508',
    paw:    '#090910',
    nose:   '#040407',
    eye:    '#ff3a3a',
    eyeCore:'#ffd8d0',
    fang:   '#e6e0d4',
    mark:   '#5e1a20',
    markLt: '#8d2a30',
    tailLt: '#55556a'
  };

  /* ---------- 色板：白犬 ---------- */
  var WHITE = {
    key:    'white',
    body:   '#e7eaf0',
    bodyDk: '#aeb6c6',
    bodyLt: '#ffffff',
    far:    '#b6becc',
    farDk:  '#949db0',
    paw:    '#c2c9d6',
    nose:   '#1c1e27',
    eye:    '#ff4a4a',
    eyeCore:'#ffe2da',
    fang:   '#ffffff',
    mark:   '#c2c9d6',
    markLt: '#eef1f6',
    tailLt: '#ffffff'
  };

  /* ---------- 骨架（局部坐标：脚掌贴地 y=0，身体全部在负区） ---------- */
  var SK = {
    hipX: -52, hipY: -58,        // 后腿挂点
    shX:   38, shY: -58,         // 前腿挂点
    legUp: 26, legLo: 32,        // 前腿：上段 / 下段（合计 58 ≈ 肩高 47%）
    hindUp: 29, hindLo: 29,      // 后腿
    legW: 24,  legW2: 17,        // 前腿宽（上 / 下）
    hindW: 27, hindW2: 18        // 后腿宽
  };

  /* ========== 工具 ========== */
  function bar(c, x, y, ang, len, w, col, a) {
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.globalAlpha = (a === undefined ? 1 : a);
    c.fillStyle = col;
    c.fillRect(0, -w / 2, len, w);
    c.restore();
  }

  /* ========== 步态 ==========
     ph ∈ [0,1)：0 = 前伸触地 → 0.5 = 后蹬离地 → 0.75 = 摆动中段（膝最弯） */
  function legPose(p, hind) {
    var a    = p * TAU;
    var sw   = Math.cos(a);                    // +1 前伸 / -1 后蹬
    var bend = Math.max(0, -Math.sin(a));      // 摆动期弯膝
    var K    = hind ? 0.62 : 0.80;
    var A1   = Math.PI / 2 - sw * K + (hind ? -0.18 : 0.03);
    // 折叠方向别搞反：前肢是「前臂向前折回」，后肢是「胫骨向后折回」
    var A2   = bend * (hind ? 0.86 : -0.96);
    // 腿长补偿：支撑期把腿拉长一点，脚掌才不会画出一道圆弧飘起来
    var mul  = 1 / Math.max(0.90, Math.cos(sw * K));
    return { A1: A1, A2: A2, mul: mul, sw: sw, bend: bend };
  }

  /* ========== 一条腿：上粗下细，爪是一块前伸的平涂 ========== */
  function drawLimb(c, L, P, bob) {
    var pose = legPose(L.p, L.hind);
    var near = L.near;
    var col  = near ? P.body : P.far;
    var dk   = near ? P.bodyDk : P.farDk;
    var nw   = near ? 1 : 0.86;

    var l1 = (L.hind ? SK.hindUp : SK.legUp) * pose.mul;
    var l2 = (L.hind ? SK.hindLo : SK.legLo) * pose.mul;
    var w1 = (L.hind ? SK.hindW : SK.legW) * nw;
    var w2 = (L.hind ? SK.hindW2 : SK.legW2) * nw;

    c.save();
    c.translate(L.hx, L.hy + bob);
    c.rotate(pose.A1);

    // 上段：根部宽、末端收，肌肉感全靠这个梯形
    c.beginPath();
    c.moveTo(0, -w1 * 0.62);
    c.lineTo(l1, -w2 * 0.54);
    c.lineTo(l1, w2 * 0.54);
    c.lineTo(0, w1 * 0.62);
    c.closePath();
    c.fillStyle = col;
    c.fill();
    if (near) {
      c.fillStyle = '#ffffff'; c.globalAlpha = 0.11;
      c.fillRect(0, -w1 * 0.56, l1, w1 * 0.24);
      c.globalAlpha = 1;
    }
    c.fillStyle = dk; c.globalAlpha = near ? 0.75 : 0.55;
    c.fillRect(l1 * 0.04, w2 * 0.14, l1 * 0.94, w1 * 0.24);
    c.globalAlpha = 1;

    // 下段
    c.translate(l1 * 0.96, 0);
    c.rotate(pose.A2);
    c.beginPath();
    c.moveTo(0, -w2 * 0.58);
    c.lineTo(l2, -w2 * 0.44);
    c.lineTo(l2, w2 * 0.52);
    c.lineTo(0, w2 * 0.58);
    c.closePath();
    c.fillStyle = col;
    c.fill();
    c.fillStyle = dk; c.globalAlpha = near ? 0.60 : 0.48;
    c.fillRect(0, w2 * 0.16, l2, w2 * 0.36);
    c.globalAlpha = 1;

    // 爪：一块向前伸的平涂，不画趾缝、不描边
    c.fillStyle = near ? P.paw : P.farDk;
    c.fillRect(l2 - 8, -w2 * 0.46, w2 + 8, w2 * 0.90);
    c.fillStyle = '#ffffff'; c.globalAlpha = near ? 0.10 : 0.05;
    c.fillRect(l2 - 8, -w2 * 0.46, w2 + 8, 2);
    c.globalAlpha = 1;

    c.restore();
  }

  /* ========== 尾巴：短而蓬、向上扬起来（犬尾不是马尾巴）========== */
  function drawTail(c, P, bob, wag, pitch) {
    var x = SK.hipX - 14, y = -108 + bob;
    var ang = Math.PI + 1.02 + pitch * 1.2 + wag * 0.34;
    // 8 小段而不是 4 大段：段数少的时候，一节一节的方头会露出"骨节"
    var seg = [12, 11, 11, 10, 9, 9, 8, 7];
    var wid = [22, 25, 27, 26, 24, 21, 17, 13];

    for (var i = 0; i < seg.length; i++) {
      bar(c, x, y, ang, seg[i] + 3, wid[i], i < 3 ? P.body : P.bodyDk);
      bar(c, x, y, ang, seg[i] + 3, wid[i] * 0.42, P.tailLt, i < 3 ? 0.13 : 0.06);
      x += Math.cos(ang) * seg[i];
      y += Math.sin(ang) * seg[i];
      ang -= 0.13 + wag * 0.08;
    }
    // 尾尖一撮蓬毛
    bar(c, x, y, ang + 0.14, 15, 12, P.body, 1);
    bar(c, x, y, ang + 0.14, 15, 5, P.tailLt, 0.22);
  }

  /* ========== 躯干：短、厚、前高后低 ==========
     前胸鼓出来、腰收进去、臀是圆的 —— 这三段弧度是"犬"和"马"最直观的分界 */
  function drawBody(c, P, bob, pitch) {
    c.save();
    c.translate(SK.hipX, SK.hipY + bob);
    c.rotate(pitch);
    c.translate(-SK.hipX, -SK.hipY);

    function outline() {
      c.beginPath();
      c.moveTo(-70, -70);       // 臀后下
      c.lineTo(-67, -104);      // 臀后上
      c.lineTo(-50, -116);      // 臀顶
      c.lineTo(-24, -124);
      c.lineTo(2, -127);
      c.lineTo(30, -128);       // 肩隆（全背线最高点）
      c.lineTo(45, -120);       // 颈根
      c.lineTo(50, -100);
      c.lineTo(52, -78);        // 前胸鼓出
      c.lineTo(48, -62);
      c.lineTo(30, -56);        // 胸底
      c.lineTo(4, -55);
      c.lineTo(-22, -60);       // 腹（最细的地方）
      c.lineTo(-46, -66);
      c.lineTo(-64, -68);
      c.closePath();
    }

    outline();
    c.fillStyle = P.body;
    c.fill();

    c.save();
    outline(); c.clip();

    // 背脊受光
    c.fillStyle = P.bodyLt;
    c.globalAlpha = 0.40;
    c.beginPath();
    c.moveTo(-70, -70);
    c.lineTo(-67, -104);
    c.lineTo(-50, -116);
    c.lineTo(-24, -124);
    c.lineTo(2, -127);
    c.lineTo(30, -128);
    c.lineTo(45, -120);
    c.lineTo(42, -106);
    c.lineTo(20, -112);
    c.lineTo(-4, -110);
    c.lineTo(-28, -106);
    c.lineTo(-50, -100);
    c.lineTo(-66, -92);
    c.closePath();
    c.fill();
    c.globalAlpha = 1;

    // 腹下压暗：无描边的画法里，这是把躯干和腿分开的唯一手段
    c.fillStyle = P.bodyDk;
    c.globalAlpha = 0.82;
    c.beginPath();
    c.moveTo(52, -78);
    c.lineTo(48, -62);
    c.lineTo(30, -56);
    c.lineTo(4, -55);
    c.lineTo(-22, -60);
    c.lineTo(-46, -66);
    c.lineTo(-64, -68);
    c.lineTo(-68, -80);
    c.lineTo(-52, -72);
    c.lineTo(-26, -67);
    c.lineTo(4, -65);
    c.lineTo(30, -68);
    c.lineTo(47, -80);
    c.closePath();
    c.fill();
    c.globalAlpha = 1;

    // 体侧过渡暗带：躯干中段压一层薄阴影，否则一大片平色看着像纸板
    c.fillStyle = P.bodyDk;
    c.globalAlpha = 0.20;
    c.beginPath();
    c.moveTo(-60, -74);
    c.lineTo(-20, -66);
    c.lineTo(22, -70);
    c.lineTo(47, -82);
    c.lineTo(47, -96);
    c.lineTo(20, -92);
    c.lineTo(-22, -88);
    c.lineTo(-60, -94);
    c.closePath();
    c.fill();
    c.globalAlpha = 1;

    // 肩胛 / 大腿根：两个暗圆，交代四肢插在哪儿
    c.fillStyle = P.bodyDk;
    c.globalAlpha = 0.32;
    c.beginPath(); c.arc(26, -88, 27, 0, TAU); c.fill();
    c.beginPath(); c.arc(-46, -86, 29, 0, TAU); c.fill();
    c.globalAlpha = 1;

    // 前胸受光：犬最"壮"的一块
    c.fillStyle = P.bodyLt;
    c.globalAlpha = 0.26;
    c.beginPath();
    c.arc(42, -78, 16, 0, TAU);
    c.fill();
    c.globalAlpha = 1;

    c.restore();

    // 黑犬的暗红咒纹（参考图黑犬身上那几道红）
    if (P.key === 'black') {
      c.save();
      c.translate(0, bob);
      c.fillStyle = P.mark;
      c.globalAlpha = 0.50;
      c.fillRect(-50, -110, 15, 3.2);
      c.fillRect(-28, -104, 10, 2.6);
      c.fillRect(-2, -116, 17, 2.8);
      c.fillRect(18, -110, 9, 2.4);
      c.globalAlpha = 1;
      c.fillStyle = P.markLt;
      c.globalAlpha = 0.30;
      c.fillRect(-50, -110, 8, 1.1);
      c.fillRect(-2, -116, 9, 1.1);
      c.globalAlpha = 1;
      c.restore();
    }

    c.restore();
  }

  /* ========== 颈：短、粗，和肩连成一片 ==========
     颈背不加尖角当鬃毛 —— 那是马的鬃，一眼就像马 */
  function drawNeck(c, P, bob) {
    c.save();
    c.translate(0, bob);

    var x0 = 32, y0 = -112;
    var x1 = 52, y1 = -140;
    var a  = Math.atan2(y1 - y0, x1 - x0);
    var len = Math.sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0)) + 10;

    c.save();
    c.translate(x0, y0);
    c.rotate(a);
    // 颈本体：根部宽（和肩融在一起）、向头部明显收 —— 比头还粗就会把头压没了
    c.beginPath();
    c.moveTo(-6, -24);
    c.lineTo(len, -18);
    c.lineTo(len, 18);
    c.lineTo(-6, 23);
    c.closePath();
    c.fillStyle = P.body;
    c.fill();
    // 颈背受光
    c.fillStyle = P.bodyLt; c.globalAlpha = 0.30;
    c.fillRect(-6, -24, len + 6, 7);
    c.globalAlpha = 1;
    // 喉部压暗：一整条，不再做尖角（尖角会像鱼鳍）
    c.fillStyle = P.bodyDk; c.globalAlpha = 0.58;
    c.fillRect(-6, 6, len + 6, 17);
    c.globalAlpha = 1;
    c.restore();

    c.restore();
  }

  /* ========== 头 ==========
     犬：颅骨大而圆，吻部短而方（吻长只有表头的一半）。马是吻部长而窄。 */
  function drawHead(c, P, hx, hy, tilt, mouth) {
    c.save();
    c.translate(hx, hy);
    c.rotate(tilt);

    // 颅骨（又大又方，占表头一半以上）
    c.beginPath();
    c.moveTo(-27, -21);
    c.lineTo(15, -22);
    c.lineTo(21, -9);
    c.lineTo(20, 15);
    c.lineTo(-17, 20);
    c.lineTo(-28, 4);
    c.closePath();
    c.fillStyle = P.body;
    c.fill();
    // 头顶受光
    c.fillStyle = P.bodyLt; c.globalAlpha = 0.42;
    c.fillRect(-27, -21, 48, 10);
    c.globalAlpha = 1;
    // 腮侧压暗
    c.fillStyle = P.bodyDk; c.globalAlpha = 0.52;
    c.fillRect(-21, 10, 41, 10);
    c.globalAlpha = 1;

    // 吻部：短、钝、厚
    c.beginPath();
    c.moveTo(14, -16);
    c.lineTo(50, -10);
    c.lineTo(51, 5);
    c.lineTo(14, 13);
    c.closePath();
    c.fillStyle = P.body;
    c.fill();
    // 吻背受光
    c.fillStyle = P.bodyLt; c.globalAlpha = 0.36;
    c.beginPath();
    c.moveTo(14, -16); c.lineTo(50, -10); c.lineTo(50, -6); c.lineTo(14, -9.5);
    c.closePath(); c.fill();
    c.globalAlpha = 1;
    // 吻侧压暗：无描边，靠这一条把鼻子从脸颊上切出来
    c.fillStyle = P.bodyDk; c.globalAlpha = 0.42;
    c.fillRect(16, 7, 34, 5.4);
    c.globalAlpha = 1;

    // 口腔
    if (mouth > 0.05) {
      c.fillStyle = '#050508';
      c.globalAlpha = 0.92;
      c.beginPath();
      c.moveTo(16, 8);
      c.lineTo(49, 4);
      c.lineTo(49, 4 + 11 * mouth);
      c.lineTo(16, 9 + 11 * mouth);
      c.closePath();
      c.fill();
      c.globalAlpha = 1;
      c.fillStyle = P.fang;
      for (var i = 0; i < 3; i++) {
        var fx = 21 + i * 9;
        c.beginPath();
        c.moveTo(fx, 6);
        c.lineTo(fx + 5, 5.6);
        c.lineTo(fx + 2.5, 5.6 + 5.8 - i * 1.2);
        c.closePath();
        c.fill();
      }
    }

    // 下颌
    c.save();
    c.translate(16, 10);
    c.rotate(0.08 + mouth * 0.30);
    c.fillStyle = P.bodyDk;
    c.beginPath();
    c.moveTo(0, 0); c.lineTo(31, -2); c.lineTo(31, 7); c.lineTo(0, 9);
    c.closePath(); c.fill();
    c.fillStyle = P.body; c.globalAlpha = 0.45;
    c.fillRect(0, 0, 30, 2.6);
    c.globalAlpha = 1;
    c.restore();

    // 鼻头：方、大、朝前
    c.fillStyle = P.nose;
    c.fillRect(44.5, -13, 10, 10.5);
    c.fillStyle = '#ffffff'; c.globalAlpha = 0.12;
    c.fillRect(44.5, -13, 10, 2);
    c.globalAlpha = 1;

    // 眉骨：一条暗块压上去，眼神立刻变凶
    c.fillStyle = '#000000'; c.globalAlpha = 0.30;
    c.fillRect(4, -18, 23, 6);
    c.globalAlpha = 1;

    // 眼：红块 + 一点亮芯
    c.fillStyle = P.eye;
    c.fillRect(10, -10, 12, 6);
    c.fillStyle = P.eyeCore;
    c.globalAlpha = 0.85;
    c.fillRect(17, -9.2, 3.8, 3);
    c.globalAlpha = 1;

    c.restore();
  }

  /* ========== 耳：短三角（犬耳），不是长条（马耳） ========== */
  function drawEar(c, x, y, ang, w, h, col, dk) {
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(-w / 2, 6);
    c.lineTo(w / 2, 4);
    c.lineTo(w * 0.20, -h);
    c.closePath();
    c.fill();
    c.fillStyle = dk;
    c.beginPath();
    c.moveTo(-w * 0.22, 3.4);
    c.lineTo(w * 0.24, 2);
    c.lineTo(w * 0.12, -h * 0.60);
    c.closePath();
    c.fill();
    c.restore();
  }

  /* ========== 影子 ========== */
  function drawShadow(c, P) {
    c.save();
    c.translate(0, 4);
    c.scale(1, 0.17);
    c.beginPath();
    c.arc(0, 0, 96, 0, TAU);
    c.fillStyle = '#000000';
    c.globalAlpha = 0.42;
    c.fill();
    c.globalAlpha = 1;
    c.restore();
  }

  /* ============================================================ 主入口 */
  function draw(c, o) {
    var P   = o.pal;
    var ph  = o.ph - Math.floor(o.ph);
    var S   = o.scale || 1;
    var dir = o.dir || 1;

    var a = ph * TAU;
    var bob     = -Math.sin(a + 1.15) * 5.5;              // 身体起伏（一周期一次腾空）
    var pitch   = Math.sin(a + 0.45) * 0.085;             // 躯干俯仰（奔跑时身体前压）
    var headAng = Math.sin(a + 2.1) * 0.10;               // 头部点头
    var wag     = Math.sin(a * 1.0 + 0.7) * 0.34;         // 尾巴甩
    var mouth   = 0.34 + Math.sin(a * 2 + 0.4) * 0.30;    // 张嘴喘气

    c.save();
    c.translate(o.x, o.y);
    c.scale(dir * S, S);

    drawShadow(c, P);

    // gallop：前腿一组、后腿一组，彼此差半个周期。
    // 远侧腿只比近侧腿错开 0.05：错得多了四条腿会在肚子底下绞成一个 X。
    var legs = {
      farHind:  { hx: SK.hipX + 2, hy: SK.hipY, p: ph + 0.55, near: false, hind: true  },
      farFront: { hx: SK.shX - 3,  hy: SK.shY, p: ph + 0.05, near: false, hind: false },
      nearHind: { hx: SK.hipX + 5, hy: SK.hipY, p: ph + 0.50, near: true,  hind: true  },
      nearFront:{ hx: SK.shX,      hy: SK.shY, p: ph + 0.00, near: true,  hind: false }
    };

    drawLimb(c, legs.farHind, P, bob);
    drawLimb(c, legs.farFront, P, bob);

    drawTail(c, P, bob, wag, pitch);

    drawBody(c, P, bob, pitch);

    drawNeck(c, P, bob);

    var hx = 58;
    var hy = -147 + bob * 0.9;
    drawEar(c, hx - 15, hy - 20, -0.30 + wag * 0.12, 20, 21, P.body, P.bodyDk);
    drawEar(c, hx + 1,  hy - 22, 0.02 + wag * 0.12, 19, 22, P.bodyLt, P.bodyDk);
    drawHead(c, P, hx, hy, headAng * 0.8, mouth);

    drawLimb(c, legs.nearHind, P, bob);
    drawLimb(c, legs.nearFront, P, bob);

    c.restore();
  }

  return { draw: draw, BLACK: BLACK, WHITE: WHITE, SK: SK };
})();

// 玉犬背后的速度线：从尾部往后拉长，越靠后越淡（全部 fill，无描边）
function drawMgDogSpeedLines(u) {
  const sp = Math.min(1, (u.spd || 0) / (u.spdMax || MG.dogSpeed));
  if (sp <= 0.28) return;                          // 刚起步还没跑起来：不出速度线
  const fade = (sp - 0.28) / 0.72;                 // 随速度增强
  const dir = u.facing || 1;
  const white = u.tone !== '#12121a';
  const col = white ? '#f2f7ff' : '#a9c0ef';
  ctx.save();
  for (let k = 0; k < 10; k++) {
    const r1 = ((k * 37 + 11) % 13) / 13;           // 纵向分布 0~1
    const r2 = ((k * 53 + 7) % 17) / 17;            // 长度 / 粗细抖动
    const ph = (u.t * 0.16 + k * 0.29) % 1;         // 每帧往身后流
    const len = (46 + r2 * 80) * (0.50 + ph * 0.75) * (0.55 + fade * 0.45);
    const yy = GROUND - 6 - r1 * 46;                // 覆盖犬身全高（约 58px）
    const w = 1.4 + r2 * 2.2;
    const x0 = u.x - dir * (34 + ph * 30);          // 起点在尾巴之后
    const x1 = x0 - dir * len;
    ctx.globalAlpha = ((white ? 0.16 : 0.24) + 0.34 * (1 - ph)) * (0.35 + fade * 0.65);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x0, yy - w * 0.5);
    ctx.lineTo(x1, yy - w * 0.10);
    ctx.lineTo(x1, yy + w * 0.10);
    ctx.lineTo(x0, yy + w * 0.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}
// 玉犬：调用内联的 DOG 绘制模块（黑犬 / 白犬两套色板 + gallop 步态）
function drawMgDog(u) {
  if (u.spawnT > 0) return;                      // 白犬还在等出场：先不画
  drawMgDogSpeedLines(u);
  DOG.draw(ctx, {
    pal: u.tone === '#12121a' ? DOG.BLACK : DOG.WHITE,
    ph: (u.walkT || 0) % 1,
    x: u.x, y: GROUND,
    scale: DOG_SCALE,
    dir: u.facing || 1,
  });
}
/* =========================================================
   鵺（Nue）· 绘制模块
   ---------------------------------------------------------
   正面朝镜头的鵺，纯绘制、无状态。可直接粘进 game.js。
   画风与 RIG 完全一致：全部 fill()，没有一处 stroke()；
   形体只靠明度差切形，不用 shadowBlur / filter / 渐变。

   用法：
     NUE.draw(ctx, {
       x: 640, y: 200,   // 身体中心
       scale: 0.9,       // 缩放
       roll: 0,          // 整体侧倾（弧度）—— 盘旋转向时给一点点
       flap: 0.5,        // 0 = 压翅，0.5 = 平展，1 = 高抬成 V 形
       spread: 1,        // 0 = 收翼，1 = 全展
       sway: 0,          // 尾羽左右摆
       alpha: 1
     });

   scale = 1 时的尺寸：翼展 ≈ 2 × 126 ≈ 252px，体高 ≈ 76px，
   面具 40 × 28（横长方形，脸上没有任何五官）。

   脸上是一块方形能面，刻意不画眼睛和嘴 ——
   情绪全部交给姿态与明暗，面具本身不动。
   ========================================================= */

const NUE = (function () {
  var TAU = Math.PI * 2;

/* ---------- 色板（照参考图那只红棕色的鵺）---------- */
var PAL = {
  feather:   '#7d4034',   // 羽毛主色
  featherDk: '#55261d',   // 暗面
  featherLt: '#a05a45',   // 受光
  belly:     '#8a5344',   // 腹侧
  bellyDk:   '#67382c',
  tip:       '#43201a',   // 飞羽尖
  far:       '#4a2118',   // 远侧翅膀
  farDk:     '#2e1410',
  mask:      '#e3ded0',   // 面具
  maskDk:    '#bcb4a2',
  maskLt:    '#f5f1e6',
  beak:      '#d6c268',
  beakDk:    '#a08d3e',
  claw:      '#b09a4a',
  clawDk:    '#7d6c2a',
  eye:       '#f2dc7c',
  pupil:     '#14140e',
  tooth:     '#f0ece0'
};

/* ========== 翅膀（正面视角）==========
   鵺是正面朝镜头的，所以两翼左右对称展开。
   局部坐标：+x = 向外，+y = 向下（翼弦朝后）。
   整片翼面画好后整体 rotate(ang) 决定抬多高 —— 扇翅不变形，只绕肩转。
     ang = -0.59  高抬（V 形）
     ang = -0.16  平展
     ang =  0.27  下压
   spread: 0 = 收翼（俯冲），1 = 全展 */

// 翼弦（骨骼到羽毛尖的距离）与羽轴外偏角，按翼展参数 s = 0~1 查表
var CH_TAB = [[0, 32], [0.20, 54], [0.40, 62], [0.62, 54], [0.82, 37], [1.00, 12]];
var FN_TAB = [[0, -0.12], [0.25, 0.02], [0.45, 0.18], [0.65, 0.42], [0.82, 0.68], [1.00, 0.98]];

function lerpTab(tab, s) {
  if (s <= tab[0][0]) return tab[0][1];
  for (var i = 1; i < tab.length; i++) {
    if (s <= tab[i][0]) {
      var a = tab[i - 1], b = tab[i];
      return a[1] + (b[1] - a[1]) * ((s - a[0]) / (b[0] - a[0]));
    }
  }
  return tab[tab.length - 1][1];
}

function hex2rgb(h) {
  var n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mixHex(a, b, t) {
  var A = hex2rgb(a), B = hex2rgb(b);
  return 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * t) + ',' +
                  Math.round(A[1] + (B[1] - A[1]) * t) + ',' +
                  Math.round(A[2] + (B[2] - A[2]) * t) + ')';
}

function drawWing(c, o) {
  var P = o.pal;
  var spread = (o.spread === undefined ? 1 : o.spread);
  var k  = o.size || 1;
  var kc = k * (0.56 + spread * 0.44);       // 收翼时翼弦一起缩

  var colD = mixHex(P.feather, '#000000', 0.22);   // 翼膜只比体色略暗，不能是一块黑三角
  var col  = o.dim ? mixHex(P.feather, '#2a120c', o.dim) : P.feather;
  var colL = o.dim ? mixHex(P.featherLt, '#2a120c', o.dim) : P.featherLt;
  var tipC = P.tip;
  // 相邻飞羽差一档明度：平涂也能看出「一片一片」
  var colB = mixHex(col, P.featherDk, 0.42);

  var T = 126 * k * (0.36 + spread * 0.64);

  function bx(s) { return T * s; }
  function by(s) { return 6 * kc * s * s; }      // 手臂微微下垂，不是直线

  c.save();
  c.translate(o.x, o.y);
  c.rotate(o.ang);

  // 1) 翼膜底：先铺暗底把羽毛缝糊住
  c.fillStyle = colD;
  c.beginPath();
  c.moveTo(10 * k, -15 * kc);
  c.quadraticCurveTo(T * 0.26, -19 * kc, T * 0.38, -8 * kc);
  c.lineTo(T * 0.33, 16 * kc);
  c.quadraticCurveTo(T * 0.22, 27 * kc, 12 * k, 21 * kc);
  c.closePath();
  c.fill();

  // 2) 飞羽：从翼尖往翼根铺（前面的压住后面的，才有层叠）
  var N = 12;
  for (var i = N - 1; i >= 0; i--) {
    var s = i / (N - 1);
    var a = Math.PI / 2 - lerpTab(FN_TAB, s);
    var L = lerpTab(CH_TAB, s) * kc;
    var w = (25 - s * 7.5) * k * (0.66 + spread * 0.34);
    // 越靠翼尖颜色越深（初级飞羽本来就比次级深）
    var cw2 = mixHex(i % 2 ? col : colB, tipC, s * s * 0.55);
    feather(c, bx(s), by(s), a, L, w, cw2, 1);
    featherTip(c, bx(s), by(s), a, L, w, tipC, 0.58);
  }

  // 3) 前缘：三段手臂，把羽毛根兜住
  limbBar(c, -8 * k, by(0) - 2 * kc, 0.04, T * 0.42, 30 * kc, colL, colD, 0, true);
  limbBar(c, T * 0.40, by(0.40) - 1 * kc, 0.10, T * 0.34, 23 * kc, colL, colD, 0, true);
  limbBar(c, T * 0.72, by(0.72), 0.18, T * 0.30, 13 * kc, col, colD, 0, true);

  // 4) 覆羽：沿前缘一排小羽，翼根厚、翼尖薄
  var nc = 9;
  for (var q = 0; q < nc; q++) {
    var sq = q / (nc - 1);
    var ca = Math.PI / 2 - lerpTab(FN_TAB, sq) * 0.55;
    var cl = (24 + Math.sin(sq * Math.PI) * 13) * kc;
    var cw = (16 - sq * 5.0) * k;
    feather(c, bx(sq * 0.93), by(sq * 0.93) + 10 * kc, ca, cl, cw, colL, 0.82);
  }

  c.restore();
}

// 一根羽毛：根部宽、中部最宽、尖端收成钝角
function feather(c, x, y, ang, len, w, col, alpha) {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.globalAlpha = alpha;
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(0, -w * 0.34);
  c.lineTo(len * 0.26, -w * 0.54);
  c.lineTo(len * 0.62, -w * 0.50);
  c.lineTo(len * 0.92, -w * 0.24);
  c.lineTo(len, -w * 0.02);        // 钝尖：后缘才是柔和的波浪，不是锯齿
  c.lineTo(len * 0.92, w * 0.26);
  c.lineTo(len * 0.44, w * 0.42);
  c.lineTo(len * 0.12, w * 0.34);
  c.closePath();
  c.fill();
  c.globalAlpha = 1;
  c.restore();
}

// 羽尖：末端一截压暗，飞羽之间才不会糊成一片
function featherTip(c, x, y, ang, len, w, col, alpha) {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.globalAlpha = alpha;
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(len * 0.55, -w * 0.40);
  c.lineTo(len * 0.92, -w * 0.24);
  c.lineTo(len, -w * 0.02);
  c.lineTo(len * 0.92, w * 0.26);
  c.lineTo(len * 0.54, w * 0.30);
  c.closePath();
  c.fill();
  c.globalAlpha = 1;
  c.restore();
}

// 一段肢体：上缘受光、下缘压暗
function limbBar(c, x, y, ang, len, w, col, dk, lt, near) {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.fillStyle = col;
  c.fillRect(0, -w / 2, len, w);
  if (near) {
    c.fillStyle = '#ffffff'; c.globalAlpha = 0.10;
    c.fillRect(0, -w * 0.46, len, w * 0.26);
    c.globalAlpha = 1;
  }
  c.fillStyle = dk; c.globalAlpha = 0.62;
  c.fillRect(0, w * 0.14, len, w * 0.36);
  c.globalAlpha = 1;
  c.restore();
}

// 多边形填充小工具
function poly(c, pts, col, alpha) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
  if (col) c.fillStyle = col;
  if (alpha !== undefined) c.globalAlpha = alpha;
  c.fill();
  if (alpha !== undefined) c.globalAlpha = 1;
}

/* ========== 身体（正面胸腹）========== */
var BODY_PTS = [
  [0, -38], [15, -35], [25, -22], [28, -1], [25, 19], [15, 32],
  [0, 38], [-15, 32], [-25, 19], [-28, -1], [-25, -22], [-15, -35]
];

function bodyPath(c) {
  c.beginPath();
  c.moveTo(BODY_PTS[0][0], BODY_PTS[0][1]);
  for (var i = 1; i < BODY_PTS.length; i++) c.lineTo(BODY_PTS[i][0], BODY_PTS[i][1]);
  c.closePath();
}

function drawBody(c, P) {
  bodyPath(c);
  c.fillStyle = mixHex(P.feather, '#ffffff', 0.10);   // 胸膛比翅膀亮一档，轮廓才分得开
  c.fill();

  c.save();
  bodyPath(c);
  c.clip();

  // 上胸受光（从下往上看，胸脯最亮）
  poly(c, [[-28, -14], [-19, -31], [0, -38], [19, -31], [28, -14],
           [20, -2], [0, -9], [-20, -2]], P.featherLt, 0.42);

  // 腹下压暗
  poly(c, [[-29, 12], [-19, 31], [0, 38], [19, 31], [29, 12],
           [19, 24], [0, 30], [-19, 24]], P.bellyDk, 0.78);

  // 胸骨纵纹：一条浅浅的中线
  c.fillStyle = P.featherDk; c.globalAlpha = 0.34;
  c.fillRect(-1.8, -34, 3.6, 68);
  c.globalAlpha = 1;

  // 胸肌：两块对称的亮块
  for (var s2 = -1; s2 <= 1; s2 += 2) {
    c.fillStyle = P.featherLt; c.globalAlpha = 0.20;
    c.beginPath();
    c.ellipse(s2 * 14, -7, 11, 16, s2 * 0.16, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
  }

  // 羽纹：几道横向暗条
  c.fillStyle = P.featherDk;
  for (var i = 0; i < 4; i++) {
    var oy = -16 + i * 14;
    poly(c, [[-26, oy], [0, oy + 6], [26, oy], [25, oy + 4], [0, oy + 10], [-25, oy + 4]],
         null, 0.20);
  }

  c.restore();
}

/* ========== 头（正面）==========
   脸是一块方形的能面 —— 上面没有任何五官，只有一块米白的板。
   所有表情都交给姿态和明暗，面具本身不动。 */
var HEAD_PTS = [
  [0, -25], [14, -23], [22, -12], [23, 2], [16, 17], [0, 23],
  [-16, 17], [-23, 2], [-22, -12], [-14, -23]
];

function drawHead(c, P, hx, hy, tilt) {
  c.save();
  c.translate(hx, hy);
  c.rotate(tilt || 0);

  // 冠羽：头顶两撮向后上翘的毛（正面看左右各一撮）
  for (var s = -1; s <= 1; s += 2) {
    for (var i = 0; i < 3; i++) {
      c.save();
      c.translate(s * 9, -19);
      c.rotate(s * (-0.55 - i * 0.30));
      c.fillStyle = (i % 2) ? P.feather : P.featherDk;
      c.beginPath();
      c.moveTo(0, -4);
      c.lineTo(13 + i * 4, -1);
      c.lineTo(1, 5);
      c.closePath();
      c.fill();
      c.restore();
    }
  }

  // 头壳（红棕羽毛，只从面具四周露出一圈）
  poly(c, HEAD_PTS, P.feather);

  // 顶部受光
  c.save();
  poly(c, HEAD_PTS, null);
  c.clip();
  poly(c, [[-24, -14], [-12, -26], [0, -27], [13, -25], [24, -13],
           [16, -5], [0, -10], [-15, -5]], P.featherLt, 0.40);
  c.restore();

  // ---------- 方形面具 ----------
  var MW = 20, MH = 14, TIP = 3;      // 半宽 / 半高 / 四角切边（横长方形）
  var MASK = [
    [-MW + TIP, -MH], [MW - TIP, -MH],
    [MW, -MH + TIP], [MW, MH - TIP],
    [MW - TIP, MH], [-MW + TIP, MH],
    [-MW, MH - TIP], [-MW, -MH + TIP]
  ];
  poly(c, MASK, P.mask);

  // 面具自己也有厚度：上缘受光、下缘与右侧压暗
  c.save();
  poly(c, MASK, null);
  c.clip();
  poly(c, [[-MW - 2, -MH - 2], [MW + 2, -MH - 2], [MW + 2, -MH + 4], [-MW - 2, -MH + 4]],
       P.maskLt, 0.50);
  poly(c, [[-MW - 2, MH - 5], [MW + 2, MH - 5], [MW + 2, MH + 2], [-MW - 2, MH + 2]],
       P.maskDk, 0.62);
  poly(c, [[MW - 4, -MH - 2], [MW + 2, -MH - 2], [MW + 2, MH + 2], [MW - 4, MH + 2]],
       P.maskDk, 0.34);
  // 极淡的一道横向反光，让板面不像一张贴纸
  poly(c, [[-MW, -MH + 3], [MW, -MH + 3], [MW, -MH + 6], [-MW, -MH + 6]], P.maskLt, 0.30);
  c.restore();

  // 面具下缘投在羽毛上的影
  c.fillStyle = '#000000'; c.globalAlpha = 0.26;
  c.fillRect(-MW + 1, MH + 1, MW * 2 - 2, 3.5);
  c.globalAlpha = 1;

  c.restore();
}

/* ========== 尾羽（在身体下方铺开）========== */
function drawTail(c, P, sway) {
  var n = 7;
  for (var i = 0; i < n; i++) {
    var t = i / (n - 1) - 0.5;                     // -0.5 ~ 0.5
    var a = Math.PI / 2 + t * 0.66 + sway;         // 向下扇开
    var len = 40 - Math.abs(t) * 11;
    var w = 16 - Math.abs(t) * 3.2;
    feather(c, t * 13, 34, a, len, w, (i % 2 ? P.feather : P.featherDk), 1);
    featherTip(c, t * 13, 34, a, len, w, P.tip, 0.55);
  }
}

/* ========== 爪（收在腹下）========== */
function drawFeet(c, P, y, open) {
  for (var s = -1; s <= 1; s += 2) {
    c.save();
    c.translate(s * 8.5, y);
    // 跗跖
    c.fillStyle = P.clawDk;
    c.fillRect(-3.2, -4, 6.4, 9);
    // 三趾
    for (var i = -1; i <= 1; i++) {
      var tx = i * 4.4;
      var ty = 5 + Math.abs(i) * 1.4;
      c.fillStyle = P.claw;
      c.fillRect(tx - 1.4, 3, 2.8, 7);
      c.fillStyle = P.clawDk;
      c.beginPath();
      c.moveTo(tx - 1.4, ty + 5);
      c.lineTo(tx, ty + 9 + open * 1.6);
      c.lineTo(tx + 1.4, ty + 5);
      c.closePath();
      c.fill();
    }
    c.restore();
  }
}

/* ============================================================
   一只完整的鵺（正面）
   o: { x, y, scale, roll, flap, spread, mouth, alpha, sway, claw }
   ============================================================ */
function drawNue(c, o) {
  var P = PAL;
  var spread = (o.spread === undefined ? 1 : o.spread);

  c.save();
  c.translate(o.x, o.y);
  c.scale(o.scale || 1, o.scale || 1);
  if (o.roll) c.rotate(o.roll);
  c.globalAlpha = (o.alpha === undefined ? 1 : o.alpha);

  // flap 0~1 → 翼展角；收翼时再往下压
  var flapA = -0.30 - (o.flap - 0.5) * 1.25 + (1 - spread) * 0.42;

  // 1) 爪（收在腹下，被尾羽盖住大半）
  drawFeet(c, P, 32, o.claw || 0);

  // 2) 尾羽
  drawTail(c, P, o.sway || 0);

  // 3) 两翼：同一组参数，左翼整体镜像 —— 严格对称，先画好被身体压住翼根
  var WA = flapA + 0.04;
  c.save();
  c.scale(-1, 1);
  drawWing(c, { pal: P, x: 26, y: -22, ang: WA, spread: spread, size: 1, dim: 0.10 });
  c.restore();
  drawWing(c, { pal: P, x: 26, y: -22, ang: WA, spread: spread, size: 1, dim: 0.10 });

  // 4) 身体
  drawBody(c, P);

  // 5) 肩羽：两团盖住翼根
  for (var s = -1; s <= 1; s += 2) {
    c.fillStyle = P.feather;
    c.beginPath();
    c.ellipse(s * 25, -24, 15, 22, s * 0.22, 0, TAU);
    c.fill();
    c.fillStyle = P.featherLt; c.globalAlpha = 0.18;
    c.beginPath();
    c.ellipse(s * 24, -30, 10, 11, s * 0.22, 0, TAU);
    c.fill();
    c.globalAlpha = 1;
  }

  // 6) 脖子：头身之间一段过渡，头才不会像直接粘在身体上
  c.fillStyle = P.feather;
  c.beginPath();
  c.moveTo(-15, -28); c.lineTo(15, -28); c.lineTo(13, -52); c.lineTo(-13, -52);
  c.closePath();
  c.fill();
  c.fillStyle = P.featherDk; c.globalAlpha = 0.42;
  c.fillRect(-15, -31, 30, 6);
  c.globalAlpha = 1;

  // 7) 头
  drawHead(c, P, 0, -56, o.headTilt || 0);

  c.globalAlpha = 1;
  c.restore();
}

  return {
    PAL: PAL,
    draw: drawNue,
    wing: drawWing,
    body: drawBody,
    head: drawHead
  };
})();

/* ---------- 雷击（鵺）：锯齿用固定 seed，形状稳定 ---------- */
function nueBoltPath(seed, x0, y0, x1, y1, segs, rough) {
  const pts = [{ x: x0, y: y0 }];
  let r = seed;
  const rnd = () => { r = (r * 1103515245 + 12345) & 0x7fffffff; return r / 0x7fffffff; };
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const nx = -dy / len, ny = dx / len;
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const off = (rnd() - 0.5) * rough * (1 - Math.abs(t - 0.5) * 1.1);
    pts.push({ x: x0 + dx * t + nx * off, y: y0 + dy * t + ny * off });
  }
  pts.push({ x: x1, y: y1 });
  return pts;
}
// 把折线加粗成一整块带粗细变化的平涂（无描边，纯 fill）
function nueFillBolt(c, pts, w0, w1, col, alpha) {
  const n = pts.length;
  c.save();
  c.globalAlpha = alpha;
  c.fillStyle = col;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const w = w0 + (w1 - w0) * (i / (n - 1));
    const px = pts[i].x, py = pts[i].y;
    const j = i < n - 1 ? i + 1 : i - 1;
    const dx = (i < n - 1 ? pts[j].x - px : px - pts[j].x);
    const dy = (i < n - 1 ? pts[j].y - py : py - pts[j].y);
    const l = Math.sqrt(dx * dx + dy * dy) || 1;
    const ox = -dy / l * w, oy = dx / l * w;
    if (i === 0) c.moveTo(px + ox, py + oy); else c.lineTo(px + ox, py + oy);
  }
  for (let j = n - 1; j >= 0; j--) {
    const w = w0 + (w1 - w0) * (j / (n - 1));
    const qx = pts[j].x, qy = pts[j].y;
    const k = j < n - 1 ? j + 1 : j - 1;
    const dx = (j < n - 1 ? pts[k].x - qx : qx - pts[k].x);
    const dy = (j < n - 1 ? pts[k].y - qy : qy - pts[k].y);
    const l = Math.sqrt(dx * dx + dy * dy) || 1;
    c.lineTo(qx + dy / l * w, qy - dx / l * w);
  }
  c.closePath();
  c.fill();
  c.globalAlpha = 1;
  c.restore();
}
// 一条完整闪电：外辉 + 中层 + 白芯 + 两道分叉
function nueDrawBolt(c, x0, y0, x1, y1, seed, power) {
  const main = nueBoltPath(seed, x0, y0, x1, y1, 11, 46);
  nueFillBolt(c, main, 9 * power, 5 * power, '#6d2fd6', 0.40);
  nueFillBolt(c, main, 5 * power, 2.6 * power, '#b47cff', 0.78);
  nueFillBolt(c, main, 2.4 * power, 1.0 * power, '#f2e8ff', 0.96);

  const br1 = nueBoltPath(seed + 77, x0 + (x1 - x0) * 0.42, y0 + (y1 - y0) * 0.42, x1 + 70, y1 - 20, 6, 30);
  nueFillBolt(c, br1, 3 * power, 1.4 * power, '#b47cff', 0.50);
  nueFillBolt(c, br1, 1.6 * power, 0.7 * power, '#f2e8ff', 0.60);

  const br2 = nueBoltPath(seed + 191, x0 + (x1 - x0) * 0.58, y0 + (y1 - y0) * 0.58, x1 - 90, y1 + 10, 6, 26);
  nueFillBolt(c, br2, 2.6 * power, 1.2 * power, '#b47cff', 0.44);
  nueFillBolt(c, br2, 1.4 * power, 0.6 * power, '#f2e8ff', 0.52);
}
// 鵺：本体 + 嘴上劈下来的那道雷
function drawMgNue(u) {
  if (!u.alpha || u.alpha <= 0.02) return;
  NUE.draw(ctx, {
    x: u.x, y: u.y, scale: u.scale,
    roll: u.roll || 0, flap: u.flap, spread: u.spread,
    sway: u.sway || 0, alpha: u.alpha,
    headTilt: u.headTilt || 0, claw: u.claw || 0,
  });
  if (u.boltT > 0) {
    const k = u.boltT / MG.nueBoltDur;
    nueDrawBolt(ctx, u.x, u.y - 56 * u.scale, u.boltX, u.boltY, u.boltSeed, 1 - k * 0.30);
  }
}

/* =========================================================
   满象（Manso）· 绘制模块
   ---------------------------------------------------------
   侧视的满象，纯绘制、无状态。可直接粘进 game.js。
   画风与 RIG 完全一致：全部 fill()，没有一处 stroke()；
   形体只靠明度差切形，不用 shadowBlur / filter / 渐变。

   用法：
     ELE.draw(ctx, {
       x: 640, y: 470,   // 身体重心（站立时脚底在 y + 142*scale）
       scale: 1.42,
       rot: Math.PI - 0.26,  // 整只象的旋转；PI 附近 = 四脚朝天
       squash: 0.86,         // 压扁（着地那一下）
       alpha: 1,
       headTilt: 0,          // 头绕颈点转，负值 = 抬下巴
       ph: 0,                // 挣扎相位（秒）
       struggle: 0,          // 0 = 不动，1 = 四足乱蹬
       splay: 0,             // 0 = 腿并拢，1 = 四足向外摊开
       trunkWag: 0,          // 鼻子的抖动相位
       trunkSwing: 0,        // 鼻根朝向偏移（弧度）
       earFlap: 0,           // 耳朵扇动
       tailSway: 0           // 尾巴摆
     });

   scale = 1 时尺寸：体长约 230（含鼻尖约 300），体厚 134，
   脚底在 y = +142，头长 86。

   脸上没有眼睛 —— 眼窝只是一块浅色凹陷。
   ========================================================= */

const ELE = (function () {
var TAU = Math.PI * 2;

var MAN = {
  skin:    '#e8d2d8',   // 体色
  skinLt:  '#f7e8ec',   // 受光
  skinMid: '#dcbfc9',
  shade:   '#ba95a6',   // 暗面（偏紫）
  shadeDk: '#9a738a',
  deep:    '#7d5970',
  nail:    '#dccfc5',
  nailDk:  '#b0a199',
  gold:    '#d7b160',
  goldLt:  '#f1da98',
  goldDk:  '#a1812d',
  red:     '#c4463c',
  redDk:   '#932f29',
  ivory:   '#f4ecda',
  ivoryDk: '#cfc2a8',
  eye:     '#2b1f24',
  glint:   '#fbf6ee'
};

/* ---------- 小工具 ---------- */
function hex2rgb(h) {
  var n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mixHex(a, b, t) {
  var A = hex2rgb(a), B = hex2rgb(b);
  return 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * t) + ',' +
                  Math.round(A[1] + (B[1] - A[1]) * t) + ',' +
                  Math.round(A[2] + (B[2] - A[2]) * t) + ')';
}
function poly(c, pts, col, alpha) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
  if (col) c.fillStyle = col;
  if (alpha !== undefined) c.globalAlpha = alpha;
  c.fill();
  if (alpha !== undefined) c.globalAlpha = 1;
}

/* ============================================================
   骨架关键点（站立姿态；原点在身体重心，脚底 y = +142）
   整只象最后统一 rotate()，所以这里按「站着」画就好。
   ============================================================ */

var TORSO = [
  [-112, -28], [-104, -52], [-78, -66], [-38, -74],
  [   2, -76], [ 42, -72], [ 78, -62], [102, -48],
  [ 114, -22], [ 118,  10], [108,  34], [ 88,  48],
  [  52,  56], [ 10,  58], [-34,  54], [-74,  44],
  [ -98,  22], [-110,  -6]
];

var HEADP = [
  [-158, -28], [-152, -62], [-134, -86], [-110, -92],
  [ -88, -86], [ -74, -68], [ -72, -42], [ -78, -18],
  [ -92,   2], [-116,  10], [-140,   6], [-154, -10]
];

var EARP = [
  [ -92, -86], [ -66, -92], [ -40, -80], [ -26, -52],
  [ -24, -18], [ -34,  14], [ -52,  36], [ -76,  42],
  [ -96,  28], [ -88,  -4], [ -90, -48]
];

var NECK = [-104, -40];        // 头的转轴

/* 四条腿：hx/hy = 髋关节，ph = 挣扎相位 */
var LEGS = [
  { hx: -84, hy: 10, far: true,  front: true,  ph: 0.52, band: false },
  { hx:  90, hy: 12, far: true,  front: false, ph: 0.78, band: false },
  { hx: -70, hy: 18, far: false, front: true,  ph: 0.00, band: true  },
  { hx:  78, hy: 20, far: false, front: false, ph: 0.26, band: false }
];

function torsoPath(c) {
  c.beginPath();
  c.moveTo(TORSO[0][0], TORSO[0][1]);
  for (var i = 1; i < TORSO.length; i++) c.lineTo(TORSO[i][0], TORSO[i][1]);
  c.closePath();
}

/* ============================================================
   通用：把一条脊线扫成一根有体积的「管子」
   ------------------------------------------------------------
   三档明度（受光带 / 本体 / 暗带）都靠多边形拼，不用渐变，
   所以近看是硬边的柱面，和 RIG 的切形方式一致。
   ldir = +1 亮面在脊线左侧，-1 亮面在右侧
   ============================================================ */
function normals(pts) {
  var n = pts.length, out = [];
  for (var i = 0; i < n; i++) {
    var dx, dy;
    if (i === 0) { dx = pts[1][0] - pts[0][0]; dy = pts[1][1] - pts[0][1]; }
    else if (i === n - 1) { dx = pts[i][0] - pts[i - 1][0]; dy = pts[i][1] - pts[i - 1][1]; }
    else { dx = pts[i + 1][0] - pts[i - 1][0]; dy = pts[i + 1][1] - pts[i - 1][1]; }
    var d = Math.sqrt(dx * dx + dy * dy) || 1;
    out.push([-dy / d, dx / d]);
  }
  return out;
}

function offsetPts(pts, nr, rad, side, k) {
  var out = [];
  for (var i = 0; i < pts.length; i++) {
    out.push([
      pts[i][0] + nr[i][0] * rad[i] * k * side,
      pts[i][1] + nr[i][1] * rad[i] * k * side
    ]);
  }
  return out;
}

function pathPts(c, a, b) {
  c.beginPath();
  c.moveTo(a[a.length - 1][0], a[a.length - 1][1]);
  for (var i = a.length - 2; i >= 0; i--) c.lineTo(a[i][0], a[i][1]);
  for (var j = 0; j < b.length; j++) c.lineTo(b[j][0], b[j][1]);
  c.closePath();
}

function tube(c, pts, rad, base, lt, dk, ldir) {
  var nr = normals(pts);
  var s = ldir < 0 ? -1 : 1;
  var L = offsetPts(pts, nr, rad, s, 1);
  var R = offsetPts(pts, nr, rad, -s, 1);

  // 主体
  pathPts(c, L, R);
  c.fillStyle = base;
  c.fill();

  // 暗带（背光那一侧）
  var dIn = offsetPts(pts, nr, rad, -s, 0.18);
  var dOut = offsetPts(pts, nr, rad, -s, 1);
  pathPts(c, dIn, dOut);
  c.fillStyle = dk;
  c.globalAlpha = 0.58;
  c.fill();

  // 受光带（迎光那一侧）
  var lOut = offsetPts(pts, nr, rad, s, 1);
  var lIn = offsetPts(pts, nr, rad, s, 0.52);
  pathPts(c, lOut, lIn);
  c.fillStyle = lt;
  c.globalAlpha = 0.55;
  c.fill();

  c.globalAlpha = 1;
}

/* ---------- 躯干 ---------- */
function drawTorso(c) {
  torsoPath(c);
  c.fillStyle = MAN.skin;
  c.fill();

  c.save();
  torsoPath(c);
  c.clip();

  // 背脊受光
  poly(c, [[-114, -32], [-104, -54], [-78, -68], [-38, -76],
           [  2, -78], [ 42, -74], [ 78, -64], [102, -48],
           [ 96, -36], [ 62, -54], [ 12, -62], [-36, -58], [-98, -30]],
       MAN.skinLt, 0.82);

  // 腹侧大块暗面（参考图那块偏紫的硬边阴影）
  poly(c, [[-114, -6], [-100, -26], [-70, -32], [-34, -28],
           [  6, -20], [ 48, -12], [ 92,  -8], [118,   6],
           [108,  30], [ 88,  44], [ 52,  52], [ 10,  54],
           [-34,  50], [-76,  40], [-100, 20]], MAN.shade, 0.62);

  // 更深一道，贴着腹底
  poly(c, [[-102, 20], [-76, 40], [-34, 50], [ 10, 54],
           [ 52, 52], [ 88, 44], [ 86, 50], [ 52, 58],
           [ 10, 60], [-36, 56], [-80, 46], [-104, 26]], MAN.shadeDk, 0.55);

  // 臀部暗面
  poly(c, [[ 76, -62], [102, -48], [116, -22], [116,   6],
           [104,  28], [ 94,  20], [104,  -2], [104, -30]], MAN.shade, 0.40);

  // 肩部一条浅暗，把胸和腹分开
  poly(c, [[-112, -24], [-90, -32], [-76, -14], [-78,  20],
           [-94,  22], [-98,  -4]], MAN.shade, 0.26);

  // 一块背部高光就够，不做褶皱
  poly(c, [[-60, -56], [-30, -62], [ 6, -64], [ 40, -60],
           [ 38, -50], [ 4, -52], [-30, -50], [-58, -46]], MAN.shade, 0.10);
  c.restore();
}

/* ---------- 耳朵 ---------- */
function drawEar(c, flap) {
  c.save();
  c.translate(EARP[0][0], EARP[0][1]);
  c.rotate(-0.04 - flap * 0.42);
  c.translate(-EARP[0][0], -EARP[0][1]);

  poly(c, EARP, MAN.skinMid);

  c.save();
  poly(c, EARP, null);
  c.clip();
  // 耳缘受光
  poly(c, [[-96, -86], [-70, -92], [-44, -80], [-30, -52],
           [-40, -56], [-70, -72], [-92, -68]], MAN.skinLt, 0.90);
  // 耳内暗面：只在下缘一道，耳朵整体还是浅的
  poly(c, [[-30, -6], [-26, 14], [-38, 26], [-56, 42], [-80, 48],
           [-58, 26], [-40, 10], [-38, -4]], MAN.shadeDk, 0.52);
  c.restore();

  // 耳根与头骨的交界：一条暗缝（不是描边）
  poly(c, [[-100, -78], [-92, -40], [-96, -2], [-98, 24],
           [-92, 24], [-88, -4], [-86, -42], [-94, -78]], '#000000', 0.14);

  c.restore();
}

/* ---------- 象牙 ---------- */
function drawTusks(c) {
  for (var s = 0; s < 2; s++) {
    var dx = s * 8, dy = s * -6;
    c.fillStyle = s ? MAN.ivoryDk : MAN.ivory;
    c.beginPath();
    c.moveTo(-136 + dx, 10 + dy);
    c.lineTo(-150 + dx, 2 + dy);
    c.lineTo(-160 + dx, -8 + dy);
    c.lineTo(-154 + dx, 2 + dy);
    c.lineTo(-132 + dx, 18 + dy);
    c.closePath();
    c.fill();

  }
}

/* ---------- 鼻子 ---------- */
function drawTrunk(c, o) {
  var n = 11, L = 10.6;
  var RW = [20, 19.4, 18.6, 17.7, 16.7, 15.5, 14.0, 12.2, 10.2, 8.2, 6.2, 4.2];
  var pts = [], rad = [];
  var x = o.x, y = o.y, a = o.a;
  for (var i = 0; i < n; i++) {
    pts.push([x, y]);
    rad.push(RW[i]);
    a += o.curl * (1 + i * 0.11) + Math.sin(o.wag + i * 0.7) * 0.022;
    x += Math.cos(a) * L;
    y += Math.sin(a) * L;
  }
  pts.push([x, y]);
  rad.push(RW[n]);

  tube(c, pts, rad, MAN.skin, MAN.skinLt, MAN.shade, -1);

  // 鼻端
  c.fillStyle = MAN.shade;
  var last = pts[pts.length - 1];
  c.beginPath();
  c.arc(last[0], last[1], 4.4, 0, TAU);
  c.fill();

  // 鼻根金环
  c.save();
  c.translate(o.x, o.y);
  c.rotate(o.a + Math.PI * 0.5);
  c.fillStyle = MAN.gold;
  c.fillRect(-20, -8, 40, 15);
  c.fillStyle = MAN.goldDk;
  c.fillRect(-20, 1.5, 40, 5.5);
  c.fillStyle = MAN.goldLt;
  c.fillRect(-20, -8, 40, 3.4);
  c.restore();
}

/* ---------- 头 ---------- */
function drawHead(c) {
  poly(c, HEADP, MAN.skin);

  c.save();
  poly(c, HEADP, null);
  c.clip();

  // 额头/头顶受光
  poly(c, [[-156, -40], [-148, -70], [-130, -90], [-108, -94],
           [-86, -86], [-74, -66], [-84, -58], [-108, -74],
           [-132, -72], [-148, -54]], MAN.skinLt, 0.82);
  // 面部暗面
  poly(c, [[-76, -40], [-82, -14], [-96, 4], [-120, 10], [-144, 4],
           [-128, -4], [-104, -10], [-86, -28]], MAN.shade, 0.62);
  // 下颌更暗
  poly(c, [[-92, 0], [-116, 10], [-140, 6], [-138, -2], [-116, 4], [-94, 4]],
       MAN.shadeDk, 0.50);
  // 眼窝：只留一块浅浅的凹陷，不画眼睛
  c.fillStyle = MAN.shade;
  c.globalAlpha = 0.26;
  c.beginPath();
  c.ellipse(-136, -48, 15, 10, -0.18, 0, TAU);
  c.fill();
  c.globalAlpha = 1;

  c.restore();

  // 额前金饰：一块带缺口的金板，两个孔
  c.fillStyle = MAN.gold;
  poly(c, [[-146, -76], [-130, -84], [-114, -78], [-110, -64],
           [-120, -54], [-136, -56], [-147, -64]], MAN.gold);
  c.fillStyle = MAN.goldDk;
  c.fillRect(-138, -66, 26, 4);
  c.fillStyle = MAN.goldDk;
  c.beginPath(); c.arc(-132, -70, 2.6, 0, TAU); c.fill();
  c.beginPath(); c.arc(-120, -67, 2.0, 0, TAU); c.fill();
}

/* ---------- 颈圈 ---------- */
function drawCollar(c) {
  // 背脊上一条金线 + 几颗珠子
  var pts = [[-70, -70], [-40, -74], [-6, -76], [28, -74], [60, -68], [88, -58]];
  c.fillStyle = MAN.gold;
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1] - 2);
  for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1] - 2);
  for (var j = pts.length - 1; j >= 0; j--) c.lineTo(pts[j][0], pts[j][1] + 2);
  c.closePath();
  c.fill();
  c.fillStyle = MAN.goldDk;
  for (var k = 0; k < pts.length; k++) {
    c.beginPath();
    c.arc(pts[k][0], pts[k][1] + 3.6, 3.2, 0, TAU);
    c.fill();
  }
}

/* ---------- 一条腿 ---------- */
function drawLeg(c, o) {
  var far = o.far;
  var base = far ? mixHex(MAN.skin, '#8f6f86', 0.40) : MAN.skin;
  var lt   = far ? mixHex(MAN.skinLt, '#8f6f86', 0.34) : MAN.skinLt;
  var dk   = far ? mixHex(MAN.shade, '#5b4058', 0.30) : MAN.shade;

  var L1 = 62, L2 = 60;
  var a1 = o.a1, a2 = a1 + o.a2;

  var kx = o.hx - Math.sin(a1) * L1;
  var ky = o.hy + Math.cos(a1) * L1;
  var fx = kx - Math.sin(a2) * L2;
  var fy = ky + Math.cos(a2) * L2;

  var w0 = far ? 24 : 27.5;
  var w1 = far ? 22 : 25.0;
  var w2 = far ? 20.5 : 23.5;

  tube(c, [[o.hx, o.hy], [kx, ky], [fx, fy]], [w0, w1, w2], base, lt, dk, 1);

  // 前腿的金色护环 + 圆牌
  if (o.band) {
    var bx = (o.hx + kx) * 0.5, by = (o.hy + ky) * 0.5;
    c.save();
    c.translate(bx, by);
    c.rotate(a1);
    c.fillStyle = MAN.gold;
    c.fillRect(-w1 * 0.98, -7, w1 * 1.96, 14);
    c.restore();
  }

  // 脚掌
  c.save();
  c.translate(fx, fy);
  c.rotate(a2 * 0.5);
  c.fillStyle = base;
  c.beginPath();
  c.moveTo(-w2 * 1.16, -6);
  c.lineTo( w2 * 1.16, -6);
  c.lineTo( w2 * 1.06, 13);
  c.lineTo(-w2 * 1.06, 13);
  c.closePath();
  c.fill();
  c.fillStyle = dk; c.globalAlpha = 0.42;
  c.fillRect(w2 * 0.16, -6, w2 * 1.0, 19);
  c.globalAlpha = 1;
  // 趾甲
  c.fillStyle = far ? MAN.nailDk : MAN.nail;
  for (var i = 0; i < 3; i++) {
    var tx = -w2 * 0.86 + i * w2 * 0.72;
    c.beginPath();
    c.moveTo(tx, 4);
    c.lineTo(tx + w2 * 0.52, 4);
    c.lineTo(tx + w2 * 0.46, 13.5);
    c.lineTo(tx + w2 * 0.06, 13.5);
    c.closePath();
    c.fill();
  }
  c.restore();
}

/* ---------- 尾巴 ---------- */
function drawTail(c, sway) {
  var pts = [], rad = [];
  var x = 114, y = -16, a = -0.62 + sway;
  for (var i = 0; i < 8; i++) {
    pts.push([x, y]);
    rad.push(5.4 - i * 0.5);
    a -= 0.17;
    x += Math.cos(a) * 14;
    y += Math.sin(a) * 14;
  }
  pts.push([x, y]);
  rad.push(1.8);
  tube(c, pts, rad, MAN.skinMid, MAN.skin, MAN.shade, -1);

  // 尾端小撮毛
  c.fillStyle = MAN.deep;
  c.beginPath();
  c.moveTo(x - 3, y - 1);
  c.lineTo(x + 8, y - 9);
  c.lineTo(x + 12, y - 1);
  c.lineTo(x + 2, y + 4);
  c.closePath();
  c.fill();
}

/* ============================================================
   一只完整的满象
   o: { x, y, scale, rot, squash, alpha, headTilt,
        ph, struggle, splay, trunkWag, trunkSwing, earFlap, tailSway }
   ============================================================ */
function drawEle(c, o) {
  var sc = o.scale || 1;
  var sq = o.squash === undefined ? 1 : o.squash;

  c.save();
  c.translate(o.x, o.y);
  c.rotate(o.rot || 0);
  c.scale(sc, sc * sq);
  if (o.alpha !== undefined) c.globalAlpha = o.alpha;

  var ph = o.ph || 0;
  var st = (o.struggle === undefined ? 0 : o.struggle);
  var sp = (o.splay === undefined ? 0 : o.splay);

  // 1) 远侧两条腿
  for (var i = 0; i < 2; i++) {
    var L = LEGS[i];
    var sw = Math.sin((ph + L.ph) * TAU);
    drawLeg(c, {
      hx: L.hx, hy: L.hy, far: true, band: false,
      a1: (L.front ? -0.03 : 0.04) + sw * 0.16 * st + (L.front ? 1 : -1) * sp * 0.12,
      a2: Math.max(0, sw) * 0.22 * st + 0.06
    });
  }

  // 2) 尾巴
  drawTail(c, (o.tailSway || 0));

  // 3) 躯干
  drawTorso(c);
  drawCollar(c);

  // 4) 近侧两条腿
  for (var j = 2; j < 4; j++) {
    var L2 = LEGS[j];
    var sw2 = Math.sin((ph + L2.ph) * TAU);
    drawLeg(c, {
      hx: L2.hx, hy: L2.hy, far: false, band: L2.band,
      a1: (L2.front ? -0.05 : 0.05) + sw2 * 0.19 * st + (L2.front ? 1 : -1) * sp * 0.13,
      a2: Math.max(0, sw2) * 0.26 * st + 0.08
    });
  }

  // 5) 头组（头 / 鼻 / 牙 / 耳 一起转）
  c.save();
  c.translate(NECK[0], NECK[1]);
  c.rotate(o.headTilt || 0);
  c.translate(-NECK[0], -NECK[1]);

  // 颈：头与肩之间的过渡
  poly(c, [[-108, -58], [-86, -62], [-80, -18], [-84, 14], [-100, 12], [-102, -30]],
       MAN.skin);
  c.fillStyle = MAN.shade; c.globalAlpha = 0.34;
  poly(c, [[-100, 12], [-84, 14], [-82, -4], [-98, -2]], null, 0.34);
  c.globalAlpha = 1;

  drawHead(c);

  drawTrunk(c, {
    x: -152, y: 2,
    a: 2.52 + (o.trunkSwing || 0),
    curl: 0.148,
    wag: (o.trunkWag || 0)
  });

  drawTusks(c);
  drawEar(c, o.earFlap || 0);

  c.restore();

  c.globalAlpha = 1;
  c.restore();
}

return {
  PAL: MAN,
  draw: drawEle,
  leg: drawLeg,
  head: drawHead,
  trunk: drawTrunk,
  tube: tube
};
})();

/* =========================================================
   满象彩蛋 ·「房子」（20%）
   ---------------------------------------------------------
   原作梗：伏黑惠的满象 VS 房子。掷中了就把这只式神画成一栋两层小楼。

   ★ 只换模型 —— 伤害 320 / 眩晕 180 帧 / 命中半径 MG.elephR / 落点预警环 /
     冲击波 / 溃散成尘，全都是原来那套，这里一行判定都不碰。

   坐标系和 ELE 同一套（原点在重心，y 越大越贴地，落地接触点是屋脊那个尖），
   但这张图是**按屏幕上的样子画的** —— 一栋倒过来的房子：屋脊尖朝下杵在
   地上，地基朝天。所以 drawHouse 里要先补一个 -PI，抵掉 mgElephPose 给的
   PI，不然会被翻第二次，变成一栋正着飘在半空的房子。

   画法跟全片一致：只有 fill()，不用 stroke / 渐变 / shadowBlur，
   形体全靠明度差切。尺寸是照「能顶替满象」反推出来的，实测见文件末尾 HS 的注释。
   ========================================================= */
const HOUSE = (function () {
var H = {
  wall:    '#cbbda6',   // 灰泥墙
  wallLt:  '#e2d7c2',
  wallDk:  '#9a8b76',
  gable:   '#c9bda6',   // 山墙面
  trim:    '#4a3f47',   // 木构件：角柱 / 腰线 / 窗框
  trimLt:  '#6d6068',
  roof:    '#565d7c',   // 瓦（比夜景里的楼略亮一档，瓦垄才看得出来）
  roofLt:  '#7d86ab',
  roofDk:  '#343a52',
  edge:    '#1e212c',   // 檐口轮廓
  tile:    '#3b4160',
  glow:    '#eebf72',   // 亮着灯的窗
  glowLt:  '#ffe7b8',
  glass:   '#23242c',   // 没亮灯的窗
  door:    '#4b3a30',
  doorDk:  '#33261f',
  stone:   '#6d6972',   // 地基
  stoneLt: '#8a8690',
  gold:    '#d7b160'
};

/* 关键尺寸。整栋是倒过来的：y 越大越贴地 ——
   屋脊尖在最下面（+83），地基在最上面（-108）。 */
var K = {
  apexY: 83,  eaveY: 10,  eaveHW: 140,     // 屋面外轮廓
  inY:   16,  inApex: 76, inHW:   134,     // 内缩一圈 = 檐口那层厚度
  gableY: 48, gableHW: 82,                 // 屋顶里那块山墙三角（留窄一圈，让瓦面占主导）
  wallY0: 12, wallY1: -96, wallHW: 118,    // 墙体（y0 在上＝贴屋面那侧）
  splitY: -42,                              // 一二层腰线
  plinthY0: -96, plinthY1: -108, plinthHW: 126
};

/* 整栋再放大一点再上场：上面那套数字是「一栋正常大小的两层小楼」，
   而满象本身比它更长更高（实测占屏 360×314、还砸进地里 76px）。
   按素材原始比例直接摆上去会显得比象小一圈，所以整体乘一个系数。
   1.16 之后实测：房子 316×240、占屏面积 47.0k（象 45.2k），
   屋脊尖压进地面 15px —— 体量对得上，也不会半栋埋进地里。 */
var HS = 1.16;

function bx(c, x, y, w, h, col, alpha) {
  if (alpha !== undefined) c.globalAlpha = alpha;
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
  if (alpha !== undefined) c.globalAlpha = 1;
}
function tri(c, a, b, d, col, alpha) {
  c.beginPath();
  c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]);
  c.closePath();
  if (col) c.fillStyle = col;
  if (alpha !== undefined) c.globalAlpha = alpha;
  c.fill();
  if (alpha !== undefined) c.globalAlpha = 1;
}
function quad(c, a, b, d, e, col, alpha) {
  c.beginPath();
  c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]);
  c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]);
  c.closePath();
  if (col) c.fillStyle = col;
  if (alpha !== undefined) c.globalAlpha = alpha;
  c.fill();
  if (alpha !== undefined) c.globalAlpha = 1;
}

/* ---------- 斜屋顶 ----------
   倒过来就是一个朝下的 V：外轮廓一整块深色当檐口，
   里面缩一圈铺瓦，横向的瓦垄一道一道压上去（俯视是横线，
   侧看正相反 —— 这里按立面画，横垄才对）。 */
function drawRoof(c) {
  tri(c, [-K.eaveHW, K.eaveY], [K.eaveHW, K.eaveY], [0, K.apexY], H.edge);

  // 瓦面（缩进一圈，露出檐口）
  tri(c, [-K.inHW, K.inY], [K.inHW, K.inY], [0, K.inApex], H.roof);
  // 右半坡背光（光从左上来）
  tri(c, [0, K.inY], [K.inHW, K.inY], [0, K.inApex], H.roofDk, 0.55);
  // 左半坡的受光带
  quad(c, [-K.inHW, K.inY], [-K.inHW + 12, K.inY + 4], [0, K.inApex - 6], [0, K.inApex],
       H.roofLt, 0.42);

  // 瓦垄：贴着屋面那道斜边，一道一道横过去
  // （横线 + 每道下面一条暗缝，远看才有「一片片瓦」的层次；光靠一根浅色线在夜景里看不见）
  c.save();
  c.beginPath();
  c.moveTo(-K.inHW, K.inY); c.lineTo(K.inHW, K.inY); c.lineTo(0, K.inApex);
  c.closePath();
  c.clip();
  for (var y = K.inY + 3; y < K.apexY - 3; y += 10) {
    bx(c, -K.inHW, y, K.inHW * 2, 2.2, H.tile, 0.55);
    bx(c, -K.inHW, y + 2.2, K.inHW * 2, 1.8, H.roofLt, 0.30);
  }
  c.restore();

  // 烟囱留了一版：它只能朝下伸出屋面，会从这么干净的三角轮廓里戳出去一截，
  // 看着像凭空插了块砖。所以不画了 —— 认「房子」靠山墙 + 斜屋顶 + 亮窗就够了。

  // 山墙三角（露在屋顶中间那块墙）
  tri(c, [-K.gableHW, K.inY], [K.gableHW, K.inY], [0, K.gableY], H.gable);
  // 山墙右半背光
  tri(c, [0, K.inY], [K.gableHW, K.inY], [0, K.gableY], H.wallDk, 0.30);
  // 山墙的木披叠板：三道细线，让它不是一整块空白
  for (var gy = K.inY + 10; gy < K.gableY - 8; gy += 8) {
    var gw = (K.gableY - gy) / (K.gableY - K.inY) * K.gableHW;
    bx(c, -gw + 3, gy, (gw - 3) * 2, 1.6, H.wallDk, 0.30);
  }
  // 山尖那道压条
  quad(c, [-K.gableHW + 6, K.inY + 2], [K.gableHW - 6, K.inY + 2],
       [K.gableHW - 10, K.inY + 7], [-K.gableHW + 10, K.inY + 7], H.trim, 0.75);
  // 山尖那道压条
  quad(c, [-K.gableHW + 6, K.inY + 2], [K.gableHW - 6, K.inY + 2],
       [K.gableHW - 10, K.inY + 7], [-K.gableHW + 10, K.inY + 7], H.trim, 0.75);

  // 山墙上的圆窗：亮着暖光 —— 原来是块深色圆洞，缩到这个尺寸后像只眼睛，
  // 换成亮窗之后又像「阁楼灯还开着」，一眼就是有人住的房子
  c.beginPath(); c.arc(0, K.inY + 17, 7.4, 0, Math.PI * 2);
  c.fillStyle = H.trim; c.globalAlpha = 0.95; c.fill();
  c.beginPath(); c.arc(0, K.inY + 17, 5.2, 0, Math.PI * 2);
  c.fillStyle = H.glow; c.fill();
  bx(c, -5.2, K.inY + 15.6, 10.4, 1.8, H.trim, 0.8);
  bx(c, -0.9, K.inY + 12, 1.8, 10.4, H.trim, 0.8);
  c.globalAlpha = 1;

  // 屋脊瓦：倒过来就压在最下面那个尖上
  quad(c, [-18, K.apexY - 10], [18, K.apexY - 10], [11, K.apexY - 1], [-11, K.apexY - 1], H.trim);
  bx(c, -13, K.apexY - 9, 26, 2.4, H.trimLt, 0.55);
}

/* ---------- 两层墙 ---------- */
function drawWall(c) {
  var hgt = K.wallY0 - K.wallY1;
  bx(c, -K.wallHW, K.wallY1, K.wallHW * 2, hgt, H.wall);
  // 右侧背光
  bx(c, 58, K.wallY1, K.wallHW - 58, hgt, H.wallDk, 0.42);
  // 墙板竖缝
  for (var x = -100; x <= 100; x += 25) bx(c, x, K.wallY1, 1.4, hgt, H.wallDk, 0.16);
  // 檐下阴影（贴着屋面那一条）
  bx(c, -K.wallHW, K.wallY0 - 13, K.wallHW * 2, 13, H.wallDk, 0.46);

  // 一二层之间的木腰线
  bx(c, -K.wallHW, K.splitY - 5, K.wallHW * 2, 9, H.trim);
  bx(c, -K.wallHW, K.splitY + 4, K.wallHW * 2, 3, H.trimLt, 0.45);

  // 两侧角柱
  bx(c, -K.wallHW, K.wallY1, 7, hgt, H.trim);
  bx(c, K.wallHW - 7, K.wallY1, 7, hgt, H.trim);
  bx(c, K.wallHW - 7, K.wallY1, 2, hgt, H.trimLt, 0.45);
  bx(c, -K.wallHW, K.wallY1, 2, hgt, H.trimLt, 0.30);
}

/* ---------- 地基（倒过来顶在最上面） ---------- */
function drawPlinth(c) {
  bx(c, -K.plinthHW, K.plinthY1, K.plinthHW * 2, K.plinthY0 - K.plinthY1, H.stone);
  bx(c, -K.plinthHW, K.plinthY1, K.plinthHW * 2, 3.2, H.stoneLt, 0.72);
  bx(c, -K.plinthHW, K.plinthY0 - 2, K.plinthHW * 2, 2, H.trim, 0.45);
}

/* ---------- 窗 ---------- */
function drawWindow(c, cx, cy, w, h, lit) {
  var x = cx - w / 2, y = cy - h / 2;
  if (lit) bx(c, x - 5, y - 5, w + 10, h + 10, H.glow, 0.10);     // 假光晕（不用 shadowBlur）
  bx(c, x - 3, y - 3, w + 6, h + 6, H.trim);                     // 窗框
  bx(c, x, y, w, h, lit ? H.glow : H.glass);
  if (lit) {
    bx(c, x, y, w * 0.42, h, H.glowLt, 0.50);                    // 左半边受光
    bx(c, x, y + h - 6, w, 6, H.glow, 0.55);
  }
  bx(c, cx - 1.4, y, 2.8, h, H.trim, 0.85);                      // 竖棂
  bx(c, x, cy - 1.4, w, 2.8, H.trim, 0.85);                      // 横棂
  bx(c, x, y, w, 2, H.trim, 0.35);                               // 上沿暗边
  bx(c, x - 5, y + h + 3, w + 10, 2.4, H.wallDk, 0.45);          // 窗台
}

/* ---------- 门 ---------- */
function drawDoor(c) {
  bx(c, -27, K.wallY1, 54, 46, H.trim);          // 门套
  bx(c, -22, K.wallY1 + 4, 44, 42, H.door);
  bx(c, -17, K.wallY1 + 9, 34, 14, H.doorDk, 0.55);
  bx(c, -17, K.wallY1 + 28, 34, 13, H.doorDk, 0.55);
  // 门把手
  c.beginPath(); c.arc(16, K.wallY1 + 26, 2.8, 0, Math.PI * 2);
  c.fillStyle = H.gold; c.fill();
  // 门口那级台阶
  bx(c, -32, K.wallY1 - 1, 64, 4, H.stoneLt, 0.85);
}

/* ============================================================
   一栋完整的房子
   o: { x, y, scale, rot, squash, alpha, ph, struggle }
   —— 只吃 ELE 那套姿态里的这几个字段，头 / 鼻 / 耳 / 腿一概不认。
   ============================================================ */
function drawHouse(c, o) {
  var sc = o.scale || 1;
  var sq = (o.squash === undefined ? 1 : o.squash);

  c.save();
  c.translate(o.x, o.y);
  c.rotate((o.rot || 0) - Math.PI);        // ★ 抵消 mgElephPose 的 PI：图本身已经是倒的
  c.scale(sc * HS, sc * sq * HS);
  if (o.alpha !== undefined) c.globalAlpha = o.alpha;

  // 挣扎：象是四足乱蹬，房子是「在屋脊上左右晃」—— 幅度小一半，别晃散架
  var st = (o.struggle === undefined ? 0 : o.struggle);
  if (st > 0.001) {
    c.rotate(Math.sin((o.ph || 0) * Math.PI * 2) * 0.040 * st);
  }

  drawWall(c);
  drawPlinth(c);
  drawDoor(c);
  drawWindow(c, -56, -14, 42, 30, true);     // 二层（贴着屋面的那半）
  drawWindow(c,  56, -14, 42, 30, true);
  drawWindow(c, -62, -68, 36, 26, false);    // 一层（贴着地基的那半）
  drawWindow(c,  62, -68, 36, 26, true);
  drawRoof(c);

  c.globalAlpha = 1;
  c.restore();
}

return { PAL: H, KEY: K, draw: drawHouse };
})();

/* 满象 / 房子：同一套姿态参数，画哪个由单位自己在出手那一刻掷定的 u.house 决定 */
function mgShapeDraw(c, u, pose) {
  if (u && u.house) HOUSE.draw(c, pose);
  else ELE.draw(c, pose);
}

/* 彩蛋骰子：这一次满象是不是房子（20%）。
   ★ 不用 rnd()。战斗随机流是给伤害浮动之类用的，而技能是在「帧间输入事件」里
     放出来的，两台设备消费到的随机数位置不一样 —— 同一只满象会一台显示房子、
     一台显示象。这里改用「本局种子 + 出手帧号 + 落点」做哈希：锁步下这三个数
     两端完全一致，录像回放也能原样复现，而且每放一次的结果互相独立。 */
function mgHouseRoll(tx) {
  var h = Math.imul((RNG_BASE | 0) ^ 0x9e3779b9, 2246822519) >>> 0;
  h = (h ^ Math.imul((frame | 0) + 0x85ebca6b, 3266489917)) >>> 0;
  h = (h ^ Math.imul((tx | 0) + 0x1b873593, 2654435761)) >>> 0;
  h = (h ^ (h >>> 15)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  return (h >>> 8) < 3355443;              // 3355443 / 2^24 ≈ 20.00%
}

// ---------- 满象 · 从画外坠落 ----------
// 姿态由帧数直接推出（坠落 p² 加速 → 着地压形回弹 → 挣扎 → 溃散淡出）
function mgElephPose(u) {
  const SCL = MG.elephScale;
  const HIT_Y = GROUND - 78 * SCL;                 // 仰面躺平时背甲刚好压在地面
  const HIT_ROT = Math.PI - 0.26;
  const T = MG.elephFall;
  const o = {
    x: u.x, y: HIT_Y, scale: SCL, rot: HIT_ROT, squash: 1, alpha: 1,
    headTilt: 0, ph: 0, struggle: 0, splay: 0,
    trunkWag: 0, trunkSwing: 0, earFlap: 0, tailSway: 0,
  };

  if (u.t < T) {
    // ① 坠落：匀加速位移 p²，开场 0.17s 悬滞，越接近地面越快
    const p = Math.min(1, u.t / T);
    const e = p * p * (p < 0.10 ? 0.50 + 5.0 * p : 1);
    const sc = u.t / 60;
    o.y = -300 + (HIT_Y + 300) * e;
    o.rot = (Math.PI - 0.46) + 0.20 * Math.min(1, e * 4.2);   // 早就把背转正
    o.squash = 1 + 0.24 * p;                                    // 越快拉得越长
    o.struggle = 0.52 + 0.30 * p;
    o.splay = 0.20 + 0.25 * p;
    o.ph = sc * (0.80 + p * p * 1.30);
    o.earFlap = Math.sin(sc * 3.4) * 0.22 + 0.18;
    o.trunkWag = sc * 4.0;
    o.trunkSwing = Math.sin(sc * 2.6) * 0.12;
    o.tailSway = Math.sin(sc * 3.0) * 0.12;
    o.headTilt = Math.sin(sc * 1.9) * 0.03;
    return o;
  }

  const q = (u.t - T) / 60;

  // ② 着地：压形、回弹、抽搐
  if (u.t < T + MG.elephHold) {
    o.y = HIT_Y + 2.5 * Math.exp(-q * 7);                       // 砸进地面一点点
    o.rot = HIT_ROT + 0.05 * Math.exp(-q * 5) * Math.cos(q * 16);
    o.squash = 1 - 0.20 * Math.exp(-q * 9.5) * Math.cos(q * 23);
    o.struggle = 0.75 * Math.exp(-q * 3.2) * Math.abs(Math.sin(q * 9));
    o.splay = 0.45 + 0.10 * Math.exp(-q * 3);
    o.ph = 2.4 + q * 1.0;
    o.earFlap = Math.max(0, 0.34 - q * 0.4);
    o.trunkSwing = 0.14 * Math.exp(-q * 2.2);
    o.trunkWag = q * 3;
    o.tailSway = 0.10 * Math.exp(-q * 2.5);
    o.headTilt = 0.06 * Math.exp(-q * 3) - 0.03;
    return o;
  }

  // ③ 溃散：淡出
  const f = Math.min(1, (u.t - T - MG.elephHold) / MG.elephFade);
  o.alpha = Math.max(0, 1 - f);
  o.splay = 0.50;
  o.ph = 4.0;
  o.earFlap = 0.06;
  o.headTilt = -0.04;
  return o;
}

/* ---------- 溃散成尘 ----------
   把整只象按当前姿态烤进离屏，再沿着从地面向外扩散的顺序一撮撮挖空。
   每个点啃掉一块不规则碎块，边界才是参差的，不会像整只一起做透明淡出。 */
function buildMgElephShatter(u) {
  const pose = mgElephPose(u);
  const off = u.mgOff || (u.mgOff = document.createElement('canvas'));
  const s = .5;
  off.width = Math.round(W * s);
  off.height = Math.round(H * s);
  const c = off.getContext('2d');
  c.setTransform(s, 0, 0, s, 0, 0);
  c.clearRect(0, 0, W, H);
  mgShapeDraw(c, u, pose);

  // 取不透明像素做取样点，抽稀到 ~1200 个
  const data = c.getImageData(0, 0, off.width, off.height).data;
  const stride = Math.max(1, Math.round(s * 4));
  const raw = [];
  for (let y = 0; y < off.height; y += stride) {
    for (let x = 0; x < off.width; x += stride) {
      if (data[(y * off.width + x) * 4 + 3] > 160) raw.push([x / s, y / s]);
    }
  }
  const target = 1200;
  const pts = [];
  if (raw.length <= target) { for (const p of raw) pts.push(p); }
  else {
    const rate = target / raw.length;
    for (const p of raw) if (rnd() < rate) pts.push(p);
  }
  // 离落点越近越先散
  for (const p of pts) {
    const dx = (p[0] - u.x) / 260, dy = (p[1] - GROUND) / 190;
    p.push(Math.sqrt(dx * dx + dy * dy) + rnd() * 0.45);
  }
  pts.sort((a, b) => a[2] - b[2]);
  u.mgCut = pts;
  u.mgCutIdx = 0;
}

function updateMgElephShatter(u) {
  const pts = u.mgCut;
  if (!pts || !u.mgOff) return;
  const p = (u.t - MG.elephFall - MG.elephHold) / MG.elephFade;
  const want = Math.floor(pts.length * Math.min(1, p * 1.22));
  const c = u.mgOff.getContext('2d');
  let guard = 0;
  while (u.mgCutIdx < want && u.mgCutIdx < pts.length && guard < 80) {
    const pt = pts[u.mgCutIdx++]; guard++;
    const px = pt[0], py = pt[1];
    const rad = 7 + rnd() * 4;

    // 在离屏上挖洞：象就从这里消失
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.beginPath();
    const NSEG = 7;
    for (let b = 0; b <= NSEG; b++) {
      const ang = b / NSEG * Math.PI * 2;
      const rr = rad * (0.62 + rnd() * 0.72);
      const qx = px + Math.cos(ang) * rr, qy = py + Math.sin(ang) * rr;
      if (b === 0) c.moveTo(qx, qy); else c.lineTo(qx, qy);
    }
    c.closePath();
    c.fill();
    c.restore();

    // 顺手甩出一撮黑尘
    if (rnd() < 0.15) {
      const dx = (px - u.x) / 150, dy = (py - GROUND) / 130;
      const dl = Math.sqrt(dx * dx + dy * dy) || 1;
      const sp = 2.4 + rnd() * 3.8;
      particles.push({
        x: px, y: py,
        vx: (dx / dl) * sp + (rnd() - 0.5) * 1.2,
        vy: (dy / dl) * sp - 1.4 - rnd() * 1.6,
        t: 0, life: 34 + rnd() * 16,
        color: ['#171522', '#1f1c2c', '#292436', '#332d44'][(rnd() * 4) | 0],
        size: 2.4 + rnd() * 3.2, g: -0.016,
      });
    }
  }
}

function drawMgEleph(u) {
  // 蓄力段：象还没下来，先在地面聚出一滩影子 + 金环，让对手知道这里要挨砸
  if (u.chg > 0) {
    const p = 1 - u.chg / MG.elephCharge;
    ctx.save();
    ctx.globalAlpha = 0.16 + 0.34 * p;
    ctx.fillStyle = '#05060c';
    ctx.beginPath();
    ctx.ellipse(u.x, GROUND - 3, 40 + 120 * p, 8 + 20 * p, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8e96a4';
    ctx.globalAlpha = Math.min(0.72, 0.20 + 0.50 * p);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(u.x, GROUND - 4, MG.elephR, MG.elephR * 0.16, 0, 0, Math.PI * 2);
    ctx.stroke();
    // 影柱往上拔：蓄力越满越高，最后塌回地面
    ctx.globalAlpha = 0.30 + 0.40 * p;
    ctx.strokeStyle = '#0a0d18';
    ctx.lineWidth = 3;
    for (let k = 0; k < 5; k++) {
      const ang = k / 5 * Math.PI * 2 + frame * 0.02;
      const rr = 30 + 96 * p;
      const x0 = u.x + Math.cos(ang) * rr, x1 = u.x + Math.cos(ang) * (rr * 0.55);
      ctx.beginPath();
      ctx.moveTo(x0, GROUND - 4);
      ctx.lineTo(x1, GROUND - 10 - 54 * p * Math.abs(Math.sin(ang + frame * 0.03)));
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  // 落点预警：影子随坠落收紧 + 漏瑚「极之番·陨」同款红圈
  if (u.t < MG.elephFall) {
    const p = Math.min(1, u.t / MG.elephFall);
    ctx.save();
    ctx.globalAlpha = 0.20 + 0.40 * p;
    ctx.fillStyle = '#0a0d18';
    ctx.beginPath();
    ctx.ellipse(u.x, GROUND - 3, 44 + 116 * p, 9 + 15 * p, 0, 0, Math.PI * 2);
    ctx.fill();
    // 外圈就是真实伤害半径，只描边不填底；越接近落地越亮、闪得越急
    ctx.strokeStyle = '#ff7a3a';
    ctx.globalAlpha = Math.min(0.78, 0.28 + 0.16 * Math.sin(frame * (0.40 + 0.45 * p)) + 0.26 * p);
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(u.x, GROUND - 4, MG.elephR, MG.elephR * 0.16, 0, 0, Math.PI * 2);
    ctx.stroke();
    // 内圈收在 0.35 处，给「中心更危险」的层次
    ctx.globalAlpha = Math.min(0.60, 0.15 + 0.08 * Math.sin(frame * 0.4 + 1) + 0.20 * p);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(u.x, GROUND - 4, MG.elephR * 0.35, MG.elephR * 0.056, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // 溃散段画的是那张被挖空的离屏图，整体透明度跟着散逸进度衰减
  if (u.mgOff) {
    const f = Math.min(1, (u.t - MG.elephFall - MG.elephHold) / MG.elephFade);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, (1 - f) * 2.4));
    ctx.drawImage(u.mgOff, 0, 0, W, H);
    ctx.restore();
    return;
  }
  mgShapeDraw(ctx, u, mgElephPose(u));   // 象；掷中彩蛋时换成倒过来的房子

  // 砸地冲击波：象太大，引擎的 fxRings 会被它整个盖住，所以补一圈画在象身上
  const hitT = u.t - MG.elephFall;
  if (u.hitDone && hitT >= 0 && hitT < 30) {
    const k = hitT / 30;
    ctx.save();
    ctx.strokeStyle = '#f2dfe6';
    ctx.globalAlpha = (1 - k) * 0.85;
    ctx.lineWidth = 1 + 6 * (1 - k);
    ctx.beginPath();
    ctx.ellipse(u.x, GROUND - 10, 30 + 230 * k, (30 + 230 * k) * 0.20, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#c8a24a';
    ctx.globalAlpha = (1 - k) * 0.55;
    ctx.lineWidth = 1 + 2.5 * (1 - k);
    ctx.beginPath();
    ctx.ellipse(u.x, GROUND - 10, 18 + 150 * k, (18 + 150 * k) * 0.18, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
