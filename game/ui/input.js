// ---------- 输入 ----------
window.addEventListener('keydown', (e) => {
  const k = eventKeyId(e);
  if (replayExitPending) {
    if (k === 'escape') { e.preventDefault(); document.getElementById('replayKeepWatching').click(); }
    if (k === 'tab') {
      e.preventDefault();
      const keep = document.getElementById('replayKeepWatching'), exit = document.getElementById('replayConfirmExit');
      (document.activeElement === keep ? exit : keep).focus();
    }
    return;
  }
  if (touchDisableTrigger) {
    if (k === 'escape') { e.preventDefault(); resolveTouchDisable(false); }
    return;
  }
  // 被作弊面板独占的键（开了 REWIND 时的 ←）：这一下哪怕回不了卷（演出中 / 暂停 /
  // 已经倒下 / 帧数不够），也不能落进游戏输入。同一元素上的监听器之间
  // stopPropagation 拦不住彼此，所以这条闸门必须长在游戏自己身上。
  if (rewindKeyTaken && rewindKeyTaken(k) && !keyListen && !touchEditOpen) { e.preventDefault(); return; }

  // 正在调虚拟按键：键盘只留给编辑器（Esc 退出），别把按键漏进战斗
  if (touchEditOpen) {
    e.preventDefault();
    if (k === 'escape') closeTouchEditor();
    return;
  }
  // 组合快捷键留给浏览器；Ctrl 本身可绑定。
  if (e.metaKey || e.altKey || (e.ctrlKey && k !== 'control')) return;
  // 正在改键：这一个按键只用来设定键位，不进入游戏输入
  if (keyListen) {
    if (k === 'escape') { e.preventDefault(); keyListen = null; renderKeyList(); return; }
    const clear = isOptionalKey(keyListen) && k === 'backspace';
    if (!clear && !bindableKey(k)) return;
    e.preventDefault();
    if (assignKey(keyListen, clear ? '' : k) === false) return;
    keyListen = null;
    renderKeyList();
    return;
  }
  // Esc：键位面板 / 表情配置弹窗还开着就先收面板；表情面板开着先收表情面板；选人抽屉开着就收抽屉；否则战斗中呼出 / 收起暂停菜单
  if (k === 'escape') {
    e.preventDefault();
    if (replayOn) { if (!replayClean) endReplay(false); return; } // 普通回放保留 Esc 退出
    if (typeof closeEmoteConfig === 'function' && closeEmoteConfig()) return;
    if (keysPanelOpen()) { closeKeys(); return; }
    if (typeof closeFriendEmoteMenu === 'function' && closeFriendEmoteMenu()) return;
    if (charDrawerOpen) { closeCharDrawer(); return; }
    if (paused) { resumeBattle(); return; }
    if (state === 'play') setPaused(true);
    return;
  }
  if (replayOn) return;                   // 回放中掐断实况输入：画面由录像事件流驱动
  if (KEY2ACT[k] === 'restart') {
    if (keysPanelOpen() || !['play', 'win', 'lose'].includes(state)) return;
    e.preventDefault();
    if (!e.repeat) quickRestart();
    return;
  }
  if (paused) return;                     // 暂停中不吃任何游戏输入
  // 表情快捷键（纯视觉，不进战斗输入与录像；战斗中全模式 + 联机选人界面均可用）
  if (!e.repeat && typeof handleEmoteKeydown === 'function' && handleEmoteKeydown(e, k)) return;
  keys[k] = true;
  // 联机：只记物理状态，动作一律留到帧首统一派发（帧间出招 = 随机流错位 = 分岔）
  if (NETG.on) {
    /* ★ 但「按下」这一瞬间不能只留在 keys 里：锁步帧在等对面输入时会整段停住，
       一次很快的点按（按下又抬起）可能完全落在停住的那段时间，采样时手已经松开了，
       这一帧就整个丢掉了 —— 表现就是「跳跃 / 出招要按好几下才有反应」。
       这里跟触摸键同一套做法：按下的那一拍补一个脉冲闩，下一次采样无条件带上，采完即清。 */
    if (state === 'play' && !e.repeat) {
      const a1 = actionForKey(k);
      if (a1 && NET_ACTS.indexOf(a1) >= 0) NETG.tap[a1] = 1;
    }
    if (state === 'play') e.preventDefault();
    return;
  }
  if (state !== 'play') return;
  if (actionForKey(k) || (p2On() && actionForKey2(k))) e.preventDefault();
  // ---------- 本地双人：这一下归 2P 就交给 2P，1P 那条链一个字都不动 ----------
  // 判据只有一条：这个物理键绑在 2P 的表里、且没被 1P 显式绑走（两边撞同一个键时以 1P 为准）。
  // 放在录像之前：2P 的输入不属于 1P 的事件流。
  if (p2On() && state === 'play') {
    const a2 = actionForKey2(k);
    if (a2 && !isEmoteAction(a2) && (!KEY2ACT[k] || KEY2ACT[k] === 'trainReset' || isEmoteAction(KEY2ACT[k]))) { if (!e.repeat) p2KeyAction(a2); return; }
  }
  if (!e.repeat) { const a0 = actionForKey(k); if (a0 && !isEmoteAction(a0)) recEvent('kd', a0); }   // 录制：按下（dispatch 时会重放同一套守卫）
  if (e.repeat) return; // 跳跃/瞬移/技能不响应长按重复
  const a1 = actionForKey(k);
  if (!isEmoteAction(a1)) p1Act(a1);
});
window.addEventListener('keyup', (e) => {
  const k = eventKeyId(e);
  keys[k] = false;
  const a0 = actionForKey(k);
  if (a0 && a0 !== 'restart' && !isEmoteAction(a0)) recEvent('ku', a0);             // 录制：抬起（keyup 不受暂停守卫，实况本来也这样清）
});

