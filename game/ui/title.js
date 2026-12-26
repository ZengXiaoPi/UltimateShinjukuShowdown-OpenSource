// ---------- 开始界面 ----------
// 进入开始界面就放「雨爱」（歌单第 1 首）。浏览器会拦自动播放，
// 所以这里先试一次，被拦下就等玩家的第一次点击/按键补上。
function titleBgm() {
  bgmRememberBattle();
  // 回到开始界面：先交还怀玉篇的强制曲（在篇章选择里试听过 如果可以 后回来不会残留）
  hyBgmKey = '';
  bgmClearForce();
  if (musicModeNow() === 'single') {
    // 单曲循环：主界面放的也必须是玩家锁定的那首
    bgmSongIdx = clamp(settings.bgmPick | 0, 0, BGM_SONGS.length - 1);
  } else {
    bgmSongIdx = 0;                     // 其它模式：开始界面固定「雨爱」
  }
  bgmMount();                           // 先试一次（部分浏览器允许无声自动播放）
  bgmSyncUI();
}
// 被自动播放策略拦下时：任何一次点击 / 按键 / 触摸都再试一次，直到真的响起来
function titleKickBgm() {
  if(window.Dec24&&Dec24.playing())return;
  if (state !== 'start') return;
  if (bgmAudio && bgmAudio.paused) bgmPlay(bgmAudio);
}
// 注意：pointerdown 那一刻浏览器可能还没把这次操作算成「用户激活」，
// 所以 up / click 也一起挂上，哪个先成功就从哪个开始响。
window.addEventListener('pointerdown', titleKickBgm, true);
window.addEventListener('pointerup', titleKickBgm, true);
window.addEventListener('mousedown', titleKickBgm, true);
window.addEventListener('click', titleKickBgm, true);
window.addEventListener('touchstart', titleKickBgm, { capture: true, passive: true });
window.addEventListener('touchend', titleKickBgm, { capture: true, passive: true });
window.addEventListener('keydown', titleKickBgm, true);
function showTitle() {
  restoreLocalDuelPick();
  Abyss.stopChant();
  trainIntent = false;              // 回主菜单：取消训练意图
  hyDuelOn = false;                 // 怀玉篇相机 / 宽场地状态不带到主菜单
  HY_DUEL.on = false; HY_DUEL.train = false; HY_DUEL.over = false;
  HY_DUEL.map = null; HY_DUEL.mapId = null;
  hyDuelSprK = 1;
  const t = document.getElementById('titleScreen');
  if (t) t.style.display = 'flex';
  fitTitleScale();
  chapterBack();                    // 篇章选择盖在主菜单之上，回主菜单时一并收起
  document.getElementById('start').style.display = 'none';
  document.getElementById('end').style.display = 'none';
  setPaused(false);
  state = 'start';
  titleBgm();
  if (window.ToyProfileSync) window.ToyProfileSync.sync(true);
}
// 选人界面 → 返回开始界面（复位战斗状态，音乐回到雨爱）
function backToTitle() {
  backToMenu();
}
// 标题层铺满画布，按实际宽高计算控件尺寸。
function fitTitleScale() {
  const el = document.getElementById('titleScreen');
  if (!el || !el.clientWidth || !el.clientHeight) return;
  const s = Math.min(1.25, el.clientWidth / 960, el.clientHeight / 540);
  el.style.setProperty('--title-unit', s + 'px');
}

