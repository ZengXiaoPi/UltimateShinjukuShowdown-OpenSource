// ---------- 五条悟「无量空处」：无限递归的虚空 ----------
// 分四段演出：①掌心凝球 → ②膨胀吞没 → ③虚空内部（无限套嵌的框 + 三层情报碎片）→ ④坍缩收尾
const VOID_GLYPHS = '無量空処情報無限宇宙虚空収束極限分割界';
const VOID_PH_OPEN = 0.11, VOID_PH_ENGULF = 0.19, VOID_PH_END = 0.88;
let VOID_SEED = null;
function voidSeeds() {
  if (VOID_SEED) return VOID_SEED;
  const hash = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
  const N = [110, 88, 30];                      // 远 / 中 / 近 三层数量
  const G = [[], [], []];
  for (let i = 0; i < 228; i++) {
    const L = i < N[0] ? 0 : i < N[0] + N[1] ? 1 : 2;
    G[L].push({
      ang: hash(i, 1) * 6.2832,                 // 固定方位角
      r0: hash(i, 2),                           // 起始半径相位
      br: 0.5 + hash(i, 3) * 0.5,               // 亮度
      g: Math.floor(hash(i, 4) * VOID_GLYPHS.length),
      kind: hash(i, 5) > 0.38 ? 1 : 0,          // 1=文字 0=刻度
      sp: 0.7 + hash(i, 6) * 0.7,               // 汇入速度
      w: 0.65 + hash(i, 7) * 0.85               // 尺度抖动
    });
  }
  VOID_SEED = G;
  return G;
}
// 底衬与暗角是整屏渐变，每帧重算太贵 → 预渲染进离屏画布，之后只贴图
const VOID_BGC = {};
function voidBake(name, cx, cy, paint) {
  const pw = cv.width, ph = cv.height;
  const key = cx + '|' + cy + '|' + pw + 'x' + ph;
  const slot = VOID_BGC[name];
  if (slot && slot.key === key) return slot.cv;
  const bg = document.createElement('canvas');
  bg.width = pw; bg.height = ph;
  const b = bg.getContext('2d');
  b.setTransform(pw / W, 0, 0, pw / W, 0, 0);
  paint(b);
  VOID_BGC[name] = { key: key, cv: bg };            // 尺寸或中心变了自动重烘
  bg.renderVersion=1;
  return bg;
}
function voidBlit(img) {
  const target=ctx.device ? ctx.device.target : null;
  const width=target ? (target.key==='world'?cv.width:target.w) : ctx.canvas.width;
  const height=target ? (target.key==='world'?cv.height:target.h) : ctx.canvas.height;
  ctx.save();
  ctx.setTransform(1,0,0,1,0,0);
  ctx.drawImage(img,0,0,width,height);
  ctx.restore();
}
// 虚空内部的绘制。fg=true 只画最靠近镜头的一层（画在 UI 之上做前景视差）
/* ================= 无量空处 · 环状核心 =================
   中心是一口同心环的门（照参考图）：薄荷绿柔光 → 亮白细线 → 深黑带 → 暗金细环
   → 深黑带 → 乳白烟环 → 纯黑。环不断向外发出「信息量」，乳白烟环绕着它翻卷。
   静态的部分（所有环带 + 外发光）烘成一张贴图，逐帧只画烟与信息线，不吃帧率。
   ======================================================= */
function hsh2(i, s) { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); }
const VOID_RING_R = 150;         // 环的基础半径
let VOID_RING_CACHE = null, VOID_PUFFS = null;

// 把环本体画进任意 2D 上下文（bake 时只烘这一层，背景透明）
function paintVoidRing(b, cx, cy, R) {
  // ① 最外层薄荷绿柔光
  let g = b.createRadialGradient(cx, cy, R * 0.98, cx, cy, R * 1.45);
  g.addColorStop(0, 'rgba(206,246,232,.55)');
  g.addColorStop(0.28, 'rgba(168,230,218,.32)');
  g.addColorStop(1, 'rgba(120,190,190,0)');
  b.fillStyle = g;
  b.beginPath(); b.arc(cx, cy, R * 1.45, 0, 6.2832); b.fill();

  // ② 整块暗盘
  b.fillStyle = 'rgba(3,5,9,.98)';
  b.beginPath(); b.arc(cx, cy, R * 1.02, 0, 6.2832); b.fill();

  // ③ 深黑外带
  b.save();
  b.strokeStyle = 'rgba(7,11,16,.98)';
  b.lineWidth = R * 0.16;
  b.beginPath(); b.arc(cx, cy, R * 0.92, 0, 6.2832); b.stroke();
  // ④ 外缘亮白细线 + 薄荷光
  b.globalCompositeOperation = 'lighter';
  b.strokeStyle = 'rgba(236,255,248,.90)';
  b.lineWidth = 2.2;
  b.beginPath(); b.arc(cx, cy, R * 1.005, 0, 6.2832); b.stroke();
  b.strokeStyle = 'rgba(176,236,220,.30)';
  b.lineWidth = 9;
  b.beginPath(); b.arc(cx, cy, R * 0.995, 0, 6.2832); b.stroke();
  b.restore();

  // ⑤ 暗金细环
  b.save();
  b.strokeStyle = 'rgba(2,4,7,.95)';
  b.lineWidth = R * 0.15;
  b.beginPath(); b.arc(cx, cy, R * 0.755, 0, 6.2832); b.stroke();
  b.globalCompositeOperation = 'lighter';
  b.strokeStyle = 'rgba(206,160,96,.55)';
  b.lineWidth = R * 0.035;
  b.beginPath(); b.arc(cx, cy, R * 0.795, 0, 6.2832); b.stroke();
  b.strokeStyle = 'rgba(255,226,176,.35)';
  b.lineWidth = R * 0.010;
  b.beginPath(); b.arc(cx, cy, R * 0.795, 0, 6.2832); b.stroke();
  b.restore();

  // ⑥ 内层深带
  b.save();
  b.strokeStyle = 'rgba(4,7,12,.96)';
  b.lineWidth = R * 0.17;
  b.beginPath(); b.arc(cx, cy, R * 0.615, 0, 6.2832); b.stroke();
  b.restore();

  // ⑦ 乳白烟环的平底（烟丝逐帧另画）
  b.save();
  b.strokeStyle = 'rgba(214,229,235,.55)';
  b.lineWidth = R * 0.20;
  b.beginPath(); b.arc(cx, cy, R * 0.495, 0, 6.2832); b.stroke();
  b.restore();

  // ⑧ 纯黑中心 + 一点柔边
  b.fillStyle = '#000';
  b.beginPath(); b.arc(cx, cy, R * 0.395, 0, 6.2832); b.fill();
  b.save();
  b.globalCompositeOperation = 'lighter';
  const cg = b.createRadialGradient(cx, cy, R * 0.34, cx, cy, R * 0.43);
  cg.addColorStop(0, 'rgba(120,140,150,0)');
  cg.addColorStop(0.75, 'rgba(180,200,210,.14)');
  cg.addColorStop(1, 'rgba(180,200,210,0)');
  b.fillStyle = cg;
  b.beginPath(); b.arc(cx, cy, R * 0.43, 0, 6.2832); b.fill();
  b.restore();
}