// 鼠标按键走同一套键位、录像和联机输入。
function mouseAsKey(btn, isDown) {
  window.dispatchEvent(new KeyboardEvent(isDown ? 'keydown' : 'keyup', { key: 'mouse' + btn }));
}
function bindMouseKeys() {
  if (!cv) return;
  const held = new Set();
  const handledAux = new Set();
  window.addEventListener('mousedown', e => {
    if ((e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) || e.button < 0 || e.button > 4) return;
    handledAux.delete(e.button);
    const key = 'mouse' + e.button;
    const bound = actionForKey(key) || (!NETG.on && p2On() && actionForKey2(key));
    if (!keyListen && (e.target !== cv || !bound || paused || keysPanelOpen() ||
        !['play', 'win', 'lose'].includes(state))) return;
    if (e.button !== 0) {
      handledAux.add(e.button);
      e.preventDefault();
    }
    held.add(e.button);
    mouseAsKey(e.button, true);
  }, true);
  window.addEventListener('mouseup', e => {
    if (!held.delete(e.button)) return;
    if (e.button !== 0) e.preventDefault();
    mouseAsKey(e.button, false);
  }, true);
  window.addEventListener('auxclick', e => {
    if (handledAux.delete(e.button)) e.preventDefault();
  }, true);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('blur', () => {
    for (const button of held) mouseAsKey(button, false);
    held.clear();
    handledAux.clear();
  });
}
bindMouseKeys();

// 尺寸变化（缩放 / 旋转屏幕）后，清掉选人界面的残影并重画立绘，
// 否则残影还停在旧尺寸上，会被 CSS 拉伸成一大一小两个人物。
function resetSelGhost() {
  const gh = document.getElementById('selGhost');
  selAnim.ghost = 0;
  if (!gh) return;
  gh.style.opacity = '0';
  gh.style.display = 'none';
  gh.style.transform = 'none';
  try {
    const c = gh.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, gh.width, gh.height);
  } catch (e) {}
}
// ---------- 手机操作 ----------
// ---- 设备自动识别：手机 / 平板默认打开虚拟按键 ----
const IS_TOUCH_DEVICE = (() => {
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod|Mobile|HarmonyOS|Windows Phone|Tablet|PlayBook|Silk/i.test(ua)) return true;
  const coarse = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  return !!coarse && (navigator.maxTouchPoints || 0) > 0;   // 触屏笔记本不算（有鼠标）
})();
// 平板（最短边 ≥ 600 CSS px，手机最大约 480）：这类设备的浏览器在切全屏的那一两帧会把旧的合成图层留成一张纹理，
// 表现就是画面停在开战前、但战斗已经在跑（能听到音效）。网页本身已经铺满视口，平板不再请求全屏。
const IS_TABLET = IS_TOUCH_DEVICE && Math.min(window.screen.width || 0, window.screen.height || 0) >= 600;
let mobileCtl = IS_TOUCH_DEVICE;
// 手机 / 平板 + 画质「低」时压掉发光。想保留全特效的手机玩家把画质切到中/高即可（见 setQuality）
FX_LOW = IS_TOUCH_DEVICE && qualityNow() === 'low';
if (IS_TOUCH_DEVICE) document.documentElement.classList.add('touch');   // 竖屏提示只对手机生效
let touchAxis = 0, joyId = null, joyMouse = false;
let joyDownAxis = 0;          // 摇杆纵向：1 = 往下拉（平台上按住可下坠）
const touchUI = document.getElementById('touchUI');
const joy = document.getElementById('joy');
const joyKnob = document.getElementById('joyKnob');
loadTouchLayout();    // 先读玩家保存的按键布局 / 透明度，再算第一次位置
fitTouchScale();      // 此时 touchUI / joy / joyKnob 都已就绪

// ---------- 竖屏提示 ----------
// 旧实现是 CSS 媒体查询 (orientation: portrait) + 全屏遮罩，玩家没有任何出口。
// 问题在于 orientation 判断的是「窗口」宽高比，不是设备朝向：
// 平板开分屏 / 平行视界 / 多窗口时，游戏只拿到半屏宽度 —— 窗口是竖的、设备却是横的，
// 旋转设备不可能让它变横屏，于是玩家会永久卡在提示页。
// 现在改成 JS 判断，并把两种成因分开提示，且永远保留「继续游玩」的出口。
function deviceIsPortrait() {
  // 先看 window.orientation（0/180 竖、±90 横）：它是「界面朝向」，手机上比
  // screen.orientation.type 更贴合实际 —— 后者在部分内核对齐的是屏幕而非窗口，
  // 分屏 / 多窗口 / 旧 WebView 里会给出相反的答案，把「竖屏锁定」误判成「分屏」。
  if (typeof window.orientation === 'number') return Math.abs(window.orientation) !== 90;
  try {
    const so = window.screen && window.screen.orientation;
    if (so && typeof so.type === 'string' && so.type) return so.type.indexOf('portrait') === 0;
  } catch (e) {}
  return window.innerHeight >= window.innerWidth;
}