// 选人界面等比缩放：--S = 容器宽度 / 960，字号 / 内边距 / 按钮全部跟着缩
function fitSelectScale() {
  const st = document.getElementById('start');
  if (!st || !st.clientWidth) return;
  const wrap = st.querySelector('.sel-wrap');
  if (!wrap) return;
  // 内部按 960×540 设计，整体用 zoom 等比缩放：字号/内边距/按钮一起缩
  // 2K/4K 屏按 16:9 铺满窗口（原来 1.20 封顶，高分屏上会缩在中间一小块）
  const s = Math.max(0.40, Math.min(st.clientWidth / 960, st.clientHeight / 540, 4.00));
  const tf = s.toFixed(4);
  if (wrap.style.zoom !== tf) {          // 尺寸真的变了才清残影，避免每帧重画
    wrap.style.zoom = tf;
    if (typeof resetSelGhost === 'function') resetSelGhost();
  }
}
// 训练场选人：木桩不会还手，难度选项没有意义 —— 只在训练语境里隐藏
function syncTrainSelectUI() {
  if (!trainIntent) applySelectedDiff();
  const el = document.getElementById('selDiff');
  if (el) el.style.display = trainIntent ? 'none' : '';   // 清掉行内值，交给 CSS 的 block 布局
}
// ================= 篇章选择（卷轴式） =================
// 数据驱动：以后加篇章只要往 CHAPTERS 追一条；status = live / wip / locked
// （live 可进入，wip 点了提示制作中，locked 渲染成虚线占位卡）。
// 默认落在第 0 条 —— 人外魔境新宿决战。篇章立绘统一放在 bg/ 目录。
const CHAPTERS = [
  { id: 'shinjuku', cn: '人外魔境新宿决战', en: 'SHINJUKU SHOWDOWN', status: 'live', bg: 'bg/XINSU.jpg',
    desc: '涩谷之后，咒术师与诅咒之王<br>在新宿街头的最终决战。' },
  { id: 'kaigyoku', cn: '怀玉·玉折', en: 'HIDDEN INVENTORY', status: 'live', bg: 'bg/HUAIYU.jpg',
    story: 'huaiyu',
    desc: '五条悟与夏油杰的少年时代。<br>命运轮盘开启，五条悟路线现已可走。' },
  { id: 'shibuya', cn: '涩谷事变', en: 'SHIBUYA INCIDENT', status: 'wip', bg: 'bg/SEGU.jpg',
    desc: '万圣夜的涩谷，咒灵与咒术师的战场。<br>全新地图与剧情正在制作，敬请期待。' },
  { id: 'culling', cn: '死灭洄游', en: 'CULLING GAME', status: 'wip', bg: 'bg/SIMIE.jpg',
    desc: '十处结界同时展开，术师之间的死斗。<br>全新地图与规则正在制作，敬请期待。' },
];
let chapIdx = 0;
// 篇章高亮时的默认曲：怀玉篇 → 如果可以；新宿决战 → 雨爱（制作中 / 未解禁不动音乐）
function chapterBgm(i) {
  const c = CHAPTERS[i];
  if (!c || c.status !== 'live') return;
  if (c.story === 'huaiyu') { window.huaiyuBgm('rugo'); return; }
  if (c.id === 'shinjuku') titleBgm();
}

