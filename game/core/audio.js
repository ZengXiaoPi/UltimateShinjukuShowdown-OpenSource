// ---------- 背景音乐 ----------
// ① BGM_SRC 有值（本地 bgm.mp3 或网络直链）→ 用 <audio> 播放：
//    自动播放、循环、音量精确可控（BGM_VOLUME）
// ② BGM_SRC 为空 → 网易云音乐官方外链播放器（iframe，带 auto=1）：
//    点「开战」时创建 iframe，借着这次点击手势自动开播，不用再手动按播放键。
//    局限：跨域 iframe，音量只能用它自己的（页面调不了），UI 里也没有音量滑杆。
let BGM_SRC = '';                        // 例如 'bgm.mp3' 或 'https://xxx/song.mp3'
// 内置音乐：页面顶部由内嵌的 BGM_DATA 提供（data:audio/mpeg;base64,...），
// 有它就完全不走网络；没有时才回落到外链播放器。
const BGM_VOLUME = 0.20;                 // ① 的音量：20%
// ② 歌单（网易云外链播放器：type=2 单曲 + id + auto=1 自动播放）
const BGM_SONGS = [
  { label: '雨爱',                    artist: 'klukul',        owner: '默认 / 五条悟', id: '3387558395' },
  { label: '心似烟火',        artist: '林昊杰 / 林昊滨', owner: '乙骨忧太',      id: '3379321624' },
  { label: 'All My People',             artist: 'Alexandra Stan', owner: '秤金次',        id: '28551589' },
  { label: '如果可以',           artist: 'DJ大大怪',           owner: '夏油杰',      id: '3423051408' },
  { label: 'Run Free（DJ版）', artist: '', owner: '鹿紫云一', id: '' },
  { label: 'FAVELA',           artist: 'MXZI / Deno',    owner: '日车宽见',      id: '2758317825' },
  { label: '幻昼',   artist: '渡川',           owner: '伏黑甚尔',      id: '3350826410' },
  { label: 'UNICUBE FUNK', artist: 'Leoseven', owner: '两面宿傩', id: '3362608866' },
  { label: 'SPECIALZ',              artist: 'King Gnu',        owner: '咒术回战 S2 OP2', id: '' },
  { label: 'AIZO',                  artist: 'King Gnu',        owner: '咒术回战 S3 OP',  id: '' },
  // 只给五条悟的彩蛋曲：开战 10% 概率刷出；其余场合只在「随机音乐」里出现
  { label: '雨爱（司凤版）', artist: '古岛斐', owner: '五条悟（10%）', id: '', randomOnly: true, gojoSpecial: true },
  { label: '青のすみか', artist: 'キタニタツヤ', owner: '咒术回战 S1 OP', id: '' },
  { label: 'MEGA PHUNK BOMB', artist: '', owner: '禅院直哉', id: '' },
  { label: '海屿你 DJ', artist: '马也 / Crabbit', owner: '虎杖悠仁', id: '' },
  { label: '漢・東堂葵', artist: '堤博明', owner: '东堂葵', id: '' },
  { label: 'MI RESPIRAR（变奏）', artist: '', owner: '九十九由基', id: '' },
  { label: '九万字 DJ', artist: '', owner: '胀相', id: '' },
  { label: '半点心（DJ版）', artist: '', owner: '鹿紫云一', id: '' },
];
// 「雨爱（司凤版）」在歌单里的下标（切歌 / 单曲选择时按 randomOnly 跳过）
const BGM_GOJO_SPECIAL = BGM_SONGS.findIndex((s) => s.gojoSpecial);
// 角色专属默认曲目（没列出的角色 = 歌单第一首「雨爱DJ」）
const BGM_CHAR_SONG = {
  yuta: 1, hakari: 2, geto: 3, kashimo: 4, higuruma: 5, toji: 6, ryomen: 7,
  yuji: BGM_SONGS.findIndex(song => song.label === '海屿你 DJ'),
  todo: BGM_SONGS.findIndex(song => song.label === '漢・東堂葵'),
  yuki: BGM_SONGS.findIndex(song => song.label === 'MI RESPIRAR（变奏）'),
  naoya: BGM_SONGS.findIndex(song => song.label === 'MEGA PHUNK BOMB'),
  choso: BGM_SONGS.findIndex(song => song.label === '九万字 DJ'),
};
let bgmSongIdx = 0, bgmAudio = null;
// 音乐文件目录：与这个 html 同级的 bgm/ 文件夹（文件名全用英文数字，压缩包跨系统也不会乱码）
// 这里只写 base 名，优先使用 AAC/M4A，音源缺失时兼容同名 MP3 或 Ogg。
// 想换音源直接覆盖同名文件即可，不用动代码
const BGM_FILES = [
  'bgm/01-yuai',
  'bgm/02-xinsiyanhuo',
  'bgm/03-allmypeople',
  'bgm/04-ruguoke',
  'bgm/05-run-free-dj',
  'bgm/06-favela',
  'bgm/07-huanzhou',
  'bgm/08-unicube-funk',
  'bgm/09-specialz',
  'bgm/10-aizo',
  'bgm/12-yuai-sifeng',
  'bgm/13-aoisumika',
  'bgm/20-mega-phunk-bomb',
  'bgm/21-haiyuni',
  'bgm/22-todo',
  'bgm/23-mi-respirar',
  'bgm/24-jiuwanzi-dj',
  'bgm/25-bandianxin',
];
const BGM_KASHIMO_ALT = BGM_FILES.indexOf('bgm/25-bandianxin');
const BGM_EXTS = ['.m4a', '.mp3', '.ogg'];
let bgmSrcExt = 0;                    // 当前曲目在试第几个扩展名
const bgmBad = {};                    // 加载失败的「曲目:扩展名」，记下来就别再试了
// 魔虚罗登场专用曲：不进歌单、不参与随机与切歌，只在演出「屏幕旋转」那一刻强行替换当前 BGM
const BGM_MAHO = { src: 'bgm/11-mahoraga.m4a', label: 'silent anthem', artist: 'heart embrace-passion', owner: '魔虚罗登场' };
let bgmForceSrc = '', bgmForceInfo = null;   // 非空 = 无视音乐模式，直接放这一首
let bgmHushed = false;                       // 魔虚罗演出静默期：原曲已停，新曲还没起
function bgmClearForce() { bgmForceSrc = ''; bgmForceInfo = null; }
function bgmCurInfo() { return bgmForceInfo || BGM_SONGS[bgmSongIdx] || BGM_SONGS[0]; }
function bgmTrackSrc() {
  if (bgmForceSrc) return bgmForceSrc;
  const base = BGM_FILES[bgmSongIdx] || '';
  return base ? base + BGM_EXTS[bgmSrcExt] : '';
}
// 换曲时挑一个没被标记为坏掉的扩展名
function bgmPickExt(idx) {
  for (let e = 0; e < BGM_EXTS.length; e++) if (!bgmBad[idx + ':' + e]) return e;
  return 0;
}

