// ---------- 键位设置 ----------
// 游戏逻辑只认「动作名」，具体用哪个物理键由 KEYMAP 决定 —— 改键就是改这一张表。
// 玩家改过的键位存在 localStorage，下次打开自动生效。
// 方向键 ↑↓←→ 是常驻备用键（不占改键名额）：只要它没被显式绑给别的动作，就始终可用。
const KEY_ACTIONS = [
  { id: 'left',  name: '向左移动',    def: 'a' },
  { id: 'right', name: '向右移动',    def: 'd' },
  { id: 'jump',  name: '跳跃 / 向上', def: 'w' },
  { id: 'blink', name: '瞬移 · 位移', def: ' ' },
  { id: 'atk',   name: '普通攻击',    def: 'j' },
  { id: 'q',     name: '技能一',      def: 'q' },
  { id: 'e',     name: '技能二',      def: 'e' },
  { id: 'f',     name: '技能三',      def: 'f' },
  { id: 'r',     name: '领域展开',    def: 'r' },
  { id: 'restart', name: '快捷重开',  def: '', opt: 1 },
  { id: 'trainReset', name: '训练场 · 重置伤害统计', def: 'k', opt: 1 },
  { id: 'emoteMenu', name: '表情面板（开关）', def: 't', opt: 1, emote: 1 },
  { id: 'emote1', name: '表情 1', def: '1', opt: 1, emote: 1 },
  { id: 'emote2', name: '表情 2', def: '2', opt: 1, emote: 1 },
  { id: 'emote3', name: '表情 3', def: '3', opt: 1, emote: 1 },
  { id: 'emote4', name: '表情 4', def: '4', opt: 1, emote: 1 },
  { id: 'emote5', name: '表情 5', def: '5', opt: 1, emote: 1 },
  { id: 'emote6', name: '表情 6', def: '6', opt: 1, emote: 1 },
  { id: 'emote7', name: '表情 7', def: '7', opt: 1, emote: 1 },
  { id: 'emote8', name: '表情 8', def: '8', opt: 1, emote: 1 },
];
function isOptionalKey(id) {
  return id === 'restart' || id === 'trainReset' || id === 'emoteMenu' || /^emote[1-8]$/.test(id || '');
}
function isEmoteAction(id) {
  return id === 'emoteMenu' || /^emote[1-8]$/.test(id || '');
}
function isP2OnlySkipped(id) {
  return id === 'restart' || id === 'trainReset' || id === 'emoteMenu';
}
const KEY_ALIAS = { left: 'arrowleft', right: 'arrowright', jump: 'arrowup' };
const KEY_NAME = {
  ' ': '空格', arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→',
  enter: '回车', backspace: '退格', delete: 'Del', insert: 'Ins',
  home: 'Home', end: 'End', pageup: 'PgUp', pagedown: 'PgDn',
  shift: 'Shift', control: 'Ctrl',
  mouse0: '鼠标左键', mouse1: '鼠标中键', mouse2: '鼠标右键',
  mouse3: '鼠标侧键（后退）', mouse4: '鼠标侧键（前进）',
  num0: 'Num0', num1: 'Num1', num2: 'Num2', num3: 'Num3', num4: 'Num4',
  num5: 'Num5', num6: 'Num6', num7: 'Num7', num8: 'Num8', num9: 'Num9',
  'num.': 'Num.', 'num+': 'Num+', 'num-': 'Num-', 'num*': 'Num*', 'num/': 'Num/', numenter: 'Num回车',
};
// 这些键不能作为键位：浏览器/系统的功能键，抢过来会出乱子
const KEY_BLOCK = ['escape', 'tab', 'meta', 'alt', 'capslock', 'contextmenu',
  'numlock', 'scrolllock', 'pause', 'unidentified', 'dead', 'process', 'compose',
  'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'f10', 'f11', 'f12'];
// 除单字符键（字母/数字/空格/符号）之外，额外允许这些具名键（含独立小键盘键，与主键盘数字完全区分）
const KEY_NAMED = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright',
  'enter', 'backspace', 'delete', 'insert', 'home', 'end', 'pageup', 'pagedown',
  'shift', 'control', 'mouse0', 'mouse1', 'mouse2', 'mouse3', 'mouse4',
  'num0', 'num1', 'num2', 'num3', 'num4', 'num5', 'num6', 'num7', 'num8', 'num9',
  'num.', 'num+', 'num-', 'num*', 'num/', 'numenter'];
