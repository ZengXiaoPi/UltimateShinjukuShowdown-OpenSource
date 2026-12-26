// ---------- 全屏 ----------
// 只在「进入战斗」时全屏（开战 / 再战 / 乱斗开打 / 进入乱斗回合），
// 战斗结算后自动退出全屏回到窗口。主界面、选人、设置里不做任何全屏动作。

// 全屏请求成功后尽量把方向锁到横屏（安卓 Chrome / WebView 支持；iOS 会抛错，直接忽略）。
// 作用：手机上开着「方向锁定」的玩家，进战斗也会被强制转成横屏。
function lockLandscape() {
  try {
    const so = window.screen && window.screen.orientation;
    if (!so || typeof so.lock !== 'function') return;
    const r = so.lock('landscape');
    if (r && r.catch) r.catch(() => {});
  } catch (e) {}
}

function ensureFullscreen() {
  if (IS_TABLET) return;                                                        // 平板：全屏切换会留下旧画面纹理，不走这条路径
  if (document.fullscreenElement || document.webkitFullscreenElement) return;   // 已在全屏：什么都不做
  if (document.fullscreenEnabled === false) return;                             // 浏览器不支持
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req) return;
  try {
    const p = req.call(el, { navigationUI: 'hide' });
    if (p && p.then) p.then(() => { lockLandscape(); }).catch(() => {});
    else if (p && p.catch) p.catch(() => {});
  } catch (e) {}
}
function tryFullscreen() {
  if (NETG.on || settings.autoBattleFullscreen === false) return;
  // 横屏那件事在 toy-screen.js 里自己启动（进页面就转），这里只负责网页层的全屏兜底。
  ensureFullscreen();
}

// 进出全屏后画面尺寸变了：重排画布与触控按键
document.addEventListener('fullscreenchange', () => {
  fitTouchScale();
  fitTitleScale();
  fitSelectScale();
  // 全屏切换改变了视口：按当前状态补画一帧（战斗中也画，否则会留一帧旧画面）
  if ((paused || state === 'play' || state === 'win' || state === 'lose') && battleEntitiesReady()) render();
});
document.addEventListener('webkitfullscreenchange', () => {
  fitTouchScale();
  fitTitleScale();
  fitSelectScale();
  if ((paused || state === 'play' || state === 'win' || state === 'lose') && battleEntitiesReady()) render();
});

// ---------- B站 App 内：容器横屏（Toy SDK setContainerMode）----------
// 进战斗时由原生容器直接切成横屏，绕开手机的系统方向锁定；回主界面还原成跟随系统。
// 端外（PC / 手机浏览器 / 微信内置）拿不到这个能力，ToyScreen 会静默放弃，
// 继续走上面那套「全屏 + screen.orientation.lock + 竖屏提示 + CSS 转 #wrap」的兜底。
// 详见 toy-screen.js 顶部的说明。
function bindToyViewport() {
  if (!window.ToyScreen) return;
  window.ToyScreen.onChange(function () {
    // 容器换了方向 / 尺寸：重排画布与触控按键，并把帧计时器归零 ——
    // 旋转花掉的那几百毫秒要是被算进 dt，第一帧会直接跳（虽然 Math.min(50, …) 兜住了，
    // 但表现就是画面一顿）。这里纯粹是显示层的事，绝不碰 battleFrame / REC / REW，
    // 否则回放与回卷会因为「转了个屏」而分叉。
    settleViewportFit();
    last = performance.now();
    acc = 0;
    try { if ((paused || state === 'play' || state === 'win' || state === 'lose') && battleEntitiesReady()) render(); } catch (e) {}
  });
}
// toy.js 在 game.js 后加载，等两份脚本都执行后再注册。
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bindToyViewport, { once: true });
} else {
  bindToyViewport();
}