// ---- 竖屏提示：按平台给不同的「解锁方向」指引 ----
// iPhone 的浏览器既没有 requestFullscreen 也没有 screen.orientation.lock，
// 网页无法强制横屏 —— 只能把「怎么解开竖屏锁定」一步步画给玩家看。
function rotPlatform() {
  const ua = navigator.userAgent || '';
  // 内置浏览器：拿不到全屏 / 横屏，指引改成「用浏览器打开」
  if (/MicroMessenger|QQ\/|Weibo|AlipayClient|DingTalk|baiduboxapp/i.test(ua)) return 'inapp';
  if (/iPad|iPhone|iPod/.test(ua)) return 'ios';
  if (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) return 'ios';   // iPadOS 13+ 伪装成 Mac
  return 'android';
}
const ROT_ICON = {
  ios: '<svg viewBox="0 0 24 24"><rect x="5.5" y="10" width="13" height="9.5" rx="2.2"/>' +
       '<path d="M8.6 10V7.4a3.4 3.4 0 0 1 6.8 0V10"/></svg>',
  android: '<svg viewBox="0 0 24 24"><path d="M4.2 12a7.8 7.8 0 0 1 12.6-6"/>' +
       '<path d="M17.2 3.4V7.2h-3.8"/><path d="M19.8 12a7.8 7.8 0 0 1-12.6 6"/>' +
       '<path d="M6.8 20.6v-3.8h3.8"/></svg>',
  inapp: ''
};
const ROT_TEXT = {
  ios: {
    title: '请旋转手机至横屏',
    steps: '<b>①</b> 从屏幕<u>右上角</u>往下拉，打开「控制中心」<br>' +
           '<b>②</b> 点一下那颗<b>锁</b>图标（高亮＝锁着，点灰＝解锁）<br>' +
           '<b>③</b> 把手机横过来，游戏会自动铺满',
    sub: 'iPhone 不允许网页强制横屏，按上面解开一次之后就一直有效'
  },
  android: {
    title: '请旋转手机至横屏',
    steps: '<b>①</b> 从屏幕<u>顶端</u>往下拉，打开快捷面板<br>' +
           '<b>②</b> 找到并打开「<b>自动旋转</b>」（图标变亮）<br>' +
           '<b>③</b> 把手机横过来，游戏会自动铺满',
    sub: '有的手机叫「屏幕旋转」或「方向锁定」'
  },
  inapp: {
    title: '请在浏览器中打开',
    steps: '<b>①</b> 点右上角的「<b>···</b>」<br>' +
           '<b>②</b> 选「<b>在浏览器打开</b>」<br>' +
           '<b>③</b> 在新页面里把手机横过来',
    sub: '微信 / QQ 内置浏览器不支持横屏与全屏，换到浏览器就正常了'
  }
};

let rotSig = '';                 // 上一次的提示状态签名，没变化就不碰 DOM
function updateRotateTip() {
  const tip = document.getElementById('rotateTip');
  if (!tip) return;
  const portraitView = !window.__gameLandscapeFit && window.innerHeight > window.innerWidth * 1.02;
  // 战斗中（全屏）以及结算界面不弹，免得盖住战场 / 结果面板
  const inBattle = (state === 'play' || state === 'win' || state === 'lose')
    || !!(document.fullscreenElement || document.webkitFullscreenElement);
  const show = IS_TOUCH_DEVICE && portraitView && !inBattle;

  const flat = show && !deviceIsPortrait();   // 设备横着、窗口却竖着 → 分屏 / 多窗口
  const plat = (show && !flat) ? rotPlatform() : '';
  const sig = (show ? '1' : '0') + (flat ? 'f' : 'p') + plat;
  if (sig === rotSig) return;                 // 状态没变，什么都不做
  rotSig = sig;

  if (!show) { tip.classList.remove('show'); return; }

  tip.classList.toggle('flat', flat);
  const t = document.getElementById('rotTitle');
  const st = document.getElementById('rotSteps');
  const s = document.getElementById('rotSub');
  if (flat) {
    if (t) t.textContent = '当前窗口不是横屏';
    if (st) st.innerHTML = '';
    if (s) s.innerHTML = '检测到分屏 / 平行视界 / 多窗口<br>游戏只拿到一半宽度，画面被压成了竖的<br>退出分屏后会自动恢复；若并没有开分屏，那就是竖屏锁定没关';
  } else {
    const cfg = ROT_TEXT[plat] || ROT_TEXT.android;
    if (t) t.textContent = cfg.title;
    if (st) st.innerHTML = cfg.steps;
    if (s) s.textContent = cfg.sub;
    // 高亮那颗图标：iOS 是「锁」，安卓是「自动旋转」，内置浏览器不显示面板
    if (tip.dataset.plat !== plat) {
      tip.dataset.plat = plat;
      const hl = document.getElementById('rpHl');
      if (hl) hl.innerHTML = ROT_ICON[plat] || '';
    }
  }
  tip.classList.add('show');
}

(function bindRotateTip() {
  const go = document.getElementById('rotGo');
  if (go) go.addEventListener('click', () => {
    document.documentElement.classList.add('rot-off');   // 本局不再打扰
    fitTouchScale();
  });
  updateRotateTip();
  // 全屏请求失败 / 被拒绝时不会有 resize 事件，靠这个轻量轮询兜住状态切换
  setInterval(updateRotateTip, 500);
})();
window.addEventListener('resize', updateRotateTip);
window.addEventListener('orientationchange', () => setTimeout(updateRotateTip, 260));

// 两个界面各有一个虚拟按键开关：新宿决战选人界面（开战按钮左边）、死灭洄游编成界面（开战按钮下方）
// 它们和设置面板的开关是同一份状态，任何一处改动都写进 settings.touchCtl
['mobileMode', 'bwMobileMode'].forEach((id) => {
  const chk = document.getElementById(id);
  if (!chk) return;
  chk.checked = mobileCtl;                     // 与设置面板里的开关保持同一状态
  chk.addEventListener('change', requestMobileCtlChange);
});

const joyZone = document.getElementById('joyZone');
let joyBaseX = 0, joyBaseY = 0;   // 摇杆中心的屏幕坐标（按下点）