// 小键盘物理键码映射：按 e.code 区分主键盘数字（'1'..'8'）与小键盘数字（'num1'..'num9'），
// 并且即使 NumLock 关闭也能稳定识别为小键盘键，不再与 1P 表情快捷键冲突。
const NUMPAD_CODE_MAP = {
  Numpad0: 'num0', Numpad1: 'num1', Numpad2: 'num2', Numpad3: 'num3', Numpad4: 'num4',
  Numpad5: 'num5', Numpad6: 'num6', Numpad7: 'num7', Numpad8: 'num8', Numpad9: 'num9',
  NumpadDecimal: 'num.', NumpadAdd: 'num+', NumpadSubtract: 'num-',
  NumpadMultiply: 'num*', NumpadDivide: 'num/', NumpadEnter: 'numenter',
};
function eventKeyId(e) {
  if (!e) return '';
  if (e.code && NUMPAD_CODE_MAP[e.code]) return NUMPAD_CODE_MAP[e.code];
  const k = (e.key || '').toLowerCase();
  if (e.location === 3) {
    if (/^[0-9.+\-*/]$/.test(k)) return 'num' + k;
    if (k === 'enter') return 'numenter';
  }
  return k;
}
const KEY_STORE = 'shinjukuKeys.v1';

let KEYMAP = {};          // 动作 id → 物理键
let KEY2ACT = {};         // 物理键 → 动作 id（由 KEYMAP 反向生成）
let keyListen = null;     // 正在等待玩家按键的动作 id（null = 不在改键）
let keysOpen = false;     // 键位设置面板是否展开
function keysPanelOpen() { return keysOpen; }