// 背景：底色 + 星云 + 环附近冷光 —— 静态内容，烘成一张贴图（每帧画 6 个大渐变太贵）
function paintVoidBg(b) {
  const cx = W / 2, cy = H / 2 - 20, R = VOID_RING_R;
  const base = b.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, '#04040b');
  base.addColorStop(0.52, '#08080f');
  base.addColorStop(1, '#030308');
  b.fillStyle = base;
  b.fillRect(0, 0, W, H);

  b.save();
  b.globalCompositeOperation = 'lighter';
  const NEB = [
    { x: 0.20, y: 0.26, r: 360, c: '118,78,206', a: 0.11 },
    { x: 0.82, y: 0.20, r: 320, c: '52,132,196', a: 0.09 },
    { x: 0.62, y: 0.86, r: 400, c: '156,62,138', a: 0.07 },
    { x: 0.12, y: 0.84, r: 320, c: '40,116,148', a: 0.07 },
    { x: 0.48, y: 0.52, r: 280, c: '66,164,174', a: 0.05 },
    { x: 0.74, y: 0.62, r: 260, c: '92,60,168', a: 0.06 }
  ];
  for (const n of NEB) {
    const nx = n.x * W, ny = n.y * H;
    const ng = b.createRadialGradient(nx, ny, 0, nx, ny, n.r);
    ng.addColorStop(0, 'rgba(' + n.c + ',' + n.a.toFixed(3) + ')');
    ng.addColorStop(0.45, 'rgba(' + n.c + ',' + (n.a * 0.42).toFixed(3) + ')');
    ng.addColorStop(1, 'rgba(' + n.c + ',0)');
    b.fillStyle = ng;
    b.beginPath(); b.arc(nx, ny, n.r, 0, 6.2832); b.fill();
  }
  b.restore();

  const bg = b.createRadialGradient(cx, cy, R * 1.0, cx, cy, R * 3.6);
  bg.addColorStop(0, 'rgba(30,56,72,.38)');
  bg.addColorStop(0.45, 'rgba(14,28,40,.18)');
  bg.addColorStop(1, 'rgba(0,0,0,0)');
  b.fillStyle = bg;
  b.fillRect(0, 0, W, H);

  // 环本体一起烘进背景：每帧只剩「一张不透明贴图」这一次全屏混合
  paintVoidRing(b, cx, cy, R);
}

let VOID_BG_CACHE = null;
function voidBgTex() {
  const pw = cv.width, ph = cv.height, key = pw + 'x' + ph;
  if (VOID_BG_CACHE && VOID_BG_CACHE.key === key) return VOID_BG_CACHE.cv;
  const c2 = document.createElement('canvas');
  c2.width = pw; c2.height = ph;
  const b = c2.getContext('2d');
  b.setTransform(pw / W, 0, 0, pw / W, 0, 0);
  paintVoidBg(b);
  VOID_BG_CACHE = { key: key, cv: c2 };
  return c2;
}

const VOID_BOX = 440;            // 环贴图的包围盒边长（逻辑单位）
function voidRingTex() {
  const s = cv.width / W, pw = Math.round(VOID_BOX * s), key = '' + pw;
  if (VOID_RING_CACHE && VOID_RING_CACHE.key === key) return VOID_RING_CACHE.cv;
  const c2 = document.createElement('canvas');
  c2.width = pw; c2.height = pw;
  const b = c2.getContext('2d');
  b.setTransform(s, 0, 0, s, 0, 0);
  paintVoidRing(b, VOID_BOX / 2, VOID_BOX / 2, VOID_RING_R);
  VOID_RING_CACHE = { key: key, cv: c2 };
  return c2;
}

