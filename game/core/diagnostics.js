// ---------- 运行期诊断 ----------
// 手机上开不了控制台，出问题时把信息直接画在屏幕上，玩家截个图就能定位。
let lastErrKey = '';
let errRetryBtn = null;               // 错误框里的「重新启动渲染」按钮，复用一个
function diagnosticText(text) {
  return String(text).replace(/\b(?:https?|file):\/\/[^\s<>"')]+/gi, url => {
    const cut = url.search(/[?#]/);
    if (cut < 0) return url;
    const line = url.slice(cut).match(/:\d+:\d+$/);
    return url.slice(0, cut) + (line ? line[0] : '');
  });
}
function showRuntimeError(msg, where) {
  if (!msg) return;
  msg = diagnosticText(msg);
  const key = where + '::' + msg.slice(0, 120);
  if (key === lastErrKey) return;          // 同一个错误只弹一次，别每帧刷屏
  lastErrKey = key;
  let box = document.getElementById('errBox');
  if (!box) {
    box = document.createElement('div');
    box.id = 'errBox';
    box.style.cssText =
      'position:fixed;left:2%;right:2%;top:13%;bottom:3%;z-index:99999;flex-direction:column;' +
      'overflow:hidden;padding:8px 12px;border-radius:8px;background:rgba(34,0,0,.98);' +
      'border:1px solid rgba(255,120,120,.55);color:#ffd9d9;' +
      'font:12px/1.35 Consolas,Menlo,monospace;white-space:pre-wrap;word-break:break-all;' +
      'text-align:left;letter-spacing:0;-webkit-user-select:text;user-select:text;';
    box.addEventListener('click', () => {
      box.style.display = 'none';
      document.documentElement.classList.remove('err-open');
    });
    document.body.appendChild(box);
  }
  box.style.display = 'flex';
  const version = document.getElementById('titleVersion');
  const head = '【运行异常 · ' + where + '】\n' + msg;
  // 多处报错要能一起看到：后到的放最上面，最多留 3 条。
  // 原来只写 textContent，watchdog 会把前面真正的报错整段盖掉。
  const items = box.dataset.items ? box.dataset.items.split('\u0001') : [];
  items.unshift(head);
  box.dataset.items = items.slice(0, 3).join('\u0001');
  box.textContent = '';
  const summary = document.createElement('div');
  summary.style.cssText = 'flex:none;max-height:32%;overflow:auto;touch-action:pan-y;color:#fff2ce;font-weight:bold;padding:3px 0 6px;border-bottom:1px solid #773738';
  summary.textContent = '【运行异常 · ' + where + '】 ' + (version ? version.textContent.trim() : '') + '\n' + (msg.trim().split('\n')[0] || '运行异常');
  box.appendChild(summary);
  const details = document.createElement('div');
  details.style.cssText='flex:1;min-height:0;overflow:auto;touch-action:pan-y;padding:5px 0;-webkit-overflow-scrolling:touch';
  const base = diagnosticText(location.href).replace(/[^/]*$/, '');
  const stack = msg.trim().split('\n').slice(1).join('\n').split(base).join('');
  details.textContent = (stack ? stack + '\n' : '') +
    '可见=' + (document.visibilityState || '?') + '  帧=' + frameCount +
    '  驱动=' + (rafStop ? 'timer' : 'rAF') +
    '\nUA: ' + (navigator.userAgent || '').replace(/sessionID\/\S+/ig,'') +
    '\n地址: ' + diagnosticText(location.href) +
    items.slice(1,3).map(item=>'\n────────\n'+item.split(base).join('')).join('');
  box.appendChild(details);
  const footer=document.createElement('div');
  footer.style.cssText='flex:none;display:flex;align-items:center;justify-content:space-between;padding-top:5px;border-top:1px solid #773738;color:#fff2ce';
  footer.textContent='请截图发给作者 · 点一下收起';
  box.appendChild(footer);
  document.documentElement.classList.add('err-open');
  // 手动重试：有的宿主只是把 rAF 临时掐掉了，点一下就能拽回来
  if (!errRetryBtn) {
    errRetryBtn = document.createElement('button');
    errRetryBtn.textContent = '重新启动渲染';
    errRetryBtn.style.cssText = 'display:block;margin:0 0 0 6px;padding:6px 10px;border-radius:16px;' +
      'cursor:pointer;font:12px/1.2 sans-serif;letter-spacing:0;color:#ffd9d9;' +
      'background:rgba(150,40,40,.55);border:1px solid rgba(255,140,140,.62);';
    errRetryBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      lastLoopAt = 0; rafStop = false; timerOn = false; acc = 0;
      last = performance.now();
      try { requestAnimationFrame(loop); } catch (e) {}
      startTimerDrive();
      errRetryBtn.textContent = '已重新启动 · 仍黑屏请截图';
    });
  }
  // 「重新启动渲染」只对 rAF 挂掉有意义；资源缺失点它也不会变好，别给一个假按钮
  if (where !== 'resource') footer.appendChild(errRetryBtn);
  if(details.scrollHeight>details.clientHeight)footer.firstChild.nodeValue='请截图发给作者 · 下滑查看更多 · 点击收起';
  // 新错误出现时从首行显示，不停留在上次滚动到的 UA 和地址。
  box.scrollTop = 0;
}