function defaultKeyMap() {
  const m = {};
  for (const a of KEY_ACTIONS) m[a.id] = a.def;
  return m;
}
function rebuildKey2Act() {
  KEY2ACT = {};
  for (const a of KEY_ACTIONS) if (KEYMAP[a.id]) KEY2ACT[KEYMAP[a.id]] = a.id;
}
function saveKeys() {
  try { localStorage.setItem(KEY_STORE, JSON.stringify(KEYMAP)); if (window.ToyProfileSync) window.ToyProfileSync.notify('p1'); } catch (e) {}
}
function loadKeys() {
  KEYMAP = defaultKeyMap();
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY_STORE) || 'null'); } catch (e) { saved = null; }
  if (saved && typeof saved === 'object') {
    for (const a of KEY_ACTIONS) {
      const v = saved[a.id];
      if (v === '' && isOptionalKey(a.id)) KEYMAP[a.id] = '';
      else if (typeof v === 'string' && bindableKey(v)) KEYMAP[a.id] = v;
    }
    // 一次性平滑迁移：若存档里的表情键仍是旧版默认 z/x/c/v/g/h/b/n（未手动改过），
    // 且 1P 其他键没占用 1–8，则升级为新版默认 1–8
    const oldEmoteDef = ['z', 'x', 'c', 'v', 'g', 'h', 'b', 'n'];
    const isOldDef = oldEmoteDef.every((k, i) => saved['emote' + (i + 1)] === k);
    if (isOldDef) {
      const occupied = new Set(KEY_ACTIONS.filter(a => !/^emote[1-8]$/.test(a.id)).map(a => KEYMAP[a.id]));
      if ([1, 2, 3, 4, 5, 6, 7, 8].every(n => !occupied.has(String(n)))) {
        for (let i = 1; i <= 8; i++) KEYMAP['emote' + i] = String(i);
        saveKeys();
      }
    }
  }
  // 兜底：一个物理键只能属于一个动作，存档里若有重复，可选键清空、核心键退回默认键
  const used = {};
  for (const a of KEY_ACTIONS) {
    const cur = KEYMAP[a.id];
    if (!cur) continue;
    if (used[cur]) KEYMAP[a.id] = isOptionalKey(a.id) ? '' : a.def;
    if (KEYMAP[a.id]) used[KEYMAP[a.id]] = true;
  }
  rebuildKey2Act();
  if (typeof syncEmoteKeyBadges === 'function') syncEmoteKeyBadges();
}
// ---------- 第二套键位（2P）----------
// 与 KEYMAP 完全同构：动作 id 一致，只是物理键不同。两套表各自存档、各自「撞键对调」，
// 共用同一份 keys（物理键按住状态），所以两边的 down() 只是查不同的表。
// 默认值刻意留在键盘右侧（方向键 + 数字键区）：两个人各占一头，物理上最不容易冲突。
const KEY_STORE2 = 'shinjukuKeys.p2.v1';
const KEY_DEF2 = {
  left: 'arrowleft', right: 'arrowright', jump: 'arrowup', blink: 'arrowdown',
  atk: 'num1', q: 'num2', e: 'num3', f: 'num4', r: 'num5',
  emote1: 'num6', emote2: 'num7', emote3: 'num8', emote4: 'num9',
  emote5: 'u', emote6: 'i', emote7: 'o', emote8: 'p',
};
let KEYMAP2 = {};          // 2P：动作 id → 物理键
let KEY2ACT2 = {};         // 2P：物理键 → 动作 id
let keySide = 'p1';        // 键位面板当前在改谁
function defaultKeyMap2() {
  const m = {};
  for (const a of KEY_ACTIONS) if (!isP2OnlySkipped(a.id)) m[a.id] = Object.prototype.hasOwnProperty.call(KEY_DEF2, a.id) ? KEY_DEF2[a.id] : a.def;
  return m;
}
function rebuildKey2Act2() {
  KEY2ACT2 = {};
  for (const a of KEY_ACTIONS) if (KEYMAP2[a.id]) KEY2ACT2[KEYMAP2[a.id]] = a.id;
}
function saveKeys2() {
  try { localStorage.setItem(KEY_STORE2, JSON.stringify(KEYMAP2)); if (window.ToyProfileSync) window.ToyProfileSync.notify('p2'); } catch (e) {}
}
function loadKeys2() {
  KEYMAP2 = defaultKeyMap2();
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY_STORE2) || 'null'); } catch (e) { saved = null; }
  if (saved && typeof saved === 'object') {
    for (const a of KEY_ACTIONS) {
      if (isP2OnlySkipped(a.id)) continue;
      const v = saved[a.id];
      if (v === '' && isOptionalKey(a.id)) KEYMAP2[a.id] = '';
      else if (typeof v === 'string' && bindableKey(v)) KEYMAP2[a.id] = v;
    }
    // 一次性平滑迁移：老存档未区分主/小键盘时 2P 默认存的是 '1'..'9'，若仍是旧默认则升级为小键盘 'num1'..'num9'
    let migrated = false;
    if (saved.atk === '1' && saved.q === '2' && saved.e === '3' && saved.f === '4' && saved.r === '5') {
      KEYMAP2.atk = 'num1'; KEYMAP2.q = 'num2'; KEYMAP2.e = 'num3'; KEYMAP2.f = 'num4'; KEYMAP2.r = 'num5';
      migrated = true;
    }
    if (saved.emote1 === '6' && saved.emote2 === '7' && saved.emote3 === '8' && saved.emote4 === '9') {
      KEYMAP2.emote1 = 'num6'; KEYMAP2.emote2 = 'num7'; KEYMAP2.emote3 = 'num8'; KEYMAP2.emote4 = 'num9';
      migrated = true;
    }
    if (migrated) saveKeys2();
  }
  const used = {};
  for (const a of KEY_ACTIONS) {
    if (isP2OnlySkipped(a.id)) continue;
    const cur = KEYMAP2[a.id];
    if (!cur) continue;
    if (used[cur]) KEYMAP2[a.id] = isOptionalKey(a.id) ? '' : (KEY_DEF2[a.id] || a.def);
    if (KEYMAP2[a.id]) used[KEYMAP2[a.id]] = true;
  }
  rebuildKey2Act2();
}
function keyLabelFor(side, action) {
  const k = (side === 'p2' ? KEYMAP2 : KEYMAP)[action] || '';
  return KEY_NAME[k] || k.toUpperCase();
}