// 所有扩展名都试过且都失败 = 这首根本放不出来（典型情况：音频文件还没放进 bgm/）
function bgmDead(idx) {
  for (let e = 0; e < BGM_EXTS.length; e++) if (!bgmBad[idx + ':' + e]) return false;
  return true;
}
// 音源加载失败（文件没传 / 浏览器不认这个容器）：先换下一个扩展名，
// 都不行就顺延到下一首，免得某个角色的对局变成完全没声音
function bgmOnError() {
  if (bgmForceSrc) {            // 专用曲放不出来：退回歌单，别把换曲逻辑绕乱
    bgmClearForce();
    bgmSrcExt = bgmPickExt(bgmSongIdx);
    bgmMount(); bgmSyncUI();
    return;
  }
  bgmBad[bgmSongIdx + ':' + bgmSrcExt] = 1;
  for (let e = bgmSrcExt + 1; e < BGM_EXTS.length; e++) {
    if (!bgmBad[bgmSongIdx + ':' + e]) { bgmSrcExt = e; bgmMount(); bgmSyncUI(); return; }
  }
  const n = BGM_SONGS.length;
  for (let k = 1; k < n; k++) {
    const i = (bgmSongIdx + k) % n;
    const e = bgmPickExt(i);
    if (!bgmBad[i + ':' + e]) { bgmSongIdx = i; bgmSrcExt = e; bgmMount(); bgmSyncUI(); return; }
  }
}
function bgmDefaultIndex(charKey) {
  const i = BGM_CHAR_SONG[charKey];
  if (charKey === 'kashimo' && !bgmDead(BGM_KASHIMO_ALT) && (bgmDead(i) || sysRnd() < 0.5)) return BGM_KASHIMO_ALT;
  return (typeof i === 'number' && BGM_SONGS[i]) ? i : 0;
}
// 确保 audio 元素存在、指向当前曲目，并开始播放
let bgmResumeOnVolume = false;
function bgmPlay(audio) {
  if (!audio) return;
  if (!(settings.bgm > 0)) {
    if (audio === bgmAudio) bgmResumeOnVolume = true;
    if (!audio.paused) audio.pause();
    return;
  }
  audio.play().then(() => {
    if (NETG.on && audio === bgmAudio) document.getElementById('friendMusic').hidden = true;
  }).catch(error => {
    if (NETG.on && audio === bgmAudio && error.name === 'NotAllowedError' && audio.paused) {
      document.getElementById('friendMusic').hidden = false;
    }
  });
}
function bgmMount(autoplay = true) {
  const src = bgmTrackSrc();
  if (!src) return;
  if (!bgmAudio) {
    bgmAudio = document.getElementById('bgmEl');
    if (!bgmAudio) {
      bgmAudio = document.createElement('audio');
      bgmAudio.id = 'bgmEl';
      bgmAudio.loop = true;
      bgmAudio.preload = 'auto';
      document.getElementById('bgmBox').appendChild(bgmAudio);
    }
    bgmAudio.volume = BGM_VOLUME * settings.bgm;   // 基准 20% × 玩家在「游戏设置」里的音乐音量
    bgmAudio.addEventListener('play', bgmSyncUI);
    bgmAudio.addEventListener('pause', bgmSyncUI);
    bgmAudio.addEventListener('error', bgmOnError);
  }
  const key = bgmForceSrc ? ('force:' + bgmForceSrc) : (bgmSongIdx + ':' + bgmSrcExt);
  if (bgmAudio.dataset.key !== key) {   // 换曲 / 换扩展名才重新指源
    bgmAudio.dataset.key = key;
    bgmAudio.src = src;
  }
  if (autoplay) bgmPlay(bgmAudio);
}
// 「雨爱（司凤版）」不属于普通歌单：只有五条悟开局的 10%、以及随机音乐模式会出现；
// 手动切歌 / 单曲循环选曲都要跳过它
function bgmHidden(idx) {
  const s = BGM_SONGS[idx];
  return !!(s && s.randomOnly) && musicModeNow() !== 'random';
}
// 切歌：本地文件直接换源
function bgmSwitch(step) {
  bgmClearForce(); bgmHushed = false;   // 玩家主动切歌：专用曲让位
  let idx = bgmSongIdx;
  for (let k = 0; k < BGM_SONGS.length; k++) {
    idx = (idx + step + BGM_SONGS.length) % BGM_SONGS.length;
    if (!bgmHidden(idx)) break;
  }
  bgmSongIdx = idx;
  bgmSrcExt = bgmPickExt(bgmSongIdx);
  // 单曲循环模式下「切歌」= 换锁定曲，写回设置，下一局还是这首
  if (validMusicMode(settings.musicMode) === 'single') {
    settings.bgmPick = bgmSongIdx;
    saveSettings();
    syncMusicModeUI();
  }
  bgmMount();
  bgmSyncUI();
  const s = BGM_SONGS[bgmSongIdx];
  announce('切歌 · ' + s.label, s.artist + (s.owner ? '　·　' + s.owner : '') +
    '　（第 ' + (bgmSongIdx + 1) + ' / ' + BGM_SONGS.length + ' 首）', '#c8b8ff', 140);
}
function bgmNext() { bgmSwitch(1); }
function bgmPrev() { bgmSwitch(-1); }
function bgmClosePanel() { bgmSyncUI(); }
// 每帧都会被 syncTouchUI 调一次。原来的写法每帧做 6 次 getElementById、6 次
// style 写入、还重写 textContent 与 title —— 实测每秒 120 次 DOM 变更，
// 状态根本没变也照写，在手机上等于每帧都触发一次样式重算。
// 现在先把「会影响 DOM 的所有因素」拼成一个签名，没变就整段跳过。
let bgmUiSig = '';
function bgmSyncUI() {
  const inBattle = state === 'play' || state === 'win' || state === 'lose';
  const playing = bgmAudio ? !bgmAudio.paused : true;
  const canSwitch = inBattle && BGM_SONGS.length > 1;
  const showTop = state === 'play' && !paused && !replayOn;
  const info = bgmCurInfo();
  const sig = (inBattle ? 1 : 0) + '|' + (playing ? 1 : 0) + '|' + (canSwitch ? 1 : 0) + '|' +
    (showTop ? 1 : 0) + '|' + bgmSongIdx + '|' + (bgmForceInfo ? 1 : 0) + '|' +
    (info ? info.label + '/' + info.owner : '');
  if (sig === bgmUiSig) return;
  bgmUiSig = sig;
  const btn = document.getElementById('bgmBtn');
  if (btn) {
    btn.style.display = inBattle ? 'flex' : 'none';
    btn.classList.remove('open');
    btn.textContent = playing ? '♪' : '❚❚';
    btn.classList.toggle('paused', !!bgmAudio && bgmAudio.paused);
    btn.title = (playing ? '音乐播放中（点击暂停）' : '音乐已暂停（点击播放）') +
      '　·　' + info.label + (info.owner ? '（' + info.owner + '）' : '');
  }
  const pv = document.getElementById('bgmPrev'), nx = document.getElementById('bgmNext');
  if (pv) pv.style.display = canSwitch ? 'flex' : 'none';
  if (nx) nx.style.display = canSwitch ? 'flex' : 'none';
  // 顶部「返回」按钮：只在战斗中露面，暂停菜单打开时让位给菜单
  const pz = document.getElementById('pauseBtn');
  if (pz) pz.style.display = showTop ? 'flex' : 'none';
  // 顶部「快速重开」：和返回键同一条命（暂停菜单 / 结算面板一出来就收掉，免得盖在面板下面被误点）
  const rb = document.getElementById('restartBtn');
  if (rb) rb.style.display = showTop && !NETG.started ? 'flex' : 'none';
  if (typeof syncEmoteDock === 'function') syncEmoteDock();
  const box = document.getElementById('bgmBox');
  if (box) box.classList.remove('open');
}
// ♪ 键 = 播放 / 暂停
function bgmTogglePlay() {
  if (state !== 'play' && state !== 'win' && state !== 'lose') return;
  if (!(settings.bgm > 0)) return;
  if (bgmHushed) return;                       // 演出静默期：别把刚停下的原曲又放起来
  bgmMount(false);                             // 载入曲目，播放状态由本次点击决定
  if (!bgmAudio) return;
  if (bgmAudio.paused) bgmPlay(bgmAudio);
  else bgmAudio.pause();
  bgmSyncUI();
}
// 战斗开始：换到该角色的默认曲目并开播
let bgmBattleSession = null;
let bgmBattleSnapshot = null;
function bgmRememberBattle() {
  if (bgmBattleSession && !settings.resetMusicOnRestart && bgmAudio && !bgmForceSrc && !bgmHushed) {
    bgmBattleSnapshot = { ...bgmBattleSession, index:bgmSongIdx, ext:bgmSrcExt, time:bgmAudio.currentTime };
  }
  bgmBattleSession = null;
}
function bgmStartBattle(freshChar) {
  const session = { key:mode + ':' + charKey, musicMode:musicModeNow(), pick:settings.bgmPick };
  const matches = old => old && old.key === session.key && old.musicMode === session.musicMode &&
    (session.musicMode !== 'single' || old.pick === session.pick);
  if (!settings.resetMusicOnRestart && bgmAudio && !bgmForceSrc && !bgmHushed) {
    if (matches(bgmBattleSession)) { bgmSyncUI(); return false; }
    if (matches(bgmBattleSnapshot)) {
      const saved = bgmBattleSnapshot;
      bgmBattleSnapshot = null;
      bgmBattleSession = session;
      bgmSongIdx = saved.index;
      bgmSrcExt = saved.ext;
      bgmMount(false);
      try { bgmAudio.currentTime = saved.time; } catch (e) {}
      bgmPlay(bgmAudio);
      bgmSyncUI();
      return false;
    }
  }
  bgmBattleSnapshot = null;
  bgmBattleSession = session;
  bgmClearForce(); bgmHushed = false; // 新一局：专用曲收掉，回到歌单
  const m = musicModeNow();
  if (m === 'single') {
    // 单曲循环：锁死玩家选的那首，换角色、再战都不改
    const want = clamp(settings.bgmPick | 0, 0, BGM_SONGS.length - 1);
    if (want !== bgmSongIdx) bgmSongIdx = want;
  } else if (m === 'random') {
    // 随机音乐：剧情开局（含再战）也抽一首
    bgmSongIdx = bgmRandomIndex(bgmSongIdx);
  } else {
    // 五条悟专属彩蛋：10% 概率把默认曲换成「雨爱（司凤版）」——
    // 开局抽一次，再战 / 快速重开也重新抽（没抽中就回到角色默认曲）
    const canSpecial = charKey === 'gojo' && BGM_GOJO_SPECIAL >= 0 && !bgmDead(BGM_GOJO_SPECIAL);
    if (canSpecial && sysRnd() < 0.10) {
      bgmSongIdx = BGM_GOJO_SPECIAL;
    } else if (freshChar || charKey === 'kashimo' || bgmSongIdx === BGM_GOJO_SPECIAL) {
      const want = bgmDefaultIndex(charKey);
      if (want !== bgmSongIdx) bgmSongIdx = want;
    }
  }
  bgmSrcExt = bgmPickExt(bgmSongIdx);
  bgmMount();
  bgmRewindAndPlay();                     // 新一局一律从头放（同一首也一样）
  bgmSyncUI();
  return false;
}
// 每次开新对局都从 0 秒重新播：换了曲目靠 src 换源，没换曲目就把进度拨回开头
function bgmRewindAndPlay() {
  if (!bgmAudio) return;
  try { bgmAudio.currentTime = 0; } catch (e) {}
  bgmPlay(bgmAudio);
}
// 乱斗模式：随机放。抽一个「不等于 avoid」的下标，避免连着两局都是同一首。
function bgmRandomIndex(avoid) {
  const n = BGM_SONGS.length;
  if (n <= 1) return 0;
  // 用 sysRnd 而不是战斗 rnd：选歌绝不能消费战斗随机流（回放的复现以它为地基）
  // 只从「放得出来」的曲目里抽：音频文件缺失的那些不进随机池，
  // 否则每局开场都要先空一下再靠 bgmOnError 顺延到下一首
  const pool = [];
  for (let i = 0; i < n; i++) if (!bgmDead(i)) pool.push(i);
  if (!pool.length) return Math.floor(sysRnd() * n);
  // 不指定避讳就是全域均匀抽 —— 老写法在 avoid<0 时永远抽不到最后一首
  if (!(avoid >= 0 && avoid < n)) return pool[Math.floor(sysRnd() * pool.length)];
  const cand = pool.filter((i) => i !== avoid);
  const list = cand.length ? cand : pool;          // 池里只剩被避开的那首时才退让
  return list[Math.floor(sysRnd() * list.length)];
}
// 乱斗每局开场调用：随机换一首并开播（不再跟出场角色的专属曲挂钩）
function bgmStartBrawl(keepMusic = false) {
  bgmBattleSession = bgmBattleSnapshot = null;
  if (keepMusic && !settings.resetMusicOnRestart && bgmAudio && !bgmForceSrc && !bgmHushed) {
    bgmSyncUI();
    return;
  }
  bgmClearForce(); bgmHushed = false; // 新一局：专用曲收掉，回到歌单
  if (musicModeNow() === 'single') {
    // 单曲循环：乱斗也不再随机换曲
    bgmSongIdx = clamp(settings.bgmPick | 0, 0, BGM_SONGS.length - 1);
  } else {
    bgmSongIdx = bgmRandomIndex(bgmSongIdx);
  }
  bgmSrcExt = bgmPickExt(bgmSongIdx);
  bgmMount();
  bgmRewindAndPlay();                     // 每局开场从头放
  bgmSyncUI();
  const s = BGM_SONGS[bgmSongIdx];
  if (!HY_DUEL.on && !NETG.on) announce('本局 BGM · ' + s.label, s.artist + '（点 ♪ 可暂停 / 切歌）', '#c8b8ff', 140);
}
// 公告当前曲目（放在 resetGame 之后调用，免得被清空）
function bgmAnnounce() {
  const s = BGM_SONGS[bgmSongIdx];
  announce('背景音乐 · ' + s.label, s.artist + '（点 ♪ 可暂停 / 继续）', '#c8b8ff', 200);
}
// 魔虚罗登场：惠倒下的一刻先把原曲按下去，演出期间保持静默
function bgmHushForMaho() {
  bgmHushed = true;
  if (!bgmAudio) return;
  try { bgmAudio.pause(); } catch (e) {}
  bgmSyncUI();
}
// 屏幕旋转的那一刻：无视当前音乐模式，直接切到魔虚罗专用曲（之后它就是本局 BGM）
function bgmPlayMaho() {
  bgmHushed = false;
  bgmForceSrc = BGM_MAHO.src;
  bgmForceInfo = BGM_MAHO;
  bgmMount();
  bgmSyncUI();
}