function uisVal() {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--uis')) || 1;
}
// 浮动摇杆：手指按在左侧区域任意位置，摇杆即以按点为中心出现
// 固定摇杆：基准点永远是摇杆自己的中心，手指按哪里都不影响它的位置
function joyShow(cx, cy) {
  const b = joy.getBoundingClientRect();
  joyBaseX = b.left + b.width / 2;
  joyBaseY = b.top + b.height / 2;
  joyMove(cx, cy);
}
function joyMove(cx, cy) {
  const R = Math.max(24, joy.offsetWidth * 0.38);   // 摇杆行程（屏幕像素）
  // 竖屏自动旋转时，画面的「右」对应手指的「下」
  const dx = clamp(cx - joyBaseX, -R, R);
  const dy = clamp(cy - joyBaseY, -R, R);
  joyKnob.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
  const na = Math.abs(dx) < Math.max(6, R * 0.18) ? 0 : Math.sign(dx);
  // 联机：摇杆也只登记 NETG.ax，绝不写 touchAxis。
  // touchAxis 是「不经锁步、当帧立刻生效」的本地通道（下面算 vx 时直接读它）：
  // 手指一动，本端就比对面早 delay 帧起步 —— 实测 4 帧 / 18px 位移差，第 150 帧报分岔。
  // 键盘那条路早就掐掉了（NETG.on 时 keydown 只记 keys），摇杆这里必须同样处理。
  setTouchAxis(na, (dy > R * 0.5 && Math.abs(dy) > Math.abs(dx) * 1.2) ? 1 : 0);
}
function setTouchAxis(na, down) {
  if (NETG.on) {
    NETG.ax = na;
    NETG.axd = down;
    touchAxis = 0; joyDownAxis = 0;
    return;
  }
  if (na !== touchAxis) { touchAxis = na; recEvent('ax', null, na); }   // 录制：只在方向变化时记一条
  // 纵向下拉：幅度超过行程一半、且明显比横向更大 → 算「向下」
  joyDownAxis = down;
}
function joyReset() {
  touchDirectionPointers.clear();
  // 松手也要记账！joyReset 会把方向归零，但它可能是「点了技能键」这类间接动作触发的
  // （window 上的 mouseup 会无条件回弹摇杆）。不记这条 'ax:0'，实况里已经停下的角色
  // 在回放里会一直朝刚才的方向走 —— 后面每一帧都对不上，正是「播到一半提示出现偏差」。
  if (touchAxis !== 0) recEvent('ax', null, 0);
  joyId = null; joyMouse = false; touchAxis = 0; joyDownAxis = 0; NETG.ax = 0; NETG.axd = 0;
  joyKnob.style.transform = 'translate(-50%, -50%)';   // 只回弹旋钮，摇杆本身不动
}
joyZone.addEventListener('touchstart', (e) => {
  e.preventDefault();
  if (state !== 'play' || paused || replayOn || touchEditOpen) return;
  // 训练场面板优先：这一下落在 HUD 上就当成点按钮，不许顺手把摇杆也按住
  // （判定区现在就是摇杆本身，正常不会和面板重叠，这里只是兜底）
  for (const t of e.changedTouches) {
    if (trainTapAt(t.clientX, t.clientY)) return;
    if (hyTrainTapAt(t.clientX, t.clientY)) return;   // 暴君训练 HUD（停手 / 切回训练场）
  }
  if (joyId !== null || !e.changedTouches.length) return;
  const t = e.changedTouches[0];
  joyId = t.identifier;
  joyShow(t.clientX, t.clientY);
}, { passive: false });
joyZone.addEventListener('touchmove', (e) => {
  e.preventDefault();
  for (const t of e.changedTouches) if (t.identifier === joyId) joyMove(t.clientX, t.clientY);
}, { passive: false });
// 在捕获阶段用当前触点列表复核摇杆归属；系统取消时 changedTouches 可能不含原触点。
function syncJoyTouch(e) {
  if (joyId === null || !e.touches) return;
  for (const touch of e.touches) if (touch.identifier === joyId) return;
  joyReset();
}
for (const event of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) {
  document.addEventListener(event, syncJoyTouch, { capture: true, passive: true });
}
joyZone.addEventListener('mousedown', (e) => {
  if (state !== 'play' || replayOn) return;
  if (trainTapAt(e.clientX, e.clientY)) { e.preventDefault(); return; }   // 同上，鼠标点面板不算按摇杆
  if (hyTrainTapAt(e.clientX, e.clientY)) { e.preventDefault(); return; } // 暴君训练 HUD
  joyMouse = true; joyShow(e.clientX, e.clientY);
});
window.addEventListener('mousemove', (e) => { if (joyMouse) joyMove(e.clientX, e.clientY); });
window.addEventListener('mouseup', () => { if (joyMouse) joyReset(); });

