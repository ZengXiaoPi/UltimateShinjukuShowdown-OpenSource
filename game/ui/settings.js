// ---------- 游戏设置：音量 / 自动领域对抗 ----------
// 与键位分开存一份：音量和玩法开关要跨会话保留。
// 「自动领域对抗」默认不勾选 —— 勾上之后对抗不再比手速，按住即可。
const SET_STORE = 'shinjukuSettings.v1';
// musicMode 三种音乐模式：
//   char   角色专属（默认）—— 剧情按角色放专属曲，乱斗随机
//   single 单曲循环 —— 锁死 bgmPick 这一首，任何模式都不再被替换
//   random 随机音乐 —— 每局随机，剧情模式也随机
// qv = 画质设置的迁移版本号：写进存档，避免「老存档被当成没选过、每次都重置」。
// autoQuality = 掉帧时自动临时降一档画质（默认开；关掉就绝不自动动画质）。
// touchCtl 三态：null = 跟随设备自动判定（老存档没这字段）、true/false = 玩家在设置里手动锁定
const SET_DEF = { backend:'canvas', fps:'60', monitor:'off', effects:'high', bossModel: 'new', aimMode: 'auto', sfx: 1, bgm: 1, simpleClash: false, musicMode: 'char', bgmPick: 0, resetMusicOnRestart: true, autoBattleFullscreen: true, keepScene: false, quality: 'low', qv: 1, autoQuality: true, touchCtl: null, emoteConfirm: true, replayHideUI: false, hideSubtitles: false };
// 画质 = 画布分辨率上限（逻辑坐标恒为 960×540，这里只改物理像素倍数）。
// 实测（4x CPU 降速模拟低端机）：960 宽 59.5fps / 1920 宽 40fps，
// 领域展开时差距更大（960 宽 40.8fps / 1920 宽 8.4fps）。
// 默认「低」：先保证所有人不卡；设备有余力的自己往上调，调过就记住。
const QUALITY_CAPS = { high: 1920, mid: 1280, low: 800 };
const QUALITY_DEF = 'low';
const QUALITY_TIP = {
  high: '最高清晰度　·　画面最锐利，设备够强再选',
  mid: '平衡　·　画面略软，帧率更稳',
  low: '默认 · 流畅优先　·　降低分辨率和装饰特效，保留战斗预警',
};
function validQuality(q) { return QUALITY_CAPS[q] ? q : QUALITY_DEF; }
/* 「本局生效的画质」和「玩家选的画质」必须分开记。
   settings.quality：只由玩家在设置里点出来，会写进存档。
   Q_RT.eff：这一局机器明显带不动时临时降的那一档，运行期有效、不写存档。
   ★ 这两者以前是同一个字段 —— 自动降档顺手 saveSettings()，于是玩家挑的「高」被永久
     改成了「低」，下次开机还是低，「画质怎么自己变成低的」就是这么来的。 */
const Q_RT = { eff: null };
function qualityNow() {
  const q=validQuality(Q_RT.eff || settings.quality);
  return typeof window!=='undefined' && window.NetGate && (NETG.room || NETG.on) ? window.NetGate.limit(q) : q;
}
function qualityCap() { return QUALITY_CAPS[qualityNow()]; }
const MUSIC_MODES = ['char', 'single', 'random'];
const MUSIC_MODE_TIP = {
  char: '剧情按当前角色播专属曲　·　死灭洄游随机',
  single: '所有模式只放这一首，角色与死灭洄游都不再替换',
  random: '每局随机一首　·　剧情模式也随机',
};
function validMusicMode(m) { return MUSIC_MODES.indexOf(m) >= 0 ? m : 'char'; }
let settings = Object.assign({}, SET_DEF);