// 乳白烟环也烘成一张贴图：逐帧只做两层对转，不再画几十条弧
const VOID_SMOKE_BOX = 300;      // 烟圈贴图只需要覆盖环内侧那一圈，比整环小得多
function paintVoidSmoke(b) {
  const BOX = VOID_SMOKE_BOX, cx = BOX / 2, cy = BOX / 2, R = VOID_RING_R;
  const mR = R * 0.495, mW = R * 0.20;
  // 暗色扰动（普通混合，用来压出翻滚的明暗）
  for (let i = 0; i < 12; i++) {
    const a0 = i * 0.523;
    const len = 0.35 + hsh2(i, 5) * 0.85;
    const rr = mR + (hsh2(i, 9) - 0.5) * mW * 0.95;
    b.strokeStyle = 'rgba(16,20,26,' + (0.26 + hsh2(i, 13) * 0.34).toFixed(3) + ')';
    b.lineWidth = 5 + hsh2(i, 17) * 12;
    b.beginPath(); b.arc(cx, cy, rr, a0, a0 + len); b.stroke();
  }
  // 亮白烟丝
  b.save();
  b.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 20; i++) {
    const a0 = i * 0.53;
    const len = 0.30 + hsh2(i, 7) * 0.95;
    const rr = mR + (hsh2(i, 11) - 0.5) * mW * 1.25;
    b.strokeStyle = 'rgba(250,254,255,' + (0.42 + hsh2(i, 17) * 0.45).toFixed(3) + ')';
    b.lineWidth = 2.6 + hsh2(i, 19) * 7.5;
    b.beginPath(); b.arc(cx, cy, rr, a0, a0 + len); b.stroke();
  }
  // 内圈白团
  const puffs = voidPuffTex();
  for (let i = 0; i < 12; i++) {
    const a = i * 0.71;
    const rr = mR + (hsh2(i, 23) - 0.5) * mW * 1.7;
    const bx = cx + Math.cos(a) * rr, by = cy + Math.sin(a) * rr;
    const pw2 = 66 + hsh2(i, 37) * 48, ph2 = pw2 * (0.42 + hsh2(i, 43) * 0.22);
    b.save();
    b.translate(bx, by);
    b.rotate(a + Math.PI / 2);
    b.globalAlpha = 0.38 + hsh2(i, 31) * 0.42;
    b.drawImage(puffs[i % puffs.length], -pw2 / 2, -ph2 / 2, pw2, ph2);
    b.restore();
  }
  b.restore();
}

let VOID_SMOKE_CACHE = null;
function voidSmokeTex() {
  const s = cv.width / W, pw = Math.round(VOID_SMOKE_BOX * s), key = 'sm' + pw;
  if (VOID_SMOKE_CACHE && VOID_SMOKE_CACHE.key === key) return VOID_SMOKE_CACHE.cv;
  const c2 = document.createElement('canvas');
  c2.width = pw; c2.height = pw;
  const b = c2.getContext('2d');
  b.setTransform(s, 0, 0, s, 0, 0);
  paintVoidSmoke(b);
  VOID_SMOKE_CACHE = { key: key, cv: c2 };
  return c2;
}

// 预糊好的烟雾团（只糊一次，之后靠 drawImage 反复用）
// ★ 柔边用「椭圆径向渐变」而不是 canvas filter blur(7px)。旧写法每次首帧要 16.3ms
//   （filter 管线一启就要把整张重新栅格化），而这笔钱正好花在领域展开的第一帧上，
//   就是玩家感受到的那一下卡顿。渐变版实测 0.4ms，形态几乎一样（都是 .62 峰值、
//   中心平顶向外淡出），顺带解决 iOS 16.4 之前 Safari 不认 ctx.filter 变成硬边椭圆的问题。
function voidPuffTex() {
  if (VOID_PUFFS) return VOID_PUFFS;
  const arr = [];
  for (let k = 0; k < 4; k++) {
    const c2 = document.createElement('canvas');
    c2.width = 160; c2.height = 84;
    const b = c2.getContext('2d');
    const rx = 50 + k * 7, ry = 22 + k * 4;
    b.save();
    b.translate(80, 42);
    b.scale(1, ry / rx);                    // 圆渐变压成椭圆
    const g = b.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, 'rgba(244,250,253,.62)');
    g.addColorStop(0.62, 'rgba(244,250,253,.58)');   // 芯部保持平顶，接近 blur 后的形态
    g.addColorStop(1, 'rgba(244,250,253,0)');
    b.fillStyle = g;
    b.beginPath(); b.arc(0, 0, rx, 0, 6.2832); b.fill();
    b.restore();
    arr.push(c2);
  }
  VOID_PUFFS = arr;
  return arr;
}