// ---------- 怀玉篇剧情 BGM ----------
// 三首专用曲同样不进歌单、不参与随机与切歌，只在剧情节点切换时强行替换当前 BGM：
//   our   = 篇章默认（Our Mission）
//   toji  = 伏黑甚尔登场（袭击那一刻起）
//   limit = 五条悟觉醒反转术式成功（判定轮盘「觉醒」落定）
const HY_BGM = {
  our:   { src: 'bgm/14-hy-our-mission.m4a', label: 'Our Mission', artist: '照井順政', owner: '怀玉篇' },
  toji:  { src: 'bgm/15-hy-toji.m4a',        label: '伏黒甚爾',    artist: '照井順政', owner: '伏黑甚尔登场' },
  limit: { src: 'bgm/16-hy-limitless.m4a',   label: '無下限呪術',  artist: '照井順政', owner: '反转术式觉醒' },
  attack:{ src: 'bgm/17-hy-attack.m4a',      label: 'Attack By Storm', artist: '照井順政', owner: '伏黑甚尔战' },
  issho: { src: 'bgm/19-hy-issho.m4a',       label: '一緒なら',    artist: '照井順政', owner: '再战胜利后' },
  tama:  { src: 'bgm/18-hy-tamaori.m4a',     label: '玉折',        artist: '',          owner: '玉折结局' },
  rugo:  { src: 'bgm/04-ruguoke.m4a',        label: '如果可以',    artist: 'DJ大大怪', owner: '怀玉不折' },
};
let hyBgmKey = '';                     // 当前怀玉篇曲目（'' = 没接管，音乐照常走歌单）
function hyBgmApply(key, rewind) {
  const t = HY_BGM[key];
  if (!t) return;
  const same = (bgmForceSrc === t.src);   // 同一首就接着放，换曲才回到开头
  hyBgmKey = key;
  bgmHushed = false;
  bgmForceSrc = t.src;
  bgmForceInfo = t;
  bgmMount();
  if (rewind && !same) bgmRewindAndPlay();
  bgmSyncUI();
}
// 剧情运行时调用：key 为空 = 交还歌单（退出篇章 / 回主菜单）
window.huaiyuBgm = function (key) {
  if (!key) {
    hyBgmKey = '';
    bgmClearForce();
    bgmHushed = false;
    if (bgmAudio) bgmMount();
    bgmSyncUI();
    return;
  }
  hyBgmApply(key, true);
};