window.addEventListener('error', (e) => {
  const t = e.target;
  if (t && t !== window && t.nodeName) {
    // 图片/音视频 404 不影响玩法（例如平台默认头像 noface.jpg 失效），
    // 绝不能弹「运行异常」去吓玩家，只在控制台留个痕迹。
    if (/^(IMG|VIDEO|AUDIO|SOURCE|TRACK)$/.test(t.nodeName)) {
      try { console.warn('[资源] 加载失败：', t.src || t.currentSrc || t.href || ''); } catch (_) {}
      return;
    }
    // 脚本/样式挂了才是真故障，继续上报
    if (/^(SCRIPT|LINK)$/.test(t.nodeName)) {
      const u = t.src || t.href || '';
      // ★ 例外：B站 Toy SDK 是**可降级依赖**，toy.js 里 onerror 已经落到 offline，
      //   排行榜照常用。本地双击打开 / 预览沙箱 / 端外 / 断网时它必然拉不到，
      //   以前会因此弹一张「运行异常 · resource」把画面挡住，纯属吓人。
      //   这里只留控制台痕迹，别升级成故障。
      if (/toy-sdk\.js|hdslb\.com/i.test(u)) {
        try { console.warn('[资源] 可降级依赖没拉到（不影响游玩）：', u); } catch (_) {}
        return;
      }
      showRuntimeError('资源加载失败：' + u, 'resource');
      return;
    }
  }
  const rawMsg = e.message || 'unknown';
  let detail;
  if (/^Script error\.?$/i.test(rawMsg) && !e.filename && !e.lineno &&
      window.__xxjzLastErr && Date.now() - window.__xxjzLastErr.at < 2000) {
    detail = window.__xxjzLastErr.text;
    window.__xxjzLastErr = null;
  } else {
    detail = (e.error && e.error.stack) ||
      (rawMsg + '\n  @' + diagnosticText(e.filename || '?').split('/').pop() + ':' + (e.lineno || 0));
  }
  showRuntimeError(detail, 'error');
}, true);
window.addEventListener('unhandledrejection', (e) => {
  const r = e.reason;
  const msg = (r && (r.message || r.stack)) || String(r);
  // 宿主平台（B站 小玩具 ToySDK）自己抛的拒绝与玩法无关：
  // 端外 / iPad / 旧版 App 上它们会冒 "[ToySDK] not support" 这类字符串，
  // 不能因此把整局游戏判成「运行异常」。解锁条件本身已有降级分支，这里只吞噪音。
  if (/ToySDK|^Script error/i.test(msg)) {
    try { console.warn('[宿主SDK] 忽略：', msg); } catch (_) {}
    return;
  }
  showRuntimeError(msg, 'promise');
});

// ---------- 老内核兜底：覆盖层被算成 0×0 时手动撑满 ----------
// 部分华为机型的 WebView 内核对 `inset:0` 简写（Chromium 87+）支持不全，整条声明被丢弃后，
// position:absolute 的元素既没有偏移也没有尺寸 → 主界面 / 按钮 / 提示全部塌成 0×0。
// 现象就是「只剩一个空的画布背景，什么都不显示」。CSS 已补四向偏移，这里再加一道运行时修补。
function repairCollapsedBoxes() {
  const wrap = document.getElementById('wrap');
  if (!wrap || !wrap.clientWidth) return;
  const list = document.querySelectorAll(
    '#titleScreen, #start, #end, #brawlSetup, .overlay, #touchUI, #skillPad, #rotateTip,' +
    '.title-fit, .sel-wrap, .bw-fit, .share-fit, .overlay > .fit'
  );
  for (const el of list) {
    if (el.style.display === 'none') continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none') continue;
    const r = el.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) {
      el.style.top = '0'; el.style.right = '0'; el.style.bottom = '0'; el.style.left = '0';
    }
  }
  // 主界面必须铺满画布：明显偏小说明定位/尺寸被内核算错了，用像素值兜死
  if (state === 'start') {
    const t = document.getElementById('titleScreen');
    if (t && getComputedStyle(t).display !== 'none') {
      const wr = wrap.getBoundingClientRect(), r = t.getBoundingClientRect();
      if (r.width < wr.width * 0.8 || r.height < wr.height * 0.8) {
        t.style.left = '0'; t.style.top = '0';
        t.style.width = wr.width + 'px'; t.style.height = wr.height + 'px';
        t.style.zIndex = '40'; t.style.display = 'block';
      }
    }
  }
}
window.addEventListener('load', () => {
  setTimeout(repairCollapsedBoxes, 60);
  setTimeout(repairCollapsedBoxes, 400);
  setTimeout(repairCollapsedBoxes, 1500);
});
// 8 秒后还一帧都没跑过 → 渲染循环压根没启动（例如 rAF 被宿主容器挡掉）
setTimeout(() => {
  if (frameCount === 0 && document.readyState === 'complete') {
    showRuntimeError('渲染循环未启动：rAF 和定时器兜底都没跑起来（可见=' +
      (document.visibilityState || '?') + '）', 'watchdog');
  }
}, 8000);

// 首屏不做全屏：只在进入战斗时（开战 / 再战 / 乱斗）请求全屏
// 首屏就是开始界面：先按当前窗口尺寸缩一次
fitTitleScale();
window.addEventListener('load', () => { fitTitleScale(); fitSelectScale(); });

// 供私人扩展识别兼容版本，游戏内没有面板入口。
const externalGameToolsVersion = 1;