// 画布物理分辨率跟随显示尺寸（×DPR），并封顶 1920 —— 即 1080P。
// 不封顶时，高分屏 / 全屏下画布会膨胀到 700 万像素以上（例如 DPR=2 的 3600×2029），
// 而幻兽琥珀的咒力风暴是整屏 lighter 叠色、开销严格按「像素面积」走 —— 那才是全屏掉帧的主因。
// 1920×1080 是画质底线：再往上没有观感收益却成倍吃性能，往下则会糊。
// （若屏幕本身就小于 1080P，则按屏幕实际尺寸走，不做无意义的超采样。）
const MAX_CANVAS_W = 1920;
function fitCanvas() {
  // 显示尺寸先按 JS 算好的像素值落位：老内核（Chromium<79）会把 CSS 的
  // width:min(98vw, calc(94vh*16/9)) 整条丢弃，画布会回落到 1920×1080 的固有尺寸。
  if (typeof window.__fitCanvasBox === 'function') window.__fitCanvasBox();
  // 在游戏容器更新后再量编成卡片，避免使用缩放前的宽高。
  if (brawlSetupVisible()) fitBrawlScale();
  if (!cv.clientWidth) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  // 只降低低档的物理像素量。逻辑坐标、CSS 尺寸和中高档最低宽度不变。
  const w = battleCanvasWidth(cv.clientWidth, dpr, qualityCap());
  const h = Math.round(w * 9 / 16);
  if (cv.width !== w || cv.height !== h) {
    cv.width = w; cv.height = h;
    if (gojo) warmVoidTextures();          // 画布重建 = 无量空处的贴图作废，趁现在重新烘（幂等，按尺寸判定）
  }
  SCALE = w / W;
  renderer.resize();
  // 改画布尺寸会连内容一起清掉：暂停时画面是定格不重绘的，这里补画一帧，
  // 否则暂停菜单背后会变成黑屏（例如暂停中切全屏 / 转屏 / 缩放窗口）。
  if (paused && battleEntitiesReady()) render();
}
function battleCanvasWidth(cssWidth, dpr, cap) {
  return Math.max(Math.min(960, cap), Math.min(Math.round(cssWidth * dpr), Math.min(MAX_CANVAS_W, cap)));
}
// ---- 手机按键布局（来自「按键配置.json」，960×540 基准，按实际画布尺寸等比缩放） ----
const TOUCH_LAYOUT = {
  'tb-blue':   { cx: 791, cy: 427, r: 30 },   // 苍
  'tb-red':    { cx: 848, cy: 385, r: 30 },   // 赫
  'tb-purple': { cx: 924, cy: 373, r: 30 },   // 茈
  'tb-blink':  { cx: 700, cy: 500, r: 30 },   // 瞬移
  'tb-atk':    { cx: 780, cy: 498, r: 30 },   // 体术
  'tb-jump':   { cx: 880, cy: 480, r: 50 },   // 跳跃（比其它大一圈）
  'tb-domain': { cx: 620, cy: 500, r: 30 },   // 领域展开
  'tb-emote':  { cx: 916, cy: 196, r: 24 },   // 表情（右侧中间偏上，全模式可用且可调）
};
const JOY_DEFAULT = { cx: 130, cy: 430, r: 60 };
let JOY_R = JOY_DEFAULT.r;                     // 摇杆基准半径（可调）
let JOY_FIXED = { cx: JOY_DEFAULT.cx, cy: JOY_DEFAULT.cy };   // 固定摇杆的中心（960×540 基准，可调）
let touchUiScale = 1;
// ---- 虚拟按键布局存档：位置 / 大小 / 透明度跨会话保留 ----
const TOUCH_DEF = JSON.parse(JSON.stringify(TOUCH_LAYOUT));   // 出厂布局（恢复默认用）
const TOUCH_STORE = 'shinjukuTouch.v1';
const TOUCH_PRESETS = {
  default: { layout: TOUCH_DEF, joy: JOY_DEFAULT },
  custom: { layout: TOUCH_DEF, joy: JOY_DEFAULT },
  grid: {
    layout: {
      'tb-blue': { cx: 696, cy: 386, r: 34 },
      'tb-red': { cx: 786, cy: 386, r: 34 },
      'tb-purple': { cx: 876, cy: 386, r: 34 },
      'tb-blink': { cx: 696, cy: 478, r: 36 },
      'tb-atk': { cx: 786, cy: 478, r: 45 },
      'tb-jump': { cx: 876, cy: 478, r: 36 },
      'tb-domain': { cx: 876, cy: 302, r: 34 },
      'tb-emote': { cx: 916, cy: 196, r: 24 },
    },
    joy: { cx: 142, cy: 438, r: 64 },
  },
  arc: {
    layout: {
      'tb-blue': { cx: 736, cy: 398, r: 33 },
      'tb-red': { cx: 808, cy: 371, r: 34 },
      'tb-purple': { cx: 887, cy: 385, r: 34 },
      'tb-blink': { cx: 738, cy: 480, r: 36 },
      'tb-atk': { cx: 831, cy: 477, r: 48 },
      'tb-jump': { cx: 916, cy: 480, r: 34 },
      'tb-domain': { cx: 910, cy: 302, r: 35 },
      'tb-emote': { cx: 916, cy: 196, r: 24 },
    },
    joy: { cx: 151, cy: 408, r: 71 },
  },
};
let touchPreset = 'default';
let touchMovement = 'stick';
let touchProfiles = {};
const touchDirectionPointers = new Map();
let touchOpacity = 1;
let touchEditOpen = false;
function applyTouchOpacity() {
  if (touchUI) touchUI.style.opacity = String(touchOpacity);
  const em = document.getElementById('friendEmoteDock');
  if (em && !em.classList.contains('in-draft')) em.style.opacity = String(touchOpacity);
}
function applyTouchProfile(profile) {
  const preset = TOUCH_PRESETS[touchPreset];
  for (const id in TOUCH_LAYOUT) {
    const saved = (profile && profile.layout && profile.layout[id]) || {};
    const base = preset.layout[id];
    TOUCH_LAYOUT[id].cx = Number.isFinite(saved.cx) ? clamp(saved.cx, 0, W) : base.cx;
    TOUCH_LAYOUT[id].cy = Number.isFinite(saved.cy) ? clamp(saved.cy, 0, H) : base.cy;
    TOUCH_LAYOUT[id].r = Number.isFinite(saved.r) ? clamp(saved.r, 20, 72) : base.r;
  }
  const j = (profile && profile.joy) || {};
  JOY_FIXED.cx = Number.isFinite(j.cx) ? clamp(j.cx, 0, W) : preset.joy.cx;
  JOY_FIXED.cy = Number.isFinite(j.cy) ? clamp(j.cy, 0, H) : preset.joy.cy;
  JOY_R = Number.isFinite(j.r) ? clamp(j.r, 24, 90) : preset.joy.r;
  touchOpacity = profile && Number.isFinite(profile.opacity) ? clamp(profile.opacity, 0.2, 1) : 1;
  applyTouchOpacity();
}
function loadTouchLayout() {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(TOUCH_STORE) || 'null'); } catch (e) {}
  touchProfiles = {}; touchPreset = 'default'; touchMovement = 'stick';
  if (saved && saved.profiles && typeof saved.profiles === 'object') touchProfiles = saved.profiles;
  else if (saved && saved.layout) touchProfiles = { default: saved };
  if (saved && Object.prototype.hasOwnProperty.call(TOUCH_PRESETS, saved.preset)) touchPreset = saved.preset;
  if (saved && saved.movement === 'arrows') touchMovement = 'arrows';
  if (saved && saved.profiles && saved.presetRevision !== 2) {
    const previous = {
      grid: [[695,388,32], [781,388,32], [867,388,32], [695,476,33], [781,476,39], [867,476,39], [867,304,34]],
      arc: [[746,369,34], [827,350,34], [907,378,34], [726,454,38], [820,465,49], [916,478,34], [832,263,36]],
    };
    for (const [key, positions] of Object.entries(previous)) {
      const layout = touchProfiles[key] && touchProfiles[key].layout;
      if (!layout) continue;
      Object.keys(TOUCH_PRESETS[key].layout).forEach((id, i) => {
        if (!positions[i]) return;
        const old = layout[id];
        const [cx, cy, r] = positions[i];
        if (old && old.cx === cx && old.cy === cy && old.r === r) delete layout[id];
      });
    }
  }
  applyTouchProfile(touchProfiles[touchPreset]);
  syncTouchChoices();
}
function syncTouchChoices() {
  const labels = [];
  for (const [id, value] of [['optTouchPreset', touchPreset], ['optTouchMovement', touchMovement]]) {
    for (const button of document.getElementById(id).querySelectorAll('button')) {
      const selected = button.dataset.value === value;
      button.classList.toggle('sel', selected);
      button.setAttribute('aria-pressed', String(selected));
      if (selected) labels.push(button.textContent.trim());
    }
  }
  document.getElementById('touchLayoutSummary').textContent = labels.join(' · ');
}
function saveTouchLayout() {
  const layout = {};
  for (const id in TOUCH_LAYOUT) layout[id] = Object.assign({}, TOUCH_LAYOUT[id]);
  touchProfiles[touchPreset] = {
    layout, joy: Object.assign({}, JOY_FIXED, { r: JOY_R }), opacity: touchOpacity,
  };
  try {
    localStorage.setItem(TOUCH_STORE, JSON.stringify({
      presetRevision: 2, preset: touchPreset, movement: touchMovement, profiles: touchProfiles,
    }));
    if (window.ToyProfileSync) window.ToyProfileSync.notify('touch');
  } catch (e) {}
}
function selectTouchPreset(key) {
  if (!Object.prototype.hasOwnProperty.call(TOUCH_PRESETS, key) || key === touchPreset) return;
  joyReset();
  if (touchEditOpen) teSelect(null);
  touchPreset = key;
  syncTouchChoices();
  if (key !== 'custom' || touchProfiles.custom) applyTouchProfile(touchProfiles[key]);
  layoutTouchUI();
  saveTouchLayout();
}
function selectTouchMovement(mode) {
  if (mode !== 'stick' && mode !== 'arrows') return;
  joyReset();
  if (touchEditOpen) teSelect(null);
  touchMovement = mode;
  syncTouchChoices();
  layoutTouchUI();
  saveTouchLayout();
}

