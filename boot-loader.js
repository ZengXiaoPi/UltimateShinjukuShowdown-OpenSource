// Boot only warms the first screens. Music and chapter assets still load on demand.
(function () {
  'use strict';
  const screen = document.getElementById('bootScreen');
  if (!screen || !window.XXJZBooting) return;
  const status = document.getElementById('bootStatus');
  const bar = document.getElementById('bootProgress');
  const count = document.getElementById('bootCount');
  const retry = document.getElementById('bootRetry');
  const wrap = document.getElementById('wrap');
  const images = ['bg/title.jpg', 'bg/XINSU.jpg', 'kard/gojo.jpg', 'kard/itadori.jpg', 'kard/sukuna.jpg'];
  const total = images.length + 1; // DOM ready and the first-screen textures.
  let completed = 0, failed = false, finishing = false, next = 0;
  const introMs = 500;
  const startedAt = Number.isFinite(window.XXJZBootStartedAt) ? window.XXJZBootStartedAt : performance.now();
  // Draw three distinct lines per visit without touching gameplay randomness again on each tick.
  const lines = [
    '正在给狱门疆找开机键…','把乱跑的表情包抓回来…','正在往进度条里注入咒力…',
    '五条老师还在买喜久福…','正在给无下限设置上限…','正在确认宿傩的手指数…',
    '东堂想先问问你的理想型…','七海正在确认下班时间…','正在劝乙骨把里香带上…',
    '正在帮熊猫拍证件照…','正在给机械丸连蓝牙…','正在给狗卷的饭团加馅…',
    '正在给伏黑取消召唤…','正在把魔虚罗的轮子装回去…','正在给漏瑚调低火力…',
    '正在给新宿买保险…','正在给辅助监督报销打车费…','正在把帐放下来…',
    '正在帮秤换一首舞曲…','正在教直哉按帧走路…','正在给凰轮系安全带…',
    '正在让胀相认一下弟弟…','正在给三轮霞补发工资…','正在给黑闪对节拍…',
    '正在寻找消失的咒力…','正在给宿傩腾出四个袖口…','正在把领域缩进屏幕里…',
    '正在核对五条老师的眼睛数量…','正在给咒灵排出场顺序…','正在给进度条施加反转术式…'
  ];
  const flavor = [];
  while (flavor.length < 3) flavor.push(lines.splice(Math.floor(Math.random() * lines.length), 1)[0]);
  let cue = '', waitHint, introDone = false, tick;
  const oldAria = wrap && wrap.getAttribute('aria-hidden');
  const wasInert = wrap && wrap.inert;
  function paint(value, text) {
    bar.value = value;
    count.textContent = value + '%';
    if (text !== cue) { cue = text; status.textContent = text; }
  }
  function finish() {
    if (finishing || failed || completed !== total || !introDone) return;
    finishing = true;
    clearTimeout(waitHint);
    clearTimeout(tick);
    paint(100, '加载完成');
    retry.hidden = true;
    screen.classList.add('boot-complete');
    enterGame();
  }
  function enterGame() {
    window.XXJZBooting = false;
    screen.hidden = true;
    document.documentElement.classList.remove('xxjz-booting');
    if (wrap) {
      if (oldAria === null) wrap.removeAttribute('aria-hidden');
      else wrap.setAttribute('aria-hidden', oldAria);
      if ('inert' in wrap) wrap.inert = wasInert;
    }
    window.dispatchEvent(new Event('xxjz-boot-done'));
  }
  function step(ok, message) {
    if (finishing || failed) return;
    if (!ok) {
      failed = true;
      clearTimeout(waitHint);
      clearTimeout(tick);
      paint(bar.value, message);
      retry.hidden = false;
      return;
    }
    completed++;
    finish();
  }
  function warmNext() {
    if (finishing || failed || next >= images.length) return;
    const img = new Image();
    function done(ok) { img.onload = img.onerror = null; step(ok, '贴图加载失败，请重试。'); warmNext(); }
    img.onerror = () => done(false);
    img.onload = () => {
      if (typeof img.decode === 'function') img.decode().then(() => done(true), () => done(false));
      else done(true);
    };
    img.src = images[next++];
  }
  function start() {
    if (finishing) return;
    step(true);
    warmNext(); warmNext();
  }
  waitHint = setTimeout(() => {
    if (finishing || failed) return;
    paint(bar.value, '加载时间较长，仍在等待…');
    retry.hidden = false;
  }, 6500);
  function animate() {
    if (finishing || failed) return;
    const elapsed = Math.max(0, performance.now() - startedAt);
    introDone = elapsed >= introMs;
    if (introDone) {
      finish();
      if (!finishing) paint(Math.min(99, Math.max(bar.value, 84 + Math.floor(completed * 15 / total))), '正在加载首屏贴图…');
      return;
    }
    paint(Math.floor(elapsed * (84 + 15 * completed / total) / introMs), flavor[Math.min(2, Math.floor(elapsed / 1000))]);
    tick = setTimeout(animate, Math.min(50, introMs - elapsed));
  }
  animate();
  window.XXJZBootManaged = true;
  if (wrap) {
    wrap.setAttribute('aria-hidden', 'true');
    if ('inert' in wrap) wrap.inert = true;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
  else start();
})();