document.getElementById('bgmBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  bgmTogglePlay();
});
document.getElementById('bgmPrev').addEventListener('click', (e) => { e.stopPropagation(); bgmPrev(); });
document.getElementById('bgmNext').addEventListener('click', (e) => { e.stopPropagation(); bgmNext(); });
// 玩家点进播放器（窗口失焦）或开始按操作键 —— 说明已经在玩了，自动把播放器收起来
window.addEventListener('blur', () => {});   // 旧播放器窗口已移除
let AC = null;
function ac() {
  if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); tryDecodeMiwaSamples(); }
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
// 音效总音量：所有音效统一经过这个主增益再送到扬声器
// （背景音乐是网易云外链的跨域 iframe，页面调不了它的音量，所以这里把游戏音效整体抬起来做平衡）
const SFX_GAIN = 3.0;                    // 音效总音量倍率：1.0 = 原始音量，3.0 = 放大到三倍

/* ============================================================
   里梅采样音：招架 / 一闪的零延迟播放
   ------------------------------------------------------------
   旧实现用 new Audio().cloneNode() 播放。cloneNode 出来的元素不会复用已解码
   缓冲，手机上每次都要重新解码，声音比画面晚 50~200ms（玩家反馈的「不同步」）。
   新实现：启动时用 XHR 把 mp3 下成 ArrayBuffer（fetch 在旧内核可能缺失，故用 XHR），
   AudioContext 就绪后 decodeAudioData 解码一次缓存成 AudioBuffer；播放时走
   Web Audio 的 BufferSource —— 已解码缓冲即时发声、定时精确，和合成音同一时钟。
   任一环节失败（XHR 被拦 / 解码失败 / 老内核无 AudioBuffer）都回退到旧 HTML Audio，
   保证不出无声。ES2018 语法，不用 Promise.AllSettled / ?. 等新特性。
   ============================================================ */
const MIWA_SAMPLES = { parry: 'sfx/miwa-parry.mp3', flash: 'sfx/miwa-flash.mp3', todoClap: 'sfx/todo-clap.mp3', uraume_breath: 'sfx/uraume-breath.mp3', uraume_wall: 'sfx/uraume-wall.mp3', uraume_rush: 'sfx/uraume-rush.mp3', uraume_warn: 'sfx/uraume-warn.mp3', uraume_fall: 'sfx/uraume-fall.mp3', uraume_field: 'sfx/uraume-field.mp3', uraume_crack: 'sfx/uraume-crack.mp3', uraume_step: 'sfx/uraume-step.mp3' };
const miwaBuf = {};       // 解码好的 AudioBuffer，按 parry / flash 缓存
const miwaAB = {};        // 下载好的 ArrayBuffer，等 AudioContext 就绪再解码
let miwaSamplesRequested = false;
let miwaBufFailed = {};   // 解码失败的 key 不再重试