// 触屏技能键的统一动作入口：录制 / 回放都要走同一份语义（「领域」键在对抗中是连点）
window.addEventListener('touchstart', (e) => {
  if (state !== 'play' || paused || replayOn || touchEditOpen || keysPanelOpen()) return;
  const actor = myFig();
  if (!actor || !actor.todoBroSequence) return;
  const target = e.target;
  if (target && target.closest && target.closest('#pauseBtn, #restartBtn, #bgmBox, #bgmBtn, #bgmPrev, #bgmNext, #friendEmoteDock')) return;
  e.stopPropagation();
  e.preventDefault();
  if (NETG.on) NETG.tap.q = 1;
  else { recEvent('td', 'tdswap'); touchAct('tdswap'); }
}, { capture: true, passive: false });
function touchAct(a) {
  if (a === 'tdswap') { if (gojo && gojo.todoBroSequence) useSkill('q'); return; }
  if (a === 'domain') { if (clashActive()) clashTap(); else useSkill('r'); return; }
  if (a === 'jump') { tryJump(); return; }
  useSkill(a);
}
// 触屏回放沿用 domain，联机位图的领域键叫 r。
function netTouchSkillAction(act) { return act === 'domain' ? 'r' : act; }
const TOUCH_NO_HOLD = { jump: 1, domain: 1 };   // 这两颗是「点一下」，没有按住语义
function bindTouchBtn(id, fn, act) {
  const el = document.getElementById(id);
  const on = (e) => {
    e.preventDefault();
    if (touchEditOpen) return;              // 调布局时点按按键只算选中，不触发技能
    if (paused || state !== 'play') return;
    if (replayOn) return;                   // 回放中掐断实况触控
    if (act) { recEvent('td', act); if (!TOUCH_NO_HOLD[act]) touchHold[act] = true; }   // 「按住」：宿傩的「解」靠松手决定何时斩
    // 联机：只登记状态，技能由帧首派发（和键盘同一条规矩）
    if (NETG.on) { netTouchTap(netTouchSkillAction(act)); return; }
    fn();
  };
  const off = () => {
    if (act) recEvent('tu', act);
    if (replayOn) return;
    if (act && !TOUCH_NO_HOLD[act]) touchHold[act] = false;
    if (NETG.on) { netTouchTap(netTouchSkillAction(act), false); return; }
  };
  el.addEventListener('touchstart', on, { passive: false });
  el.addEventListener('touchend', off);
  el.addEventListener('touchcancel', off);
  el.addEventListener('mousedown', on);
  el.addEventListener('mouseup', off);
  el.addEventListener('mouseleave', off);
}
// 手机技能按钮文案随角色切换
let labelKey = null;
// 按钮文案最后一次对应的「实际操纵的角色」——
// 伏黑惠变身后 gojo 换成了魔虚罗，charKey 仍是 megumi，只靠 charKey 判断会漏刷
let labelLiveKey = null;
// 手机按键只有 60px 左右，技能名要压短：「术式顺转·苍」→「苍」
function touchShort(name, maxLen) {
  if (!name) return '';
  let s = String(name).replace(/[「」\s]/g, '');
  const seg = s.split('·');
  if (seg.length > 1) s = seg[seg.length - 1].trim();
  const m = maxLen || 3;
  return s.length > m ? s.slice(0, m) : s;
}
function applyCharLabels() {
  const me = myFig();
  const c = CHARS[(me && me.key) || ''] || curChar();
  const set = (id, txt) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = txt + '<span class="cdt"></span>';
    delete el.dataset.nm; delete el.dataset.lk;      // 换角色后让动态标签重新判定
  };
  const pick = (sk, n) => sk.short || touchShort(sk.name, n);
  set('tb-blue', pick(c.skills.q, 3));
  set('tb-red', pick(c.skills.e, 3));
  set('tb-purple', pick(c.skills.f, 4));
  set('tb-domain', '领域');
  set('tb-blink', pick(c.skills.blink, 3));
  set('tb-atk', pick(c.skills.atk, 3));
  labelKey = charKey;
  labelLiveKey = me ? me.key : null;
}
bindTouchBtn('tb-blue', () => touchAct('q'), 'q');
bindTouchBtn('tb-red', () => touchAct('e'), 'e');
bindTouchBtn('tb-purple', () => touchAct('f'), 'f');
bindTouchBtn('tb-domain', () => touchAct('domain'), 'domain');
bindTouchBtn('tb-blink', () => touchAct('blink'), 'blink');
bindTouchBtn('tb-atk', () => touchAct('atk'), 'atk');
bindTouchBtn('tb-jump', () => touchAct('jump'), 'jump');
bindTouchBtn('touchArrowUp', () => touchAct('jump'), 'jump');
for (const [id, direction] of [['touchArrowLeft', -1], ['touchArrowRight', 1]]) {
  const button = document.getElementById(id);
  button.addEventListener('pointerdown', (e) => {
    if (touchMovement !== 'arrows' || touchEditOpen || paused || state !== 'play' || replayOn || e.button !== 0) return;
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    touchDirectionPointers.set(e.pointerId, direction);
    setTouchAxis(direction, 0);
  });
  const release = (e) => {
    if (!touchDirectionPointers.delete(e.pointerId)) return;
    const held = Array.from(touchDirectionPointers.values());
    setTouchAxis(held[held.length - 1] || 0, 0);
  };
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(event, release);
  }
}
window.addEventListener('blur', () => {
  if (joyId !== null || joyMouse || touchDirectionPointers.size) joyReset();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && (joyId !== null || joyMouse || touchDirectionPointers.size)) joyReset();
});
// 触屏按住由实际触点决定，避免 WebView 的 pointercancel 提前结束自动注入。
function clashScreenTap() {
  if (touchEditOpen || state !== 'play' || !clashActive() || settings.simpleClash) return;
  recEvent('tap');
  clashTap();
}
function syncClashTouches(e) {
  if (replayOn) return;
  clashTouchHold = !!(e.touches && e.touches.length);
  recHold();
}
const clashTouchOptions = { capture: true, passive: true };
document.addEventListener('touchstart', (e) => {
  if (replayOn) return;
  syncClashTouches(e);
  clashScreenTap();
}, clashTouchOptions);
for (const event of ['touchmove', 'touchend', 'touchcancel']) {
  document.addEventListener(event, syncClashTouches, clashTouchOptions);
}
if (window.PointerEvent) {
  document.addEventListener('pointerdown', (e) => {
    if (replayOn || e.pointerType === 'touch' || (e.pointerType === 'mouse' && e.button !== 0)) return;
    clashPtrs.add(e.pointerId);
    recHold();
    clashScreenTap();
  }, { passive: true });
  const ptrUp = (e) => { if (clashPtrs.delete(e.pointerId)) recHold(); };
  document.addEventListener('pointerup', ptrUp, { capture: true, passive: true });
  document.addEventListener('pointercancel', ptrUp, { capture: true, passive: true });
}
function clearClashScreenHold() {
  clashTouchHold = false;
  clashPtrs.clear();
  recHold();
}
window.addEventListener('blur', clearClashScreenHold);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearClashScreenHold();
});

// 本机「自己操作的那名战士」——联机客机控制的是 B，其余情况（单机 / 本地双人 / 主机）都是 A。
// 虚拟键的冷却、按钮名、封禁态必须读它：gojo 在客机上恒等于 A（_gojoStore），
// 直接读 gojo 会出现「1P 在那台手机放技能，2P 这台手机的按钮跟着转冷却」。
function myFig() {
  if (NETG.on && NETG.mySide === 'B' && B) return B;
  return gojo;
}
const touchCdBtns = [['tb-blue', 'q'], ['tb-red', 'e'], ['tb-purple', 'f'],
                     ['tb-blink', 'blink'], ['tb-atk', 'atk'], ['tb-domain', 'r']];