// 无量空处的贴图全是懒烘焙：第一次放领域时才现做，合计约 8ms（puff 3.3 + smoke 4.1 +
// 背景 0.5），这笔钱正好压在最关键的第一帧上 —— 就是「放领域卡一下」的另一半来源。
// 开战后分三段空闲时间提前烘好，玩家还在看开场公告，感觉不到。
// 尺寸变了 voidBgTex() 会按 key 自己重烘，所以这里不用管缓存命中。
// 记的是画布尺寸而不是布尔值：转屏 / 改画质会重建画布，贴图得按新尺寸重烘。
// 用 var 而不是 let：fitCanvas() 在文件很靠前的地方就会被调用，那时这些 let 还在 TDZ 里
// —— 一访问就是 ReferenceError。同理所有烘焙都塞进 setTimeout，绝不在调用栈里同步摸 let。
var VOID_WARMED = '';
function warmVoidTextures() {
  if (state !== 'play' || !gojo || gojo.key!=='gojo') return;
  const key = cv.width + 'x' + cv.height;
  if (VOID_WARMED === key) return;
  VOID_WARMED = key;
  setTimeout(function () { try { voidSeeds(); voidPuffTex(); } catch (e) {} }, 300);
  setTimeout(function () { try { voidSmokeTex(); } catch (e) {} }, 760);
  setTimeout(function () { try { voidBgTex(); } catch (e) {} }, 1180);
}

// 向外发出的信息：一层糊的做体积、一层清线做细节
const VOID_INFO_N = 150;                 // 信息线数量（比预览版更密）
function voidEmitInfo(cx, cy, R, t, k) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  // 合批：把上百条线按「亮度档 × 颜色」收进少数几条 path 再一次 stroke
  // （逐条 stroke 是这里最大的开销）
  for (let pass = 0; pass < 2; pass++) {
    const baseA = (pass === 0 ? 0.16 : 0.62) * k;
    for (let band = 0; band < 3; band++) {
      for (let cg = 0; cg < 2; cg++) {
        let any = false;
        ctx.beginPath();
        for (let i = 0; i < VOID_INFO_N; i++) {
          if (((i % 7) === 0) !== (cg === 1)) continue;
          const seed = hsh2(i, 19);
          const life = ((t * (0.011 + seed * 0.008) + seed) % 1);
          const a = Math.sin(life * Math.PI);
          const bd = a < 1 / 3 ? 0 : (a < 2 / 3 ? 1 : 2);
          if (bd !== band) continue;
          const ang = seed * 6.2832 + life * 0.55;
          const r0 = R * (1.0 + life * 2.3);
          const len = (16 + hsh2(i, 29) * 52) * (1 - life * 0.28);
          const ca = Math.cos(ang), sa = Math.sin(ang);
          ctx.moveTo(cx + ca * r0, cy + sa * r0);
          ctx.lineTo(cx + ca * (r0 + len), cy + sa * (r0 + len));
          any = true;
        }
        if (!any) continue;
        ctx.strokeStyle = (cg === 1 ? 'rgba(246,224,178,' : 'rgba(202,234,255,')
          + (baseA * (0.34 + band * 0.33)).toFixed(3) + ')';
        ctx.lineWidth = pass === 0 ? 4 : (1.0 + band * 0.55);
        ctx.stroke();
      }
    }
  }
  // 两圈向外推的冲击波
  for (let i = 0; i < 2; i++) {
    const ph = ((t * 0.013 + i * 0.5) % 1);
    const rr = R * (1.0 + ph * 2.3);
    ctx.strokeStyle = 'rgba(206,240,228,' + ((1 - ph) * (1 - ph) * 0.30 * k).toFixed(3) + ')';
    ctx.lineWidth = 2 + (1 - ph) * 3;
    ctx.beginPath(); ctx.arc(cx, cy, rr, 0, 6.2832); ctx.stroke();
  }
  ctx.restore();
}

// 无量空处是否已经把整屏完全（不透明地）盖住 —— 是的话底下的世界层可以整层跳过
function voidFullyCovers(d) {
  if (!d) return false;
  if (d.type === 'void') return VOID_REWORK.covers(d);
  const dur = d.dur || 380;
  const pIn = clamp(d.t / YUTA_DOM_IN, 0, 1);
  const pOut = clamp((dur - d.t) / YUTA_DOM_OUT, 0, 1);
  if (Math.min(pIn, pOut) < 0.999) return false;      // 还在展开/收束：圆形外要露出旧世界
  const pRaw = Math.min(1, d.t / dur);
  const p = VOID_PH_ENGULF + pRaw * (1 - VOID_PH_ENGULF);
  const tip = Math.min(1, (p - VOID_PH_ENGULF) / (VOID_PH_END - VOID_PH_ENGULF));
  const out = p > VOID_PH_END ? (p - VOID_PH_END) / (1 - VOID_PH_END) : 0;
  const fade = out > 0 ? Math.max(0, 1 - out * 1.15) : Math.min(1, tip * 5);
  return fade >= 0.999;                                // 领域内层也必须是不透明的
}

