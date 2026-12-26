/* ============================================================================
 *  怀玉篇 · 单文件运行时（地图 + 剧情 + 样式）
 * ----------------------------------------------------------------------------
 *  原先三个文件：
 *    huaiyu-maps.js   地图库（京都结界 / 薨星宫 / 盘星教 × 各 4 变体）
 *    huaiyu-story.js  剧情运行时（轮盘 / 对白 / CG / 分支 / 结局）
 *    huaiyu-story.css 样式（960×540 zoom 舞台、毛玻璃对话框、立绘四态…）
 *  现在合成这一支，index.html 只需引 huaiyu-story.js。
 *
 *  结构：
 *    ① 样式注入  —— 把原 CSS 塞进 <style id="hyStyle">，必须先于 DOM 建层
 *    ② 地图库    —— window.HuaiyuMaps
 *    ③ 剧情运行时 —— window.HuaiyuStory
 *
 *  ⚠ 改样式现在要改本文件下方 __HY_CSS 里的内容（不再是独立 .css）。
 *  ⚠ 加载时机：必须在 game.js 之后（要用它的 1v1 战斗引擎与音效桥接）。
 * ============================================================================ */


/* ============================== ① 样式（原 huaiyu-story.css） ============================== */
var __HY_CSS = `
/* ============================================================
   怀玉篇 · 剧情运行时样式
   ------------------------------------------------------------
   设计分辨率 960 × 540，整块用 zoom 等比铺满窗口（与主菜单一致）。
   对话框 = 设计稿 A1「经典黑条」；轮盘 = 设计稿 B1「扇形」。

   ⚠ 定位铺满一律写成「inset: 0; top: 0; right: 0; bottom: 0; left: 0;」，别只留 inset。
     inset 简写是 Chromium 87+ 才有的，vivo X9 Plus / 部分华为机的老 WebView 会整条丢弃
     → 覆盖层塌成 0×0，表现就是「轮盘被钉在左上角、标题挤成一列竖字、背景全黑」。
     四向长写是兜底，顺序不能反。
   ============================================================ */

#hyRoot {
  position: fixed; inset: 0; top: 0; right: 0; bottom: 0; left: 0; z-index: 9000;
  display: none; align-items: center; justify-content: center;
  background: radial-gradient(120% 100% at 50% 46%, #0b0a12 0%, #040308 72%);
  overflow: hidden;
  font-family: "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif;
  -webkit-tap-highlight-color: transparent;
}
#hyRoot.on { display: flex; }

.hy-stage {
  position: relative; width: 960px; height: 540px; overflow: hidden;
  background: #07060b; isolation: isolate; user-select: none;
  box-shadow: 0 26px 70px rgba(0, 0, 0, .7);
}

/* ---------------- 场景底（CSS 版，纯对白时用） ---------------- */
.hy-scene {
  position: absolute; inset: 0; top: 0; right: 0; bottom: 0; left: 0; overflow: hidden;
  background: linear-gradient(180deg, var(--s1, #0a0c18), var(--s2, #191428) 58%, var(--s3, #08060e));
  transition: opacity .45s ease;
}
.hy-scene[data-scene="night"] { --s1: #090b16; --s2: #171227; --s3: #07050c; --glow: rgba(126, 203, 255, .16); }
.hy-scene[data-scene="dusk"]  { --s1: #1a1020; --s2: #3a2338; --s3: #0d0810; --glow: rgba(255, 164, 110, .20); }
.hy-scene[data-scene="roof"]  { --s1: #0b0a17; --s2: #241a36; --s3: #08060e; --glow: rgba(185, 163, 255, .20); }
.hy-scene[data-scene="blood"] { --s1: #180a10; --s2: #2c1018; --s3: #0a0508; --glow: rgba(255, 90, 90, .18); }
.hy-scene .glow {
  position: absolute; left: -10%; top: -40%; width: 74%; height: 140%;
  background: radial-gradient(closest-side, var(--glow, rgba(255, 255, 255, .1)), transparent 78%);
}
.hy-scene .bld {
  position: absolute; left: 0; right: 0; bottom: 0; height: 46%;
  background: repeating-linear-gradient(90deg,
    #0a0a12 0 54px, #05050a 54px 62px, #0d0d18 62px 116px,
    #05050a 116px 124px, #08080f 124px 190px, #05050a 190px 198px);
  -webkit-mask-image: linear-gradient(180deg, transparent, #000 26%);
  mask-image: linear-gradient(180deg, transparent, #000 26%);
  opacity: .9;
}
.hy-scene .bld::before {
  content: ''; position: absolute; inset: 0; top: 0; right: 0; bottom: 0; left: 0;
  background-image: radial-gradient(rgba(255, 220, 150, .42) 1px, transparent 1.6px);
  background-size: 27px 23px; opacity: .28;
}
.hy-scene .bld::after {
  content: ''; position: absolute; left: 0; right: 0; top: 0; height: 1px;
  background: linear-gradient(90deg, transparent, rgba(255, 215, 106, .4), transparent);
}
.hy-scene .vig {
  position: absolute; inset: 0; top: 0; right: 0; bottom: 0; left: 0;
  background: radial-gradient(120% 92% at 50% 42%, transparent 38%, rgba(0, 0, 0, .62));
}

/* 实景底图（bg/ 目录）：盖住渐变场景，只剩一层压暗与暗角保证立绘 / 文字读得清 */
.hy-photo {
  position: absolute; inset: 0; top: 0; right: 0; bottom: 0; left: 0;
  background-position: center center; background-size: cover; background-repeat: no-repeat;
  opacity: 0;
  transition: opacity .55s ease, filter .45s ease, transform .45s ease;
}
.hy-scene.has-photo { background: #0a0a10; }
.hy-scene.has-photo .hy-photo { opacity: 1; }
.hy-scene.has-photo .glow,
.hy-scene.has-photo .bld { display: none; }
.hy-scene.has-photo .vig {
  background: radial-gradient(118% 96% at 50% 40%, transparent 32%, rgba(0, 0, 0, .5));
}
/* 轮盘当主体时的底图：模糊 + 压暗（放大一点点，避免模糊把边缘啃出白边） */
.hy-scene.is-wheel .hy-photo {
  filter: blur(13px) brightness(.46) saturate(.9);
  transform: scale(1.1);
}
.hy-scene.is-wheel .vig {
  background: radial-gradient(112% 96% at 50% 44%, transparent 26%, rgba(0, 0, 0, .62));
}

/* 战斗底图（huaiyu-maps 的 canvas，已去掉所有平台） */
#hyMapCv {
  position: absolute; inset: 0; top: 0; right: 0; bottom: 0; left: 0; width: 960px; height: 540px;
  display: none; opacity: 0; transition: opacity .5s ease;
}
#hyMapCv.on { display: block; opacity: 1; }

/* ---------------- 剧情 CG 关键帧 ----------------
   全屏大图压在景物（0）与立绘（3）之上、点击层（5）与对话条（6）之下。
   挂上时缓慢推近，做一点电影感的 Ken Burns；上下留一道很淡的暗角，底部台词才压得住。
   -------------------------------------------------------- */
.hy-cg {
  position: absolute; inset: 0; top: 0; right: 0; bottom: 0; left: 0; z-index: 4; overflow: hidden;
  background: #05040a; opacity: 0; pointer-events: none;
  transition: opacity .55s ease;
}
.hy-cg.on { opacity: 1; }
.hy-cg img {
  width: 100%; height: 100%; object-fit: cover; display: block;
  transform: scale(1);
  transition: transform 9s cubic-bezier(.25, .55, .3, 1);
}
.hy-cg img.kb { transform: scale(1.055); }
.hy-cg::after {
  content: ''; position: absolute; inset: 0; top: 0; right: 0; bottom: 0; left: 0; pointer-events: none;
  background: linear-gradient(180deg, rgba(4, 3, 8, .34) 0%, transparent 16%,
    transparent 58%, rgba(4, 3, 8, .52) 100%);
}

/* ---------------- 立绘 ---------------- */
.hy-ch {
  position: absolute; bottom: 0; height: 575px; width: auto; z-index: 3;
  filter: drop-shadow(0 12px 26px rgba(0, 0, 0, .6));
  transition: filter .32s ease, opacity .32s ease, transform .38s cubic-bezier(.2, .9, .25, 1);
  pointer-events: none; opacity: 0;
}
.hy-ch.on { opacity: 1; }
/* 入场位移不超过贴边的 24px，否则会在舞台右侧撑出 2px 的横向溢出 */
.hy-ch-l { left: 28px; transform: translateX(-24px); }
.hy-ch-l.on { transform: translateX(0); }
.hy-ch-r { right: 28px; transform: translateX(24px); }
.hy-ch-r.on { transform: translateX(0); }

/* ---------------- A1 · 暗毛玻璃对话框 ----------------
   几何沿用 A1（满宽底条 / 金线 / 梯形姓名牌），材质换成暗色毛玻璃：
   背板压暗 + 大半径模糊，底图与立绘只透出一团柔和的光，不再抢台词。
   -------------------------------------------------------- */
.hy-dlg {
  position: absolute; left: 22px; right: 22px; bottom: 16px; height: 138px;
  padding: 0 120px 0 44px;
  display: flex; align-items: center;
  z-index: 6;
  /* 对话框本身不接事件：整块让给下面的「点击推进层」，点在字上也能继续剧情 */
  pointer-events: none;
  background:
    linear-gradient(180deg, rgba(13, 11, 22, .012) 0%, rgba(8, 7, 15, .05) 55%, rgba(6, 5, 11, .11) 100%);
  -webkit-backdrop-filter: blur(10px) saturate(1.02) brightness(.62);
  backdrop-filter: blur(10px) saturate(1.02) brightness(.62);
  border: 1px solid rgba(255, 226, 172, .14);
  /* 四角同半径：之前上圆下直 + 底部悬空，两个下角是直角悬在半空，看着像圆角没做完 */
  border-radius: 18px;
  box-shadow: 0 10px 26px rgba(0, 0, 0, .22), 0 -10px 26px rgba(0, 0, 0, .16),
    inset 0 1px 0 rgba(255, 255, 255, .08);
  transition: opacity .3s ease, left .3s ease, right .3s ease, bottom .3s ease, height .3s ease,
    padding .3s ease, border-radius .3s ease;
}
/* 顶上那道金光：细线 + 上方一抹柔光，玻璃边缘才立得住。
   两端内收到 30px，避开四角的圆弧，否则线头会从弧线外飘出去。 */
.hy-dlg::before {
  content: ''; position: absolute; left: 30px; right: 30px; top: -1px; height: 1px;
  background: linear-gradient(90deg, transparent 2%, rgba(255, 226, 172, .5) 32%,
    rgba(255, 240, 205, .8) 50%, rgba(255, 226, 172, .5) 68%, transparent 98%);
}
/* 玻璃质感：上方一抹外发光 + 一道极淡的斜向反光，材质才立得住。
   border-radius: inherit 必须加 —— 这层 inset:0 的绝对定位子层不会被父级圆角自动裁掉，
   不继承半径的话四角会顶出四个直角，正是圆角看着"毛"的原因。 */
.hy-dlg::after {
  content: ''; position: absolute; inset: 0; top: 0; right: 0; bottom: 0; left: 0; pointer-events: none; z-index: -1;
  border-radius: inherit;
  background:
    linear-gradient(115deg, rgba(255, 255, 255, .07) 0%, rgba(255, 255, 255, 0) 30%,
      rgba(255, 255, 255, 0) 64%, rgba(255, 255, 255, .035) 100%),
    linear-gradient(180deg, rgba(255, 226, 172, .09) 0%, transparent 22%);
}
.hy-who {
  position: absolute; left: 34px; top: -30px; height: 30px; line-height: 30px;
  padding: 0 22px 0 16px; font-size: 15px; letter-spacing: .1em; color: #241a12;
  background: linear-gradient(180deg, #ffeaa8, #d3a447);
  clip-path: polygon(0 0, 100% 0, calc(100% - 14px) 100%, 0 100%);
  font-weight: 700; white-space: nowrap;
  box-shadow: 0 8px 20px rgba(0, 0, 0, .45);
}
.hy-tx {
  font-size: 18px; line-height: 1.82; letter-spacing: .02em; max-width: 800px;
  color: #f6f2ff;
  text-shadow: 0 1px 2px rgba(0, 0, 0, .82), 0 0 12px rgba(0, 0, 0, .66), 0 3px 22px rgba(0, 0, 0, .5);
}
.hy-nx {
  position: absolute; right: 40px; bottom: 20px; width: 26px; height: 26px;
  display: grid; place-items: center; color: #ffd76a; font-size: 14px;
  animation: hy-bob 1.2s ease-in-out infinite;
}
@keyframes hy-bob { 0%, 100% { transform: translateY(0); opacity: .65 } 50% { transform: translateY(5px); opacity: 1 } }

/* 旁白（场上有立绘）：名字牌收起，台词偏灰 */
.hy-stage[data-state="narr"] .hy-who { display: none; }
.hy-stage[data-state="narr"] .hy-tx { color: #cfc7e2; font-style: normal; }

/* 无人物态：黑条收成居中的浮动毛玻璃卡 */
.hy-stage[data-state="none"] .hy-dlg {
  left: 120px; right: 120px; bottom: 58px; height: auto; padding: 21px 34px;
  border: 1px solid rgba(255, 226, 172, .2); border-radius: 14px;
  background: linear-gradient(180deg, rgba(16, 14, 28, .015), rgba(7, 6, 14, .12));
  box-shadow: 0 22px 54px rgba(0, 0, 0, .34), inset 0 1px 0 rgba(255, 255, 255, .09);
  overflow: hidden; text-align: center; display: block;
}
.hy-stage[data-state="none"] .hy-dlg::before { display: none; }
.hy-stage[data-state="none"] .hy-who { display: none; }
.hy-stage[data-state="none"] .hy-tx { max-width: none; margin: 0 auto; font-size: 17px; color: #ded7ef; }
.hy-stage[data-state="none"] .hy-nx { display: none; }

/* ---------------- CG 观影模式 · 电影字幕 ----------------
   播 CG 时不再摆整块玻璃面板（太挡画面），改成贴底的字幕：
   没有边框 / 圆角 / 毛玻璃，只有一道向上淡出的暗色压边；
   姓名牌收成小号金字，和台词上下叠放，画面整块留给 CG。
   -------------------------------------------------------- */
.hy-stage.cg-on .hy-dlg {
  left: 0; right: 0; bottom: 0; height: auto; padding: 54px clamp(56px, 9%, 150px) 30px;
  display: flex; flex-direction: column; align-items: flex-start; justify-content: flex-end;
  gap: 8px; border: 0; border-radius: 0; text-align: left;
  background: linear-gradient(180deg, rgba(4, 3, 9, 0) 0%, rgba(4, 3, 9, .34) 32%,
    rgba(4, 3, 9, .72) 70%, rgba(4, 3, 9, .9) 100%);
  -webkit-backdrop-filter: none; backdrop-filter: none;
  box-shadow: none;
}
.hy-stage.cg-on .hy-dlg::before,
.hy-stage.cg-on .hy-dlg::after { display: none; }
.hy-stage.cg-on .hy-who {
  position: static; height: auto; line-height: 1;
  padding: 2px 0 2px 14px; font-size: 13px; letter-spacing: .22em; font-weight: 600;
  color: #ffd98a; background: none; clip-path: none; box-shadow: none;
  border-left: 2px solid rgba(255, 210, 130, .72);
  text-shadow: 0 1px 6px rgba(0, 0, 0, .85);
}
.hy-stage.cg-on .hy-tx {
  max-width: min(820px, 78%); margin: 0; font-size: 17px; line-height: 1.72; text-align: left;
  text-shadow: 0 1px 3px rgba(0, 0, 0, .92), 0 0 22px rgba(0, 0, 0, .72);
}
.hy-stage.cg-on .hy-nx { right: 24px; bottom: 16px; }

/* 立绘四态 */
.hy-stage[data-state="none"] .hy-ch { opacity: 0; }
.hy-stage[data-state="solo-l"] .hy-ch-r { opacity: 0; }
.hy-stage[data-state="solo-r"] .hy-ch-l { opacity: 0; }
/* 非说话方：压暗而不是变半透明 —— 实景底图下 opacity 会让人物透出背景，像幽灵 */
.hy-stage[data-state="duo-l"] .hy-ch-r,
.hy-stage[data-state="duo-r"] .hy-ch-l {
  opacity: .9;
  filter: brightness(.68) saturate(.58) drop-shadow(0 12px 26px rgba(0, 0, 0, .65));
}
/* 旁白：只闻其声，两侧立绘全部退场（不再压暗留着）。
   transform 固定在 0，退场只做淡出 —— 否则每次旁白都会把人物往两侧推一下再滑回来，很晃。 */
.hy-stage[data-state="narr"] .hy-ch { opacity: 0; }
.hy-stage[data-state="narr"] .hy-ch-l,
.hy-stage[data-state="narr"] .hy-ch-r { transform: translateX(0); }

/* ---------------- HUD：跳过 / 退出 ---------------- */
.hy-hud { position: absolute; top: 0; left: 0; right: 0; z-index: 12; pointer-events: none; }
.hy-hud > * { pointer-events: auto; }
.hy-exit {
  position: absolute; left: 16px; top: 14px; width: 34px; height: 34px;
  border-radius: 50%; cursor: pointer; font-family: inherit; font-size: 17px; line-height: 1;
  color: #cfc7e2; background: rgba(12, 10, 18, .72);
  border: 1px solid rgba(255, 255, 255, .16);
  display: grid; place-items: center; transition: .18s;
}
.hy-exit:hover { color: #ffd76a; border-color: rgba(255, 215, 106, .55); background: rgba(30, 24, 40, .9); }
.hy-skip {
  position: absolute; right: 16px; top: 14px; height: 32px; padding: 0 16px;
  border-radius: 999px; cursor: pointer; font-family: inherit;
  font-size: 13px; letter-spacing: .18em; color: #ffe6a8;
  background: rgba(12, 10, 18, .74);
  border: 1px solid rgba(255, 215, 106, .45);
  display: none; align-items: center; gap: 6px; transition: .18s;
}
.hy-skip.on { display: flex; }
.hy-skip:hover { background: rgba(255, 215, 106, .16); border-color: #ffd76a; color: #fff3cc; }
.hy-skip i { font-style: normal; font-size: 11px; opacity: .85; }

/* ---------------- 退出二次确认 ----------------
   叉号贴着屏幕左上角，很容易误触；退出又不保留任何进度，先问一句。
   ------------------------------------------------ */
.hy-confirm {
  position: absolute; inset: 0; top: 0; right: 0; bottom: 0; left: 0; z-index: 20; display: none;
  align-items: center; justify-content: center;
  background: rgba(4, 3, 8, .62);
  -webkit-backdrop-filter: blur(3px); backdrop-filter: blur(3px);
}
.hy-confirm.on { display: flex; }
.hy-confirm-box {
  width: 340px; padding: 26px 26px 20px; text-align: center;
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(26, 21, 38, .97), rgba(14, 11, 22, .97));
  border: 1px solid rgba(255, 226, 172, .24);
  box-shadow: 0 18px 50px rgba(0, 0, 0, .55);
}
.hy-confirm-tx {
  font-size: 15px; line-height: 1.9; color: #ece6fb; letter-spacing: .04em;
}
.hy-confirm-btns { display: flex; gap: 10px; margin-top: 20px; }
.hy-confirm-btns button {
  flex: 1; height: 38px; border-radius: 999px; cursor: pointer; font-family: inherit;
  font-size: 13px; letter-spacing: .16em; transition: .18s;
  background: rgba(255, 255, 255, .06); color: #d8d1ea;
  border: 1px solid rgba(255, 255, 255, .18);
}
.hy-confirm-btns button:hover { background: rgba(255, 255, 255, .13); color: #fff; }
.hy-confirm-btns .danger { color: #ffe6a8; border-color: rgba(255, 215, 106, .5); }
.hy-confirm-btns .danger:hover { background: rgba(255, 215, 106, .16); border-color: #ffd76a; color: #fff3cc; }

/* ---------------- 轮盘 · B1 扇形 ---------------- */
/* 实景底图上的轮盘：底图已经模糊压暗过了，这里只补两条上下暗带 */
.hy-scene.has-photo ~ .hy-wheel::before {
  content: ''; position: absolute; inset: 0; top: 0; right: 0; bottom: 0; left: 0; z-index: 1;
  background:
    linear-gradient(180deg, rgba(4, 3, 8, .58) 0%, transparent 24%,
      transparent 66%, rgba(4, 3, 8, .62) 100%),
    radial-gradient(56% 56% at 50% 46%, rgba(4, 3, 8, .34), transparent 78%);
  pointer-events: none;
}
.hy-wheel { position: absolute; inset: 0; top: 0; right: 0; bottom: 0; left: 0; display: none; }
.hy-wheel.on { display: block; }

.w-head {
  position: absolute; left: 0; right: 0; top: 18px; text-align: center; z-index: 5;
  font-size: 26px; letter-spacing: .34em; color: #f7f0dd;
  text-shadow: 0 0 34px rgba(255, 215, 106, .38);
}
.w-head small { display: block; margin-top: 2px; font-size: 11.5px; letter-spacing: .26em; color: #9b93a8; }

/* 用 auto margin 居中，不走 50% + 负 margin —— 手机上 zoom 时百分比会被算偏 */
.w-frame { position: absolute; left: 0; right: 0; top: 78px; width: 400px; height: 400px; margin: 0 auto; z-index: 4; }
.w-frame svg { display: block; width: 100%; height: 100%; }
/* 盘面与名字都【不】用 CSS transform 做旋转 —— 角度直接烘进扇区的 path、分隔线和名字锚点（见 applyRot）。
   踩过的坑，别再走回头路：
   · CSS transform + transform-box/transform-origin：老内核（Chromium < 64）没有 transform-box，
     原点按包围盒算，盘会绕错的圆心甩出去。
   · 改用 SVG 属性 transform="rotate(deg cx cy)"：浏览器会把它解析成「已用的 CSS transform」，
     于是元素上残留的任何 transform-origin 都会【再叠加一次原点】—— 圆心随角度漂移，
     实测转 180° 时盘心从 (540,341) 跑到 (990,791)，整块盘飞出屏幕。
   · 烘进几何就完全没有「原点」这回事，新旧内核一律绕 (200,200)，且不需要任何 CSS 辅助。 */
.w-lab { pointer-events: none; }

.w-foot {
  position: absolute; left: 0; right: 0; bottom: 14px; z-index: 6; min-height: 42px;
  display: flex; align-items: center; justify-content: center; gap: 18px;
}
.w-res {
  font-size: 15px; letter-spacing: .2em; color: #8f88a0;
  opacity: .6; transition: .35s;
}
.w-res.on { color: #ffd76a; opacity: 1; text-shadow: 0 0 26px rgba(255, 215, 106, .5); }
.w-res b { font-size: 22px; letter-spacing: .12em; margin-right: 8px; }

/* 中心「转」直接画在 SVG 用户坐标里：和盘面同心，不受 zoom / 百分比定位影响 */
.w-hub-g { cursor: pointer; }
.w-hub-g .hub-halo { fill: rgba(255, 215, 106, .055); transition: .2s; }
.w-hub-g .hub-face { transition: .2s; }
.w-hub-g .hub-word { transition: .2s; }
.w-hub-g:hover .hub-halo { fill: rgba(255, 215, 106, .16); }
.w-hub-g:hover .hub-face { stroke: rgba(255, 232, 160, .95); }
.w-hub-g.off { cursor: default; }
.w-hub-g.off .hub-halo { fill: transparent; }
.w-hub-g.off .hub-face { stroke: rgba(120, 108, 150, .8); }
.w-hub-g.off .hub-word { fill: #6b6187; }

.w-next {
  height: 40px; padding: 0 30px; border-radius: 999px; cursor: pointer;
  font-family: inherit; font-size: 14px; letter-spacing: .22em; color: #1a1218;
  background: linear-gradient(180deg, #ffe89a, #c99a34);
  border: none; opacity: 0; pointer-events: none; transition: .28s;
}
.w-next.on { opacity: 1; pointer-events: auto; }
.w-next:hover { filter: brightness(1.08); }

/* 粉丝特权：盘左侧竖排。没有对应权益时整块不渲染，
   未关注者只看到一条「重掷 · 关注解锁」的引导。 */
.w-priv {
  position: absolute; left: 40px; top: 178px; width: 196px; z-index: 6;
  display: flex; flex-direction: column; gap: 9px;
}
.w-priv-t {
  font-size: 10.5px; letter-spacing: .32em; color: rgba(255, 215, 106, .62);
  text-align: center; margin-bottom: 1px;
}
.w-pv {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  height: 40px; padding: 0 13px; border-radius: 10px; cursor: pointer;
  font-family: inherit; font-size: 13.5px; letter-spacing: .2em; color: #ffe9a8;
  background: linear-gradient(180deg, rgba(56, 43, 30, .9), rgba(22, 17, 14, .92));
  border: 1px solid rgba(255, 215, 106, .4);
  box-shadow: 0 6px 18px rgba(0, 0, 0, .45), inset 0 1px 0 rgba(255, 230, 160, .14);
  transition: .18s;
}
.w-pv span { pointer-events: none; }
.w-pv em { font-style: normal; font-size: 11.5px; letter-spacing: .04em; color: #ffd76a; pointer-events: none; }
.w-pv:hover { filter: brightness(1.12); }
.w-pv.on {
  border-color: rgba(255, 215, 106, .95);
  box-shadow: 0 0 22px rgba(255, 215, 106, .32), inset 0 1px 0 rgba(255, 230, 160, .25);
}
.w-pv.dim {
  opacity: .45; cursor: default; color: #b4abc2;
  background: rgba(18, 15, 26, .68); border-color: rgba(255, 255, 255, .1);
  box-shadow: none;
}
.w-pv.dim em { color: #978ea6; }
.w-priv-tip {
  margin-top: 2px; font-size: 10.5px; line-height: 1.5; letter-spacing: .06em;
  color: rgba(200, 190, 215, .6); text-align: center;
}
/* 选中（偏向 / 定命）的扇区描金 */
.w-frame svg .w-sel { stroke: #ffd76a; stroke-width: 3.2; }

/* ---------------- 战前页（街机 VS 风） ----------------
   构图全部按 .hy-stage 的 960×540 舞台像素固定摆位，不随窗口变 ——
   舞台整体由 fit() 用 zoom 缩放，这里只要摆一次就能在任何屏幕上对上。
   左右两块斜切色域 + 中间一道光缝把画面劈成「咒力（冷）」与「杀气（暖）」两半。 */
.hy-battle {
  position: absolute; inset: 0; top: 0; right: 0; bottom: 0; left: 0;
  display: none; z-index: 7; overflow: hidden;
}
.hy-battle.on { display: block; }

/* 底：把 canvas 画的地图压成暗底，再叠一层很重的暗角，人物才跳得出来。
   底边压到 .88 就够 —— 底部不再挂技能条，压太死会留一条无内容的死黑带。 */
.hy-battle .b-veil {
  position: absolute; inset: 0; top: 0; right: 0; bottom: 0; left: 0;
  background:
    radial-gradient(66% 58% at 50% 44%, rgba(4, 3, 8, .1) 0%, rgba(4, 3, 8, .74) 100%),
    linear-gradient(180deg, rgba(4, 3, 8, .8) 0%, rgba(4, 3, 8, .48) 26%,
      rgba(4, 3, 8, .44) 60%, rgba(4, 3, 8, .88) 100%);
}
/* 斜切色域：clip-path 用 -webkit- 前缀兜住老内核 */
.b-half { position: absolute; left: 0; top: 0; right: 0; bottom: 0; pointer-events: none; }
.b-half.l {
  background: linear-gradient(115deg, rgba(10, 42, 74, .92) 0%, rgba(10, 42, 74, .34) 62%, rgba(10, 42, 74, 0) 100%);
  -webkit-clip-path: polygon(0 0, 54% 0, 46% 100%, 0 100%);
  clip-path: polygon(0 0, 54% 0, 46% 100%, 0 100%);
}
.b-half.r {
  background: linear-gradient(245deg, rgba(74, 12, 18, .94) 0%, rgba(74, 12, 18, .34) 62%, rgba(74, 12, 18, 0) 100%);
  -webkit-clip-path: polygon(54% 0, 100% 0, 100% 100%, 46% 100%);
  clip-path: polygon(54% 0, 100% 0, 100% 100%, 46% 100%);
}
.b-seam {
  position: absolute; left: 0; top: 0; right: 0; bottom: 0; pointer-events: none;
  background: linear-gradient(180deg, rgba(160, 224, 255, .95), rgba(255, 255, 255, .62) 48%, rgba(255, 120, 96, .95));
  -webkit-clip-path: polygon(53.5% 0, 54.05% 0, 46.55% 100%, 46% 100%);
  clip-path: polygon(53.5% 0, 54.05% 0, 46.55% 100%, 46% 100%);
  filter: drop-shadow(0 0 20px rgba(255, 255, 255, .4));
}

/* 顶部斜切标题带：战斗 / 地图名 / 副题 */
.b-banner {
  position: absolute; left: 50%; top: 26px; z-index: 7;
  transform: translateX(-50%) skewX(-8deg);
  display: flex; align-items: center; white-space: nowrap;
  padding: 8px 24px;
  background: rgba(8, 6, 12, .82);
  border-top: 1px solid rgba(255, 215, 106, .5);
  border-bottom: 1px solid rgba(255, 215, 106, .22);
  box-shadow: 0 10px 34px rgba(0, 0, 0, .6);
}
.b-banner > * { transform: skewX(8deg); }
.b-kick {
  margin-right: 14px; padding-bottom: 3px; font-size: 10px; letter-spacing: .28em; color: #ffd76a;
  border-bottom: 1px solid rgba(255, 215, 106, .4);
}
.b-name {
  margin: 0; font-family: "Source Han Serif SC", "Noto Serif SC", "Songti SC", SimSun, serif;
  font-size: 21px; font-weight: 700; letter-spacing: .1em; color: #fff8ea;
  text-shadow: 0 0 22px rgba(255, 215, 106, .28);
}
.b-sub { margin-left: 14px; font-size: 9px; letter-spacing: .22em; color: rgba(226, 214, 236, .72); }

/* 人物：左右各占半边，立绘贴底、名字压在立绘下缘（街机那种人名压腿上的排法） */
.b-vs { position: absolute; left: 0; top: 0; right: 0; bottom: 0; z-index: 5; }
.b-vs .side { position: absolute; top: 0; bottom: 0; width: 50%; }
.b-vs .side.l { left: 0; }
.b-vs .side.r { right: 0; }
.b-vs .side img {
  position: absolute; bottom: 132px; height: 322px; width: auto; display: block;
  filter: drop-shadow(0 18px 30px rgba(0, 0, 0, .9)) drop-shadow(0 0 44px rgba(120, 200, 255, .18));
}
.b-vs .side.r img {
  filter: drop-shadow(0 18px 30px rgba(0, 0, 0, .9)) drop-shadow(0 0 44px rgba(255, 90, 70, .2));
}
.b-vs .side.l img { left: 78px; }
.b-vs .side.r img { right: 78px; }
/* 人名：Arial Black 打底（无 CJK 字模时逐字回落到雅黑 900），靠双色错位投影做街机的「撞色描边」 */
.b-vs .side span {
  position: absolute; bottom: 74px; display: block; white-space: nowrap;
  font-family: "Arial Black", Impact, "Microsoft YaHei", sans-serif; font-weight: 900;
  font-size: 44px; line-height: 1; letter-spacing: .04em; color: #fff;
  transform: skewX(-8deg);
  text-shadow:
    3px 0 0 rgba(255, 60, 90, .55), -3px 0 0 rgba(60, 190, 255, .55),
    0 5px 0 rgba(0, 0, 0, .55), 0 12px 26px rgba(0, 0, 0, .8);
}
.b-vs .side.l span { left: 62px; }
.b-vs .side.r span {
  right: 62px;
  text-shadow:
    3px 0 0 rgba(255, 120, 60, .55), -3px 0 0 rgba(120, 60, 255, .5),
    0 5px 0 rgba(0, 0, 0, .55), 0 12px 26px rgba(0, 0, 0, .8);
}
/* 中间大字 VS */
.b-vs .vs {
  position: absolute; left: 50%; top: 214px; transform: translateX(-50%) skewX(-8deg);
  font-family: "Arial Black", Impact, sans-serif; font-weight: 900; text-align: center;
  font-size: 92px; line-height: .9; letter-spacing: .02em; color: #fff8ea;
  text-shadow:
    -5px 0 0 rgba(255, 70, 70, .85), 5px 0 0 rgba(70, 190, 255, .85),
    0 0 46px rgba(255, 255, 255, .4), 0 10px 0 rgba(0, 0, 0, .45);
}
.b-vs .vs::after {
  content: ""; display: block; height: 3px; margin: 8px auto 0; width: 118px;
  background: linear-gradient(90deg, transparent, #ffd76a, transparent);
}

/* 开战：PRESS TO START + 斜切厚底金按钮（样式只在战前页生效，结局卡的 .b-btn 不受影响） */
.b-act {
  position: absolute; left: 50%; bottom: 34px; z-index: 9;
  transform: translateX(-50%); text-align: center;
}
.b-press {
  margin-bottom: 7px; font-size: 8px; letter-spacing: .5em; text-indent: .5em;
  color: rgba(255, 215, 106, .78);
  animation: b-blink 1.15s steps(1, end) infinite;
}
@keyframes b-blink { 0%, 55% { opacity: 1 } 56%, 100% { opacity: .18 } }
.hy-battle .b-btn {
  display: block; height: 42px; padding: 0 64px; border: none; border-radius: 0; cursor: pointer;
  font-family: inherit; font-size: 17px; letter-spacing: .34em; color: #170f08;
  background: linear-gradient(180deg, #ffe9a8, #d9a63a);
  transform: skewX(-10deg);
  box-shadow: 0 8px 0 rgba(120, 80, 20, .55), 0 16px 34px rgba(0, 0, 0, .62);
  transition: transform .12s, box-shadow .12s, filter .2s;
}
.hy-battle .b-btn > span { display: block; transform: skewX(10deg); text-indent: .34em; }
.hy-battle .b-btn:hover {
  filter: brightness(1.1);
  transform: skewX(-10deg) translateY(-2px);
  box-shadow: 0 10px 0 rgba(120, 80, 20, .55), 0 20px 40px rgba(0, 0, 0, .65);
}
.hy-battle .b-btn:active {
  transform: skewX(-10deg) translateY(3px);
  box-shadow: 0 4px 0 rgba(120, 80, 20, .55), 0 8px 20px rgba(0, 0, 0, .6);
}
.b-btn {
  height: 44px; padding: 0 34px; border-radius: 999px; cursor: pointer; font-family: inherit;
  font-size: 15px; letter-spacing: .22em; transition: .18s;
  color: #1a1218; background: linear-gradient(180deg, #ffe89a, #c99a34); border: none;
}
.b-btn:hover { filter: brightness(1.08); transform: translateY(-1px); }
.b-btn.ghost {
  background: rgba(14, 11, 20, .82); color: #d9d2e8;
  border: 1px solid rgba(255, 255, 255, .22);
}
.b-btn.ghost:hover { border-color: rgba(255, 215, 106, .6); color: #ffe6a8; }

/* 入场：左右对撞 + VS 砸下。
   一律用 animation + both 而不在基础规则里写 opacity: 0 ——
   万一老内核不支持 @keyframes，元素照常显示，不会整块消失。 */
.b-vs .side { animation: b-inL .5s cubic-bezier(.2, .8, .2, 1) both; }
.b-vs .side.r { animation-name: b-inR; }
@keyframes b-inL { from { opacity: 0; transform: translateX(-64px); } to { opacity: 1; transform: none; } }
@keyframes b-inR { from { opacity: 0; transform: translateX(64px); } to { opacity: 1; transform: none; } }
.b-vs .vs { animation: b-slam .5s cubic-bezier(.2, 1.6, .4, 1) .24s both; }
@keyframes b-slam {
  from { opacity: 0; transform: translateX(-50%) skewX(-8deg) scale(2.4); }
  to   { opacity: 1; transform: translateX(-50%) skewX(-8deg) scale(1); }
}
.b-banner { animation: b-fade .5s ease .1s both; }
.b-warn { animation: b-fade .5s ease .52s both; }
.b-act { animation: b-fade .5s ease .62s both; }
@keyframes b-fade { from { opacity: 0 } to { opacity: 1 } }

/* 占位结果面板 */
.b-res {
  position: absolute; inset: 0; top: 0; right: 0; bottom: 0; left: 0; display: none; place-items: center; z-index: 3;
  background: rgba(4, 3, 8, .58);
  -webkit-backdrop-filter: blur(3px); backdrop-filter: blur(3px);
}
.b-res.on { display: grid; }
.b-res .box {
  width: 520px; padding: 26px 30px 24px; border-radius: 14px; text-align: center;
  background: rgba(9, 8, 14, .9); border: 1px solid rgba(255, 215, 106, .32);
  box-shadow: 0 24px 60px rgba(0, 0, 0, .7);
}
.b-res .box h4 { font-size: 13px; letter-spacing: .4em; color: #9b93a8; font-weight: 400; }
.b-res .box p { margin: 10px 0 20px; font-size: 13px; letter-spacing: .06em; color: #8b8399; line-height: 1.8; }

/* 进入战斗的状态提示（被偷袭 / 察觉）：斜切小标签挂在 VS 下方 */
.b-warn {
  position: absolute; left: 50%; top: 336px; z-index: 6;
  transform: translateX(-50%) skewX(-8deg);
  padding: 6px 20px; white-space: nowrap;
  background: rgba(10, 22, 34, .82); border-left: 3px solid #6fd0ff;
  font-size: 11px; letter-spacing: .1em; color: #bcd8ea;
}
.b-warn > span { display: inline-block; transform: skewX(8deg); }
.b-warn b { margin-right: 10px; letter-spacing: .26em; color: #8fd8ff; }
.b-warn.bad { background: rgba(40, 10, 12, .84); border-left-color: #ff6a5a; color: #f2bdb5; }
.b-warn.bad b { color: #ff7a6a; }


/* ---------------- 结局卡 ---------------- */
.hy-end { position: absolute; inset: 0; top: 0; right: 0; bottom: 0; left: 0; display: none; z-index: 10; }
.hy-end.on { display: block; animation: hy-fade .7s ease both; }
@keyframes hy-fade { from { opacity: 0 } to { opacity: 1 } }
.hy-end .veil {
  position: absolute; inset: 0; top: 0; right: 0; bottom: 0; left: 0;
  background: radial-gradient(80% 70% at 50% 42%, rgba(20, 14, 26, .82), rgba(3, 2, 6, .97));
}
/* 有实景底图时改成从左往右的压暗，让右侧还能看见一点场景 */
.hy-end.has-photo .veil {
  background:
    linear-gradient(100deg, rgba(4, 3, 8, .97) 0%, rgba(4, 3, 8, .92) 40%,
      rgba(4, 3, 8, .62) 70%, rgba(4, 3, 8, .46) 100%);
}
/* 底图本身就是那一幕、又不叠立绘时（E2），遮罩可以轻一大截：
   画面里的石壁和血迹要看得见，左侧只要压到白字读得清就够。 */
.hy-end.has-photo.no-cast .veil {
  background:
    linear-gradient(100deg, rgba(4, 3, 8, .84) 0%, rgba(4, 3, 8, .70) 36%,
      rgba(4, 3, 8, .30) 66%, rgba(4, 3, 8, .10) 100%);
}
/* 有实景底图时立绘必须实心：半透明会透出背后的光带，像挖了个洞 */
.hy-end.has-photo .portrait {
  opacity: 1;
  filter: brightness(.94) drop-shadow(0 0 34px rgba(0, 0, 0, .9)) drop-shadow(0 18px 44px rgba(0, 0, 0, .8));
}
.hy-end .portrait {
  position: absolute; right: 40px; bottom: 0; height: 470px; width: auto; opacity: .5;
  filter: blur(1px) brightness(.8);
}
.hy-end .card {
  position: absolute; left: 78px; top: 84px; width: 560px;
}
.hy-end .kick { font-size: 11.5px; letter-spacing: .52em; color: rgba(255, 215, 106, .62); }
.hy-end .kick i { font-style: normal; color: #6f6785; }
.hy-end h2 {
  margin: 12px 0 6px; font-size: 46px; letter-spacing: .1em; font-weight: 700; color: #f7f0dd;
  text-shadow: 0 0 46px rgba(255, 215, 106, .3);
}
.hy-end .sub { font-size: 15px; letter-spacing: .3em; color: #b3aac6; }
.hy-end .line {
  margin-top: 26px; padding-left: 18px; border-left: 2px solid rgba(255, 215, 106, .55);
  font-size: 17px; line-height: 2; color: #ded7ef; max-width: 480px;
}
.hy-end .acts { margin-top: 34px; display: flex; gap: 14px; }

/* 底图本身就是结局画面（no-cast）时，背景多为明亮大图：
   字要压得住，金色小标、副标题这些弱色文字都得补一层暗晕。 */
.hy-end.no-cast h2 {
  text-shadow: 0 2px 14px rgba(0, 0, 0, .6), 0 0 46px rgba(255, 215, 106, .34);
}
.hy-end.no-cast .kick { color: rgba(255, 215, 106, .92); text-shadow: 0 1px 8px rgba(0, 0, 0, .85); }
.hy-end.no-cast .kick i { color: rgba(226, 218, 242, .78); }
.hy-end.no-cast .sub { color: #d8cfe8; text-shadow: 0 1px 8px rgba(0, 0, 0, .85); }
.hy-end.no-cast .line { text-shadow: 0 1px 8px rgba(0, 0, 0, .7); }

/* ---------------- 提示条 ---------------- */
.hy-toast {
  position: absolute; left: 50%; top: 62px; transform: translateX(-50%) translateY(-8px);
  z-index: 20; padding: 9px 20px; border-radius: 999px; white-space: nowrap;
  background: rgba(12, 10, 18, .92); border: 1px solid rgba(255, 215, 106, .34);
  color: #ffe6a8; font-size: 13px; letter-spacing: .14em;
  opacity: 0; pointer-events: none; transition: .3s;
}
.hy-toast.on { opacity: 1; transform: translateX(-50%) translateY(0); }

/* 点击推进的透明层 */
.hy-hit { position: absolute; inset: 0; top: 0; right: 0; bottom: 0; left: 0; z-index: 5; display: none; cursor: pointer; }
.hy-hit.on { display: block; }
`;