// 虚拟按键的真实可用状态（cd / 是否封禁）——
// 和键盘 HUD / 乱斗 HUD 用同一套判定，避免「键盘能放、按钮却是灰的」
function touchKeyState(key) {
  const g = myFig();
  if(stormSkillLocked(g,key))return {cd:0,lock:true};
  let cd = (miwaFreeCut(g, key) || (key === 'q' && g.todoBroSequence)) ? 0 : (g.cds[key] || 0);
  if (key === 'r') cd = uraumeFieldRemaining(g) || cd;
  let lock = false;
  if (g.key === 'yuta') {
    // 术式模仿：队列里没有储存术式 → 封禁
    if (key === 'f') lock = !yutaFReady(g);
    // 真赝相爱期间 R 变成「纯爱大炮」：无视 R 的冷却；已经打过一发了就锁住
    if (key === 'r' && g.trueDomain > 0) {
      cd = 0;
      lock = !!g.yutaCannon || yutaCannonMatchSpent(g);
    }
  }
  if (g.key === 'kashimo' && key === 'f') lock = !kashiFReady(g);          // 未满 10 层电荷
  if (mahitoSkillLocked(g, key)) lock = true;                             // 改造人储备不足 → 封禁
  if (g.key === 'higuruma' && key === 'f') lock = (g.execSword <= 0 && !g.execArmed);  // 未判死刑
  // 术式封绝：术式四格一起置灰，按钮上倒着读剩余秒数（普攻 / 瞬移不受影响）
  if (jutsuSealedNow(g) && (key === 'q' || key === 'e' || key === 'f' || key === 'r')) {
    cd = Math.max(cd, g.jutsuSealed || 0);
  }
  return { cd, lock };
}
/* 虚拟按键节点 / 上次写入的状态：syncTouchUI 每帧都跑，原来每帧 6 次
   getElementById + 6 次 querySelector + 6 次 textContent —— 手机上等于每帧
   强制一次样式与布局重算。这里把节点缓存起来，并且只在数值真的变了才碰 DOM
   （冷却数字一秒只变 10 次，不该按 60 次去写）。 */
const touchNode = {};               // id → { el, cdt }
const touchLast = {};               // id → 上一次写进 DOM 的冷却签名
function touchEl(id) {
  let n = touchNode[id];
  if (!n) n = touchNode[id] = { el: document.getElementById(id), cdt: null };
  return n.el;
}
// 冷却数字那个 span：按钮名被 innerHTML 重写过就重新取一次
function touchSpan(id) {
  const n = touchNode[id];
  if (!n || !n.el) return null;
  if (!n.cdt || n.cdt.parentNode !== n.el) n.cdt = n.el.querySelector('.cdt');
  return n.cdt;
}
// 名字被重写：新 span 是空的，冷却签名也要作废，否则下一帧会被当成「没变」跳过
function touchResetName(id) {
  const n = touchNode[id];
  if (n) n.cdt = null;
  touchLast[id] = '';
}
let touchShown = null;              // 上一次写进 DOM 的 display 状态
function syncTouchUI() {
  syncFilmControls(battleFilmOn());
  bgmSyncUI();                      // 内部按签名节流，状态没变时不会碰 DOM
  // 不是战斗画面就把虚拟按键收起（主菜单每帧也会走到这里，后面的活一概不用干）
  const show = (mobileCtl || touchEditOpen) && state === 'play' && !replayOn;
  if (touchShown !== show) {
    touchUI.style.display = show ? 'block' : 'none';
    touchShown = show;
  }
  if (!show) { touchLaidOut = false; return; }
  // 本机操作的那名战士：联机客机是 B。这一整段刷新的是「自己那排按钮」的
  // 名字 / 冷却 / 封禁，必须跟着自己控制的人走，不能跟着 gojo(=1P) 走。
  const me = myFig();
  const csk = CHARS[(me && me.key) || ''] || curChar();
  if (labelKey !== charKey || labelLiveKey !== (me ? me.key : null)) applyCharLabels();
  if (!touchLaidOut) layoutTouchUI();
  // ① 先刷新「按角色变名字」的按钮（这一步会重写 innerHTML，必须在 CD 之前）
  if (me.key === 'miwa') {
    for (const [id, slot] of [['tb-blue', 'q'], ['tb-purple', 'f'], ['tb-atk', 'atk']]) {
      const button = touchEl(id);
      if (!button) continue;
      const name = miwaSkillName(me, slot) || (slot === 'f' ? '一闪' : csk.skills[slot].name);
      if (button.dataset.nm === name && touchSpan(id)) continue;
      button.dataset.nm = name;
      button.innerHTML = name + '<span class="cdt"></span>';
      touchResetName(id);
    }
  }
  // 乙骨：F 显示队首那个储存术式（没有就显示「封禁」）；R 在领域内变成「纯爱大炮」
  if (me.key === 'yuta') {
    const fb = touchEl('tb-purple');
    if (fb) {
      const nm = yutaFReady(me) ? touchShort(yutaSpellName(me.yutaStore[0]), 4) : '封 禁';
      if (fb.dataset.nm !== nm) {
        fb.dataset.nm = nm;
        fb.innerHTML = nm + '<span class="cdt"></span>';
        touchResetName('tb-purple');
      }
    }
    const rd = touchEl('tb-domain');
    if (rd) {
      const nm = yutaCannonLocked(me, 'r') ? '封禁' : (me.trueDomain > 0 && !me.yutaCannon) ? '纯爱大炮' : '领域';
      if (rd.dataset.nm !== nm) {
        rd.dataset.nm = nm;
        rd.innerHTML = nm + '<span class="cdt"></span>';
        touchResetName('tb-domain');
      }
    }
  }
  // 两面宿傩：诅咒之王的空间斩窗口内 Q 变成「空间斩」
  if (me.key === 'ryomen') {
    const qb = touchEl('tb-blue');
    if (qb) {
      const nm = ryoSpaceUp(me) ? '空间斩' : '解';
      if (qb.dataset.nm !== nm) {
        qb.dataset.nm = nm;
        qb.innerHTML = nm + '<span class="cdt"></span>';
        touchResetName('tb-blue');
      }
    }
  }
  // 鹿紫云：R 在咒力风暴形态下变成第二形态「琥珀冲击波」；F 未满 10 层电荷时封禁
  if (me.key === 'kashimo') {
    const rd = touchEl('tb-domain');
    if (rd) {
      const nm = me.amber > 0 ? '琥珀' : '领域';
      if (rd.dataset.nm !== nm || !touchSpan('tb-domain')) {
        rd.dataset.nm = nm;
        rd.innerHTML = nm + '<span class="cdt"></span>';
        touchResetName('tb-domain');
      }
    }
    const fb = touchEl('tb-purple');
    if (fb) {
      const lock = !kashiFReady(me);
      if (fb.dataset.lk !== String(lock)) {
        fb.dataset.lk = String(lock);
        fb.innerHTML = (lock ? '封 禁' : touchShort(csk.skills.f.name, 4)) + '<span class="cdt"></span>';
        touchResetName('tb-purple');
      }
    }
  }


  if (me.key === 'todo') {
    const rd = touchEl('tb-domain');
    if (rd) {
      const nm = '最高潮☆合击';
      if (rd.dataset.nm !== nm) {
        rd.dataset.nm = nm;
        rd.innerHTML = nm + '<span class="cdt"></span>';
        touchResetName('tb-domain');
      }
    }
  }
  // 夏油杰：裂口女 / 虹龙在场时，E / F 变成「收回」
  if (me.key === 'geto') {
    const eb = touchEl('tb-red');
    if (eb) {
      const nm = gtSkillName(me, 'e', touchShort(csk.skills.e.name, 3));
      if (eb.dataset.nm !== nm) {
        eb.dataset.nm = nm;
        eb.innerHTML = nm + '<span class="cdt"></span>';
        touchResetName('tb-red');
      }
    }
    const fb = touchEl('tb-purple');
    if (fb) {
      const nm = gtSkillName(me, 'f', touchShort(csk.skills.f.name, 4));
      if (fb.dataset.nm !== nm) {
        fb.dataset.nm = nm;
        fb.innerHTML = nm + '<span class="cdt"></span>';
        touchResetName('tb-purple');
      }
    }
  }
  // ② 再统一刷新冷却 / 封禁（名字已经被上面的分支写好）
  for (let i = 0; i < touchCdBtns.length; i++) {
    const id = touchCdBtns[i][0], key = touchCdBtns[i][1];
    const el = touchEl(id);
    if (!el) continue;
    const st = touchKeyState(key);
    const txt = st.lock ? '' : (st.cd > 0 ? (st.cd / 60).toFixed(1) : '');
    const sig = (st.cd > 0 || st.lock ? 1 : 0) + '|' + txt;
    if (touchLast[id] === sig) continue;      // 数值没变：一个 DOM 都不碰
    touchLast[id] = sig;
    el.classList.toggle('cd', st.cd > 0 || st.lock);
    const sp = touchSpan(id);
    if (sp) sp.textContent = txt;
  }
}