function loadSettings() {
  settings = Object.assign({}, SET_DEF);
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SET_STORE) || 'null'); } catch (e) { saved = null; }
  if (saved && typeof saved === 'object') {
    if (typeof saved.sfx === 'number' && isFinite(saved.sfx)) settings.sfx = clamp(saved.sfx, 0, 1);
    if (typeof saved.bgm === 'number' && isFinite(saved.bgm)) settings.bgm = clamp(saved.bgm, 0, 1);
    settings.simpleClash = !!saved.simpleClash;
    settings.hideSubtitles = !!saved.hideSubtitles;
    settings.aimMode = saved.aimMode === 'manual' ? 'manual' : 'auto';
    settings.keepScene = !!saved.keepScene;
    settings.replayHideUI = saved.replayHideUI === true;
    settings.resetMusicOnRestart = saved.resetMusicOnRestart !== false;
    settings.autoBattleFullscreen = saved.autoBattleFullscreen !== false;
    settings.bossModel = saved.bossModel === 'classic' ? 'classic' : 'new';
    settings.quality = validQuality(saved.quality);
    if (['canvas','webgl','auto'].includes(saved.backend)) settings.backend=saved.backend;
    for (const field of document.querySelectorAll('[data-render]')) {
      const k=field.dataset.render;
      if (Array.from(field.options).some(o=>o.value===saved[k])) settings[k]=saved[k];
    }
    // 自动降档：老存档没这个字段 = 从没关过 → 按默认开
    settings.autoQuality = (typeof saved.autoQuality === 'boolean') ? saved.autoQuality : true;
    // 一次性迁移：画质刚上线时默认是「高」，之后改成默认「低」。
    // 老存档没有 qv 标记 = 玩家没主动选过（多半是那次的默认值留下的），
    // 直接按新默认重置一次；重置后写入 qv，玩家再自己调就永久保留。
    if ((saved.qv | 0) < 1) { settings.quality = QUALITY_DEF; settings.qv = 1; saveSettings(); }
    settings.musicMode = validMusicMode(saved.musicMode);
    if (typeof saved.bgmPick === 'number' && isFinite(saved.bgmPick)) {
      settings.bgmPick = clamp(Math.round(saved.bgmPick), 0, BGM_SONGS.length - 1);
    }
    // 虚拟按键：老存档没这个字段就保持 null，玩家在设置里勾过才锁死
    settings.touchCtl = (typeof saved.touchCtl === 'boolean') ? saved.touchCtl : null;
    // 表情快捷键二级确认：默认开启（先展开面板再按快捷键），防战斗误触
    settings.emoteConfirm = saved.emoteConfirm !== false;
  }
  if (settings.touchCtl !== null) setMobileCtl(settings.touchCtl);   // 读回手动设置，覆盖设备自动判定
  syncSettingsUI();
  applySettings();
}
function saveSettings() {
  try { localStorage.setItem(SET_STORE, JSON.stringify(settings)); } catch (e) {}
}
// 把设定灌进真正的音量通道：音效走 masterGain（基准放大 × 玩家音量），BGM 走 audio.volume。
// 两处通道都是懒创建的，所以这里对 null 静默跳过，创建时会各自读一次 settings。
function applySettings() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = settings.bgm > 0 ? 'auto' : 'ambient';
  } catch (e) {}
  if (masterGain) masterGain.gain.value = SFX_GAIN * settings.sfx;
  if (AC && settings.sfx <= 0 && AC.state === 'running') AC.suspend().catch(() => {});
  if (bgmAudio) bgmAudio.volume = BGM_VOLUME * settings.bgm;
  if (settings.bgm <= 0) {
    if (bgmAudio && !bgmAudio.paused) {
      bgmResumeOnVolume = true;
      bgmAudio.pause();
    }
    if (todoDuelMusicSeq) {
      bgmResumeOnVolume = !!todoDuelPreviousMusic || bgmResumeOnVolume;
      todoDuelMusic.pause();
    }
  } else if (bgmResumeOnVolume) {
    bgmResumeOnVolume = false;
    if (bgmAudio) bgmPlay(bgmAudio);
  }
}
function syncAimModeUI() {
  const seg = document.getElementById('aimModeSeg');
  if (seg) for (const btn of seg.querySelectorAll('[data-aim]')) {
    const active = btn.dataset.aim === settings.aimMode;
    btn.classList.toggle('sel', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  const tip = document.getElementById('aimModeTip');
  if (tip) tip.textContent = settings.aimMode === 'manual'
    ? '攻击左右方向跟随移动，松开后沿最后移动方向'
    : '攻击左右方向朝向敌人，优先宿傩；技能原有落点和判定照常';
}
function syncSettingsUI() {
  const sl = document.getElementById('volSfx'), bl = document.getElementById('volBgm');
  const sv = document.getElementById('volSfxVal'), bv = document.getElementById('volBgmVal');
  const cb = document.getElementById('optSimpleClash');
  const kb = document.getElementById('optKeepScene');
  const ps = Math.round(settings.sfx * 100), pb = Math.round(settings.bgm * 100);
  if (sl && document.activeElement !== sl) sl.value = ps;
  if (bl && document.activeElement !== bl) bl.value = pb;
  if (sv) sv.textContent = ps + '%';
  if (bv) bv.textContent = pb + '%';
  if (cb) cb.checked = !!settings.simpleClash;
  const subtitles=document.getElementById('optHideSubtitles');
  if(subtitles)subtitles.checked=!!settings.hideSubtitles;
  if (kb) kb.checked = !!settings.keepScene;
  const musicReset = document.getElementById('optResetMusicOnRestart');
  if (musicReset) musicReset.checked = settings.resetMusicOnRestart;
  const fullscreenOption = document.getElementById('optAutoBattleFullscreen');
  if (fullscreenOption) fullscreenOption.checked = settings.autoBattleFullscreen !== false;
  const aq = document.getElementById('optAutoQuality');
  if (aq) aq.checked = !!settings.autoQuality;
  const rh = document.getElementById('optReplayHideUI');
  if (rh) rh.checked = settings.replayHideUI;
  const tc = document.getElementById('optTouchCtl');
  if (tc) tc.checked = !!mobileCtl;          // 显示「实际生效状态」，不是存档三态
  const ec = document.getElementById('optEmoteConfirm');
  if (ec) ec.checked = settings.emoteConfirm !== false;
  syncSimpleClashKeyLabel();
  syncEmoteConfirmKeyLabel();
  syncAimModeUI();
  syncMusicModeUI();
  syncQualityUI();
  syncBossModelUI();
  fitKeysScale();            // 「锁定曲目」那一行会显隐，面板高度会变 —— 重新贴合一次
}
// ---------- 画质 ----------
function syncBossModelUI() {
  const seg = document.getElementById('bossModelSeg');
  if (!seg) return;
  for (const button of seg.querySelectorAll('button')) {
    const selected = button.dataset.bossModel === settings.bossModel;
    button.classList.toggle('sel', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
}
function syncQualityUI() {
  const q = qualityNow();
  const seg = document.getElementById('qualitySeg');
  if (seg) {
    const btns = seg.querySelectorAll('button');
    for (let i = 0; i < btns.length; i++) btns[i].classList.toggle('sel', btns[i].dataset.q === q);
  }
  const tip = document.getElementById('qualityTip');
  // 自动降过档就说清楚，别让玩家「莫名其妙」——他自己选的那一档仍然记在存档里
  if (tip) tip.textContent = QUALITY_TIP[q] + (Q_RT.eff ? '　·　本局已临时降档（帧率不足），你选的是「' + validQuality(settings.quality) + '」' : '');
}
// 把「本局生效的画质」落到实处：压发光 → 同步 UI → 重建画布 → 补一帧
function refreshQualityView() {
  try { FX_LOW = IS_TOUCH_DEVICE && qualityNow() === 'low'; } catch (e) {}   // 手机端：低画质再压一层发光
  syncQualityUI();
  // 改画布物理分辨率会清空位图，所以要立刻补一帧 —— 但只能在「真有战局」时补：
  // 标题 / 选人界面 gojo 还是 null，直接 render() 会在 drawEffects 里空指针
  // （踩过：点一下画质就弹「运行异常 · Script error.」，因为 file:// 下堆栈被脱敏看不出来）。
  // 暂停时 fitCanvas() 自己会补那一帧，这里不用重复。
  fitCanvas();
  if (!paused && (state === 'play' || state === 'win' || state === 'lose')) render();
}
// 玩家在设置里点的：写存档，并清掉自动降档
function setQuality(q) {
  const nq = validQuality(q);
  if (nq === settings.quality && !Q_RT.eff && !Q_AUTO.level) return;
  settings.quality = nq;
  Q_RT.eff = null;
  saveSettings();
  Q_AUTO.reset();
  Q_AUTO.level=0;
  refreshQualityView();
}
// 自动降档 / 自动回档：只改 Q_RT.eff，永远不写存档。eff 传 null = 回到玩家选的那一档
function applyQualityRt(eff) {
  const nq = eff ? validQuality(eff) : null;
  if (nq === Q_RT.eff) return;
  Q_RT.eff = nq;
  refreshQualityView();
}
/* 系统提示条（HTML，几秒后自己淡出）。战斗里的 floater 是伤害数字，放不了这种消息。 */
let sysToastTimer = 0;
function sysToast(html, ms) {
  const el = document.getElementById('sysToast');
  if (!el) return;
  el.innerHTML = html;
  el.classList.add('on');
  clearTimeout(sysToastTimer);
  sysToastTimer = setTimeout(function () { el.classList.remove('on'); }, ms || 4600);
}

const Q_AUTO=renderer.monitor;
function effectLevel() {
  return Math.min(2,({high:0,mid:1,low:2})[settings.effects]+(Q_AUTO.level>=2?1:0));
}
function domainWidth() {
  return Math.min(cv.width,[960,800,640][effectLevel()],Q_AUTO.level>=3?576:960);
}
function qAutoTick(now) {
  if (paused || document.hidden || state!=='play' || HY_WORLD_PAUSED && !HY_DUEL.on ||
      endFrozen || replayFrozen || REW.on || window.XXJZBooting) {
    Q_AUTO.reset();
    return;
  }
  if (Q_AUTO.tick(now,Number(settings.fps),settings.autoQuality)) {
    const reduced=Q_AUTO.level>=5?'low':Q_AUTO.level>=4 && settings.quality==='high'?'mid':null;
    if (renderer.device && renderer.mode==='auto' && Q_AUTO.level===5 && Q_AUTO.fps<Number(settings.fps)*.65) {
      renderer.fallBack('Sustained slow frames');
      sysToast('帧率持续偏低，已切换到 Canvas 2D');
    }
    if (!renderer.device) applyQualityRt(reduced);
  }
  Q_AUTO.display(renderer,now,settings.monitor);
}
function syncBackendUI() {
  const status=document.getElementById('backendStatus');
  for (const button of document.querySelectorAll('#backendSeg button')) {
    const selected=button.dataset.backend===settings.backend;
    button.classList.toggle('sel',selected);
    button.setAttribute('aria-pressed',String(selected));
  }
  status.classList.toggle('warning',!!renderer.error || !!renderer.software);
  if (renderer.device) {
    status.textContent=renderer.software
      ? 'WebGL 2 正在用 CPU 模拟，建议选择 CPU 模式'
      : '当前使用 WebGL 2 · 实验功能';
  } else if (renderer.error==='Software WebGL') {
    status.textContent='检测到软件模拟，已自动选择 Canvas 2D';
  } else if (renderer.error==='Sustained slow frames') {
    status.textContent='帧率持续偏低，已自动切换到 Canvas 2D';
  } else if (renderer.error) {
    status.textContent='WebGL 2 不可用，已回退到 Canvas 2D';
  } else {
    status.textContent='当前使用 Canvas 2D · 适合没有 GPU 加速的设备';
  }
}
function configureRenderer() {
  renderer.timing=settings.monitor==='detail';
  document.getElementById('renderMetrics').hidden=true;
  if (renderer.mode!==settings.backend) renderer.init(settings.backend);
  syncBackendUI();
  Q_AUTO.reset();
  for (const field of document.querySelectorAll('[data-render]')) {
    field.value=settings[field.dataset.render];
    field.onchange=()=>{
      settings[field.dataset.render]=field.value;
      if (field.dataset.render==='fps') nextPaint=0;
      saveSettings();
      configureRenderer();
      renderer.redraw();
    };
  }
}

// ---------- 音乐模式 ----------
function musicModeNow() { return validMusicMode(settings.musicMode); }
function syncMusicModeUI() {
  const seg = document.getElementById('musicModeSeg');
  if (seg) {
    const m = musicModeNow();
    const btns = seg.querySelectorAll('button');
    for (let i = 0; i < btns.length; i++) btns[i].classList.toggle('sel', btns[i].dataset.m === m);
  }
  const row = document.getElementById('musicPickRow');
  if (row) row.style.display = (musicModeNow() === 'single') ? 'flex' : 'none';
  const idx = clamp(settings.bgmPick | 0, 0, BGM_SONGS.length - 1);
  const nm = document.getElementById('musicPickName');
  if (nm) { nm.textContent = BGM_SONGS[idx].label; nm.title = BGM_SONGS[idx].artist; }
  const tip = document.getElementById('musicModeTip');
  if (tip) tip.textContent = MUSIC_MODE_TIP[musicModeNow()];
}
function setMusicMode(m) {
  settings.musicMode = validMusicMode(m);
  // 切到「单曲循环」时，此刻正听着哪首就锁哪首（主界面也放 BGM，所以不限定战斗）
  if (settings.musicMode === 'single' && bgmAudio) {
    let pick = clamp(bgmSongIdx, 0, BGM_SONGS.length - 1);
    if (BGM_SONGS[pick].randomOnly) pick = 0;   // 彩蛋曲不能被锁成常驻
    settings.bgmPick = pick;
  }
  saveSettings();
  syncSettingsUI();
  bgmApplyModeNow();
}
// 设置面板里的「锁定曲目」左右切歌（只在单曲循环模式下显示）
function musicPickStep(step) {
  const n = BGM_SONGS.length;
  let idx = clamp(settings.bgmPick | 0, 0, n - 1);
  // 单曲循环的曲目选择里不出现「雨爱（司凤版）」——它只属于随机模式 / 五条悟彩蛋
  for (let k = 0; k < n; k++) {
    idx = (idx + step + n) % n;
    if (!BGM_SONGS[idx].randomOnly) break;
  }
  settings.bgmPick = idx;
  saveSettings();
  syncSettingsUI();
  bgmApplyModeNow();
}
// 模式一改就跟上：单曲循环要立刻换成锁定的那首（音乐通道没建起来就等下一次自然生效）
function bgmApplyModeNow() {
  if (!bgmAudio) return;
  if (bgmForceSrc || bgmHushed) return;   // 魔虚罗演出 / 专用曲期间：设置里的换曲等下一局再生效
  if (musicModeNow() !== 'single') return;
  const want = clamp(settings.bgmPick | 0, 0, BGM_SONGS.length - 1);
  if (want === bgmSongIdx) return;
  bgmSongIdx = want;
  bgmSrcExt = bgmPickExt(want);
  bgmMount();
  bgmSyncUI();
}
// 说明文字里的「长按 空格」跟着当前键位走（玩家可能把瞬移键改掉了）
function syncSimpleClashKeyLabel() {
  const el = document.getElementById('optSimpleClashKey');
  if (el) el.textContent = keyLabel('blink');
}
// 调音效音量时给一声试听（节流，免得拖滑条时连成一串）
let sfxPreviewAt = 0;
function sfxPreview() {
  const now = (window.performance && performance.now) ? performance.now() : Date.now();
  if (now - sfxPreviewAt < 140) return;
  sfxPreviewAt = now;
  sfx.clashTap();
}
function bindSettingsUI() {
  const resetMusicOption = document.getElementById('optResetMusicOnRestart');
  const fullscreenOption = document.getElementById('optAutoBattleFullscreen');
  if (fullscreenOption) fullscreenOption.addEventListener('change', e => {
    settings.autoBattleFullscreen = e.target.checked;
    saveSettings();
  });
  if (resetMusicOption) resetMusicOption.addEventListener('change', e => {
    settings.resetMusicOnRestart = e.target.checked;
    saveSettings();
  });
  const sl = document.getElementById('volSfx'), bl = document.getElementById('volBgm');
  const cb = document.getElementById('optSimpleClash');
  if (sl) sl.addEventListener('input', (e) => {
    settings.sfx = clamp(Number(e.target.value) / 100, 0, 1);
    if(!settings.sfx)Abyss.stopChant();
    applySettings(); saveSettings();
    const v = document.getElementById('volSfxVal');
    if (v) v.textContent = Math.round(settings.sfx * 100) + '%';
    if (settings.sfx > 0) sfxPreview();
  });
  if (bl) bl.addEventListener('input', (e) => {
    settings.bgm = clamp(Number(e.target.value) / 100, 0, 1);
    applySettings(); saveSettings();
    const v = document.getElementById('volBgmVal');
    if (v) v.textContent = Math.round(settings.bgm * 100) + '%';
  });
  const aimSeg = document.getElementById('aimModeSeg');
  if (aimSeg) aimSeg.addEventListener('click', (e) => {
    const mode = e.target.dataset.aim;
    if (mode !== 'auto' && mode !== 'manual') return;
    settings.aimMode = mode;
    saveSettings();
    syncAimModeUI();
  });
  if (cb) cb.addEventListener('change', (e) => {
    settings.simpleClash = !!e.target.checked;
    saveSettings();
  });
  const kb = document.getElementById('optKeepScene');
  if (kb) kb.addEventListener('change', (e) => {
    settings.keepScene = !!e.target.checked;
    saveSettings();
    // 当场生效：已经切到废墟的话，缓动退回空城夜（下一局开战本来也会 reset）
    if (settings.keepScene && window.BGS && BGS.night && BGS.night.phase) BGS.night.setPhase(0);
  });
  const tc = document.getElementById('optTouchCtl');
  if (tc) tc.addEventListener('change', requestMobileCtlChange);
  const ec = document.getElementById('optEmoteConfirm');
  if (ec) ec.addEventListener('change', (e) => {
    settings.emoteConfirm = !!e.target.checked;
    saveSettings();
    if (typeof syncEmoteKeyBadges === 'function') syncEmoteKeyBadges();
  });
  const bossModelSeg = document.getElementById('bossModelSeg');
  if (bossModelSeg) bossModelSeg.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-boss-model]');
    if (!button) return;
    settings.bossModel = button.dataset.bossModel === 'classic' ? 'classic' : 'new';
    saveSettings();
    syncBossModelUI();
    if (paused && state === 'play') render();
  });
  const aq = document.getElementById('optAutoQuality');
  if (aq) aq.addEventListener('change', (e) => {
    settings.autoQuality = !!e.target.checked;
    saveSettings();
    Q_AUTO.reset();
    Q_AUTO.level=0;
    applyQualityRt(null);
  });
  const rh = document.getElementById('optReplayHideUI');
  if (rh) rh.addEventListener('change', (e) => {
    settings.replayHideUI = e.target.checked;
    saveSettings();
  });
  const subtitles=document.getElementById('optHideSubtitles');
  if(subtitles)subtitles.addEventListener('change',()=>{
    settings.hideSubtitles=subtitles.checked;saveSettings();
    if(state==='play'&&(paused||replayPaused))render();
  });
  const seg = document.getElementById('musicModeSeg');
  if (seg) seg.addEventListener('click', (e) => {
    const t = e.target;
    const b = (t && t.closest) ? t.closest('button[data-m]') : null;
    if (b) setMusicMode(b.dataset.m);
  });
  const qseg = document.getElementById('qualitySeg');
  if (qseg) qseg.addEventListener('click', (e) => {
    const t = e.target;
    const b = (t && t.closest) ? t.closest('button[data-q]') : null;
    if (b) setQuality(b.dataset.q);
  });
  const pp = document.getElementById('musicPickPrev'), pn = document.getElementById('musicPickNext');
  if (pp) pp.addEventListener('click', () => musicPickStep(-1));
  if (pn) pn.addEventListener('click', () => musicPickStep(1));
  const ksNav = document.getElementById('ksNav');
  if (ksNav) ksNav.addEventListener('click', (e) => {
    const b = e.target && e.target.closest ? e.target.closest('.ks-tab[data-tab]') : null;
    if (b) setSettingsTab(b.dataset.tab);
  });
  const ksFold = document.getElementById('ksKeymapDetails');
  if (ksFold) {
    const sum = ksFold.querySelector('summary');
    if (sum) sum.addEventListener('click', () => { ksKeymapUserToggled = true; });
  }
}