// 尽早启动下载：不依赖 AudioContext，页面加载即可拉取（两个文件共约 28KB）
function prefetchMiwaSamples() {
  if (miwaSamplesRequested) return;
  miwaSamplesRequested = true;
  // Offline file:// mode has no XHR same-origin access; HTMLAudio fallbacks still work.
  if (location.protocol === 'file:') return;
  for (const key in MIWA_SAMPLES) {
    (function (k) {
      try {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', MIWA_SAMPLES[k], true);
        xhr.responseType = 'arraybuffer';
        xhr.onload = function () {
          if (xhr.status === 200 && xhr.response) {
            miwaAB[k] = xhr.response;
            tryDecodeMiwaSamples();
          }
        };
        xhr.send();
      } catch (e) {}
    })(key);
  }
}

// AudioContext 就绪后把已下载的 ArrayBuffer 解码成 AudioBuffer
function tryDecodeMiwaSamples() {
  if (!AC) return;
  for (const key in miwaAB) {
    if (miwaBuf[key] || miwaBufFailed[key]) continue;
    (function (k, ab) {
      try {
        // 老 WebView 的 decodeAudioData 只支持回调式，不用 Promise 返回值
        AC.decodeAudioData(ab, function (buf) { miwaBuf[k] = buf; }, function () { miwaBufFailed[k] = true; });
      } catch (e) { miwaBufFailed[k] = true; }
    })(key, miwaAB[key]);
  }
}

// 脚本解析到这里就开始下载，越早越好：等玩家进战斗时两个缓冲早已就绪
prefetchMiwaSamples();

// 用已解码缓冲即时播放。rate=变速，fadeMs>0 时在第 28ms 内线性淡入到 full。
// 音量不乘 SFX_GAIN：原来这两个 HTML Audio 就不走主增益总线，保持听感一致。
function playMiwaBuffer(k, level, rate, fadeMs, offset = 0) {
  const buf = miwaBuf[k];
  if (!buf) return false;
  try {
    const a = ac(), t = a.currentTime;
    const src = a.createBufferSource(); src.buffer = buf;
    if (rate) src.playbackRate.value = rate;
    const g = a.createGain();
    if (fadeMs > 0) {
      g.gain.setValueAtTime(level * .28, t);
      g.gain.linearRampToValueAtTime(level, t + fadeMs / 1000);
    } else {
      g.gain.setValueAtTime(level, t);
    }
    src.connect(g); g.connect(a.destination);   // 与旧 HTML Audio 一样，绕开 SFX_GAIN
    src.start(t, offset);
    return true;
  } catch (e) { return false; }
}