function voidInterior(cx, cy, tip, out, fade, fg) {
  if (fg) return;                                  // 新版没有单独的前景层
  const R = VOID_RING_R;
  ctx.save();
  ctx.globalAlpha = fade;
  // ★ 这一层被 render() 当成「已经把整屏不透明地盖住了」，所以背景层被跳过 ——
  //   万一烘焙贴图是空的（低端机上整屏 canvas 烘焙失败时，drawImage 会安静地什么都不画），
  //   这一帧就变成「谁都没擦屏」，画面从这里开始无限叠加。先铺一层底色兜住。
  ctx.fillStyle = '#04040b';
  ctx.fillRect(0, 0, W, H);

  // 背景（深靛底色 + 星云 + 环附近冷光）整张烘好，每帧只 blit 一次
  ctx.drawImage(voidBgTex(), 0, 0, cv.width, cv.height, 0, 0, W, H);

  // 星尘：每颗都有自己的闪烁相位
  for (let i = 0; i < 150; i++) {
    const x = hsh2(i, 41) * W, y = hsh2(i, 53) * H;
    if (Math.hypot(x - cx, y - cy) < R * 1.04) continue;
    const bright = hsh2(i, 67);
    const tw = 0.55 + 0.45 * Math.sin(frame * (0.035 + hsh2(i, 71) * 0.075) + hsh2(i, 73) * 6.2832);
    ctx.globalAlpha = fade * (0.16 + hsh2(i, 61) * 0.40) * (0.55 + tw * 0.75);
    ctx.fillStyle = i % 9 === 0 ? '#ffe6b8' : (bright > 0.9 ? '#ffffff' : '#cfe4ff');
    const sz = bright > 0.94 ? 2.6 : (bright > 0.8 ? 2 : 1.5);
    ctx.fillRect(x, y, sz, sz);
  }
  ctx.globalAlpha = fade;

  // 信息洪流（画在环的下面，从环边缘涌出去）
  voidEmitInfo(cx, cy, R, tip * 6.0 + frame * 1.0, 1);

  // 环本体已经烘进背景贴图里，这里不再单独 blit

  // 乳白烟环：烘焙好的烟圈，正反两层缓慢对转
  const smk = voidSmokeTex();
  const sh = VOID_SMOKE_BOX / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(frame * 0.0042);
  ctx.globalAlpha = fade * 0.95;
  ctx.drawImage(smk, -sh, -sh, VOID_SMOKE_BOX, VOID_SMOKE_BOX);
  ctx.restore();

  // 环外飘的稀薄白雾（只留 8 团）
  ctx.save();
  const puffs = voidPuffTex();
  for (let i = 12; i < 20; i++) {
    const dir = i % 2 ? -1 : 1;
    const a = frame * 0.0065 * dir + i * 0.71;
    const rr = R * (1.02 + hsh2(i, 23) * 0.34);
    const bx = cx + Math.cos(a) * rr, by = cy + Math.sin(a) * rr;
    const pw2 = 86 + hsh2(i, 37) * 70;
    const ph2 = pw2 * (0.42 + hsh2(i, 43) * 0.22);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(a + Math.PI / 2);
    ctx.globalAlpha = fade * (0.07 + hsh2(i, 31) * 0.10);
    ctx.drawImage(puffs[i % puffs.length], -pw2 / 2, -ph2 / 2, pw2, ph2);
    ctx.restore();
  }
  ctx.restore();

  ctx.restore();
}
function voidDomainInner(d) {
  const dur = d.dur || 380;
  // 前两段（掌心凝球 / 黑球膨胀）已去掉，虚空内部直接从 0 开始铺
  const pRaw = Math.min(1, d.t / dur);
  const p = VOID_PH_ENGULF + pRaw * (1 - VOID_PH_ENGULF);
  const cx = W / 2, cy = H / 2 - 20;

  // ③④ 虚空内部 / 坍缩收尾
  const tip = Math.min(1, (p - VOID_PH_ENGULF) / (VOID_PH_END - VOID_PH_ENGULF));
  const out = p > VOID_PH_END ? (p - VOID_PH_END) / (1 - VOID_PH_END) : 0;
  const fade = out > 0 ? Math.max(0, 1 - out * 1.15) : Math.min(1, tip * 5);
  if (fade <= 0.01) return;
  voidInterior(cx, cy, tip, out, fade, false);
}
// 无量空处：从一个点展开，收束时缩回施术者身上
// 它自带「掌心凝球 → 黑球膨胀 → 虚空内部」三段，所以遮罩从「虚空内部」那一刻才开始计时，
// 前面球体的膨胀本身就是它自己的展开。
const VOID_REWORK = (() => {
let c=ctx;
let closingLayer=null;
let brawlLayer=null, brawlLayerContext=null, brawlDomain=null, brawlPaintFrame=-1;
const opening=1.35;
const colors = ['#d9edff','#9ab9ff','#a580e5','#7092eb','#eff7ff'];

let seed=117;
const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const stars = Array.from({length:560}, () => ({
  a:rand()*Math.PI*2, p:rand(), z:rand(), v:.032+rand()*.078, size:.4+rand()*2,
  color:colors[Math.floor(rand()*colors.length)]
}));

const unit = value => Math.min(1, Math.max(0, value));
const ease = value => { const p=unit(value); return p*p*(3-2*p); };
function glow(x,y,r,stops){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  for(const [pos,color] of stops) g.addColorStop(pos,color);
  c.fillStyle=g; c.fillRect(x-r,y-r,r*2,r*2);
}
function disk(x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
}

const streamColors=['#fff1fa','#efa4df','#d14f99','#963a87','#7a62d1','#f6a48e'];
function flash(alpha){
  c.fillStyle='rgba(255,255,255,'+unit(alpha)+')';
  c.fillRect(0,0,W,H);
}
const voidCore = { x:W/2, y:218, radius:137 };
function radialOpening(at){
  const age=Math.max(0,at-.12);
  const intensity=ease(age/.27);
  if(!intensity) return;
  const {x,y}=voidCore;
  const radius=7+49*ease(age/1.08);
  const reach=790*Math.min(1,Math.pow(age/.68,1.45));
  c.save();
  c.fillStyle='rgba(9,5,16,'+(.82*intensity)+')';c.fillRect(0,0,W,H);
  c.globalCompositeOperation='screen';
  for(let i=0;i<stars.length;i++){
    const star=stars[i];
    const travel=(star.p+at*(1.1+star.v*8))%1;
    const head=radius+Math.pow(travel,.74)*reach;
    const tail=Math.max(radius,head-(95+star.z*420)*intensity);
    const dx=Math.cos(star.a),dy=Math.sin(star.a);
    c.globalAlpha=intensity*(1-travel)*(.10+star.z*.54);
    c.strokeStyle=streamColors[i%streamColors.length];
    c.lineWidth=.63+star.z*1.1;
    c.beginPath();c.moveTo(x+dx*tail,y+dy*tail);
    c.lineTo(x+dx*head,y+dy*head);c.stroke();
  }
  for(let i=0;i<23;i++){
    const star=stars[i*13];
    const angle=i===0?.018:i*2.399+.11;
    const length=radius+reach*(.58+star.p*.42);
    const dx=Math.cos(angle),dy=Math.sin(angle);
    const light=c.createLinearGradient(x+dx*radius,y+dy*radius,x+dx*length,y+dy*length);
    light.addColorStop(0,'#fae4ff');
    light.addColorStop(.28,streamColors[(i+1)%streamColors.length]);
    light.addColorStop(1,'rgba(162,62,137,0)');
    c.globalAlpha=intensity*(.52+.42*Math.sin(at*16+i)**2);
    c.strokeStyle=light;c.lineWidth=i%4===0?4.4:2.25;
    c.beginPath();c.moveTo(x+dx*radius,y+dy*radius);
    c.lineTo(x+dx*length,y+dy*length);c.stroke();
  }
  for(let i=0;i<13;i++){
    const r=radius+i%3*8, angle=i*2.39+at*.67;
    c.globalAlpha=intensity*(.19+i%4*.12);
    c.strokeStyle=streamColors[i%streamColors.length];c.lineWidth=i%4===0?2:1;
    c.beginPath();c.arc(x,y,r,angle,angle+.12+(i%5)*.095);c.stroke();
  }
  c.restore();
}
let riftBase;
function whiteRift(at, amount){
  c.fillStyle='#010206';c.fillRect(0,0,W,H);
  const {x,y}=voidCore;
  const r=186, core=r*.48;
  if(!riftBase){
    riftBase=document.createElement('canvas');
    riftBase.width=W; riftBase.height=H;
    const target=c;
    c=riftBase.getContext('2d');
    try {
  const halo=r*2.7;
  glow(x,y,halo,[[0,'rgba(5,7,13,0)'],[.29,'rgba(23,55,95,0.094118)'],[.43,'rgba(34,89,156,0.196078)'],
    [.55,'rgba(33,75,133,0.172549)'],[.74,'rgba(15,55,101,0.133333)'],[1,'rgba(8,13,26,0)']]);
    } finally { c=target; }
  }
  riftBase.renderVersion=1;
  c.drawImage(riftBase,0,0);
  c.save();c.translate(x,y);
  c.globalCompositeOperation='screen';
  for(const [angle,distance,size,color] of [
    [3.03,183,130,'rgba(51,124,220,0.376471)'],[-2.64,134,82,'rgba(70,116,203,0.247059)'],
    [-.31,204,117,'rgba(72,166,243,0.478431)'],[.53,149,67,'rgba(53,86,161,0.278431)'],[2.08,130,71,'rgba(60,86,147,0.211765)']
  ]){
    const drift=angle+Math.sin(at*.66+angle)*.055;
    glow(Math.cos(drift)*distance,Math.sin(drift)*distance,size,[[0,color],[1,'rgba(30,54,84,0)']]);
  }
  // Layer tapered streams around the throat, with a dark gap on the lower right.
  if (c.device) c.submit([-255,-255,510,510],'rgba(255,255,255,.54)',[7,0,0,0],null,undefined,[0,0,at,0]);
  else for(let i=0;i<110;i++){
    const star=stars[i], angle=star.a+at*(.09+star.v);
    const radius=core-8+star.p*r*.70;
    const length=.32+star.z*.97;
    const light=c.createLinearGradient(
      Math.cos(angle)*radius,Math.sin(angle)*radius,
      Math.cos(angle+length)*(radius+r*.48),Math.sin(angle+length)*(radius+r*.48));
    light.addColorStop(0,'rgba(197,227,255,0)');
    light.addColorStop(.30,i%6===0?'rgba(215,238,255,0.631373)':'rgba(84,139,219,0.541176)');
    light.addColorStop(.77,'rgba(122,171,213,0.262745)');
    light.addColorStop(1,'rgba(58,100,141,0)');
    c.globalAlpha=(.10+star.z*.30)*(.66+.34*Math.cos(angle-2.8)**2);
    c.strokeStyle=light;c.lineWidth=2.4+star.size*6.4;
    c.beginPath();
    for(let k=0;k<=12;k++){
      const t=k/12, a=angle+t*length, rr=radius+(t*t)*r*.49;
      const px=Math.cos(a)*rr,py=Math.sin(a)*rr;
      if(k===0)c.moveTo(px,py);else c.lineTo(px,py);
    }
    c.stroke();
  }
  c.restore();
  glow(x,y,core+29,[[0,'#000102'],[.74,'#000102'],[.82,'rgba(0,1,5,0.67451)'],[1,'rgba(1,2,9,0)']]);
  disk(x,y,core,'#000102');
  c.save();c.translate(x,y);c.rotate(-.15+Math.max(0,at-opening)*.17);
  const arc=(rr,start,span,width,color)=>{
    c.lineWidth=width;c.strokeStyle=color;c.beginPath();
    c.arc(0,0,rr,start,start+span);c.stroke();
  };
  glow(0,0,r+85,[[0,'rgba(7,21,42,0)'],[.58,'rgba(15,49,86,0)'],[.635,'rgba(42,101,152,0.305882)'],
    [.68,'rgba(194,232,249,0.458824)'],[.69,'rgba(216,243,252,0.572549)'],[.715,'rgba(113,170,198,0.352941)'],[.79,'rgba(44,88,136,0.207843)'],[1,'rgba(7,21,42,0)']]);
  arc(r+8,2.2,2.45,2.4,'rgba(114,156,192,0.333333)');
  arc(r+14,4.4,1.85,2.3,'rgba(118,167,168,0.337255)');
  arc(r-3,2.66,.78,22,'rgba(177,228,255,0.392157)');
  arc(r-3,2.75,.60,11,'rgba(236,251,255,0.878431)');
  arc(r+1,.75,1.35,24,'rgba(249,221,159,0.34902)');
  arc(r+1,.91,1.09,12,'rgba(255,241,203,0.894118)');
  arc(r+2,4.16,1.16,23,'rgba(246,218,164,0.423529)');
  arc(r+2,4.29,.89,10,'rgba(255,240,200,0.921569)');
  for(let i=0;i<140;i++){
    const angle=i*Math.PI*2/140;
    const gold=.5+.5*Math.cos(2*(angle-.98));
    const shine=.27+.73*Math.cos(angle-2.98)**2;
    const red=Math.round(208+47*gold);
    const green=Math.round(240+7*gold);
    const blue=Math.round(255-57*gold);
    arc(r,angle,.058,5+5.5*shine,'rgba('+red+','+green+','+blue+','+(.35+.4*shine)+')');
  }
  c.restore();
  drawVoidPigment(x,y,at,amount,.58,1,1300,1,true);
}
function drawVoidPigment(x,y,at,amount,angle,width,length,opacity,withParticles=false){
  if(amount<=0) return;
  c.save();c.translate(x,y);c.rotate(angle);c.scale(1,width);
  const start=-length/2;
  const front=start+length*ease(amount);
  c.globalAlpha=.94*opacity*Math.min(1,amount*2.7);
  if(c.device) c.submit([start,-92,front-start,184],null,[12,0,0,0],null,undefined,[at,0,0,0]);
  else {
  const edge=(px,side)=>side*(41+14*Math.sin(px*.029+at*1.1+side)
    +9*Math.sin(px*.086-at*1.4)+5*Math.sin(px*.31+side))+17*Math.sin(px*.013+at*.9);
  c.beginPath();
  for(let i=0;i<=160;i++){
    const px=start+(front-start)*i/160;
    if(i===0)c.moveTo(px,edge(px,-1));else c.lineTo(px,edge(px,-1));
  }
  for(let i=160;i>=0;i--){
    const px=start+(front-start)*i/160;
    c.lineTo(px,edge(px,1));
  }
  c.closePath();
  c.globalAlpha=.94*opacity*Math.min(1,amount*2.7);
  const pigment=c.createLinearGradient(0,-67,0,67);
  pigment.addColorStop(0,'#dfe8f2');pigment.addColorStop(.4,'#f9faf3');
  pigment.addColorStop(.68,'#fffdf3');pigment.addColorStop(1,'#dae5f3');
  c.fillStyle=pigment;c.fill();
  }
  if(!withParticles){c.restore();return;}
  for(let i=0;i<220;i++){
    const star=stars[i];
    const drift=(star.p+at*(.008+star.v*.25))%1;
    const px=(drift-.50)*1230;
    const spread=17+Math.abs(px)*.092;
    const py=(star.z-.5)*spread*2+Math.sin(i*4.3+at*1.8)*13;
    if(px>front+45) continue;
    const radius=(.6+star.size*star.size*2.9)*(1+.33*Math.sin(at*2.7+i));
    c.globalAlpha=amount*(.22+.72*star.z);
    if(i%9===0){
      c.strokeStyle='#e7f2ff';c.lineWidth=1;
      c.beginPath();c.moveTo(px,py);c.lineTo(px-7-star.size*8,py+radius*.32);c.stroke();
    } else disk(px,py,radius,i%4===0?'#aabdd7':'#eef1eb');
  }
  c.restore();
}

function phase(d){
  const intro=YUTA_DOM_IN;
  const outro=d.out || YUTA_DOM_OUT;
  const elapsed=d.t-intro;
  const remaining=d.dur-d.t;
  return { at:d.t<intro ? d.t/intro*opening : opening+elapsed/60, remaining, outro };
}
function covers(d){
  const {at,remaining,outro}=phase(d);
  return at>=opening && remaining>=outro;
}
function paintScene(d){
  const {at,remaining,outro}=phase(d);
  if(remaining<=0) return;
  if(catEffectsOn(gojoFxSide(d))){
    const t=remaining<outro?480-100*remaining/outro:Math.min(380,d.t);
    GojoCatVFX.paint(c,'domain',{t});return;
  }
  if(at<opening){radialOpening(at);return;}
  const amount=ease((at-opening-.48)/.94);
  if(remaining>=outro){whiteRift(at,amount);return;}
  if (c.device) {
    const parent=c;
    const t=c.layer('void.close',W,H,b=>{
      c=b;
      try { whiteRift(at,amount*ease(remaining/outro)); } finally { c=parent; }
    });
    c.save(); c.globalAlpha*=ease(remaining/outro); c.drawImage(t,0,0,W,H); c.restore();
    return;
  }
  if(!closingLayer){
    closingLayer=document.createElement('canvas');
    closingLayer.width=W;closingLayer.height=H;
  }
  const opacity=ease(remaining/outro);
  const target=c;
  const layerContext=closingLayer.getContext('2d');
  if(!layerContext) return;
  c=layerContext;
  try { whiteRift(at,amount*opacity); } finally { c=target; }
  c.save();c.globalAlpha*=opacity;c.drawImage(closingLayer,0,0,W,H);c.restore();
}
function paint(d){
  c=ctx;
  if (c.device) {
    const main=c,width=domainWidth(),height=Math.round(width*H/W);
    const layer=c.layer('void',width,height,b=>{
      c=b;
      b.scale(width/W,height/H);
      try { paintScene(d); } finally { c=main; }
    });
    main.drawImage(layer,0,0,W,H);
    if (!FX_LOW) GameRender.EffectRenderer.bloom(main,layer,[.5,.33,.25][effectLevel()],.13);
    return;
  }
  const step=IS_TOUCH_DEVICE||Q_AUTO.level>=1?4:2;
  const paintFrame=d.t<YUTA_DOM_IN ? Math.floor(d.t/step)*step :
    YUTA_DOM_IN+Math.floor((d.t-YUTA_DOM_IN)/step)*step;
  if(!brawlLayer){
    brawlLayer=document.createElement('canvas');
    brawlLayerContext=brawlLayer.getContext('2d');
  }
  if(!brawlLayerContext){paintScene(d);return;}
  const scale=Math.min(domainWidth()/W,IS_TOUCH_DEVICE?.65:1);
  const width=Math.round(W*scale),height=Math.round(H*scale);
  const resized=brawlLayer.width!==width || brawlLayer.height!==height;
  if(resized){brawlLayer.width=width;brawlLayer.height=height;}
  if(resized || brawlDomain!==d || brawlPaintFrame!==paintFrame){
    const target=c;
    const layer=brawlLayerContext;
    layer.setTransform(width/W,0,0,height/H,0,0);
    layer.clearRect(0,0,W,H);
    c=layer;
    try { paintScene({...d,t:paintFrame}); } finally { c=target; }
    brawlDomain=d;brawlPaintFrame=paintFrame;
  }
  c.drawImage(brawlLayer,0,0,W,H);
}
function camera(d){
  const {at}=phase(d);
  let zoom=1,dx=0,dy=0;
  if(at<opening){
    const pulse=ease((at-.30)/.25)*(1-ease((at-.71)/.39));
    zoom+=.075*pulse;dx=Math.sin(at*73)*3*pulse;dy=Math.cos(at*67)*2*pulse;
  }else if(at<opening+.72){
    const elapsed=at-opening, pulse=1-ease(elapsed/.72);
    zoom+=.105*pulse;dy=Math.sin(elapsed*38)*pulse*2.2;
  }
  if(zoom===1) return;
  ctx.translate(voidCore.x+dx,voidCore.y+dy);
  ctx.scale(zoom,zoom);
  ctx.translate(-voidCore.x,-voidCore.y);
}
function flashFrame(d){
  c=ctx;
  const {at,remaining,outro}=phase(d);
  if(at>1.11 && at<1.55) flash(at<opening ? ease((at-1.11)/.13) : 1-ease((at-opening-.045)/.155));
  if(remaining<outro){
    const elapsed=(1-unit(remaining/outro))*.9;
    flash(Math.max(0,1-Math.abs(elapsed-.12)/.14)*.42);
  }
}
return {paint,covers,camera,flashFrame};
})();
function drawVoidDomain(d) {
  if (d.type === 'void') { VOID_REWORK.paint(d); return; }
  const dur = d.dur || 380;
  // 无量空处从屏幕正中那口环开始铺开（不再从五条脚下）
  domainReveal(d, W / 2, H / 2 - 20, function () { voidDomainInner(d); }, true);
}