(function (global) {
  'use strict';
  var el = document.getElementById('hyStyle');
  if (!el) {
    el = document.createElement('style');
    el.id = 'hyStyle';
    document.head.appendChild(el);
  }
  el.textContent = __HY_CSS;
})(window);


/* ============================== ② 地图库（原 huaiyu-maps.js） ============================== */
/* ============================================================
   怀玉篇 · 地图库（独立文件，不参与 game.js 的旧战场逻辑）
   ------------------------------------------------------------
   世界尺寸 = 新宿决战 × 1.5 → 1440 × 810（地面 y = 705）
   视野 = 960 × 540（与原游戏一致），镜头跟随玩家
   三张地图 × 四种变体：
     · 京都结界 —— 千本鸟居 / 结界石阶 / 咒符回廊 / 断崖参道
     · 薨星宫   —— 星之胎   / 薨星回廊 / 星之井   / 天元之间
     · 盘星教   —— 巨石参道 / 光柱广场 / 内殿     / 后山庭
   平台可自由拖拽 / 调长度 / 换样式，布局会存 localStorage 并可导出 JSON。
   ============================================================ */
(function (global) {
  'use strict';

  // ---------- 世界与视野 ----------
  const HY = {
    W: 1440, H: 810, GROUND: 740,   // 1.5 × (960 / 540)；地面再压低一些
    VW: 1200, VH: 675,              // 视野拉远（1.25× 画面内容，人物显得更小）
    MAX_CAM_X: 1440 - 1200,         // 240
    MAX_CAM_Y: 810 - 675,           // 135
  };

  // ---------- 平台样式 ----------
  // h = 平台厚度默认值；每段平台可用 p.h 单独覆盖（编辑器可拖底边调粗细）
  const HY_STYLE = {
    wood:  { name: '木栈道',   h: 26, edge: '#d8a86a' },
    stone: { name: '石台',     h: 28, edge: '#cfc8b4' },
    roof:  { name: '瓦檐',     h: 32, edge: '#e0c9a0' },
    rope:  { name: '注连绳',   h: 30, edge: '#efe3c8' },
    mono:  { name: '巨石块',   h: 36, edge: '#d9cdb2' },
    grass: { name: '草坡',     h: 26, edge: '#9ec06a' },
    ofuda: { name: '咒符浮板', h: 22, edge: '#bfe8dc' },
  };

  // ---------- 12 张地图 ----------
  // platforms: { x, y, w, style } —— y 是「可站立的顶面」，w 是长度
  const MAPS = [
    // ============ 京都结界 ============
    {
      id: 'kyoto-1', theme: 'kyoto', v: 1, map: '京都结界', name: '千本鸟居',
      desc: '朱红鸟居夹出的参道，石阶一路向上',
      platforms: [
        { x: 150, y: 560, w: 230, style: 'wood' },
        { x: 470, y: 462, w: 260, style: 'wood' },
        { x: 800, y: 560, w: 240, style: 'wood' },
        { x: 1120, y: 430, w: 200, style: 'wood' },
      ],
    },
    {
      id: 'kyoto-2', theme: 'kyoto', v: 2, map: '京都结界', name: '结界石阶',
      desc: '层层石阶与半透明结界壁，落点错开',
      platforms: [
        { x: 110, y: 600, w: 190, style: 'stone' },
        { x: 360, y: 508, w: 165, style: 'stone' },
        { x: 600, y: 415, w: 205, style: 'stone' },
        { x: 880, y: 508, w: 185, style: 'stone' },
        { x: 1140, y: 372, w: 190, style: 'stone' },
      ],
    },
    {
      id: 'kyoto-3', theme: 'kyoto', v: 3, map: '京都结界', name: '咒符回廊',
      desc: '垂满咒符的木回廊，中段悬着符板',
      // BOSS 战场地：不放平台（玩家反馈踩平台反而碍操作，全场走地面更顺）
      platforms: [],
    },
    {
      id: 'kyoto-4', theme: 'kyoto', v: 4, map: '京都结界', name: '断崖参道',
      desc: '断崖残柱，踏石跳跃跨度最大',
      platforms: [
        { x: 95, y: 600, w: 175, style: 'stone' },
        { x: 330, y: 495, w: 155, style: 'stone' },
        { x: 560, y: 615, w: 165, style: 'stone' },
        { x: 770, y: 462, w: 175, style: 'stone' },
        { x: 1015, y: 555, w: 175, style: 'stone' },
        { x: 1240, y: 420, w: 180, style: 'stone' },
      ],
    },

    // ============ 薨星宫 ============
    {
      id: 'hoju-1', theme: 'hoju', v: 1, map: '薨星宫', name: '星之胎',
      desc: '注连绳缠绕的巨木树心，夜灯环伺',
      platforms: [
        { x: 160, y: 555, w: 235, style: 'roof' },
        { x: 520, y: 445, w: 245, style: 'rope' },
        { x: 880, y: 555, w: 225, style: 'roof' },
        { x: 1160, y: 425, w: 200, style: 'rope' },
      ],
    },
    {
      id: 'hoju-2', theme: 'hoju', v: 2, map: '薨星宫', name: '薨星回廊',
      desc: '瓦檐连绵的屋顶回廊，一路向上登高',
      platforms: [
        { x: 130, y: 520, w: 215, style: 'roof' },
        { x: 415, y: 415, w: 185, style: 'roof' },
        { x: 695, y: 335, w: 205, style: 'roof' },
        { x: 980, y: 435, w: 195, style: 'roof' },
        { x: 1225, y: 540, w: 180, style: 'roof' },
      ],
    },
    {
      id: 'hoju-3', theme: 'hoju', v: 3, map: '薨星宫', name: '星之井',
      desc: '竖直井道，绳索垂落，中央一汪星水',
      platforms: [
        { x: 245, y: 600, w: 155, style: 'stone' },
        { x: 470, y: 500, w: 145, style: 'stone' },
        { x: 690, y: 400, w: 145, style: 'stone' },
        { x: 915, y: 500, w: 145, style: 'stone' },
        { x: 1140, y: 600, w: 155, style: 'stone' },
      ],
    },
    {
      id: 'hoju-4', theme: 'hoju', v: 4, map: '薨星宫', name: '天元之间',
      desc: '内殿悬挂注连绳，烛火照着木质高台',
      platforms: [
        { x: 170, y: 540, w: 245, style: 'rope' },
        { x: 535, y: 435, w: 265, style: 'rope' },
        { x: 920, y: 540, w: 245, style: 'rope' },
        { x: 1155, y: 395, w: 200, style: 'stone' },
      ],
    },

    // ============ 盘星教 ============
    {
      id: 'bousei-1', theme: 'bousei', v: 1, map: '盘星教', name: '巨石参道',
      desc: '两列巨石碑夹道，斜阳拉出长影',
      platforms: [
        { x: 145, y: 555, w: 205, style: 'mono' },
        { x: 430, y: 465, w: 185, style: 'mono' },
        { x: 700, y: 375, w: 185, style: 'mono' },
        { x: 980, y: 465, w: 185, style: 'mono' },
        { x: 1245, y: 555, w: 165, style: 'mono' },
      ],
    },
    {
      id: 'bousei-2', theme: 'bousei', v: 2, map: '盘星教', name: '光柱广场',
      desc: '光柱穿云而下，开阔石板广场',
      // BOSS 战场地：不放平台（玩家反馈踩平台反而碍操作，全场走地面更顺）
      platforms: [],
    },
    {
      id: 'bousei-3', theme: 'bousei', v: 3, map: '盘星教', name: '内殿',
      desc: '列柱环绕的内殿，正中一尊石像',
      platforms: [
        { x: 120, y: 555, w: 205, style: 'mono' },
        { x: 395, y: 455, w: 175, style: 'mono' },
        { x: 655, y: 355, w: 195, style: 'stone' },
        { x: 925, y: 455, w: 175, style: 'mono' },
        { x: 1195, y: 555, w: 205, style: 'mono' },
      ],
    },
    {
      id: 'bousei-4', theme: 'bousei', v: 4, map: '盘星教', name: '后山庭',
      desc: '草坡与残柱，最贴近野地的一张',
      platforms: [
        { x: 175, y: 600, w: 185, style: 'grass' },
        { x: 420, y: 498, w: 205, style: 'grass' },
        { x: 715, y: 600, w: 205, style: 'grass' },
        { x: 1000, y: 498, w: 195, style: 'grass' },
        { x: 1250, y: 415, w: 170, style: 'grass' },
      ],
    },
  ];

  // ============================================================
  // 绘图工具
  // ============================================================
  function seedOf(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function grad(ctx, y0, y1, stops) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    for (const s of stops) g.addColorStop(s[0], s[1]);
    return g;
  }
  function rect(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
  function poly(ctx, pts, c) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath(); ctx.fillStyle = c; ctx.fill();
  }

  // ---------- 通用小构件 ----------
  function torii(ctx, x, baseY, s, alpha, opt) {
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    // dim：0 = 原色，越大越暗（用于鸟居隧道里越深越暗）
    const dm = (opt && opt.dim) || 0;
    const C = (c) => {
      if (!dm) return c;
      const n = parseInt(c.slice(1), 16), k = 1 - dm;
      return 'rgb(' + Math.round(((n >> 16) & 255) * k) + ',' +
        Math.round(((n >> 8) & 255) * k) + ',' + Math.round((n & 255) * k) + ')';
    };
    const w = (opt && opt.w) || 132 * s, h = 168 * s, pw = (opt && opt.pw) || 16 * s;
    // 柱（左受光、右背光）
    rect(ctx, x - w / 2, baseY - h, pw, h, C('#c9412d'));
    rect(ctx, x + w / 2 - pw, baseY - h, pw, h, C('#a72c21'));
    rect(ctx, x - w / 2, baseY - h, 3 * s, h, C('#e8704b'));
    rect(ctx, x + w / 2 - pw, baseY - h, 3 * s, h, C('#cd5638'));
    // 石制柱脚
    rect(ctx, x - w / 2 - 2 * s, baseY - 11 * s, pw + 4 * s, 11 * s, C('#948c76'));
    rect(ctx, x + w / 2 - pw - 2 * s, baseY - 11 * s, pw + 4 * s, 11 * s, C('#7f7864'));
    // 笠木（上梁，两端上翘）
    poly(ctx, [
      [x - w / 2 - 22 * s, baseY - h - 7 * s],
      [x + w / 2 + 22 * s, baseY - h - 7 * s],
      [x + w / 2 + 16 * s, baseY - h + 6 * s],
      [x - w / 2 - 16 * s, baseY - h + 6 * s],
    ], C('#c8432c'));
    // 岛木
    rect(ctx, x - w / 2 - 6 * s, baseY - h + 7 * s, w + 12 * s, 8 * s, C('#ab2f21'));
    // 额束（鸟居上没有匾额）
    rect(ctx, x - 7 * s, baseY - h + 13 * s, 14 * s, 17 * s, C('#bd3928'));
    // 贯（下梁）
    rect(ctx, x - w / 2 + 4 * s, baseY - h + 30 * s, w - 8 * s, 7 * s, C('#a92e22'));
    ctx.restore();
  }

  function lantern(ctx, x, y, s, glow) {
    ctx.save();
    ctx.globalAlpha = 0.28 + glow * 0.5;
    const g = ctx.createRadialGradient(x, y, 2, x, y, 52 * s);
    g.addColorStop(0, 'rgba(255,190,110,.9)');
    g.addColorStop(1, 'rgba(255,150,70,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, 52 * s, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    rect(ctx, x - 9 * s, y - 12 * s, 18 * s, 22 * s, '#f3d9a4');
    rect(ctx, x - 9 * s, y - 14 * s, 18 * s, 4 * s, '#3a2620');
    rect(ctx, x - 9 * s, y + 9 * s, 18 * s, 3 * s, '#3a2620');
    rect(ctx, x - 1 * s, y - 11 * s, 2 * s, 20 * s, 'rgba(150,90,50,.5)');
  }

  // 石灯笼：台座 - 柱身 - 中台 - 火袋 - 笠 - 宝珠
  function stoneLantern(ctx, x, baseY, s) {
    rect(ctx, x - 30 * s, baseY - 10 * s, 60 * s, 10 * s, '#8b8571');
    rect(ctx, x - 30 * s, baseY - 10 * s, 60 * s, 3 * s, '#a8a28a');
    rect(ctx, x - 20 * s, baseY - 18 * s, 40 * s, 9 * s, '#948e79');
    rect(ctx, x - 9 * s, baseY - 66 * s, 18 * s, 50 * s, '#9e9782');
    rect(ctx, x - 9 * s, baseY - 66 * s, 5 * s, 50 * s, '#b6b096');
    rect(ctx, x - 24 * s, baseY - 74 * s, 48 * s, 9 * s, '#8b8571');
    // 火袋
    rect(ctx, x - 19 * s, baseY - 108 * s, 38 * s, 35 * s, '#6f6a58');
    const gl = ctx.createRadialGradient(x, baseY - 92 * s, 2, x, baseY - 92 * s, 54 * s);
    gl.addColorStop(0, 'rgba(255,214,146,.85)');
    gl.addColorStop(1, 'rgba(255,166,80,0)');
    ctx.fillStyle = gl;
    ctx.beginPath(); ctx.arc(x, baseY - 92 * s, 54 * s, 0, Math.PI * 2); ctx.fill();
    rect(ctx, x - 12 * s, baseY - 103 * s, 24 * s, 25 * s, '#f7e2b0');
    rect(ctx, x - 12 * s, baseY - 103 * s, 24 * s, 3 * s, '#e2c184');
    // 笠
    poly(ctx, [
      [x - 35 * s, baseY - 108 * s],
      [x + 35 * s, baseY - 108 * s],
      [x + 15 * s, baseY - 128 * s],
      [x - 15 * s, baseY - 128 * s],
    ], '#77725e');
    rect(ctx, x - 35 * s, baseY - 110 * s, 70 * s, 4 * s, '#5f5b4a');
    ctx.fillStyle = '#8c8670';
    ctx.beginPath(); ctx.arc(x, baseY - 133 * s, 5 * s, 0, Math.PI * 2); ctx.fill();
  }

  // 玉垣：矮石墙 + 压顶 + 双横梁 + 立柱
  function stoneFence(ctx, x0, x1, topY, h) {
    if (x1 - x0 < 12) return;
    rect(ctx, x0, topY, x1 - x0, h, '#9a9481');
    ctx.save();
    ctx.strokeStyle = 'rgba(92,88,70,.4)';
    ctx.lineWidth = 1.4;
    for (let y = topY + 13; y < topY + h - 2; y += 14) {
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    }
    ctx.restore();
    rect(ctx, x0, topY, x1 - x0, 6, '#b0aa92');
    for (let x = x0 + 6; x <= x1; x += 62) {
      rect(ctx, x - 5, topY - 36, 10, 42, '#8d8771');
      rect(ctx, x - 5, topY - 36, 3.5, 42, '#aaa48b');
      rect(ctx, x - 8, topY - 40, 16, 5, '#a09a82');
    }
    rect(ctx, x0, topY - 32, x1 - x0, 7, '#8d8771');
    rect(ctx, x0, topY - 17, x1 - x0, 6, '#96907a');
  }

  function monolith(ctx, x, baseY, w, h, r) {
    const lean = (r - 0.5) * 6;
    poly(ctx, [
      [x - w / 2 + lean, baseY],
      [x + w / 2 + lean, baseY],
      [x + w / 2 - 5 + lean * 0.6, baseY - h],
      [x - w / 2 + 5 + lean * 0.6, baseY - h],
    ], '#c6b992');
    // 受光面
    poly(ctx, [
      [x - w / 2 + lean, baseY],
      [x - w / 2 + w * 0.34 + lean, baseY],
      [x - w / 2 + w * 0.34 + 2 + lean * 0.6, baseY - h],
      [x - w / 2 + 5 + lean * 0.6, baseY - h],
    ], '#ded2ac');
    // 风化横线
    ctx.strokeStyle = 'rgba(120,104,70,.28)';
    ctx.lineWidth = 1.5;
    for (let i = 1; i < 5; i++) {
      const yy = baseY - h * (i / 5);
      ctx.beginPath(); ctx.moveTo(x - w / 2 + 4 + lean * 0.6, yy); ctx.lineTo(x + w / 2 - 4 + lean * 0.6, yy); ctx.stroke();
    }
    // 苔痕
    rect(ctx, x - w / 2 + lean, baseY - 16, w, 5, 'rgba(96,124,64,.5)');
  }

  function shide(ctx, x, y, s, alpha) {
    // 注连绳上的白色垂纸
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    ctx.fillStyle = '#f2ece0';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 7 * s, y);
    ctx.lineTo(x + 3 * s, y + 9 * s);
    ctx.lineTo(x + 8 * s, y + 9 * s);
    ctx.lineTo(x + 4 * s, y + 18 * s);
    ctx.lineTo(x - 4 * s, y + 18 * s);
    ctx.lineTo(x, y + 9 * s);
    ctx.lineTo(x - 5 * s, y + 9 * s);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function ofudaStrip(ctx, x, y, len, alpha, sway) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(sway || 0);
    rect(ctx, -7, 0, 14, len, '#f6efdd');
    rect(ctx, -7, 0, 14, 5, '#d9c7a0');
    rect(ctx, -2.5, 10, 5, len - 22, 'rgba(178,40,44,.72)');
    rect(ctx, -4.5, len - 12, 9, 2.5, 'rgba(178,40,44,.5)');
    ctx.restore();
  }

  // ---------- 平台 ----------
  function drawPlatformShadow(ctx, p, h) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(p.x + p.w / 2, p.y + 66, p.w * 0.5, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlatform(ctx, p, t) {
    const st = HY_STYLE[p.style] || HY_STYLE.stone;
    const h = p.h || st.h, y = p.y, x = p.x, w = p.w;
    const r = rng(seedOf(p.style + Math.round(x) + '_' + Math.round(y) + '_' + Math.round(w)));

    // 吊挂的细绳（浮空感）
    if (p.style === 'ofuda') {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = '#cfe8df';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x + 14, 0); ctx.lineTo(x + 14, y - 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + w - 14, 0); ctx.lineTo(x + w - 14, y - 6); ctx.stroke();
      ctx.restore();
    }

    if (p.style === 'wood') {
      rect(ctx, x, y, w, h, '#6b3a24');
      rect(ctx, x, y, w, h * 0.42, '#8d4f30');
      rect(ctx, x, y, w, 4, '#b06a3e');
      for (let i = 0; i < w; i += 46) rect(ctx, x + i, y + h * 0.2, 1.5, h * 0.8, 'rgba(40,20,12,.35)');
      // 支撑托木
      for (let i = 18; i < w - 10; i += 72) rect(ctx, x + i, y + h, 7, 9, '#5a2f1e');
      // 两端红漆柱头
      rect(ctx, x - 3, y - 6, 9, h + 10, '#9d2228');
      rect(ctx, x + w - 6, y - 6, 9, h + 10, '#9d2228');
      rect(ctx, x - 3, y - 6, 3, h + 10, '#c04a44');
      rect(ctx, x + w - 6, y - 6, 3, h + 10, '#c04a44');
    } else if (p.style === 'stone') {
      rect(ctx, x, y, w, h, '#8d8776');
      rect(ctx, x, y, w, 5, '#b9b2a0');
      rect(ctx, x, y + 5, w, 3, 'rgba(70,66,54,.35)');
      for (let i = 0; i < w; i += 58) rect(ctx, x + i, y + 8, 1.5, h - 8, 'rgba(60,56,46,.3)');
      // 苔
      for (let i = 0; i < w; i += 22) {
        if (r() > 0.55) rect(ctx, x + i, y - 3, 10 + r() * 12, 4, 'rgba(90,124,58,.75)');
      }
      rect(ctx, x, y + h, w, 6, '#6b6656');
    } else if (p.style === 'roof') {
      // 瓦檐：两端微微上翘
      ctx.beginPath();
      ctx.moveTo(x - 10, y + 2);
      ctx.quadraticCurveTo(x + 4, y - 8, x + 22, y);
      ctx.lineTo(x + w - 22, y);
      ctx.quadraticCurveTo(x + w - 4, y - 8, x + w + 10, y + 2);
      ctx.lineTo(x + w + 10, y + 12);
      ctx.quadraticCurveTo(x + w - 4, y + 6, x + w - 22, y + 12);
      ctx.lineTo(x + 22, y + 12);
      ctx.quadraticCurveTo(x + 4, y + 6, x - 10, y + 12);
      ctx.closePath();
      ctx.fillStyle = '#4a2b2e'; ctx.fill();
      rect(ctx, x - 4, y + 12, w + 8, h - 12, '#332024');
      ctx.strokeStyle = 'rgba(150,120,110,.4)';
      ctx.lineWidth = 1;
      for (let i = 14; i < w; i += 18) {
        ctx.beginPath(); ctx.moveTo(x + i, y + 12); ctx.lineTo(x + i, y + h); ctx.stroke();
      }
      rect(ctx, x + 6, y + 2, w - 12, 3, 'rgba(210,180,160,.45)');
    } else if (p.style === 'rope') {
      // 木板 + 注连绳 + 垂纸
      rect(ctx, x, y, w, h, '#6d4a2c');
      rect(ctx, x, y, w * 0.5, h, '#795333');
      rect(ctx, x, y, w, 4, '#a3764a');
      ctx.fillStyle = '#cbb894';
      for (let i = 0; i < w; i += 24) {
        ctx.beginPath();
        ctx.ellipse(x + i + 12, y + 9, 11, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(120,100,70,.5)';
      ctx.lineWidth = 1;
      for (let i = 0; i < w; i += 24) {
        ctx.beginPath(); ctx.moveTo(x + i + 4, y + 4); ctx.lineTo(x + i + 20, y + 14); ctx.stroke();
      }
      for (let i = 34; i < w - 20; i += 96) shide(ctx, x + i, y + 15, 1, 0.95);
    } else if (p.style === 'mono') {
      rect(ctx, x, y, w, h, '#b3a681');
      rect(ctx, x, y, w, 6, '#d7cba6');
      rect(ctx, x, y + 6, w, 4, 'rgba(80,70,48,.3)');
      for (let i = 0; i < w; i += 74) rect(ctx, x + i, y + 10, 2, h - 10, 'rgba(90,80,58,.35)');
      // 刻纹
      ctx.strokeStyle = 'rgba(110,96,68,.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < w; i += 74) {
        ctx.moveTo(x + i + 30, y + 14); ctx.lineTo(x + i + 30, y + h - 6);
      }
      ctx.stroke();
      rect(ctx, x, y + h, w, 5, '#8a7f5f');
    } else if (p.style === 'grass') {
      rect(ctx, x, y, w, h, '#5b6b3a');
      rect(ctx, x, y, w, 7, '#6e8244');
      // 草簇
      ctx.strokeStyle = '#8fae5c';
      ctx.lineWidth = 2;
      for (let i = 3; i < w; i += 7) {
        const hh = 4 + r() * 9;
        ctx.beginPath(); ctx.moveTo(x + i, y); ctx.lineTo(x + i + (r() - 0.5) * 6, y - hh); ctx.stroke();
      }
      rect(ctx, x, y + h, w, 5, '#43361f');
    } else if (p.style === 'ofuda') {
      ctx.save();
      ctx.globalAlpha = 0.9;
      rect(ctx, x, y, w, h, 'rgba(210,240,232,.22)');
      ctx.strokeStyle = 'rgba(190,232,220,.85)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      rect(ctx, x, y, w, 3, 'rgba(220,250,242,.9)');
      const glow = ctx.createLinearGradient(0, y, 0, y + 40);
      glow.addColorStop(0, 'rgba(160,230,215,.28)');
      glow.addColorStop(1, 'rgba(160,230,215,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x, y, w, 40);
      for (let i = 16; i < w - 10; i += 44) ofudaStrip(ctx, x + i, y + h, 26, 0.6, Math.sin(t * 0.04 + i) * 0.1);
      ctx.restore();
    }
  }

  function drawPlatforms(ctx, map, t) {
    for (const p of map.platforms) drawPlatformShadow(ctx, p);
    for (const p of map.platforms) drawPlatform(ctx, p, t);
  }

  // ============================================================
  // 京都结界
  // ============================================================
  function kyotoSky(ctx, map, cam, t, vw, vh) {
    ctx.fillStyle = grad(ctx, 0, HY.H, [
      [0, '#c2d794'], [0.32, '#93b56d'], [0.62, '#5f8443'], [1, '#2b3d22'],
    ]);
    ctx.fillRect(0, 0, vw, vh);
    // 林间漏光
    const sx = 300 - cam.x * 0.08, sy = 70 - cam.y * 0.05;
    const g = ctx.createRadialGradient(sx, sy, 10, sx, sy, 560);
    g.addColorStop(0, 'rgba(255,248,206,.62)');
    g.addColorStop(0.4, 'rgba(240,240,170,.22)');
    g.addColorStop(1, 'rgba(190,210,130,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, vw, vh);
    if (map.v === 2) {
      // 结界壁：半透明六边网格
      ctx.save();
      ctx.globalAlpha = 0.13 + Math.sin(t * 0.02) * 0.03;
      ctx.strokeStyle = '#bfe9d8';
      ctx.lineWidth = 1;
      const ox = -cam.x * 0.5, oy = -cam.y * 0.5;
      for (let y = -40; y < HY.H; y += 44) {
        for (let x = -40; x < HY.W * 0.8; x += 50) {
          const px = x + ox + ((y / 44) % 2 ? 25 : 0), py = y + oy;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = Math.PI / 3 * i + Math.PI / 6;
            const vx = px + Math.cos(a) * 25, vy = py + Math.sin(a) * 25;
            i ? ctx.lineTo(vx, vy) : ctx.moveTo(vx, vy);
          }
          ctx.closePath(); ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  function kyotoFar(ctx, map, t) {
    // 林间天空：树冠之间露出天光
    const sky = ctx.createLinearGradient(0, 0, 0, 560);
    sky.addColorStop(0, 'rgba(232,246,238,.95)');
    sky.addColorStop(0.3, 'rgba(206,228,196,.62)');
    sky.addColorStop(0.72, 'rgba(158,186,132,.16)');
    sky.addColorStop(1, 'rgba(120,148,92,0)');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, HY.W, 560);

    // 阳光光柱
    const r0 = rng(seedOf(map.id + 'ray'));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const x = 470 + i * 190 + r0() * 40, w0 = 46 + r0() * 26;
      ctx.beginPath();
      ctx.moveTo(x, -30); ctx.lineTo(x + w0, -30);
      ctx.lineTo(x + w0 + 230, HY.GROUND - 60);
      ctx.lineTo(x + 150, HY.GROUND - 60);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,240,184,.085)';
      ctx.fill();
    }
    ctx.restore();

    // 远方雾带：把杉林压进背景，不再像一排竖条
    const fog = ctx.createLinearGradient(0, 260, 0, HY.GROUND);
    fog.addColorStop(0, 'rgba(150,180,120,0)');
    fog.addColorStop(0.55, 'rgba(120,150,96,.18)');
    fog.addColorStop(1, 'rgba(70,94,58,.34)');
    ctx.fillStyle = fog;
    ctx.fillRect(0, 260, HY.W, HY.GROUND - 260);

    // 远处叶墙：大量柔和叶团堆出纵深，避免背景像一块平涂
    const lb = rng(seedOf(map.id + 'leafbg'));
    for (let i = 0; i < 64; i++) {
      const x = lb() * HY.W, y = 40 + lb() * 520;
      const r0 = 50 + lb() * 95;
      const k = y / 620;                       // 越靠下越暗
      ctx.fillStyle = 'rgba(' + Math.round(38 + k * 18 + lb() * 18) + ',' +
        Math.round(72 + k * 22 + lb() * 30) + ',' + Math.round(34 + lb() * 16) + ',' +
        (0.1 + lb() * 0.14).toFixed(2) + ')';
      ctx.beginPath(); ctx.ellipse(x, y, r0, r0 * 0.66, 0, 0, Math.PI * 2); ctx.fill();
    }

    // 杉林：少量粗树干，留出天光
    const r = rng(seedOf(map.id + 'far'));
    for (let i = 0; i < 7; i++) {
      const x = 70 + i * 210 + r() * 46;
      const w = 20 + r() * 22;
      rect(ctx, x, 150, w, HY.GROUND - 140, 'rgba(34,32,20,.55)');
      rect(ctx, x, 150, 3.5, HY.GROUND - 140, 'rgba(150,158,104,.32)');
      rect(ctx, x + w - 3, 150, 3, HY.GROUND - 140, 'rgba(20,24,14,.35)');
    }

    // 树冠：分层叶团压进画面四角与两侧，中间留出天光（参考图）
    const cr = rng(seedOf(map.id + 'crown'));
    const clumps = [
      [-50, 56, 205, 128], [175, -18, 195, 112], [368, -54, 180, 98], [548, -96, 160, 78],
      [700, -108, 130, 62], [860, -100, 150, 72], [1020, -92, 172, 86],
      [1206, -44, 190, 104], [1404, 22, 210, 134],
      [-40, 190, 130, 120], [1478, 200, 132, 124],
    ];
    for (const c of clumps) {
      const x = c[0], y = c[1], rr = c[2], ry = c[3];
      ctx.fillStyle = 'rgba(18,36,18,.94)';
      ctx.beginPath(); ctx.ellipse(x, y, rr, ry, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 11; i++) {
        const a = cr() * Math.PI * 2, d = cr();
        const px = x + Math.cos(a) * rr * 0.62 * d;
        const py = y + Math.sin(a) * ry * 0.5 * d - ry * 0.1;
        const s = rr * (0.13 + cr() * 0.14);
        ctx.fillStyle = 'rgba(' + Math.round(54 + cr() * 30) + ',' +
          Math.round(92 + cr() * 42) + ',' + Math.round(38 + cr() * 24) + ',.82)';
        ctx.beginPath(); ctx.ellipse(px, py, s, s * 0.7, 0, 0, Math.PI * 2); ctx.fill();
      }
      // 朝中间天光的受光叶尖
      for (let i = 0; i < 6; i++) {
        const px = x + (cr() - 0.4) * rr * 1.15;
        const py = y + (cr() - 0.15) * ry * 1.0;
        const s = rr * (0.07 + cr() * 0.08);
        ctx.fillStyle = 'rgba(' + Math.round(160 + cr() * 40) + ',' +
          Math.round(190 + cr() * 40) + ',' + Math.round(96 + cr() * 40) + ',.5)';
        ctx.beginPath(); ctx.ellipse(px, py, s, s * 0.62, 0, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 两侧中段垂下的枝叶，把画面收成参考图的取景框
    const side = [[38, 236, 96, 170], [1402, 262, 104, 186]];
    for (const s of side) {
      const x = s[0], y = s[1], rr = s[2], ry = s[3];
      ctx.fillStyle = 'rgba(16,32,16,.9)';
      ctx.beginPath(); ctx.ellipse(x, y, rr, ry, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 9; i++) {
        const px = x + (cr() - 0.5) * rr * 1.7;
        const py = y + (cr() - 0.5) * ry * 1.7;
        const ss = rr * (0.2 + cr() * 0.2);
        ctx.fillStyle = 'rgba(' + Math.round(40 + cr() * 26) + ',' +
          Math.round(74 + cr() * 34) + ',' + Math.round(32 + cr() * 20) + ',.85)';
        ctx.beginPath(); ctx.ellipse(px, py, ss, ss * 0.78, 0, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 树冠缝隙间漏下的天光
    const mid = ctx.createRadialGradient(760, 90, 10, 760, 90, 430);
    mid.addColorStop(0, 'rgba(255,247,208,.42)');
    mid.addColorStop(1, 'rgba(255,236,168,0)');
    ctx.fillStyle = mid;
    ctx.fillRect(320, 0, 900, 560);
  }

  function kyotoMid(ctx, map, t) {
    const r = rng(seedOf(map.id + 'mid'));
    if (map.v === 1) {
      // 千本鸟居：主景是 world 层的鸟居隧道与石灯笼，中景只留林间雾光
      const mist = ctx.createLinearGradient(0, HY.GROUND - 320, 0, HY.GROUND);
      mist.addColorStop(0, 'rgba(232,240,196,0)');
      mist.addColorStop(1, 'rgba(232,240,196,.20)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, HY.GROUND - 320, HY.W, 320);
    } else if (map.v === 2) {
      // 结界柱与石灯笼，柱身贴满咒符
      for (let i = 0; i < 7; i++) {
        const x = 60 + i * 220;
        rect(ctx, x, HY.GROUND - 256, 22, 256, '#48503f');
        rect(ctx, x, HY.GROUND - 256, 7, 256, '#6b7359');
        rect(ctx, x - 9, HY.GROUND - 268, 40, 15, '#5c6450');
        ofudaStrip(ctx, x + 11, HY.GROUND - 206, 52, 0.85, Math.sin(t * 0.03 + i) * 0.06);
        lantern(ctx, x + 11, HY.GROUND - 292, 0.7, 0.35 + Math.sin(t * 0.05 + i) * 0.15);
      }
    } else if (map.v === 3) {
      // 回廊：木柱 + 横梁 + 成排垂符
      rect(ctx, 0, HY.GROUND - 268, HY.W, 16, '#4a2d1a');
      for (let i = 0; i < 10; i++) {
        const x = 30 + i * 152;
        rect(ctx, x, HY.GROUND - 268, 24, 268, '#5a3a22');
        rect(ctx, x, HY.GROUND - 268, 7, 268, '#7d5331');
        ofudaStrip(ctx, x + 12, HY.GROUND - 210, 58, 0.85, Math.sin(t * 0.028 + i * 0.7) * 0.07);
      }
    } else {
      // 断崖：倾斜倒塌的鸟居与断柱
      for (let i = 0; i < 4; i++) {
        const x = 150 + i * 350 + r() * 60;
        ctx.save();
        ctx.translate(x, HY.GROUND - 30 - r() * 30);
        ctx.rotate(-0.26 - r() * 0.2);
        torii(ctx, 0, 0, 0.82 + r() * 0.2, 0.42);
        ctx.restore();
      }
      for (let i = 0; i < 9; i++) {
        const x = 40 + i * 170 + r() * 50;
        const hh = 90 + r() * 150;
        poly(ctx, [[x, HY.GROUND], [x + 30, HY.GROUND], [x + 23, HY.GROUND - hh], [x + 9, HY.GROUND - hh - 18]], 'rgba(54,52,40,.78)');
        rect(ctx, x + 2, HY.GROUND - hh, 6, hh, 'rgba(96,92,70,.35)');
      }
    }
  }

  // 京都的千本鸟居：正对参道的「一层套一层」隧道
  // 最外层鸟居几乎与整张地图等高同宽，中间一条石阶参道往上收进隧道深处
  function kyotoToriiRow(ctx, map, t) {
    const G = HY.GROUND;
    const cx = 720;                    // 参道中轴（世界坐标）
    const N = 6;                       // 层数
    // 各变体整体大小：外层鸟居顶梁仍在镜头内，保持参考图构图
    const sizes = { 1: 560, 2: 520, 3: 540, 4: 480 };
    const H0 = sizes[map.v] || 560;    // 最外层高度
    const W0 = 1020 * (H0 / 560);      // 最外层柱距随高度等比
    const dy = 56;                     // 每层基座往上收
    const Q = 0.7;                     // 每层高度收缩

    // 隧道内部只轻微压暗，保持明亮日光（只压参道以上，不压前景石铺）
    const dark = ctx.createRadialGradient(cx, G - 150, 30, cx, G - 150, 540);
    dark.addColorStop(0, 'rgba(26,22,14,.32)');
    dark.addColorStop(0.55, 'rgba(26,22,14,.15)');
    dark.addColorStop(1, 'rgba(26,22,14,0)');
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, HY.W, G);

    // 中间往上的石阶参道
    const hLast = H0 * Math.pow(Q, N - 1);
    const yB = G + 2, yF = G - 3 - (N - 1) * dy;
    const halfF = W0 * 0.15, halfB = (W0 / 2) * (hLast / H0) + 6;
    const yy = (q) => yF + (yB - yF) * Math.pow(1 - q, 1.35);
    const hw = (y) => halfF + (halfB - halfF) * ((y - yB) / (yF - yB));

    // 每层鸟居尺寸（供台地与绘制共用）
    const layers = [];
    for (let i = 0; i < N; i++) {
      const h = H0 * Math.pow(Q, i);
      layers.push({
        h, s: h / 168, baseY: G - 3 - i * dy,
        w: W0 * (h / H0), pw: Math.max(5, 17 * (h / 168)),
      });
    }

    // 参道两侧逐级收进的石垣台地：每层鸟居的柱脚都踩在台地上，避免浮空
    for (let i = N - 1; i >= 1; i--) {
      const L = layers[i];
      const inner = hw(L.baseY) - 2;
      const outer = L.w / 2 + L.pw / 2 + 14;
      if (outer - inner < 8) continue;
      const top = L.baseY;
      const bot = i === 1 ? G : layers[i - 1].baseY + 6;
      for (const sign of [-1, 1]) {
        const ax = cx + sign * inner, bx = cx + sign * outer;
        const x0 = Math.min(ax, bx), wid = Math.abs(bx - ax);
        rect(ctx, x0, top, wid, bot - top, '#8f8a75');
        rect(ctx, x0, top, wid, 8, '#b3ac95');
        rect(ctx, x0, top + 8, wid, 4, 'rgba(46,42,30,.22)');
        ctx.strokeStyle = 'rgba(76,72,56,.18)';
        ctx.lineWidth = 1;
        for (let sy = top + 30; sy < bot - 4; sy += 22) {
          ctx.beginPath(); ctx.moveTo(x0, sy); ctx.lineTo(x0 + wid, sy); ctx.stroke();
        }
      }
    }

    // 参道两侧的灌木（参考图：石垣后与鸟居柱脚的茂密植被）
    const br = rng(seedOf(map.id + 'bush'));
    const bush = (bx, by, bw, bh) => {
      ctx.fillStyle = 'rgba(22,40,20,.95)';
      ctx.beginPath(); ctx.ellipse(bx, by - bh * 0.4, bw, bh * 0.62, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 8; i++) {
        const px = bx + (br() - 0.5) * bw * 1.6;
        const py = by - bh * 0.42 + (br() - 0.5) * bh * 0.8;
        const s = bh * (0.2 + br() * 0.2);
        ctx.fillStyle = i % 2 ? 'rgba(58,96,40,.92)' : 'rgba(94,136,56,.78)';
        ctx.beginPath(); ctx.ellipse(px, py, s, s * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      }
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = 'rgba(176,206,104,.34)';
        ctx.beginPath();
        ctx.ellipse(bx + (br() - 0.5) * bw * 1.2, by - bh * 0.68 + (br() - 0.5) * bh * 0.5,
          bh * 0.13, bh * 0.085, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    bush(cx - halfF - 62, G + 4, 104, 84);
    bush(cx - halfF - 196, G + 4, 78, 62);
    bush(cx + halfF + 62, G + 4, 104, 84);
    bush(cx + halfF + 196, G + 4, 78, 62);

    // 参道两侧的石垣与玉垣（参考图：石阶左右各一道矮石墙）
    const wallTop = G - 42;
    stoneFence(ctx, 0, cx - halfF - 4, wallTop, 42);
    stoneFence(ctx, cx + halfF + 4, HY.W, wallTop, 42);

    const M = 16;                      // 台阶数
    for (let k = 0; k < M; k++) {
      const y0 = yy(k / M), y1 = yy((k + 1) / M);
      const w0 = hw(y0), w1 = hw(y1);
      const f = 1 - (k / M) * 0.58;
      const rh = Math.max(2, Math.min(10, (y0 - y1) * 0.42));   // 踢面高度
      // 踏面
      ctx.beginPath();
      ctx.moveTo(cx - w0, y0 - rh); ctx.lineTo(cx + w0, y0 - rh);
      ctx.lineTo(cx + w1, y1); ctx.lineTo(cx - w1, y1);
      ctx.closePath();
      ctx.fillStyle = 'rgb(' + Math.round(146 * f) + ',' + Math.round(139 * f) + ',' + Math.round(118 * f) + ')';
      ctx.fill();
      // 踢面
      rect(ctx, cx - w0, y0 - rh, w0 * 2, rh,
        'rgb(' + Math.round(82 * f) + ',' + Math.round(78 * f) + ',' + Math.round(66 * f) + ')');
      // 踏面前沿亮线
      ctx.strokeStyle = 'rgba(242,236,212,' + (0.62 * f).toFixed(3) + ')';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(cx - w0, y0 - rh); ctx.lineTo(cx + w0, y0 - rh); ctx.stroke();
      // 两侧石缘
      ctx.strokeStyle = 'rgba(72,68,54,' + (0.4 * f).toFixed(3) + ')';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(cx - w0, y0 - rh); ctx.lineTo(cx - w1, y1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + w0, y0 - rh); ctx.lineTo(cx + w1, y1); ctx.stroke();
    }
    // 阶中磨亮的石面
    const worn = ctx.createLinearGradient(0, yB, 0, yF);
    worn.addColorStop(0, 'rgba(235,228,205,.10)');
    worn.addColorStop(1, 'rgba(235,228,205,0)');
    ctx.beginPath();
    ctx.moveTo(cx - halfF * 0.42, yB); ctx.lineTo(cx + halfF * 0.42, yB);
    ctx.lineTo(cx + halfB * 0.42, yF); ctx.lineTo(cx - halfB * 0.42, yF);
    ctx.closePath(); ctx.fillStyle = worn; ctx.fill();

    // 由远及近逐层画，近层门洞自然遮住远层
    for (let i = layers.length - 1; i >= 0; i--) {
      const L = layers[i];
      torii(ctx, cx, L.baseY, L.s, 0.97, {
        dim: i * 0.045,
        w: L.w,
        pw: L.pw,
      });
    }

    // 隧道尽头的暖光
    const glow = ctx.createRadialGradient(cx, yF - 40, 6, cx, yF - 40, 210);
    glow.addColorStop(0, 'rgba(255,216,156,.34)');
    glow.addColorStop(1, 'rgba(255,190,120,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, yF - 40, 210, 0, Math.PI * 2); ctx.fill();

    // 参道前的两座石灯笼（最前景，参考图左右各一）
    stoneLantern(ctx, cx - halfF - 112, G - 4, 1.18);
    stoneLantern(ctx, cx + halfF + 112, G - 4, 1.18);
  }

  function kyotoGround(ctx, map, t) {
    const G = HY.GROUND;
    rect(ctx, 0, G, HY.W, HY.H - G, '#20261a');
    if (map.v === 1) {
      // 石阶参道（明亮石铺，参考图前景）
      for (let y = G; y < HY.H; y += 34) {
        const k = (y - G) / 34;
        rect(ctx, 0, y, HY.W, 31, Math.round(k) % 2 ? '#a49c86' : '#b3ab93');
        rect(ctx, 0, y, HY.W, 4, '#cfc6ab');
        rect(ctx, 0, y + 31, HY.W, 3, 'rgba(48,44,34,.42)');
        for (let x = (k % 2 ? 26 : 60); x < HY.W; x += 96) rect(ctx, x, y, 2, 31, 'rgba(64,60,46,.22)');
      }
      rect(ctx, 0, G - 6, HY.W, 6, '#c3bba0');
      // 苔边
      for (let x = 0; x < HY.W; x += 30) rect(ctx, x, G - 4, 18, 4, 'rgba(96,132,58,.62)');
      // 阳光落在地面的亮斑
      const rs = rng(seedOf(map.id + 'sun'));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 9; i++) {
        const x = 40 + rs() * (HY.W - 80), y = G + 18 + rs() * (HY.H - G - 34);
        const g = ctx.createRadialGradient(x, y, 4, x, y, 96);
        g.addColorStop(0, 'rgba(255,246,196,.26)');
        g.addColorStop(1, 'rgba(255,240,170,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(x, y, 110, 28, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } else if (map.v === 2) {
      rect(ctx, 0, G, HY.W, HY.H - G, '#4a4a3c');
      for (let y = G; y < HY.H; y += 26) {
        rect(ctx, 0, y, HY.W, 24, '#7c7866');
        rect(ctx, 0, y, HY.W, 3, '#96917c');
      }
      rect(ctx, 0, G - 5, HY.W, 5, '#a49d86');
    } else if (map.v === 3) {
      // 木廊地板
      rect(ctx, 0, G, HY.W, HY.H - G, '#3a2618');
      for (let x = 0; x < HY.W; x += 66) {
        rect(ctx, x, G, 60, 44, '#6b462a');
        rect(ctx, x, G, 60, 4, '#8a5c37');
        rect(ctx, x, G + 40, 60, 4, 'rgba(30,18,10,.5)');
      }
      rect(ctx, 0, G - 4, HY.W, 4, '#8a5c37');
      for (let x = 0; x < HY.W; x += 330) {
        rect(ctx, x, G - 120, 22, 120, '#5c3a22');
        rect(ctx, x, G - 120, 6, 120, '#7d5231');
      }
    } else {
      // 断崖岩台
      rect(ctx, 0, G, HY.W, HY.H - G, '#3a3529');
      const r = rng(seedOf(map.id + 'rock'));
      for (let x = -20; x < HY.W + 20; x += 74) {
        const hh = 12 + r() * 22;
        poly(ctx, [[x, G + 2], [x + 20, G - hh * 0.5], [x + 52, G - hh * 0.2], [x + 78, G + 2]], '#5d5741');
        rect(ctx, x, G + 2, 78, HY.H - G, x % 148 ? '#4a4534' : '#443f30');
      }
      rect(ctx, 0, G, HY.W, 5, '#6d6750');
      for (let x = 0; x < HY.W; x += 46) if (r() > 0.5) rect(ctx, x, G - 3, 14, 4, 'rgba(96,128,58,.55)');
    }
  }

  // ============================================================
  // 薨星宫
  // ============================================================
  function hojuSky(ctx, map, cam, t, vw, vh) {
    ctx.fillStyle = grad(ctx, 0, HY.H, [
      [0, '#07070b'], [0.4, '#150e13'], [0.72, '#26141a'], [1, '#0b0709'],
    ]);
    ctx.fillRect(0, 0, vw, vh);
    // 暗红星云
    const gx = 640 - cam.x * 0.05, gy = 120 - cam.y * 0.04;
    const g = ctx.createRadialGradient(gx, gy, 20, gx, gy, 460);
    g.addColorStop(0, 'rgba(150,50,60,.22)');
    g.addColorStop(1, 'rgba(60,10,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, vw, vh);
    // 星点
    const r = rng(seedOf(map.id + 'star'));
    for (let i = 0; i < 70; i++) {
      const x = (r() * vw + cam.x * 0.06) % vw;
      const y = r() * 240;
      ctx.globalAlpha = 0.15 + r() * 0.5;
      rect(ctx, x, y, 1.5, 1.5, '#d9c9d6');
    }
    ctx.globalAlpha = 1;
  }

  function hojuFar(ctx, map, t, cam, px, py) {
    // 环绕通天塔的远处长条瓦房：一圈比一圈高、比一圈小（同样是前半圆）
    const cx = 720 - (1 - (px === undefined ? 0.22 : px)) * cam.x;
    const gy = HY.GROUND - (1 - (py === undefined ? 0.18 : py)) * cam.y;
    const rows = [
      { rx: 245, ry: 84, cy: gy - 234, s: 0.55, n: 8, body: 'rgba(30,19,21,.96)', roof: 'rgba(44,28,31,.97)', win: 'rgba(255,166,90,.16)' },
      { rx: 355, ry: 100, cy: gy - 166, s: 0.72, n: 9, body: 'rgba(35,22,24,.97)', roof: 'rgba(50,32,35,.98)', win: 'rgba(255,170,94,.2)' },
    ];
    for (const row of rows) {
      const N = row.n;
      for (let i = 0; i <= N; i++) {
        const a = 0.04 * Math.PI + Math.PI * 0.92 * (i / N);
        const dep = Math.sin(a);
        const x = cx + Math.cos(a) * row.rx;
        const y = row.cy + dep * row.ry;
        if (x < -280 || x > HY.W + 280) continue;
        const w = (150 + ((i * 53) % 42)) * row.s;
        const h = (64 + ((i * 29) % 14)) * row.s;
        const hw = h * 0.52;
        rect(ctx, x - w / 2, y - hw, w, hw + 2, row.body);
        poly(ctx, [
          [x - w / 2 - 8, y - hw + 1],
          [x + w / 2 + 8, y - hw + 1],
          [x + w / 2 - 2, y - h],
          [x - w / 2 + 2, y - h],
        ], row.roof);
        rect(ctx, x - w / 2 + 2, y - h - 3, w - 4, 3, row.roof);
        if (i % 2 === 0) {
          rect(ctx, x - w / 4 - 4, y - hw * 0.72, 8, 5, row.win);
          rect(ctx, x + w / 4 - 4, y - hw * 0.72, 8, 5, row.win);
        }
      }
    }
  }

  // 环形排列的长条瓦房
  function hojuRingHouse(ctx, x, y, w, h, dep) {
    const far = dep < 0;
    const body = far ? '#1d1517' : '#2a1d1c';
    const lit = far ? '#2b2124' : '#3b2b28';
    const roof = far ? '#322326' : '#402c2e';
    const hw = h * 0.52;
    // 屋身
    rect(ctx, x - w / 2, y - hw, w, hw + 3, body);
    rect(ctx, x - w / 2 + 2, y - hw, w * 0.46, hw, lit);
    // 檐下阴影
    rect(ctx, x - w / 2, y - hw, w, Math.min(8, hw * 0.3), 'rgba(8,5,6,.55)');
    // 屋身立柱
    for (let i = -w / 2 + w / 4; i < w / 2 - 2; i += w / 4) {
      rect(ctx, x + i - 1.5, y - hw + 5, 3, hw - 5, 'rgba(12,8,9,.5)');
    }
    // 两坡瓦面（出檐）
    poly(ctx, [
      [x - w / 2 - 10, y - hw + 1],
      [x + w / 2 + 10, y - hw + 1],
      [x + w / 2 - 2, y - h],
      [x - w / 2 + 2, y - h],
    ], roof);
    // 瓦垄
    ctx.strokeStyle = 'rgba(14,9,11,.4)';
    ctx.lineWidth = 1;
    for (let i = -w / 2 + 8; i < w / 2 - 2; i += 8) {
      ctx.beginPath(); ctx.moveTo(x + i, y - h + 4); ctx.lineTo(x + i + 3, y - hw + 1); ctx.stroke();
    }
    // 正脊 + 檐口亮线
    rect(ctx, x - w / 2 + 2, y - h - 4, w - 4, 5, far ? '#4a2f33' : '#5a3a3d');
    rect(ctx, x - w / 2 + 2, y - h - 4, w - 4, 1.6, 'rgba(220,190,170,.26)');
    rect(ctx, x - w / 2 - 10, y - hw + 1, w + 20, 2, 'rgba(190,150,120,.18)');
    // 窗火
    const n = Math.max(1, Math.round(w / 62));
    for (let i = 0; i < n; i++) {
      const wx = x - w / 2 + (w / (n + 1)) * (i + 1);
      rect(ctx, wx - 6, y - hw * 0.74, 12, 8, 'rgba(255,178,100,.45)');
    }
  }

  // 中央通天塔：顶端在画面外，看不到头；通体为巨木纹理
  function hojuTower(ctx, cx, base, t, map) {
    const topY = -280;
    // 树干收腰轮廓（自下而上：根盘外张 → 腰身收窄 → 上部微扩）
    const K = [[base, 138], [560, 106], [430, 94], [300, 86], [150, 88], [topY, 96]];
    const hwAt = (y) => {
      if (y >= K[0][0]) return K[0][1];
      for (let i = 1; i < K.length; i++) {
        if (y >= K[i][0]) {
          const p = K[i - 1], q = K[i];
          return p[1] + (q[1] - p[1]) * ((p[0] - y) / (p[0] - q[0]));
        }
      }
      return K[K.length - 1][1];
    };

    // 主干
    ctx.beginPath();
    ctx.moveTo(cx - hwAt(topY), topY);
    for (let y = topY; y < base; y += 16) ctx.lineTo(cx - hwAt(y), y);
    ctx.lineTo(cx - hwAt(base), base);
    ctx.lineTo(cx + hwAt(base), base);
    for (let y = base; y > topY; y -= 16) ctx.lineTo(cx + hwAt(y), y);
    ctx.closePath();
    ctx.fillStyle = '#2b2420';
    ctx.fill();

    // 左侧受光面
    ctx.beginPath();
    ctx.moveTo(cx - hwAt(topY), topY);
    for (let y = topY; y <= base; y += 16) ctx.lineTo(cx - hwAt(y), y);
    for (let y = base; y >= topY; y -= 16) ctx.lineTo(cx - hwAt(y) * 0.3, y);
    ctx.closePath();
    ctx.fillStyle = '#3a312a';
    ctx.fill();

    // 右侧背光：柔和的圆柱明暗
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - hwAt(topY), topY);
    for (let y = topY; y < base; y += 16) ctx.lineTo(cx - hwAt(y), y);
    ctx.lineTo(cx - hwAt(base), base);
    ctx.lineTo(cx + hwAt(base), base);
    for (let y = base; y > topY; y -= 16) ctx.lineTo(cx + hwAt(y), y);
    ctx.closePath();
    ctx.clip();
    const cyl = ctx.createLinearGradient(cx - 150, 0, cx + 150, 0);
    cyl.addColorStop(0, 'rgba(255,228,192,.10)');
    cyl.addColorStop(0.3, 'rgba(255,228,192,.03)');
    cyl.addColorStop(0.62, 'rgba(0,0,0,.05)');
    cyl.addColorStop(1, 'rgba(0,0,0,.42)');
    ctx.fillStyle = cyl;
    ctx.fillRect(cx - 160, topY, 320, base - topY);
    ctx.restore();

    // 树皮纵纹
    ctx.strokeStyle = 'rgba(14,10,8,.55)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 11; i++) {
      const f = -0.88 + i * 0.176;
      ctx.beginPath();
      for (let y = topY; y <= base; y += 26) {
        const hw = hwAt(y);
        const x = cx + f * hw * 0.94 + Math.sin(y * 0.011 + i * 1.7) * hw * 0.03;
        if (y === topY) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // 受光边
    ctx.strokeStyle = 'rgba(150,124,96,.22)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(cx - hwAt(topY), topY);
    for (let y = topY; y <= base; y += 16) ctx.lineTo(cx - hwAt(y), y);
    ctx.stroke();

    // 注连绳（四道，随塔身收窄）
    for (let i = 0; i < 4; i++) {
      const yy = base - 140 - i * 150;
      const rx = hwAt(yy) + 8, ry = 9 + i * 1.2;
      // 绳下阴影
      ctx.fillStyle = 'rgba(8,5,4,.4)';
      ctx.beginPath();
      ctx.ellipse(cx, yy + ry * 0.8, rx * 0.98, ry * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      // 绳体
      const g2 = ctx.createLinearGradient(cx, yy - ry, cx, yy + ry);
      g2.addColorStop(0, '#c2ad84');
      g2.addColorStop(0.38, '#a8926a');
      g2.addColorStop(0.82, '#7d6b4c');
      g2.addColorStop(1, '#55462f');
      ctx.fillStyle = g2;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(cx - rx, yy - ry, rx * 2, ry * 2, ry);
      else ctx.rect(cx - rx, yy - ry, rx * 2, ry * 2);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(cx - rx, yy - ry, rx * 2, ry * 2, ry);
      else ctx.rect(cx - rx, yy - ry, rx * 2, ry * 2);
      ctx.clip();
      // 斜向缠绕纹
      ctx.strokeStyle = 'rgba(66,52,34,.5)';
      ctx.lineWidth = 2;
      for (let k = -rx; k < rx; k += 12) {
        ctx.beginPath(); ctx.moveTo(cx + k, yy - ry); ctx.lineTo(cx + k + 7, yy + ry); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,246,214,.24)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cx - rx + 10, yy - ry * 0.45); ctx.lineTo(cx + rx - 10, yy - ry * 0.45); ctx.stroke();
      ctx.restore();
      // 垂纸
      for (let k = -rx + 32; k <= rx - 32; k += 58) shide(ctx, cx + k, yy + ry - 1, 0.95, 0.85);
    }

    // 塔脚暖光
    const g = ctx.createRadialGradient(cx, base - 40, 20, cx, base - 40, 380);
    g.addColorStop(0, 'rgba(255,180,110,.16)');
    g.addColorStop(1, 'rgba(255,150,80,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - 400, base - 420, 800, 460);
  }

  function hojuGround(ctx, map, t) {
    const G = HY.GROUND, cx = 720;

    // 环绕通天塔的长条瓦房：整圈环绕塔身，塔后的半圈被塔挡住，只看得见前半圈
    const houses = [];
    const N = 10, rx0 = 470, ry0 = 120;
    const rs = rng(seedOf(map.id + 'ring'));
    for (let i = 0; i <= N; i++) {
      const a = 0.035 * Math.PI + Math.PI * 0.93 * (i / N);
      const dep = Math.sin(a);                 // 1 = 离镜头最近，弧心在画面前下方
      houses.push({
        x: cx + Math.cos(a) * rx0,
        y: G + 26 - (1 - dep) * ry0,
        dep,
        w: 146 + rs() * 42,
        h: 56 + rs() * 18,
      });
    }
    houses.sort((p, q) => p.y - q.y);

    // 远处铺地：地平线往上收进的一段地面，供环形瓦房落脚
    const farG = ctx.createLinearGradient(0, G - 340, 0, G + 4);
    farG.addColorStop(0, 'rgba(26,20,17,.18)');
    farG.addColorStop(0.45, 'rgba(40,32,26,.66)');
    farG.addColorStop(1, 'rgba(60,50,40,.95)');
    ctx.fillStyle = farG;
    ctx.fillRect(0, G - 340, HY.W, 344);
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = 'rgba(190,164,132,' + (0.012 + i * 0.011).toFixed(3) + ')';
      ctx.fillRect(0, G - 330 + i * 24, HY.W, 1);
    }

    // 更远处的两圈环形瓦房
    hojuFar(ctx, map, t, { x: 0, y: 0 }, 1, 1);

    // 地平线雾带，让远处瓦房退到后面
    const fog = ctx.createLinearGradient(0, G - 96, 0, G + 8);
    fog.addColorStop(0, 'rgba(12,8,9,0)');
    fog.addColorStop(0.7, 'rgba(12,8,9,.4)');
    fog.addColorStop(1, 'rgba(12,8,9,.08)');
    ctx.fillStyle = fog;
    ctx.fillRect(0, G - 96, HY.W, 104);

    // 地面：砖石铺地（近大远小，错缝）
    rect(ctx, 0, G, HY.W, HY.H - G, '#1b1714');
    const rows = [[0, 9, 26], [9, 15, 34], [24, 20, 44], [44, 26, 56]];
    for (let ri = 0; ri < rows.length; ri++) {
      const dy = rows[ri][0], rh = rows[ri][1], bw = rows[ri][2];
      const y = G + dy;
      for (let x = -((ri % 2) * bw * 0.5); x < HY.W; x += bw) {
        rect(ctx, x + 1.5, y + 1, bw - 3, rh - 2, ri % 2 ? '#42382f' : '#3b3129');
        rect(ctx, x + 1.5, y + 1, bw - 3, 1.5, 'rgba(190,164,132,.14)');
        rect(ctx, x + 1.5, y + rh - 2.5, bw - 3, 1.5, 'rgba(0,0,0,.32)');
      }
    }
    rect(ctx, 0, G - 2, HY.W, 3, 'rgba(176,146,116,.22)');

    // 天元之间：头顶悬下的注连绳（在塔之后，被塔身遮住）
    if (map.v === 4) {
      for (let i = 0; i < 3; i++) {
        const y = 40 + i * 82;
        ctx.strokeStyle = '#9c8b6b';
        ctx.lineWidth = 8 - i * 2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.quadraticCurveTo(HY.W / 2, y + 30, HY.W, y);
        ctx.stroke();
        for (let k = 100; k < HY.W; k += 210) shide(ctx, k, y + 10 + i * 2, 1, 0.75);
      }
    }

    hojuTower(ctx, cx, G, t, map);

    // 前半圈瓦房（离镜头最近，压在塔脚之前）
    for (const h of houses) hojuRingHouse(ctx, h.x, h.y, h.w, h.h, h.dep);

    // 各变体的点缀
    if (map.v === 2) {
      for (let i = 0; i < 6; i++) {
        lantern(ctx, 150 + i * 215, G + 56, 1.05, 0.42 + Math.sin(t * 0.05 + i) * 0.18);
      }
    } else if (map.v === 3) {
      // 井中星水
      const g = ctx.createRadialGradient(cx, G + 54, 6, cx, G + 54, 200);
      g.addColorStop(0, 'rgba(140,235,220,.42)');
      g.addColorStop(1, 'rgba(60,150,150,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(cx, G + 56, 200, 22, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  // ============================================================
  // 盘星教
  // ============================================================
  function bouseiSky(ctx, map, cam, t, vw, vh) {
    ctx.fillStyle = grad(ctx, 0, HY.H, [
      [0, '#f3ead2'], [0.35, '#e4d5b4'], [0.7, '#cdbd96'], [1, '#9c916f'],
    ]);
    ctx.fillRect(0, 0, vw, vh);
    // 远山
    ctx.fillStyle = 'rgba(120,130,96,.5)';
    ctx.beginPath();
    ctx.moveTo(0, 300);
    for (let x = 0; x <= vw; x += 80) ctx.lineTo(x, 300 - Math.sin(x * 0.006 + cam.x * 0.001) * 46 - 30);
    ctx.lineTo(vw, vh); ctx.lineTo(0, vh);
    ctx.closePath(); ctx.fill();
    // 光柱（屏幕空间，随镜头轻微位移）
    const beams = map.v === 2 ? 6 : 3;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < beams; i++) {
      const bx = (i * 260 + 120 - cam.x * 0.25) % (vw + 260) - 100;
      const bw = 60 + (i % 3) * 34;
      const g = ctx.createLinearGradient(bx, 0, bx + bw, vh);
      const a = (map.v === 2 ? 0.2 : 0.12) * (0.7 + Math.sin(t * 0.01 + i) * 0.3);
      g.addColorStop(0, 'rgba(255,246,210,' + a + ')');
      g.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(bx, 0); ctx.lineTo(bx + bw, 0);
      ctx.lineTo(bx + bw + 140, vh); ctx.lineTo(bx + 40, vh);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function bouseiFar(ctx, map, t) {
    const r = rng(seedOf(map.id + 'mono'));
    if (map.v === 4) {
      // 后山庭：树影
      for (let i = 0; i < 12; i++) {
        const x = 40 + i * 130 + r() * 40;
        rect(ctx, x, 330, 16 + r() * 8, 260, 'rgba(74,66,44,.85)');
        ctx.fillStyle = 'rgba(86,104,58,.85)';
        ctx.beginPath(); ctx.ellipse(x + 8, 300 + r() * 40, 76, 46, 0, 0, Math.PI * 2); ctx.fill();
      }
      // 远山草地
      ctx.fillStyle = 'rgba(110,138,70,.7)';
      ctx.beginPath();
      ctx.moveTo(0, HY.GROUND - 40);
      for (let x = 0; x <= HY.W; x += 100) ctx.lineTo(x, HY.GROUND - 40 - Math.sin(x * 0.008) * 26);
      ctx.lineTo(HY.W, HY.GROUND); ctx.lineTo(0, HY.GROUND);
      ctx.closePath(); ctx.fill();
    } else if (map.v !== 2) {
      // 巨石列（远景一排，高度整齐划一）；光柱广场不铺远景柱，只保留中景一排
      for (let i = 0; i < 15; i++) {
        const x = 40 + i * 96 + r() * 30;
        monolith(ctx, x, HY.GROUND - 20, 52, 300, r());
      }
    }
  }

  function bouseiMid(ctx, map, t) {
    const r = rng(seedOf(map.id + 'pillars'));
    if (map.v === 1) {
      // 两侧列柱 + 长影
      for (let i = 0; i < 7; i++) {
        const x = 30 + i * 210;
        monolith(ctx, x, HY.GROUND - 10, 62, 330, 0.4);
        // 影子
        ctx.save(); ctx.globalAlpha = 0.22; ctx.fillStyle = '#4a4028';
        poly(ctx, [[x - 26, HY.GROUND], [x + 26, HY.GROUND], [x + 150, HY.GROUND + 30], [x + 96, HY.GROUND + 30]], '#4a4028');
        ctx.restore();
      }
    } else if (map.v === 2) {
      // 光柱广场：一排等比排列、等高的长方形石柱
      const N = 8, gap = HY.W / N, pw = 58, ph = 300;
      const baseY = HY.GROUND - 4;
      for (let i = 0; i < N; i++) {
        const x = Math.round(gap * (i + 0.5));
        // 柱身落地投影
        ctx.fillStyle = 'rgba(74,64,42,.18)';
        ctx.beginPath(); ctx.ellipse(x + 16, baseY + 4, pw * 0.95, 7, 0, 0, Math.PI * 2); ctx.fill();
        // 柱身（受光面 / 背光面 / 柱头 / 柱础）
        rect(ctx, x - pw / 2, baseY - ph, pw, ph, '#a89a72');
        rect(ctx, x - pw / 2, baseY - ph, pw * 0.34, ph, '#d6c9a2');
        rect(ctx, x + pw / 2 - pw * 0.22, baseY - ph, pw * 0.22, ph, 'rgba(96,84,58,.28)');
        rect(ctx, x - pw / 2, baseY - ph, pw, 10, '#e0d4ac');
        rect(ctx, x - pw / 2, baseY - 9, pw, 9, '#8f8360');
        rect(ctx, x - pw / 2, baseY - ph * 0.62, pw, 2.5, 'rgba(104,92,64,.35)');
      }
    } else if (map.v === 3) {
      // 内殿列柱 + 石像
      for (let i = 0; i < 8; i++) {
        const x = 20 + i * 190;
        monolith(ctx, x, HY.GROUND - 30, 70, 340, 0.5);
      }
      // 中央石像
      const cx = 720;
      rect(ctx, cx - 46, HY.GROUND - 150, 92, 150, '#b7aa86');
      rect(ctx, cx - 46, HY.GROUND - 150, 28, 150, '#cdc1a0');
      ctx.fillStyle = '#b7aa86';
      ctx.beginPath(); ctx.arc(cx, HY.GROUND - 168, 30, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(90,80,58,.5)';
      ctx.beginPath(); ctx.arc(cx, HY.GROUND - 168, 30, Math.PI * 0.15, Math.PI * 0.85); ctx.fill();
    } else {
      // 草坡 + 几根等高残柱
      for (let i = 0; i < 4; i++) {
        const x = 180 + i * 330 + r() * 60;
        monolith(ctx, x, HY.GROUND - 30, 46, 180, 0.7);
      }
      ctx.fillStyle = 'rgba(104,132,66,.85)';
      for (let i = 0; i < 22; i++) {
        const x = r() * HY.W, y = HY.GROUND + 6 + r() * 60;
        ctx.beginPath(); ctx.ellipse(x, y, 30 + r() * 30, 6 + r() * 5, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function bouseiGround(ctx, map, t) {
    const G = HY.GROUND;
    if (map.v === 1 || map.v === 2) {
      rect(ctx, 0, G, HY.W, HY.H - G, '#8d8266');
      for (let y = G; y < HY.H; y += 44) {
        for (let x = -((y / 44) % 2) * 60; x < HY.W; x += 120) {
          rect(ctx, x + 2, y + 2, 116, 40, ((x + y) / 44) % 2 ? '#c3b795' : '#bcb08e');
          rect(ctx, x + 2, y + 2, 116, 3, '#d8cdaa');
        }
      }
      rect(ctx, 0, G - 5, HY.W, 5, '#d2c6a2');
      ctx.strokeStyle = 'rgba(120,108,78,.35)';
      ctx.lineWidth = 2;
      for (let x = 40; x < HY.W; x += 300) {
        ctx.beginPath(); ctx.moveTo(x, G + 8); ctx.lineTo(x + 120, HY.H); ctx.stroke();
      }
    } else if (map.v === 3) {
      rect(ctx, 0, G, HY.W, HY.H - G, '#9a8d6c');
      for (let x = 0; x < HY.W; x += 154) {
        rect(ctx, x, G, 150, HY.H - G, x % 308 ? '#b9ac87' : '#b0a37e');
        rect(ctx, x, G, 150, 4, '#d0c39c');
      }
      rect(ctx, 0, G - 6, HY.W, 6, '#cabd96');
    } else {
      // 后山庭：草地
      rect(ctx, 0, G, HY.W, HY.H - G, '#3f5426');
      rect(ctx, 0, G, HY.W, 10, '#6b8a3c');
      const r = rng(seedOf(map.id + 'grass'));
      for (let i = 0; i < 260; i++) {
        const x = r() * HY.W, y = G + 4 + r() * 90;
        ctx.strokeStyle = r() > 0.5 ? 'rgba(140,176,86,.7)' : 'rgba(96,132,56,.7)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - 0.5) * 8, y - 6 - r() * 10); ctx.stroke();
      }
      // 小花
      for (let i = 0; i < 26; i++) {
        const x = r() * HY.W, y = G + 6 + r() * 70;
        rect(ctx, x, y, 3, 3, r() > 0.5 ? '#f0e6a8' : '#e8c2c8');
      }
      rect(ctx, 0, G - 4, HY.W, 4, '#7d9c46');
    }
  }

  // ---------- 近景（世界层，1:1） ----------
  function drawNearProps(ctx, map, t) {
    const G = HY.GROUND;
    if (map.theme === 'kyoto') {
      const r = rng(seedOf(map.id + 'near'));
      for (let i = 0; i < 10; i++) {
        const x = 60 + i * 150 + r() * 40;
        // 前景草
        ctx.strokeStyle = 'rgba(60,86,38,.85)';
        ctx.lineWidth = 3;
        for (let k = 0; k < 4; k++) {
          ctx.beginPath(); ctx.moveTo(x + k * 5, G + 46); ctx.lineTo(x + k * 5 + 6, G + 20 - r() * 12); ctx.stroke();
        }
      }
      if (map.v === 3) {
        // 回廊横梁与垂符
        rect(ctx, 0, 30, HY.W, 20, '#4a2d1a');
        for (let x = 40; x < HY.W; x += 88) ofudaStrip(ctx, x, 50, 74, 0.9, Math.sin(t * 0.03 + x * 0.01) * 0.05);
      }
    } else if (map.theme === 'hoju') {
      if (map.v === 1) {
        // 地面暖灯
        for (let i = 0; i < 7; i++) lantern(ctx, 90 + i * 210, G - 42, 1, 0.55 + Math.sin(t * 0.04 + i) * 0.2);
      } else if (map.v === 2) {
        for (let i = 0; i < 6; i++) lantern(ctx, 150 + i * 240, G - 60, 0.9, 0.5 + Math.sin(t * 0.05 + i) * 0.25);
      }
    } else {
      if (map.v === 1) {
        // 落尘光斑
        const r = rng(seedOf(map.id + 'dust'));
        for (let i = 0; i < 30; i++) {
          const x = (r() * HY.W + t * 6) % HY.W, y = 120 + r() * 420;
          ctx.globalAlpha = 0.2 + r() * 0.4;
          rect(ctx, x, y, 2, 2, '#fff6d8');
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  // ============================================================
  // 场景总入口
  // ============================================================
  // 战斗低画质缓存当前地图的静态层。编辑器仍直接绘制，方便即时修改地图。
  let battleLayerMap = null;
  let battleLayers = {};
  function drawBattleMapLayer(ctx, map, name, paint) {
    if (battleLayerMap !== map) {
      battleLayerMap = map;
      battleLayers = {};
    }
    let layer = battleLayers[name];
    const pad = 96;
    if (!layer) {
      layer = document.createElement('canvas');
      layer.width = HY.W + pad * 2;
      layer.height = HY.H + pad * 2;
      const target = layer.getContext('2d');
      if (!target) { paint(ctx); return; }
      target.translate(pad, pad);
      paint(target);
      battleLayers[name] = layer;
    }
    ctx.drawImage(layer, -pad, -pad);
  }
  function drawScene(ctx, map, cam, t, view) {
    const th = map.theme;
    const vw = (view && view.w) || HY.VW;
    const vh = (view && view.h) || HY.VH;
    // 天空（屏幕空间）
    if (th === 'kyoto') kyotoSky(ctx, map, cam, t, vw, vh);
    else if (th === 'hoju') hojuSky(ctx, map, cam, t, vw, vh);
    else bouseiSky(ctx, map, cam, t, vw, vh);

    // 远景
    ctx.save();
    ctx.translate(-cam.x * 0.22, -cam.y * 0.18);
    if (view && view.cacheStatic && th !== 'hoju') {
      drawBattleMapLayer(ctx, map, 'far', target => {
        if (th === 'kyoto') kyotoFar(target, map, 0);
        else bouseiFar(target, map, 0);
      });
    } else if (th === 'kyoto') kyotoFar(ctx, map, t);
    else if (th === 'bousei') bouseiFar(ctx, map, t);
    ctx.restore();

    // 中景（只做横向视差；纵向与地面同步，保证建筑踩住地平线不会陷进地面）
    ctx.save();
    ctx.translate(-cam.x * 0.55, -cam.y);
    if (th === 'kyoto') kyotoMid(ctx, map, t);
    else if (th === 'bousei') bouseiMid(ctx, map, t);
    ctx.restore();

    // 世界层（1:1）
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    const drawGround = target => {
      if (th === 'kyoto') {
        kyotoGround(target, map, t);
        kyotoToriiRow(target, map, t);
      } else if (th === 'hoju') hojuGround(target, map, t);
      else bouseiGround(target, map, t);
    };
    if (view && view.cacheStatic) drawBattleMapLayer(ctx, map, 'ground', drawGround);
    else drawGround(ctx);
    drawPlatforms(ctx, map, t);
    drawNearProps(ctx, map, t);
    ctx.restore();

    // 暗角
    const v = ctx.createRadialGradient(vw / 2, vh * 0.48, vh * 0.42, vw / 2, vh * 0.48, vh * 1.05);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, th === 'bousei' ? 'rgba(70,56,30,.42)' : th === 'kyoto' ? 'rgba(20,26,12,.24)' : 'rgba(0,0,0,.5)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, vw, vh);
  }

  // ---------- 编辑器辅助：选中框 ----------
  function drawPlatformGizmo(ctx, p, cam) {
    const st = HY_STYLE[p.style] || HY_STYLE.stone;
    const h = p.h || st.h;
    ctx.save();
    ctx.strokeStyle = 'rgba(120,240,210,.95)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(p.x - cam.x - 2, p.y - cam.y - 8, p.w + 4, h + 12);
    ctx.setLineDash([]);
    // 左右拉伸手柄 + 底边粗细手柄
    ctx.fillStyle = 'rgba(120,240,210,.95)';
    ctx.fillRect(p.x - cam.x - 6, p.y - cam.y + h / 2 - 12, 6, 24);
    ctx.fillRect(p.x + p.w - cam.x, p.y - cam.y + h / 2 - 12, 6, 24);
    ctx.fillRect(p.x - cam.x + p.w / 2 - 14, p.y - cam.y + h, 28, 5);
    // 长度标签
    ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(8,20,18,.8)';
    const label = Math.round(p.w) + 'px · ' + st.name;
    const tw = ctx.measureText(label).width + 12;
    ctx.fillRect(p.x - cam.x + p.w / 2 - tw / 2, p.y - cam.y - 26, tw, 16);
    ctx.fillStyle = '#9ff0da';
    ctx.fillText(label, p.x - cam.x + p.w / 2, p.y - cam.y - 14);
    ctx.restore();
  }

  global.HuaiyuMaps = {
    HY, HY_STYLE, MAPS,
    drawScene, drawPlatforms, drawPlatform, drawPlatformGizmo,
    seedOf, rng,
  };
})(window);

/* ============================== ③ 剧情运行时（原 huaiyu-story.js） ============================== */
/* ============================================================
   怀玉篇 · 剧情运行时（五条悟路线 v1）
   ------------------------------------------------------------
   独立文件：不改 game.js 的战斗逻辑，只在「篇章选择 → 怀玉篇」时接进来。
     · 命运轮盘 —— 设计稿 B1 扇形轮盘（三格，当前只开「悟」）
     · 对白     —— 设计稿 A1 经典黑条（姓名梯形牌 + 21px 台词 + 翻页箭头）
     · 战斗     —— 占位（底图为 huaiyu-maps 的两张地图，已去掉所有平台）
     · 判定     —— B1 扇形（觉醒 2 / 未觉醒 1）
     · 结局     —— 停在结局卡，玩家手动返回主界面
   曝光给外部的接口：window.HuaiyuStory.start() / .close()
   ============================================================ */
(function (global) {
  'use strict';

  var SW = 960, SH = 540;

  /* ---------------- 立绘表 ---------------- */
  // side: 'r' = 主角位（永远在右），'l' = 对手位（在左）
  var CAST = {
    '五条悟': { img: 'npc/gaozhuan-wutiaowu.png', side: 'r', color: '#8fc9ff' },
    '夏油杰': { img: 'npc/gaozhuan-xiayoujie.png', side: 'l', color: '#c8a0ff' },
    '天内理子':   { img: 'npc/tianneilizi.png',   side: 'l', color: '#ffc9dd' },
    '黑井美里':   { img: 'npc/heijing-meili.png',   side: 'l', color: '#ffdfa6' },
    '伏黑甚尔':   { img: 'npc/fuhei-shener.png',   side: 'l', color: '#e8e8f0' }
  };

  /* ---------------- 剧本：A0 高专结界 ---------------- */
  // 每句：['说话人', '台词', 'CG 路径（可选）', '换景路径（可选）']
  // 带 CG 的句子会全屏盖住场景与立绘，只留底部对话条 —— 关键帧用。
  // 第四项填了就当场换背景（同一段对白里从高专切到盘星教这类转场）。
  function toLine(p) { return { who: p[0], text: p[1], cg: p[2] || null, bg: p[3] || null }; }

  // A0_HEAD 停在「解开无下限术式」这一句：这里插一个「察觉 / 未察觉」的分支轮盘。
  var A0_HEAD = [
    ['旁白',       '护卫第三日，15:00'],
    ['旁白',       '悬赏结束四小时后，一行人终于踏进高专结界内。'],
    ['夏油杰', '已经到高专结界内部了，大家辛苦了。'],
    ['天内理子',   '哎……这下就能安心了吧？'],
    ['黑井美里',   '是啊。'],
    ['夏油杰', '悟，真的辛苦你了。'],
    ['五条悟', '哼，我再也不要照顾小鬼了。'],
    ['旁白',       '说罢，五条悟松了口气，解开了那三日里一刻未停的无下限术式——']
  ].map(toLine);

  // 未察觉（80%）：照原本剧本，长刀贯穿胸口
  var A0_TAIL = [
    ['旁白',       '下一瞬，一柄长刀自背后贯穿了他的胸口。', 'bg/HY01.jpg'],
    ['夏油杰', '……这不可能，这里可是高专结界的内部啊！'],
    ['五条悟', '我们是不是……在哪儿见过？'],
    ['伏黑甚尔',   '别在意，我也和你一样，记不住男人的名字。'],
    ['旁白',       '同一时间，夏油杰的咒灵已抢先扑上，将来人整个吞入腹中。', 'bg/HY02.jpg'],
    ['夏油杰', '悟！'],
    ['五条悟', '没问题。虽然术式没赶上，但我避开了内脏，还用咒力强化了身体，没让刀划动。'],
    ['五条悟', '就像用别针穿过毛衣一样，真的没问题。'],
    ['五条悟', '优先保护天内，我来对付他。杰，你们先去天元大人那里。'],
    ['夏油杰', '……千万别大意。我们走吧。'],
    ['五条悟', '你当我是谁啊！'],
    ['旁白',       '咒灵被自内而外劈开，伏黑甚尔挣脱而出，扫了一眼空无一人的身后。'],
    ['伏黑甚尔',   '星浆体不在啊。本想靠刚才那下解决掉你的……我也生疏了。'],
    ['五条悟', '天内理子的悬赏已经取消了，蠢货。'],
    ['伏黑甚尔',   '是我取消的。'],
    ['伏黑甚尔',   '对付你这种没有破绽的家伙，就得有缓有急，给你伪造出好几个假终点。'],
    ['伏黑甚尔',   '悬赏要是没有时限，你到最后都不会解除术式吧。'],
    ['五条悟', '……啊，这样。'],
    // —— 袭击之后，悟试着用钱把这单生意买下来 ——
    ['五条悟', '说起来 —— 你到底图什么？'],
    ['伏黑甚尔',   '嘛，最近有手头有点紧，三千万。预付一半，事成结清。'],
    ['五条悟', '……那我出双倍？'],
    ['伏黑甚尔',   '（他没有立刻回答，只是把刀在手里转了半圈。）']
  ].map(toLine);

  /* ---- 夏油杰线 · 高专结界 ----
     对白与五条悟开局一致，唯一区别：没有「察觉」转盘，悟解开无下限后直接被刺。
     停在「优先保护天内，我来对付他。杰，你们先去天元大人那里。」这一句，之后接去留抉择。
     A0_HEAD 原样复用；A0_TAIL 取前 9 句（索引 0~8，最后一句正是「优先保护天内…」）。 */
  var G0_TAIL = A0_TAIL.slice(0, 9);

  // 夏油杰线 · 去留抉择「携手共战」：悟让他先走，杰选择留下并肩作战
  var G_STAY = [
    ['五条悟', '喂喂，你没听见吗？带天内先走啊，杰。'],
    ['夏油杰', '少逞强了，悟，这家伙能悄无声息的潜入结界，放着你一个人应付太危险了。'],
    ['五条悟', '哈？你这是在小瞧我吗？'],
    ['夏油杰', '只是不想失去最强的搭档而已。咒灵，把那个人吐出来！'],
    ['夏油杰', '悟，并肩作战吧。']
  ].map(toLine);

  // 收买失败（9/10）：暴君的尊严不容践踏
  var A2_REFUSE = [
    ['伏黑甚尔',   '钱是好东西。不过杀掉「最强」这件事，我不打算卖给第二个人。'],
    ['旁白',       '六眼里，没有半点咒力的流动……'],
    ['旁白',       '五条悟　VS　伏黑甚尔']
  ].map(toLine);

  // 收买成功（1/10）：收刀走人，这一战不必打。CG（鸟居长廊）只在中间两句上挂
  var A2_ACCEPT = [
    ['旁白',       '甚尔思索良久，最终还是将刀收回鞘中。'],
    ['五条悟', '（他一番摸索，不知从哪里掏出来一大堆黑卡，让伏黑甚尔看得目瞪口呆。）', 'bg/HY05.jpg'],
    ['五条悟', '爽快，咒术师人手不足，要是有兴趣跳槽的话可以找我。', 'bg/HY05.jpg'],
    ['伏黑甚尔',   '……真的假的？', 'bg/HY05.jpg'],
    ['五条悟', '真的，真得不能再真了。','bg/HY05.jpg'],
    ['伏黑甚尔',   '我……考虑考虑吧。'],
    ['旁白',       '暴君接过沉甸甸的一叠黑卡，转身走进鸟居的阴影里，消失不见'],
    ['旁白',       '最强以最强的手段，守护了这个夏天。']
  ].map(toLine);

  // 察觉到杀气（20%）：让开突刺，改由杰护着理子撤离，悟独自接下这一战
  var A1_DODGE = [
    ['旁白',       '杀气比刀更快。五条悟在刀尖抵达前半寸，侧身让了开去。', 'bg/HY03.jpg'],
    ['伏黑甚尔',   '……哦。'],
    ['旁白',       '一瞬的错位里，夏油杰的咒灵已经从侧面扑上，把来人逼退了三步。'],
    ['五条悟', '杰。'],
    ['夏油杰', '我知道。'],
    ['五条悟', '这里交给我，你带天内和黑井先走。'],
    ['夏油杰', '……你可别死啊。'],
    ['五条悟', '你当我是谁啊！'],
    ['旁白',       '结界里的空气静了一瞬 —— 最强的术式，终于完全展开。']
  ].map(toLine);

  // 五条悟线 · 高专结界战斗胜利之后：暴君认输（高专结界）
  var E1_WIN_A = [
    ['旁白',       '伏黑甚尔被「苍」按进碎裂的石阶里，天逆鉾脱手滚落。'],
    ['伏黑甚尔',   '连术式都用不了的猴子，输给被上天眷顾的小鬼，也没什么好抱怨的。', 'bg/HY04.jpg'],
    ['五条悟', '少来。你差点就赢了呢。', 'bg/HY04.jpg'],
    ['伏黑甚尔',   '是「差点」啊。……真没劲。', 'bg/HY04.jpg'],
    ['旁白',       '暴君之刃，终究没能突破无限。']
  ].map(toLine);

  // 接着转到薨星宫：理子自己做出选择
  var E1_WIN_B = [
    ['旁白',       '薨星宫本殿前。'],
    ['夏油杰', '小理子，不管你做了什么选择，我们都会保障你的未来。'],
    ['夏油杰', '不想同化，就和黑井小姐一道回家。'],
    ['五条悟', '杰，大道理就免了。'],
    ['五条悟', '喂，星浆体。你自己说——想走，还是想留。'],
    ['天内理子',   '……我本来以为，悲伤和寂寞总有一天会冲淡，所以怎样都不要紧。'],
    ['天内理子',   '可是……我果然还是想跟大家相处久一点。想去更多地方，看各式各样的景色。'],
    ['五条悟', '那就不同化。'],
    ['夏油杰', '……嗯。'],
    ['夏油杰', '（伸手）回去吧，小理子。'],
    ['天内理子',   '……嗯！'],
    ['五条悟', '上层那边怎么办？'],
    ['夏油杰', '总会有办法的。'],
    ['五条悟', '毕竟我们是最强的。']
  ].map(toLine);

  // 最后两句回到结界之外：蝉声、夏天
  var E1_WIN_C = [
    ['旁白',       '结界外蝉声没完没了，像所有还会再来的夏天。'],
    ['旁白',       '那一天，没有人成为「最强」，也没有人成为「最恶」。']
  ].map(toLine);

  // 觉醒之后：反转术式开花 → 盘星教 → 再战（judge 转盘「觉醒」成功后进这里）
  // 前五句还在高专结界（他倒下的地方），「盘星教。」那一句当场换景到长廊。
  var AWAKEN = [
    ['旁白',       '天逆鉾强制解除了术式。', 'bg/HY13.jpg'],
    ['五条悟', '（颈、胸、腿传来剧痛，最后是额头。）', 'bg/HY13.jpg'],
    ['旁白',       '他没有再试图反击。', 'bg/HY13.jpg'],
    ['旁白',       '原本要打出去的咒力，全部调了回来，一寸一寸修补自己。', 'bg/HY13.jpg'],
    ['旁白',       '负与负相撞，生出了正。', 'bg/HY14.jpg'],
    ['旁白',       '盘星教。', null, 'bg/panxing-changlang.jpg'],
    ['旁白',       '尸体已经交付，酬金已经收下，任务本该圆满完成 ……'],
    ['伏黑甚尔',   '……真的假的。', 'bg/HY07.jpg'],
    ['旁白',       '暴君亲手葬送掉的最强亡灵，出现在林道的尽头。', 'bg/HY08.jpg'],
    ['五条悟', '真得不能再真了，活蹦乱跳呢！', 'bg/HY09.jpg'],
    ['伏黑甚尔',   '反转术式？'],
    ['五条悟', '正解！'],
    ['五条悟', '说起来，你的败因有两个——没把我的脑袋砍下来。'],
    ['五条悟', '以及扎我的脑袋时，没用那个咒具。'],
    ['伏黑甚尔',   '败因？胜负才要刚刚开始吧？'],
    ['五条悟', '啊——？是吗，说得也是……或许吧！！', 'bg/HY10.jpg'],
    ['旁白',       '他本该说一句「我可不白干」，然后转身走掉。'],
    ['旁白',       '可咒术界的顶点就站在眼前。想把它踩碎，想给自己一个交代。'],
    ['旁白',       '这一瞬，术师杀手违背了自己活到现在的本能。']
  ].map(toLine);

  // 再战打赢甚尔之后：最强诞生 → 盘星教本部（悟 vs 杰 的分歧起点）
  var VICTORY2 = [
    ['五条悟', '抱歉，天内。我现在并没有为你而愤怒。'],
    ['五条悟', '我不恨任何人。现在只是纯粹地觉得，这个世界无比惬意。'],
    ['五条悟', '天上天下，', 'bg/HY06.jpg'],
    ['五条悟', '唯我独尊。', 'bg/HY06.jpg'],
    ['五条悟', '有什么遗言吗？', 'bg/HY12.jpg'],
    ['伏黑甚尔',   '……没什么。', 'bg/HY12.jpg'],
    ['伏黑甚尔',   '（他顿了顿。）', 'bg/HY12.jpg'],
    ['伏黑甚尔',   '啊，对了。两三年后，我的孩子会被卖到禅院家。', 'bg/HY12.jpg'],
    ['伏黑甚尔',   '随你处置吧。', 'bg/HY12.jpg']
  ].map(toLine);

  // 玉折路线的最后一程：盘星教本部 → 站在掌声里 → 结局（BGM 换成《玉折》）
  var VICTORY2B = [
    ['旁白',       '盘星教本部。', null, 'bg/panxingjiao.jpg'],
    ['旁白',       '五条悟抱着天内理子，站在掌声里，等了很久。', 'bg/HY11.jpg'],
    ['夏油杰', '……发生什么了？'],
    ['五条悟', '你来得很慢。'],
    ['五条悟', '这些家伙，杀吗？'],
    ['夏油杰', '不用了。没有意义。'],
    ['五条悟', '意义啊……那种东西，真的重要吗？'],
    ['夏油杰', '重要……'],
    ['五条悟', '是吗。'],
    ['旁白',       '那之后，无下限术式再也不会中断了。'],
    ['旁白',       '什么也靠近不了他了。'],
    ['旁白',       '后来，这一天被记作「最强」诞生的日子。'],
    ['旁白',       '没有人再提起，它本来该是什么日子。']
  ].map(toLine);

  // 觉醒了、还是输了：再战伏黑甚尔失败 → 暴君的胜利（E4）之前的一段
  var LOSE2 = [
    ['五条悟',   '……哈。真难看啊，我。'],
    ['伏黑甚尔', '还能说话？命真硬，但这次我不会再给你机会了。'],
    ['五条悟',   '我明明……已经摸到那个境界了……咒力的核心……'],
    ['伏黑甚尔', '听起来挺了不起。'],
    ['伏黑甚尔', '觉醒的无下限使用者，说不定是当世最强的术师呢。'],
    ['五条悟',   '是啊。了不起到……还是输给了一个连咒力都没有的男人……'],
    ['五条悟',   '……杰。我好像……搞砸了……'],
    ['旁白',     '暴君之刃，再次贯穿了最强的头颅。'],
    ['旁白',     '咒术师乃至咒术界的顶点，被一个无咒力者踩在脚下。'],
    ['旁白',     '可他杀死了神，却杀不死“需要神”这件事。'],
    ['旁白',     '世界照旧仰望着高处，只是换了一个人站在那里。']
  ].map(toLine);

  /* ---------------- 转盘配置（B1 扇形） ---------------- */
  var WHEELS = {
    fate: {
      title: '命 运 轮 盘', sub: '不 可 重 摇 · 一 次 定 局',
      sectors: [
        { key: 'gojo', label: '悟', weight: '', a0: -150, a1: -30, fill: '#28425e', on: true },
        { key: 'geto', label: '杰', weight: '锁 定', a0: -30, a1: 90, fill: '#3a2c55', on: false },
        { key: 'toji', label: '甚', weight: '锁 定', a0: 90, a1: 210, fill: '#3a2328', on: false }
      ],
      pick: function () { return 0; },
      odds: [1, 0, 0],
      result: { gojo: ['悟', '五条悟'], geto: ['杰', '夏油杰'] },
      route: { gojo: 'a0', geto: 'g0' },
      idle: '按中间「转」开始'
    },
    judge: {
      title: '绝 境 反 转', sub: '反 转 术 式 · 觉 醒 判 定',
      sectors: [
        // 扇区大小 = 真实概率：觉醒 3/4（270°）· 未觉醒 1/4（90°）
        { key: 'awake', label: '觉 醒', weight: '', a0: -180, a1: 90, fill: '#28425e', on: true },
        { key: 'none', label: '未觉醒', weight: '', a0: 90, a1: 180, fill: '#3d2430', on: true }
      ],
      pick: function () { return Math.random() < 3 / 4 ? 0 : 1; },
      odds: [0.75, 0.25],
      result: { awake: ['觉 醒', '反转术式'], none: ['未 觉 醒', '术式沉默'] },
      idle: '按中间「转」判定'
    },
    // 悟是否察觉到背后的杀气：80% 未察觉（照原剧本被刺穿），20% 察觉（让开突刺）
    dodge: {
      title: '一 瞬 之 差', sub: '六 眼 · 察 觉 判 定',
      sectors: [
        { key: 'miss', label: '未察觉', weight: '', a0: -234, a1: 54, fill: '#2b2740', on: true },
        { key: 'dodge', label: '察 觉', weight: '', a0: 54, a1: 126, fill: '#28425e', on: true }
      ],
      pick: function () { return Math.random() < 0.8 ? 0 : 1; },
      odds: [0.8, 0.2],
      result: { miss: ['未 察 觉', '六眼失察'], dodge: ['察 觉', '一瞬之差'] },
      idle: '按中间「转」判定'
    },
    // 袭击之后用钱买下这单生意：失败 9/10（他不卖），成功 1/10（收刀走人）
    bribe: {
      title: '收 买 暴 君', sub: '金 钱 · 收 买 判 定',
      sectors: [
        // 扇区大小 = 真实概率：失败 9/10（324°）· 成功 1/10（36°）
        { key: 'refuse', label: '失 败', weight: '', a0: -252, a1: 72, fill: '#3a2328', on: true },
        { key: 'accept', label: '成 功', weight: '', a0: 72, a1: 108, fill: '#28425e', on: true }
      ],
      pick: function () { return Math.random() < 0.1 ? 1 : 0; },
      odds: [0.9, 0.1],
      result: { refuse: ['失 败', '暴君的尊严不容践踏'], accept: ['成 功', '生意就是生意'] },
      idle: '按中间「转」试探'
    },
    // 夏油杰线 · 悟让他「先去天元大人那里」之后的抉择：离开，还是留下来并肩对敌
    gchoice: {
      title: '去 留 之 间', sub: '天 元 大 人 · 抉 择',
      sectors: [
        { key: 'stay', label: '共 战', weight: '', a0: -180, a1: 0, fill: '#28425e', on: true },
        { key: 'leave', label: '离 开', weight: '', a0: 0, a1: 180, fill: '#3a2438', on: true }
      ],
      pick: function () { return Math.random() < 0.5 ? 0 : 1; },
      odds: [0.5, 0.5],
      result: { stay: ['共 战', '与悟共同对敌'], leave: ['离 开', '先行撤离'] },
      idle: '按中间「转」抉择'
    }
  };

  /* ---------------- 节点表 ---------------- */
  // bg：该节点的实景底图（bg/ 目录）。不给就沿用 CSS 渐变场景。
  // 时间轴：第一场战斗之前 = 高专结界；守卫失败之后（判定轮盘 → 四个结局）= 盘星长廊。
  var NODES = {
    root:   { type: 'wheel', wheel: 'fate', bg: 'bg/gaozhuan-jiejie.jpg', bgm: 'our', next: 'a0' },

    /* ===== 夏油杰线（命运轮盘「杰」）=====
       高专结界对白与悟一致，但没有察觉转盘：A0_HEAD → A0_TAIL 前 9 句 → 去留抉择。
       抉择之后：共战分支已接 G_STAY；离开分支暂占位，等剧情构思完成再接后续节点。 */
    g0:     { type: 'talk', scene: 'night', bg: 'bg/gaozhuan-jiejie.jpg', lines: A0_HEAD, next: 'g0b' },
    g0b:    { type: 'talk', scene: 'night', bg: 'bg/gaozhuan-jiejie.jpg', lines: G0_TAIL, next: 'gchoice', bgm: 'toji' },
    gchoice:{ type: 'wheel', wheel: 'gchoice', bg: 'bg/gaozhuan-jiejie.jpg',
              nextOf: { stay: 'g_stay', leave: 'g_leave' } },
    // 共战：并肩作战对白 → 2v1 战斗（玩家夏油杰 + AI 五条悟 vs 暴君甚尔）
    g_stay: { type: 'talk', scene: 'night', bg: 'bg/gaozhuan-jiejie.jpg', lines: G_STAY, next: 'g_battle' },
    g_battle: {
      type: 'battle', map: 'kyoto-3', mapName: '高专结界',
      sub: '夏油杰 · 与五条悟并肩',
      bgm: 'attack',
      foeName: '伏黑甚尔', foe: '伏黑甚尔', mateName: '夏油杰', mate: '夏油杰',
      my: 'geto', ally: 'gojo',        // 玩家操作夏油杰，五条悟当 AI 队友
      // 甚尔是 BOSS 形态；高专时期无反转术式
      rules: { locked: [], herFail: 0, reverse: false, boss: true },
      win: 'g_win', lose: 'g_lose'
    },
    g_win: {
      type: 'talk', scene: 'night', bg: 'bg/gaozhuan-jiejie.jpg', bgm: 'our',
      lines: [
        ['旁白', '鸟居下散落着断木和碎石。伏黑甚尔仰躺在石板上，听见夏油杰走近，眼皮动了动，连头也抬不起来。', 'bg/HY15.jpg'],
        ['夏油杰', '还有什么想说的吗？', 'bg/HY15.jpg'],
        ['伏黑甚尔', '……没有。', 'bg/HY15.jpg'],
        ['旁白', '夏油杰抬手，身后的咒灵扑上去，咬断了甚尔的喉咙。', 'bg/HY15.jpg']
      ].map(toLine),
      next: 'g_win_b'
    },
    g_win_b: {
      type: 'talk', scene: 'dusk', bg: 'bg/hongxinggong.jpg',
      lines: [
        ['旁白', '薨星宫。'],
        ['五条悟', '杰，没事吧。'],
        ['夏油杰', '没事，但的确是个棘手的家伙。'],
        ['五条悟', '再往前，就能见到天元大人了，紧张吗？'],
        ['天内理子', '妾身……本来以为，到了这里就不会害怕了。'],
        ['夏油杰', '如果想回去，现在也可以，来之前我就和悟说好了。'],
        ['五条悟', '你选哪边，我们都站在你这边。'],
        ['五条悟', '嗯，所以别看那扇门了。理子，你自己想去哪儿？'],
        ['天内理子', '……我想回去。我还想见黑井，想跟大家再待一会儿。'],
        ['夏油杰', '那下次再去吧。'],
        ['五条悟', '回去以后，上头八成要找我们算账。'],
        ['夏油杰', '你怕了？'],
        ['五条悟', '怎么可能。我们可是最强的。']
      ].map(toLine),
      next: 'g_win_c'
    },
    g_win_c: {
      type: 'talk', scene: 'night', bg: 'bg/gaozhuan-jiejie.jpg',
      lines: [
        ['旁白', '那天，理子从门前转身，走出了自以为的最后一个夏天。'],
        ['旁白', '高专的记录里，「星浆体」三个字停在了薨星宫门前。'],
        ['旁白', '但天内理子的名字，后来还写在许多地方。'],
        ['旁白', '许多许多地方。']
      ].map(toLine),
      next: 'e1'
    },
    g_lose: { type: 'talk', scene: 'night', bg: 'bg/gaozhuan-jiejie.jpg',
              lines: [toLine(['旁白', '（夏油杰败北 —— 后续剧情待补）'])], next: null },
    // 离开：占位，后续剧情待补
    g_leave:{ type: 'talk', scene: 'night', bg: 'bg/gaozhuan-jiejie.jpg',
              lines: [toLine(['旁白', '（夏油杰先行撤离 —— 后续剧情待补）'])], next: null },

    // 前 8 句 → 察觉判定 → 两条支线各自走完，再汇入同一场战斗
    a0:     { type: 'talk', scene: 'night', bg: 'bg/gaozhuan-jiejie.jpg', lines: A0_HEAD, next: 'dodge' },
    dodge:  { type: 'wheel', wheel: 'dodge', bg: 'bg/gaozhuan-jiejie.jpg',
              nextOf: { miss: 'a1a', dodge: 'a1b' } },
    a1a:    { type: 'talk', scene: 'night', bg: 'bg/gaozhuan-jiejie.jpg', lines: A0_TAIL, next: 'bribe', bgm: 'toji' },
    a1b:    { type: 'talk', scene: 'night', bg: 'bg/gaozhuan-jiejie.jpg', lines: A1_DODGE, next: 'battle1', bgm: 'toji' },
    // 收买判定：拒绝 → 打；放弃 → 直接收场，理子活下来
    bribe:  { type: 'wheel', wheel: 'bribe', bg: 'bg/gaozhuan-jiejie.jpg',
              nextOf: { refuse: 'a2a', accept: 'a2b' } },
    a2a:    { type: 'talk', scene: 'night', bg: 'bg/gaozhuan-jiejie.jpg', lines: A2_REFUSE, next: 'battle1' },
    a2b:    { type: 'talk', scene: 'night', bg: 'bg/gaozhuan-jiejie.jpg', lines: A2_ACCEPT, next: 'e1', bgm: 'our' },
    battle1: {
      type: 'battle', map: 'kyoto-3', mapName: '京都结界 · 咒符回廊',
      sub: '高专时期 · 术式未熟',
      bgm: 'attack',
      foeName: '伏黑甚尔', foe: '伏黑甚尔', mateName: '五条悟', mate: '五条悟',
      // 战前页不再挂技能说明条；「反转术式封印」在战前与战斗 HUD 里也都不出现
      rules: { locked: ['f'], herFail: 0.5, reverse: false, ambush: true, boss: true },
      win: 'e1a', lose: 'judge'
    },
    // 胜利之后：高专结界 → 薨星宫 → 怀玉不折
    e1a: { type: 'talk', scene: 'night', bg: 'bg/gaozhuan-jiejie.jpg', lines: E1_WIN_A, next: 'e1b', bgm: 'our' },
    e1b: { type: 'talk', scene: 'dusk', bg: 'bg/hongxinggong.jpg', lines: E1_WIN_B, next: 'e1c' },
    e1c: { type: 'talk', scene: 'night', bg: 'bg/gaozhuan-jiejie.jpg', lines: E1_WIN_C, next: 'e1' },
    judge:  { type: 'wheel', wheel: 'judge', bg: 'bg/panxing-changlang.jpg', nextOf: { awake: 'awaken', none: 'e2' } },
    // 觉醒成功 → 一整段过场（反转术式 → 盘星教 → 宣战），再进「再战」
    awaken: { type: 'talk', scene: 'night', bg: 'bg/gaozhuan-jiejie.jpg', lines: AWAKEN, next: 'battle2' },
    battle2: {
      type: 'battle', map: 'bousei-2', mapName: '盘星教 · 光柱广场',
      sub: '五条已觉醒 · 甚尔带伤',
      bgm: 'attack',
      foeName: '伏黑甚尔', foe: '伏黑甚尔', mateName: '五条悟', mate: '五条悟',
      rules: { locked: [], herFail: 0, reverse: true, foeHp: 0.8, boss: true },
      win: 'victory2', lose: 'lose2'
    },
    // 再战输掉 → 一段认输的独白，再到「暴君的胜利」
    lose2: { type: 'talk', scene: 'night', bg: 'bg/panxing-changlang.jpg', lines: LOSE2, next: 'e4' },
    // 再战打赢 → 「最强」诞生那一段，再进结局
    victory2: { type: 'talk', scene: 'night', bg: 'bg/panxing-changlang.jpg', lines: VICTORY2, next: 'victory2b', bgm: 'issho' },
    // 玉折结局的最后一段：BGM 切《玉折》
    victory2b: { type: 'talk', scene: 'night', bg: 'bg/panxingjiao.jpg', lines: VICTORY2B, next: 'e3', bgm: 'tama' },
    e1: {
      type: 'ending', kick: 'ENDING · E1', title: '怀 玉 不 折', sub: '理子存活',
      bgm: 'rugo',
      line: '没有人濒死，没有人复仇，<br>也没有人独自走进那个苦夏。',
      // 背景是那张合影（悟 / 杰 / 理子），本身就是结局画面，不再叠立绘
      scene: 'dusk', bg: 'bg/huaiyu-buzhe.jpg'
    },
    e2: {
      type: 'ending', kick: 'ENDING · E2', title: '最 强 之 死', sub: '未觉醒 · 1/4',
      bgm: 'toji',
      line: '反转术式没有回应。<br>六眼在血泊里慢慢暗了下去 —— 最强死在了十七岁。',
      // 背景本身就是那一幕（石壁前的五条悟），不再叠立绘
      scene: 'blood', bg: 'bg/zuiqiang-zhi-si.jpg'
    },
    e3: {
      type: 'ending', kick: 'ENDING · E3', title: '怀 玉 · 玉 折', sub: '夏天照常结束',
      bgm: 'tama',
      line: '不过是苦夏罢了。',
      // 背景是抱着理子站在掌声里的那一幕，不再叠立绘
      scene: 'roof', bg: 'bg/huaiyu-yuzhe.jpg'
    },
    e4: {
      type: 'ending', kick: 'ENDING · E4', title: '暴 君 的 胜 利', sub: '暴君之刃，贯穿最强',
      bgm: 'limit',
      line: '无咒之人立于顶点，<br>咒术自此低头。',
      // 背景是擦刀的甚尔，不再叠立绘
      scene: 'blood', bg: 'bg/baojun-de-shengli.jpg'
    }
  };

  /* ============================================================
     工具
     ============================================================ */
  function mk(tag, cls, html) {
    var d = document.createElement(tag);
    if (cls) d.className = cls;
    if (html != null) d.innerHTML = html;
    return d;
  }
  // 剧情音效：复用主游戏 game.js 暴露的合成音（window.HuaiyuSfx）
  function uiSnd(name) {
    var s = global.HuaiyuSfx;
    if (s && typeof s[name] === 'function') {
      try { s[name](); } catch (e) { /* 音效失败不影响剧情 */ }
    }
  }
  function pol(cx, cy, r, deg) {
    var a = deg * Math.PI / 180;
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
  }
  function rot(p, c, deg) {
    var a = deg * Math.PI / 180, s = Math.sin(a), co = Math.cos(a);
    var dx = p.x - c.x, dy = p.y - c.y;
    return { x: c.x + dx * co - dy * s, y: c.y + dx * s + dy * co };
  }
  function easeOut(t, p1x, p1y, p2x, p2y) {
    // 三次贝塞尔求 y = f(x)，用牛顿迭代反解 x(t)
    function bx(t) { var m = 1 - t; return 3 * m * m * t * p1x + 3 * m * t * t * p2x + t * t * t; }
    function by(t) { var m = 1 - t; return 3 * m * m * t * p1y + 3 * m * t * t * p2y + t * t * t; }
    function dx(t) { var m = 1 - t; return 3 * m * m * p1x + 6 * m * t * (p2x - p1x) + 3 * t * t * (1 - p2x); }
    var u = t;
    for (var i = 0; i < 6; i++) {
      var x = bx(u) - t, d = dx(u);
      if (Math.abs(x) < 1e-4 || Math.abs(d) < 1e-5) break;
      u -= x / d;
    }
    return by(Math.max(0, Math.min(1, u)));
  }

  /* ============================================================
     运行时状态
     ============================================================ */
  var root = null, stage = null, sceneEl = null, photoEl = null, mapCv = null, mapCtx = null;
  var cgEl = null, cgImg = null;
  var chL = null, chR = null, dlgEl = null, whoEl = null, txEl = null, nxEl = null;
  var skipBtn = null, exitBtn = null, toastEl = null, hitEl = null, confirmEl = null;
  var wheelEl = null, battleEl = null, endEl = null;
  var open = false;
  var node = null;

  // 对白状态
  var D = { lines: [], i: 0, next: null, castL: null, castR: null, lastL: null, gojoSeen: false,
            typing: false, typeT: 0, full: '', timer: 0 };

  // 轮盘状态
  var WD = { rot: 0, busy: false, cfg: null, keys: [], disc: null, labs: [], anchors: [], id: 0 };

  // 粉丝特权：每个转盘单独结算，换盘重置，不跨盘累计，也不做保底
  //   tier —— none / follow / medal / charge，三档是覆盖关系，不叠加
  //   used —— 本次转盘已用的特权类型（互斥：重掷不能和偏向 / 定命混用）
  var PRIV = { tier: 'none', reroll: 0, nudge: 0, lock: 0, used: '',
               nudgeTarget: -1, lockTarget: -1, mode: '' };
  var GRANT = { none: [0, 0, 0], follow: [1, 0, 0], medal: [2, 1, 0], charge: [3, 1, 1] };
  // Offline build: every player has the full set of wheel privileges.
  var REL = { follow: true, medal: true, charge: true };
  var RELP = null;

  // 战斗底图动画
  var mapRAF = 0, mapT = 0;

  /* ============================================================
     DOM 搭建
     ============================================================ */
  function build() {
    if (root) return;

    root = mk('div');
    root.id = 'hyRoot';

    stage = mk('div', 'hy-stage');
    stage.setAttribute('data-state', 'none');

    // 场景底
    sceneEl = mk('div', 'hy-scene');
    sceneEl.setAttribute('data-scene', 'night');
    photoEl = mk('div', 'hy-photo');            // 实景底图（bg/ 目录）
    sceneEl.appendChild(photoEl);
    sceneEl.appendChild(mk('i', 'glow'));
    sceneEl.appendChild(mk('i', 'bld'));
    sceneEl.appendChild(mk('i', 'vig'));
    stage.appendChild(sceneEl);

    // CG 大图（剧情关键帧，压在最上层景物之上、对话框之下）
    cgEl = mk('div', 'hy-cg');
    cgImg = mk('img');
    cgImg.alt = '';
    cgEl.appendChild(cgImg);
    stage.appendChild(cgEl);

    // 战斗底图
    mapCv = mk('canvas');
    mapCv.id = 'hyMapCv';
    mapCv.width = SW; mapCv.height = SH;
    mapCtx = mapCv.getContext('2d');
    stage.appendChild(mapCv);

    // 立绘
    chL = mk('img', 'hy-ch hy-ch-l');
    chR = mk('img', 'hy-ch hy-ch-r');
    chL.alt = ''; chR.alt = '';
    stage.appendChild(chL);
    stage.appendChild(chR);

    // 对白（A1）
    dlgEl = mk('div', 'hy-dlg');
    whoEl = mk('div', 'hy-who');
    txEl = mk('div', 'hy-tx');
    nxEl = mk('div', 'hy-nx', '▼');
    dlgEl.appendChild(whoEl);
    dlgEl.appendChild(txEl);
    dlgEl.appendChild(nxEl);
    stage.appendChild(dlgEl);

    // 点击推进层
    hitEl = mk('div', 'hy-hit');
    hitEl.addEventListener('click', advance);
    stage.appendChild(hitEl);

    // HUD
    var hud = mk('div', 'hy-hud');
    exitBtn = mk('button', 'hy-exit', '×');
    exitBtn.title = '退出怀玉篇';
    exitBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      confirmShow('返回不会保存任何进度。确定返回吗？', '确 定 返 回', '继 续 剧 情', close);
    });
    skipBtn = mk('button', 'hy-skip', '跳过剧情 <i>▶▶</i>');
    skipBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!node || node.type !== 'talk') return;
      confirmShow('跳过这段剧情后将无法回看。确定跳过吗？', '跳 过 剧 情', '继 续 观 看', doSkip);
    });
    hud.appendChild(exitBtn);
    hud.appendChild(skipBtn);
    stage.appendChild(hud);

    // 轮盘
    wheelEl = mk('div', 'hy-wheel');
    stage.appendChild(wheelEl);

    // 战斗
    battleEl = mk('div', 'hy-battle');
    stage.appendChild(battleEl);

    // 结局
    endEl = mk('div', 'hy-end');
    stage.appendChild(endEl);

    // 提示
    toastEl = mk('div', 'hy-toast');
    stage.appendChild(toastEl);

    // 二次确认（退出 / 跳过共用：叉号和跳过都靠边容易误触，且都不留进度）
    confirmEl = mk('div', 'hy-confirm');
    confirmEl.innerHTML =
      '<div class="hy-confirm-box">' +
        '<div class="hy-confirm-tx"></div>' +
        '<div class="hy-confirm-btns">' +
          '<button type="button" class="danger"></button>' +
          '<button type="button"></button>' +
        '</div>' +
      '</div>';
    stage.appendChild(confirmEl);
    confirmEl.querySelectorAll('button')[0].addEventListener('click', function (e) {
      e.stopPropagation();
      var act = confirmAct;
      confirmAct = null;
      confirmHide();
      if (typeof act === 'function') act();
    });
    confirmEl.querySelectorAll('button')[1].addEventListener('click', function (e) {
      e.stopPropagation();
      confirmAct = null;
      confirmHide();
    });
    // 点遮罩 = 继续剧情（误触后再点一下空白不会真执行）
    confirmEl.addEventListener('click', function (e) {
      e.stopPropagation();
      if (e.target === confirmEl) { confirmAct = null; confirmHide(); }
    });

    root.appendChild(stage);
    document.body.appendChild(root);

    // 立绘预载
    for (var k in CAST) { var im = new Image(); im.src = CAST[k].img; }
    // 实景底图预载（不然切场景会白闪一下）
    ['bg/gaozhuan-jiejie.jpg', 'bg/panxing-changlang.jpg', 'bg/hongxinggong.jpg', 'bg/panxingjiao.jpg',
      'bg/huaiyu-buzhe.jpg', 'bg/zuiqiang-zhi-si.jpg', 'bg/huaiyu-yuzhe.jpg',
      'bg/baojun-de-shengli.jpg'].forEach(function (p) {
      var b = new Image(); b.src = p;
    });
    // 剧情 CG 预载（HY01/HY02/HY05 是 2~3MB 大图，等说到那句才去取会白一下）
    ['bg/HY01.jpg', 'bg/HY02.jpg', 'bg/HY03.jpg', 'bg/HY04.jpg', 'bg/HY05.jpg',
      'bg/HY06.jpg',       'bg/HY07.jpg', 'bg/HY08.jpg', 'bg/HY09.jpg', 'bg/HY10.jpg',
      'bg/HY11.jpg', 'bg/HY12.jpg', 'bg/HY13.jpg', 'bg/HY14.jpg', 'bg/HY15.jpg'].forEach(function (p) {
      var c = new Image(); c.src = p;
    });

    // 键盘
    global.addEventListener('keydown', onKey, true);

    // 缩放
    global.addEventListener('resize', fit, false);
  }

  function fit() {
    if (!stage) return;
    var s = Math.max(0.28, Math.min(global.innerWidth / SW, global.innerHeight / SH));
    stage.style.zoom = s.toFixed(4);
  }

  function onKey(e) {
    if (!open) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
      // 确认框开着时，Esc 先收确认框（别把它当成「确定退出」）
      if (confirmEl && confirmEl.classList.contains('on')) { confirmHide(); }
      else { close(); }
      e.preventDefault(); e.stopPropagation(); return;
    }
    if (confirmEl && confirmEl.classList.contains('on')) return;
    if (node && node.type === 'talk' && (e.key === ' ' || e.key === 'Enter')) {
      advance(); e.preventDefault(); e.stopPropagation();
    }
  }

  // 二次确认：退出 / 跳过共用一套弹层，文案与「确定」动作由调用方给
  var confirmAct = null;
  function confirmShow(msg, okLabel, cancelLabel, act) {
    if (!confirmEl) return;
    confirmEl.querySelector('.hy-confirm-tx').textContent = msg;
    var bs = confirmEl.querySelectorAll('button');
    bs[0].textContent = okLabel;
    bs[1].textContent = cancelLabel;
    confirmAct = act || null;
    confirmEl.classList.add('on');
    uiSnd('jump');
  }
  function confirmHide() {
    if (confirmEl) confirmEl.classList.remove('on');
  }

  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { toastEl.classList.remove('on'); }, 1600);
  }

  /* ============================================================
     入口 / 出口
     ============================================================ */
  function start() {
    if (open) return;                 // 已经在怀玉篇里：重复点篇章卡不再重置进度
    build();
    open = true;
    root.classList.add('on');
    fit();
    mapT = 0;
    // 篇章默认 BGM：Our Mission（伏黑甚尔登场 / 觉醒后由节点切换）
    if (typeof global.huaiyuBgm === 'function') global.huaiyuBgm('our');
    var t = document.getElementById('titleScreen');
    if (t) t.style.display = 'none';
    go('root');
  }

  function close() {
    open = false;
    stopMapLoop();
    setCG(null);
    confirmHide();
    // 退出篇章：主游戏世界恢复运转，音乐交还歌单
    if (typeof global.setHyWorldPause === 'function') global.setHyWorldPause(false);
    if (typeof global.huaiyuBgm === 'function') global.huaiyuBgm('');
    if (root) root.classList.remove('on');
    if (global.showTitle) global.showTitle();
    else {
      var t = document.getElementById('titleScreen');
      if (t) t.style.display = 'flex';
    }
  }

  function go(id) {
    stopMapLoop();
    node = NODES[id];
    if (!node) { close(); return; }
    // 只要不在真正的战斗里，主游戏世界就整场停表（轮盘 / 对白 / 战斗卡 / 结局都不许后台继续打）
    if (typeof global.setHyWorldPause === 'function') global.setHyWorldPause(true);
    // 节点自带 BGM（没写就沿用上一首）：甚尔登场 / 觉醒成功在这里切
    if (node.bgm && typeof global.huaiyuBgm === 'function') global.huaiyuBgm(node.bgm);
    // 每进一个节点先把各种层收干净
    wheelEl.classList.remove('on');
    battleEl.classList.remove('on');
    endEl.classList.remove('on');
    hitEl.classList.remove('on');
    skipBtn.classList.remove('on');
    confirmHide();
    hideDlg();
    setCG(null);                  // CG 只属于刚才那一句，换节点必须收掉
    // 轮盘要用「模糊 + 压暗」的底图：轮盘是主体，背景不能抢戏
    if (sceneEl) sceneEl.classList.toggle('is-wheel', node.type === 'wheel');
    if (node.type === 'wheel') enterWheel(node);
    else if (node.type === 'talk') enterTalk(node);
    else if (node.type === 'battle') enterBattle(node);
    else if (node.type === 'ending') enterEnding(node, id);
  }

  function setScene(name, bg) {
    sceneEl.setAttribute('data-scene', name || 'night');
    sceneEl.style.opacity = '1';
    // 有实景底图就盖一层照片，没有就退回 CSS 渐变场景
    if (bg) {
      if (photoEl.getAttribute('data-src') !== bg) {
        photoEl.style.backgroundImage = 'url("' + bg + '")';
        photoEl.setAttribute('data-src', bg);
      }
      sceneEl.classList.add('has-photo');
    } else {
      sceneEl.classList.remove('has-photo');
    }
  }

  /* CG 关键帧：全屏大图压在景物与立绘之上、对话框之下。
     src 为 null 就淡出。同一张图连用两句时不重播推近。 */
  function setCG(src) {
    if (!cgEl) return;
    if (src) {
      if (cgImg.getAttribute('src') !== src) {
        cgImg.classList.remove('kb');
        cgImg.src = src;
        void cgImg.offsetWidth;          // 强制重排，让推近动画从头开始
      }
      cgEl.classList.add('on');
      cgImg.classList.add('kb');
      stage.classList.add('cg-on');      // 观影模式：对话框换成贴底字幕，别挡 CG
    } else {
      cgEl.classList.remove('on');
      cgImg.classList.remove('kb');
      stage.classList.remove('cg-on');
    }
  }

  /* ============================================================
     对白 · A1 经典黑条
     ============================================================ */
  function hideDlg() {
    dlgEl.style.opacity = '0';
    stage.setAttribute('data-state', 'none');
    chL.classList.remove('on');
    chR.classList.remove('on');
  }

  function enterTalk(n) {
    setScene(n.scene || 'night', n.bg);
    D.scene = n.scene || 'night';
    D.lines = n.lines || [];
    D.i = -1;
    D.next = n.next;
    D.castL = D.castR = D.lastL = null;
    D.gojoSeen = false;
    chL.removeAttribute('src');
    chR.removeAttribute('src');
    chL.classList.remove('on');
    chR.classList.remove('on');
    dlgEl.style.opacity = '1';
    skipBtn.classList.add('on');
    hitEl.classList.add('on');
    nextLine();
  }

  // 谁站哪边：主角位（悟）恒定在右，其余角色在左；
  // 悟登场前，左位的新角色登场时把上一位挪到右位当「听众」。
  function castFor(who) {
    if (who === '旁白' || !CAST[who]) {
      return (D.castL || D.castR) ? 'narr' : 'none';
    }
    if (CAST[who].side === 'r') {
      D.castR = who; D.gojoSeen = true;
      if (D.lastL) D.castL = D.lastL;
      return D.castL ? 'duo-r' : 'solo-r';
    }
    if (!D.gojoSeen && D.castL && D.castL !== who) D.castR = D.castL;
    D.castL = who; D.lastL = who;
    return D.castR ? 'duo-l' : 'solo-l';
  }

  function paintCast() {
    // 旁白（narr）与空场（none）都不画立绘：旁白是「只闻其声」，两侧人物退场。
    // 有 CG 大图时也不画 —— CG 是全屏关键帧，人物叠在上面像贴纸。
    // 只摘 .on，不动 src，下一句角色开口时能原样淡回来。
    var st = stage.getAttribute('data-state');
    var hide = (st === 'narr' || st === 'none' || (cgEl && cgEl.classList.contains('on')));

    if (D.castL && !hide) {
      if (chL.getAttribute('src') !== CAST[D.castL].img) chL.src = CAST[D.castL].img;
      chL.classList.add('on');
    } else { chL.classList.remove('on'); }

    if (D.castR && !hide) {
      if (chR.getAttribute('src') !== CAST[D.castR].img) chR.src = CAST[D.castR].img;
      chR.classList.add('on');
    } else { chR.classList.remove('on'); }
  }

  function nextLine() {
    D.i++;
    if (D.i >= D.lines.length) {
      var nx = D.next;
      skipBtn.classList.remove('on');
      hitEl.classList.remove('on');
      go(nx);
      return;
    }
    var ln = D.lines[D.i];
    // 定场句（带换景的那一句）：场上不留人，对话框收成居中浮动卡，文字居中
    var isCard = !!ln.bg;
    if (isCard) setScene(D.scene, ln.bg);   // 台词走到这里换景（如「盘星教。」→ 长廊）
    var st = isCard ? 'none' : castFor(ln.who);
    stage.setAttribute('data-state', st);
    setCG(ln.cg);                 // 先挂 CG，paintCast 才知道要不要藏立绘
    paintCast();

    var isNarr = isCard || ln.who === '旁白' || !CAST[ln.who];
    whoEl.textContent = isNarr ? '' : ln.who;
    whoEl.style.opacity = isNarr ? '0' : '1';

    D.full = ln.text;
    D.typeT = 0;
    D.typing = true;
    txEl.textContent = '';
    nxEl.style.opacity = '0';
    runType();
  }

  function runType() {
    clearTimeout(D.timer);
    var step = function () {
      if (!D.typing) return;
      D.typeT += 1;
      txEl.textContent = D.full.slice(0, D.typeT);
      if (D.typeT >= D.full.length) { finishType(); return; }
      // 标点稍作停顿，读起来更自然
      var ch = D.full.charAt(D.typeT - 1);
      var wait = ('，。！？…—'.indexOf(ch) >= 0) ? 90 : 22;
      D.timer = setTimeout(step, wait);
    };
    D.timer = setTimeout(step, 60);
  }

  function finishType() {
    D.typing = false;
    clearTimeout(D.timer);
    D.typeT = D.full.length;
    txEl.textContent = D.full;
    nxEl.style.opacity = '1';
  }

  function advance() {
    if (!node || node.type !== 'talk') return;
    if (D.typing) { finishType(); return; }
    uiSnd('jump');               // 翻到下一句对白的轻响
    nextLine();
  }

  // 跳过剧情：整段对白直接跳到底，进入下一个节点
  function doSkip() {
    if (!node || node.type !== 'talk') return;
    clearTimeout(D.timer);
    D.typing = false;
    var nx = D.next;
    skipBtn.classList.remove('on');
    hitEl.classList.remove('on');
    toast('已跳过剧情');
    go(nx);
  }

  /* ============================================================
     轮盘 · B1 扇形
     ============================================================ */
  function sectorPath(cx, cy, r, a0, a1) {
    var p0 = pol(cx, cy, r, a0), p1 = pol(cx, cy, r, a1);
    var large = (a1 - a0) > 180 ? 1 : 0;
    return 'M' + cx + ',' + cy + ' L' + p0.x.toFixed(2) + ',' + p0.y.toFixed(2) +
      ' A' + r + ',' + r + ' 0 ' + large + ' 1 ' + p1.x.toFixed(2) + ',' + p1.y.toFixed(2) + ' Z';
  }

  /* ---------------- 粉丝特权：关系 / 充电探测 ----------------
     只在进入轮盘时探测一次（整个会话缓存），失败一律当普通玩家：
     查不到 ≠ 有权益，也永远不挡剧情。 */
  function withT(p, ms) {
    return new Promise(function (res, rej) {
      var done = false;
      var tm = setTimeout(function () { if (!done) { done = true; rej(new Error('timeout')); } }, ms);
      Promise.resolve(p).then(function (v) {
        if (done) return; done = true; clearTimeout(tm); res(v);
      }, function (e) {
        if (done) return; done = true; clearTimeout(tm); rej(e);
      });
    });
  }

  function probeRel() {
    // Offline build: no follower / medal / charge lookup is performed.
    return Promise.resolve({ follow: true, medal: true, charge: true });
  }

  function ensureRel() {
    if (REL) return Promise.resolve(REL);
    if (RELP) return RELP;
    RELP = probeRel().then(function (r) {
      REL = r || { follow: false, medal: false, charge: false };
      return REL;
    }, function () {
      REL = { follow: false, medal: false, charge: false };
      return REL;
    });
    return RELP;
  }

  // 三档覆盖，不叠加：充电 > 粉丝徽章 > 关注 > 普通玩家
  function privTierOf(r) {
    // Offline build: all wheel privileges are available.
    return 'charge';
  }

  function resetPriv() {
    var tier = REL ? privTierOf(REL) : 'none';
    var g = GRANT[tier] || GRANT.none;
    PRIV.tier = tier;
    PRIV.reroll = g[0]; PRIV.nudge = g[1]; PRIV.lock = g[2];
    PRIV.used = ''; PRIV.nudgeTarget = -1; PRIV.lockTarget = -1; PRIV.mode = '';
  }

  // 只有一个可落扇区的盘（命运轮盘）没有特权可言，整块不显示
  function privUsable() {
    var cfg = WD.cfg, n = 0;
    if (!cfg) return 0;
    for (var i = 0; i < cfg.sectors.length; i++) if (cfg.sectors[i].on) n++;
    return n;
  }

  function renderPriv() {
    if (!WD.privEl) return;
    // 命运轮盘是「不可重摇 · 一次定局」：即便解锁了杰，也不给重掷 / 偏向 / 定命
    if (WD.cfg === WHEELS.fate || privUsable() < 2) { WD.privEl.style.display = 'none'; return; }
    WD.privEl.style.display = '';

    var tier = PRIV.tier, none = tier === 'none';
    var rb = WD.pvBtn.reroll, nb = WD.pvBtn.nudge, lb = WD.pvBtn.lock;

    // 重掷：所有人可见；没关注的人点了只给一句引导
    var rbOn = !none && PRIV.reroll > 0 && WD.done && (PRIV.used === '' || PRIV.used === 'reroll');
    rb.classList.toggle('dim', !rbOn);
    rb.classList.toggle('on', rbOn);
    rb.innerHTML = '<span>重 掷</span><em>' + (none ? '已解锁' : '×' + PRIV.reroll) + '</em>';

    // 未解锁时展示条件，不发放次数。
    if (tier === 'medal' || tier === 'charge') {
      nb.style.display = '';
      var canN = PRIV.nudge > 0 && PRIV.used === '' && !WD.done && !WD.busy;
      nb.classList.toggle('dim', !canN && PRIV.used !== 'nudge' && PRIV.mode !== 'nudge');
      nb.classList.toggle('on', PRIV.used === 'nudge' || PRIV.mode === 'nudge');
      nb.innerHTML = '<span>偏 向</span><em>×' + PRIV.nudge + '</em>';
    } else {
      nb.style.display = '';nb.className='w-pv dim';
      nb.innerHTML='<span>偏 向</span><em>离线特权</em>';
    }

    // 定命：包月达到 12 元才可用。
    if (tier === 'charge') {
      lb.style.display = '';
      var canL = PRIV.lock > 0 && PRIV.used === '' && !WD.done && !WD.busy;
      lb.classList.toggle('dim', !canL && PRIV.used !== 'lock' && PRIV.mode !== 'lock');
      lb.classList.toggle('on', PRIV.used === 'lock' || PRIV.mode === 'lock');
      lb.innerHTML = '<span>定 命</span><em>×' + PRIV.lock + '</em>';
    } else {
      lb.style.display = '';lb.className='w-pv dim';
      lb.innerHTML='<span>定 命</span><em>离线特权</em>';
    }

    if (tier === 'charge') WD.pvTip.textContent = '离线特权 · 重掷 3 · 偏向 1 · 定命 1';
    else if (tier === 'medal') WD.pvTip.textContent = '离线特权 · 重掷 2 · 偏向 1';
    else if (tier === 'follow') WD.pvTip.textContent = '离线特权 · 每个转盘可重掷 1 次';
    else WD.pvTip.textContent = '离线特权已开启';
  }

  function onPrivClick(kind, n) {
    if (kind === 'reroll') {
      if (!REL) { toast('正在载入离线特权，请稍候'); return; }
      if (PRIV.tier === 'none') { toast('离线特权已开启'); return; }
      if (PRIV.used === 'nudge' || PRIV.used === 'lock') { toast('同一次转盘只能使用一种特权'); return; }
      if (PRIV.reroll <= 0) { toast('本次转盘的重掷机会已用完'); return; }
      if (!WD.done) { toast('等转盘停下之后才能重掷'); return; }
      doReroll(n);
      return;
    }

    // 偏向 / 定命：只能在起转前选，且和重掷互斥
    if (kind === 'lock' && PRIV.tier !== 'charge') { toast('离线特权可使用定命');return; }
    if (kind === 'nudge' && !(PRIV.tier === 'medal' || PRIV.tier === 'charge')) { toast('离线特权可使用偏向');return; }
    if (PRIV.used && PRIV.used !== kind) { toast('同一次转盘只能使用一种特权'); return; }
    if (PRIV.used === kind) { toast('本次转盘已经用过这个特权了'); return; }
    if (WD.busy || WD.done) { toast('转盘已经停下，结果无法更改'); return; }
    if (PRIV[kind] <= 0) { toast('本次转盘的特权次数已用完'); return; }

    if (PRIV.mode === kind) {          // 再点一下 = 取消选择
      PRIV.mode = '';
      WD.res.classList.remove('on');
      WD.res.textContent = WD.cfg.idle;
      renderPriv();
      return;
    }
    PRIV.mode = kind;
    WD.res.classList.remove('on');
    WD.res.textContent = kind === 'nudge' ? '选择要偏向的扇区' : '选择要定命的扇区';
    uiSnd('ballTap');
    renderPriv();
  }

  function pickSector(n, i) {
    if (!PRIV.mode || WD.busy || WD.done) return;
    var s = WD.cfg.sectors[i];
    if (!s || !s.on) { toast('该路线尚未开放'); return; }
    var kind = PRIV.mode;
    PRIV.mode = '';
    PRIV.used = kind;
    if (kind === 'nudge') { PRIV.nudgeTarget = i; PRIV.nudge--; showNudge(n, i); }
    else { PRIV.lockTarget = i; PRIV.lock--; showLock(i); }
    uiSnd('wheelTick');
    renderPriv();
  }

  // 偏向后的真实概率：目标 + 剩余差距的 35%，最高 85%，余量按比例分给其他扇区
  function nudgeOdds(cfg, t) {
    var secs = cfg.sectors, base = cfg.odds || [];
    var i, raw = [], sum = 0, odds = [];
    for (i = 0; i < secs.length; i++) {
      raw[i] = secs[i].on ? (typeof base[i] === 'number' ? base[i] : 0) : 0;
      sum += raw[i];
    }
    if (sum <= 0) { for (i = 0; i < secs.length; i++) odds[i] = 0; return odds; }
    for (i = 0; i < secs.length; i++) odds[i] = raw[i] / sum;
    var p0 = odds[t];
    var p1 = Math.min(0.85, p0 + (1 - p0) * 0.35);
    if (p1 < p0) p1 = p0;
    var restOld = 1 - p0, restNew = 1 - p1;
    for (i = 0; i < secs.length; i++) {
      if (!secs[i].on) { odds[i] = 0; continue; }
      if (i === t) { odds[i] = p1; continue; }
      odds[i] = restOld > 1e-9 ? odds[i] / restOld * restNew : 0;
    }
    return odds;
  }

  function pickWeighted(odds) {
    var r = Math.random(), acc = 0, i;
    for (i = 0; i < odds.length; i++) {
      acc += odds[i];
      if (r < acc) return i;
    }
    for (i = odds.length - 1; i >= 0; i--) if (odds[i] > 0) return i;
    return 0;
  }

  function markSel(i) {
    var secs = WD.cfg.sectors;
    for (var k = 0; k < secs.length; k++) {
      if (WD.paths[k]) WD.paths[k].classList.toggle('w-sel', k === i);
    }
  }

  function showNudge(n, i) {
    var cfg = WD.cfg, secs = cfg.sectors;
    var odds = nudgeOdds(cfg, i);
    // 扇区面积立刻按新概率重画（不只是改数字）
    relayoutSectors(cfg, odds);
    buildDisc(WD.disc, cfg, n);
    applyRot(WD.rot);
    for (var k = 0; k < secs.length; k++) {
      if (WD.lab2[k] && secs[k].on) WD.lab2[k].textContent = Math.round(odds[k] * 100) + '%';
    }
    markSel(i);
    WD.res.classList.remove('on');
    WD.res.innerHTML = '偏 向 · <b>' + secs[i].label + '</b>' + Math.round(odds[i] * 100) + '%';
    WD.res.classList.add('on');
  }

  function showLock(i) {
    markSel(i);
    WD.res.classList.remove('on');
    WD.res.innerHTML = '定 命 · <b>' + WD.cfg.sectors[i].label + '</b>结果已定';
    WD.res.classList.add('on');
  }

  function doReroll(n) {
    if (WD.busy || !WD.done) return;
    if (PRIV.reroll <= 0) return;
    if (PRIV.used === 'nudge' || PRIV.used === 'lock') return;
    PRIV.reroll--;
    PRIV.used = 'reroll';
    WD.done = false;
    WD.next.classList.remove('on');
    WD.next.onclick = null;
    WD.res.classList.remove('on');
    renderPriv();
    spin(n, true);
  }

  // 盘面绘制：扇区 / 描边 / 分隔线 / 文字。偏向改概率后整盘按新角度重画，面积跟着变
  function buildDisc(disc, cfg, n) {
    var CX = 200, CY = 200, R = 170, LR = 92;
    var NS = 'http://www.w3.org/2000/svg';
    while (disc.firstChild) disc.removeChild(disc.firstChild);

    WD.paths = [];
    // 旋转时要一起改几何的三组元素（下标与扇区一一对应，没画的格子留 null）
    WD.hatch = []; WD.seps = []; WD.labIn = [];
    cfg.sectors.forEach(function (s, idx) {
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('d', sectorPath(CX, CY, R, s.a0, s.a1));
      p.setAttribute('fill', s.fill);
      p.setAttribute('stroke', '#0a0810');
      p.setAttribute('stroke-width', '2');
      if (!s.on) p.setAttribute('opacity', '.85');
      // 偏向 / 定命选目标：只在选择态接管，平时不干扰手拨调试
      p.addEventListener('pointerdown', function (e) {
        if (!PRIV.mode || WD.busy || WD.done) return;
        e.preventDefault();
        e.stopPropagation();
        pickSector(n, idx);
      });
      disc.appendChild(p);
      WD.paths.push(p);
      if (!s.on) {
        var h = document.createElementNS(NS, 'path');
        h.setAttribute('d', sectorPath(CX, CY, R, s.a0, s.a1));
        h.setAttribute('fill', 'url(#hyLock)');
        disc.appendChild(h);
        WD.hatch[idx] = h;
      } else WD.hatch[idx] = null;
    });

    var ring = document.createElementNS(NS, 'circle');
    ring.setAttribute('cx', CX); ring.setAttribute('cy', CY); ring.setAttribute('r', R);
    ring.setAttribute('fill', 'none');
    ring.setAttribute('stroke', 'rgba(255,215,106,.55)');
    ring.setAttribute('stroke-width', '1.6');
    ring.setAttribute('pointer-events', 'none');
    disc.appendChild(ring);

    // 扇区分隔线
    WD.seps = [];
    cfg.sectors.forEach(function (s, idx) {
      var p = pol(CX, CY, R, s.a0);
      var ln = document.createElementNS(NS, 'line');
      ln.setAttribute('x1', CX); ln.setAttribute('y1', CY);
      ln.setAttribute('x2', p.x.toFixed(2)); ln.setAttribute('y2', p.y.toFixed(2));
      ln.setAttribute('stroke', 'rgba(255,215,106,.35)');
      ln.setAttribute('stroke-width', '1');
      ln.setAttribute('stroke-dasharray', '0');
      ln.setAttribute('pointer-events', 'none');
      disc.appendChild(ln);
      WD.seps[idx] = ln;
    });

    // 名字（跟着扇区走，但字形永远正着）
    WD.labs = []; WD.anchors = []; WD.lab2 = [];
    cfg.sectors.forEach(function (s, i) {
      var mid = (s.a0 + s.a1) / 2;
      var A = pol(CX, CY, LR, mid);
      var g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'w-lab');
      var inner = document.createElementNS(NS, 'g');
      inner.setAttribute('transform', 'translate(' + A.x.toFixed(2) + ' ' + A.y.toFixed(2) + ')');

      var t1 = document.createElementNS(NS, 'text');
      t1.setAttribute('text-anchor', 'middle');
      t1.setAttribute('y', '-4');
      t1.setAttribute('font-size', s.label.length > 2 ? '19' : '26');
      t1.setAttribute('font-weight', '700');
      t1.setAttribute('letter-spacing', '.1em');
      t1.setAttribute('fill', s.on ? '#f4efff' : '#8e86a4');
      t1.textContent = s.label;

      var t2 = document.createElementNS(NS, 'text');
      t2.setAttribute('text-anchor', 'middle');
      t2.setAttribute('y', '20');
      t2.setAttribute('font-size', '12');
      t2.setAttribute('fill', s.on ? '#c9c0dd' : '#6d6584');
      t2.setAttribute('opacity', '.85');
      t2.textContent = s.weight || '';

      inner.appendChild(t1);
      inner.appendChild(t2);                  // 第二行先留空，偏向时写概率
      g.appendChild(inner);
      disc.appendChild(g);
      WD.labs.push(g);
      WD.labIn[i] = inner;
      WD.lab2.push(t2);
      WD.anchors.push(A);
    });
  }

  // 按概率重新分配扇区角度：起始边沿用原盘，整圈仍然是 360°
  function relayoutSectors(cfg, odds) {
    var start = cfg.sectors[0].a0, acc = 0;
    for (var i = 0; i < cfg.sectors.length; i++) {
      var span = (odds[i] || 0) * 360;
      cfg.sectors[i].a0 = start + acc;
      cfg.sectors[i].a1 = start + acc + span;
      acc += span;
    }
  }

  function enterWheel(n) {
    var cfg = WHEELS[n.wheel];
    // 偏向会改写扇区角度，先把原始盘面恢复回来，重玩时仍是 90/10 那种基准布局
    cfg.sectors.forEach(function (s) {
      if (s._a0 == null) { s._a0 = s.a0; s._a1 = s.a1; }
      s.a0 = s._a0; s.a1 = s._a1;
    });
    WD.cfg = cfg; WD.keys = []; WD.busy = false; WD.rot = 0; WD.done = false; WD.spun = false;
    WD.id++; WD.node = n;
    resetPriv();
    setScene(n.wheel === 'judge' ? 'blood' : 'roof', n.bg);
    stage.setAttribute('data-state', 'none');
    dlgEl.style.opacity = '0';

    var CX = 200, CY = 200, R = 170, LR = 92;
    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 400 400');
    svg.innerHTML =
      '<defs>' +
        '<radialGradient id="hyHub" cx=".4" cy=".35" r=".8">' +
          '<stop offset="0" stop-color="#2b2338"/><stop offset="1" stop-color="#0e0b15"/>' +
        '</radialGradient>' +
        '<pattern id="hyLock" width="9" height="9" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">' +
          '<line x1="0" y1="0" x2="0" y2="9" stroke="rgba(0,0,0,.34)" stroke-width="5"/>' +
        '</pattern>' +
      '</defs>' +
      '<circle cx="200" cy="200" r="186" fill="#0b0812" opacity=".62"/>';

    var disc = document.createElementNS(svgNS, 'g');
    disc.setAttribute('class', 'w-disc');

    buildDisc(disc, cfg, n);

    svg.appendChild(disc);

    // 指针（尖端朝下，压在盘缘上方）
    var ptr = document.createElementNS(svgNS, 'path');
    ptr.setAttribute('d', 'M200,44 L218,2 L182,2 Z');
    ptr.setAttribute('fill', '#ffd76a');
    svg.appendChild(ptr);

    // 中心「转」：画在 SVG 用户坐标里，和盘面严格同心
    // （之前是 HTML 按钮靠 left/top:50% 定位，手机上 zoom 会把百分比算歪，按钮就飞出轮心）
    var hub = document.createElementNS(svgNS, 'g');
    hub.setAttribute('class', 'w-hub-g');
    hub.setAttribute('role', 'button');
    hub.setAttribute('aria-label', '转 动 命 运 轮 盘');
    hub.innerHTML =
      '<circle class="hub-halo" cx="200" cy="200" r="58"/>' +
      '<circle class="hub-face" cx="200" cy="200" r="48" fill="url(#hyHub)" ' +
        'stroke="rgba(255,215,106,.75)" stroke-width="2"/>' +
      '<text class="hub-word" x="200" y="207" text-anchor="middle" font-size="19" ' +
        'letter-spacing=".16em" fill="#ffd76a">转</text>';
    hub.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      e.stopPropagation();          // 别让「手拨转盘」把这一下当成拖拽
      spin(n);
    });
    svg.appendChild(hub);

    WD.disc = disc;

    // 组装
    wheelEl.innerHTML = '';
    wheelEl.appendChild(mk('div', 'w-head', cfg.title + '<small>' + cfg.sub + '</small>'));
    var frame = mk('div', 'w-frame');
    frame.appendChild(svg);
    // 本地调试：可以直接用手拨盘选结果（云端域名下不挂）
    if (cheatLocal()) { bindWheelCheat(svg, n); frame.title = '本地调试：按住盘面拖动，松手就落在指针指着的那一格'; }
    wheelEl.appendChild(frame);

    var foot = mk('div', 'w-foot');
    var res = mk('div', 'w-res', cfg.idle);
    var next = mk('button', 'w-next', '继 续');
    foot.appendChild(res);
    foot.appendChild(next);
    wheelEl.appendChild(foot);
    WD.btn = hub; WD.res = res; WD.next = next;

    // 粉丝特权（盘左竖排）：按当前档位渲染，关系探测回来后再刷一次
    var priv = mk('div', 'w-priv');
    priv.appendChild(mk('div', 'w-priv-t', '粉 丝 特 权'));
    var bR = mk('button', 'w-pv'), bN = mk('button', 'w-pv'), bL = mk('button', 'w-pv');
    bR.type = bN.type = bL.type = 'button';
    bR.addEventListener('click', function () { onPrivClick('reroll', n); });
    bN.addEventListener('click', function () { onPrivClick('nudge', n); });
    bL.addEventListener('click', function () { onPrivClick('lock', n); });
    priv.appendChild(bR); priv.appendChild(bN); priv.appendChild(bL);
    var pvTip = mk('div', 'w-priv-tip', '');
    priv.appendChild(pvTip);
    wheelEl.appendChild(priv);
    WD.privEl = priv; WD.pvBtn = { reroll: bR, nudge: bN, lock: bL }; WD.pvTip = pvTip;

    wheelEl.classList.add('on');
    applyRot(0);
    renderPriv();

    // 关系 / 充电只查一次（非阻塞）；回来时玩家还没转，就按真实档位刷新按钮
    var myId = WD.id;
    ensureRel().then(function () {
      if (WD.id !== myId) return;
      if (!WD.spun) resetPriv();
      renderPriv();
    });
  }

  // 盘转、字不转：名字绕自己的锚点反向转 -θ，落到哪一格都正着读
  function hubLock() {
    if (WD.btn) WD.btn.classList.add('off');
  }

  function applyRot(deg) {
    // 每越过一格扇区边界响一下清脆的「叮」，转盘才有咬合的手感
    var secs = (WD.cfg && WD.cfg.sectors && WD.cfg.sectors.length) || 3;
    var tick = Math.floor(-deg / (360 / secs));
    if (WD.tickIdx != null && tick !== WD.tickIdx) uiSnd('wheelTick');
    WD.tickIdx = tick;
    WD.rot = deg;
    // 旋转不用 CSS / SVG 的 transform，直接把角度加进几何（见 .w-disc 上面那段注释）：
    //   · 扇区 path、锁定斜纹 path → 用 sectorPath() 按 a0+deg / a1+deg 重算 d
    //   · 分隔线 → 重算外端点
    //   · 名字 → 锚点绕圆心转，但<text>本身不转，所以永远正着读
    // 每帧十来个 setAttribute，转 2 秒也就一千多次，开销可以忽略。
    var segs = WD.cfg && WD.cfg.sectors;
    if (segs) {
      for (var i = 0; i < segs.length; i++) {
        var s = segs[i];
        var a0 = s.a0 + deg, a1 = s.a1 + deg;
        if (WD.paths && WD.paths[i]) WD.paths[i].setAttribute('d', sectorPath(200, 200, 170, a0, a1));
        if (WD.hatch && WD.hatch[i]) WD.hatch[i].setAttribute('d', sectorPath(200, 200, 170, a0, a1));
        if (WD.seps && WD.seps[i]) {
          var q = pol(200, 200, 170, a0);
          WD.seps[i].setAttribute('x2', q.x.toFixed(2));
          WD.seps[i].setAttribute('y2', q.y.toFixed(2));
        }
        if (WD.labIn && WD.labIn[i]) {
          var A = pol(200, 200, 92, (s.a0 + s.a1) / 2 + deg);
          WD.labIn[i].setAttribute('transform', 'translate(' + A.x.toFixed(2) + ' ' + A.y.toFixed(2) + ')');
          if (WD.anchors) WD.anchors[i] = A;
        }
      }
    }
    // 给测试 / 本地调试留一个可读的当前角度（不再有 transform 属性可读）
    if (WD.disc) WD.disc.setAttribute('data-rot', deg.toFixed(3));
  }

  /* ---------------- 本地调试专用：手拨转盘（作弊） ----------------
     只在 file:// 或 localhost 打开时挂上；挂到云端域名下这一段完全不生效。
     按住盘面拖动可以直接把想要的那一格拨到指针下，松手就落在那一格。 */
  function cheatLocal() {
    if (location.protocol === 'file:') return true;
    var h = location.hostname;
    return h === '' || h === 'localhost' || h === '127.0.0.1' || h === '::1';
  }

  function wheelAng(svg, e) {
    var r = svg.getBoundingClientRect();
    return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
  }

  // 指针（盘顶 -90°）此刻压着哪一格；压在未开放的格子上就退到角度最近的可选格
  function cheatSectorAt() {
    var cfg = WD.cfg, pick = -1, best = 1e9;
    var th = ((-90 - WD.rot) % 360 + 360) % 360;
    cfg.sectors.forEach(function (s, i) {
      var rel = ((th - s.a0) % 360 + 360) % 360;
      if (s.on && rel < s.a1 - s.a0) pick = i;
    });
    if (pick >= 0) return pick;
    cfg.sectors.forEach(function (s, i) {
      if (!s.on) return;
      var d = Math.abs(((((s.a0 + s.a1) / 2 - th) % 360) + 540) % 360 - 180);
      if (d < best) { best = d; pick = i; }
    });
    return pick;
  }

  // 松手：把选中的格子正中转到指针下（很短的一段回弹），然后走正常的落地结算
  function cheatSettle(n) {
    var idx = cheatSectorAt(), s = WD.cfg.sectors[idx];
    if (!s) return;
    var mid = (s.a0 + s.a1) / 2;
    var need = ((-90 - mid) % 360 + 360) % 360;
    var from = WD.rot, cur = ((from % 360) + 360) % 360;
    var to = from + (((need - cur) % 360 + 360) % 360);
    WD.busy = true; hubLock();
    WD.res.classList.remove('on');
    WD.res.textContent = '命 运 转 动 中 …';
    var t0 = 0, dur = 360;
    function step(now) {
      if (!t0) t0 = now;
      var t = Math.min(1, (now - t0) / dur);
      applyRot(from + (to - from) * easeOut(t, 0.14, 0.86, 0.2, 1));
      if (t < 1) requestAnimationFrame(step);
      else landing(n, s);
    }
    requestAnimationFrame(step);
  }

  function bindWheelCheat(svg, n) {
    var dragging = false, last = 0, moved = 0;
    svg.style.touchAction = 'none';
    svg.style.cursor = 'grab';
    svg.addEventListener('pointerdown', function (e) {
      if (WD.busy || WD.done) return;
      // 已经选了偏向 / 定命：手拨不再接管，避免本地测试时把特权结果拖掉
      if (PRIV.nudgeTarget >= 0 || PRIV.lockTarget >= 0) return;
      dragging = true; moved = 0;
      last = wheelAng(svg, e);
      try { svg.setPointerCapture(e.pointerId); } catch (err) {}
      svg.style.cursor = 'grabbing';
      e.preventDefault();
    });
    svg.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var a = wheelAng(svg, e), d = a - last;
      if (d > 180) d -= 360; else if (d < -180) d += 360;   // 跨 ±180° 不跳
      last = a; moved += Math.abs(d);
      applyRot(WD.rot + d);
      e.preventDefault();
    });
    function up(e) {
      if (!dragging) return;
      dragging = false;
      svg.style.cursor = 'grab';
      try { svg.releasePointerCapture(e.pointerId); } catch (err) {}
      if (moved > 6) cheatSettle(n);   // 没拖动（只是点了一下）不触发
    }
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);
  }

  function spin(n, reroll) {
    if (WD.busy) return;
    if (WD.done && !reroll) return;      // 结果已定：只能按「继续」，或者用重掷
    var cfg = WD.cfg;
    var idx;
    if (PRIV.lockTarget >= 0) idx = PRIV.lockTarget;                                   // 定命：必落
    else if (PRIV.nudgeTarget >= 0) idx = pickWeighted(nudgeOdds(cfg, PRIV.nudgeTarget)); // 偏向：加权
    else idx = cfg.pick();
    var s = cfg.sectors[idx];
    if (!s || !s.on) { toast('该路线尚未开放'); return; }

    WD.done = false;
    WD.spun = true;
    PRIV.mode = '';
    WD.busy = true;
    hubLock();
    renderPriv();
    WD.res.classList.remove('on');
    WD.res.textContent = '命 运 转 动 中 …';
    uiSnd('chainThrow');         // 转盘起转：铁环甩出去的破风

    // 落点不取扇区正中：在扇区内随机偏一点，观感才像真转。
    // 边界留安全边距（半角的 30%，最多 20°），避免压线看起来像"差一点转到下一格"。
    var mid = (s.a0 + s.a1) / 2;
    var half = Math.abs(s.a1 - s.a0) / 2;
    var margin = Math.min(20, half * 0.3);
    var landAngle = mid + (Math.random() * 2 - 1) * (half - margin);
    var need = (-90 - landAngle) % 360;         // 让落点角度正对顶部指针
    var from = WD.rot;
    var cur = ((from % 360) + 360) % 360;
    var delta = ((need - cur) % 360 + 360) % 360;
    var to = from + 1800 + delta;               // 五整圈 + 落点

    var t0 = 0, dur = 2100;                     // 转盘速度 ×2（原 4200ms）
    function frame(now) {
      if (!t0) t0 = now;
      var t = Math.min(1, (now - t0) / dur);
      var e = easeOut(t, 0.14, 0.86, 0.2, 1);
      applyRot(from + (to - from) * e);
      if (t < 1) requestAnimationFrame(frame);
      else landing(n, s);
    }
    requestAnimationFrame(frame);
  }

  function landing(n, s) {
    WD.busy = false;
    WD.done = true;              // 结果已定：本地手拨也不许再改
    var cfg = WD.cfg;
    uiSnd('adapt');              // 盘面停住：齿轮卡位的一声
    if (cfg === WHEELS.dodge && s.key === 'miss') uiSnd('blocked');
    else uiSnd('heal');
    var r = cfg.result[s.key];
    var txt = '<b>' + r[0] + '</b>' + r[1];
    if (cfg === WHEELS.fate) txt += '　·　命运已定';
    WD.res.innerHTML = txt;
    WD.res.classList.add('on');

    WD.next.onclick = null;
    WD.next.onclick = function () {
      uiSnd('ballTap');          // 收下结果
      WD.next.classList.remove('on');
      // 觉醒成功：离开轮盘时才切曲（重掷改判后不会留下错误的 BGM）
      if (cfg === WHEELS.judge && s.key === 'awake' && typeof global.huaiyuBgm === 'function') {
        global.huaiyuBgm('limit');
      }
      // 轮盘结果决定进入战斗时的状态：未察觉杀气 = 带伤开战
      if (cfg === WHEELS.dodge) RUN.ambush = (s.key === 'miss');
      if (cfg === WHEELS.fate) go(WHEELS.fate.route[s.key]);
      else go(n.nextOf[s.key]);
    };
    WD.next.classList.add('on');
    renderPriv();                // 落地后开放重掷
  }

  /* ============================================================
     战斗 · 直接复用主游戏的乱斗 1v1 引擎
     ------------------------------------------------------------
     · 技能 / 伤害 / 受击 / 物理 / 操作全部与新宿决战一致
     · 高专时期：领域、茈 槽位显示「？」，赫 50% 释放失败（仍进冷却），
                 被动反转术式封印
     · 盘星教时期：反转术式解禁、赫 不再失败、茈 解锁，领域仍显示「？」
     · 轮盘「未察觉杀气」→ 开场提示被偷袭并扣除 30% 生命值
     ============================================================ */
  var RUN = { ambush: false };        // 轮盘判定结果


  /* ---------------- 战前界面（VS 页） ---------------- */
  function enterBattle(n) {
    stage.setAttribute('data-state', 'none');
    dlgEl.style.opacity = '0';
    setScene('night', null);       // 战斗底图由 canvas 负责，先把上一幕的实景底图收掉
    battleEl.innerHTML = '';
    stopMapLoop();

    var R = n.rules || {};
    var hurt = !!(R.ambush && RUN.ambush);

    battleEl.appendChild(mk('div', 'b-veil'));
    // 左右两块斜切色域 + 中间光缝：左冷（咒力）右暖（杀气）
    battleEl.appendChild(mk('div', 'b-half l'));
    battleEl.appendChild(mk('div', 'b-half r'));
    battleEl.appendChild(mk('div', 'b-seam'));

    // 顶部斜切标题带：战斗 / 地图名 / 副题
    var banner = mk('div', 'b-banner');
    banner.appendChild(mk('span', 'b-kick', '战　斗'));
    banner.appendChild(mk('h1', 'b-name', n.mapName));
    banner.appendChild(mk('span', 'b-sub', n.sub || ''));
    battleEl.appendChild(banner);

    // 人物：左 = 我方（冷色一侧），右 = 敌方（暖色一侧）
    var vs = mk('div', 'b-vs');
    var left = mk('div', 'side l');
    var lim = mk('img'); lim.alt = ''; lim.src = CAST[n.mate].img;
    left.appendChild(lim);
    left.appendChild(mk('span', '', n.mateName));
    var mid = mk('div', 'vs', 'VS');
    var right = mk('div', 'side r');
    var rim = mk('img'); rim.alt = ''; rim.src = CAST[n.foe].img;
    right.appendChild(rim);
    right.appendChild(mk('span', '', n.foeName));
    vs.appendChild(left); vs.appendChild(mid); vs.appendChild(right);
    battleEl.appendChild(vs);

    // 进入战斗前的状态提示：被偷袭 / 察觉
    // （内侧再套一层 span —— 斜切只作用在外框上，文字保持正立）
    var warn = mk('div', 'b-warn' + (hurt ? ' bad' : ''));
    warn.innerHTML = hurt
      ? '<span><b>被 偷 袭</b>未察觉到背后的杀气 —— 生命值 -30%</span>'
      : '<span><b>察 觉</b>六眼捕捉到了杀气 —— 以完整状态迎战</span>';
    battleEl.appendChild(warn);

    // 开战：PRESS TO START + 斜切金按钮。
    // 底部不再挂技能说明条 —— 战前页只留构图，规则交给战斗 HUD 自己提示。
    var acts = mk('div', 'b-act');
    acts.appendChild(mk('div', 'b-press', 'PRESS TO START'));
    var startBtn = mk('button', 'b-btn');
    startBtn.type = 'button';
    startBtn.appendChild(mk('span', '', '开　战'));
    acts.appendChild(startBtn);
    battleEl.appendChild(acts);

    battleEl.classList.add('on');

    // 底图：huaiyu-maps 的场景，platforms 清空 = 去掉所有平台
    drawMap(n.map);
    startMapLoop();

    startBtn.addEventListener('click', function () { startDuel(n); });
  }

  /* ---------------- 战斗：直接交给主游戏的乱斗 1v1 引擎 ----------------
     怀玉篇的两场战斗不再自带一套战斗循环：调用 game.js 暴露的 startHuaiyuDuel，
     角色技能 / 伤害 / 受击 / 控制 / 物理全部与新宿决战一致，只替换地图与剧情规则。 */
  function startDuel(n) {
    var R = n.rules || {};
    var hurt = !!(R.ambush && RUN.ambush);
    var launch = global.startHuaiyuDuel;
    if (typeof launch !== 'function') { toast('战斗模块未就绪'); return; }

    battleEl.classList.remove('on');
    battleEl.innerHTML = '';
    stopMapLoop();
    if (mapCv) mapCv.classList.remove('on');
    // 收起剧情层（但不回主菜单），把画面完整交给战斗
    root.classList.remove('on');
    open = false;
    var t = document.getElementById('titleScreen');
    if (t) t.style.display = 'none';

    // 真要开打了：主游戏世界恢复运转，交给乱斗 1v1 引擎
    if (typeof global.setHyWorldPause === 'function') global.setHyWorldPause(false);

    launch({
      map: n.map,
      my: n.my || 'gojo',        // 夏油杰线：玩家操作夏油杰
      foe: n.foeKey || 'toji',   // n.foe 是立绘用的中文名 '伏黑甚尔'，角色 key 为 'toji'
      ally: n.ally || null,      // 夏油杰线：AI 队友五条悟
      rules: {
        locked: R.locked || [],
        herFail: R.herFail || 0,
        reverse: R.reverse !== false,
        foeHp: R.foeHp || 0,
        // BOSS 形态：万里锁全图勾取 / 三层平台 / 隐身 / 远程三件套
        boss: R.boss === true
      },
      hurt: hurt,
      onEnd: function (win) {
        // 打完回到剧情：按胜负进入对应节点
        root.classList.add('on');
        open = true;
        fit();
        go(win ? n.win : n.lose);
      }
    });
  }



  function drawMap(id) {
    var HM = global.HuaiyuMaps;
    if (!HM || !mapCtx) return false;
    var base = null;
    for (var i = 0; i < HM.MAPS.length; i++) if (HM.MAPS[i].id === id) { base = HM.MAPS[i]; break; }
    if (!base) return false;
    var map = {};
    for (var k in base) map[k] = base[k];
    map.platforms = [];                       // 去掉所有平台
    var s = SW / HM.HY.W;                     // 1440 → 960
    mapCtx.setTransform(1, 0, 0, 1, 0, 0);
    mapCtx.clearRect(0, 0, SW, SH);
    mapCtx.save();
    mapCtx.scale(s, s);
    HM.drawScene(mapCtx, map, { x: 0, y: 0 }, mapT, { w: HM.HY.W, h: HM.HY.H });
    mapCtx.restore();
    mapCv.classList.add('on');
    return true;
  }

  function startMapLoop() {
    stopMapLoop();
    var last = performance.now();
    function tick(now) {
      var dt = Math.min(64, now - last) / 1000;
      last = now;
      mapT += dt;
      drawMap(node && node.map);
      mapRAF = requestAnimationFrame(tick);
    }
    mapRAF = requestAnimationFrame(tick);
  }
  function stopMapLoop() {
    if (mapRAF) cancelAnimationFrame(mapRAF);
    mapRAF = 0;
    if (mapCv) mapCv.classList.remove('on');
  }

  /* ============================================================
     结局卡
     ============================================================ */
  var UNBROKEN_ENDING_KEY = 'xxjz.huaiyu.unbroken.v1';
  var unbrokenEnding = false;
  function hasUnbrokenEnding() {
    if (unbrokenEnding) return true;
    try { unbrokenEnding = global.localStorage.getItem(UNBROKEN_ENDING_KEY) === '1'; } catch (e) {}
    return unbrokenEnding;
  }
  function recordUnbrokenEnding(id) {
    if (id !== 'e1' || hasUnbrokenEnding()) return false;
    unbrokenEnding = true;
    var saved = false;
    try { global.localStorage.setItem(UNBROKEN_ENDING_KEY, '1'); saved = true; } catch (e) {}
    return saved ? true : 'pending';
  }
  function enterEnding(n, id) {
    setScene(n.scene || 'blood', n.bg);
    endEl.classList.toggle('has-photo', !!n.bg);
    // 有底图但没立绘（画面自己就是那一幕）：遮罩轻一半，别把图压成黑块
    endEl.classList.toggle('no-cast', !!n.bg && !(n.portrait && CAST[n.portrait]));
    stage.setAttribute('data-state', 'none');
    dlgEl.style.opacity = '0';
    endEl.innerHTML = '';

    endEl.appendChild(mk('div', 'veil'));
    if (n.portrait && CAST[n.portrait]) {
      var p = mk('img', 'portrait');
      p.alt = ''; p.src = CAST[n.portrait].img;
      endEl.appendChild(p);
    }
    var card = mk('div', 'card');
    card.appendChild(mk('div', 'kick', n.kick + '　<i>怀玉 · 玉折</i>'));
    card.appendChild(mk('h2', '', n.title));
    card.appendChild(mk('div', 'sub', n.sub));
    card.appendChild(mk('div', 'line', n.line));
    var reward = recordUnbrokenEnding(id);
    if (reward) card.appendChild(mk('div', 'sub', reward === true ? '已解锁皮肤：五条悟 · 夏日闲游' :
      '本局已解锁皮肤：五条悟 · 夏日闲游（本地存储不可用，重进前请确认已保存）'));

    var acts = mk('div', 'acts');
    var again = mk('button', 'b-btn ghost', '回 命 运 轮 盘');
    again.addEventListener('click', function () { go('root'); });
    var back = mk('button', 'b-btn', '返 回 主 界 面');
    back.addEventListener('click', function () { close(); });
    acts.appendChild(again);
    acts.appendChild(back);
    card.appendChild(acts);

    endEl.appendChild(card);
    endEl.classList.add('on');
  }

  /* ============================================================
     导出
     ============================================================ */
  global.HuaiyuStory = {
    start: start,
    close: close,
    go: go,
    hasUnbrokenEnding: hasUnbrokenEnding,
    get open() { return open; }
  };

})(window);