// ---------- 虚拟按键布局调节 ----------
// 调的就是 #touchUI 里真实的那些按钮（背景是一局真实战场，编辑期间定格），
// 所以调出来的位置 / 大小 / 透明度与战斗里完全一致，不存在「预览和实战不一样」。
let teSel = null;      // 当前选中的按键 id（'joy' 表示摇杆）
let teDrag = null;     // 拖拽中：{ id, sx, sy, cx, cy }
let tePrev = null;     // 进入编辑前的界面状态（关闭时原样恢复）
const TE_PANELS = ['keysPanel', 'pausePanel', 'titleScreen', 'start', 'end', 'brawlSetup'];

function teEl(id) {
  if (id === 'tb-emote') return document.getElementById('friendEmoteDock');
  if (id !== 'joy') return document.getElementById(id);
  return touchMovement === 'arrows' ? document.getElementById('touchArrows') : joy;
}
function teRadius(id) { return id === 'joy' ? JOY_R : (TOUCH_LAYOUT[id] ? TOUCH_LAYOUT[id].r : 30); }
// 按键名取「首段文本」：不能算上 .cdt 里的冷却数字
function teLabel(id) {
  if (id === 'tb-emote') return '表情';
  if (id === 'joy') return touchMovement === 'arrows' ? '方向键' : '摇杆';
  const el = document.getElementById(id);
  if (!el) return id;
  const n = el.firstChild && el.firstChild.nodeValue ? el.firstChild.nodeValue : '';
  return n.replace(/\s+/g, '') || id;
}
// 位置统一按 960×540 基准存；clamp 保证整个按钮留在画面内
function teApplyPos(id, cx, cy) {
  const r = teRadius(id);
  if (id === 'joy') {
    const halfW = touchMovement === 'arrows' ? 1.6 * r : r;
    const halfH = touchMovement === 'arrows' ? 1.05 * r : r;
    JOY_FIXED.cx = clamp(cx, halfW, W - halfW);
    JOY_FIXED.cy = clamp(cy, halfH, H - halfH);
  } else {
    const L = TOUCH_LAYOUT[id];
    if (!L) return;
    L.cx = clamp(cx, r, W - r);
    L.cy = clamp(cy, r, H - r);
  }
  layoutTouchUI();
}
function teSelect(id) {
  if (teSel) { const old = teEl(teSel); if (old) old.classList.remove('te-sel-on'); }
  teSel = id || null;
  if (teSel) { const cur = teEl(teSel); if (cur) cur.classList.add('te-sel-on'); }
  syncEditorBar();
}
function syncEditorBar() {
  const lab = document.getElementById('teSel');
  const sz = document.getElementById('teSize');
  const op = document.getElementById('teOp');
  if (lab) lab.textContent = teSel ? teLabel(teSel) + '　R' + Math.round(teRadius(teSel)) : '未选中';
  if (sz) {
    if (teSel) {
      const v = String(Math.round(teRadius(teSel)));
      if (sz.value !== v) sz.value = v;
    }
    sz.disabled = !teSel;            // 没选中时滑条没有作用对象
  }
  if (op) {
    const v = String(Math.round(touchOpacity * 100));
    if (document.activeElement !== op && op.value !== v) op.value = v;
  }
}
function teSizeInput(v) {
  if (!teSel) return;
  const r = clamp(parseFloat(v) || 30, 20, 90);
  if (teSel === 'joy') {
    JOY_R = clamp(r, 24, 90);
    teApplyPos('joy', JOY_FIXED.cx, JOY_FIXED.cy);
  } else {
    const L = TOUCH_LAYOUT[teSel];
    if (!L) return;
    L.r = clamp(r, 20, 72);
    teApplyPos(teSel, L.cx, L.cy);
  }
  syncEditorBar();
  saveTouchLayout();
}
function teOpacityInput(v) {
  touchOpacity = clamp((parseFloat(v) || 100) / 100, 0.2, 1);
  applyTouchOpacity();
  saveTouchLayout();
}
function resetTouchLayout() {
  applyTouchProfile(null);
  layoutTouchUI();
  syncEditorBar();
  saveTouchLayout();
}
// 拖拽：屏幕像素位移 ÷ 缩放比 = 960×540 基准位移（画布没有旋转，只等比缩放）
function teDragStart(e, id) {
  if (!touchEditOpen) return;
  if (e && e.preventDefault) e.preventDefault();
  if (e && e.stopPropagation) e.stopPropagation();
  teSelect(id);
  const p = (e.touches && e.touches[0]) || e;
  const cur = id === 'joy' ? JOY_FIXED : (TOUCH_LAYOUT[id] || { cx: 0, cy: 0 });
  teDrag = { id: id, sx: p.clientX, sy: p.clientY, cx: cur.cx, cy: cur.cy };
}
function teDragMove(e) {
  if (!teDrag) return;
  const p = (e.touches && e.touches[0]) || e;
  if (!p || typeof p.clientX !== 'number') return;
  if (e.cancelable && e.preventDefault) e.preventDefault();
  const s = touchUiScale || 1;
  teApplyPos(teDrag.id, teDrag.cx + (p.clientX - teDrag.sx) / s, teDrag.cy + (p.clientY - teDrag.sy) / s);
}
function teDragEnd() {
  if (!teDrag) return;
  teDrag = null;
  saveTouchLayout();
  syncEditorBar();
}
function setTouchEditBar(collapsed, bottom) {
  const bar = document.getElementById('teBar');
  if (!bar) return;
  bar.classList.toggle('te-collapsed', collapsed);
  bar.classList.toggle('te-bottom', bottom);
  const toggle = document.getElementById('teToggle');
  toggle.textContent = collapsed ? '展开设置' : '收起设置';
  toggle.setAttribute('aria-expanded', String(!collapsed));
  document.getElementById('teDock').textContent = bottom ? '移到顶部' : '移到底部';
}
function toggleTouchEditBar() {
  if (!touchEditOpen) return;
  const bar = document.getElementById('teBar');
  setTouchEditBar(!bar.classList.contains('te-collapsed'), bar.classList.contains('te-bottom'));
}
function flipTouchEditBar() {
  if (!touchEditOpen) return;
  const bar = document.getElementById('teBar');
  setTouchEditBar(bar.classList.contains('te-collapsed'), !bar.classList.contains('te-bottom'));
}
function openTouchEditor() {
  if (touchEditOpen) return;
  // 记住进来前的面板 / 状态，关闭时按原样放回去
  tePrev = { state: state, paused: paused, mode: mode, disp: {} };
  for (const id of TE_PANELS) {
    const el = document.getElementById(id);
    if (!el) continue;
    tePrev.disp[id] = el.style.display || '';
    el.style.display = 'none';
  }
  // 背景必须是真实战场：没在打就临时开一局（关闭时会原样回到标题 / 选人）
  if (state !== 'play' || !battleEntitiesReady() ||
      (brawl() ? (A.hp <= 0 || B.hp <= 0) : (gojo.hp <= 0 || sukuna.hp <= 0))) {
    mode = 'story';
    resetGame();
    state = 'play';
    applyCharLabels();
  }
  paused = true;                 // 定格战场：调按键时不会被打
  keys = {};
  acc = 0;
  touchEditOpen = true;
  setTouchEditBar(false, false);
  touchUI.style.display = 'block';
  touchUI.classList.add('te-on');
  document.documentElement.classList.add('te-on');
  const te = document.getElementById('touchEdit');
  if (te) te.style.display = 'block';
  teSelect(null);
  if (typeof syncEmoteDock === 'function') syncEmoteDock();
  fitTouchScale();
  layoutTouchUI();
  render();                      // 画一帧真实战场做背景
}
function closeTouchEditor() {
  if (!touchEditOpen) return;
  touchEditOpen = false;
  teDrag = null;
  saveTouchLayout();
  const te = document.getElementById('touchEdit');
  if (te) te.style.display = 'none';
  touchUI.classList.remove('te-on');
  document.documentElement.classList.remove('te-on');
  teSelect(null);
  const p = tePrev;
  tePrev = null;
  if (p) {
    for (const id in p.disp) {
      const el = document.getElementById(id);
      if (el) el.style.display = p.disp[id];
    }
    state = p.state;
    paused = p.paused;
    if (p.mode) mode = p.mode;
  }
  keys = {};
  acc = 0;
  if (typeof syncEmoteDock === 'function') syncEmoteDock();
  if ((state === 'play' || state === 'win' || state === 'lose') && battleEntitiesReady()) render();
}
(function teBind() {
  const ids = Object.keys(TOUCH_LAYOUT);
  for (const id of ids) {
    const el = teEl(id);
    if (!el) continue;
    el.addEventListener('mousedown', (e) => teDragStart(e, id));
    el.addEventListener('touchstart', (e) => teDragStart(e, id), { passive: false });
  }
  for (const control of [joy, document.getElementById('touchArrows')]) {
    control.addEventListener('mousedown', (e) => teDragStart(e, 'joy'));
    control.addEventListener('touchstart', (e) => teDragStart(e, 'joy'), { passive: false });
  }
  window.addEventListener('mousemove', teDragMove);
  window.addEventListener('mouseup', teDragEnd);
  window.addEventListener('touchmove', teDragMove, { passive: false });
  window.addEventListener('touchend', teDragEnd);
  window.addEventListener('touchcancel', teDragEnd);
  const sz = document.getElementById('teSize');
  if (sz) sz.addEventListener('input', () => teSizeInput(sz.value));
  const op = document.getElementById('teOp');
  if (op) op.addEventListener('input', () => teOpacityInput(op.value));
})();