// 最近的一层情报碎片画在 UI 之上，做出前景视差
function drawVoidForeground() {
  for (const d of domains) {
    if (d.type !== 'clash' || !d.voidFx) continue;
    const dur = d.dur || 380;
    const p = Math.min(1, d.t / dur);
    const p2 = VOID_PH_ENGULF + p * (1 - VOID_PH_ENGULF);
    const tip = Math.min(1, (p2 - VOID_PH_ENGULF) / (VOID_PH_END - VOID_PH_ENGULF));
    const out = p2 > VOID_PH_END ? (p2 - VOID_PH_END) / (1 - VOID_PH_END) : 0;
    const fade = out > 0 ? Math.max(0, 1 - out * 1.15) : Math.min(1, tip * 5);
    if (fade <= 0.01) continue;
    voidInterior(W / 2, H / 2 - 20, tip, out, fade, true);
  }
}

// ---------- 宿傩「伏魔御厨子」：中央升起的巨口神龛 + 水面 ----------
// 造型：单层飞檐、屋顶四个月牙形弯角（每侧两个，两端收尖、中段最厚）、龛心是一张巨口。
// 角的图层在所有屋顶构件之下（先画角 → 再画宝珠/飞檐/横枋/斗拱），所以角是从屋顶后面长出来的。