let miwaParrySample = null;
let miwaFlashSample = null;
let miwaParrySoundAt = -Infinity;
function playMiwaParrySample(strong) {
  if (!(settings.sfx > 0)) return;
  const now = performance.now();
  if (now - miwaParrySoundAt < 500) return;
  miwaParrySoundAt = now;
  const level = settings.sfx * .64 * (strong ? 1 : .38) * .5;  // 招架音整体降 50%：起始音量与淡入终点都按 level 走
  // 首选：已解码缓冲 + Web Audio 精确淡入（28ms），无 rAF 抖动
  if (playMiwaBuffer('parry', level, .78, 28)) return;
  // 回退：旧 HTML Audio 克隆播放（首次音频还没解码完时可能发生，之后就走缓冲了）
  if (!miwaParrySample) {
    miwaParrySample = new Audio('sfx/miwa-parry.mp3');
    miwaParrySample.preload = 'auto';
  }
  const sound = miwaParrySample.cloneNode();
  sound.playbackRate = .78;
  sound.volume = level * .28;
  sound.addEventListener('playing', () => {
    const start = performance.now();
    const fade = now => {
      if (sound.paused || sound.ended) return;
      const mix = clamp((now - start) / 28, 0, 1);
      sound.volume = level * (.28 + .72 * mix);
      if (mix < 1) requestAnimationFrame(fade);
    };
    requestAnimationFrame(fade);
  }, { once: true });
  const started = sound.play();
  if (started && started.catch) started.catch(() => sfx.miwaParryFallback(strong));
}
let masterGain = null;
function sfxBus() {
  const a = ac();
  if (!masterGain) {
    masterGain = a.createGain();
    masterGain.gain.value = SFX_GAIN * settings.sfx;
    masterGain.connect(a.destination);
  }
  // 玩家在「游戏设置」里拖过音效音量：主增益随时对齐
  const want = SFX_GAIN * settings.sfx;
  if (Math.abs(masterGain.gain.value - want) > 0.001) masterGain.gain.value = want;
  return masterGain;
}
function audioTone(f, f2, d, type, v, delay = 0) {
  try {
    const a = ac(), t = a.currentTime + delay;
    const osc = a.createOscillator(), g = a.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (f2) osc.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t + d);
    g.gain.setValueAtTime(v || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(g).connect(sfxBus());
    osc.start(t); osc.stop(t + d);
  } catch (e) {}
}
function noiseHit(d, v, fq) {
  try {
    const a = ac();
    const len = Math.floor(a.sampleRate * d);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (rnd() * 2 - 1) * (1 - i / len);
    const src = a.createBufferSource(); src.buffer = buf;
    const flt = a.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = fq || 2000;
    const g = a.createGain(); g.gain.value = v || 0.2;
    src.connect(flt).connect(g).connect(sfxBus());
    src.start();
  } catch (e) {}
}
// Todo clap sample: "Clap 1.wav" by Sorinious_Genious (CC0), Freesound #561089.
const todoClapSample = new Audio(MIWA_SAMPLES.todoClap);
todoClapSample.preload = 'auto';
const uraumeSamplePlayers = {};
function playUraumeSample(key, level = .7, rate = 1, offset = 0) {
  if (!(settings.sfx > 0)) return;
  const volume = Math.min(1, settings.sfx) * level;
  if (playMiwaBuffer(key, volume, rate, 0, offset)) return;
  const sound = uraumeSamplePlayers[key] || (uraumeSamplePlayers[key] = new Audio(MIWA_SAMPLES[key]));
  sound.volume = volume;
  sound.playbackRate = rate;
  sound.currentTime = offset;
  const started = sound.play();
  if (started && started.catch) started.catch(() => {});
}
const sfx = {
  yukiGuard() {
    audioTone(820,510,.12,'triangle',.08);
    audioTone(245,120,.19,'sine',.16);
  },
  yukiWhipLift() {
    for(let i=0;i<3;i++) audioTone(430+i*85,240+i*70,.055,'triangle',.065,i*.023);
  },
  yukiWhipLand() {
    fxStream(()=>noiseHit(.12,.18,2700));
    audioTone(119,43,.21,'triangle',.20);
  },
  yukiWhipHit() {
    audioTone(72,32,.20,'sine',.23);
    fxStream(()=>noiseHit(.055,.14,4000));
  },
  yukiKick() {
    audioTone(260,54,.19,'triangle',.22);
    fxStream(()=>noiseHit(.094,.16,1700));
  },
  yukiBallHit() {
    audioTone(165,62,.11,'triangle',.16);
  },
  yukiBind() {
    audioTone(640,290,.06,'triangle',.095);
    audioTone(510,180,.075,'triangle',.12,.035);
    audioTone(195,75,.15,'sine',.14,.065);
  },
  yukiDomainOpen() {
    audioTone(92,39,.65,'sine',.22);
    audioTone(261,164,.62,'triangle',.08,.04);
    audioTone(392,196,.46,'sine',.075,.11);
  },
  yukiMeteor() {
    audioTone(88,29,.47,'sine',.28);
    audioTone(235,52,.31,'triangle',.13);
    fxStream(()=>noiseHit(.22,.19,1350));
  },
  uraumeBreath() { playUraumeSample('uraume_breath', .95, 1.16); },
  gravityRise(){audioTone(42,86,1.18,'sine',.23);fxStream(()=>noiseHit(.8,.1,510));},
  gravityFall(){audioTone(105,26,.78,'sine',.29);audioTone(325,45,.5,'triangle',.08);fxStream(()=>noiseHit(.53,.22,780));},
  uraumeSpikeForm() { playUraumeSample('uraume_warn', .65, 1.75); },
  uraumeSpikeLaunch(index) {
    noiseHit(.035, .19, 4400 + index * 450);
    audioTone(1600 + index * 210, 790, .06, 'sine', .08);
  },
  uraumeFallWarn() { playUraumeSample('uraume_warn', .84, 1.1); },
  uraumeFallDrop() { noiseHit(.19, .16, 1800); },
  uraumeFall() { playUraumeSample('uraume_fall', .92); },
  uraumeField() { playUraumeSample('uraume_field', .96, 1, .085); },
  uraumeCrack(level = .96) { playUraumeSample('uraume_crack', level); },
  uraumeStep() { playUraumeSample('uraume_step'); },
  todoClap() {
    if (!(settings.sfx > 0)) return;
    const level = Math.min(1, settings.sfx);
    if (playMiwaBuffer('todoClap', level, 0, 0)) return;
    todoClapSample.volume = level;
    todoClapSample.currentTime = 0;
    const started = todoClapSample.play();
    if (started && started.catch) started.catch(() => {});
  },
  naoyaEvade() { audioTone(1250,320,.17,'sine',.08); noiseHit(.10,.06,4800); },
  naoyaPunch() { noiseHit(.075,.09,1250); audioTone(118,60,.08,'triangle',.08); },
  naoyaSlide() { noiseHit(.10,.065,3900); audioTone(560,270,.09,'sine',.06); },
  naoyaFreeze() { noiseHit(.035,.11,6200); audioTone(2470,1560,.075,'triangle',.13); },
  naoyaGlassBreak() { noiseHit(.22,.22,6100); audioTone(1740,410,.16,'triangle',.09); audioTone(145,58,.14,'sine',.12); },
  naoyaSweep() { noiseHit(.14,.09,2850); audioTone(580,140,.15,'triangle',.06); },
  naoyaEcho() { noiseHit(.09,.075,4600); audioTone(820,280,.11,'sine',.055); },
  naoyaPierce() { noiseHit(.13,.13,4600); audioTone(1060,360,.12,'triangle',.075); },
  naoyaContact(slot) {
    const echo = slot === 'echo', pierce = slot === 'f';
    noiseHit(pierce ? .14 : .065, pierce ? .16 : echo ? .11 : .08, echo ? 2700 : 1700);
    audioTone(echo ? 175 : pierce ? 134 : 220, pierce ? 48 : 85, pierce ? .17 : .08, 'triangle', pierce ? .16 : echo ? .12 : .075);
  },
  naoyaGrab() { noiseHit(.13,.12,1920); audioTone(215,68,.14,'triangle',.11); },
  naoyaBarrage(beat) {
    noiseHit(beat === 2 ? .16 : .055, [.06,.095,.16][beat], 1450);
    audioTone([155,190,124][beat], 58, beat === 2 ? .15 : .07, 'triangle', [.05,.086,.15][beat]);
  },
  naoyaFlash() { noiseHit(.13,.08,5300); audioTone(1520,290,.15,'sine',.085); },
  blue()    { audioTone(280, 640, 0.25, 'square', 0.10); noiseHit(0.12, 0.08, 4000); },
  blueHit() { audioTone(500, 160, 0.2, 'sawtooth', 0.12); noiseHit(0.15, 0.15, 2500); },
  red()     { noiseHit(0.25, 0.25, 1200); audioTone(220, 70, 0.3, 'sawtooth', 0.14); },
  charge()  { audioTone(90, 720, 0.95, 'sawtooth', 0.07); audioTone(45, 360, 0.95, 'sine', 0.10); },
  purple()  { noiseHit(0.7, 0.35, 700); audioTone(120, 35, 0.7, 'sawtooth', 0.22); audioTone(60, 30, 0.8, 'sine', 0.2); },
  purpleHit() { noiseHit(0.28, 0.28, 1100); audioTone(170, 50, 0.3, 'sawtooth', 0.16); },
  domain()  { audioTone(523, 523, 0.7, 'sine', 0.12); audioTone(261, 261, 0.9, 'sine', 0.10); audioTone(1046, 1046, 0.4, 'triangle', 0.06); },
  clash()   { noiseHit(0.6, 0.3, 500); audioTone(300, 50, 0.6, 'square', 0.15); },
  clashTap(){ audioTone(700, 980, 0.05, 'square', 0.045); },
  shatter() { noiseHit(0.45, 0.26, 7000); audioTone(1700, 190, 0.4, 'triangle', 0.09); audioTone(880, 110, 0.55, 'sine', 0.07); },
  blackFlash() { noiseHit(0.34, 0.36, 900); audioTone(150, 40, 0.44, 'sawtooth', 0.2); audioTone(52, 22, 0.52, 'sine', 0.22); audioTone(940, 200, 0.14, 'triangle', 0.08); },
  // 最高潮☆合击：8 段连打里每一拳都是黑闪，用短促版避免低频糊在一起
  broFlash() { noiseHit(0.1, 0.2, 4200); audioTone(880, 160, 0.1, 'triangle', 0.09); audioTone(130, 46, 0.16, 'sawtooth', 0.11); },
  cut() { noiseHit(0.2, 0.24, 6200); audioTone(2100, 520, 0.16, 'triangle', 0.07); audioTone(300, 80, 0.32, 'sawtooth', 0.1); },
  // 伏魔御厨子：一轮三道同时斩下 —— 比「解」更沉、带一点铁器的余韵
  // 10 秒里要响 12 次，音高每次微抖 ±6%，否则会听成节拍器
  shrineSlash() { const k = rand(0.94, 1.06); noiseHit(0.26, 0.3, 5400 * k); audioTone(1650 * k, 380, 0.2, 'triangle', 0.06); audioTone(240 * k, 58, 0.42, 'sawtooth', 0.13); audioTone(120 * k, 44, 0.5, 'sine', 0.08); },
  // 秤「一掷千金」：筹码碰撞的清脆声 / 命中时的炸裂 / 钢珠落地
  chipClink() { audioTone(rand(1500, 2200), rand(820, 1150), 0.05, 'triangle', 0.05); noiseHit(0.04, 0.05, 6000); },
  // 怀玉篇转盘：过格时一声很短的清脆「叮」，比筹码声更亮、更干净（无噪声尾巴）
  wheelTick() { audioTone(rand(2350, 2650), rand(2750, 3050), 0.045, 'sine', 0.05); audioTone(rand(4300, 4800), 2800, 0.02, 'triangle', 0.018); },
  chipBurst() { noiseHit(0.3, 0.3, 900); audioTone(190, 60, 0.34, 'sawtooth', 0.16); audioTone(74, 30, 0.46, 'sine', 0.18); audioTone(1400, 500, 0.1, 'triangle', 0.07); },
  ballTap() { audioTone(rand(1300, 2000), rand(600, 900), 0.045, 'square', 0.045); noiseHit(0.05, 0.09, 5200); },
  // 虎杖领域 · 音游判定：完美是一记清亮的上行双音，失误是一记闷掉的短音
  notePerfect() { audioTone(1320, 1320, 0.09, 'triangle', 0.075); audioTone(1980, 1980, 0.07, 'sine', 0.05); },
  noteMiss()    { audioTone(180, 96, 0.14, 'sawtooth', 0.055); noiseHit(0.1, 0.05, 700); },
  domainIn() { audioTone(38, 130, 1.5, 'sine', 0.16); audioTone(76, 300, 1.4, 'sawtooth', 0.07); noiseHit(1.1, 0.09, 520); },
  bloodShot() { noiseHit(0.16, 0.22, 1500); audioTone(430, 120, 0.2, 'sawtooth', 0.12); },
  melee()   { noiseHit(0.07, 0.18, 3500); },
  enemySlash() { noiseHit(0.14, 0.14, 2800); audioTone(700, 180, 0.12, 'square', 0.05); },
  hurt()    { audioTone(240, 80, 0.25, 'sawtooth', 0.16); noiseHit(0.12, 0.12, 900); },
  blocked() { audioTone(950, 1200, 0.1, 'triangle', 0.09); },
  miwaSwing() { noiseHit(.065, .085, 3400); audioTone(530, 280, .055, 'triangle', .045); },
  miwaPunch() { noiseHit(.055, .06, 1450); audioTone(155, 75, .065, 'triangle', .065); },
  miwaDrawBlade() { noiseHit(.12, .10, 5100); audioTone(2270, 920, .13, 'sine', .085); },
  miwaFlash(enhanced) {
    if (!(settings.sfx > 0)) return;
    const level = Math.min(1, settings.sfx);
    // 首选：已解码缓冲即时播放（原来不设 playbackRate，保持原速原调）
    if (playMiwaBuffer('flash', level, 0, 0)) return;
    // 回退：旧 HTML Audio 克隆播放
    if (!miwaFlashSample) {
      miwaFlashSample = new Audio('sfx/miwa-flash.mp3');
      miwaFlashSample.preload = 'auto';
    }
    const sound = miwaFlashSample.cloneNode();
    sound.volume = level;
    const started = sound.play();
    if (started && started.catch) started.catch(() => sfx.miwaFlashFallback(enhanced));
  },
  miwaFlashFallback(enhanced) {
    noiseHit(.17, .14, 2600);
    audioTone(enhanced ? 210 : 150, 52, .20, 'triangle', .13);
    audioTone(1740, 370, .14, 'sine', .075);
  },
  miwaGuard() { noiseHit(.045, .055, 2350); audioTone(790, 540, .065, 'triangle', .055); },
  miwaDomain() { audioTone(294, 220, .42, 'sine', .10); audioTone(588, 554, .26, 'triangle', .055); },
  miwaImpact(strong) {
    noiseHit(strong ? .095 : .055, strong ? .14 : .07, 2100);
    audioTone(strong ? 166 : 245, 70, .105, 'triangle', strong ? .16 : .075);
  },
  miwaLateCut() { noiseHit(.085, .10, 5400); audioTone(1270, 390, .11, 'triangle', .09); },
  cutLanding() { noiseHit(.16,.23,820);audioTone(116,32,.29,'sine',.31);audioTone(205,61,.085,'triangle',.13); },
  miwaParry(strong = true) { playMiwaParrySample(strong); },
  miwaParryFallback(strong) {
    const gain = (strong ? 1 : .38) * .5;  // 与主采样一致：招架音整体降 50%
    noiseHit(.055, .095 * gain, 5600);
    audioTone(1760, 1290, .095, 'triangle', .12 * gain);
    audioTone(2780, 2200, .07, 'sine', .055 * gain);
  },
  // 万里锁：甩链时铁环互相摩擦的「哗啦」，勾中时链子绷直的一声闷响
  chainThrow() { noiseHit(0.12, 0.1, 4600); audioTone(1500, 700, 0.07, 'triangle', 0.05); },
  chainTaut()  { noiseHit(0.16, 0.22, 3000); audioTone(2400, 950, 0.08, 'triangle', 0.07); audioTone(130, 62, 0.22, 'sine', 0.1); },
  // 适应：法轮咬合的一声低鸣 + 两下金属齿轮卡位（不用旋律，听着像机关在转）
  adapt()   { audioTone(70, 52, 0.55, 'sawtooth', 0.1); noiseHit(0.35, 0.08, 900);
              setTimeout(() => { audioTone(1250, 900, 0.06, 'square', 0.05); noiseHit(0.05, 0.08, 6500); }, 90);
              setTimeout(() => { audioTone(1050, 760, 0.06, 'square', 0.045); noiseHit(0.05, 0.07, 6200); }, 230); },
  maho()    { noiseHit(0.3, 0.3, 600); audioTone(100, 40, 0.3, 'sawtooth', 0.2); },
  // —— 魔虚罗专用：全低频、无旋律，只靠闷响 / 金属 / 气压迫出「神将」的沉重感 ——
  mahoSummon() {                                     // 登场压黑：从虚空里升起的低频轰鸣
    audioTone(26, 74, 2.6, 'sine', 0.22); audioTone(58, 34, 2.2, 'sawtooth', 0.06); noiseHit(2.0, 0.06, 260);
  },
  mahoChain() {                                      // 铁链逐节崩断：金属断裂 + 残响
    audioTone(140, 58, 0.55, 'sawtooth', 0.08);
    for (let i = 0; i < 5; i++) setTimeout(() => {
      audioTone(2000 + i * 140, 480 + i * 40, 0.07, 'triangle', 0.06);
      noiseHit(0.05, 0.12, 6800);
    }, i * 88);
  },
  mahoReveal() {                                     // 真身显现：一记沉钟，音高往下走
    audioTone(110, 94, 1.8, 'sine', 0.2); audioTone(220, 188, 1.2, 'triangle', 0.08); audioTone(330, 300, 0.8, 'sine', 0.04);
    noiseHit(0.7, 0.16, 520);
    setTimeout(() => { noiseHit(0.9, 0.12, 240); audioTone(60, 44, 1.2, 'sawtooth', 0.1); }, 150);
  },
  mahoArrive() {                                     // 领域压胜 / 换人落地：一记沉闷的震地
    noiseHit(0.5, 0.32, 420); audioTone(150, 36, 0.6, 'sawtooth', 0.18); audioTone(70, 26, 0.8, 'sine', 0.2);
    setTimeout(() => noiseHit(0.4, 0.15, 900), 95);
  },
  mahoAtk() {                                        // 重击锤地：闷响 + 碎石
    noiseHit(0.18, 0.3, 420); audioTone(110, 34, 0.34, 'sawtooth', 0.2); audioTone(52, 24, 0.46, 'sine', 0.18);
    setTimeout(() => noiseHit(0.22, 0.1, 2000), 55);
  },
  mahoBlade() {                                      // 退魔之刃：刃口破风，尾巴拖着风压
    noiseHit(0.3, 0.26, 6800); audioTone(1500, 300, 0.2, 'triangle', 0.06); audioTone(95, 46, 0.5, 'sawtooth', 0.12);
    setTimeout(() => noiseHit(0.35, 0.13, 1200), 70);
  },
  mahoAirCharge() {                                  // 气压冲击 · 蓄力：压力往上憋
    audioTone(46, 210, 0.7, 'sine', 0.14); audioTone(23, 80, 0.7, 'sawtooth', 0.06); noiseHit(0.65, 0.05, 800);
  },
  mahoAirBlast() {                                   // 气压冲击 · 出膛：先一记爆点，再是压过来的低音
    noiseHit(0.1, 0.3, 6500);
    setTimeout(() => {
      noiseHit(0.55, 0.34, 560); audioTone(190, 40, 0.6, 'sawtooth', 0.2); audioTone(66, 26, 0.8, 'sine', 0.22);
    }, 45);
  },
  mahoUnlock() {                                     // 完全适应·解禁：不带欢呼的低钟
    audioTone(132, 118, 1.1, 'sine', 0.14); audioTone(264, 236, 0.7, 'triangle', 0.06); noiseHit(0.5, 0.1, 700);
  },
  mahoFinal() {                                      // 终焉：长鸣的丧钟 + 一记高空余音
    audioTone(78, 62, 2.2, 'sine', 0.22); audioTone(156, 128, 1.3, 'triangle', 0.09); noiseHit(0.9, 0.16, 380);
    setTimeout(() => audioTone(2400, 700, 0.3, 'triangle', 0.05), 120);
  },
  mahoStep() {                                       // 落地：极短的一记闷踏
    noiseHit(0.1, 0.16, 340); audioTone(84, 46, 0.16, 'sine', 0.1);
  },
  charaBoom() { noiseHit(0.26, 0.32, 720); audioTone(150, 42, 0.4, 'sawtooth', 0.18); audioTone(62, 26, 0.5, 'sine', 0.2); },
  heal()    { audioTone(392, 587, 0.4, 'sine', 0.08); },
  jump()    { audioTone(320, 520, 0.1, 'sine', 0.05); },
  jump2()   { audioTone(430, 720, 0.12, 'sine', 0.06); },
  blink()   { audioTone(950, 280, 0.16, 'sine', 0.09); noiseHit(0.08, 0.06, 5200); },
  transform() { audioTone(70, 28, 1.5, 'sawtooth', 0.18); noiseHit(1.1, 0.15, 420); },
  stormRoll(kind) {
    if(kind===2){noiseHit(1.9,.16,490);audioTone(45,125,1.9,'sine',.08);return;}
    noiseHit(.085,.13,4700);noiseHit(kind ? .95 : .38,kind ? .25 : .15,580);
    audioTone(155,33,kind ? .64 : .27,'sine',kind ? .16 : .09);
  },
  spaceCharge(chant) { audioTone(48, 190, chant ? 4.3 : 3.2, 'sawtooth', chant ? .035 : .14); audioTone(24, 95, chant ? 4.3 : 3.2, 'sine', chant ? .06 : .16); },
  spaceFire() { noiseHit(0.55, 0.4, 3600); audioTone(1200, 60, 0.5, 'sawtooth', 0.2); audioTone(60, 25, 0.6, 'sine', 0.22); },
  win()     { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => audioTone(f, f, 0.35, 'triangle', 0.12), i * 160)); },
  lose()    { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => audioTone(f, f * 0.9, 0.4, 'sawtooth', 0.1), i * 220)); },
};
// 回放快进时要静音：一秒空跑几百帧，不拦的话音效会挤成一团炸响。
// 只拦「发声」不拦「节奏」—— 快进中漏掉的 rnd() 消费无所谓，下一帧帧首会重新播种。
let sfxMuted = false;
(function wrapSfxMute() {
  for (const k in sfx) {
    const f = sfx[k];
    if (typeof f === 'function') sfx[k] = function () {
      if (sfxMuted || !(settings.sfx > 0)) return;
      if (NETG.on && NETG.rb && NETG.rb.active) {
        NETG.rb.active.sounds.push([k, Array.from(arguments)]);
        return;
      }
      // 音效合成只走表现流：响了几声不该改变战局的随机数（见 fxStream 注释）
      return fxStream(() => f.apply(this, arguments));
    };
  }
})();
window.HuaiyuSfx = sfx;      // 怀玉篇剧情复用同一套合成音效（轮盘 / 对白 / 战斗）