// 该动作此刻是否被按住（改键后，移动/跳跃的轮询也靠它）
function down(action) {
  // 乱斗模式：被束缚 / 定身 / 麻痹 / 局间报幕期间，玩家侧的移动输入一律无效
  if (brawl() && (!CAST || CAST.caster === A) && brawlPlayerLocked()) return false;
  if (replayOn) return !!replayHeld[action];   // 回放：按住状态改读录像重放的覆盖层
  // 联机：1P 的输入只认锁步层。本地真键盘在采集时已经变成位图，这里读的是协商好的
  // 那一帧 —— 手感上等于固定延迟 delay 帧（60Hz 下 4 帧 ≈ 67ms）。
  if (NETG.on) return !!NETG.inA[action];
  const k = KEYMAP[action];
  if (k && keys[k]) return true;
  const alias = KEY_ALIAS[action];
  // 双人时方向键归 2P：这条兜底必须让位，否则 1P 按 ← 会被同时当成自己的「左移」
  if (alias && !p2On() && !KEY2ACT[alias] && keys[alias]) return true;   // 方向键兜底（被显式占用时让位）
  return false;
}
// 2P 的「按住」判定：只认自己的表，没有方向键兜底（兜底是 1P 的便利，双人里会串）
function downP2(action) {
  if (!P2.on && !NETG.on) return false;
  if (NETG.on) return !!NETG.inB[action];   // 联机：2P 的输入同样只认锁步层
  const k = KEYMAP2[action];
  return !!(k && keys[k]);
}
// 手机技能键的「按住」状态（宿傩的「解」要按住蓄力、松手才斩）
const touchHold = {};
// 宿傩「解」是否仍被按住：键盘长按与手机虚拟键任一生效
function ryoQHeld() { return down('q') || (!NETG.on && !!touchHold.q); }   // 联机时 touchHold 是本端物理残留，不能替对面决定蓄力
// 2P：物理键 → 动作（只查 2P 自己的表，没有方向键兜底）
function actionForKey2(k) {
  if (!k) return null;
  return KEY2ACT2[k] || null;
}
// 物理键 → 动作（方向键 ↑ 仍然可以直接起跳）
function actionForKey(k) {
  if (KEY2ACT[k]) return KEY2ACT[k];
  if (k === 'arrowup' && !KEY2ACT['arrowup']) return 'jump';
  // 方向键别名兜底：与 down() 里的判断逐字同构。玩家把「左移」改到别的键之后，
  // 方向键本身依旧能走（down() 的 alias 分支），这条输入也必须进录像 ——
  // 否则实况在走、回放却当没按，几十帧后就开始对不上。
  if (!KEY2ACT[k]) {
    for (const a in KEY_ALIAS) if (KEY_ALIAS[a] === k) return a;
  }
  return null;
}
// 显示用的键名（HUD、技能面板、按键设置面板都用它）
function keyLabel(action) { return keyLabelFor('p1', action); }
function bindableKey(k) {
  if (!k || KEY_BLOCK.indexOf(k) >= 0) return false;
  if (k.length === 1) return true;                  // 字母 / 数字 / 空格 / 符号
  return KEY_NAMED.indexOf(k) >= 0;                 // 少量具名功能键（方向键等）
}
// 撞键就对调：抢了别人的键，就把自己原来的键让给对方。
// 只在「同一位玩家」的表内对调 —— 两个人撞同一个物理键是允许的（各按各的手），
// 但会弹一句提醒，因为那样 1P 按下去 2P 也会跟着动。
function assignKey(action, k) {
  const is2 = (keySide === 'p2');
  const map = is2 ? KEYMAP2 : KEYMAP;
  const rev = is2 ? KEY2ACT2 : KEY2ACT;
  const other = is2 ? KEYMAP : KEYMAP2;
  const prev = map[action];
  const existing = k ? rev[k] : null;
  if (isOptionalKey(action) && existing && existing !== action && !isOptionalKey(existing)) {
    titleToast('该键已绑定其他动作，请换一个键');
    return false;
  }
  for (const a of KEY_ACTIONS) {
    if (is2 && isP2OnlySkipped(a.id)) continue;
    if (k && a.id !== action && map[a.id] === k) map[a.id] = isOptionalKey(a.id) ? (prev || '') : prev;
  }
  map[action] = k;
  if (is2) { rebuildKey2Act2(); saveKeys2(); } else { rebuildKey2Act(); saveKeys(); }
  if (typeof syncEmoteKeyBadges === 'function') syncEmoteKeyBadges();
  for (const a of KEY_ACTIONS) {
    if (k && other[a.id] === k) {
      titleToast('注意：' + (is2 ? '1P' : '2P') + ' 的「' + a.name + '」也绑在这个键上');
      break;
    }
  }
}
// 设置面板：左栏分类 + 右侧滚动列表（手机竖屏自动切换为顶栏页签），完全由 CSS 响应式排布；
// 触屏设备在「操作」页签下默认折叠键盘键位，优先展示虚拟按键与布局微调。
let settingsTab = 'combat';
let ksKeymapUserToggled = false;
function isTouchSettingsView() {
  try {
    if (typeof IS_TOUCH_DEVICE !== 'undefined' && IS_TOUCH_DEVICE) return true;
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
  } catch (e) {}
  return false;
}
function syncKeymapFoldDefault() {
  const fold = document.getElementById('ksKeymapDetails');
  if (!fold) return;
  const touch = isTouchSettingsView();
  const sub = document.getElementById('ksKeymapSub');
  if (sub) sub.textContent = touch ? '触屏默认折叠 · 外接键盘可展开' : '点击按键即可改绑';
  if (!ksKeymapUserToggled) fold.open = !touch;
}
function setSettingsTab(tab) {
  const valid = (tab === 'combat' || tab === 'display' || tab === 'audio' || tab === 'control') ? tab : 'combat';
  settingsTab = valid;
  if (keyListen) { keyListen = null; renderKeyList(); }
  const nav = document.getElementById('ksNav');
  if (nav) {
    nav.querySelectorAll('.ks-tab[data-tab]').forEach(btn => {
      const on = btn.dataset.tab === valid;
      btn.classList.toggle('sel', on);
      btn.setAttribute('aria-selected', String(on));
    });
  }
  const main = document.getElementById('ksMain');
  if (main) {
    main.querySelectorAll('.ks-pane[data-pane]').forEach(pane => {
      pane.classList.toggle('active', pane.dataset.pane === valid);
    });
    main.scrollTop = 0;
  }
}
function fitKeysScale() {
  const ov = document.getElementById('keysPanel');
  if (!ov) return;
  const fit = ov.querySelector('.keys-fit');
  if (fit && fit.style.zoom) fit.style.zoom = '';
  if (ov.style.display !== 'none') syncKeymapFoldDefault();
}
function openKeys() {
  keys = {};                 // 清掉可能卡住的按键，免得聆听期间残留
  keyListen = null;
  keysOpen = true;
  renderKeyList();
  syncSettingsUI();          // 面板现在是「游戏设置」：音量滑条与玩法勾选每次打开都对上当前值
  setSettingsTab(settingsTab);
  document.getElementById('keysPanel').style.display = 'flex';
  fitKeysScale();
}
function closeKeys() {
  keyListen = null;
  keysOpen = false;
  document.getElementById('keysPanel').style.display = 'none';
  // 收掉面板：把焦点还回去，否则残留的焦点会让空格/回车被浏览器当成「再次点击按钮」
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  renderPanel(charKey);        // 角色技能面板里的键位说明同步刷新
  if (typeof syncEmoteKeyBadges === 'function') syncEmoteKeyBadges();
}
function resetKeys() {
  KEYMAP = defaultKeyMap();
  rebuildKey2Act();
  saveKeys();
  KEYMAP2 = defaultKeyMap2();
  rebuildKey2Act2();
  saveKeys2();
  keySide = 'p1';
  renderKeyList();
  renderPanel(charKey);
  if (typeof syncEmoteKeyBadges === 'function') syncEmoteKeyBadges();
  // 「全部恢复默认」：音量与玩法开关一起回到出厂值
  settings = Object.assign({}, SET_DEF);
  Q_RT.eff=null;
  Q_AUTO.level=0;
  configureRenderer();
  refreshQualityView();
  saveSettings();
  syncSettingsUI();
  applySettings();
  setMobileCtl(IS_TOUCH_DEVICE);   // 虚拟按键也回到「跟随设备自动判定」
}
function listenKey(action) { keyListen = action; renderKeyList(); }
function renderKeyList() {
  const box = document.getElementById('keyList');
  if (!box) return;
  // 1P / 2P 分页：两套键位各自一份，改哪边看这个开关
  const tabs = document.getElementById('keySideTabs');
  if (tabs) {
    tabs.querySelectorAll('button').forEach(b => {
      b.classList.toggle('sel', b.dataset.side === keySide);
      b.onclick = () => { keySide = b.dataset.side; keyListen = null; renderKeyList(); };
    });
  }
  let html = '';
  let emoteSepAdded = false;
  for (const a of KEY_ACTIONS) {
    if (keySide === 'p2' && isP2OnlySkipped(a.id)) continue;
    if (a.emote && !emoteSepAdded) {
      emoteSepAdded = true;
      html += '<div class="key-sep">表情快捷键<span>' + (keySide === 'p2' ? '本地双人 2P 专用 · 退格清除' : '全模式可用 · 退格清除') + '</span></div>';
    }
    const listening = keyListen === a.id;
    html += '<div class="key-row">'
      + '<span class="key-name">' + a.name + '</span>'
      + '<button class="key-chip' + (listening ? ' listening' : '') + '" data-a="' + a.id + '">'
      + (listening ? (isOptionalKey(a.id) ? '按键绑定 · 退格清除' : '按 下 新 键 …') : (keyLabelFor(keySide, a.id) || '未绑定')) + '</button></div>';
  }
  box.innerHTML = html;
  box.querySelectorAll('.key-chip').forEach(b => { b.onclick = () => listenKey(b.dataset.a); });
  syncSimpleClashKeyLabel();
  syncEmoteConfirmKeyLabel();
}
function syncEmoteConfirmKeyLabel() {
  const el = document.getElementById('optEmoteMenuKey');
  if (el) el.textContent = keyLabel('emoteMenu') || '表情面板键';
}