// 表情虚拟按钮独立定位（挂在 #wrap 下，电脑端不显示 #touchUI 时也要正常按 960×540 坐标排版）
function layoutEmoteBtn() {
  const dock = document.getElementById('friendEmoteDock');
  if (!dock || !cv || !cv.offsetWidth) return;
  if (dock.classList.contains('in-draft')) {
    dock.style.left = '';
    dock.style.top = '';
    dock.style.width = '';
    dock.style.height = '';
    dock.style.opacity = '';
    return;
  }
  const L = TOUCH_LAYOUT['tb-emote'];
  if (!L) return;
  const s = cv.offsetWidth / 960;
  touchUiScale = s;
  const d = L.r * 2 * s;
  dock.style.width = d + 'px';
  dock.style.height = d + 'px';
  dock.style.left = (cv.offsetLeft + L.cx * s - d / 2) + 'px';
  dock.style.top = (cv.offsetTop + L.cy * s - d / 2) + 'px';
  dock.style.opacity = String(touchOpacity);
  if (typeof layoutEmoteMenu === 'function') layoutEmoteMenu();
}

// 把 960×540 的配置映射到画布实际显示区域
let touchLaidOut = false;
function layoutTouchUI() {
  layoutEmoteBtn();
  if (!cv.offsetWidth) { touchLaidOut = false; return; }
  // 用 offset*（布局坐标）而不是 getBoundingClientRect（屏幕坐标）：
  // 手机竖屏会自动把 #wrap 转 90°，布局坐标不受这个旋转影响。
  if (!touchUI.offsetWidth) { touchLaidOut = false; return; }
  const s = cv.offsetWidth / 960;
  touchUiScale = s;
  const ox = cv.offsetLeft - touchUI.offsetLeft;   // 画布左上角在 touchUI 坐标系里的偏移
  const oy = cv.offsetTop - touchUI.offsetTop;
  for (const id in TOUCH_LAYOUT) {
    if (id === 'tb-emote') continue;
    const L = TOUCH_LAYOUT[id], el = document.getElementById(id);
    if (!el) continue;
    const d = L.r * 2 * s;
    el.style.width = d + 'px';
    el.style.height = d + 'px';
    el.style.left = (ox + L.cx * s - d / 2) + 'px';
    el.style.top = (oy + L.cy * s - d / 2) + 'px';
    el.style.right = 'auto';
    el.style.bottom = 'auto';
    el.style.transform = 'none';
    el.style.fontSize = Math.max(8, L.r * s * 0.46) + 'px';
  }
  const jd = JOY_R * 2 * s;
  joy.style.width = jd + 'px';
  joy.style.height = jd + 'px';
  joy.style.transform = 'none';
  joy.style.transformOrigin = 'left top';
  joy.style.bottom = 'auto';
  joy.style.left = (ox + JOY_FIXED.cx * s - jd / 2) + 'px';
  joy.style.top = (oy + JOY_FIXED.cy * s - jd / 2) + 'px';
  const arrows = touchMovement === 'arrows';
  joy.style.display = arrows ? 'none' : 'block';
  touchUI.classList.toggle('touch-arrows', arrows);
  const pad = document.getElementById('touchArrows');
  const halfW = 1.6 * JOY_R, halfH = 1.05 * JOY_R;
  pad.style.width = (2 * halfW * s) + 'px';
  pad.style.height = (2 * halfH * s) + 'px';
  pad.style.left = (ox + (clamp(JOY_FIXED.cx, halfW, W - halfW) - halfW) * s) + 'px';
  pad.style.top = (oy + (clamp(JOY_FIXED.cy, halfH, H - halfH) - halfH) * s) + 'px';
  pad.style.fontSize = Math.max(12, JOY_R * s * 0.44) + 'px';
  joyKnob.style.width = (jd * 0.44) + 'px';
  joyKnob.style.height = (jd * 0.44) + 'px';
  // 触摸判定区跟着摇杆本身走（以前是铺满左半屏：布局里把摇杆挪到右边之后，
  // 手指落在右半边根本到不了 #joyZone，摇杆就拖不动了）
  const jz = document.getElementById('joyZone');
  if (jz) {
    jz.style.display = arrows ? 'none' : '';
    jz.style.left = joy.style.left;
    jz.style.top = joy.style.top;
    jz.style.width = jd + 'px';
    jz.style.height = jd + 'px';
  }
  applyTouchOpacity();                         // 透明度是玩家设定，每次重排都套回去
  touchLaidOut = true;
}