function titleChapter() {
  chapIdx = 0;                        // 每次打开都默认选中人外魔境新宿决战
  chapterRender();
  chapterBgm(chapIdx);                // 默认曲跟着当前高亮的篇章走
  CHAPTERS.forEach(c => { if (c.bg) { const im = new Image(); im.src = c.bg; } });   // 预载篇章立绘
  const el = document.getElementById('chapterSel');
  if (el) el.style.display = 'flex';
  requestAnimationFrame(chapterLayout);
}
function chapterBack() {
  const el = document.getElementById('chapterSel');
  if (el) el.style.display = 'none';
}
function chapterTagHTML(c) {
  if (c.status === 'live') return '<span class="cc-tag live"><i class="cc-dot"></i>现 已 开 放</span>';
  if (c.status === 'wip') return '<span class="cc-tag soon">制 作 中</span>';
  return '<span class="cc-tag lock">未 解 禁</span>';
}
function chapterRender() {
  const track = document.getElementById('chapTrack');
  if (!track) return;
  // 结构固定：每张卡都带全套节点，由 class 决定显隐。
  // 这样切换篇章只改 class，大卡/侧卡能靠 CSS 平滑地长开、收拢，而不是整块重建 DOM。
  track.innerHTML = CHAPTERS.map((c, i) => {
    return '<div class="chap-card ' + c.status + '" onclick="chapterCardClick(' + i + ')">' +
      '<div class="cc-art" style="background-image:url(\'' + (c.bg || '') + '\')"></div>' +
      chapterTagHTML(c) +
      '<div class="cc-kicker">' + c.en + '</div>' +
      '<div class="cc-name">' + c.cn + '</div>' +
      '<div class="cc-desc">' + c.desc + '</div>' +
      '<i class="cc-lock"></i>' +
      '<div class="cc-soon">敬 请 期 待</div>' +
      '</div>';
  }).join('');
  chapterApplyRoles();
}
// 只切角色 class 与圆点，不重建 DOM —— 宽度过渡才能生效
function chapterApplyRoles() {
  const track = document.getElementById('chapTrack');
  if (!track) return;
  [].forEach.call(track.children, (el, i) => {
    const main = i === chapIdx;
    const locked = CHAPTERS[i].status === 'locked';
    el.classList.toggle('main', main);
    el.classList.toggle('side', !main && !locked);
    el.classList.toggle('ghost', !main && locked);
  });
  const dots = document.getElementById('chapDots');
  if (dots) {
    dots.innerHTML = CHAPTERS.map((c, i) =>
      '<button class="chap-dot' + (i === chapIdx ? ' on' : '') + '" onclick="chapterGo(' + i + ')" title="' + c.cn + '"></button>'
    ).join('');
  }
}
// 读 CSS 里声明的三档卡片宽度与间距（.chap-track 上的变量），
// 这样「卷轴该滑多远」和实际布局永远一致，也不用去量正在过渡中的 offsetWidth。
function chapterMetrics() {
  const track = document.getElementById('chapTrack');
  const cs = track ? getComputedStyle(track) : null;
  const num = (v, d) => { const n = parseFloat(v); return isNaN(n) ? d : n; };
  return {
    gap: cs ? num(cs.columnGap, 52) : 52,
    main: cs ? num(cs.getPropertyValue('--w-main'), 380) : 380,
    side: cs ? num(cs.getPropertyValue('--w-side'), 196) : 196,
    ghost: cs ? num(cs.getPropertyValue('--w-ghost'), 150) : 150
  };
}
// 把当前篇章摆到正中：轨道整体平移，配合卡片自身的宽度过渡，
// 形成「旧大卡滑走缩小、新大卡滑入放大」的衔接
function chapterCenter(instant) {
  const track = document.getElementById('chapTrack');
  if (!track || !CHAPTERS.length) return;
  const m = chapterMetrics();
  const wOf = (i) => i === chapIdx ? m.main : (CHAPTERS[i].status === 'locked' ? m.ghost : m.side);
  let total = 0, before = 0;
  for (let i = 0; i < CHAPTERS.length; i++) {
    const w = wOf(i);
    total += w + (i ? m.gap : 0);
    if (i < chapIdx) before += w + m.gap;
  }
  const center = before + wOf(chapIdx) / 2;
  const tf = 'translate(calc(-50% + ' + (total / 2 - center).toFixed(1) + 'px), -50%)';
  if (instant) {
    const prev = track.style.transition;
    track.style.transition = 'none';
    track.style.transform = tf;
    void track.offsetWidth;                 // 立即结算，避免被过渡拉回旧位置
    track.style.transition = prev || '';
  } else {
    track.style.transform = tf;
  }
}
// 切换 / 首次打开时：算 zoom、居中、刷新箭头状态
function chapterLayout() {
  const track = document.getElementById('chapTrack');
  if (!track || !track.children.length) return;
  // 整块按 1280×720 设计，zoom 等比铺满窗口（大屏 / 4K 也不会缩在中间一小块）
  const wrapEl = document.querySelector('.chap-wrap');
  if (wrapEl && wrapEl.parentElement) {
    const box = wrapEl.parentElement;
    const s = Math.max(0.5, Math.min(3, box.clientWidth / 1280, box.clientHeight / 720));
    wrapEl.style.zoom = s.toFixed(4);
  }
  chapterCenter(true);
  const prev = document.getElementById('chapPrev');
  const next = document.getElementById('chapNext');
  if (prev) prev.classList.toggle('off', chapIdx <= 0);
  if (next) next.classList.toggle('off', chapIdx >= CHAPTERS.length - 1);
}
function chapterGo(i) {
  if (i < 0 || i >= CHAPTERS.length || i === chapIdx) return;
  chapIdx = i;
  chapterBgm(i);            // 选到哪一篇就换哪一篇的默认曲
  chapterApplyRoles();      // 卡片角色切换（宽度/高度过渡）
  chapterCenter();          // 轨道同时平移 —— 滑走 / 滑入
  const prev = document.getElementById('chapPrev');
  const next = document.getElementById('chapNext');
  if (prev) prev.classList.toggle('off', chapIdx <= 0);
  if (next) next.classList.toggle('off', chapIdx >= CHAPTERS.length - 1);
}
function chapterStep(d) { chapterGo(chapIdx + d); }
function chapterCardClick(i) {
  if (i !== chapIdx) { chapterGo(i); return; }
  const c = CHAPTERS[i];
  if (c.status === 'live') {
    chapterBack();
    trainIntent = false;
    // 怀玉篇：交给独立运行时（命运轮盘 → 对白 → 战斗 → 判定 → 结局）
    if (c.story === 'huaiyu' && window.HuaiyuStory) { window.HuaiyuStory.start(); return; }
    // 涩谷事变：肉鸽地牢独立运行时（营地选人 → 独立切房 → 束缚/流派构筑 → BOSS战）
    if (c.story === 'shibuya' && window.ShibuyaRogue) { window.ShibuyaRogue.start(); return; }
    titleStart();
    return;
  }
  if (c.status === 'wip') titleToast(c.cn + ' · 制作中，敬请期待');
  else titleToast(c.cn + ' · 尚未解禁');
}
// 键盘：← → 切换，Esc 返回
window.addEventListener('keydown', (e) => {
  if (state !== 'start' || e.ctrlKey || e.metaKey || e.altKey) return;
  const el = document.getElementById('chapterSel');
  if (!el || el.style.display !== 'flex') return;
  if (e.key === 'ArrowLeft') { chapterStep(-1); e.preventDefault(); }
  else if (e.key === 'ArrowRight') { chapterStep(1); e.preventDefault(); }
  else if (e.key === 'Escape') { chapterBack(); if (state === 'start') titleBgm(); e.preventDefault(); }
}, true);
// 窗口尺寸变化时重新居中
window.addEventListener('resize', () => {
  const el = document.getElementById('chapterSel');
  if (el && el.style.display === 'flex') chapterLayout();
});
function titleStart() {
  restoreLocalDuelPick();
  mode='story';
  chapterBack();                    // 从篇章选择进来时，收起选择面板
  // 排行榜：这是玩家进入游戏后的第一次点击手势，在这里请求 B站账号数据
  // （平台的用户数据确认弹窗必须在用户手势里触发；拒绝也不影响正常游戏）
  if (window.ToyRank) window.ToyRank.onEnterGame();
  // 隐藏角色解锁：后台静默复核关注 / 三连状态（不弹窗），已达成条件的直接解锁
  if (window.ToyUnlock) window.ToyUnlock.onEnterGame();
  document.getElementById('titleScreen').style.display = 'none';
  const st = document.getElementById('start');
  st.style.display = 'flex';
  renderSelArt(charKey);
  closeCharDrawer();
  // 人物从左滑入 + 淡入（重播动画）
  st.classList.remove('enter');
  void st.offsetWidth;
  fitSelectScale();
  paintSelBg();
  selT = 0;
  selAnim.t = 0;                 // 人物从左滑入
  selAnim.ghost = 0;
  const gh0 = document.getElementById('selGhost');
  if (gh0) { gh0.style.opacity = '0'; gh0.style.display = 'none'; }
  // 「训练场」入口复用选人界面：把「开战」改成「开始训练」
  const sb = document.getElementById('startBtn');
  if (sb) { const t = sb.querySelector('.sel-go-txt'); if (t) t.textContent = trainIntent ? '开 始 训 练' : '开 始 决 战'; }
  syncTrainSelectUI();          // 训练场：隐藏无意义的难度选择
  // 死灭洄游会把当前上场角色写入 charKey，进入剧情 / 训练选人时重新校验账号权限。
  selectChar(charLockedKey(charKey) ? 'gojo' : charKey);
  applyCharLabels();
}
// 主菜单「训练场」：先选角色，再开始训练
function titleTrain() {
  trainIntent = true;
  titleStart();
  titleToast('选择角色，然后点「开始训练」');
}
function titleToast(msg) {
  let el = document.getElementById('titleToast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'titleToast';
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(titleToast._t);
  titleToast._t = setTimeout(() => el.classList.remove('show'), 2200);
}
// 主界面交流群：点击复制群号（剪贴板不可用时退回到 execCommand）
function copyGroupNum(num) {
  num = num || '1131650353';
  const done = () => titleToast('群号已复制：' + num);
  const fallback = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = num;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      done();
    } catch (e) {
      titleToast('复制失败，请手动记下群号：' + num);
    }
  };
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(num).then(done, fallback);
  } else {
    fallback();
  }
}

/* 联机诊断：把面板上看不到的那几个数（链路、抖动、锁步等待、分岔）连同日志一起复制出来，
   玩家反馈「卡 / 打错人」时让他点一下发过来，比问十句都准。 */
function netDiagText() {
  const p = NETG.perf;
  if (!p) return '暂无联机诊断：请先打一局联机对战。';
  const live = NETG.on && p.waitingSince !== null ? Math.max(0, performance.now() - p.waitingSince) : 0;
  const cost = s => s[0] ? (s[1]/s[0]).toFixed(2) + ' / ' + s[2].toFixed(2) + ' ms，' + s[0] + ' 次' : '无样本';
  const elapsed = p.firstAt === null || p.lastAt === null ? 0 : (p.lastAt-p.firstAt)/1000;
  const title = typeof document !== 'undefined' && document.getElementById('titleVersion');
  const paths = ['局域网直连','UDP','备用 WebSocket','主 WebSocket','创游平台'].filter((_,i) => p.paths & (1 << i));
  const resume = NETG.lastResume;
  return ['联机卡顿诊断 · ' + new Date().toLocaleString(),
    '版本 ' + (title ? title.textContent.trim() : '未知') + ' / 房号 ' + (p.room || '—') + ' / 对局 ' + (p.match || '—') + ' / 座位 ' + (p.side || '—'),
    '本机发送过的输入线路：' + (paths.join(' + ') || '尚未记录'),
    '断线：本机主连接 ' + p.disconnects + ' 次 / 对手 ' + p.peerLosses + ' 次 / 最后本机关闭码 ' + (p.lastClose || '—')
      + ' / 本页恢复 ' + (NETG.resumes || 0) + ' 次' + (resume ? '（最近：' + (resume.kind === 'replay' ? '追帧' : '原地恢复') + '）' : ''),
    '采样跨度 ' + elapsed.toFixed(1) + ' 秒（含等待和停顿）/ 实战推进 ' + p.steps + ' 帧' + (elapsed ? '，' + (p.steps/elapsed).toFixed(1) + ' 帧/秒' : ''),
    '等输入：' + p.waits + ' 次 / 共 ' + Math.round(p.waitTotal + live) + ' ms / 最长 ' + Math.round(Math.max(p.waitMax, live)) + ' ms',
    '有限追帧：' + p.recovered + ' 帧（不含重连）' + (p.rollback ? '\n回滚联机：预测 ' + p.rollback.predicted + ' 帧 / 修正 ' + p.rollback.corrections + ' 次 / 最深 ' + p.rollback.depth + ' 帧 / 重算峰值 ' + p.rollback.peak.toFixed(2) + ' ms / 等待确认 ' + p.rollback.stops + ' 次' : ''),
    '平均 / 峰值：逻辑 ' + cost(p.logic) + '；Canvas 绘制 ' + cost(p.render) + '；同步摘要 ' + cost(p.hash),
    '绘制超 16.7 ms：' + p.overBudget + '/' + p.render[0] + ' 次 / 最大循环间隔 ' + Math.round(p.loopGapMax) + ' ms',
    (p.clock ? '服务器定帧 · 超时补空 A '+p.clock.A+' / B '+p.clock.B+' 帧 · 本机快进 '+p.clock.skip+' 帧 · 提前发送 '+p.clock.lead : '输入延迟 ' + (NETG.delay || 0)) + ' 帧 / 不同步 ' + (NETG.desync || 0) + ' 次' +
      (p.clock ? '\n本机 ≤3 帧提前量占比 '+Math.round(100*p.clock.low/Math.max(1,p.clock.total))+'% · 峰值 '+p.clock.peak+' 帧 · 最长连续补空 '+p.clock.longest+' 帧 · 最长发包/收包间隔 '+Math.round(p.clock.sendGap)+'/'+Math.round(p.clock.gap)+' ms' : '')+
      (p.clock&&p.clock.timing&&p.clock.timing.n?'\n按下至本机首次派发（含预测）平均/峰值 '+Math.round(p.clock.timing.total/p.clock.timing.n)+'/'+Math.round(p.clock.timing.max)+' ms · '+p.clock.timing.n+' 次':''),
    (p.clock&&p.clock.misses?'同帧补空 '+p.clock.both+' 帧 · 最近补空 '+(p.clock.misses.map(m=>['','A','B','AB'][m.mask]+'@'+m.start+(m.end===m.start?'':'-'+m.end)).join(' ')||'无')+
      '\n最长发/收间隔帧号 '+(p.clock.sendAt||'—')+'/'+(p.clock.gapAt||'—')+' · 最近等待 '+(p.clock.waitLog.join(' ')||'无')+'\n':'')+
    '画质 ' + qualityNow() + ' / Canvas ' + cv.width + '×' + cv.height].join('\n');
}
function netCopyDiag(btn) {
  const txt = netDiagText();
  const ok = () => {
    if (btn) { const old = btn.textContent; btn.textContent = '已复制'; setTimeout(() => { btn.textContent = old; }, 1200); }
    else titleToast('联机诊断已复制');
  };
  const fallback = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = txt; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); document.body.removeChild(ta);
      ok();
    } catch (e) { titleToast('复制失败，请长按日志手动复制'); }
  };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(ok, fallback);
  else fallback();
}
function restart(quiet) {
  if(monthReturn)return;
  if(mode==='story' && charLockedKey(charKey)){backToMenu();titleToast('角色尚未解锁，请重新选人');return;}
  if (train()) recDiscard();               // 训练场：重开也不录像、不进战绩
  else recStart();                         // 「再战一次」也是新的一局：重开录制
  replayFrozen = false;                    // 解除回放定格（从战绩卡「再战」时会带着它进来）
  endFrozen = false;
  clearEndTimer();
  document.getElementById('end').style.display = 'none';
  resetGame();
  if (train()) trainReset();               // 训练场：累计伤害 / 承受统计跟着这一局一起归零
  state = 'play';
  fitCanvas();
  render();                    // 同上：进全屏前先把战斗画面画出来
  tryFullscreen();
  fitTouchScale();
  bgmStartBattle(false);
  if (REC.on) Object.assign(REC.cfg, { bgm: bgmSongIdx, bgmCaptured: true });
  if (!quiet) announce('再战新宿', '「会赢的。」', curChar().color, 150);
  resetBattleClockAfterPaint();
}