// 触控 UI 随画布显示尺寸等比缩放（画布在手机上被缩小，按钮也按比例缩小）
function fitTouchScale() {
  fitCanvas();
  if (typeof fitEmoteConfigViewport === 'function') fitEmoteConfigViewport();
  const s = clamp(cv.clientWidth / 960, 0.5, 1);
  document.documentElement.style.setProperty('--uis', s);
  layoutTouchUI();
}
function fitViewportUI() {
  fitTouchScale();
  fitEndScale();
  fitTitleScale();
  fitKeysScale();            // 设置面板开着时转屏 / 缩放也要重新贴合
  // 画布与 wrap 的重排可能比 resize 事件晚一拍，等布局落定再贴合一次（幂等，多调无害）
  setTimeout(fitKeysScale, 120);
  if (state === 'start') { fitSelectScale(); paintSelBg(); }
}

let viewportFitPending = false;
let viewportFitTimers = [];
function queueViewportFit() {
  if (viewportFitPending) return;
  viewportFitPending = true;
  requestAnimationFrame(() => {
    viewportFitPending = false;
    fitViewportUI();
  });
}
function settleViewportFit() {
  queueViewportFit();
  for (const timer of viewportFitTimers) clearTimeout(timer);
  viewportFitTimers = [120, 300, 650].map(delay => setTimeout(queueViewportFit, delay));
}
window.addEventListener('resize', queueViewportFit);
window.addEventListener('orientationchange', settleViewportFit);
if (window.visualViewport && window.visualViewport.addEventListener) {
  window.visualViewport.addEventListener('resize', queueViewportFit);
}
// 注意：首次调用放在 touchUI / joy 这些常量定义之后（否则会撞上 TDZ）
